"""Tests for the deterministic rule-based extractor and FastAPI endpoints."""

from __future__ import annotations

from datetime import date

from fastapi.testclient import TestClient

from app.extract_rules import extract_with_rules
from app.main import app

SAMPLE_NOTES = """Product sync, 19 Dec 2026
Attendees: Aarav, Meera, Rohan, Priya

- Aarav will finalize the pricing page copy by Friday.
- Meera to share the updated onboarding designs with engineering tomorrow.
- Rohan needs to fix the login timeout bug before 24 Dec.
- Someone should look into analytics for the new landing page.
- Action: Priya to schedule the customer interviews next week.
- We agreed to postpone the mobile release to January.
"""

MEETING_DATE = date(2026, 12, 19)  # Saturday


def test_sample_notes_extracts_five_tasks() -> None:
    tasks = extract_with_rules(SAMPLE_NOTES, MEETING_DATE)
    assert len(tasks) == 5

    # 1. Aarav - Friday (Dec 25, 2026)
    assert tasks[0].owner == "Aarav"
    assert tasks[0].deadline == date(2026, 12, 25)
    assert "pricing page copy" in tasks[0].title.lower()

    # 2. Meera - tomorrow (Dec 20, 2026)
    assert tasks[1].owner == "Meera"
    assert tasks[1].deadline == date(2026, 12, 20)
    assert "onboarding designs" in tasks[1].title.lower()

    # 3. Rohan - before 24 Dec (Dec 24, 2026)
    assert tasks[2].owner == "Rohan"
    assert tasks[2].deadline == date(2026, 12, 24)
    assert "login timeout bug" in tasks[2].title.lower()

    # 4. Someone - flagged (no owner, no deadline)
    assert tasks[3].owner is None
    assert tasks[3].deadline is None
    assert "analytics" in tasks[3].title.lower()

    # 5. Action: Priya - next week (+7 days => Dec 26, 2026)
    assert tasks[4].owner == "Priya"
    assert tasks[4].deadline == date(2026, 12, 26)
    assert "customer interviews" in tasks[4].title.lower()

    # Decision line excluded
    assert all("mobile release" not in t.title.lower() for t in tasks)


def test_various_patterns_and_date_formats() -> None:
    notes = """
    TODO: Update API documentation on 2026-12-30 @dev
    Send invoice to client by 25/12. Owner: Nina
    Assigned to Kabir: Prepare Q1 hiring plan by Dec 28.
    @sara should confirm the venue on Monday.
    """
    tasks = extract_with_rules(notes, MEETING_DATE)
    assert len(tasks) == 4

    assert tasks[0].owner == "Dev"
    assert tasks[0].deadline == date(2026, 12, 30)

    assert tasks[1].owner == "Nina"
    assert tasks[1].deadline == date(2026, 12, 25)

    assert tasks[2].owner == "Kabir"
    assert tasks[2].deadline == date(2026, 12, 28)

    assert tasks[3].owner == "Sara"
    assert tasks[3].deadline == date(2026, 12, 21)


def test_api_health_and_extract_fallback(monkeypatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    client = TestClient(app)

    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json() == {"status": "ok"}

    extract_res = client.post(
        "/api/extract",
        json={"notes": SAMPLE_NOTES, "meeting_date": "2026-12-19"},
    )
    assert extract_res.status_code == 200
    data = extract_res.json()
    assert data["method"] == "rules"
    assert len(data["tasks"]) == 5
    assert data["tasks"][3]["owner"] is None
    assert data["tasks"][3]["deadline"] is None


def test_api_validation_errors() -> None:
    client = TestClient(app)

    empty_res = client.post("/api/extract", json={"notes": "   "})
    assert empty_res.status_code == 422
    assert "error" in empty_res.json()

    oversized_res = client.post("/api/extract", json={"notes": "a" * 20_001})
    assert oversized_res.status_code == 422
    assert "error" in oversized_res.json()


def test_meeting_summary_extracts_decisions_and_questions() -> None:
    notes = SAMPLE_NOTES + "\n- Question: Should we add annual billing discount?\n- Open question: Who approves the pricing copy?\n"
    client = TestClient(app)
    res = client.post("/api/extract", json={"notes": notes, "meeting_date": "2026-12-19"})
    assert res.status_code == 200
    data = res.json()
    assert data["method"] == "rules"
    assert len(data["tasks"]) == 5
    assert len(data["decisions"]) == 1
    assert "mobile release" in data["decisions"][0].lower()
    assert len(data["open_questions"]) == 2
    assert "annual billing" in data["open_questions"][0].lower()
