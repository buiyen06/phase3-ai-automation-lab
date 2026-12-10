"""Pure normalization helpers for Phase 3 B2B lead cleaning."""

from __future__ import annotations

import ipaddress
import re
from typing import Optional
from urllib.parse import urlparse

INDUSTRY_MAP: dict[str, str] = {
    "f&b": "F&B",
    "giáo dục": "Giáo dục",
    "y tế": "Y tế",
    "bán lẻ": "Bán lẻ",
    "dịch vụ": "Dịch vụ",
    "khác": "Khác",
}

CITY_ALIASES: dict[str, str] = {
    "hcm": "TP.HCM",
    "tphcm": "TP.HCM",
    "tp hcm": "TP.HCM",
    "tp.hcm": "TP.HCM",
    "tp. hcm": "TP.HCM",
    "hồ chí minh": "TP.HCM",
    "tp. hồ chí minh": "TP.HCM",
    "hn": "Hà Nội",
    "hà nội": "Hà Nội",
    "ha noi": "Hà Nội",
    "đà nẵng": "Đà Nẵng",
    "da nang": "Đà Nẵng",
}

EMPTY_WEBSITE_TOKENS = {"", "none", "chưa có", "chua co", "-", "n/a", "na", "null", "không có"}
EMAIL_RE = re.compile(r"^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$")
HOST_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]{1,63})+$")


def clean_text(value: Optional[str]) -> str:
    """Trim whitespace and collapse repeated spaces."""
    if value is None:
        return ""
    return re.sub(r"\s+", " ", value.strip())


def normalize_lead_id(value: Optional[str]) -> str:
    """Remove whitespace and uppercase lead identifier."""
    return re.sub(r"\s+", "", clean_text(value)).upper()


def normalize_company_name(value: Optional[str]) -> str:
    """Normalize whitespace in company names while respecting max safe length."""
    return clean_text(value)[:200]


def normalize_industry(value: Optional[str]) -> str:
    """Normalize industry variants into the 6 canonical labels."""
    cleaned = clean_text(value).lower()
    return INDUSTRY_MAP.get(cleaned, "Khác")


def normalize_phone(value: Optional[str]) -> Optional[str]:
    """Normalize Vietnamese phone numbers to 10 digits starting with 0."""
    cleaned = clean_text(value)
    if not cleaned:
        return None

    compact = re.sub(r"[\s.\-()]+", "", cleaned)
    if compact.startswith("+"):
        compact = compact[1:]
        if not compact.startswith("84"):
            return None
        compact = "0" + compact[2:]
    elif compact.startswith("84"):
        compact = "0" + compact[2:]

    return compact if re.fullmatch(r"0\d{9}", compact, re.ASCII) else None


def _is_public_hostname(hostname: str) -> bool:
    """Reject localhost, IP literals, and malformed hostnames."""
    if not hostname or hostname == "localhost":
        return False
    try:
        ipaddress.ip_address(hostname)
        return False
    except ValueError:
        pass
    return bool(HOST_RE.fullmatch(hostname))


def normalize_website_and_domain(value: Optional[str]) -> tuple[str, str]:
    """Normalize website URL and extract lowercase domain without leading www."""
    cleaned = clean_text(value)
    if cleaned.lower() in EMPTY_WEBSITE_TOKENS:
        return "", ""

    lowered = cleaned.lower()
    if re.match(r"^(javascript|data|vbscript|file):", lowered):
        return "", ""

    candidate = cleaned if re.match(r"^https?://", lowered) else f"https://{cleaned}"
    parsed = urlparse(candidate)
    if parsed.username is not None or parsed.password is not None or "@" in parsed.netloc:
        return "", ""
    if any(ch.isspace() for ch in candidate):
        return "", ""

    hostname = (parsed.hostname or "").lower().rstrip(".")
    if not _is_public_hostname(hostname):
        return "", ""

    domain = hostname[4:] if hostname.startswith("www.") else hostname
    try:
        port_part = f":{parsed.port}" if parsed.port else ""
    except ValueError:
        return "", ""
    path_part = parsed.path or ""
    query_part = f"?{parsed.query}" if parsed.query else ""
    normalized_url = f"https://{hostname}{port_part}{path_part}{query_part}"
    return normalized_url, domain


def normalize_email(value: Optional[str]) -> str:
    """Lowercase and validate basic email structure; return empty string if invalid."""
    cleaned = clean_text(value).lower()
    if not cleaned or not EMAIL_RE.fullmatch(cleaned):
        return ""
    return cleaned


def normalize_employee_count(value: Optional[str]) -> int:
    """Extract non-negative integer headcount; use lower bound for ranges."""
    cleaned = clean_text(value)
    if not cleaned:
        return 0

    # Strip thousand separators (e.g. "1,500" or "1.200") cleanly before numeric extraction.
    compact_num = re.sub(r"(?<=\d)[.,](?=\d{3}(?:\D|$))", "", cleaned, flags=re.ASCII)

    range_match = re.search(r"(\d+)\s*[-–]\s*(\d+)", compact_num, re.ASCII)
    if range_match:
        count = int(range_match.group(1))
        return count if count > 0 else 0

    single_match = re.search(r"(-?\d+)", compact_num, re.ASCII)
    if single_match:
        count = int(single_match.group(1))
        return count if count > 0 else 0

    return 0


def normalize_city(value: Optional[str]) -> str:
    """Canonicalize Vietnamese major city abbreviations and clean whitespace."""
    cleaned = clean_text(value)
    if not cleaned:
        return ""
    return CITY_ALIASES.get(cleaned.lower(), cleaned)
