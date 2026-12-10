"""Automated pytest suite for Phase 3 B2B Lead Scoring Pipeline."""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

import pytest

from build_leads import QUALIFIED_COLUMNS, deduplicate_leads, run_pipeline, sanitize_csv_cell
from normalizers import (
    normalize_city,
    normalize_email,
    normalize_employee_count,
    normalize_industry,
    normalize_phone,
    normalize_website_and_domain,
)
from scorer import assign_tier, compute_fit_score

DATA_DIR = Path(__file__).resolve().parent


@pytest.fixture(scope="module")
def lead_outputs():
    """Run B2B lead pipeline and return summary JSON + qualified/rejected CSV rows."""
    summary = run_pipeline(DATA_DIR)
    loaded_summary = json.loads((DATA_DIR / "lead_summary.json").read_text(encoding="utf-8"))
    with (DATA_DIR / "qualified_leads.csv").open("r", encoding="utf-8-sig", newline="") as handle:
        qualified_rows = list(csv.DictReader(handle))
    with (DATA_DIR / "rejected_leads.csv").open("r", encoding="utf-8-sig", newline="") as handle:
        rejected_rows = list(csv.DictReader(handle))
    return summary, loaded_summary, qualified_rows, rejected_rows


def test_counts_and_rejected_reasons(lead_outputs) -> None:
    """Verify exact 25 raw, 20 clean, 2 rejected, and 3 deduplicated counts."""
    summary, loaded_summary, qualified_rows, rejected_rows = lead_outputs
    assert summary["total_raw"] == 25
    assert summary["total_clean"] == 20
    assert summary["total_rejected"] == 2
    assert loaded_summary == summary
    assert len(qualified_rows) == 20
    assert len(rejected_rows) == 2

    reasons = {row["lead_id"]: row["error_reason"] for row in rejected_rows}
    assert reasons == {
        "LD07": "missing_company_name",
        "LD09": "invalid_phone",
    }


def test_no_duplicate_phone_or_domain(lead_outputs) -> None:
    """No two clean leads may share the same phone or non-empty domain."""
    _, summary, _, _ = lead_outputs
    leads = summary["leads"]
    phones = [lead["phone"] for lead in leads]
    domains = [lead["domain"] for lead in leads if lead["domain"]]
    assert len(phones) == len(set(phones))
    assert len(domains) == len(set(domains))

    # LD01 must win over LD04 (has email), LD03 over LD24 (has email)
    ids = {lead["lead_id"] for lead in leads}
    assert "LD01" in ids and "LD04" not in ids
    assert "LD02" in ids and "LD11" not in ids
    assert "LD03" in ids and "LD24" not in ids


def test_scoring_range_tier_and_descending_order(lead_outputs) -> None:
    """Scores must be 0..100, match tier thresholds, and sort DESC."""
    _, summary, _, _ = lead_outputs
    leads = summary["leads"]
    scores = [lead["fit_score"] for lead in leads]
    assert all(type(s) is int and 0 <= s <= 100 for s in scores)
    assert scores == sorted(scores, reverse=True)

    counts = {"A_HOT": 0, "B_WARM": 0, "C_COLD": 0}
    for lead in leads:
        assert lead["fit_score"] == compute_fit_score(lead)
        assert lead["tier"] == assign_tier(lead["fit_score"])
        assert re.fullmatch(r"0\d{9}", lead["phone"])
        counts[lead["tier"]] += 1

    assert summary["tier_counts"] == counts
    by_id = {lead["lead_id"]: lead for lead in leads}
    assert by_id["LD01"]["fit_score"] == 100 and by_id["LD01"]["tier"] == "A_HOT"
    assert by_id["LD05"]["fit_score"] == 50 and by_id["LD05"]["tier"] == "B_WARM"
    assert by_id["LD13"]["fit_score"] == 20 and by_id["LD13"]["tier"] == "C_COLD"
    assert by_id["LD14"]["fit_score"] == 55 and by_id["LD14"]["tier"] == "B_WARM"


def test_utf8_bom_and_schema(lead_outputs) -> None:
    """qualified_leads.csv and rejected_leads.csv must begin with UTF-8 BOM."""
    _, _, qualified_rows, _ = lead_outputs
    assert list(qualified_rows[0].keys()) == QUALIFIED_COLUMNS
    assert (DATA_DIR / "qualified_leads.csv").read_bytes().startswith(b"\xef\xbb\xbf")
    assert (DATA_DIR / "rejected_leads.csv").read_bytes().startswith(b"\xef\xbb\xbf")


def test_csv_formula_injection_and_abnormal_inputs(tmp_path: Path) -> None:
    """Ensure CSV export neutralizes Excel formulas and pipeline handles malformed URLs safely."""
    raw_csv = tmp_path / "raw_b2b_leads.csv"
    raw_csv.write_text(
        "\n".join(
            [
                "lead_id,company_name,industry,phone,website,email,employee_count,city",
                'LD90,=CMD("calc"),F&B,0912345678,javascript:alert(1),bad_email,abc,HCM',
                'LD91,+Evil Corp,khác,0987654321,http://127.0.0.1/internal,ok@corp.vn,15-20,HN',
                'LD92,-BadPhone,Y tế,123,https://169.254.169.254/latest,a@b.vn,10,Đà Nẵng',
            ]
        ),
        encoding="utf-8",
    )

    summary = run_pipeline(tmp_path)
    assert summary["total_clean"] == 2
    assert summary["total_rejected"] == 1

    q_text = (tmp_path / "qualified_leads.csv").read_text(encoding="utf-8-sig")
    r_text = (tmp_path / "rejected_leads.csv").read_text(encoding="utf-8-sig")
    assert "'=CMD" in q_text
    assert "'+Evil Corp" in q_text
    assert "'-BadPhone" in r_text
    assert sanitize_csv_cell("@SUM(1,1)") == "'@SUM(1,1)"


def test_normalizer_edge_cases() -> None:
    """Check individual B2B normalizers and domain/phone deduplication."""
    assert normalize_phone("(+84) 903 778 899") == "0903778899"
    assert normalize_phone("84909334455") == "0909334455"
    assert normalize_phone("091234") is None
    assert normalize_industry("f&b") == "F&B"
    assert normalize_industry("y tế") == "Y tế"
    assert normalize_website_and_domain("https://www.nhahangsen.vn/menu") == (
        "https://www.nhahangsen.vn/menu",
        "nhahangsen.vn",
    )
    assert normalize_website_and_domain("chưa có") == ("", "")
    assert normalize_website_and_domain("http://127.0.0.1/secret") == ("", "")
    assert normalize_email("TEST@Domain.VN") == "test@domain.vn"
    assert normalize_email("khonghople_email") == ""
    assert normalize_employee_count("18-25") == 18
    assert normalize_employee_count("35 nhân sự") == 35
    assert normalize_employee_count("unknown") == 0
    assert normalize_city("TPHCM") == "TP.HCM"
    assert normalize_city("HN") == "Hà Nội"
    assert len(deduplicate_leads([
        {"lead_id": "A", "company_name": "X", "industry": "F&B", "phone": "0901112223", "website": "", "domain": "", "email": "", "employee_count": 0, "city": ""},
        {"lead_id": "B", "company_name": "Y", "industry": "F&B", "phone": "0901112223", "website": "https://x.vn", "domain": "x.vn", "email": "a@x.vn", "employee_count": 10, "city": "Hà Nội"},
    ])) == 1


def test_adversarial_regressions_python() -> None:
    """Regression tests for Unicode digits, thousand separators, URL userinfo smuggling, and cluster dedup."""
    assert normalize_phone("0٩١٢٣٤٥٦٧٨") is None
    assert normalize_employee_count("1,500 nhân sự") == 1500
    assert normalize_website_and_domain("https://trusted.vn@evil.com/login") == ("", "")
    assert sanitize_csv_cell("  =CMD('calc')") == "'  =CMD('calc')"
    assert sanitize_csv_cell("\n=HYPERLINK()") == "'\n=HYPERLINK()"

    merged_cluster = deduplicate_leads([
        {"lead_id": "A", "company_name": "Cty X", "industry": "F&B", "phone": "0911111111", "website": "", "domain": "", "email": "", "employee_count": 0, "city": ""},
        {"lead_id": "B", "company_name": "Cty X", "industry": "F&B", "phone": "0922222222", "website": "https://x.vn", "domain": "x.vn", "email": "", "employee_count": 0, "city": ""},
        {"lead_id": "C", "company_name": "Cty X", "industry": "F&B", "phone": "0911111111", "website": "https://x.vn", "domain": "x.vn", "email": "a@x.vn", "employee_count": 20, "city": "Hà Nội"},
        {"lead_id": "D", "company_name": "Cty X", "industry": "F&B", "phone": "0922222222", "website": "", "domain": "", "email": "", "employee_count": 0, "city": ""},
    ])
    assert len(merged_cluster) == 1
    assert merged_cluster[0]["lead_id"] == "C"
