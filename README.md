# Reality Check AI

> *"Great dreams aren't killed by reality — they're refined by it."*

An evidence-based AI that tells you whether you're **overthinking**, **overly optimistic**, or genuinely **realistic** about any topic — and then shows you exactly why, with real facts, real success stories, and a concrete action plan.

Built by **Srikar Devulapalli**.

---

## What it does

Most people either catastrophize ("this will never work") or wear rose-tinted glasses ("this can't fail"). Reality Check AI cuts through both.

You describe what you're thinking about — a startup idea, a career move, an investment, a fear, a plan — and the system:

1. **Extracts the assumptions** you're making (the ones you didn't even realize you were making)
2. **Searches the web in real time** to find facts, statistics, and data relevant to each claim
3. **Fact-checks every assumption** against what the evidence actually shows
4. **Scores your thinking** on three independent axes: Overthinking, Over-Optimism, and Realism
5. **Explains the verdict** in plain language — not just a number, but *why* the data led there
6. **Surfaces real success cases** from people who navigated similar situations and won
7. **Gives you a concrete action plan** — numbered, ordered steps you can actually follow

The full reasoning chain is shown as a live trace so you can see exactly what the AI searched, what it found, and how it connected the dots to reach its conclusion.

---

## How it works

```
User Input
    │
    ▼
┌─────────────────────────────┐
│  Step 1: Intent Analysis    │  Claude extracts stance, emotional tone,
│                             │  and 3–6 implicit + explicit claims
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  Step 2: Web Search         │  Tavily searches the web in parallel —
│                             │  one query per claim, real sources
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  Step 3: Fact Evaluation    │  Claude cross-references each claim
│                             │  against search results, verdicts each one
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  Step 4: Reality Scoring    │  Three independent 0–100 scores:
│                             │  Overthinking / Over-Optimism / Realism
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  Step 5: Recommendation     │  Evidence-based advice + real success
│                             │  cases + ordered action plan
└─────────────────────────────┘
```

Every step streams to the frontend in real time via Server-Sent Events. You watch the reasoning happen, step by step, with timings and source links.

---

## Tech stack

| Layer | Technology |
|---|---|
| LLM | Claude Sonnet (claude-sonnet-4-6) via Anthropic API |
| Web search | Tavily (purpose-built for LLM agents) |
| Backend | FastAPI + Python, streaming via SSE |
| Frontend | React + Vite + Tailwind CSS |
| Animations | Framer Motion |
| Deployment | Railway (backend) + Vercel (frontend) |

---

## Running locally

### Prerequisites
- Python 3.11+
- Node 18+
- An [Anthropic API key](https://console.anthropic.com)
- A [Tavily API key](https://app.tavily.com) (free tier works)

### 1. Clone and configure

```bash
git clone https://github.com/YOUR_USERNAME/reality-check-ai.git
cd reality-check-ai
```

Copy the env template and fill in your keys:

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your ANTHROPIC_API_KEY and TAVILY_API_KEY
```

### 2. Start everything

```bash
chmod +x start.sh && ./start.sh
```

Or manually:

```bash
# Terminal 1 — backend
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2 — frontend
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**

---

## Deploying live

### Backend → Railway (~$5/month, always-on)

1. New project → Deploy from GitHub → select `backend/` as root directory
2. Railway auto-detects `railway.toml`
3. Add environment variables in the Railway dashboard:
   ```
   ANTHROPIC_API_KEY=...
   TAVILY_API_KEY=...
   ALLOWED_ORIGINS=https://your-app.vercel.app
   ```
4. Copy the generated Railway URL

### Frontend → Vercel (free)

1. New project → Import GitHub repo → set root directory to `frontend/`
2. Framework: Vite (auto-detected)
3. Add environment variable:
   ```
   VITE_BACKEND_URL=https://your-backend.up.railway.app
   ```
4. Deploy

Total cost: **$5/month** for the backend, $0 for the frontend.

---

## API

The backend exposes two endpoints:

### `POST /analyze/stream`
Streams the full pipeline as Server-Sent Events. Use this for the live UI.

```bash
curl -X POST http://localhost:8000/analyze/stream \
  -H "Content-Type: application/json" \
  -d '{"topic": "Startup", "user_statement": "My idea is unique so it will definitely succeed."}' \
  --no-buffer
```

Events emitted: `trace_update` | `result` | `error` | `done`

### `POST /analyze`
Waits for the full pipeline and returns a single JSON response.

```bash
curl -X POST http://localhost:8000/analyze \
  -H "Content-Type: application/json" \
  -d '{"topic": "Startup", "user_statement": "My idea is unique so it will definitely succeed."}'
```

Full API docs at `http://localhost:8000/docs`.

---

## Why this exists

We live in an era of infinite information and infinite noise. People are either paralyzed by worst-case thinking or blinded by best-case optimism — and both cost them real outcomes. This tool exists to close the gap between where your head is and where the evidence actually points, and then give you a clear path forward.

The goal isn't to kill your dream. It's to make it bulletproof.

---

## Author

**Srikar Devulapalli** — Data Scientist · AI Engineer · Builder

*Dreamers who know the facts change the world.*
