"""Tier 1: Instant offline rules + dataset-trained lexicon scorer."""

import json
import math
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.schemas import StageDetail, StageId, VerdictLevel

LEXICON_PATH = Path(__file__).resolve().parents[1] / "data" / "trained_lexicon.json"
SPEAKER_PREFIX_RE = re.compile(r"\b(?:caller|receiver|innocent|suspect)\s*:\s*", re.I)
TOKEN_RE = re.compile(r"[a-z]{2,}(?:'[a-z]+)?")
STOPWORDS = {
    "the", "and", "you", "your", "that", "this", "for", "are", "with", "have",
    "can", "just", "was", "not", "but", "what", "from", "all", "they", "will",
    "yes", "yeah", "okay", "hello", "hi", "thank", "thanks", "please", "sir",
    "maam", "there", "here", "about", "how", "who", "its", "it's", "i'm", "we're",
}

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

# Compiled regex patterns per stage (Indian digital-arrest, Hinglish/Hindi, KYC/courier & dataset cues).
STAGE_PATTERNS: dict[StageId, list[re.Pattern[str]]] = {
    "authority": [
        re.compile(r"\b(?:cbi|central bureau of investigation)\b", re.I),
        re.compile(r"\b(?:ed|enforcement directorate)\b", re.I),
        re.compile(r"\b(?:ncb|narcotics control bureau)\b", re.I),
        re.compile(r"\b(?:cyber\s*(?:cell|crime|police)|crime\s*branch)\b", re.I),
        re.compile(r"\b(?:trai|telecom\s*department|dot)\b", re.I),
        re.compile(r"\b(?:supreme\s*court|high\s*court|magistrate|judicial\s*officer)\b", re.I),
        re.compile(r"\b(?:police\s*(?:headquarters|station|officer|commissioner)|ips\s*officer|dcp|inspector)\b", re.I),
        re.compile(r"\b(?:customs\s*(?:department|officer)|fedex|dhl\s*customs|mumbai\s*customs)\b", re.I),
        re.compile(r"\b(?:rbi\s*officer|reserve\s*bank\s*officer|bank\s*kyc\s*department)\b", re.I),
        re.compile(r"\b(?:social\s*security\s*administration|windows\s*technical\s*support|microsoft\s*support|geek\s*squad)\b", re.I),
        re.compile(r"(?:सीबीआई|पुलिस\s*अधिकारी|क्राइम\s*ब्रांच|साइबर\s*सेल|सुप्रीम\s*कोर्ट)"),
    ],
    "fear": [
        re.compile(r"\bdigital\s*arrest\b", re.I),
        re.compile(r"\b(?:arrest\s*warrant|non[-\s]?bailable\s*warrant|warrant\s*(?:issued|nikla))\b", re.I),
        re.compile(r"\b(?:money\s*laundering|pmla|hawala|terror\s*funding)\b", re.I),
        re.compile(r"\b(?:drugs|mdma|contraband|illegal\s*parcel|passport)\s*(?:found|seized|linked|in\s*your\s*name|mila\s*hai)\b", re.I),
        re.compile(r"\b(?:fir\s*(?:registered|filed|darj)|criminal\s*case|under\s*investigation|under\s*surveillance)\b", re.I),
        re.compile(r"\b(?:freeze\s*all\s*your\s*(?:bank\s*)?accounts?|bank\s*account\s*(?:will\s*be\s*|ho\s*jayega\s*)?(?:frozen|block(?:ed)?)|seize\s*your\s*assets)\b", re.I),
        re.compile(r"\b(?:sim\s*(?:card\s*)?(?:will\s*be\s*)?(?:blocked|disconnected)|kyc\s*(?:expired|blocked|suspended)|aadhaar\s*(?:is\s*)?(?:misused|blocked))\b", re.I),
        re.compile(r"\b(?:go\s*to\s*jail|immediate\s*arrest|police\s*(?:are\s*on\s*the\s*way|bhej\s*rahe|aa\s*rahi)|giraftar(?:i)?)\b", re.I),
        re.compile(r"\b(?:suspicious\s*activity|virus\s*on\s*your\s*computer|personal\s*information\s*(?:at\s*risk|compromised))\b", re.I),
        re.compile(r"(?:डिजिटल\s*अरेस्ट|गिरफ्तारी\s*वारंट|खाता\s*(?:बंद|सीज़|फ्रीज)|जेल\s*जाना)"),
    ],
    "isolation": [
        re.compile(r"\b(?:do\s*not|don'?t|never)\s*(?:tell|inform|call|talk\s*to|share\s*with)\s*(?:anyone|anybody|your\s*family|wife|husband|son|daughter|relatives|friends)(?!\s*(?:your\s+|the\s+)?(?:otp|pin|password|cvv)\b)\b", re.I),
        re.compile(r"(?<!otp\s)(?<!pin\s)\b(?:kisi\s*ko\s*(?:mat|na)\s*bata(?:na|o|iye)|ghar\s*(?:par|walon\s*ko)\s*mat\s*batana)(?!\s*(?:otp|pin)\b)\b", re.I),
        re.compile(r"\b(?:do\s*not|don'?t)\s*(?:hang\s*up|disconnect|cut\s*the\s*call|leave\s*the\s*call)\b", re.I),
        re.compile(r"\b(?:call\s*(?:mat|na)\s*(?:kaatna|disconnect\s*karna)|phone\s*mat\s*kaatna)\b", re.I),
        re.compile(r"\b(?:stay\s*on\s*(?:the\s*)?(?:call|video\s*call|skype|whatsapp)|keep\s*(?:your\s*)?camera\s*on|video\s*call\s*par\s*raho)\b", re.I),
        re.compile(r"\b(?:secret|confidential|classified)\s*(?:investigation|case|matter|inquiry)\b", re.I),
        re.compile(r"\b(?:lock\s*(?:the|your)\s*(?:door|room)|go\s*(?:to|inside)\s*a\s*(?:quiet|separate|private)\s*room|be\s*alone|kamre\s*mein\s*akele)\b", re.I),
        re.compile(r"\b(?:official\s*secrecy|national\s*security)\b", re.I),
        re.compile(r"(?:किसी\s*को\s*मत\s*बता(?:ना|इए)|फोन\s*मत\s*काट(?:ना|इए)|वीडियो\s*कॉल\s*पर\s*रहो)"),
    ],
    "documents": [
        re.compile(r"\b(?:court\s*order|arrest\s*order|freeze\s*order|seizure\s*order|summons)\b", re.I),
        re.compile(r"\b(?:stamp\s*and\s*seal|official\s*seal|government\s*seal|signed\s*by\s*(?:the\s*)?(?:judge|magistrate|cbi))\b", re.I),
        re.compile(r"\b(?:sent\s*(?:you\s*)?(?:the\s*)?(?:warrant|notice|order|id\s*card|badge)\s*(?:on\s*)?(?:whatsapp|pdf|video)?)\b", re.I),
        re.compile(r"\b(?:send|show|verify)\s*(?:your\s*)?(?:aadhaar|pan\s*card|bank\s*statement|passbook|social\s*security\s*number|kyc\s*details)\b", re.I),
        re.compile(r"\b(?:rbi\s*(?:clearance|verification)\s*(?:letter|certificate)|badge\s*number)\b", re.I),
        re.compile(r"(?:अरेस्ट\s*ऑर्डर|कोर्ट\s*ऑर्डर|आधार\s*(?:भेजो|दिखाओ))"),
    ],
    "payment": [
        re.compile(r"\b(?:transfer|send|deposit|pay|remit)\s*(?:the\s*)?(?:money|amount|funds|balance|cash)\b", re.I),
        re.compile(r"\b(?:paise\s*(?:transfer|bhejo|jama)\s*(?:karo|kijiye)?|turant\s*bhejo)\b", re.I),
        re.compile(r"\b(?:verification\s*account|safe\s*account|rbi\s*(?:escrow|account|verification)|government\s*account|secret\s*account)\b", re.I),
        re.compile(r"\b(?:refundable\s*(?:security\s*)?deposit|security\s*deposit|bail\s*amount|clearance\s*fee|processing\s*fee)\b", re.I),
        re.compile(r"\b(?:rtgs|neft|imps|upi|wire\s*transfer|gift\s*card)\b", re.I),
        re.compile(r"\b(?:break\s*(?:your\s*)?(?:fd|fixed\s*deposit)|liquidate|empty\s*(?:your\s*)?account|clear\s*your\s*name)\b", re.I),
        re.compile(r"(?<!not\s)(?<!never\s)\b(?:share|tell\s*me|give\s*me|send)\s*(?:your\s*|the\s*)?otp\b", re.I),
        re.compile(r"\b(?:otp\s*(?:batao|bataiye|bhejo)|install\s*(?:anydesk|teamviewer|quicksupport|rustdesk)|remote\s*access|screen\s*share)\b", re.I),
        re.compile(r"(?:पैसे\s*(?:भेजें|ट्रांसफर)|ओटीपी\s*बता(?:एं|ओ))"),
    ],
}

# Benign calls that should stay green unless coercion/isolation/payment signals also fire.
GENUINE_CALL_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"\b(?:friendly\s*reminder|due\s*date|credit\s*card\s*(?:bill|statement)|emi\s*is\s*due)\b", re.I),
    re.compile(r"\b(?:visit\s*(?:your\s*)?nearest\s*(?:bank\s*)?branch|official\s*(?:app|website|customer\s*care))\b", re.I),
    re.compile(r"\b(?:we\s*never\s*ask\s*for\s*(?:your\s*)?(?:otp|pin|password)|(?:do\s*not|don'?t|never)\s*share\s*(?:your\s*)?otp(?:\s*with\s*anyone)?)\b", re.I),
    re.compile(r"\b(?:appointment\s*(?:confirmed|reminder)|delivery\s*(?:arriving|at\s*(?:your\s*)?gate)|wrong\s*number)\b", re.I),
]


@dataclass
class RulesResult:
    """Output produced by the offline rules + trained lexicon tier."""

    stages: dict[StageId, bool]
    stage_details: list[StageDetail]
    quoted_phrases: list[str]
    pressure_score: int
    verdict: VerdictLevel
    is_genuine_guard_triggered: bool
    dataset_scam_score: int


@lru_cache
def _load_lexicon() -> dict | None:
    """Load precomputed Naive Bayes log-odds lexicon if present."""
    if not LEXICON_PATH.exists():
        return None
    try:
        return json.loads(LEXICON_PATH.read_text(encoding="utf-8"))
    except Exception:
        return None


def score_trained_lexicon(transcript: str) -> int:
    """Return 0-100 scam probability from the dataset-trained unigram/bigram lexicon."""
    model = _load_lexicon()
    if not model:
        return 0
    cleaned = SPEAKER_PREFIX_RE.sub(" ", transcript.lower())
    words = [w for w in TOKEN_RE.findall(cleaned) if w not in STOPWORDS]
    if len(words) < 6:
        return 0
    feats = words + [f"{words[i]}_{words[i + 1]}" for i in range(len(words) - 1)]
    log_odds = model.get("log_odds", {})
    score = float(model.get("log_prior_odds", 0.0))
    for feat in feats:
        score += float(log_odds.get(feat, 0.0))
    scaled = max(-20.0, min(20.0, score / 4.0))
    prob = 1.0 / (1.0 + math.exp(-scaled))
    return int(round(prob * 100))


def compute_pressure_and_verdict(
    stages: dict[StageId, bool], dataset_scam_score: int = 0
) -> tuple[int, VerdictLevel]:
    """Compute risk score (0-100) and verdict, boosting when isolation + payment stack."""
    score = sum(STAGE_WEIGHTS[stage_id] for stage_id, active in stages.items() if active)
    active_count = sum(1 for active in stages.values() if active)

    # Extra weight when isolation and payment appear together (classic digital-arrest trap).
    if stages["isolation"] and stages["payment"]:
        score += 25
    elif active_count >= 3:
        score += 15

    # Gentle calibrated boost from trained lexicon on longer calls when pattern rules are partial.
    if dataset_scam_score >= 80 and active_count >= 1:
        score += 12
    elif dataset_scam_score >= 85 and active_count == 0:
        score += 30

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


NEGATION_PREFIX_RE = re.compile(r"\b(?:do\s*not|don'?t|never)\b", re.I)
OTP_PHRASE_RE = re.compile(r"\botp\b", re.I)


def _is_negated_otp_match(transcript: str, match_start: int, phrase: str) -> bool:
    """Ignore OTP phrases inside safety warnings like 'do not tell anyone or share OTP'."""
    if not OTP_PHRASE_RE.search(phrase):
        return False
    clause_start = max(
        transcript.rfind(".", 0, match_start),
        transcript.rfind("!", 0, match_start),
        transcript.rfind("?", 0, match_start),
    ) + 1
    preceding_clause = transcript[max(clause_start, match_start - 70):match_start]
    return bool(NEGATION_PREFIX_RE.search(preceding_clause))


def run_rules_engine(transcript: str) -> RulesResult:
    """Scan transcript deterministically for 5 scam stages, trained lexicon, and genuine guard."""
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
                if stage_id == "payment" and _is_negated_otp_match(transcript, match.start(), phrase):
                    continue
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

    dataset_score = score_trained_lexicon(transcript)

    # False-positive guard: genuine bank/delivery reminders stay green if no coercive stages fired.
    has_genuine_signal = any(p.search(transcript) for p in GENUINE_CALL_PATTERNS)
    coercive_active = (
        stages["fear"] or stages["isolation"] or stages["documents"] or stages["payment"]
    )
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
            dataset_scam_score=dataset_score,
        )

    score, verdict = compute_pressure_and_verdict(stages, dataset_score)
    return RulesResult(
        stages=stages,
        stage_details=stage_details,
        quoted_phrases=all_quotes[:8],
        pressure_score=score,
        verdict=verdict,
        is_genuine_guard_triggered=False,
        dataset_scam_score=dataset_score,
    )
