"""FastAPI entrypoint for the Meeting Action Tracker extraction API."""

from __future__ import annotations

import logging
import os
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from datetime import date

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .extract_llm import LLM_TIMEOUT_SECONDS, extract_with_llm, is_llm_configured
from .extract_rules import extract_summary_with_rules
from .schemas import ExtractRequest, ExtractResponse

load_dotenv()

logger = logging.getLogger("meeting_action_tracker")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(
    title="Meeting Action Tracker API",
    version="1.0.0",
    description="Stateless meeting notes action item extraction API (Gemini with rule-based fallback).",
)


def _allowed_origins() -> list[str]:
    raw = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173").strip()
    if not raw:
        return ["http://localhost:5173"]
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    messages: list[str] = []
    for err in exc.errors():
        loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
        msg = err.get("msg", "Invalid input")
        messages.append(f"{loc}: {msg}" if loc else msg)
    return JSONResponse(
        status_code=422,
        content={"error": "Invalid request", "detail": "; ".join(messages)},
    )


@app.exception_handler(Exception)
async def generic_exception_handler(_: Request, __: Exception) -> JSONResponse:
    # Never leak notes, keys, or internal stack traces to the client or logs.
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error", "detail": "Unable to process extraction request."},
    )


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/extract", response_model=ExtractResponse)
async def extract_actions(payload: ExtractRequest) -> ExtractResponse:
    meeting_date = payload.meeting_date or date.today()
    fallback_reason: str | None = None

    if is_llm_configured():
        # Hard wall-clock timeout using a worker thread so slow SDK calls always fall back at 8s.
        executor = ThreadPoolExecutor(max_workers=1)
        future = executor.submit(extract_with_llm, payload.notes, meeting_date, LLM_TIMEOUT_SECONDS)
        try:
            tasks, decisions, open_questions = future.result(timeout=LLM_TIMEOUT_SECONDS)
            logger.info("Extraction completed via llm (task_count=%d)", len(tasks))
            return ExtractResponse(
                method="llm",
                tasks=tasks,
                decisions=decisions,
                open_questions=open_questions,
            )
        except FuturesTimeoutError:
            fallback_reason = f"timeout_{int(LLM_TIMEOUT_SECONDS)}s"
            logger.warning("LLM extraction timed out after %.1fs; falling back to rules", LLM_TIMEOUT_SECONDS)
        except Exception as exc:
            # Log exception type, HTTP status, and safe enum reason only — never note content or API keys.
            status_code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
            err_name = type(exc).__name__
            api_status = getattr(exc, "status", None)
            safe_reason: str | None = None
            details = getattr(exc, "details", None)
            if isinstance(details, dict):
                raw_err = details.get("error")
                if isinstance(raw_err, dict):
                    err_details = raw_err.get("details")
                    if isinstance(err_details, list):
                        for entry in err_details:
                            if isinstance(entry, dict) and isinstance(entry.get("reason"), str):
                                safe_reason = entry["reason"]
                                break
            parts = [err_name]
            if status_code:
                parts.append(str(status_code))
            if safe_reason:
                parts.append(safe_reason)
            elif isinstance(api_status, str) and api_status:
                parts.append(api_status)
            fallback_reason = "_".join(parts)
            # Check message only for known safe keywords (never log raw message in case it echoes input).
            raw_msg = str(getattr(exc, "message", "") or "").lower()
            safe_hint = (
                "api_key_expired"
                if "expired" in raw_msg and "key" in raw_msg
                else "api_key_invalid"
                if ("api key" in raw_msg or "api_key" in raw_msg)
                else "model_not_found"
                if "not found" in raw_msg and "model" in raw_msg
                else "location_unsupported"
                if "location" in raw_msg or "region" in raw_msg or "country" in raw_msg
                else "json_mode_rejected"
                if "json" in raw_msg or "mime" in raw_msg
                else "schema_rejected"
                if "schema" in raw_msg or "property" in raw_msg or "nullable" in raw_msg
                else "temperature_rejected"
                if "temperature" in raw_msg
                else "system_instruction_rejected"
                if "instruction" in raw_msg
                else None
            )
            if safe_hint:
                fallback_reason = f"{fallback_reason}_{safe_hint}"
            logger.warning("LLM extraction failed (%s); falling back to rules", fallback_reason)
        finally:
            executor.shutdown(wait=False, cancel_futures=True)
    else:
        fallback_reason = "missing_api_key"
        logger.info("GEMINI_API_KEY not set; using rule-based extraction")

    tasks, decisions, open_questions = extract_summary_with_rules(payload.notes, meeting_date)
    logger.info("Extraction completed via rules (task_count=%d, reason=%s)", len(tasks), fallback_reason)
    return ExtractResponse(
        method="rules",
        tasks=tasks,
        decisions=decisions,
        open_questions=open_questions,
        fallback_reason=fallback_reason,
    )
