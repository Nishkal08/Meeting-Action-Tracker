"""Shared Pydantic models for extraction requests and responses."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ExtractedTask(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=240, description="Short, actionable task title.")
    owner: str | None = Field(default=None, max_length=80, description="Person explicitly assigned, or null.")
    deadline: date | None = Field(default=None, description="ISO date YYYY-MM-DD if stated, or null.")
    source_snippet: str = Field(min_length=1, max_length=500, description="Verbatim snippet from the notes.")

    @field_validator("owner", mode="before")
    @classmethod
    def empty_owner_to_none(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned or cleaned.lower() in {"null", "none", "n/a", "tbd", "unassigned", "unknown"}:
                return None
            return cleaned
        return value

    @field_validator("deadline", mode="before")
    @classmethod
    def empty_deadline_to_none(cls, value: object) -> object:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned or cleaned.lower() in {"null", "none", "n/a", "tbd"}:
                return None
            return cleaned
        return value


class ExtractRequest(BaseModel):
    notes: str = Field(min_length=1, max_length=20_000)
    meeting_date: date | None = None

    @field_validator("notes")
    @classmethod
    def notes_must_not_be_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Meeting notes cannot be empty.")
        return cleaned


class ExtractResponse(BaseModel):
    method: Literal["llm", "rules"]
    tasks: list[ExtractedTask]
    decisions: list[str] = Field(default_factory=list)
    open_questions: list[str] = Field(default_factory=list)
    fallback_reason: str | None = Field(
        default=None,
        description="Safe short diagnostic code when falling back to rules (never contains secrets or notes).",
    )
