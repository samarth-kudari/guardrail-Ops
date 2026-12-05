"""Tier 1: Instant, offline rules engine matching the 5-stage digital arrest script."""

import re
from dataclasses import dataclass
from app.schemas import StageDetail, StageId, VerdictLevel

STAGE_LABELS: dict[StageId, str] = {
    "authority": "Fake Police / CBI",
    "fear": "Arrest Threat",
    "isolation": "Keep Secret",
    "documents": "Fake Warrant",
    "payment": "Send Money",
}

STAGE_WEIGHTS: dict[StageId, int] = {
    "authority": 18,
    "fear": 22,
    "isolation": 24,
    "documents": 18,
    "payment": 28,
}

# Compiled regex patterns per stage — returns exact verbatim substring via match.group(0).
STAGE_PATTERNS: dict[StageId, list[re.Pattern[str]]] = {
    "authority": [
        re.compile(r"\b(?:cbi|central bureau of investigation)\b", re.I),
        re.compile(r"\b(?:ed|enforcement directorate)\b", re.I),
        re.compile(r"\b(?:ncb|narcotics control bureau)\b", re.I),
        re.compile(r"\b(?:cyber\s*(?:cell|crime|police)|crime\s*branch)\b", re.I),
        re.compile(r"\b(?:trai|telecom\s*department|dot)\b", re.I),
        re.compile(r"\b(?:supreme\s*court|high\s*court|magistrate|judicial\s*officer)\b", re.I),
        re.compile(r"\b(?:police\s*(?:headquarters|station|officer|commissioner)|ips\s*officer|dcp|inspector)\b", re.I),
        re.compile(r"\b(?:customs\s*(?:department|officer)|fedex|dhl\s*customs)\b", re.I),
        re.compile(r"\b(?:rbi\s*officer|reserve\s*bank\s*officer)\b", re.I),
    ],
    "fear": [
        re.compile(r"\bdigital\s*arrest\b", re.I),
        re.compile(r"\b(?:arrest\s*warrant|non[-\s]?bailable\s*warrant|warrant\s*issued)\b", re.I),
        re.compile(r"\b(?:money\s*laundering|pmla|hawala|terror\s*funding)\b", re.I),
        re.compile(r"\b(?:drugs|mdma|contraband|illegal\s*parcel|passport)\s*(?:found|seized|linked|in\s*your\s*name)\b", re.I),
        re.compile(r"\b(?:fir\s*(?:registered|filed)|criminal\s*case|under\s*investigation|under\s*surveillance)\b", re.I),
        re.compile(r"\b(?:freeze\s*all\s*your\s*(?:bank\s*)?accounts?|bank\s*account\s*(?:will\s*be\s*)?frozen|seize\s*your\s*assets)\b", re.I),
        re.compile(r"\b(?:sim\s*(?:card\s*)?(?:will\s*be\s*)?(?:blocked|disconnected)|aadhaar\s*(?:is\s*)?(?:misused|blocked))\b", re.I),
        re.compile(r"\b(?:go\s*to\s*jail|immediate\s*arrest|police\s*are\s*on\s*the\s*way)\b", re.I),
    ],
    "isolation": [
        re.compile(r"\b(?:do\s*not|don'?t|never)\s*(?:tell|inform|call|talk\s*to|share\s*with)\s*(?:anyone|anybody|your\s*family|wife|husband|son|daughter|relatives|friends)\b", re.I),
        re.compile(r"\b(?:do\s*not|don'?t)\s*(?:hang\s*up|disconnect|cut\s*the\s*call|leave\s*the\s*call)\b", re.I),
        re.compile(r"\b(?:stay\s*on\s*(?:the\s*)?(?:call|video\s*call|skype|whatsapp)|keep\s*(?:your\s*)?camera\s*on)\b", re.I),
        re.compile(r"\b(?:secret|confidential|classified)\s*(?:investigation|case|matter|inquiry)\b", re.I),
        re.compile(r"\b(?:lock\s*(?:the|your)\s*(?:door|room)|go\s*(?:to|inside)\s*a\s*(?:quiet|separate|private)\s*room|be\s*alone)\b", re.I),
        re.compile(r"\b(?:official\s*secrecy|national\s*security)\b", re.I),
    ],
    "documents": [
        re.compile(r"\b(?:court\s*order|arrest\s*order|freeze\s*order|seizure\s*order|summons)\b", re.I),
        re.compile(r"\b(?:stamp\s*and\s*seal|official\s*seal|government\s*seal|signed\s*by\s*(?:the\s*)?(?:judge|magistrate|cbi))\b", re.I),
        re.compile(r"\b(?:sent\s*(?:you\s*)?(?:the\s*)?(?:warrant|notice|order|id\s*card|badge)\s*(?:on\s*)?(?:whatsapp|pdf|video)?)\b", re.I),
        re.compile(r"\b(?:send|show)\s*(?:your\s*)?(?:aadhaar|pan\s*card|bank\s*statement|passbook)\b", re.I),
        re.compile(r"\b(?:rbi\s*(?:clearance|verification)\s*(?:letter|certificate))\b", re.I),
    ],
    "payment": [
        re.compile(r"\b(?:transfer|send|deposit|pay|remit)\s*(?:the\s*)?(?:money|amount|funds|balance|cash)\b", re.I),
        re.compile(r"\b(?:verification\s*account|safe\s*account|rbi\s*(?:escrow|account|verification)|government\s*account|secret\s*account)\b", re.I),
        re.compile(r"\b(?:refundable\s*(?:security\s*)?deposit|security\s*deposit|bail\s*amount|clearance\s*fee)\b", re.I),
        re.compile(r"\b(?:rtgs|neft|imps|upi|wire\s*transfer)\b", re.I),
        re.compile(r"\b(?:break\s*(?:your\s*)?(?:fd|fixed\s*deposit)|liquidate|empty\s*(?:your\s*)?account|clear\s*your\s*name)\b", re.I),
        re.compile(r"(?<!not\s)(?<!never\s)\b(?:share|tell\s*me|give\s*me|send)\s*(?:your\s*|the\s*)?otp\b", re.I),
        re.compile(r"\binstall\s*(?:anydesk|teamviewer|quicksupport)\b", re.I),
    ],
}

# Benign calls that should stay green unless coercion/isolation/payment signals also fire.
GENUINE_CALL_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"\b(?:friendly\s*reminder|due\s*date|credit\s*card\s*(?:bill|statement)|emi\s*is\s*due)\b", re.I),
    re.compile(r"\b(?:visit\s*(?:your\s*)?nearest\s*(?:bank\s*)?branch|official\s*(?:app|website|customer\s*care))\b", re.I),
    re.compile(r"\b(?:we\s*never\s*ask\s*for\s*(?:your\s*)?(?:otp|pin|password)|(?:do\s*not|don'?t|never)\s*share\s*(?:your\s*)?otp(?:\s*with\s*anyone)?)\b", re.I),
    re.compile(r"\b(?:appointment\s*(?:confirmed|reminder)|delivery\s*(?:arriving|at\s*(?:your\s*)?gate))\b", re.I),
]


@dataclass
class RulesResult:
    """Output produced by the offline rules tier."""

    stages: dict[StageId, bool]
    stage_details: list[StageDetail]
    quoted_phrases: list[str]
    pressure_score: int
    verdict: VerdictLevel
    is_genuine_guard_triggered: bool


def compute_pressure_and_verdict(stages: dict[StageId, bool]) -> tuple[int, VerdictLevel]:
    """Compute risk score (0-100) and verdict, boosting when isolation + payment stack."""
    score = sum(STAGE_WEIGHTS[stage_id] for stage_id, active in stages.items() if active)
    active_count = sum(1 for active in stages.values() if active)

    # Extra weight when isolation and payment appear together (classic digital-arrest trap).
    if stages["isolation"] and stages["payment"]:
        score += 25
    elif active_count >= 3:
        score += 15

    score = min(100, max(0, score))

    if (
        score >= 65
        or (stages["isolation"] and stages["payment"])
        or (active_count >= 3 and (stages["payment"] or stages["fear"]))
    ):
        verdict: VerdictLevel = "danger"
    elif score >= 25 or active_count >= 1:
        verdict = "caution" if score >= 25 else "safe"
    else:
        verdict = "safe"

    return score, verdict


def run_rules_engine(transcript: str) -> RulesResult:
    """Scan transcript deterministically for 5 scam stages and genuine-call guard."""
    stages: dict[StageId, bool] = {
        "authority": False,
        "fear": False,
        "isolation": False,
        "documents": False,
        "payment": False,
    }
    stage_details: list[StageDetail] = []
    all_quotes: list[str] = []
    seen_lower: set[str] = set()

    for stage_id, patterns in STAGE_PATTERNS.items():
        matched: list[str] = []
        for pattern in patterns:
            for match in pattern.finditer(transcript):
                phrase = match.group(0).strip()
                if phrase and phrase.lower() not in seen_lower:
                    seen_lower.add(phrase.lower())
                    matched.append(phrase)
                    all_quotes.append(phrase)
        detected = len(matched) > 0
        stages[stage_id] = detected
        stage_details.append(
            StageDetail(
                id=stage_id,
                label=STAGE_LABELS[stage_id],
                detected=detected,
                matched_phrases=matched[:4],
            )
        )

    # False-positive guard: genuine bank/delivery reminders stay green if no coercive stages fired.
    has_genuine_signal = any(p.search(transcript) for p in GENUINE_CALL_PATTERNS)
    coercive_active = stages["fear"] or stages["isolation"] or stages["documents"] or stages["payment"]
    genuine_guard = has_genuine_signal and not coercive_active

    if genuine_guard:
        stages = {k: False for k in stages}
        for detail in stage_details:
            detail.detected = False
            detail.matched_phrases = []
        return RulesResult(
            stages=stages,
            stage_details=stage_details,
            quoted_phrases=[],
            pressure_score=0,
            verdict="safe",
            is_genuine_guard_triggered=True,
        )

    score, verdict = compute_pressure_and_verdict(stages)
    return RulesResult(
        stages=stages,
        stage_details=stage_details,
        quoted_phrases=all_quotes[:8],
        pressure_score=score,
        verdict=verdict,
        is_genuine_guard_triggered=False,
    )
