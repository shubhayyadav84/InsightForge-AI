import json
import re
import time
from typing import Any
from google import genai
from openai import AsyncOpenAI
from app.core.config import get_settings
from app.core.database import get_pool


def evaluate_requirements_faithfulness(
    features: list[dict[str, Any]],
    feedback_texts: list[str],
) -> dict[str, Any]:
    """Validate whether generated requirements are supported by actual customer feedback."""
    if not features:
        return {
            "overall_faithfulness": None,
            "hallucinations_detected": 0,
            "results": [],
        }

    corpus_tokens = set(
        re.findall(r"[a-z0-9]{4,}", " ".join(t.lower() for t in feedback_texts))
    )
    results = []
    flagged = 0
    scores = []

    for feat in features:
        evidence = feat.get("evidence") or []
        story_text = f"{feat.get('title', '')} {feat.get('userStory', '')}"
        story_tokens = re.findall(r"[a-z0-9]{4,}", story_text.lower())

        # Exclude standard user-story boilerplate tokens
        boilerplate = {"product", "user", "interacting", "want", "resolved", "improved", "that", "workflow", "fast", "reliable"}
        domain_tokens = [t for t in story_tokens if t not in boilerplate]

        if domain_tokens and corpus_tokens:
            overlap = sum(1 for t in domain_tokens if t in corpus_tokens) / len(domain_tokens)
            support_score = round(min(99.0, max(35.0, overlap * 120)), 1)
        else:
            support_score = 50.0 if evidence else 25.0

        has_evidence = len(evidence) > 0
        supported = has_evidence and support_score >= 55.0
        if not supported:
            flagged += 1
        scores.append(support_score)

        results.append({
            "id": feat.get("id", "FEAT"),
            "title": feat.get("title", ""),
            "faithfulness_score": support_score,
            "evidence_count": len(evidence),
            "status": "Supported" if supported else "Needs Review (Low Evidence)",
        })

    overall = round(sum(scores) / len(scores), 1) if scores else None
    return {
        "overall_faithfulness": overall,
        "hallucinations_detected": flagged,
        "results": results,
    }


async def benchmark_llm_models(prompt: str) -> dict[str, Any]:
    """Run side-by-side comparison of Gemini vs OpenAI on latency, tokens, and response."""
    settings = get_settings()
    comparisons: list[dict[str, Any]] = []

    # 1. Gemini Benchmark
    t0 = time.perf_counter()
    if settings.GEMINI_API_KEY:
        try:
            client = genai.Client(
                api_key=settings.GEMINI_API_KEY,
                http_options=genai.types.HttpOptions(timeout=10000),
            )
            resp = await client.aio.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
            )
            latency_ms = round((time.perf_counter() - t0) * 1000)
            usage = getattr(resp, "usage_metadata", None)
            tokens = getattr(usage, "total_token_count", None) if usage else None
            comparisons.append({
                "provider": "Google Gemini",
                "model": settings.GEMINI_MODEL,
                "status": "success",
                "latency_ms": latency_ms,
                "tokens_used": tokens,
                "response_preview": (resp.text or "").strip()[:280],
                "error": None,
            })
        except Exception as exc:
            comparisons.append({
                "provider": "Google Gemini",
                "model": settings.GEMINI_MODEL,
                "status": "error",
                "latency_ms": round((time.perf_counter() - t0) * 1000),
                "tokens_used": None,
                "response_preview": "",
                "error": str(exc)[:180],
            })
    else:
        comparisons.append({
            "provider": "Google Gemini",
            "model": settings.GEMINI_MODEL,
            "status": "unconfigured",
            "latency_ms": None,
            "tokens_used": None,
            "response_preview": "",
            "error": "GEMINI_API_KEY not set",
        })

    # 2. OpenAI Benchmark
    t1 = time.perf_counter()
    if settings.OPENAI_API_KEY:
        try:
            oai = AsyncOpenAI(api_key=settings.OPENAI_API_KEY, timeout=10.0)
            resp = await oai.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[{"role": "user", "content": prompt}],
                max_tokens=180,
                temperature=0.2,
            )
            latency_ms = round((time.perf_counter() - t1) * 1000)
            tokens = resp.usage.total_tokens if resp.usage else None
            comparisons.append({
                "provider": "OpenAI",
                "model": settings.OPENAI_MODEL,
                "status": "success",
                "latency_ms": latency_ms,
                "tokens_used": tokens,
                "response_preview": (resp.choices[0].message.content or "").strip()[:280],
                "error": None,
            })
        except Exception as exc:
            comparisons.append({
                "provider": "OpenAI",
                "model": settings.OPENAI_MODEL,
                "status": "error",
                "latency_ms": round((time.perf_counter() - t1) * 1000),
                "tokens_used": None,
                "response_preview": "",
                "error": str(exc)[:180],
            })
    else:
        comparisons.append({
            "provider": "OpenAI",
            "model": settings.OPENAI_MODEL,
            "status": "unconfigured",
            "latency_ms": None,
            "tokens_used": None,
            "response_preview": "",
            "error": "OPENAI_API_KEY not set",
        })

    pool = get_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            "INSERT INTO llm_benchmarks (prompt_preview, results_json) VALUES ($1, $2)",
            prompt[:240],
            json.dumps(comparisons),
        )

    return {"prompt": prompt, "comparisons": comparisons}
