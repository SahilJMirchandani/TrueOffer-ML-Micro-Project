"""
Shared text features.

This module is the single source of truth for the hand-made features. It is used
by feature_engineering.py (training time) and by inference.py (the web app), so
the model sees exactly the same numbers in both places.
"""
import re

NUMERIC_FEATURES = [
    "word_count",
    "link_count",
    "email_count",
    "scam_keyword_count",
    "urgency_keyword_count",
]

SCAM_WORDS = [
    "registration fee",
    "security deposit",
    "processing fee",
    "refundable",
    "training fee",
    "courier charge",
    "bank details",
    "wire transfer",
    "payment required",
]

URGENCY_WORDS = [
    "urgent",
    "immediate",
    "hurry",
    "24 hours",
    "direct joining",
]

_LINK_RE = re.compile(r"https?://|www\.")
_EMAIL_RE = re.compile(r"\b[\w.-]+@[\w.-]+\.\w+\b")


def combine_text(*parts):
    """Join text fields and lowercase them, like the training script does."""
    return " ".join(str(p) for p in parts).lower()


def compute_features(combined_text: str) -> dict:
    """Return the five numeric features for one already-lowercased text."""
    t = combined_text
    return {
        "word_count": len(t.split()),
        "link_count": len(_LINK_RE.findall(t)),
        "email_count": len(_EMAIL_RE.findall(t)),
        "scam_keyword_count": sum(t.count(w) for w in SCAM_WORDS),
        "urgency_keyword_count": sum(t.count(w) for w in URGENCY_WORDS),
    }


def build_row(raw_text: str) -> dict:
    """Turn a pasted email into one model input row."""
    combined = combine_text(raw_text)
    row = {"combined_text": combined}
    row.update(compute_features(combined))
    return row
