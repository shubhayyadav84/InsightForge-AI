import json
from typing import Any
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import Field
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import get_settings
from app.core.database import get_pool
from app.core.security import StrictModel, validate_upload_file
from app.services.rag_service import answer_rag_query, index_product_document
from app.services.vector_service import index_chunks

router = APIRouter(prefix="/api/rag", tags=["RAG Knowledge Assistant"])

_DOC_ALLOWED_EXTENSIONS = {".pdf", ".md", ".txt", ".csv"}
_DOC_ALLOWED_MIMES = {
    ".pdf": {"application/pdf", "application/x-pdf"},
    ".md": {"text/markdown", "text/plain"},
    ".txt": {"text/plain"},
    ".csv": {"text/csv", "application/csv", "text/plain", "application/vnd.ms-excel"},
}


class RagQueryRequest(StrictModel):
    query: str
    batch_id: int | None = None
    top_k: int = Field(default=5, ge=1, le=20)
    source_types: list[str] | None = None


class ReindexRequest(StrictModel):
    source_type: str
    batch_id: int | None = None
    source_name: str | None = None


class SaveConversationRequest(StrictModel):
    user_email: str | None = None
    batch_id: int | None = None
    title: str
    messages: list[dict[str, Any]]


class UpdateConversationRequest(StrictModel):
    messages: list[dict[str, Any]]


@router.get("/overview")
async def rag_overview(
    batch_id: int | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Return Product Intelligence Overview metrics scoped to the authenticated user."""
    settings = get_settings()
    pool = get_pool()
    async with pool.acquire() as conn:
        if batch_id is not None:
            owns_batch = await conn.fetchval(
                "SELECT id FROM feedback_batches WHERE id = $1 AND user_email = $2",
                batch_id,
                current_user.email,
            )
            if not owns_batch:
                raise HTTPException(status_code=404, detail="Feedback batch not found.")
            total_feedback = await conn.fetchval(
                "SELECT COUNT(*) FROM feedback_items WHERE batch_id = $1",
                batch_id,
            )
            indexed_records = await conn.fetchval(
                """
                SELECT COUNT(*) FROM knowledge_chunks
                WHERE user_email = $1 AND (batch_id = $2 OR source_type = 'product_doc')
                """,
                current_user.email,
                batch_id,
            )
            doc_sources = await conn.fetchval(
                """
                SELECT COUNT(DISTINCT source_name) FROM knowledge_chunks
                WHERE source_type = 'product_doc' AND user_email = $1
                """,
                current_user.email,
            )
            total_sources = 1 + int(doc_sources or 0)
            extracted_topics = await conn.fetchval(
                "SELECT COUNT(DISTINCT cluster_label) FROM feedback_items WHERE batch_id = $1",
                batch_id,
            )
        else:
            total_feedback = await conn.fetchval(
                """
                SELECT COUNT(*) FROM feedback_items fi
                JOIN feedback_batches b ON b.id = fi.batch_id
                WHERE b.user_email = $1
                """,
                current_user.email,
            )
            indexed_records = await conn.fetchval(
                "SELECT COUNT(*) FROM knowledge_chunks WHERE user_email = $1",
                current_user.email,
            )
            feedback_sources = await conn.fetchval(
                "SELECT COUNT(*) FROM feedback_batches WHERE user_email = $1",
                current_user.email,
            )
            doc_sources = await conn.fetchval(
                """
                SELECT COUNT(DISTINCT source_name) FROM knowledge_chunks
                WHERE source_type = 'product_doc' AND user_email = $1
                """,
                current_user.email,
            )
            total_sources = int(feedback_sources or 0) + int(doc_sources or 0)
            extracted_topics = await conn.fetchval(
                """
                SELECT COUNT(DISTINCT fi.cluster_label) FROM feedback_items fi
                JOIN feedback_batches b ON b.id = fi.batch_id
                WHERE b.user_email = $1
                """,
                current_user.email,
            )

    kb_status = (
        "Qdrant + NeonDB Ready"
        if settings.QDRANT_URL
        else ("Indexed (NeonDB Vector)" if int(indexed_records or 0) > 0 else "Empty")
    )

    return {
        "total_feedback_records": int(total_feedback or 0),
        "indexed_knowledge_records": int(indexed_records or 0),
        "knowledge_sources": total_sources,
        "extracted_topics": int(extracted_topics or 0),
        "kb_status": kb_status,
        "qdrant_configured": bool(settings.QDRANT_URL),
        "collection": settings.QDRANT_COLLECTION,
    }


@router.get("/docs-only")
async def list_product_docs_only(current_user: AuthenticatedUser = Depends(get_current_user)):
    """List only standalone product documentation sources owned by the user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT source_name, COUNT(*) AS chunk_count, MAX(created_at) AS last_updated
            FROM knowledge_chunks
            WHERE source_type = 'product_doc' AND user_email = $1
            GROUP BY source_name
            ORDER BY last_updated DESC
            """,
            current_user.email,
        )
    return [
        {
            "source_name": r["source_name"],
            "chunks": int(r["chunk_count"]),
            "last_updated": r["last_updated"].isoformat(),
        }
        for r in rows
    ]


@router.get("/sources")
async def list_knowledge_sources(current_user: AuthenticatedUser = Depends(get_current_user)):
    """List connected customer feedback batches and product documentation sources owned by the user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        batch_rows = await conn.fetch(
            """
            SELECT b.id, b.source_name, b.total_items, b.created_at,
                   (SELECT COUNT(*) FROM knowledge_chunks kc WHERE kc.batch_id = b.id AND kc.user_email = $1) AS indexed_count
            FROM feedback_batches b
            WHERE b.user_email = $1
            ORDER BY b.created_at DESC
            LIMIT 30
            """,
            current_user.email,
        )
        doc_rows = await conn.fetch(
            """
            SELECT source_name, COUNT(*) AS chunk_count, MAX(created_at) AS last_updated
            FROM knowledge_chunks
            WHERE source_type = 'product_doc' AND user_email = $1
            GROUP BY source_name
            ORDER BY last_updated DESC
            """,
            current_user.email,
        )

    sources = []
    for r in batch_rows:
        sources.append({
            "source_key": f"batch:{r['id']}",
            "batch_id": r["id"],
            "source_name": r["source_name"],
            "source_type": "Customer Feedback Dataset",
            "total_records": int(r["total_items"]),
            "indexed_chunks": int(r["indexed_count"]),
            "indexing_status": "Indexed" if int(r["indexed_count"]) > 0 else "Pending",
            "last_updated": r["created_at"].isoformat(),
        })

    for d in doc_rows:
        sources.append({
            "source_key": f"doc:{d['source_name']}",
            "batch_id": None,
            "source_name": d["source_name"],
            "source_type": "Product Documentation",
            "total_records": int(d["chunk_count"]),
            "indexed_chunks": int(d["chunk_count"]),
            "indexing_status": "Indexed",
            "last_updated": d["last_updated"].isoformat(),
        })

    return sources


@router.get("/sources/preview")
async def preview_knowledge_source(
    source_key: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Preview original records or chunks belonging to a knowledge source owned by the user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        if source_key.startswith("batch:"):
            try:
                batch_id = int(source_key.split(":", 1)[1])
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid batch source_key") from None
            rows = await conn.fetch(
                """
                SELECT fi.id, fi.cleaned_text AS text, fi.sentiment, fi.aspect, fi.cluster_label
                FROM feedback_items fi
                JOIN feedback_batches b ON b.id = fi.batch_id
                WHERE fi.batch_id = $1 AND b.user_email = $2
                ORDER BY fi.id ASC
                LIMIT 50
                """,
                batch_id,
                current_user.email,
            )
            return [
                {
                    "id": f"FB-{r['id']}",
                    "text": r["text"],
                    "sentiment": r["sentiment"],
                    "aspect": r["aspect"],
                    "cluster_label": r["cluster_label"],
                }
                for r in rows
            ]
        elif source_key.startswith("doc:"):
            doc_name = source_key.split(":", 1)[1]
            rows = await conn.fetch(
                """
                SELECT id, chunk_text AS text, aspect, sentiment
                FROM knowledge_chunks
                WHERE source_type = 'product_doc' AND source_name = $1 AND user_email = $2
                ORDER BY id ASC
                LIMIT 50
                """,
                doc_name,
                current_user.email,
            )
            return [
                {
                    "id": f"DOC-{r['id']}",
                    "text": r["text"],
                    "sentiment": r["sentiment"],
                    "aspect": r["aspect"],
                    "cluster_label": doc_name,
                }
                for r in rows
            ]
    raise HTTPException(status_code=400, detail="Invalid source_key")


@router.post("/sources/reindex")
async def reindex_source(
    payload: ReindexRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Re-index a feedback batch owned by the user into knowledge_chunks."""
    if payload.batch_id is None:
        return {"status": "ok", "reindexed": 0}

    pool = get_pool()
    async with pool.acquire() as conn:
        batch = await conn.fetchrow(
            "SELECT id, user_email, source_name FROM feedback_batches WHERE id = $1 AND user_email = $2",
            payload.batch_id,
            current_user.email,
        )
        if not batch:
            raise HTTPException(status_code=404, detail="Feedback batch not found.")

        items = await conn.fetch(
            "SELECT cleaned_text, aspect, sentiment FROM feedback_items WHERE batch_id = $1",
            payload.batch_id,
        )
        await conn.execute(
            "DELETE FROM knowledge_chunks WHERE batch_id = $1 AND user_email = $2",
            payload.batch_id,
            current_user.email,
        )

    count = await index_chunks([
        {
            "batch_id": payload.batch_id,
            "user_email": batch["user_email"],
            "source_type": "feedback",
            "source_name": batch["source_name"],
            "aspect": it["aspect"],
            "sentiment": it["sentiment"],
            "chunk_text": it["cleaned_text"],
        }
        for it in items
    ])
    return {"status": "reindexed", "chunks_indexed": count}


@router.delete("/sources")
async def remove_source(
    source_key: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Remove a knowledge source owned by the authenticated user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        if source_key.startswith("doc:"):
            doc_name = source_key.split(":", 1)[1]
            await conn.execute(
                "DELETE FROM knowledge_chunks WHERE source_type = 'product_doc' AND source_name = $1 AND user_email = $2",
                doc_name,
                current_user.email,
            )
            return {"status": "removed", "source_key": source_key}
        elif source_key.startswith("batch:"):
            try:
                batch_id = int(source_key.split(":", 1)[1])
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid batch source_key") from None
            owns_batch = await conn.fetchval(
                "SELECT id FROM feedback_batches WHERE id = $1 AND user_email = $2",
                batch_id,
                current_user.email,
            )
            if not owns_batch:
                raise HTTPException(status_code=404, detail="Feedback batch not found.")
            await conn.execute(
                "DELETE FROM knowledge_chunks WHERE batch_id = $1 AND user_email = $2",
                batch_id,
                current_user.email,
            )
            return {"status": "unindexed", "source_key": source_key}
    raise HTTPException(status_code=400, detail="Invalid source_key")


@router.post("/query")
async def rag_query(
    payload: RagQueryRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Answer a natural-language question using semantic retrieval over the user's feedback & docs."""
    if not payload.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    return await answer_rag_query(
        query=payload.query.strip(),
        batch_id=payload.batch_id,
        top_k=payload.top_k,
        source_types=payload.source_types,
        user_email=current_user.email,
    )


@router.post("/documents")
async def upload_product_doc(
    file: UploadFile = File(...),
    user_email: str = Form("anonymous"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Upload and index a product documentation file (PDF, MD, TXT) for RAG."""
    raw_bytes = await file.read()
    safe_name, _ = validate_upload_file(
        file.filename,
        file.content_type,
        raw_bytes,
        allowed_extensions=_DOC_ALLOWED_EXTENSIONS,
        allowed_mimes=_DOC_ALLOWED_MIMES,
        max_bytes=10 * 1024 * 1024,
        max_pdf_pages=100,
    )

    chunks_indexed = await index_product_document(
        raw_bytes=raw_bytes,
        filename=safe_name,
        user_email=current_user.email,
    )
    if chunks_indexed == 0:
        raise HTTPException(status_code=400, detail="No readable text found in document.")

    return {
        "filename": safe_name,
        "chunks_indexed": chunks_indexed,
        "status": "indexed",
    }


@router.get("/stats")
async def rag_stats(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Return vector index counts for the authenticated user and Qdrant/NeonDB status."""
    settings = get_settings()
    pool = get_pool()
    async with pool.acquire() as conn:
        feedback_chunks = await conn.fetchval(
            "SELECT COUNT(*) FROM knowledge_chunks WHERE source_type = 'feedback' AND user_email = $1",
            current_user.email,
        )
        doc_chunks = await conn.fetchval(
            "SELECT COUNT(*) FROM knowledge_chunks WHERE source_type = 'product_doc' AND user_email = $1",
            current_user.email,
        )

    return {
        "feedback_chunks": int(feedback_chunks or 0),
        "doc_chunks": int(doc_chunks or 0),
        "qdrant_configured": bool(settings.QDRANT_URL),
        "collection": settings.QDRANT_COLLECTION,
    }


@router.get("/conversations")
async def list_conversations(
    user_email: str = "anonymous",
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """List saved RAG conversations for the authenticated user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, batch_id, title, messages_json, updated_at
            FROM rag_conversations
            WHERE user_email = $1
            ORDER BY updated_at DESC
            LIMIT 20
            """,
            current_user.email,
        )
    return [
        {
            "id": r["id"],
            "batch_id": r["batch_id"],
            "title": r["title"],
            "messages": json.loads(r["messages_json"] or "[]"),
            "updated_at": r["updated_at"].isoformat(),
        }
        for r in rows
    ]


@router.post("/conversations")
async def create_conversation(
    payload: SaveConversationRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Create a new RAG conversation in NeonDB for the authenticated user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        conv_id = await conn.fetchval(
            """
            INSERT INTO rag_conversations (user_email, batch_id, title, messages_json)
            VALUES ($1, $2, $3, $4)
            RETURNING id
            """,
            current_user.email,
            payload.batch_id,
            payload.title[:240],
            json.dumps(payload.messages),
        )
    return {"id": conv_id, "title": payload.title}


@router.patch("/conversations/{conv_id}")
async def update_conversation(
    conv_id: int,
    payload: UpdateConversationRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update messages in an existing RAG conversation owned by the user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        updated = await conn.fetchval(
            """
            UPDATE rag_conversations
            SET messages_json = $1, updated_at = NOW()
            WHERE id = $2 AND user_email = $3
            RETURNING id
            """,
            json.dumps(payload.messages),
            conv_id,
            current_user.email,
        )
    if not updated:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return {"id": conv_id, "status": "updated"}
