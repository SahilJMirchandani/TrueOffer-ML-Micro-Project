import { analyzeText } from '../lib/api.js';

/**
 * The ML layer is the REAL trained model (Linear SVM, calibrated), served by the Python API.
 * This file only turns its answer into highlight spans and a flag card.
 * If the server is down, we say so and the other two layers still work.
 */

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function unavailableMl(reason) {
  return { available: false, reason, probability: null, threshold: null, flagged: false, mlScore: 0, spans: [], topTerms: [], safeTerms: [], signals: [] };
}

/** Where does the decision boundary sit? Map it to 50 so the tuned threshold means something on a 0-100 scale. */
export function normaliseMlScore(probability, threshold) {
  if (probability == null || threshold == null) return 0;
  if (probability < threshold) return Math.round((probability / threshold) * 50);
  return Math.round(50 + ((probability - threshold) / (1 - threshold)) * 50);
}

export function buildMlResult(api, text) {
  // Show the model's words only when it flagged the text, and skip filler, short tokens and bare numbers.
  const meaningful = (t) => t.contribution >= 0.04 && t.term.split(/\s+/).some((w) => w.length >= 4 && !/^\d+$/.test(w));
  const topTerms = (api.top_terms || []).filter(meaningful);
  const spans = [];
  for (const t of api.flagged ? topTerms.slice(0, 6) : []) {
    const pattern = t.term.split(/\s+/).map(escapeRe).join('[\\s\\W]+');
    const re = new RegExp(`\\b${pattern}\\b`, 'gi');
    let m;
    while ((m = re.exec(text)) !== null) {
      spans.push({
        start: m.index, end: m.index + m[0].length, text: m[0], term: t.term,
        contribution: t.contribution, detector: 'ML', flagId: 'ML_LANGUAGE',
        title: `Model flagged wording: "${m[0]}"`
      });
    }
  }
  const mlScore = normaliseMlScore(api.probability, api.threshold);
  const signals = [];
  if (api.flagged) {
    signals.push({
      id: 'ML_LANGUAGE',
      title: 'Wording matches known fake offers',
      category: 'Trained model',
      severity: mlScore >= 75 ? 'CRITICAL' : 'HIGH',
      weight: mlScore,
      explanation: `The trained model gives this text a ${(api.probability * 100).toFixed(0)}% fraud probability, above its decision threshold of ${(api.threshold * 100).toFixed(0)}%.${topTerms.length ? ` Words that pushed it up: ${topTerms.slice(0, 5).map((t) => `"${t.term}"`).join(', ')}.` : ''}`,
      advice: 'The model learned from job postings, so treat its score as one signal next to the rule and sender checks.',
      detectedBy: 'ML'
    });
  }
  return {
    available: true, probability: api.probability, threshold: api.threshold, flagged: api.flagged,
    model: api.model, mlScore, spans, topTerms, safeTerms: api.safe_terms || [], signals, features: api.features
  };
}

export async function runMl(text, sender) {
  try {
    const api = await analyzeText(text, sender);
    return buildMlResult(api, text);
  } catch (e) {
    return unavailableMl(e.message);
  }
}
