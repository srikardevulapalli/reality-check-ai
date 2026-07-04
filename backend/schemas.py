from pydantic import BaseModel, Field
from typing import List, Optional, Any, Dict
from enum import Enum


class StanceType(str, Enum):
    OVERTHINKING = "overthinking"
    OVERLY_OPTIMISTIC = "overly_optimistic"
    REALISTIC = "realistic"
    MIXED = "mixed"


class ClaimType(str, Enum):
    FACT = "fact"
    ASSUMPTION = "assumption"
    PREDICTION = "prediction"
    EMOTIONAL = "emotional"


class FactVerdict(str, Enum):
    ACCURATE = "accurate"
    INACCURATE = "inaccurate"
    PARTIALLY_ACCURATE = "partially_accurate"
    UNVERIFIABLE = "unverifiable"


class Claim(BaseModel):
    id: str
    text: str
    type: ClaimType
    importance: str = Field(description="high | medium | low")


class SearchResult(BaseModel):
    url: str
    title: str
    snippet: str
    score: Optional[float] = None


class FactCheck(BaseModel):
    claim_id: str
    claim_text: str
    search_query: str
    sources: List[SearchResult]
    reality_summary: str
    verdict: FactVerdict
    confidence: float = Field(ge=0.0, le=1.0)
    bias_direction: str = Field(description="too_negative | too_positive | balanced")


class ScoreBreakdown(BaseModel):
    overthinking_score: int = Field(ge=0, le=100, description="How much the person is catastrophizing or overanalyzing")
    optimism_score: int = Field(ge=0, le=100, description="How much the person is being overly rosy/ignoring risks")
    realism_score: int = Field(ge=0, le=100, description="How grounded in actual facts the person is")
    verdict: StanceType
    verdict_confidence: float = Field(ge=0.0, le=1.0)
    reasoning: str
    why_this_verdict: str = Field(default="", description="Plain-language explanation of how the evidence led to this verdict")


class TraceStep(BaseModel):
    step_id: str
    step_name: str
    step_label: str
    status: str = Field(description="pending | running | completed | failed")
    input_summary: Optional[str] = None
    output_summary: Optional[str] = None
    details: Optional[Dict[str, Any]] = None
    duration_ms: Optional[int] = None
    timestamp: Optional[str] = None


class AnalysisRequest(BaseModel):
    topic: str
    user_statement: str = Field(description="What the user says or thinks about the topic")


class AnalysisResult(BaseModel):
    topic: str
    user_statement: str
    user_stance_summary: str
    emotional_tone: str
    claims: List[Claim]
    fact_checks: List[FactCheck]
    scores: ScoreBreakdown
    recommendation: str
    success_cases: List[str] = Field(default_factory=list)
    action_steps: List[str] = Field(default_factory=list)
    key_insights: List[str]
    traces: List[TraceStep]
