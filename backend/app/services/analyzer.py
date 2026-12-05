"""Orchestrates Tier 1 (offline rules) and Tier 2 (live AI) into one calm verdict."""

from app.config import Settings
from app.schemas import AnalyzeResponse, StageDetail, StageId, VerdictLevel
from app.services.ai_detector import run_ai_detector
from app.services.rules_engine import (
    STAGE_LABELS,
    compute_pressure_and_verdict,
    run_rules_engine,
)

MIN_AI_CHARS = 18


def _default_copy(verdict: VerdictLevel, stages: dict[StageId, bool], genuine_guard: bool) -> tuple[str, str]:
    if genuine_guard:
        return (
            "You are safe. This sounds like a normal reminder.",
            "No threats, secrecy, or urgent transfer demands were detected.",
        )
    if verdict == "danger":
        return (
            "STOP. This is a scam. Hang up now.",
            "The caller is using real scam tactics like threats, secrecy, or asking you to move money. Real police or courts never do this.",
        )
    if verdict == "caution":
        active_names = [STAGE_LABELS[sid] for sid, on in stages.items() if on]
        cue = ", ".join(active_names) if active_names else "pressure tactics"
        return (
            "Stay careful. Something sounds suspicious.",
            f"We noticed signs of {cue}. Do not share OTPs, Aadhaar, or keep this secret from family.",
        )
    return (
        "You are safe. No scam signs right now.",
        "Keep your phone on speaker. Hold On will warn you loudly if the caller tries to scare or rush you.",
    )


def _merge_quotes(primary: list[str], secondary: list[str]) -> list[str]:
    merged: list[str] = []
    seen: set[str] = set()
    for quote in primary + secondary:
        low = quote.lower()
        if low not in seen:
            seen.add(low)
            merged.append(quote)
    return merged[:8]


async def analyze_call_transcript(transcript: str, settings: Settings) -> AnalyzeResponse:
    """Run instant Rules Tier, upgrade with AI Tier when available, and return safe verdict."""
    rules_res = run_rules_engine(transcript)

    # Skip AI round-trip on tiny 1-2 word utterances so live speech feels snappy.
    if len(transcript.strip()) < MIN_AI_CHARS:
        headline, explanation = _default_copy(
            rules_res.verdict, rules_res.stages, rules_res.is_genuine_guard_triggered
        )
        return AnalyzeResponse(
            verdict=rules_res.verdict,
            pressure_score=rules_res.pressure_score,
            headline=headline,
            explanation=explanation,
            quoted_phrases=rules_res.quoted_phrases,
            stages=rules_res.stages,
            stage_details=rules_res.stage_details,
            detection_source="rules_only",
            ai_provider_used=None,
            is_genuine_guard_triggered=rules_res.is_genuine_guard_triggered,
            dataset_scam_score=rules_res.dataset_scam_score,
        )

    ai_res = await run_ai_detector(transcript, settings)

    if ai_res is None:
        headline, explanation = _default_copy(
            rules_res.verdict, rules_res.stages, rules_res.is_genuine_guard_triggered
        )
        return AnalyzeResponse(
            verdict=rules_res.verdict,
            pressure_score=rules_res.pressure_score,
            headline=headline,
            explanation=explanation,
            quoted_phrases=rules_res.quoted_phrases,
            stages=rules_res.stages,
            stage_details=rules_res.stage_details,
            detection_source="rules_fallback" if settings.ai_configured else "rules_only",
            ai_provider_used=None,
            is_genuine_guard_triggered=rules_res.is_genuine_guard_triggered,
            dataset_scam_score=rules_res.dataset_scam_score,
        )

    # Merge Rules + AI stages (union ensures subtle paraphrases caught by AI still escalate,
    # while explicit keywords caught by Rules are never missed).
    merged_stages: dict[StageId, bool] = {
        sid: (rules_res.stages[sid] or ai_res.stages[sid])
        for sid in rules_res.stages
    }

    # Honor false-positive guard if AI confirms genuine call and no high-risk coercion exists.
    coercive_rule = (
        rules_res.stages["fear"]
        or rules_res.stages["isolation"]
        or rules_res.stages["documents"]
        or rules_res.stages["payment"]
    )
    genuine_guard = (ai_res.is_genuine_call and not coercive_rule) or rules_res.is_genuine_guard_triggered

    if genuine_guard:
        merged_stages = {sid: False for sid in merged_stages}
        score = 0
        verdict: VerdictLevel = "safe"
        quotes: list[str] = []
        stage_details = [
            StageDetail(id=d.id, label=d.label, detected=False, matched_phrases=[])
            for d in rules_res.stage_details
        ]
    else:
        score, verdict = compute_pressure_and_verdict(merged_stages, rules_res.dataset_scam_score)
        quotes = _merge_quotes(ai_res.quoted_phrases, rules_res.quoted_phrases)
        stage_details = [
            StageDetail(
                id=d.id,
                label=d.label,
                detected=merged_stages[d.id],
                matched_phrases=d.matched_phrases,
            )
            for d in rules_res.stage_details
        ]

    default_headline, default_explanation = _default_copy(verdict, merged_stages, genuine_guard)
    headline = ai_res.headline if (ai_res.headline and verdict != "danger") else default_headline
    explanation = ai_res.explanation or default_explanation

    return AnalyzeResponse(
        verdict=verdict,
        pressure_score=score,
        headline=headline,
        explanation=explanation,
        quoted_phrases=quotes,
        stages=merged_stages,
        stage_details=stage_details,
        detection_source="ai+rules",
        ai_provider_used=ai_res.provider,
        is_genuine_guard_triggered=genuine_guard,
        dataset_scam_score=rules_res.dataset_scam_score,
    )
