"""FastAPI entrypoint for Hold On — Live Scam-Call Co-Pilot."""

import logging
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.middleware.security import SecurityMiddleware
from app.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    DocumentAnalyzeRequest,
    DocumentAnalyzeResponse,
    SmsAnalyzeRequest,
    SmsAnalyzeResponse,
)
from app.services.analyzer import analyze_call_transcript
from app.services.document_scanner import analyze_warrant_image
from app.services.sms_scanner import analyze_sms_message

logger = logging.getLogger(__name__)
settings = get_settings()
is_prod = settings.environment.lower() == "production"

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Real-time two-tier scam call detection and panic-proof intervention API.",
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    openapi_url=None if is_prod else "/openapi.json",
)

app.add_middleware(
    SecurityMiddleware,
    analyze_rpm=settings.rate_limit_analyze_rpm,
    document_rpm=settings.rate_limit_document_rpm,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


@app.exception_handler(Exception)
async def safe_global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Never expose internal stack traces, paths, or secrets in error responses."""
    logger.exception("Unhandled error on %s", request.url.path, exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected error occurred. Please try again."},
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


@app.post("/api/analyze-sms", response_model=SmsAnalyzeResponse, tags=["Detection"])
async def analyze_sms(payload: SmsAnalyzeRequest) -> SmsAnalyzeResponse:
    """Analyze a suspicious SMS, WhatsApp text, or phishing link."""
    return await analyze_sms_message(payload.message, settings)


# Optional same-origin static frontend serving (used in single-container Google Cloud Run deploy).
STATIC_DIR = (Path(__file__).resolve().parents[1] / "static").resolve()
if STATIC_DIR.is_dir():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        candidate = (STATIC_DIR / full_path).resolve()
        if full_path and candidate.is_file() and candidate.is_relative_to(STATIC_DIR):
            return FileResponse(candidate)
        return FileResponse(STATIC_DIR / "index.html")
