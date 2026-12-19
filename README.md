# Ledger — Meeting Action Tracker

Turn pasted meeting notes into structured, trackable action items with clear owners, resolved deadlines, and honest flags for anything left unassigned or undated.

Built for the **TCULES / AI Product Engineering Internship Build Assessment (Challenge 06)**.

---

## Architecture

```text
┌─────────────────────────────┐         POST /api/extract          ┌────────────────────────────────────┐
│  Frontend (Vercel)          │ ─────────────────────────────────► │  Backend (Render Free Tier)        │
│  React + Vite + TypeScript  │ ◄───────────────────────────────── │  FastAPI (stateless Python API)    │
│  • Editorial/paper UI       │   { method: "llm"|"rules", tasks } │  1. Gemini SDK (8s hard timeout)   │
│  • localStorage persistence │                                    │     structured JSON + Pydantic     │
│  • @dnd-kit Kanban + List   │         GET /health (wake)         │  2. Deterministic rule fallback    │
│  • GSAP ScrollTrigger/Flip  │ ─────────────────────────────────► │     (missing key / error / timeout)│
└─────────────────────────────┘                                    └────────────────────────────────────┘
```

### Repo Layout

```text
/frontend
  src/
    api/extract.ts          API client with 60s timeout & /health wake-up ping
    store/useTasksStore.ts  Reducer + localStorage persistence + undo delete
    components/             Navbar, Hero, HowItWorks, Workspace, BoardView,
                            ListView, TaskCard, Footer, ThemeToggle, Toast, ConfirmModal
    styles/global.css       Paper/ink CSS variable system (8px grid, reduced-motion)
/backend
  app/
    main.py                 FastAPI app, CORS, JSON error handlers, 8s LLM timeout guard
    schemas.py              Shared Pydantic request/response models
    extract_llm.py          google-genai SDK structured JSON extractor
    extract_rules.py        Deterministic regex/date rule fallback extractor
  tests/
    test_extract_rules.py   Pytest suite covering sample notes, patterns & API errors
render.yaml                 Render Blueprint for backend deployment
```

---

## Key Decisions & Trade-Offs

| Decision | Choice | Rationale / Trade-off |
|---|---|---|
| **Extraction strategy** | Hybrid: Gemini (`gemini-3.5-flash-lite`) first, deterministic rules fallback | Gives natural-language accuracy when `GEMINI_API_KEY` is configured while guaranteeing zero-dependency reliability if the key is missing, rate-limited, or exceeds the 8s timeout. |
| **LLM safety** | Prompt marks notes strictly as untrusted data; Pydantic validates output; `owner`/`deadline` coerced to `null` when absent | Prevents prompt injection and hallucinated owners/dates. Never logs note content or API keys. |
| **Relative date rules** | `next week` resolves to `meeting_date + 7 days`; weekdays resolve strictly after `meeting_date`; DD/MM preferred for slash dates (`25/12`) | Simple, deterministic, and documented. Trade-off: ambiguous natural phrases like "early next month" are handled better by the LLM path than rules. |
| **Persistence** | Browser `localStorage` only (`ledger_tasks_v1`, `ledger_theme`, `ledger_view_mode`) | Zero auth/DB setup fits the 30-minute scope and keeps meeting notes private on the user's device. Trade-off: tasks don't sync across devices. |
| **Typography** | **Fraunces** (headlines & serif counters), **DM Sans** (UI), **JetBrains Mono** (dates & metadata) via Fontsource | Fraunces gives warm editorial authority like annotated minutes; bundling via Fontsource avoids external font flicker and layout shift. |
| **Drag-and-drop + fallback** | `@dnd-kit/core` (pointer, touch, keyboard sensors) plus a stamp-style status `<select>` on every card | Accessible and reliable across mouse, touch, and keyboard users. |
| **Render cold starts** | Quiet `GET /health` ping on page load + 60s extraction timeout with clear user message | Mitigates free-tier spin-up delays without failing prematurely. |
| **Motion** | GSAP (`useGSAP`, ScrollTrigger, Flip) wrapped in `gsap.matchMedia()` for `prefers-reduced-motion` | Keeps animations clean, GPU-composited (`transform`/`opacity`), and fully removable for users who prefer reduced motion. |
| **Single-page flow** | Editorial Hero → Pinned/Scrubbed 3-step How It Works → Full Action Ledger Workspace → Closing-CTA Footer | One click ("Open tracker" in floating pill navbar) jumps directly to the working app. |

---

## Local Setup

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # optional: add GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000
```

Run tests:

```bash
cd backend
pytest -v
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # optional: set VITE_API_BASE_URL (empty uses Vite proxy)
npm run dev
```

Build for production:

```bash
cd frontend
npm run build
```

---

## Environment Variables

### Backend (`backend/.env.example`)
| Variable | Required | Default | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | No | *(empty)* | Google AI Studio key. If empty, API falls back cleanly to rule-based extraction. |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model supporting structured JSON output. |
| `FRONTEND_ORIGIN` | Yes (prod) | `http://localhost:5173` | Allowed CORS origin(s), comma-separated. |

### Frontend (`frontend/.env.example`)
| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | Yes (prod) | *(empty → Vite proxy)* | Deployed Render API base URL (no trailing slash). |
| `VITE_REPO_URL` | No | GitHub repo URL | Link used in the footer. |

---

## Deployment

- **Backend (Render):** Connect this repo using [`render.yaml`](./render.yaml). Set `FRONTEND_ORIGIN` to your Vercel URL and optionally set `GEMINI_API_KEY`.
- **Frontend (Vercel):** Set **Root Directory** to `frontend`, **Build Command** to `npm run build`, **Output Directory** to `dist`, and set `VITE_API_BASE_URL` to your Render service URL.

---

## API Contract

- `GET /health` → `{"status": "ok"}`
- `POST /api/extract`
  - Request: `{"notes": "string (1..20000 chars)", "meeting_date": "YYYY-MM-DD (optional, defaults to today)"}`
  - Response: `{"method": "llm" | "rules", "tasks": [{"title": "...", "owner": "... | null", "deadline": "YYYY-MM-DD | null", "source_snippet": "..."}]}`

---

## How AI Was Used

- An AI coding agent was used to scaffold the FastAPI and React/TypeScript applications, draft the regex/date fallback extractor and pytest cases, build the editorial/paper CSS token system, and wire GSAP (`useGSAP`, `ScrollTrigger`, `Flip`) and `@dnd-kit`.
- All architecture choices, fallback behavior, security rules (no key exposure, no note logging, input cap, no `dangerouslySetInnerHTML`), and final verification tests were reviewed against the assessment checklist.
- The Gemini model name and current GSAP licensing/API were verified against current documentation before implementation.
