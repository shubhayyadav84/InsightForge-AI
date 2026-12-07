import io
import json
import time
from collections import defaultdict
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.database import get_pool
from app.core.security import StrictModel, extract_pdf_text_safe, validate_upload_file
from app.services.ingestion_service import IngestionResult, parse_feedback_with_stats
from app.services.llm_service import analyze_feedback_batch
from app.services.vector_service import index_chunks

router = APIRouter(prefix="/api/feedback", tags=["Feedback"])

_FEEDBACK_ALLOWED_EXTENSIONS = {".csv", ".json", ".txt", ".pdf"}
_FEEDBACK_ALLOWED_MIMES = {
    ".csv": {"text/csv", "application/csv", "text/plain", "application/vnd.ms-excel"},
    ".json": {"application/json", "text/json", "text/plain"},
    ".txt": {"text/plain"},
    ".pdf": {"application/pdf", "application/x-pdf"},
}


class AnalyzeTextRequest(StrictModel):
    raw_text: str
    source_name: str = "Direct Input"
    user_email: str | None = None


def _build_trends(records_with_sentiment: list[tuple[str | None, str]]) -> dict:
    """Build historical trends ONLY when usable timestamps exist in the dataset."""
    dated = [(ts[:10], sent) for ts, sent in records_with_sentiment if ts]
    if len(dated) < 2:
        return {"has_timestamps": False, "series": []}

    buckets: dict[str, dict[str, int]] = defaultdict(
        lambda: {"positive": 0, "negative": 0, "neutral": 0, "total": 0}
    )
    for day, sent in dated:
        buckets[day][sent] += 1
        buckets[day]["total"] += 1

    series = [
        {"date": day, **counts}
        for day, counts in sorted(buckets.items(), key=lambda x: x[0])
    ]
    return {"has_timestamps": len(series) >= 2, "series": series}


async def _run_and_persist(
    ingestion: IngestionResult,
    source_name: str,
    user_email: str,
):
    started = time.perf_counter()
    if not ingestion.records:
        raise HTTPException(
            status_code=400,
            detail="No valid feedback lines found. Provide at least one feedback entry.",
        )

    lines = [r.text for r in ingestion.records]
    rich, model_used = await analyze_feedback_batch(lines)

    pos = neg = neu = 0
    for item in rich["items"]:
        if item["sentiment"] == "positive":
            pos += 1
        elif item["sentiment"] == "negative":
            neg += 1
        else:
            neu += 1

    pool = get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            batch_id = await conn.fetchval(
                """
                INSERT INTO feedback_batches (
                    user_email, source_name, total_items,
                    positive_count, negative_count, neutral_count, model_used
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING id
                """,
                user_email,
                source_name,
                len(rich["items"]),
                pos,
                neg,
                neu,
                model_used,
            )

            await conn.executemany(
                """
                INSERT INTO feedback_items (
                    batch_id, raw_text, cleaned_text, sentiment, aspect, cluster_label, urgency_score
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                """,
                [
                    (
                        batch_id,
                        item["text"],
                        item["text"],
                        item["sentiment"],
                        item["aspect"],
                        item["cluster_name"],
                        item["urgency_score"],
                    )
                    for item in rich["items"]
                ],
            )
            for idx, item in enumerate(rich["items"]):
                item["id"] = f"FB-{batch_id}-{idx + 1}"
                item["timestamp"] = ingestion.records[idx].timestamp

    # Auto-index feedback items into vector store for RAG Knowledge Assistant
    await index_chunks(
        [
            {
                "batch_id": batch_id,
                "user_email": user_email,
                "source_type": "feedback",
                "source_name": source_name,
                "aspect": item["aspect"],
                "sentiment": item["sentiment"],
                "chunk_text": item["text"],
            }
            for item in rich["items"]
        ]
    )

    trends = _build_trends(
        [(ingestion.records[i].timestamp, item["sentiment"]) for i, item in enumerate(rich["items"])]
    )
    elapsed_ms = round((time.perf_counter() - started) * 1000)

    total = max(len(rich["items"]), 1)
    return {
        "batch_id": batch_id,
        "source_name": source_name,
        "model_used": model_used,
        "summary": {
            "total": len(rich["items"]),
            "positive": pos,
            "negative": neg,
            "neutral": neu,
            "positive_pct": round((pos / total) * 100, 1),
            "negative_pct": round((neg / total) * 100, 1),
            "neutral_pct": round((neu / total) * 100, 1),
        },
        "aspects": rich["aspects"],
        "clusters": rich["clusters"],
        "insights": rich["insights"],
        "recommendations": rich["recommendations"],
        "trends": trends,
        "items": rich["items"],
        "data_quality": {
            "total_uploaded": ingestion.total_uploaded,
            "processed": ingestion.processed,
            "duplicates": ingestion.duplicates,
            "invalid_or_empty": ingestion.invalid_or_empty,
            "processing_time_ms": elapsed_ms,
            "model_used": model_used,
        },
    }


@router.post("/analyze")
async def analyze_text(
    payload: AnalyzeTextRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Clean, analyze, and persist pasted/written customer feedback."""
    ingestion = parse_feedback_with_stats(payload.raw_text)
    return await _run_and_persist(ingestion, payload.source_name, current_user.email)


@router.post("/upload")
async def upload_feedback_file(
    file: UploadFile = File(...),
    user_email: str = Form("anonymous"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Upload CSV, JSON, TXT, or PDF feedback file, clean, analyze, and persist to NeonDB."""
    raw_bytes = await file.read()
    safe_name, ext = validate_upload_file(
        file.filename,
        file.content_type,
        raw_bytes,
        allowed_extensions=_FEEDBACK_ALLOWED_EXTENSIONS,
        allowed_mimes=_FEEDBACK_ALLOWED_MIMES,
        max_bytes=25 * 1024 * 1024,
        max_pdf_pages=100,
    )

    if ext == ".pdf":
        content = extract_pdf_text_safe(raw_bytes, max_pages=100)
        if not content.strip():
            raise HTTPException(
                status_code=400,
                detail="Could not extract readable text from the uploaded PDF.",
            )
    else:
        content = raw_bytes.decode("utf-8", errors="ignore")

    ingestion = parse_feedback_with_stats(content, filename=safe_name)
    return await _run_and_persist(ingestion, safe_name, current_user.email)


@router.get("/batches")
async def list_batches(
    user_email: str | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """List saved feedback analysis batches owned by the authenticated user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, source_name, user_email, total_items,
                   positive_count, negative_count, neutral_count, model_used, created_at
            FROM feedback_batches
            WHERE user_email = $1
            ORDER BY created_at DESC
            LIMIT 20
            """,
            current_user.email,
        )

    return [
        {
            "id": r["id"],
            "source_name": r["source_name"],
            "user_email": r["user_email"],
            "total": r["total_items"],
            "positive": r["positive_count"],
            "negative": r["negative_count"],
            "neutral": r["neutral_count"],
            "model_used": r["model_used"],
            "created_at": r["created_at"].isoformat(),
        }
        for r in rows
    ]


@router.get("/batches/{batch_id}")
async def get_batch_detail(
    batch_id: int,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Fetch full feedback items and linked product plan for an archived batch owned by the user."""
    pool = get_pool()
    async with pool.acquire() as conn:
        batch = await conn.fetchrow(
            """
            SELECT id, source_name, user_email, total_items,
                   positive_count, negative_count, neutral_count, model_used, created_at
            FROM feedback_batches
            WHERE id = $1 AND user_email = $2
            """,
            batch_id,
            current_user.email,
        )
        if not batch:
            raise HTTPException(status_code=404, detail="Batch not found.")

        item_rows = await conn.fetch(
            """
            SELECT id, cleaned_text, sentiment, aspect, cluster_label, urgency_score
            FROM feedback_items
            WHERE batch_id = $1
            ORDER BY urgency_score DESC, id ASC
            LIMIT 100
            """,
            batch_id,
        )

        plan_row = await conn.fetchrow(
            """
            SELECT id, features_json, created_at
            FROM product_plans
            WHERE batch_id = $1
            ORDER BY created_at DESC
            LIMIT 1
            """,
            batch_id,
        )

    plan_features = []
    if plan_row and plan_row["features_json"]:
        try:
            plan_features = json.loads(plan_row["features_json"])
        except json.JSONDecodeError:
            plan_features = []

    return {
        "id": batch["id"],
        "source_name": batch["source_name"],
        "user_email": batch["user_email"],
        "total": batch["total_items"],
        "positive": batch["positive_count"],
        "negative": batch["negative_count"],
        "neutral": batch["neutral_count"],
        "model_used": batch["model_used"],
        "created_at": batch["created_at"].isoformat(),
        "items": [
            {
                "id": r["id"],
                "text": r["cleaned_text"],
                "sentiment": r["sentiment"],
                "aspect": r["aspect"],
                "cluster": r["cluster_label"],
                "urgency_score": r["urgency_score"],
            }
            for r in item_rows
        ],
        "plan": {
            "id": plan_row["id"],
            "features": plan_features,
            "created_at": plan_row["created_at"].isoformat(),
        }
        if plan_row
        else None,
    }
