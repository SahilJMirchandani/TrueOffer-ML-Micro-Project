import { runRuleDetector } from './ruleDetector.js';
import { verifySenderDomain } from './domainChecker.js';

/** Merge rule spans and model spans into non-overlapping segments for the highlighter. */
export function mergeEvidenceSpans(text, ruleSpans, mlSpans) {
  if (!text) return [];
  const cells = Array.from({ length: text.length }, () => ({ rule: null, ml: null }));
  for (const s of ruleSpans) for (let i = s.start; i < s.end && i < text.length; i++) cells[i].rule = s;
  for (const s of mlSpans) for (let i = s.start; i < s.end && i < text.length; i++) cells[i].ml = s;

  const segments = [];
  let cur = null;
  const kind = (c) => (c.rule && c.ml ? 'BOTH' : c.rule ? 'RULES' : c.ml ? 'ML' : 'NONE');
  for (let i = 0; i < text.length; i++) {
    const k = kind(cells[i]);
    const ruleId = cells[i].rule?.ruleId || null;
    const mlTerm = cells[i].ml?.term || null;
    if (cur && cur.detectorType === k && cur.ruleId === ruleId && cur.mlTerm === mlTerm) {
      cur.end = i + 1;
    } else {
      if (cur) { cur.text = text.slice(cur.start, cur.end); segments.push(cur); }
      cur = { start: i, end: i + 1, detectorType: k, ruleId, mlTerm };
    }
  }
  if (cur) { cur.text = text.slice(cur.start, cur.end); segments.push(cur); }
  return segments;
}

const DOMAIN_SPOOF = new Set(['TYPOSQUATTING_HOMOGLYPH', 'SUBDOMAIN_SPOOF', 'BRAND_IN_LOOKALIKE_DOMAIN', 'SPOOFED_FREE_MAIL']);

/**
 * Three-layer decision.
 *   1. Rules          score 0-100 (the hackathon baseline, kept as the first layer)
 *   2. Trained model  probability -> 0-100 where 50 = the model's tuned decision threshold
 *   3. Sender domain  risk 0-100 (0 when no sender was given)
 * The loudest layer sets the level, and when two layers agree the score gets a small boost.
 * A High-Risk rule hit or a spoofed domain can never be lowered by the model.
 */
export function analyzeOffer(emailText, senderAddress, ml) {
  const text = (emailText || '').trim();
  const sender = (senderAddress || '').trim();

  const ruleResult = runRuleDetector(text);
  const domainResult = verifySenderDomain(sender);
  const mlResult = ml || { available: false, spans: [], signals: [], mlScore: 0 };

  const domainScore = domainResult.status === 'NOT_PROVIDED' ? 0 : domainResult.riskImpact;
  const layers = [
    { id: 'rules', score: ruleResult.score },
    { id: 'ml', score: mlResult.available ? mlResult.mlScore : 0 },
    { id: 'domain', score: domainScore }
  ];
  const loudest = layers.reduce((a, b) => (b.score > a.score ? b : a));
  const firing = layers.filter((l) => l.score >= 50).length;
  let composite = loudest.score + (firing >= 2 ? 5 : 0);
  composite = Math.min(100, composite);

  const forcedHigh = ruleResult.isHighRiskOverride || DOMAIN_SPOOF.has(domainResult.status);
  if (forcedHigh) composite = Math.max(composite, 85);

  let riskLevel = 'LOW';
  let headline = 'No major warning signs found';
  if (forcedHigh || composite >= 70) { riskLevel = 'HIGH'; headline = 'High risk. This looks like a scam'; }
  else if (composite >= 40) { riskLevel = 'MEDIUM'; headline = 'Suspicious. Verify before you reply'; }

  // ---- flags ----
  const segments = mergeEvidenceSpans(text, ruleResult.spans, mlResult.spans || []);
  const flags = ruleResult.flags.map((f) => {
    const both = segments.some((s) => s.detectorType === 'BOTH' && s.ruleId === f.id);
    return { ...f, detectedBy: both ? 'BOTH' : 'RULES' };
  });
  for (const s of mlResult.signals || []) flags.push(s);
  if (domainScore >= 40) {
    flags.push({
      id: 'DOMAIN_ANOMALY',
      title: domainResult.badge,
      category: 'Sender domain',
      severity: domainScore >= 80 ? 'CRITICAL' : 'HIGH',
      weight: domainScore,
      explanation: domainResult.verdict,
      advice: `Official domain: ${domainResult.officialDomain || 'not verified'}. Do not trust look-alike senders.`,
      detectedBy: 'DOMAIN'
    });
  }
  flags.sort((a, b) => b.weight - a.weight);

  // ---- advice ----
  const nextSteps = [];
  if (riskLevel === 'HIGH') {
    nextSteps.push({ action: 'Do not pay anything', critical: true, description: 'Genuine employers never charge for registration, laptops, training or courier. Do not transfer money, even if it is called refundable.' });
    nextSteps.push({ action: 'Do not share ID or bank details', critical: true, description: 'Keep Aadhaar, PAN, bank account numbers and OTPs to yourself until you have verified the company and signed a proper contract.' });
    if (domainResult.officialDomain) {
      nextSteps.push({ action: `Check the official ${domainResult.company || 'company'} website`, critical: false, description: `Open ${domainResult.officialDomain} yourself (do not use links in the email) and look for the same role.` });
    }
    nextSteps.push({ action: 'Tell your placement cell and report it', critical: false, description: 'Forward the email to your college TPO so others are warned, and report it at cybercrime.gov.in.' });
  } else if (riskLevel === 'MEDIUM') {
    nextSteps.push({ action: 'Confirm with the company directly', critical: true, description: 'Find the recruiter on the official careers page or LinkedIn and ask them to confirm this offer. Do not use contact details from the email.' });
    nextSteps.push({ action: 'Ask for an offer letter with company details', critical: false, description: 'A genuine offer names the registered company, its address and the role, and does not ask for money.' });
    nextSteps.push({ action: 'Keep the conversation on official email', critical: false, description: 'Move away from WhatsApp or Telegram chats and use the company email or its application portal.' });
  } else {
    nextSteps.push({ action: 'Still verify the offer', critical: false, description: 'Log in to the company careers page or your college placement portal and match the role and application ID.' });
    nextSteps.push({ action: 'Remember what a low score means', critical: false, description: 'It means no major warning signs were found. It does not prove the offer is genuine.' });
  }

  return {
    riskLevel, headline, compositeScore: composite, loudest: loudest.id,
    layers: { rules: ruleResult.score, ml: mlResult.available ? mlResult.mlScore : null, domain: domainScore },
    forcedHigh, flags, segments, rawText: text, sender, nextSteps,
    ruleResult, mlResult, domainResult, at: new Date().toISOString()
  };
}
