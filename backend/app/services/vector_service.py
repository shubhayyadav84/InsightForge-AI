import asyncio
import hashlib
import json
import logging
import math
import re
from typing import Any
import httpx
from google import genai
from app.core.config import get_settings
from app.core.database import get_pool

logger = logging.getLogger(__name__)

FALLBACK_DIM = 128


def _local_hash_embedding(text: str, dim: int = FALLBACK_DIM) -> list[float]:
    """Deterministic pure-Python token+trigram embedding for fast offline similarity search."""
    vec = [0.0] * dim
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    grams: list[str] = list(tokens)
    for tok in tokens:
        if len(tok) >= 3:
            grams.extend(tok[i : i + 3] for i in range(len(tok) - 2))

    for g in grams:
        digest = hashlib.blake2b(g.encode("utf-8"), digest_size=4).digest()
        idx = int.from_bytes(digest, "little") % dim
        vec[idx] += 1.0

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if len(a) != len(b) or not a:
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


async def embed_text(text: str) -> list[float]:
    """Generate vector embedding via Gemini Embedding API with fast local fallback."""
    settings = get_settings()
    if settings.GEMINI_API_KEY:
        try:
            client = genai.Client(
                api_key=settings.GEMINI_API_KEY,
                http_options=genai.types.HttpOptions(timeout=6000),
            )
            resp = await client.aio.models.embed_content(
                model="gemini-embedding-001",
                contents=text,
            )
            vec = list(resp.embeddings[0].values)
            if vec:
                return vec
        except Exception as exc:
            logger.debug("Gemini embedding fallback (%s), using local hash embedding.", exc)

    return _local_hash_embedding(text)


async def _upsert_qdrant(points: list[dict[str, Any]], dim: int) -> bool:
    """Optionally mirror vectors to Qdrant REST API if QDRANT_URL is configured and reachable."""
    settings = get_settings()
    if not settings.QDRANT_URL:
        return False

    base = settings.QDRANT_URL.rstrip("/")
    col = settings.QDRANT_COLLECTION
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            await client.put(
                f"{base}/collections/{col}",
                json={"vectors": {"size": dim, "distance": "Cosine"}},
            )
            res = await client.put(
                f"{base}/collections/{col}/points",
                json={"points": points},
            )
            return res.status_code in (200, 201)
    except Exception as exc:
        logger.debug("Qdrant REST upsert skipped (%s).", exc)
        return False


async def embed_batch(texts: list[str]) -> list[list[float]]:
    """Batch-embed texts in a single Gemini API call with instant local hash fallback."""
    if not texts:
        return []
    settings = get_settings()
    if settings.GEMINI_API_KEY:
        try:
            client = genai.Client(
                api_key=settings.GEMINI_API_KEY,
                http_options=genai.types.HttpOptions(timeout=5000),
            )
            resp = await client.aio.models.embed_content(
                model="gemini-embedding-001",
                contents=texts,
            )
            vecs = [list(e.values) for e in resp.embeddings]
            if len(vecs) == len(texts):
                return vecs
        except Exception as exc:
            logger.debug("Batch embedding fallback (%s), using local hash embedding.", exc)

    return [_local_hash_embedding(t) for t in texts]


async def index_chunks(chunks: list[dict[str, Any]]) -> int:
    """Batch-embed and bulk-insert chunks into NeonDB knowledge_chunks."""
    if not chunks:
        return 0

    embeddings = await embed_batch([c["chunk_text"] for c in chunks])
    pool = get_pool()

    rows_to_insert = [
        (
            chunk.get("batch_id"),
            chunk.get("user_email", "anonymous"),
            chunk.get("source_type", "feedback"),
            chunk.get("source_name", "Feedback"),
            chunk.get("aspect", "General"),
            chunk.get("sentiment", "neutral"),
            chunk["chunk_text"],
            json.dumps(vec),
        )
        for chunk, vec in zip(chunks, embeddings)
    ]

    async with pool.acquire() as conn:
        await conn.executemany(
            """
            INSERT INTO knowledge_chunks (
                batch_id, user_email, source_type, source_name,
                aspect, sentiment, chunk_text, embedding_json
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            """,
            rows_to_insert,
        )

    if get_settings().QDRANT_URL and embeddings:
        qdrant_points = [
            {
                "id": idx + 1,
                "vector": vec,
                "payload": {
                    "batch_id": chunk.get("batch_id"),
                    "source_type": chunk.get("source_type", "feedback"),
                    "source_name": chunk.get("source_name", "Feedback"),
                    "aspect": chunk.get("aspect", "General"),
                    "sentiment": chunk.get("sentiment", "neutral"),
                    "chunk_text": chunk["chunk_text"],
                },
            }
            for idx, (chunk, vec) in enumerate(zip(chunks, embeddings))
        ]
        await _upsert_qdrant(qdrant_points, len(embeddings[0]))

    return len(chunks)


async def search_similar_chunks(
    query: str,
    batch_id: int | None = None,
    top_k: int = 5,
    source_types: list[str] | None = None,
    user_email: str | None = None,
) -> list[dict[str, Any]]:
    """Retrieve top-k semantically similar feedback & product doc chunks scoped to the user."""
    query_vec = await embed_text(query)
    pool = get_pool()

    async with pool.acquire() as conn:
        if user_email:
            if source_types == ["product_doc"]:
                rows = await conn.fetch(
                    """
                    SELECT id, batch_id, source_type, source_name, aspect, sentiment, chunk_text, embedding_json
                    FROM knowledge_chunks
                    WHERE source_type = 'product_doc' AND user_email = $1
                    ORDER BY id DESC
                    LIMIT 300
                    """,
                    user_email,
                )
            elif batch_id is not None:
                rows = await conn.fetch(
                    """
                    SELECT id, batch_id, source_type, source_name, aspect, sentiment, chunk_text, embedding_json
                    FROM knowledge_chunks
                    WHERE user_email = $1 AND (batch_id = $2 OR source_type = 'product_doc')
                    ORDER BY id DESC
                    LIMIT 300
                    """,
                    user_email,
                    batch_id,
                )
            else:
                rows = await conn.fetch(
                    """
                    SELECT id, batch_id, source_type, source_name, aspect, sentiment, chunk_text, embedding_json
                    FROM knowledge_chunks
                    WHERE user_email = $1
                    ORDER BY id DESC
                    LIMIT 300
                    """,
                    user_email,
                )
        else:
            if source_types == ["product_doc"]:
                rows = await conn.fetch(
                    """
                    SELECT id, batch_id, source_type, source_name, aspect, sentiment, chunk_text, embedding_json
                    FROM knowledge_chunks
                    WHERE source_type = 'product_doc'
                    ORDER BY id DESC
                    LIMIT 300
                    """
                )
            elif batch_id is not None:
                rows = await conn.fetch(
                    """
                    SELECT id, batch_id, source_type, source_name, aspect, sentiment, chunk_text, embedding_json
                    FROM knowledge_chunks
                    WHERE batch_id = $1 OR source_type = 'product_doc'
                    ORDER BY id DESC
                    LIMIT 300
                    """,
                    batch_id,
                )
            else:
                rows = await conn.fetch(
                    """
                    SELECT id, batch_id, source_type, source_name, aspect, sentiment, chunk_text, embedding_json
                    FROM knowledge_chunks
                    ORDER BY id DESC
                    LIMIT 300
                    """
                )

    scored = []
    for r in rows:
        try:
            vec = json.loads(r["embedding_json"])
        except Exception:
            continue
        # Ensure matching vector dimensions (if one used API embedding and another used local fallback)
        if len(vec) != len(query_vec):
            vec = _local_hash_embedding(r["chunk_text"])
            q_cmp = _local_hash_embedding(query)
            sim = cosine_similarity(q_cmp, vec)
        else:
            sim = cosine_similarity(query_vec, vec)

        scored.append({
            "id": f"DOC-{r['id']}" if r["source_type"] == "product_doc" else f"FB-{r['id']}",
            "source_type": r["source_type"],
            "source_name": r["source_name"],
            "aspect": r["aspect"],
            "sentiment": r["sentiment"],
            "text": r["chunk_text"],
            "score": round(float(sim), 3),
        })

    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:top_k]
