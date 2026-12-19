"""Deterministic rule-based action item extractor.

Used as a reliable fallback when no Gemini API key is configured or the LLM call fails/times out.
"""

from __future__ import annotations

import re
from datetime import date, timedelta

from .schemas import ExtractedTask

WEEKDAYS: dict[str, int] = {
    "monday": 0,
    "mon": 0,
    "tuesday": 1,
    "tue": 1,
    "tues": 1,
    "wednesday": 2,
    "wed": 2,
    "thursday": 3,
    "thu": 3,
    "thur": 3,
    "thurs": 3,
    "friday": 4,
    "fri": 4,
    "saturday": 5,
    "sat": 5,
    "sunday": 6,
    "sun": 6,
}

MONTHS: dict[str, int] = {
    "jan": 1,
    "january": 1,
    "feb": 2,
    "february": 2,
    "mar": 3,
    "march": 3,
    "apr": 4,
    "april": 4,
    "may": 5,
    "jun": 6,
    "june": 6,
    "jul": 7,
    "july": 7,
    "aug": 8,
    "august": 8,
    "sep": 9,
    "sept": 9,
    "september": 9,
    "oct": 10,
    "october": 10,
    "nov": 11,
    "november": 11,
    "dec": 12,
    "december": 12,
}

GENERIC_OWNERS = {
    "someone",
    "somebody",
    "anyone",
    "anybody",
    "nobody",
    "everyone",
    "everybody",
    "team",
    "we",
    "they",
    "all",
    "tbd",
    "unassigned",
    "owner",
    "action",
    "todo",
    "item",
    "this",
    "that",
    "it",
    "please",
    "need",
    "needs",
    "should",
    "must",
    "will",
}

METADATA_LINE_RE = re.compile(
    r"^(attendees|participants|present|date|time|location|agenda|title|subject|meeting|notes|decisions?|summary|context)\s*[:\-]",
    re.IGNORECASE,
)

DECISION_LINE_RE = re.compile(
    r"^(we\s+(agreed|decided|resolved|aligned|confirmed)|agreed\s+(to|that)|decided\s+(to|that)|decision\s*[:\-]|fyi\s*[:\-]|note\s*[:\-])",
    re.IGNORECASE,
)

EXPLICIT_PREFIX_RE = re.compile(
    r"^(action\s+items?|action|todo|to-do|follow[\s\-]?up|task|ai)\s*[:\-]\s*",
    re.IGNORECASE,
)

BULLET_RE = re.compile(r"^\s*(?:[-*•–—]|\d+[.)]|\[\s?[xX]?\s?\])\s+")

MODAL_PATTERN_RE = re.compile(
    r"^(?P<subject>@?[A-Z][a-zA-Z'’-]+(?:\s+(?!(?:will|needs?|has|should|must|to|is|going)\b)[A-Z][a-zA-Z'’-]+)?)\s+"
    r"(?i:(?:will|needs?\s+to|has\s+to|should|must|to|is\s+to|going\s+to))\s+"
    r"(?P<rest>.+)$"
)

ASSIGNED_TO_RE = re.compile(
    r"\b(?:owner|assigned\s+to|assignee)\s*[:\-]?\s*@?([A-Z][a-zA-Z'’-]+(?:\s+[A-Z][a-zA-Z'’-]+)?)",
    re.IGNORECASE,
)

AT_MENTION_RE = re.compile(r"@([A-Za-z][A-Za-z0-9_'-]*)")

TRAILING_OWNER_RE = re.compile(
    r"[\(\[]\s*(?:owner\s*[:\-]\s*)?@?([A-Z][a-zA-Z'’-]+)\s*[\)\]]\s*$"
)

# Date patterns
ISO_DATE_RE = re.compile(
    r"(?:\b(?:by|before|on|due|due\s+by|until)\s+)?\b(\d{4}-\d{2}-\d{2})\b",
    re.IGNORECASE,
)

DMY_SLASH_RE = re.compile(
    r"(?:\b(?:by|before|on|due|due\s+by|until)\s+)?\b(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?\b",
    re.IGNORECASE,
)

MONTH_DAY_RE = re.compile(
    r"(?:\b(?:by|before|on|due|due\s+by|until)\s+)?\b"
    r"(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
    r"\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b",
    re.IGNORECASE,
)

DAY_MONTH_RE = re.compile(
    r"(?:\b(?:by|before|on|due|due\s+by|until)\s+)?\b"
    r"(\d{1,2})(?:st|nd|rd|th)?\s+"
    r"(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
    r"\.?(?:,?\s+(\d{4}))?\b",
    re.IGNORECASE,
)

NEXT_WEEKDAY_RE = re.compile(
    r"(?:\b(?:by|before|on|due|due\s+by|until)\s+)?\bnext\s+"
    r"(monday|mon|tuesday|tues?|wednesday|wed|thursday|thurs?|friday|fri|saturday|sat|sunday|sun)\b",
    re.IGNORECASE,
)

WEEKDAY_RE = re.compile(
    r"\b(?:(?:by|before|on|due|due\s+by|until|this)\s+)"
    r"(monday|mon|tuesday|tues?|wednesday|wed|thursday|thurs?|friday|fri|saturday|sat|sunday|sun)\b",
    re.IGNORECASE,
)

RELATIVE_KEYWORD_RE = re.compile(
    r"(?:\b(?:by|before|on|due|due\s+by|until)\s+)?\b(tomorrow|today|next\s+week|end\s+of\s+(?:the\s+)?week|eow)\b",
    re.IGNORECASE,
)

DATE_HEADER_RE = re.compile(
    r",\s*(?:\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2})\s*$"
)


def _safe_date(year: int, month: int, day: int) -> date | None:
    try:
        return date(year, month, day)
    except ValueError:
        return None


def _resolve_month_day(month: int, day: int, year_str: str | None, ref: date) -> date | None:
    if year_str:
        year = int(year_str)
        if year < 100:
            year += 2000
        return _safe_date(year, month, day)

    candidate = _safe_date(ref.year, month, day)
    if candidate is None:
        return None
    # If the date already passed more than 30 days ago, assume next year.
    if (ref - candidate).days > 30:
        next_year = _safe_date(ref.year + 1, month, day)
        return next_year or candidate
    return candidate


def _next_weekday(ref: date, target_weekday: int, force_next_week: bool = False) -> date:
    days_ahead = (target_weekday - ref.weekday()) % 7
    if days_ahead == 0:
        days_ahead = 7
    elif force_next_week:
        # "next Friday" when today is earlier in the week advances to the following week's Friday
        days_ahead += 7
    return ref + timedelta(days=days_ahead)


def _extract_deadline(text: str, meeting_date: date) -> tuple[date | None, str]:
    """Return (deadline, text_without_matched_date_phrase)."""

    def _strip(match: re.Match[str]) -> str:
        before = text[: match.start()].rstrip()
        after = text[match.end() :].lstrip(" ,.;")
        if before and after:
            return f"{before} {after}"
        return (before or after).strip()

    if match := ISO_DATE_RE.search(text):
        parsed = _safe_date(*map(int, match.group(1).split("-")))
        if parsed:
            return parsed, _strip(match)

    if match := MONTH_DAY_RE.search(text):
        month = MONTHS[match.group(1).lower()]
        day = int(match.group(2))
        parsed = _resolve_month_day(month, day, match.group(3), meeting_date)
        if parsed:
            return parsed, _strip(match)

    if match := DAY_MONTH_RE.search(text):
        day = int(match.group(1))
        month = MONTHS[match.group(2).lower()]
        parsed = _resolve_month_day(month, day, match.group(3), meeting_date)
        if parsed:
            return parsed, _strip(match)

    if match := DMY_SLASH_RE.search(text):
        first, second = int(match.group(1)), int(match.group(2))
        year_str = match.group(3)
        # Prefer DD/MM as specified in requirements ("25/12").
        day, month = first, second
        if month > 12 and day <= 12:
            day, month = second, first
        parsed = _resolve_month_day(month, day, year_str, meeting_date)
        if parsed:
            return parsed, _strip(match)

    if match := NEXT_WEEKDAY_RE.search(text):
        weekday = WEEKDAYS[match.group(1).lower()]
        return _next_weekday(meeting_date, weekday, force_next_week=True), _strip(match)

    if match := WEEKDAY_RE.search(text):
        weekday = WEEKDAYS[match.group(1).lower()]
        return _next_weekday(meeting_date, weekday, force_next_week=False), _strip(match)

    if match := RELATIVE_KEYWORD_RE.search(text):
        kw = re.sub(r"\s+", " ", match.group(1).lower())
        if kw == "today":
            return meeting_date, _strip(match)
        if kw == "tomorrow":
            return meeting_date + timedelta(days=1), _strip(match)
        if kw == "next week":
            return meeting_date + timedelta(days=7), _strip(match)
        if kw in {"end of week", "end of the week", "eow"}:
            days_to_fri = (4 - meeting_date.weekday()) % 7
            return meeting_date + timedelta(days=days_to_fri or 7), _strip(match)

    return None, text


def _normalize_owner(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = raw.strip().lstrip("@").strip(".,:;!?()[]{}")
    if not cleaned:
        return None
    if cleaned.lower() in GENERIC_OWNERS:
        return None
    if cleaned[0].islower():
        # Capitalize @alice -> Alice, while rejecting generic lowercase words caught earlier.
        if cleaned.isalpha() and len(cleaned) >= 2:
            return cleaned.capitalize()
        return None
    return cleaned


def _clean_title(text: str) -> str:
    cleaned = re.sub(r"\s+", " ", text).strip(" \t-–—:;,.")
    if not cleaned:
        return ""
    return cleaned[0].upper() + cleaned[1:]


def _split_candidates(notes: str) -> list[str]:
    """Split meeting notes into candidate lines / sentences."""
    candidates: list[str] = []
    for raw_line in notes.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        # Remove leading markdown bullet / checkbox / numbering.
        cleaned_line = BULLET_RE.sub("", line).strip()
        if not cleaned_line:
            continue
        # Split long paragraph lines on sentence boundaries, but keep prefixed single actions intact.
        if EXPLICIT_PREFIX_RE.match(cleaned_line) or cleaned_line.count(".") <= 1:
            candidates.append(cleaned_line)
        else:
            for sentence in re.split(r"(?<=[.!?])\s+", cleaned_line):
                sentence = sentence.strip()
                if sentence:
                    candidates.append(sentence)
    return candidates


def _is_non_task_line(line: str) -> bool:
    if METADATA_LINE_RE.match(line):
        return True
    if DECISION_LINE_RE.match(line):
        return True
    if QUESTION_LINE_RE.match(line) or line.endswith("?"):
        return True
    if DATE_HEADER_RE.search(line) and not re.search(
        r"\b(will|to|should|needs?\s+to|has\s+to|must)\b", line, re.IGNORECASE
    ):
        return True
    # Pure section headers like "Action items:" with no content
    if line.endswith(":") and len(line.split()) <= 4:
        return True
    return False


def _parse_candidate(candidate: str, meeting_date: date) -> ExtractedTask | None:
    snippet = candidate.strip()
    if len(snippet) < 4:
        return None

    has_explicit_prefix = bool(EXPLICIT_PREFIX_RE.match(snippet))
    if not has_explicit_prefix and _is_non_task_line(snippet):
        return None

    working = EXPLICIT_PREFIX_RE.sub("", snippet).strip()
    if not working:
        return None

    owner: str | None = None
    body = working
    matched_action = has_explicit_prefix

    # 1. Explicit "Owner: X" / "Assigned to X"
    if owner_match := ASSIGNED_TO_RE.search(body):
        owner = _normalize_owner(owner_match.group(1))
        body = (body[: owner_match.start()] + " " + body[owner_match.end() :]).strip()
        matched_action = True

    # 2. Trailing "(Name)" or "[Name]"
    if owner is None and (trail_match := TRAILING_OWNER_RE.search(body)):
        candidate_owner = _normalize_owner(trail_match.group(1))
        if candidate_owner:
            owner = candidate_owner
            body = body[: trail_match.start()].strip()
            matched_action = True

    # 3. "@name" mention anywhere in the line
    if owner is None and (at_match := AT_MENTION_RE.search(body)):
        candidate_owner = _normalize_owner(at_match.group(1))
        if candidate_owner:
            owner = candidate_owner
            # Remove the @mention if it looks like a standalone prefix/suffix or tag
            body = re.sub(r"\s+", " ", (body[: at_match.start()] + body[at_match.end() :])).strip()
            matched_action = True

    # 4. "<Subject> will/to/should/needs to/must <rest>"
    if modal_match := MODAL_PATTERN_RE.match(body):
        subject = modal_match.group("subject")
        rest = modal_match.group("rest")
        normalized = _normalize_owner(subject)
        if owner is None:
            owner = normalized
        body = rest
        matched_action = True
    elif re.search(r"\b(should|needs?\s+to|must|has\s+to|will)\b", body, re.IGNORECASE):
        matched_action = True

    if not matched_action:
        return None

    deadline, body_without_date = _extract_deadline(body, meeting_date)
    title = _clean_title(body_without_date) or _clean_title(body) or _clean_title(working)

    if not title:
        return None

    return ExtractedTask(
        title=title[:240],
        owner=owner,
        deadline=deadline,
        source_snippet=snippet[:500],
    )


QUESTION_LINE_RE = re.compile(
    r"^(?:open\s+questions?|questions?|unresolved|tbd|to\s+confirm|clarify)\s*[:\-]\s*",
    re.IGNORECASE,
)


def extract_with_rules(notes: str, meeting_date: date) -> list[ExtractedTask]:
    """Extract structured action items deterministically from plain-text meeting notes."""
    tasks: list[ExtractedTask] = []
    seen_snippets: set[str] = set()

    for candidate in _split_candidates(notes):
        task = _parse_candidate(candidate, meeting_date)
        if task is None:
            continue
        dedupe_key = task.source_snippet.lower()
        if dedupe_key in seen_snippets:
            continue
        seen_snippets.add(dedupe_key)
        tasks.append(task)

    return tasks


def extract_summary_with_rules(notes: str, meeting_date: date) -> tuple[list[ExtractedTask], list[str], list[str]]:
    """Extract tasks, key decisions, and unresolved questions deterministically."""
    tasks = extract_with_rules(notes, meeting_date)
    task_snippets = {t.source_snippet.lower() for t in tasks}

    decisions: list[str] = []
    open_questions: list[str] = []
    seen_decisions: set[str] = set()
    seen_questions: set[str] = set()

    for candidate in _split_candidates(notes):
        snippet = candidate.strip()
        if len(snippet) < 6 or snippet.lower() in task_snippets:
            continue

        if QUESTION_LINE_RE.match(snippet) or (snippet.endswith("?") and len(snippet.split()) >= 3):
            cleaned_q = QUESTION_LINE_RE.sub("", snippet).strip()
            if cleaned_q and cleaned_q.lower() not in seen_questions:
                seen_questions.add(cleaned_q.lower())
                open_questions.append(cleaned_q[:280])
            continue

        if DECISION_LINE_RE.match(snippet):
            cleaned_d = re.sub(r"^(?:decisions?|agreed|decided|note)\s*[:\-]\s*", "", snippet, flags=re.IGNORECASE).strip()
            if cleaned_d and cleaned_d.lower() not in seen_decisions:
                seen_decisions.add(cleaned_d.lower())
                decisions.append(cleaned_d[:280])

    return tasks, decisions, open_questions
