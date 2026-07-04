import os
import json
import asyncio
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from dotenv import load_dotenv
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

load_dotenv(override=True)

from agent import RealityCheckAgent
from schemas import AnalysisRequest


def _client_ip(request: Request) -> str:
    """Real client IP behind Railway/Vercel proxies (X-Forwarded-For), else socket peer."""
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


# Each analysis fans out to several Claude + Tavily calls, so limit per-IP to
# protect the API quota. Override with RATE_LIMIT env var (slowapi syntax).
RATE_LIMIT = os.getenv("RATE_LIMIT", "10/hour")
limiter = Limiter(key_func=_client_ip, default_limits=[RATE_LIMIT])

app = FastAPI(
    title="Reality Check AI",
    description="Evidence-based cognitive bias detector powered by Claude + web search",
    version="1.0.0",
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Allow any origin from env (comma-separated) plus localhost defaults
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
_extra = [o.strip() for o in _raw_origins.split(",") if o.strip()]
ALLOWED_ORIGINS = ["http://localhost:5173", "http://localhost:3000"] + _extra

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",  # any Vercel preview URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    topic: str
    user_statement: str


@app.get("/health")
async def health():
    return {"status": "ok", "service": "reality-check-ai"}


@app.post("/analyze/stream")
@limiter.limit(RATE_LIMIT)
async def analyze_stream(request: Request, req: AnalyzeRequest):
    """
    Streams Server-Sent Events (SSE) for the full analysis pipeline.
    Event types: trace_update | result | error | done
    """
    if not req.topic.strip() or not req.user_statement.strip():
        raise HTTPException(status_code=422, detail="topic and user_statement are required")

    if len(req.user_statement) > 2000:
        raise HTTPException(status_code=422, detail="user_statement must be under 2000 characters")

    agent = RealityCheckAgent()

    async def event_stream():
        try:
            async for event in agent.run(req.topic, req.user_statement):
                yield f"data: {json.dumps(event)}\n\n"
                await asyncio.sleep(0)  # yield control to event loop
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'data': {'message': str(e)}})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@app.post("/analyze")
@limiter.limit(RATE_LIMIT)
async def analyze(request: Request, req: AnalyzeRequest):
    """Non-streaming endpoint — returns full result at once."""
    if not req.topic.strip() or not req.user_statement.strip():
        raise HTTPException(status_code=422, detail="topic and user_statement are required")

    agent = RealityCheckAgent()
    final_result = None
    error = None

    async for event in agent.run(req.topic, req.user_statement):
        if event["type"] == "result":
            final_result = event["data"]
        elif event["type"] == "error":
            error = event["data"]["message"]

    if error:
        raise HTTPException(status_code=500, detail=error)
    if not final_result:
        raise HTTPException(status_code=500, detail="Analysis produced no result")

    return final_result


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
