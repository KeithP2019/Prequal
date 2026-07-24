import React from 'react';
import { AlertCircle } from 'lucide-react';

export default function MissingFieldBadge({ count }) {
  if (!count) return null;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
      <AlertCircle size={12} />
      {count} issue{count === 1 ? '' : 's'}
    </span>
  );
}
