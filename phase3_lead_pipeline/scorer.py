"""Lead scoring and tier classification for Phase 3 B2B lead pipeline."""

from __future__ import annotations

from typing import Any

PRIORITY_INDUSTRIES = {"F&B", "Giáo dục", "Y tế"}
SECONDARY_INDUSTRIES = {"Bán lẻ", "Dịch vụ"}
TARGET_CITIES = {"TP.HCM", "Hà Nội", "Đà Nẵng"}


def compute_fit_score(record: dict[str, Any]) -> int:
    """Compute exact 0-100 B2B fit score according to Phase 3 specification."""
    score = 0

    industry = record.get("industry", "")
    if industry in PRIORITY_INDUSTRIES:
        score += 30
    elif industry in SECONDARY_INDUSTRIES:
        score += 15

    if str(record.get("website", "")).strip():
        score += 25

    employee_count = int(record.get("employee_count", 0) or 0)
    if employee_count >= 10:
        score += 20
    elif 1 <= employee_count <= 9:
        score += 10

    if str(record.get("email", "")).strip():
        score += 15

    if record.get("city", "") in TARGET_CITIES:
        score += 10

    return score


def assign_tier(fit_score: int) -> str:
    """Map numeric fit_score to A_HOT, B_WARM, or C_COLD."""
    if fit_score >= 80:
        return "A_HOT"
    if fit_score >= 50:
        return "B_WARM"
    return "C_COLD"
