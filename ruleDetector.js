/**
 * Rule Baseline Engine
 * Built upon the TCS Hackathon Benchmark rules with evidence span tracking.
 * Blueprint Section 1, 4, 5, 6:
 * Catches financial demands, off-platform chat links, premature PII collection,
 * direct selection guarantees, and extreme urgency.
 */

export const RULE_PATTERNS = [
  {
    id: 'FEE_DEMAND',
    category: 'Financial Extortion',
    severity: 'CRITICAL',
    weight: 95,
    title: 'Upfront Payment or Deposit Demand',
    regex: /(registration\s+fee|training\s+(fee|cost|charge)|security\s+deposit|refundable\s+amount|laptop\s+(fee|security|charges|kit)|courier\s+(fee|charge)|processing\s+charge|pay\s+(rs\.?|inr|₹|\$)\s*[\d,]+|caution\s+money|onboarding\s+fee|background\s+check\s+fee)/gi,
    explanation: 'Legitimate companies never ask job seekers or interns to pay any fee for registration, laptop delivery, training, or onboarding.',
    advice: 'Never transfer money under any pretext. Real corporate offers provide equipment free of cost.'
  },
  {
    id: 'REFUNDABLE_BAIT',
    category: 'Financial Extortion',
    severity: 'CRITICAL',
    weight: 90,
    regex: /(100%\s+refundable|refundable\s+(after|with|in)\s+(\d+\s+days|first\s+salary)|security\s+money\s+will\s+be\s+refunded|refunded\s+back)/gi,
    explanation: 'Scammers promise that fees are "100% refundable with first salary" to lower candidate hesitation.',
    advice: 'No legitimate IT company collects refundable deposits for employment.'
  },
  {
    id: 'OFF_PLATFORM_CHAT',
    category: 'Off-Platform Redirection',
    severity: 'HIGH',
    weight: 85,
    title: 'Recruitment via WhatsApp / Telegram',
    regex: /(whatsapp\s+(group|link|number|hr|manager|chat|message)|telegram\s+(channel|group|link|bot|id)|t\.me\/[a-zA-Z0-9_]+|wa\.me\/[a-zA-Z0-9_]+|contact\s+(via|on)\s+whatsapp|ping\s+me\s+on\s+telegram)/gi,
    explanation: 'Professional recruiters do not conduct formal hiring or dispatch offer letters over WhatsApp groups or Telegram bots.',
    advice: 'Insist on corporate email communication or an official ATS portal.'
  },
  {
    id: 'SENSITIVE_PII_REQUEST',
    category: 'Identity & Financial Theft',
    severity: 'CRITICAL',
    weight: 90,
    title: 'Premature Banking / Identity Details Request',
    regex: /(bank\s+account\s+(number|details)|ifsc\s+code|cancelled\s+cheque|net\s*banking|debit\s+card|aadhaar\s*(card|number)?|pan\s+card\s+(copy|details|number)|otp|atm\s+pin)/gi,
    explanation: 'Requesting bank account credentials, PAN, or Aadhaar before a signed contract and formal onboarding portal is a sign of identity fraud.',
    advice: 'Never share bank details, OTPs, or scanned identity documents over email or chat.'
  },
  {
    id: 'NO_INTERVIEW_SELECTION',
    category: 'Selection Irregularity',
    severity: 'HIGH',
    weight: 75,
    title: 'Direct Selection Without Technical Evaluation',
    regex: /(direct\s+selection|no\s+interview\s+(needed|required|scheduled)|shortlisted\s+without\s+(any\s+)?interview|guaranteed\s+(placement|job|internship|selection)|100%\s+selection\s+guaranteed)/gi,
    explanation: 'Scammers exploit students by offering instant selection without assessment rounds, technical interviews, or campus TPO coordination.',
    advice: 'Legitimate IT firms follow a multi-stage evaluation process before rolling out an offer.'
  },
  {
    id: 'ARTIFICIAL_URGENCY',
    category: 'Urgency & Pressure',
    severity: 'MEDIUM',
    weight: 60,
    title: 'High-Pressure Acceptance Deadline',
    regex: /(within\s+(24|48|12|6)\s+hours|immediate\s+joining\s+required|offer\s+expires\s+(today|within|tonight)|strictly\s+urgent|seat\s+will\s+be\s+allocated\s+to\s+next)/gi,
    explanation: 'Scammers manufacture artificial urgency to force candidates into transferring money before they can verify facts.',
    advice: 'Legitimate employers grant at least 3-7 business days to review offer letters.'
  },
  {
    id: 'SUSPICIOUS_PAY_SIGNAL',
    category: 'Pay Signal Anomaly',
    severity: 'HIGH',
    weight: 70,
    title: 'Suspiciously Inflated Freshers Compensation',
    regex: /(part-?time\s+(earn|salary|stipend)\s*(rs\.?|inr|₹)\s*[5-9]\d{4}|earn\s*(rs\.?|inr|₹)?\s*[5-9]\d{3,4}\s*(daily|per\s+day)|2-3\s+hours\s+daily\s+earn)/gi,
    explanation: 'Promising ₹50,000 to ₹1,00,000/month for minimal data-entry or part-time typing is a classic bait-and-switch employment scam.',
    advice: 'Benchmark salaries against industry standards on Glassdoor, AmbitionBox, or college placement reports.'
  }
];

/**
 * Executes rule-based scanning over email text
 * Returns detected flags, spans for highlighting, and baseline risk score
 */
export function runRuleDetector(emailText) {
  if (!emailText || typeof emailText !== 'string') {
    return {
      flags: [],
      spans: [],
      score: 0,
      isHighRiskOverride: false,
      topRuleCategories: []
    };
  }

  const flags = [];
  const spans = [];
  let maxWeight = 0;
  let totalWeightedScore = 0;
  let matchesCount = 0;

  for (const rule of RULE_PATTERNS) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    let match;
    let ruleMatched = false;

    while ((match = regex.exec(emailText)) !== null) {
      // Check sentence context for negation / disclaimer (e.g. "TCS does not ask candidates for any registration fees, security deposits, training charges...")
      const sentenceStart = Math.max(0, emailText.lastIndexOf('\n', match.index), emailText.lastIndexOf('.', match.index));
      const sentencePrefix = emailText.slice(sentenceStart, match.index).toLowerCase();
      const isNegated = /(does not|doesn't|never|not)\s+(ask|charge|demand|require|request|collect)|beware\s+of|caution\s+against|fraud\s+alert/i.test(sentencePrefix);

      if (isNegated) {
        continue; // Skip false alarm triggered by safety disclaimers
      }

      ruleMatched = true;
      matchesCount++;

      spans.push({
        start: match.index,
        end: match.index + match[0].length,
        text: match[0],
        ruleId: rule.id,
        category: rule.category,
        detector: 'RULES',
        severity: rule.severity,
        weight: rule.weight,
        title: rule.title || rule.category,
        explanation: rule.explanation
      });
    }

    if (ruleMatched) {
      flags.push({
        id: rule.id,
        title: rule.title || rule.category,
        category: rule.category,
        severity: rule.severity,
        weight: rule.weight,
        explanation: rule.explanation,
        advice: rule.advice,
        detectedBy: 'RULES'
      });

      maxWeight = Math.max(maxWeight, rule.weight);
      totalWeightedScore += rule.weight;
    }
  }

  // Composite rule score calculation:
  // Heavily driven by the single most severe rule, plus dampened contribution of multiple triggers
  const dampener = Math.min(20, (flags.length - 1) * 5);
  const score = flags.length > 0 ? Math.min(100, maxWeight + dampener) : 0;
  
  // Blueprint Section 4: "The ML score can raise the risk but never lowers a High Risk rule hit"
  const isHighRiskOverride = maxWeight >= 85;

  return {
    flags,
    spans,
    score,
    isHighRiskOverride,
    matchesCount,
    topRuleCategories: Array.from(new Set(flags.map(f => f.category)))
  };
}

