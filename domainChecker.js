import { TRUSTED_COMPANIES, FREE_EMAIL_PROVIDERS, SUSPICIOUS_TLDS } from '../data/trustedDomains.js';

/**
 * Calculates Levenshtein edit distance between two strings
 */
function levenshteinDistance(a, b) {
  const matrix = [];
  const n = a.length;
  const m = b.length;

  if (n === 0) return m;
  if (m === 0) return n;

  for (let i = 0; i <= n; i++) matrix[i] = [i];
  for (let j = 0; j <= m; j++) matrix[0][j] = j;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // deletion
        matrix[i][j - 1] + 1,      // insertion
        matrix[i - 1][j - 1] + cost // substitution
      );
    }
  }
  return matrix[n][m];
}

/**
 * Normalizes lookalike characters commonly used in typo-squatting
 * e.g., '0' -> 'o', '1' -> 'l', '5' -> 's', 'vv' -> 'w'
 */
function normalizeLookalikes(str) {
  return str
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/5/g, 's')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/8/g, 'b')
    .replace(/vv/g, 'w');
}

/**
 * Parses email address into local-part and domain
 */
export function parseEmail(emailString) {
  if (!emailString || typeof emailString !== 'string') return null;
  const cleaned = emailString.trim().toLowerCase();
  
  // Extract address if formatted as "Name <email@domain.com>"
  const match = cleaned.match(/<([^>]+)>/) || [null, cleaned];
  const target = match[1] || cleaned;

  const parts = target.split('@');
  if (parts.length !== 2) return null;

  return {
    raw: emailString.trim(),
    localPart: parts[0],
    domain: parts[1].toLowerCase().trim()
  };
}

/**
 * Comprehensive Sender-Domain Verification Engine
 * Implements Blueprint Section 5:
 * - Exact match to trusted official domain
 * - Edit distance to official domain (typo-squatting / homoglyphs)
 * - Brand name in different domain/TLD
 * - Brand used as a subdomain
 * - Brand name in local part with free mail provider
 * - Unusual / suspicious TLD
 * - Unknown domain fallback (never assumed genuine)
 */
export function verifySenderDomain(emailInput) {
  if (!emailInput || !emailInput.trim()) {
    return {
      status: 'NOT_PROVIDED',
      badge: 'No Sender',
      badgeClass: 'badge-muted',
      domain: '',
      company: null,
      verdict: 'No sender email address provided for domain authentication.',
      riskImpact: 0,
      evidence: 'Domain analysis was skipped because no sender address was provided.',
      details: []
    };
  }

  const parsed = parseEmail(emailInput);
  if (!parsed) {
    return {
      status: 'INVALID_FORMAT',
      badge: 'Malformed Email',
      badgeClass: 'badge-danger',
      domain: emailInput,
      company: null,
      verdict: 'Sender address is malformed or invalid.',
      riskImpact: 40,
      evidence: `Could not parse valid domain from "${emailInput}". Scam emails often use obfuscated headers.`,
      details: ['Malformed RFC 5322 email string.']
    };
  }

  const domain = parsed.domain;
  const localPart = parsed.localPart;
  const details = [];
  let riskImpact = 0;

  // 1. Check if domain is an exact match for any trusted company
  for (const company of TRUSTED_COMPANIES) {
    if (company.officialDomains.includes(domain)) {
      return {
        status: 'TRUSTED_MATCH',
        badge: 'Verified Official Domain',
        badgeClass: 'badge-success',
        domain,
        company: company.name,
        officialDomain: company.officialDomains[0],
        verdict: `Sender matches official verified domain for ${company.name} (${domain}).`,
        riskImpact: 0,
        evidence: `Exact match: "${domain}" is registered on ${company.name}'s official corporate careers whitelist.`,
        careersUrl: company.careersUrl,
        details: [`Domain is registered to ${company.name}.`, `Official portal: ${company.verifiedPortal}`]
      };
    }
  }

  // 1b. A subdomain that really belongs to an official domain (careers.tcs.com) is also trusted.
  //     "tcs.com.hiring-portal.xyz" does NOT end with ".tcs.com", so it still falls through to the spoof check.
  for (const company of TRUSTED_COMPANIES) {
    for (const official of company.officialDomains) {
      if (domain.endsWith('.' + official)) {
        return {
          status: 'TRUSTED_MATCH',
          badge: 'Verified Official Domain',
          badgeClass: 'badge-success',
          domain,
          company: company.name,
          officialDomain: company.officialDomains[0],
          verdict: `Sender is on a subdomain of the official ${company.name} domain (${official}).`,
          riskImpact: 0,
          evidence: `Subdomain match: "${domain}" sits under ${company.name}'s official domain "${official}".`,
          careersUrl: company.careersUrl,
          details: [`Domain belongs to ${company.name}.`, `Official portal: ${company.verifiedPortal}`]
        };
      }
    }
  }

  // 2. Check if sent from a free email provider while impersonating a corporate brand
  const isFreeProvider = FREE_EMAIL_PROVIDERS.includes(domain);
  if (isFreeProvider) {
    for (const company of TRUSTED_COMPANIES) {
      const brand = company.brand.toLowerCase();
      // Check if brand appears in local part (e.g. hr.tcs.careers@gmail.com or wipro_recruitment@yahoo.com)
      const brandInLocal = new RegExp(`(^|[^a-z])${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');
      if (brandInLocal.test(localPart)) {
        riskImpact = 85;
        details.push(`Brand "${company.name}" used in username on public webmail provider (${domain}).`);
        details.push(`Official recruitment for ${company.name} is conducted from @${company.officialDomains[0]}, never from free email accounts.`);
        return {
          status: 'SPOOFED_FREE_MAIL',
          badge: 'Brand on Free Mail',
          badgeClass: 'badge-danger',
          domain,
          company: company.name,
          officialDomain: company.officialDomains[0],
          verdict: `Sender impersonates ${company.name} from a free webmail service (${domain}).`,
          riskImpact,
          evidence: `Free provider exploit: Uses "${company.brand}" in local address (${localPart}) via public ${domain}. Official recruiters never hire via Gmail/Yahoo.`,
          details
        };
      }
    }
  }

  // 3. Check for Subdomain Impersonation (e.g. hr@tcs.com.hiring-portal.xyz)
  for (const company of TRUSTED_COMPANIES) {
    for (const official of company.officialDomains) {
      if (domain.includes(official) && !domain.endsWith('@' + official) && domain !== official) {
        // e.g. tcs.com.hiring-portal.xyz -> domain contains tcs.com as subdomain
        riskImpact = 90;
        details.push(`Brand official domain "${official}" used as a deceptive subdomain prefix.`);
        details.push(`Actual root domain destination is "${domain.split('.').slice(-2).join('.')}".`);
        return {
          status: 'SUBDOMAIN_SPOOF',
          badge: 'Subdomain Deception',
          badgeClass: 'badge-danger',
          domain,
          company: company.name,
          officialDomain: official,
          verdict: `Sender utilizes ${company.name}'s domain as a fraudulent subdomain prefix.`,
          riskImpact,
          evidence: `Subdomain spoof: "${domain}" crafts an illusion of ${official} but routes to an external host.`,
          details
        };
      }
    }
  }

  // 4. Check for Brand in non-official domain / look-alike TLD (e.g. tcs-careers.in, tcs.careers)
  for (const company of TRUSTED_COMPANIES) {
    const brand = company.brand.toLowerCase();
    // Match word boundary or hyphenated brand in domain e.g. tcs-careers.in, tcs-jobs.com
    const brandPattern = new RegExp(`(^|[-._])${brand}([-._]|$)`, 'i');
    if (brandPattern.test(domain) && !company.officialDomains.includes(domain)) {
      riskImpact = 85;
      details.push(`Domain contains corporate brand name "${company.brand}" but is not listed in official registries.`);
      details.push(`Official recruitment occurs exclusively on ${company.officialDomains.join(' or ')}.`);
      return {
        status: 'BRAND_IN_LOOKALIKE_DOMAIN',
        badge: 'Impersonation Domain',
        badgeClass: 'badge-danger',
        domain,
        company: company.name,
        officialDomain: company.officialDomains[0],
        verdict: `Domain contains brand name "${company.name}" but is an unauthorized third-party host.`,
        riskImpact,
        evidence: `Domain "${domain}" mimics ${company.name}. Legitimate corporate careers are on "${company.officialDomains[0]}".`,
        details
      };
    }
  }

  // 5. Check for Typo-squatting / Homoglyph look-alikes (e.g. tc5.com, wipr0.com, inf0sys.com)
  const domainParts = domain.split('.');
  const sld = domainParts[0]; // Second-level domain or base name
  for (const company of TRUSTED_COMPANIES) {
    for (const official of company.officialDomains) {
      const officialBase = official.split('.')[0];
      const dist = levenshteinDistance(sld, officialBase);
      const normalizedSld = normalizeLookalikes(sld);
      const normalizedDist = levenshteinDistance(normalizedSld, officialBase);

      if (officialBase.length >= 3 && (dist === 1 || normalizedDist === 0) && sld !== officialBase) {
        riskImpact = 92;
        details.push(`Typo-squatting detected: "${sld}" is a homoglyph or 1-character variation of "${officialBase}".`);
        details.push(`Target impersonation: ${company.name} (Official: ${official}).`);
        return {
          status: 'TYPOSQUATTING_HOMOGLYPH',
          badge: 'Typo-squatting Alert',
          badgeClass: 'badge-danger',
          domain,
          company: company.name,
          officialDomain: official,
          verdict: `High-risk look-alike domain targeting ${company.name} (Levenshtein distance = ${dist}).`,
          riskImpact,
          evidence: `Typo-squatting detected: "${domain}" uses visual homoglyphs to impersonate "${official}".`,
          details
        };
      }
    }
  }

  // 6. Check for Suspicious / Disposable / High-Abuse TLDs
  const hasSuspiciousTld = SUSPICIOUS_TLDS.some(tld => domain.endsWith(tld));
  if (hasSuspiciousTld) {
    riskImpact = 55;
    details.push(`Domain uses a high-abuse top-level domain (${domain.slice(domain.lastIndexOf('.'))}).`);
    details.push('Free or cheap TLDs are heavily favored in disposable recruitment scam campaigns.');
  }

  // 7. Generic Free Mail without explicit brand impersonation (e.g. hr_recruiter992@gmail.com)
  if (isFreeProvider) {
    riskImpact = Math.max(riskImpact, 45);
    details.push(`Sent from a consumer webmail provider (${domain}).`);
    details.push('Legitimate corporate employment offers are rarely dispatched from free personal mailboxes.');
    return {
      status: 'GENERIC_FREE_MAIL',
      badge: 'Generic Webmail',
      badgeClass: 'badge-warning',
      domain,
      company: null,
      verdict: `Offer sent from public webmail service (${domain}). Proceed with elevated caution.`,
      riskImpact,
      evidence: `Consumer mailbox: "${domain}" offers zero enterprise domain authentication.`,
      details
    };
  }

  // 8. Unknown / Unregistered Company Domain (Rule: Never say genuine, report unknown!)
  return {
    status: 'UNKNOWN_DOMAIN',
    badge: 'Unlisted Domain',
    badgeClass: 'badge-muted',
    domain,
    company: null,
    verdict: `Domain "${domain}" is not in the curated trusted database.`,
    riskImpact: riskImpact > 0 ? riskImpact : 15,
    evidence: `Unverified domain: "${domain}" could belong to a legitimate startup, educational institution, or private domain, but is not verified in the trusted enterprise list.`,
    details: details.length > 0 ? details : ['Domain not present in top 100 enterprise database.', 'Verify corporate identity via MCA/CIN or official directory.']
  };
}

