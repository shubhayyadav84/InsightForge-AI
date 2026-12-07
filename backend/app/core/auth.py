import asyncio
import logging
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from pydantic import BaseModel
from app.core.config import get_settings

logger = logging.getLogger(__name__)

_bearer_scheme = HTTPBearer(auto_error=False)
_google_request = google_requests.Request()


class AuthenticatedUser(BaseModel):
    uid: str
    email: str
    name: str | None = None


def _verify_token_sync(token: str, project_id: str | None) -> dict:
    return google_id_token.verify_firebase_token(
        token,
        _google_request,
        audience=project_id or None,
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> AuthenticatedUser:
    """Verify Firebase ID token from Authorization: Bearer header and return the caller."""
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials.strip()
    settings = get_settings()
    project_id = (getattr(settings, "FIREBASE_PROJECT_ID", "") or "").strip() or None

    try:
        decoded = await asyncio.to_thread(_verify_token_sync, token, project_id)
    except Exception as exc:
        logger.warning("Firebase token verification failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None

    uid = str(decoded.get("sub") or decoded.get("user_id") or "").strip()
    aud = str(decoded.get("aud") or "").strip()
    iss = str(decoded.get("iss") or "").strip()

    if not uid or not aud or iss != f"https://securetoken.google.com/{aud}":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication claims.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    email = str(decoded.get("email") or "").strip().lower()
    if not email:
        email = f"{uid}@firebase.local"

    return AuthenticatedUser(
        uid=uid,
        email=email,
        name=decoded.get("name"),
    )
