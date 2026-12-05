"""FastAPI entrypoint for Hold On — Live Scam-Call Co-Pilot."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    DocumentAnalyzeRequest,
    DocumentAnalyzeResponse,
)
from app.services.analyzer import analyze_call_transcript
from app.services.document_scanner import analyze_warrant_image

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Real-time two-tier scam call detection and panic-proof intervention API.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["System"])
def health_check() -> dict:
    """Verify backend readiness and whether live AI credentials are configured."""
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "ai_provider": settings.ai_provider,
        "ai_configured": settings.ai_configured,
        "rules_tier": "ready",
    }


@app.post("/api/analyze", response_model=AnalyzeResponse, tags=["Detection"])
async def analyze_transcript(payload: AnalyzeRequest) -> AnalyzeResponse:
    """Analyze a live call transcript using the offline Rules Tier and live AI Tier."""
    return await analyze_call_transcript(payload.transcript, settings)


@app.post("/api/analyze-document", response_model=DocumentAnalyzeResponse, tags=["Detection"])
async def analyze_document(payload: DocumentAnalyzeRequest) -> DocumentAnalyzeResponse:
    """Scan a suspicious WhatsApp warrant or court-order image with multimodal AI."""
    return await analyze_warrant_image(payload.image_base64, payload.mime_type, settings)
