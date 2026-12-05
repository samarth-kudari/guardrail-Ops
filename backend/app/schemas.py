"""Pydantic request and response models for real-time call analysis."""

import re
from typing import Literal
from pydantic import BaseModel, Field, field_validator

StageId = Literal["authority", "fear", "isolation", "documents", "payment"]
VerdictLevel = Literal["safe", "caution", "danger"]
DetectionSource = Literal["ai+rules", "rules_fallback", "rules_only"]

CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")


class AnalyzeRequest(BaseModel):
    """Incoming call transcript payload from the live listener."""

    transcript: str = Field(
        ...,
        min_length=1,
        max_length=15000,
        description="Live speech-to-text transcript collected during the call.",
    )

    @field_validator("transcript")
    @classmethod
    def strip_control_chars(cls, value: str) -> str:
        """Remove invisible control characters before rules or LLM processing."""
        cleaned = CONTROL_CHARS_RE.sub(" ", value).strip()
        if not cleaned:
            raise ValueError("Transcript cannot be empty.")
        return cleaned


class StageDetail(BaseModel):
    """Per-stage detection status and verbatim phrases matched."""

    id: StageId
    label: str
    detected: bool = False
    matched_phrases: list[str] = Field(default_factory=list)


class AnalyzeResponse(BaseModel):
    """Unified verdict, pressure score, stage flags, and verified phrase evidence."""

    verdict: VerdictLevel
    pressure_score: int = Field(..., ge=0, le=100)
    headline: str
    explanation: str
    quoted_phrases: list[str] = Field(default_factory=list)
    stages: dict[StageId, bool]
    stage_details: list[StageDetail]
    detection_source: DetectionSource
    ai_provider_used: str | None = None
    is_genuine_guard_triggered: bool = False
    dataset_scam_score: int | None = Field(
        default=None,
        ge=0,
        le=100,
        description="Calibrated score (0-100) from the trained scam-dialogue lexicon.",
    )


class DocumentAnalyzeRequest(BaseModel):
    """Base64 image payload for scanning suspicious WhatsApp warrants/court orders."""

    image_base64: str = Field(..., min_length=32, max_length=8_000_000)
    mime_type: str = Field(default="image/jpeg", pattern=r"^image/(png|jpeg|jpg|webp)$")


class DocumentAnalyzeResponse(BaseModel):
    """Structured authenticity/coercion verdict for an uploaded warrant or notice image."""

    verdict: VerdictLevel
    headline: str
    explanation: str
    red_flags: list[str] = Field(default_factory=list)
    detection_source: str


class SmsAnalyzeRequest(BaseModel):
    """Incoming SMS, WhatsApp text, or suspicious URL payload."""

    message: str = Field(..., min_length=2, max_length=4000)

    @field_validator("message")
    @classmethod
    def sanitize_message(cls, value: str) -> str:
        cleaned = CONTROL_CHARS_RE.sub(" ", value).strip()
        if len(cleaned) < 2:
            raise ValueError("Message cannot be empty.")
        return cleaned


class SmsAnalyzeResponse(BaseModel):
    """Structured phishing/scam verdict for an SMS message or URL."""

    verdict: VerdictLevel
    risk_score: int = Field(..., ge=0, le=100)
    headline: str
    explanation: str
    red_flags: list[str] = Field(default_factory=list)
    urls_found: list[str] = Field(default_factory=list)
    detection_source: str
