/**
 * Derive missing/invalid field keys for a subcontractor relative to project requirements.
 */
export function deriveMissingFields(sub, requirements = {}) {
  const missing = [];

  if (!sub?.name) missing.push('name');
  if (sub?.largestPriorProjectValue == null) missing.push('largestPriorProjectValue');

  const contact = sub?.contact || {};
  if (!contact.name) missing.push('contactName');
  if (!contact.email) missing.push('contactEmail');
  if (!contact.phone) missing.push('contactPhone');

  const gl = sub?.insurance?.gl;
  const auto = sub?.insurance?.auto;
  const umbrella = sub?.insurance?.umbrella;
  const wc = sub?.insurance?.workersComp;

  if (!gl?.policyNumber || gl.occurrence == null) {
    missing.push('glCoverage');
  } else if (requirements.glOccurrence != null && gl.occurrence < requirements.glOccurrence) {
    missing.push('glCoverage');
  } else if (gl.status === 'expired' || gl.status === 'missing') {
    missing.push('glCoverage');
  }

  if (!auto?.policyNumber || auto.limit == null) {
    missing.push('autoCoverage');
  } else if (requirements.autoLimit != null && auto.limit < requirements.autoLimit) {
    missing.push('autoCoverage');
  } else if (auto.status === 'expired' || auto.status === 'missing') {
    missing.push('autoCoverage');
  }

  if (!umbrella || umbrella.status === 'missing' || umbrella.status === 'warning') {
    // umbrella warning counts toward insuranceStatus rollup but not always a hard missing field
  }

  if (!wc || wc.status === 'missing') {
    // optional for display rollup
  }

  const statuses = [gl?.status, auto?.status, umbrella?.status, wc?.status].filter(Boolean);
  if (
    statuses.includes('missing') ||
    statuses.includes('expired') ||
    missing.includes('glCoverage') ||
    missing.includes('autoCoverage')
  ) {
    missing.push('insuranceStatus');
  }

  return [...new Set(missing)];
}

export function insuranceRollupStatus(sub, missingFields = []) {
  if (missingFields.includes('insuranceStatus') || missingFields.includes('glCoverage') || missingFields.includes('autoCoverage')) {
    const hasExpired = ['gl', 'auto', 'umbrella', 'workersComp'].some(
      (k) => sub?.insurance?.[k]?.status === 'expired'
    );
    return hasExpired ? 'expired' : 'missing';
  }
  const hasWarning = ['gl', 'auto', 'umbrella', 'workersComp'].some(
    (k) => sub?.insurance?.[k]?.status === 'warning'
  );
  return hasWarning ? 'warning' : 'ok';
}
