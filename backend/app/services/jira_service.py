from typing import Any
import httpx
from app.core.config import get_settings
from app.core.database import get_pool
from app.core.security import validate_jira_base_url


async def push_features_to_jira(
    features: list[dict[str, Any]],
    plan_id: int | None = None,
    project_key: str | None = None,
    jira_base_url: str | None = None,
    jira_email: str | None = None,
    jira_api_token: str | None = None,
) -> dict[str, Any]:
    """Push approved user stories to Jira REST API v3 and log results in NeonDB."""
    settings = get_settings()
    base_url = (jira_base_url or settings.JIRA_BASE_URL).strip().rstrip("/")
    email = (jira_email or settings.JIRA_EMAIL).strip()
    token = (jira_api_token or settings.JIRA_API_TOKEN).strip()
    proj = (project_key or settings.JIRA_PROJECT_KEY or "IFAI").strip()

    approved = [f for f in features if f.get("approved")]
    if not approved:
        return {
            "configured": bool(base_url and email and token),
            "synced_count": 0,
            "issues": [],
            "message": "No approved requirements selected to push.",
        }

    if not (base_url and email and token):
        return {
            "configured": False,
            "synced_count": 0,
            "issues": [],
            "message": (
                "Jira credentials are not configured. Set JIRA_BASE_URL, JIRA_EMAIL, "
                "and JIRA_API_TOKEN in backend/.env (or pass them from Settings) to push issues."
            ),
        }

    base_url = validate_jira_base_url(base_url)

    created_issues = []
    pool = get_pool()
    async with httpx.AsyncClient(timeout=12.0) as client:
        for feat in approved:
            ac_text = "\n".join(f"- {ac}" for ac in feat.get("acceptanceCriteria", []))
            desc = f"{feat.get('userStory', '')}\n\nAcceptance Criteria:\n{ac_text}"
            payload = {
                "fields": {
                    "project": {"key": proj},
                    "summary": feat.get("title", "InsightForge Requirement")[:250],
                    "issuetype": {"name": "Story"},
                    "description": {
                        "type": "doc",
                        "version": 1,
                        "content": [
                            {
                                "type": "paragraph",
                                "content": [{"type": "text", "text": desc}],
                            }
                        ],
                    },
                }
            }
            resp = await client.post(
                f"{base_url}/rest/api/3/issue",
                auth=(email, token),
                json=payload,
            )
            if resp.status_code in (200, 201):
                issue_data = resp.json()
                issue_key = issue_data.get("key", f"{proj}-NEW")
                created_issues.append({"issue_key": issue_key, "summary": feat.get("title", "")})
                async with pool.acquire() as conn:
                    await conn.execute(
                        """
                        INSERT INTO jira_exports (plan_id, project_key, issue_key, summary, status)
                        VALUES ($1, $2, $3, $4, 'synced')
                        """,
                        plan_id,
                        proj,
                        issue_key,
                        feat.get("title", ""),
                    )

    return {
        "configured": True,
        "synced_count": len(created_issues),
        "issues": created_issues,
        "message": f"Pushed {len(created_issues)} story/stories to Jira project {proj}.",
    }
