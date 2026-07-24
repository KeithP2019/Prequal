import React, { useEffect, useRef, useState } from 'react';
import { Columns3 } from 'lucide-react';

export default function ColumnPicker({ definitions, visibleKeys, onToggle }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-700"
      >
        <Columns3 size={16} />
        Columns
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-lg shadow-lg z-30 p-3">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Visible fields
          </p>
          <ul className="space-y-1.5 max-h-72 overflow-auto">
            {definitions.map((col) => {
              const checked = visibleKeys.includes(col.key);
              const locked = col.key === 'name' || col.required;
              return (
                <li key={col.key}>
                  <label
                    className={`flex items-center gap-2 text-sm px-2 py-1.5 rounded hover:bg-slate-50 ${
                      locked ? 'opacity-70' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={() => onToggle(col.key)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-slate-700">{col.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
