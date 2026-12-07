from collections import defaultdict
from contextlib import asynccontextmanager
import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.api.evaluation import router as evaluation_router
from app.api.feedback import router as feedback_router
from app.api.health import router as health_router
from app.api.integrations import router as integrations_router
from app.api.planner import router as planner_router
from app.api.rag import router as rag_router
from app.core.config import get_settings
from app.core.database import close_db, init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize NeonDB pool and tables on startup."""
    await init_db()
    yield
    await close_db()


settings = get_settings()

app = FastAPI(
    title="InsightForge AI Backend",
    version="1.0.0",
    description="Customer Feedback Analysis, RAG & Agentic Product Strategy API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# Bounded per-IP rate limiting with tighter limits on expensive AI/upload endpoints
_rate_buckets: dict[str, list[float]] = defaultdict(list)
_MAX_RATE_BUCKETS = 2000
_EXPENSIVE_PREFIXES = (
    "/api/feedback/upload",
    "/api/feedback/analyze",
    "/api/planner/",
    "/api/rag/query",
    "/api/rag/documents",
)


def _prune_rate_buckets(now: float) -> None:
    if len(_rate_buckets) <= _MAX_RATE_BUCKETS:
        return
    stale = [k for k, ts in _rate_buckets.items() if not ts or now - ts[-1] >= 60.0]
    for k in stale:
        _rate_buckets.pop(k, None)
    if len(_rate_buckets) > _MAX_RATE_BUCKETS:
        # Evict oldest buckets if still over capacity
        oldest = sorted(_rate_buckets.items(), key=lambda item: item[1][-1] if item[1] else 0.0)
        for k, _ in oldest[: len(_rate_buckets) - _MAX_RATE_BUCKETS]:
            _rate_buckets.pop(k, None)


@app.middleware("http")
async def security_and_rate_limit(request: Request, call_next):
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path
    is_expensive = any(path.startswith(prefix) for prefix in _EXPENSIVE_PREFIXES)
    bucket_key = f"{client_ip}:{'ai' if is_expensive else 'std'}"
    limit = 20 if is_expensive else 120

    now = time.time()
    _prune_rate_buckets(now)
    window = [t for t in _rate_buckets[bucket_key] if now - t < 60.0]
    if len(window) >= limit:
        return JSONResponse(
            status_code=429,
            content={"detail": "Rate limit exceeded. Please try again shortly."},
        )
    window.append(now)
    _rate_buckets[bucket_key] = window

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    if settings.ENV.lower() == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred."},
    )


app.include_router(health_router)
app.include_router(feedback_router)
app.include_router(rag_router)
app.include_router(planner_router)
app.include_router(evaluation_router)
app.include_router(integrations_router)
