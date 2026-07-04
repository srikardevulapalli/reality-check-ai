import os
import json
import time
import asyncio
from datetime import datetime, timezone
from typing import AsyncGenerator, Dict, Any
import anthropic
from dotenv import load_dotenv

from schemas import (
    Claim, ClaimType, FactCheck, FactVerdict, SearchResult,
    ScoreBreakdown, StanceType, TraceStep, AnalysisResult
)
from tools import TavilySearch, batch_search
from prompts import (
    INTENT_ANALYSIS_PROMPT, FACT_EVALUATION_PROMPT,
    SCORING_PROMPT, RECOMMENDATION_PROMPT
)

load_dotenv()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _claim_type(t: str) -> ClaimType:
    mapping = {"fact": ClaimType.FACT, "assumption": ClaimType.ASSUMPTION,
               "prediction": ClaimType.PREDICTION, "emotional": ClaimType.EMOTIONAL}
    return mapping.get(t, ClaimType.ASSUMPTION)


def _verdict(v: str) -> FactVerdict:
    mapping = {"accurate": FactVerdict.ACCURATE, "inaccurate": FactVerdict.INACCURATE,
               "partially_accurate": FactVerdict.PARTIALLY_ACCURATE,
               "unverifiable": FactVerdict.UNVERIFIABLE}
    return mapping.get(v, FactVerdict.UNVERIFIABLE)


def _stance(v: str) -> StanceType:
    mapping = {"overthinking": StanceType.OVERTHINKING,
               "overly_optimistic": StanceType.OVERLY_OPTIMISTIC,
               "realistic": StanceType.REALISTIC, "mixed": StanceType.MIXED}
    return mapping.get(v, StanceType.MIXED)



# Model allocation — cost-optimised per step complexity
#
# claude-haiku-4-5-20251001 ($0.80/MTok in · $4/MTok out)
#   → Steps that are structured extraction with a clear schema: intent analysis,
#     scoring.  The prompt is explicit, the output is rigid JSON — Haiku nails
#     this reliably and at a fraction of the price.
#
# claude-sonnet-4-6 ($3/MTok in · $15/MTok out)
#   → Steps that require deep cross-document reasoning or nuanced generation:
#     fact evaluation (reading N search snippets and adjudicating), and the
#     recommendation (synthesising success cases + ordered action plan from
#     evidence).  Sonnet's stronger reasoning pays for itself in quality here.
#
# Net effect: ~50 % cost reduction vs running all four calls on Sonnet,
# with no perceptible quality loss on the lighter steps.

HAIKU  = "claude-haiku-4-5-20251001"   # fast, cheap  — structured tasks
SONNET = "claude-sonnet-4-6"           # slower, richer — reasoning tasks


class RealityCheckAgent:
    def __init__(self):
        self.client = anthropic.AsyncAnthropic(api_key=os.getenv("ANTHROPIC_API_KEY", ""))
        self.searcher = TavilySearch()

    async def _call_claude(self, prompt: str, system: str = "", model: str = SONNET) -> str:
        """Single Claude call with prompt caching on the system prompt."""
        messages = [{"role": "user", "content": prompt}]
        kwargs: Dict[str, Any] = {
            "model": model,
            "max_tokens": 2048,
            "messages": messages,
        }
        if system:
            kwargs["system"] = [
                {
                    "type": "text",
                    "text": system,
                    "cache_control": {"type": "ephemeral"},
                }
            ]
        response = await self.client.messages.create(**kwargs)
        return response.content[0].text.strip()

    def _parse_json(self, text: str) -> Any:
        """Robustly parse JSON from LLM output."""
        text = text.strip()
        # Strip markdown code fences if present
        if text.startswith("```"):
            lines = text.split("\n")
            text = "\n".join(lines[1:-1]) if lines[-1].strip() == "```" else "\n".join(lines[1:])
        return json.loads(text)

    async def run(self, topic: str, user_statement: str) -> AsyncGenerator[dict, None]:
        """
        Main pipeline — yields SSE-compatible dicts.
        Event types: trace_update | result | error
        """
        traces: list[TraceStep] = []
        start_total = time.time()

        def emit_trace(step: TraceStep) -> dict:
            traces.append(step)
            return {"type": "trace_update", "data": step.model_dump()}

        # ── STEP 1: Intent Analysis ──────────────────────────────────────────
        step1 = TraceStep(
            step_id="s1", step_name="intent_analysis",
            step_label="Analyzing Intent & Extracting Claims",
            status="running", timestamp=_now(),
        )
        yield emit_trace(step1)
        t0 = time.time()

        try:
            raw_intent = await self._call_claude(
                INTENT_ANALYSIS_PROMPT.format(topic=topic, statement=user_statement),
                system="You are a precise cognitive analyst. Always return valid JSON.",
                model=HAIKU,   # structured extraction — Haiku is sufficient
            )
            intent_data = self._parse_json(raw_intent)
            user_stance_summary = intent_data.get("user_stance_summary", "")
            emotional_tone = intent_data.get("emotional_tone", "neutral")
            raw_claims = intent_data.get("claims", [])
            claims = [
                Claim(
                    id=c["id"], text=c["text"],
                    type=_claim_type(c.get("type", "assumption")),
                    importance=c.get("importance", "medium"),
                )
                for c in raw_claims
            ]
            step1.status = "completed"
            step1.input_summary = f'"{user_statement[:80]}..."'
            step1.output_summary = f"Found {len(claims)} claims | Tone: {emotional_tone}"
            step1.details = {
                "stance_summary": user_stance_summary,
                "emotional_tone": emotional_tone,
                "claims": [c.model_dump() for c in claims],
            }
            step1.duration_ms = int((time.time() - t0) * 1000)
            yield emit_trace(step1)
        except Exception as e:
            step1.status = "failed"
            step1.output_summary = str(e)
            step1.duration_ms = int((time.time() - t0) * 1000)
            yield emit_trace(step1)
            yield {"type": "error", "data": {"message": f"Intent analysis failed: {e}"}}
            return

        # ── STEP 2: Web Search ───────────────────────────────────────────────
        step2 = TraceStep(
            step_id="s2", step_name="web_search",
            step_label="Searching the Web for Evidence",
            status="running", timestamp=_now(),
        )
        yield emit_trace(step2)
        t0 = time.time()

        search_queries = [(c.id, c.text, topic) for c in claims if c.importance in ("high", "medium")]
        if not search_queries:
            search_queries = [(c.id, c.text, topic) for c in claims[:3]]

        search_results_map = await batch_search(self.searcher, search_queries, concurrency=3)

        step2.status = "completed"
        step2.input_summary = f"{len(search_queries)} queries fired in parallel"
        total_sources = sum(len(v["results"]) for v in search_results_map.values())
        step2.output_summary = f"Retrieved {total_sources} sources across {len(search_results_map)} claims"
        step2.details = {
            "queries": {
                cid: {"query": data["query"], "result_count": len(data["results"])}
                for cid, data in search_results_map.items()
            }
        }
        step2.duration_ms = int((time.time() - t0) * 1000)
        yield emit_trace(step2)

        # ── STEP 3: Fact Evaluation ──────────────────────────────────────────
        step3 = TraceStep(
            step_id="s3", step_name="fact_evaluation",
            step_label="Evaluating Claims Against Evidence",
            status="running", timestamp=_now(),
        )
        yield emit_trace(step3)
        t0 = time.time()

        # Build the context string for Claude
        claims_and_results_str = ""
        for c in claims:
            if c.id in search_results_map:
                sr = search_results_map[c.id]
                claims_and_results_str += f"\n\nCLAIM [{c.id}]: {c.text}\nType: {c.type}\nSearch Query: {sr['query']}\n"
                for i, res in enumerate(sr["results"], 1):
                    claims_and_results_str += f"  Source {i}: {res.title}\n  URL: {res.url}\n  Excerpt: {res.snippet[:300]}\n"
            else:
                claims_and_results_str += f"\n\nCLAIM [{c.id}]: {c.text}\nType: {c.type}\n(No search results available)\n"

        try:
            raw_eval = await self._call_claude(
                FACT_EVALUATION_PROMPT.format(
                    topic=topic,
                    statement=user_statement,
                    claims_and_results=claims_and_results_str,
                ),
                system="You are a rigorous fact-checker. Always return valid JSON arrays.",
                model=SONNET,  # cross-document reasoning across N search results — needs Sonnet
            )
            eval_data = self._parse_json(raw_eval)
            fact_checks = []
            for fc in eval_data:
                cid = fc.get("claim_id", "")
                sr_data = search_results_map.get(cid, {})
                sources = sr_data.get("results", [])
                fact_checks.append(FactCheck(
                    claim_id=cid,
                    claim_text=fc.get("claim_text", ""),
                    search_query=fc.get("search_query", sr_data.get("query", "")),
                    sources=sources[:3],
                    reality_summary=fc.get("reality_summary", ""),
                    verdict=_verdict(fc.get("verdict", "unverifiable")),
                    confidence=float(fc.get("confidence", 0.5)),
                    bias_direction=fc.get("bias_direction", "balanced"),
                ))
            step3.status = "completed"
            step3.input_summary = f"{len(claims)} claims + {total_sources} sources"
            accurate = sum(1 for f in fact_checks if f.verdict == FactVerdict.ACCURATE)
            inaccurate = sum(1 for f in fact_checks if f.verdict == FactVerdict.INACCURATE)
            step3.output_summary = f"Accurate: {accurate} | Inaccurate: {inaccurate} | Partial/Unknown: {len(fact_checks)-accurate-inaccurate}"
            step3.details = {
                "verdicts": {fc.claim_id: fc.verdict for fc in fact_checks}
            }
            step3.duration_ms = int((time.time() - t0) * 1000)
            yield emit_trace(step3)
        except Exception as e:
            step3.status = "failed"
            step3.output_summary = str(e)
            step3.duration_ms = int((time.time() - t0) * 1000)
            yield emit_trace(step3)
            yield {"type": "error", "data": {"message": f"Fact evaluation failed: {e}"}}
            return

        # ── STEP 4: Scoring ──────────────────────────────────────────────────
        step4 = TraceStep(
            step_id="s4", step_name="scoring",
            step_label="Calculating Reality Score",
            status="running", timestamp=_now(),
        )
        yield emit_trace(step4)
        t0 = time.time()

        fact_summary = "\n".join(
            f"- [{fc.verdict.upper()}] {fc.claim_text}: {fc.reality_summary[:200]}"
            for fc in fact_checks
        )

        try:
            raw_score = await self._call_claude(
                SCORING_PROMPT.format(
                    topic=topic,
                    statement=user_statement,
                    stance_summary=user_stance_summary,
                    emotional_tone=emotional_tone,
                    fact_summary=fact_summary,
                ),
                system="You are a calibrated assessment engine. Always return valid JSON.",
                model=HAIKU,   # scoring from a pre-summarised fact list — structured, Haiku is enough
            )
            score_data = self._parse_json(raw_score)
            scores = ScoreBreakdown(
                overthinking_score=int(score_data.get("overthinking_score", 50)),
                optimism_score=int(score_data.get("optimism_score", 50)),
                realism_score=int(score_data.get("realism_score", 50)),
                verdict=_stance(score_data.get("verdict", "mixed")),
                verdict_confidence=float(score_data.get("verdict_confidence", 0.5)),
                reasoning=score_data.get("reasoning", ""),
                why_this_verdict=score_data.get("why_this_verdict", ""),
            )
            step4.status = "completed"
            step4.input_summary = f"{len(fact_checks)} fact-checked claims"
            step4.output_summary = (
                f"Overthinking: {scores.overthinking_score}/100 | "
                f"Optimism: {scores.optimism_score}/100 | "
                f"Realism: {scores.realism_score}/100 | "
                f"Verdict: {scores.verdict.value.upper()}"
            )
            step4.details = score_data
            step4.duration_ms = int((time.time() - t0) * 1000)
            yield emit_trace(step4)
        except Exception as e:
            step4.status = "failed"
            step4.output_summary = str(e)
            step4.duration_ms = int((time.time() - t0) * 1000)
            yield emit_trace(step4)
            yield {"type": "error", "data": {"message": f"Scoring failed: {e}"}}
            return

        # ── STEP 5: Recommendation ───────────────────────────────────────────
        step5 = TraceStep(
            step_id="s5", step_name="recommendation",
            step_label="Generating Evidence-Based Recommendation",
            status="running", timestamp=_now(),
        )
        yield emit_trace(step5)
        t0 = time.time()

        key_facts = "\n".join(
            f"• {fc.claim_text}: {fc.reality_summary[:150]}"
            for fc in fact_checks
            if fc.verdict != FactVerdict.UNVERIFIABLE
        ) or "Limited verifiable facts found."

        try:
            raw_rec = await self._call_claude(
                RECOMMENDATION_PROMPT.format(
                    topic=topic,
                    statement=user_statement,
                    verdict=scores.verdict.value,
                    overthinking=scores.overthinking_score,
                    optimism=scores.optimism_score,
                    realism=scores.realism_score,
                    key_facts=key_facts,
                ),
                system="You are a pragmatic advisor. Always return valid JSON.",
                model=SONNET,  # generating grounded success cases + nuanced action plan — needs Sonnet
            )
            rec_data = self._parse_json(raw_rec)
            recommendation = rec_data.get("recommendation", "")
            success_cases = rec_data.get("success_cases", [])
            action_steps = rec_data.get("action_steps", [])
            key_insights = rec_data.get("key_insights", [])

            step5.status = "completed"
            step5.input_summary = f"Verdict: {scores.verdict.value}"
            step5.output_summary = f"{len(key_insights)} insights · {len(success_cases)} success cases · {len(action_steps)} action steps"
            step5.details = {"recommendation_preview": recommendation[:200]}
            step5.duration_ms = int((time.time() - t0) * 1000)
            yield emit_trace(step5)
        except Exception as e:
            step5.status = "failed"
            step5.output_summary = str(e)
            step5.duration_ms = int((time.time() - t0) * 1000)
            yield emit_trace(step5)
            yield {"type": "error", "data": {"message": f"Recommendation failed: {e}"}}
            return

        # ── Final Result ─────────────────────────────────────────────────────
        total_ms = int((time.time() - start_total) * 1000)
        result = AnalysisResult(
            topic=topic,
            user_statement=user_statement,
            user_stance_summary=user_stance_summary,
            emotional_tone=emotional_tone,
            claims=claims,
            fact_checks=fact_checks,
            scores=scores,
            recommendation=recommendation,
            success_cases=success_cases,
            action_steps=action_steps,
            key_insights=key_insights,
            traces=traces,
        )
        yield {
            "type": "result",
            "data": {
                **result.model_dump(),
                "total_duration_ms": total_ms,
            },
        }
