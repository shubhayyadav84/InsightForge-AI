from typing import Any
from fastapi import APIRouter, Depends
from app.core.auth import AuthenticatedUser, get_current_user
from app.core.database import get_pool
from app.core.security import StrictModel
from app.services.jira_service import push_features_to_jira

router = APIRouter(prefix="/api/integrations", tags=["Integrations & Export"])


class JiraPushRequest(StrictModel):
    features: list[dict[str, Any]]
    plan_id: int | None = None
    project_key: str | None = None
    jira_base_url: str | None = None
    jira_email: str | None = None
    jira_api_token: str | None = None


@router.post("/jira/push")
async def jira_push(
    payload: JiraPushRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Push approved requirements to Jira REST API v3."""
    return await push_features_to_jira(
        features=payload.features,
        plan_id=payload.plan_id,
        project_key=payload.project_key,
        jira_base_url=payload.jira_base_url,
        jira_email=payload.jira_email,
        jira_api_token=payload.jira_api_token,
    )


@router.get("/jira/history")
async def jira_history(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Return recent Jira export logs from NeonDB."""
    pool = get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, plan_id, project_key, issue_key, summary, status, created_at
            FROM jira_exports
            ORDER BY created_at DESC
            LIMIT 20
            """
        )
    return [
        {
            "id": r["id"],
            "plan_id": r["plan_id"],
            "project_key": r["project_key"],
            "issue_key": r["issue_key"],
            "summary": r["summary"],
            "status": r["status"],
            "created_at": r["created_at"].isoformat(),
        }
        for r in rows
    ]
