from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.feedback import router as feedback_router
from app.api.health import router as health_router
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
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(feedback_router)
app.include_router(rag_router)
app.include_router(planner_router)
