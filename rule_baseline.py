"""
Python port of the hackathon rule baseline (same patterns as src/engine/ruleDetector.js).

It is only used to benchmark the rule baseline against the trained model on the
same test split. The web app itself runs the JavaScript version.
"""
import re

RULES = [
    ("FEE_DEMAND", 95, r"(registration\s+fee|training\s+(fee|cost|charge)|security\s+deposit|refundable\s+amount|laptop\s+(fee|security|charges|kit)|courier\s+(fee|charge)|processing\s+charge|pay\s+(rs\.?|inr|₹|\$)\s*[\d,]+|caution\s+money|onboarding\s+fee|background\s+check\s+fee)"),
    ("REFUNDABLE_BAIT", 90, r"(100%\s+refundable|refundable\s+(after|with|in)\s+(\d+\s+days|first\s+salary)|security\s+money\s+will\s+be\s+refunded|refunded\s+back)"),
    ("OFF_PLATFORM_CHAT", 85, r"(whatsapp\s+(group|link|number|hr|manager|chat|message)|telegram\s+(channel|group|link|bot|id)|t\.me/[a-zA-Z0-9_]+|wa\.me/[a-zA-Z0-9_]+|contact\s+(via|on)\s+whatsapp|ping\s+me\s+on\s+telegram)"),
    ("SENSITIVE_PII_REQUEST", 90, r"(bank\s+account\s+(number|details)|ifsc\s+code|cancelled\s+cheque|net\s*banking|debit\s+card|aadhaar\s*(card|number)?|pan\s+card\s+(copy|details|number)|otp|atm\s+pin)"),
    ("NO_INTERVIEW_SELECTION", 75, r"(direct\s+selection|no\s+interview\s+(needed|required|scheduled)|shortlisted\s+without\s+(any\s+)?interview|guaranteed\s+(placement|job|internship|selection)|100%\s+selection\s+guaranteed)"),
    ("ARTIFICIAL_URGENCY", 60, r"(within\s+(24|48|12|6)\s+hours|immediate\s+joining\s+required|offer\s+expires\s+(today|within|tonight)|strictly\s+urgent|seat\s+will\s+be\s+allocated\s+to\s+next)"),
    ("SUSPICIOUS_PAY_SIGNAL", 70, r"(part-?time\s+(earn|salary|stipend)\s*(rs\.?|inr|₹)\s*[5-9]\d{4}|earn\s*(rs\.?|inr|₹)?\s*[5-9]\d{3,4}\s*(daily|per\s+day)|2-3\s+hours\s+daily\s+earn)"),
]

_COMPILED = [(rid, w, re.compile(p, re.IGNORECASE)) for rid, w, p in RULES]
_NEGATION = re.compile(
    r"(does not|doesn't|never|not)\s+(ask|charge|demand|require|request|collect)|beware\s+of|caution\s+against|fraud\s+alert",
    re.IGNORECASE,
)


def rule_score(text: str) -> dict:
    """Return the fired rule ids and the baseline score (0-100)."""
    fired = []
    for rid, weight, pattern in _COMPILED:
        for m in pattern.finditer(text):
            start = max(0, text.rfind("\n", 0, m.start() + 1), text.rfind(".", 0, m.start() + 1))
            if _NEGATION.search(text[start:m.start()].lower()):
                continue
            fired.append((rid, weight))
            break
    if not fired:
        return {"fired": [], "score": 0}
    max_w = max(w for _, w in fired)
    dampener = min(20, (len(fired) - 1) * 5)
    return {"fired": [r for r, _ in fired], "score": min(100, max_w + dampener)}


def predict(text: str) -> int:
    """Baseline decision: scam if any rule fires."""
    return 1 if rule_score(text)["fired"] else 0
