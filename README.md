# Reality Check AI

> *"Great dreams aren't killed by reality — they're refined by it."*

An evidence-based AI that tells you whether you're **overthinking**, **overly optimistic**, or genuinely **realistic** about any topic — and then shows you exactly why, with real facts, real success stories, and a concrete action plan.

Built by **Srikar Devulapalli**.

---

## What it does

Most people either catastrophize ("this will never work") or wear rose-tinted glasses ("this can't fail"). Reality Check AI cuts through both.

You describe what you're thinking about — a startup idea, a career move, an investment, a fear, a plan — and the system extracts your assumptions, searches the web in real time, fact-checks every claim, scores your thinking on three independent axes, and returns an evidence-based verdict with a concrete path forward.

The full reasoning chain streams live to your screen so you can see exactly what the AI searched, what it found, and how it connected the dots.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                          BROWSER (React + Vite)                      │
│                                                                      │
│  ┌──────────────┐    EventSource (SSE)    ┌────────────────────────┐ │
│  │  Chat Input  │ ──── POST /analyze ───► │   Results Panel        │ │
│  │  + Examples  │                         │   ├─ Score Gauges      │ │
│  └──────────────┘                         │   ├─ Verdict + Why     │ │
│                                           │   ├─ Recommendation    │ │
│  ┌──────────────────────────────────────┐ │   ├─ Action Plan       │ │
│  │         Live Trace Timeline          │ │   ├─ Success Cases     │ │
│  │  S1 ──► S2 ──► S3 ──► S4 ──► S5    │ │   ├─ Fact Checks       │ │
│  │  each step animates in as it runs   │ │   └─ Trace (completed) │ │
│  └──────────────────────────────────────┘ └────────────────────────┘ │
└─────────────────────────────┬────────────────────────────────────────┘
                              │  Server-Sent Events (text/event-stream)
                              │  Events: trace_update | result | error | done
                              ▼
┌──────────────────────────────────────────────────────────────────────┐
│                      BACKEND (FastAPI + Python)                      │
│                                                                      │
│  POST /analyze/stream                                                │
│       │                                                              │
│       ▼                                                              │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                    RealityCheckAgent.run()                      │ │
│  │                                                                 │ │
│  │  Step 1          Step 2           Step 3                        │ │
│  │  Intent      Web Search       Fact Evaluation                   │ │
│  │  Analysis    (parallel)       (cross-reference)                 │ │
│  │  [Haiku]     [Tavily API]     [Sonnet]                          │ │
│  │     │             │                │                            │ │
│  │     ▼             ▼                ▼                            │ │
│  │  Step 4                        Step 5                           │ │
│  │  Reality Scoring            Recommendation                      │ │
│  │  [Haiku]                    [Sonnet]                            │ │
│  │                                                                 │ │
│  │  Every step yields a trace_update SSE event before completing   │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  External APIs                                                       │
│  ├─ Anthropic API  (claude-haiku-4-5 + claude-sonnet-4-6)           │
│  └─ Tavily API     (real-time web search, purpose-built for LLMs)   │
└──────────────────────────────────────────────────────────────────────┘
```

### Component map

| File | Role |
|---|---|
| `backend/agent.py` | Orchestrates the full 5-step pipeline, yields SSE events |
| `backend/prompts.py` | All LLM prompts — one per step, carefully structured for JSON output |
| `backend/schemas.py` | Pydantic models for every data shape (Claim, FactCheck, ScoreBreakdown, …) |
| `backend/tools.py` | Tavily search client + DuckDuckGo fallback + parallel batch runner |
| `backend/main.py` | FastAPI app — two endpoints: `/analyze/stream` (SSE) and `/analyze` (blocking) |
| `frontend/src/App.jsx` | Root component — SSE consumer, state machine, layout |
| `frontend/src/components/ScoreGauge.jsx` | Animated SVG arc gauge for each score |
| `frontend/src/components/VerdictBadge.jsx` | Verdict card with collapsible "why" explanation |
| `frontend/src/components/TraceTimeline.jsx` | Live step-by-step trace with expandable JSON |
| `frontend/src/components/FactCheckList.jsx` | Per-claim verdict cards with source links |
| `frontend/src/components/ActionPlan.jsx` | Interactive checklist with progress bar |
| `frontend/src/components/SuccessCases.jsx` | Real-world success story cards |
| `frontend/src/components/RecommendationCard.jsx` | Main recommendation + key insights |

---

## Workflow — step by step

### Step 1 · Intent Analysis `[Haiku]`

**Input:** raw user text + topic  
**What happens:** The model reads the statement and does three things simultaneously — summarises the user's overall stance in one sentence, identifies the emotional tone (anxious / excited / hopeful / fearful / confident / neutral), and extracts 3–6 claims. Claims are typed as `fact`, `assumption`, `prediction`, or `emotional`, and ranked by importance. The model is specifically prompted to surface *implicit* assumptions — things the user didn't say out loud but is clearly assuming.

**Output example:**
```json
{
  "user_stance_summary": "The user believes their idea's uniqueness guarantees success despite knowing the base rate is poor.",
  "emotional_tone": "confident",
  "claims": [
    { "id": "c1", "text": "My idea is unique — nobody else has thought of it", "type": "assumption", "importance": "high" },
    { "id": "c2", "text": "Uniqueness is the primary driver of startup success", "type": "assumption", "importance": "high" },
    { "id": "c3", "text": "Most startups fail", "type": "fact", "importance": "medium" }
  ]
}
```

**Why Haiku:** This is schema-constrained extraction from a short text. The prompt is explicit about the output structure. Haiku handles this reliably.

---

### Step 2 · Web Search `[Tavily API — no LLM]`

**Input:** claims from Step 1  
**What happens:** All `high` and `medium` importance claims are searched in parallel (asyncio semaphore, max 3 concurrent). For each claim, a search query is constructed by combining the topic + claim text + "statistics data evidence 2024". Tavily returns ranked, pre-cleaned snippets purpose-built for LLM consumption. If Tavily is unavailable, the system falls back to DuckDuckGo's instant-answer API.

**Why parallel:** Claims are independent. Firing them sequentially would add N × latency. Running them concurrently collapses N searches into the time of ~1–2.

**Output:** A map of `claim_id → { query, results[] }` with up to 4 sources per claim.

---

### Step 3 · Fact Evaluation `[Sonnet]`

**Input:** all claims + their search results bundled into a single prompt  
**What happens:** The model reads every claim alongside the actual web snippets retrieved for it, then produces a structured verdict for each: `accurate`, `inaccurate`, `partially_accurate`, or `unverifiable`. For each verdict it also writes a `reality_summary` (2–3 sentences citing specific numbers from the sources), assigns a `confidence` score, and labels the `bias_direction` — whether the user was leaning `too_negative`, `too_positive`, or `balanced` on that specific claim.

**Why Sonnet:** This step requires reading multiple documents simultaneously, reconciling potentially conflicting sources, and producing nuanced judgements. The quality of the entire downstream analysis depends on these verdicts being accurate — this is where you pay for the better model.

---

### Step 4 · Reality Scoring `[Haiku]`

**Input:** the fact-check verdicts (pre-summarised as bullet points), user stance, emotional tone  
**What happens:** The model scores three independent dimensions, each 0–100:

| Score | What it measures | High = |
|---|---|---|
| **Overthinking** | Degree of catastrophising or paralysis | Fears are outsized vs evidence |
| **Over-Optimism** | Degree of ignoring measurable risks | Rosy assumptions contradict facts |
| **Realism** | Calibration to actual evidence | Views closely match what data shows |

These are independent — someone can score high on Overthinking *and* high on Realism (e.g. "correctly worried but spiralling"). The dominant pattern becomes the `verdict`. A plain-language `why_this_verdict` field is also generated here, written directly to the user ("You got one thing right… but here's where the gap opens…").

**Why Haiku:** The hard reasoning work was done in Step 3. Step 4 receives a clean, pre-digested fact summary and maps it to numbers + a verdict. This is a structured classification task — well within Haiku's capability.

---

### Step 5 · Recommendation `[Sonnet]`

**Input:** verdict, all three scores, verified facts  
**What happens:** The model generates four outputs as a single JSON object:

- **`recommendation`** — 3–5 sentence evidence-based summary of what to actually do, written warmly in second person, citing specific statistics
- **`success_cases`** — 3 real, named examples of people or companies who succeeded in a similar situation, with what they did differently and concrete outcomes
- **`action_steps`** — 5 ordered, specific steps ("Interview 20 potential customers using the Mom Test in the next 30 days" — not "do research")
- **`key_insights`** — 3 punchy reframes, each anchored to a specific data point

**Why Sonnet:** Generating grounded success cases requires the model to recall specific real-world knowledge accurately. The action steps must be concretely sequenced. The insights must be specific, not generic. This is the step users see most — it's worth the cost.

---

### Streaming — how the frontend stays live

The backend is a single `async def` generator. Every time a step starts or completes, it `yield`s an SSE event:

```
data: {"type": "trace_update", "data": {"step_id": "s1", "status": "running", ...}}

data: {"type": "trace_update", "data": {"step_id": "s1", "status": "completed", "duration_ms": 820, ...}}

data: {"type": "trace_update", "data": {"step_id": "s2", "status": "running", ...}}
...
data: {"type": "result", "data": { ...full AnalysisResult... }}

data: {"type": "done"}
```

The React frontend opens a `fetch` stream, reads chunks line by line, and calls `setTraces()` on each `trace_update`. This gives the live "watch the AI think" effect — each step card animates in and updates from `running` to `completed` in real time, including timing and collapsible JSON output.

---

## Model selection rationale

| Step | Model | Cost/MTok (in·out) | Reason |
|---|---|---|---|
| Intent Analysis | `claude-haiku-4-5-20251001` | $0.80 · $4 | Schema-constrained extraction from short text |
| Web Search | Tavily API (not LLM) | ~$0.004/search | No LLM needed — pure retrieval |
| Fact Evaluation | `claude-sonnet-4-6` | $3 · $15 | Cross-document reasoning, nuanced verdicts |
| Reality Scoring | `claude-haiku-4-5-20251001` | $0.80 · $4 | Structured scoring from a pre-summarised list |
| Recommendation | `claude-sonnet-4-6` | $3 · $15 | Grounded success cases + ordered action plan |

**Estimated cost per request:** ~$0.05–0.08, versus ~$0.10–0.15 if all steps used Sonnet. The split reduces inference cost by roughly 50% with no quality degradation on the lighter steps.

---

## Tech stack

| Layer | Technology |
|---|---|
| LLM (reasoning steps) | Claude Sonnet 4.6 (`claude-sonnet-4-6`) |
| LLM (extraction steps) | Claude Haiku 4.5 (`claude-haiku-4-5-20251001`) |
| Web search | Tavily (LLM-optimised), DuckDuckGo fallback |
| Backend | FastAPI, Python 3.11, asyncio, SSE |
| Frontend | React 18, Vite, Tailwind CSS |
| Animations | Framer Motion |
| Icons | Lucide React |
| Deployment | Railway (backend) · Vercel (frontend) |

---

## Running locally

### Prerequisites
- Python 3.11+
- Node 18+
- [Anthropic API key](https://console.anthropic.com)
- [Tavily API key](https://app.tavily.com) — free tier is enough

### Setup

```bash
git clone https://github.com/YOUR_USERNAME/reality-check-ai.git
cd reality-check-ai

# Configure secrets
cp backend/.env.example backend/.env
# Fill in ANTHROPIC_API_KEY and TAVILY_API_KEY

# Start everything
chmod +x start.sh && ./start.sh
```

Or manually in two terminals:

```bash
# Terminal 1 — backend (port 8000)
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2 — frontend (port 5173)
cd frontend
npm install && npm run dev
```

Open **http://localhost:5173**. API docs at **http://localhost:8000/docs**.

---

## Deploying live (~$5/month total)

### Backend → Railway

1. New project → Deploy from GitHub → root directory: `backend/`
2. Railway auto-detects `railway.toml` — no config needed
3. Set environment variables:
   ```
   ANTHROPIC_API_KEY   = sk-ant-...
   TAVILY_API_KEY      = tvly-...
   ALLOWED_ORIGINS     = https://your-app.vercel.app
   RATE_LIMIT          = 10/hour        # optional — per-IP cap on /analyze (default 10/hour)
   ```
4. Copy the generated service URL

> **Abuse protection:** `/analyze` and `/analyze/stream` are rate-limited per client IP
> (via `slowapi`, keyed on `X-Forwarded-For` so it works behind Railway's proxy). Tune with
> the `RATE_LIMIT` env var — e.g. `5/minute`, `20/hour`, or `100/day`. `/health` is never limited.

### Frontend → Vercel (free)

1. New project → Import repo → root directory: `frontend/`
2. Framework preset: **Vite**
3. Set environment variable:
   ```
   VITE_BACKEND_URL = https://your-backend.up.railway.app
   ```
4. Deploy

---

## API reference

### `POST /analyze/stream`
Streams SSE events as the pipeline runs. Use this for any UI integration.

```bash
curl -X POST http://localhost:8000/analyze/stream \
  -H "Content-Type: application/json" \
  -d '{"topic":"Startup","user_statement":"My idea is unique so it will definitely succeed."}' \
  --no-buffer
```

Event types: `trace_update` · `result` · `error` · `done`

### `POST /analyze`
Waits for the complete pipeline, returns a single JSON object.

```bash
curl -X POST http://localhost:8000/analyze \
  -H "Content-Type: application/json" \
  -d '{"topic":"Startup","user_statement":"My idea is unique so it will definitely succeed."}'
```

---

## Why this exists

We live in an era of infinite information and infinite noise. People are either paralyzed by worst-case thinking or blinded by best-case optimism — and both cost them real outcomes.

This tool exists to close the gap between where your head is and where the evidence actually points — and then hand you a clear, grounded path forward.

The goal isn't to kill your dream. It's to make it bulletproof.

---

## Author

**Srikar Devulapalli** — Data Scientist · AI Engineer · Builder

*Dreamers who know the facts change the world.*
