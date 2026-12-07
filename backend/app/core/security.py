import io
import ipaddress
import json
import os
import re
import socket
from urllib.parse import urlparse
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict
from pypdf import PdfReader


class StrictModel(BaseModel):
    """Pydantic base model rejecting unexpected fields to prevent mass assignment."""

    model_config = ConfigDict(extra="forbid")


_SAFE_FILENAME_RE = re.compile(r"[^a-zA-Z0-9._-]+")


def sanitize_filename(filename: str | None, fallback: str = "upload.txt") -> str:
    """Strip path components and unsafe characters from user-supplied filenames."""
    base = os.path.basename((filename or "").replace("\\", "/")).strip()
    cleaned = _SAFE_FILENAME_RE.sub("_", base).strip("._")
    if not cleaned:
        return fallback
    return cleaned[:120]


def validate_upload_file(
    filename: str | None,
    content_type: str | None,
    raw_bytes: bytes,
    *,
    allowed_extensions: set[str],
    allowed_mimes: dict[str, set[str]],
    max_bytes: int,
    max_pdf_pages: int = 100,
) -> tuple[str, str]:
    """
    Validate uploaded file extension, MIME type, size, magic bytes, and structure.
    Returns (sanitized_filename, extension).
    """
    safe_name = sanitize_filename(filename)
    ext = os.path.splitext(safe_name.lower())[1]
    if ext not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type. Allowed extensions: {', '.join(sorted(allowed_extensions))}.",
        )

    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds maximum size limit of {max_bytes // (1024 * 1024)}MB.",
        )

    mime = (content_type or "").split(";")[0].strip().lower()
    expected_mimes = allowed_mimes.get(ext, set())
    if mime and mime != "application/octet-stream" and mime not in expected_mimes:
        raise HTTPException(status_code=400, detail="File MIME type does not match its extension.")

    if ext == ".pdf":
        if not raw_bytes.lstrip().startswith(b"%PDF-"):
            raise HTTPException(status_code=400, detail="Invalid PDF signature.")
        try:
            reader = PdfReader(io.BytesIO(raw_bytes))
            if reader.is_encrypted:
                raise HTTPException(status_code=400, detail="Encrypted PDF files are not supported.")
            if len(reader.pages) > max_pdf_pages:
                raise HTTPException(
                    status_code=400,
                    detail=f"PDF exceeds maximum allowed page limit ({max_pdf_pages} pages).",
                )
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid or corrupted PDF file.") from None
    else:
        if b"\x00" in raw_bytes[:8192]:
            raise HTTPException(status_code=400, detail="Binary content is not allowed for text uploads.")
        try:
            decoded = raw_bytes.decode("utf-8")
        except UnicodeDecodeError:
            try:
                decoded = raw_bytes.decode("latin-1")
            except UnicodeDecodeError:
                raise HTTPException(status_code=400, detail="File encoding is not valid UTF-8 or Latin-1.") from None

        if ext == ".json":
            try:
                json.loads(decoded)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid JSON file structure.") from None

    return safe_name, ext


def extract_pdf_text_safe(raw_bytes: bytes, max_pages: int = 100, max_chars: int = 500_000) -> str:
    """Safely extract text from a validated PDF with page and output-size bounds."""
    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
        if reader.is_encrypted:
            raise HTTPException(status_code=400, detail="Encrypted PDF files are not supported.")
        if len(reader.pages) > max_pages:
            raise HTTPException(
                status_code=400,
                detail=f"PDF exceeds maximum allowed page limit ({max_pages} pages).",
            )
        chunks: list[str] = []
        total_len = 0
        for page in reader.pages:
            text = page.extract_text() or ""
            if text:
                remaining = max_chars - total_len
                if remaining <= 0:
                    break
                chunks.append(text[:remaining])
                total_len += min(len(text), remaining)
        return "\n".join(chunks)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Unable to extract text from PDF file.") from None


def _is_disallowed_ip(ip_str: str) -> bool:
    ip = ipaddress.ip_address(ip_str)
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


def validate_jira_base_url(raw_url: str) -> str:
    """Ensure Jira base URL uses HTTPS and does not resolve to private/internal networks (SSRF defense)."""
    cleaned = raw_url.strip().rstrip("/")
    parsed = urlparse(cleaned)
    if parsed.scheme != "https" or not parsed.hostname:
        raise HTTPException(status_code=400, detail="Jira Base URL must be a valid https:// URL.")
    if parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail="Credentials are not allowed inside Jira Base URL.")

    host = parsed.hostname.lower()
    if host == "localhost" or host.endswith((".local", ".internal", ".localhost")):
        raise HTTPException(status_code=400, detail="Internal Jira hostnames are not permitted.")

    try:
        ipaddress.ip_address(host)
        if _is_disallowed_ip(host):
            raise HTTPException(status_code=400, detail="Private or loopback IP addresses are not permitted.")
    except ValueError:
        try:
            infos = socket.getaddrinfo(host, parsed.port or 443, type=socket.SOCK_STREAM)
        except socket.gaierror:
            raise HTTPException(status_code=400, detail="Unable to resolve Jira host.") from None
        for info in infos:
            addr = info[4][0]
            if _is_disallowed_ip(addr):
                raise HTTPException(status_code=400, detail="Jira host resolves to a restricted network address.")

    return cleaned


def wrap_untrusted_text(tag: str, text: str) -> str:
    """Wrap untrusted user/document text in unambiguous delimiters to mitigate prompt injection."""
    safe_tag = re.sub(r"[^a-zA-Z0-9_-]", "", tag) or "data"
    sanitized = text.replace(f"</{safe_tag}>", f"[/{safe_tag}]").replace(f"<{safe_tag}>", f"[{safe_tag}]")
    return f"<{safe_tag}>\n{sanitized}\n</{safe_tag}>"
