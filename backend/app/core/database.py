import ssl
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse
import asyncpg
from app.core.config import get_settings

_pool: asyncpg.Pool | None = None


def _clean_pg_url(raw_url: str) -> str:
    """Normalize NeonDB URL for asyncpg (strip sslmode/channel_binding query params)."""
    url = raw_url.strip()
    if url.startswith("postgresql+asyncpg://"):
        url = url.replace("postgresql+asyncpg://", "postgresql://", 1)
    elif url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql://", 1)

    parsed = urlparse(url)
    query = parse_qs(parsed.query)
    query.pop("sslmode", None)
    query.pop("channel_binding", None)
    clean_query = urlencode(query, doseq=True)
    return urlunparse(parsed._replace(query=clean_query))


async def init_db() -> None:
    """Initialize asyncpg pool and create NeonDB tables if needed."""
    global _pool
    if _pool is not None:
        return

    settings = get_settings()
    dsn = _clean_pg_url(settings.DATABASE_URL)
    ssl_ctx = ssl.create_default_context()
    _pool = await asyncpg.create_pool(dsn=dsn, ssl=ssl_ctx, min_size=1, max_size=5)

    async with _pool.acquire() as conn:
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS feedback_batches (
                id SERIAL PRIMARY KEY,
                user_email VARCHAR(255) NOT NULL DEFAULT 'anonymous',
                source_name VARCHAR(255) NOT NULL DEFAULT 'Direct Input',
                total_items INTEGER NOT NULL DEFAULT 0,
                positive_count INTEGER NOT NULL DEFAULT 0,
                negative_count INTEGER NOT NULL DEFAULT 0,
                neutral_count INTEGER NOT NULL DEFAULT 0,
                model_used VARCHAR(100) NOT NULL DEFAULT 'heuristic',
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS feedback_items (
                id SERIAL PRIMARY KEY,
                batch_id INTEGER NOT NULL REFERENCES feedback_batches(id) ON DELETE CASCADE,
                raw_text TEXT NOT NULL,
                cleaned_text TEXT NOT NULL,
                sentiment VARCHAR(32) NOT NULL,
                aspect VARCHAR(128) NOT NULL,
                cluster_label VARCHAR(128) NOT NULL DEFAULT 'General',
                urgency_score INTEGER NOT NULL DEFAULT 5,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS knowledge_chunks (
                id SERIAL PRIMARY KEY,
                batch_id INTEGER NULL REFERENCES feedback_batches(id) ON DELETE CASCADE,
                user_email VARCHAR(255) NOT NULL DEFAULT 'anonymous',
                source_type VARCHAR(32) NOT NULL DEFAULT 'feedback',
                source_name VARCHAR(255) NOT NULL DEFAULT 'Feedback',
                aspect VARCHAR(128) NOT NULL DEFAULT 'General',
                sentiment VARCHAR(32) NOT NULL DEFAULT 'neutral',
                chunk_text TEXT NOT NULL,
                embedding_json TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS product_plans (
                id SERIAL PRIMARY KEY,
                batch_id INTEGER NULL REFERENCES feedback_batches(id) ON DELETE SET NULL,
                user_email VARCHAR(255) NOT NULL DEFAULT 'anonymous',
                model_used VARCHAR(100) NOT NULL DEFAULT 'grounded-planner',
                agent_trace_json TEXT NOT NULL,
                features_json TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS rag_conversations (
                id SERIAL PRIMARY KEY,
                user_email VARCHAR(255) NOT NULL DEFAULT 'anonymous',
                batch_id INTEGER NULL REFERENCES feedback_batches(id) ON DELETE SET NULL,
                title VARCHAR(255) NOT NULL DEFAULT 'New Conversation',
                messages_json TEXT NOT NULL DEFAULT '[]',
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS llm_benchmarks (
                id SERIAL PRIMARY KEY,
                prompt_preview TEXT NOT NULL,
                results_json TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS jira_exports (
                id SERIAL PRIMARY KEY,
                plan_id INTEGER NULL REFERENCES product_plans(id) ON DELETE SET NULL,
                project_key VARCHAR(64) NOT NULL,
                issue_key VARCHAR(64) NOT NULL,
                summary TEXT NOT NULL,
                status VARCHAR(64) NOT NULL DEFAULT 'synced',
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            """
        )


async def close_db() -> None:
    """Close the asyncpg pool gracefully."""
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


def get_pool() -> asyncpg.Pool:
    """Return the active asyncpg pool."""
    if _pool is None:
        raise RuntimeError("Database pool is not initialized.")
    return _pool
