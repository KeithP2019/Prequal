import React from 'react';

const styles = {
  ok: 'bg-green-50 text-green-700 border-green-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  missing: 'bg-red-50 text-red-700 border-red-200',
  expired: 'bg-red-50 text-red-700 border-red-200',
  invited: 'bg-slate-50 text-slate-600 border-slate-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  complete: 'bg-green-50 text-green-700 border-green-200',
  blocked: 'bg-red-50 text-red-700 border-red-200',
  active: 'bg-blue-50 text-blue-700 border-blue-200',
  bidding: 'bg-amber-50 text-amber-800 border-amber-200',
  pending_owner_action: 'bg-blue-50 text-blue-800 border-blue-200',
  pending_prerequisites: 'bg-slate-50 text-slate-600 border-slate-200',
};

const labels = {
  ok: 'OK',
  warning: 'Warning',
  missing: 'Missing',
  expired: 'Expired',
  invited: 'Invited',
  in_progress: 'In progress',
  complete: 'Complete',
  blocked: 'Blocked',
  active: 'Active',
  bidding: 'Bidding',
  pending_owner_action: 'Pending owner action',
  pending_prerequisites: 'Pending prerequisites',
};

export default function StatusPill({ status, label }) {
  const key = status || 'missing';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium whitespace-nowrap ${
        styles[key] || styles.missing
      }`}
    >
      {label || labels[key] || key}
    </span>
  );
}
