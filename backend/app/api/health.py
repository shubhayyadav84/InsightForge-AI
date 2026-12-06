from fastapi import APIRouter
from app.core.config import get_settings
from app.core.database import get_pool

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health")
async def health_check():
    """Verify FastAPI, NeonDB connectivity, and LLM configuration."""
    settings = get_settings()
    db_ok = False
    try:
        pool = get_pool()
        async with pool.acquire() as conn:
            val = await conn.fetchval("SELECT 1")
            db_ok = val == 1
    except Exception:
        db_ok = False

    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "disconnected",
        "primary_llm": settings.GEMINI_MODEL,
        "fallback_llm": settings.OPENAI_MODEL,
        "gemini_configured": bool(settings.GEMINI_API_KEY),
        "openai_configured": bool(settings.OPENAI_API_KEY),
    }
