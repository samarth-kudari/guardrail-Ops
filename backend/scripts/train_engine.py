"""Train a lightweight, zero-dependency Naive Bayes scam lexicon from d:\\data set.

Outputs `backend/app/data/trained_lexicon.json` and evaluates on unseen test sets.
Runs offline with Python stdlib only (no GPU, no database, no heavy ML libs).
"""

import argparse
import csv
import json
import math
import os
import re
from collections import Counter
from pathlib import Path

OUT_MODEL = Path(__file__).resolve().parents[1] / "app" / "data" / "trained_lexicon.json"

SPEAKER_PREFIX_RE = re.compile(r"\b(?:caller|receiver|innocent|suspect)\s*:\s*", re.I)
TOKEN_RE = re.compile(r"[a-z]{2,}(?:'[a-z]+)?")

STOPWORDS = {
    "the", "and", "you", "your", "that", "this", "for", "are", "with", "have",
    "can", "just", "was", "not", "but", "what", "from", "all", "they", "will",
    "yes", "yeah", "okay", "hello", "hi", "thank", "thanks", "please", "sir",
    "maam", "there", "here", "about", "how", "who", "its", "it's", "i'm", "we're",
}


def extract_features(text: str) -> list[str]:
    """Normalize transcript, strip speaker tags, and emit unigrams + bigrams."""
    cleaned = SPEAKER_PREFIX_RE.sub(" ", text.lower())
    words = [w for w in TOKEN_RE.findall(cleaned) if w not in STOPWORDS]
    bigrams = [f"{words[i]}_{words[i + 1]}" for i in range(len(words) - 1)]
    return words + bigrams


def train_naive_bayes(train_path: Path, max_vocab: int = 2500) -> dict:
    """Fit a Laplace-smoothed Multinomial Naive Bayes model on training dialogues."""
    scam_counts: Counter[str] = Counter()
    safe_counts: Counter[str] = Counter()
    scam_docs = 0
    safe_docs = 0

    with open(train_path, encoding="utf-8", errors="replace") as f:
        for row in csv.DictReader(f):
            feats = extract_features(row["dialogue"])
            if row["label"].strip() == "1":
                scam_docs += 1
                scam_counts.update(feats)
            else:
                safe_docs += 1
                safe_counts.update(feats)

    combined = scam_counts + safe_counts
    # Keep informative terms appearing at least 3 times, capped to keep JSON compact.
    vocab = [term for term, cnt in combined.most_common(max_vocab) if cnt >= 3]
    vocab_size = len(vocab)

    total_scam_tokens = sum(scam_counts[t] for t in vocab)
    total_safe_tokens = sum(safe_counts[t] for t in vocab)

    alpha = 1.0
    log_odds: dict[str, float] = {}
    for term in vocab:
        p_scam = (scam_counts[term] + alpha) / (total_scam_tokens + alpha * vocab_size)
        p_safe = (safe_counts[term] + alpha) / (total_safe_tokens + alpha * vocab_size)
        ratio = math.log(p_scam / p_safe)
        if abs(ratio) >= 0.35:
            log_odds[term] = round(ratio, 4)

    total_docs = scam_docs + safe_docs
    log_prior_odds = math.log((scam_docs + 0.5) / (safe_docs + 0.5))

    return {
        "metadata": {
            "source": str(train_path),
            "train_scam_docs": scam_docs,
            "train_safe_docs": safe_docs,
            "feature_count": len(log_odds),
        },
        "log_prior_odds": round(log_prior_odds, 4),
        "log_odds": log_odds,
    }


def predict_scam_probability(text: str, model: dict) -> float:
    """Compute calibrated scam probability [0.0, 1.0] from trained log-odds."""
    log_odds = model["log_odds"]
    score = model["log_prior_odds"]
    for feat in extract_features(text):
        score += log_odds.get(feat, 0.0)
    # Temperature-scaled sigmoid prevents extreme saturation on long transcripts.
    scaled = max(-20.0, min(20.0, score / 4.0))
    return 1.0 / (1.0 + math.exp(-scaled))


def evaluate_csv(path: Path, model: dict, text_col: str, label_col: str | None) -> dict:
    """Evaluate precision, recall, accuracy, and false-positive rate."""
    tp = fp = tn = fn = 0
    with open(path, encoding="utf-8", errors="replace") as f:
        for row in csv.DictReader(f):
            prob = predict_scam_probability(row[text_col], model)
            pred = 1 if prob >= 0.5 else 0
            actual = 1 if label_col is None else int(row[label_col].strip())
            if pred == 1 and actual == 1:
                tp += 1
            elif pred == 1 and actual == 0:
                fp += 1
            elif pred == 0 and actual == 0:
                tn += 1
            else:
                fn += 1

    total = tp + fp + tn + fn
    acc = (tp + tn) / total if total else 0.0
    prec = tp / (tp + fp) if (tp + fp) else 0.0
    rec = tp / (tp + fn) if (tp + fn) else 0.0
    fpr = fp / (fp + tn) if (fp + tn) else 0.0
    return {
        "total": total,
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "accuracy": round(acc * 100, 2),
        "precision": round(prec * 100, 2),
        "recall": round(rec * 100, 2),
        "false_positive_rate": round(fpr * 100, 2),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Train Hold On scam lexicon from CSV datasets.")
    parser.add_argument(
        "--dataset-dir",
        type=Path,
        default=Path(os.environ.get("DATASET_DIR", "./dataset")),
        help="Path to dataset folder containing scam-dialogue/ and youtube-scam-conversations/.",
    )
    args = parser.parse_args()

    train_csv = args.dataset_dir / "scam-dialogue" / "scam-dialogue_train.csv"
    test_csv = args.dataset_dir / "scam-dialogue" / "scam-dialogue_test.csv"
    youtube_csv = args.dataset_dir / "youtube-scam-conversations" / "youtube_scam_conversations.csv"

    if not train_csv.exists():
        raise FileNotFoundError(
            f"Training CSV not found at {train_csv}. Pass --dataset-dir <path> or set DATASET_DIR."
        )

    model = train_naive_bayes(train_csv)
    OUT_MODEL.parent.mkdir(parents=True, exist_ok=True)
    OUT_MODEL.write_text(json.dumps(model, indent=2), encoding="utf-8")

    top_scam = sorted(model["log_odds"].items(), key=lambda x: x[1], reverse=True)[:15]
    top_safe = sorted(model["log_odds"].items(), key=lambda x: x[1])[:15]

    print(f"Saved model to {OUT_MODEL} ({model['metadata']['feature_count']} weighted features)")
    print("Top scam features:", [k for k, _ in top_scam])
    print("Top safe features:", [k for k, _ in top_safe])

    if test_csv.exists():
        print("Test CSV:", evaluate_csv(test_csv, model, "dialogue", "label"))
    if youtube_csv.exists():
        print("YouTube Scam Calls:", evaluate_csv(youtube_csv, model, "dialogue", None))


if __name__ == "__main__":
    main()
