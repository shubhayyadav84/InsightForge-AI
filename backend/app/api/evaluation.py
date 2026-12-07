from typing import Any
from fastapi import APIRouter, Depends, HTTPException
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.security import StrictModel
from app.services.evaluation_service import (
    benchmark_llm_models,
    evaluate_requirements_faithfulness,
)

router = APIRouter(prefix="/api/evaluation", tags=["AI Evaluation & Benchmarks"])


class EvaluateRequirementsRequest(StrictModel):
    features: list[dict[str, Any]]
    feedback_texts: list[str]


class CompareModelsRequest(StrictModel):
    prompt: str = (
        "Summarize the top customer pain point from: Checkout freezes on iOS Safari "
        "and login session expires too quickly."
    )


@router.post("/requirements")
async def evaluate_requirements(
    payload: EvaluateRequirementsRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Validate generated requirements against original feedback evidence."""
    return evaluate_requirements_faithfulness(
        features=payload.features,
        feedback_texts=payload.feedback_texts,
    )


@router.post("/compare-models")
async def compare_models(
    payload: CompareModelsRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Benchmark Gemini vs OpenAI on latency, token usage, and response."""
    if not payload.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt cannot be empty.")
    return await benchmark_llm_models(payload.prompt.strip())
