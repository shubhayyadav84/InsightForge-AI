import json
from typing import Any
from fastapi import APIRouter, Depends, HTTPException
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.database import get_pool
from app.core.security import StrictModel
from app.services.planner_service import run_agentic_planner

router = APIRouter(prefix="/api/planner", tags=["Agentic Product Planner"])


class RunPlannerRequest(StrictModel):
    batch_id: int | None = None
    user_email: str | None = None
    total_feedback: int = 1
    clusters: list[dict[str, Any]]
    weights: dict[str, float] | None = None


class UpdatePlanRequest(StrictModel):
    features: list[dict[str, Any]]


@router.post("/run")
async def execute_planner(
    payload: RunPlannerRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Run the 4-agent product planning workflow and persist to NeonDB."""
    if not payload.clusters:
        raise HTTPException(status_code=400, detail="At least one feedback cluster is required.")
    return await run_agentic_planner(
        clusters=payload.clusters,
        total_feedback=payload.total_feedback,
        batch_id=payload.batch_id,
        user_email=current_user.email,
        weights=payload.weights,
    )


@router.patch("/plans/{plan_id}")
async def update_plan_approvals(
    plan_id: int,
    payload: UpdatePlanRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Persist Human-in-the-Loop approvals and edits to NeonDB for the plan owner."""
    pool = get_pool()
    async with pool.acquire() as conn:
        updated = await conn.fetchval(
            """
            UPDATE product_plans
            SET features_json = $1, updated_at = NOW()
            WHERE id = $2 AND user_email = $3
            RETURNING id
            """,
            json.dumps(payload.features),
            plan_id,
            current_user.email,
        )
    if not updated:
        raise HTTPException(status_code=404, detail="Product plan not found.")
    return {"plan_id": plan_id, "status": "updated"}
