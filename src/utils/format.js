export function formatCurrency(value) {
  if (value == null || value === '') return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCoverage(policy) {
  if (!policy) return '—';
  const limit = policy.occurrence ?? policy.limit;
  if (limit == null) return policy.policyNumber || '—';
  return formatCurrency(limit);
}
