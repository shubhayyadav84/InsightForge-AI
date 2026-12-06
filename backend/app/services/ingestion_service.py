import csv
import io
import json
import re
from dataclasses import dataclass


@dataclass
class ParsedRecord:
    text: str
    timestamp: str | None = None


@dataclass
class IngestionResult:
    records: list[ParsedRecord]
    total_uploaded: int
    processed: int
    duplicates: int
    invalid_or_empty: int


def clean_text(text: str) -> str:
    """Normalize whitespace and strip control characters."""
    return re.sub(r"\s+", " ", text).strip()


def _extract_timestamp(row: dict) -> str | None:
    for key in ("timestamp", "date", "created_at", "createdAt", "time", "submitted_at"):
        val = row.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()[:32]
    return None


def parse_feedback_with_stats(
    raw_content: str,
    filename: str | None = None,
) -> IngestionResult:
    """Extract, clean, deduplicate, and track data quality metrics from CSV, JSON, or TXT."""
    ext = (filename or "").lower().rsplit(".", 1)[-1] if filename and "." in filename else ""
    raw_records: list[ParsedRecord] = []

    if ext == "json" or raw_content.lstrip().startswith(("[", "{")):
        try:
            data = json.loads(raw_content)
            rows = data if isinstance(data, list) else next(
                (data[k] for k in ("items", "feedback", "reviews", "data") if k in data and isinstance(data[k], list)),
                [],
            )
            for row in rows:
                if isinstance(row, str):
                    raw_records.append(ParsedRecord(text=row))
                elif isinstance(row, dict):
                    text_val = ""
                    for key in ("feedback", "text", "comment", "review", "message", "body"):
                        if key in row and isinstance(row[key], str):
                            text_val = row[key]
                            break
                    if not text_val:
                        text_val = next((v for v in row.values() if isinstance(v, str)), "")
                    raw_records.append(ParsedRecord(text=text_val, timestamp=_extract_timestamp(row)))
        except json.JSONDecodeError:
            raw_records = [ParsedRecord(text=line) for line in raw_content.splitlines()]
    elif ext == "csv":
        reader = csv.DictReader(io.StringIO(raw_content))
        if reader.fieldnames:
            target_col = next(
                (f for f in reader.fieldnames if f.lower() in {"feedback", "text", "review", "comment", "message"}),
                reader.fieldnames[0],
            )
            for row in reader:
                val = row.get(target_col) or ""
                raw_records.append(ParsedRecord(text=val, timestamp=_extract_timestamp(row)))
        else:
            raw_records = [ParsedRecord(text=line) for line in raw_content.splitlines()]
    else:
        raw_records = [ParsedRecord(text=line) for line in raw_content.splitlines()]

    total_uploaded = len(raw_records)
    invalid_or_empty = 0
    duplicates = 0
    seen: set[str] = set()
    valid_records: list[ParsedRecord] = []

    for rec in raw_records:
        cleaned = clean_text(rec.text)
        if len(cleaned) < 4:
            invalid_or_empty += 1
            continue
        key = cleaned.lower()
        if key in seen:
            duplicates += 1
            continue
        seen.add(key)
        valid_records.append(ParsedRecord(text=cleaned, timestamp=rec.timestamp))

    return IngestionResult(
        records=valid_records[:200],
        total_uploaded=total_uploaded,
        processed=len(valid_records[:200]),
        duplicates=duplicates,
        invalid_or_empty=invalid_or_empty,
    )
