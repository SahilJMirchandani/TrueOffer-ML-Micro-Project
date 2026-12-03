// Quick checks for the rule, domain and hybrid layers (no server needed; ML is stubbed as offline).
import assert from 'node:assert/strict';
import { analyzeOffer } from '../src/engine/hybridAnalyzer.js';
import { verifySenderDomain } from '../src/engine/domainChecker.js';
import { runRuleDetector } from '../src/engine/ruleDetector.js';
import { SAMPLE_EMAILS } from '../src/data/sampleEmails.js';
import { normaliseMlScore } from '../src/engine/mlAdapter.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };

test('domain: official domain and real subdomain are trusted', () => {
  assert.equal(verifySenderDomain('hr@tcs.com').status, 'TRUSTED_MATCH');
  assert.equal(verifySenderDomain('careers@mail.infosys.com').status, 'TRUSTED_MATCH');
});
test('domain: look-alikes are caught', () => {
  assert.equal(verifySenderDomain('careers@tcs-careers.in').status, 'BRAND_IN_LOOKALIKE_DOMAIN');
  assert.equal(verifySenderDomain('hr@tcs.careers').status, 'BRAND_IN_LOOKALIKE_DOMAIN');
  assert.equal(verifySenderDomain('hr@tc5.com').status, 'TYPOSQUATTING_HOMOGLYPH');
  assert.equal(verifySenderDomain('hr@wipr0.com').status, 'TYPOSQUATTING_HOMOGLYPH');
  assert.equal(verifySenderDomain('hr.tcs.careers@gmail.com').status, 'SPOOFED_FREE_MAIL');
  assert.equal(verifySenderDomain('hr@tcs.com.hiring-portal.xyz').status, 'SUBDOMAIN_SPOOF');
});
test('domain: ordinary names are not mistaken for brands; unknown is never "genuine"', () => {
  assert.notEqual(verifySenderDomain('sapna.verma@gmail.com').status, 'SPOOFED_FREE_MAIL');
  assert.equal(verifySenderDomain('jobs@startupxyz.in').status, 'UNKNOWN_DOMAIN');
});
test('rules: fee demand fires, safety disclaimer does not', () => {
  assert.ok(runRuleDetector('Please pay the registration fee of Rs 2000 today').flags.some((f) => f.id === 'FEE_DEMAND'));
  assert.equal(runRuleDetector('TCS does not ask candidates for any registration fee.').flags.length, 0);
});
test('hybrid: a spoofed domain forces High even with clean text', () => {
  const r = analyzeOffer('We would like to invite you for an interview next week.', 'hr@tc5.com', null);
  assert.equal(r.riskLevel, 'HIGH');
});
test('hybrid: sample emails land where expected without the model', () => {
  const byId = Object.fromEntries(SAMPLE_EMAILS.map((s) => [s.id, analyzeOffer(s.text, s.sender, null)]));
  assert.equal(byId['sample-1'].riskLevel, 'HIGH');
  assert.equal(byId['sample-2'].riskLevel, 'HIGH');
  assert.equal(byId['sample-3'].riskLevel, 'LOW');
});
test('ml score: threshold maps to 50', () => {
  assert.equal(normaliseMlScore(0.46, 0.46), 50);
  assert.equal(normaliseMlScore(0, 0.46), 0);
  assert.equal(normaliseMlScore(1, 0.46), 100);
});
console.log(`\n${passed} checks passed`);
