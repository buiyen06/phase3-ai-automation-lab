"""Build B2B qualified leads CSV/JSON and quarantine rejected rows."""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path
from typing import Any

from normalizers import (
    clean_text,
    normalize_city,
    normalize_company_name,
    normalize_email,
    normalize_employee_count,
    normalize_industry,
    normalize_lead_id,
    normalize_phone,
    normalize_website_and_domain,
)
from scorer import assign_tier, compute_fit_score

csv.field_size_limit(min(sys.maxsize, 1024 * 1024))

RAW_COLUMNS = [
    "lead_id",
    "company_name",
    "industry",
    "phone",
    "website",
    "email",
    "employee_count",
    "city",
]

QUALIFIED_COLUMNS = [
    "lead_id",
    "company_name",
    "industry",
    "phone",
    "website",
    "domain",
    "email",
    "employee_count",
    "city",
    "fit_score",
    "tier",
]

FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r", "\n")


def sanitize_csv_cell(value: Any) -> str:
    """Prevent spreadsheet formula injection while preserving plain text."""
    text = str(value if value is not None else "")
    if text and (text.startswith(("\t", "\r", "\n")) or text.lstrip().startswith(FORMULA_PREFIXES)):
        return f"'{text}"
    return text


def _completeness_score(record: dict[str, Any]) -> tuple[int, int, int]:
    """Score record completeness for deduplication tie-breaking."""
    base_fields = ["company_name", "industry", "phone", "website", "domain", "email", "city"]
    non_empty = sum(1 for key in base_fields if str(record.get(key, "")).strip() != "")
    has_employees = 1 if int(record.get("employee_count", 0) or 0) > 0 else 0
    has_email = 1 if str(record.get("email", "")).strip() else 0
    return (non_empty + has_employees, has_email, has_employees)


def _validate_and_normalize_row(raw_row: dict[str, str]) -> tuple[dict[str, Any] | None, str | None]:
    """Validate and normalize one B2B lead row."""
    lead_id = normalize_lead_id(raw_row.get("lead_id"))
    if not lead_id:
        return None, "missing_lead_id"

    company_name = normalize_company_name(raw_row.get("company_name"))
    if not company_name:
        return None, "missing_company_name"

    phone = normalize_phone(raw_row.get("phone"))
    if phone is None:
        return None, "invalid_phone"

    industry = normalize_industry(raw_row.get("industry"))
    website, domain = normalize_website_and_domain(raw_row.get("website"))
    email = normalize_email(raw_row.get("email"))
    employee_count = normalize_employee_count(raw_row.get("employee_count"))
    city = normalize_city(raw_row.get("city"))

    return (
        {
            "lead_id": lead_id,
            "company_name": company_name,
            "industry": industry,
            "phone": phone,
            "website": website,
            "domain": domain,
            "email": email,
            "employee_count": employee_count,
            "city": city,
        },
        None,
    )


def deduplicate_leads(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Merge duplicate leads sharing normalized domain (if non-empty) or phone."""
    kept: list[dict[str, Any] | None] = []
    by_phone: dict[str, int] = {}
    by_domain: dict[str, int] = {}

    for record in records:
        phone = record["phone"]
        domain = record["domain"]

        matched: list[int] = []
        if phone in by_phone:
            matched.append(by_phone[phone])
        if domain and domain in by_domain and by_domain[domain] not in matched:
            matched.append(by_domain[domain])

        if not matched:
            idx = len(kept)
            kept.append(record)
            by_phone[phone] = idx
            if domain:
                by_domain[domain] = idx
            continue

        primary_idx = matched[0]
        best = kept[primary_idx]
        assert best is not None
        for idx in matched[1:]:
            candidate = kept[idx]
            if candidate is not None and _completeness_score(candidate) > _completeness_score(best):
                best = candidate

        if _completeness_score(record) > _completeness_score(best):
            best = record

        for key_phone, mapped_idx in list(by_phone.items()):
            if mapped_idx in matched:
                by_phone[key_phone] = primary_idx
        for key_domain, mapped_idx in list(by_domain.items()):
            if mapped_idx in matched:
                by_domain[key_domain] = primary_idx
        for idx in matched:
            if idx != primary_idx:
                kept[idx] = None

        kept[primary_idx] = best
        by_phone[best["phone"]] = primary_idx
        if best["domain"]:
            by_domain[best["domain"]] = primary_idx

    return [item for item in kept if item is not None]


def run_pipeline(data_dir: Path | None = None) -> dict[str, Any]:
    """Execute full B2B lead cleaning, deduplication, scoring, and export."""
    base_dir = data_dir or Path(__file__).resolve().parent
    raw_path = base_dir / "raw_b2b_leads.csv"
    qualified_csv_path = base_dir / "qualified_leads.csv"
    rejected_csv_path = base_dir / "rejected_leads.csv"
    summary_json_path = base_dir / "lead_summary.json"

    raw_rows_count = 0
    valid_records: list[dict[str, Any]] = []
    rejected_rows: list[dict[str, str]] = []

    with raw_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            raw_rows_count += 1
            cleaned, error_reason = _validate_and_normalize_row(row)
            if error_reason is not None or cleaned is None:
                rejected = {col: clean_text(row.get(col)) for col in RAW_COLUMNS}
                rejected["error_reason"] = error_reason or "unknown_error"
                rejected_rows.append(rejected)
            else:
                valid_records.append(cleaned)

    deduped = deduplicate_leads(valid_records)
    for item in deduped:
        score = compute_fit_score(item)
        item["fit_score"] = score
        item["tier"] = assign_tier(score)

    scored_leads = sorted(deduped, key=lambda rec: (-int(rec["fit_score"]), rec["lead_id"]))
    tier_counts = {"A_HOT": 0, "B_WARM": 0, "C_COLD": 0}
    for lead in scored_leads:
        tier_counts[lead["tier"]] += 1

    summary: dict[str, Any] = {
        "total_raw": raw_rows_count,
        "total_clean": len(scored_leads),
        "total_rejected": len(rejected_rows),
        "tier_counts": tier_counts,
        "leads": scored_leads,
    }

    with qualified_csv_path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=QUALIFIED_COLUMNS)
        writer.writeheader()
        for lead in scored_leads:
            writer.writerow({k: sanitize_csv_cell(lead[k]) for k in QUALIFIED_COLUMNS})

    with rejected_csv_path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=[*RAW_COLUMNS, "error_reason"])
        writer.writeheader()
        for rejected in rejected_rows:
            writer.writerow({k: sanitize_csv_cell(rejected.get(k, "")) for k in [*RAW_COLUMNS, "error_reason"]})

    with summary_json_path.open("w", encoding="utf-8") as handle:
        json.dump(summary, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    return summary


if __name__ == "__main__":
    result = run_pipeline()
    print(
        f"Leads generated: {result['total_clean']} clean, "
        f"{result['total_rejected']} rejected, tiers={result['tier_counts']}"
    )
