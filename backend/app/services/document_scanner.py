"""Multimodal AI scanner for forged WhatsApp arrest warrants and court orders."""

import base64
import binascii
import json
import logging
import re
import httpx
from fastapi import HTTPException

from app.config import Settings
from app.schemas import DocumentAnalyzeResponse, VerdictLevel

logger = logging.getLogger(__name__)
MAX_DECODED_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB hard cap


def validate_image_payload(image_base64: str, mime_type: str) -> tuple[str, str]:
    """Verify strict base64 encoding, size cap, and real image magic bytes."""
    clean_b64 = image_base64.split(",", 1)[-1].strip()
    try:
        raw = base64.b64decode(clean_b64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Invalid base64 image payload.") from exc

    if len(raw) > MAX_DECODED_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 5 MB limit.")

    is_png = raw.startswith(b"\x89PNG\r\n\x1a\n")
    is_jpeg = raw.startswith(b"\xff\xd8\xff")
    is_webp = len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"

    if not (is_png or is_jpeg or is_webp):
        raise HTTPException(status_code=400, detail="Unsupported or spoofed image format.")

    detected_mime = "image/png" if is_png else "image/webp" if is_webp else "image/jpeg"
    return clean_b64, detected_mime

DOC_SYSTEM_PROMPT = """You are Hold On, an anti-scam document inspector protecting users in India.
Users receive forged "Supreme Court", "CBI", "ED", "NCB", or "RBI" arrest/freeze orders on WhatsApp during digital arrest scams.

Inspect the uploaded image carefully:
1. Check for scam indicators: mentions of "digital arrest", CBI/ED/Police/Court arrest order sent via WhatsApp/messaging, mismatched or pasted government seals/emblems, threats to freeze bank accounts, demands for secrecy, or instructions to transfer money to an RBI/safe verification account.
2. Only list "red_flags" that you ACTUALLY observe in the image. Never fabricate text not visible in the image.
3. If the image is clearly an unrelated safe photo, normal receipt, or genuine non-coercive document, set verdict to "safe".
4. Write "headline" and "explanation" in calm, plain grade-5 English.

Respond ONLY with valid JSON:
{
  "verdict": "safe" | "caution" | "danger",
  "headline": "short plain verdict",
  "explanation": "1-2 sentences explaining what you see",
  "red_flags": ["observed visual or text cue"]
}"""


def _parse_doc_json(raw_text: str, source: str) -> DocumentAnalyzeResponse:
    cleaned = raw_text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.S)
    if fence:
        cleaned = fence.group(1)
    else:
        brace = re.search(r"(\{.*\})", cleaned, re.S)
        if brace:
            cleaned = brace.group(1)
    payload = json.loads(cleaned)

    verdict_raw = str(payload.get("verdict", "caution")).lower()
    verdict: VerdictLevel = (
        verdict_raw if verdict_raw in ("safe", "caution", "danger") else "caution"
    )
    red_flags = [
        str(flag).strip()
        for flag in (payload.get("red_flags") or [])
        if isinstance(flag, str) and flag.strip()
    ][:6]

    return DocumentAnalyzeResponse(
        verdict=verdict,
        headline=str(payload.get("headline") or "Document checked.").strip(),
        explanation=str(
            payload.get("explanation")
            or "Remember: Indian Police, CBI, and Courts never send arrest warrants on WhatsApp."
        ).strip(),
        red_flags=red_flags,
        detection_source=source,
    )


async def _scan_with_gemini(
    image_b64: str, mime_type: str, settings: Settings
) -> DocumentAnalyzeResponse:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    body = {
        "systemInstruction": {"parts": [{"text": DOC_SYSTEM_PROMPT}]},
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": "Inspect this document image received during a call:"},
                    {"inline_data": {"mime_type": mime_type, "data": image_b64}},
                ],
            }
        ],
        "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.post(url, params={"key": settings.gemini_api_key}, json=body)
        resp.raise_for_status()
        data = resp.json()

    text = data["candidates"][0]["content"]["parts"][0]["text"]
    return _parse_doc_json(text, f"gemini_vision:{settings.gemini_model}")


async def _scan_with_groq_vision(
    image_b64: str, mime_type: str, settings: Settings
) -> DocumentAnalyzeResponse:
    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.groq_api_key}",
        "Content-Type": "application/json",
    }
    vision_model = "meta-llama/llama-4-scout-17b-16e-instruct"
    body = {
        "model": vision_model,
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": DOC_SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Inspect this document image received during a call:"},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:{mime_type};base64,{image_b64}"},
                    },
                ],
            },
        ],
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.post(url, headers=headers, json=body)
        resp.raise_for_status()
        data = resp.json()

    text = data["choices"][0]["message"]["content"]
    return _parse_doc_json(text, f"groq_vision:{vision_model}")


async def analyze_warrant_image(
    image_base64: str, mime_type: str, settings: Settings
) -> DocumentAnalyzeResponse:
    """Scan uploaded document screenshot via Gemini Vision with Groq Vision fallback."""
    clean_b64, norm_mime = validate_image_payload(image_base64, mime_type)

    has_gemini = bool(settings.gemini_api_key and not settings.gemini_api_key.startswith("your_"))
    has_groq = bool(settings.groq_api_key and not settings.groq_api_key.startswith("your_"))

    attempts = []
    if has_gemini:
        attempts.append(("gemini", _scan_with_gemini))
    if has_groq:
        attempts.append(("groq", _scan_with_groq_vision))

    for name, fn in attempts:
        try:
            return await fn(clean_b64, norm_mime, settings)
        except Exception as exc:
            logger.warning("Vision provider %s failed: %s", name, exc)

    # Honest fallback when AI vision is offline/unavailable (never fabricates a fake scan).
    return DocumentAnalyzeResponse(
        verdict="caution",
        headline="Could not reach AI Vision scanner right now.",
        explanation=(
            "Important rule: Indian Police, CBI, ED, and Courts NEVER send arrest warrants "
            "or freeze orders on WhatsApp. Never pay money to verify a document—call 1930 to check."
        ),
        red_flags=["Verify any WhatsApp warrant by calling 1930 directly"],
        detection_source="offline_guidance",
    )
