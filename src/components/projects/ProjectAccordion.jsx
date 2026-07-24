import React from 'react';
import { ChevronDown, ChevronRight, MapPin } from 'lucide-react';
import MissingFieldBadge from './MissingFieldBadge';
import SubcontractorRow, { FIELD_LABELS } from './SubcontractorRow';
import StatusPill from '../ui/StatusPill';
import { COLUMN_DEFINITIONS } from '../../mocks/data';

export default function ProjectAccordion({ project, expanded, onToggle, visibleKeys }) {
  const labelFor = (key) =>
    COLUMN_DEFINITIONS.find((c) => c.key === key)?.label || FIELD_LABELS[key] || key;

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
        aria-expanded={expanded}
      >
        <span className="text-slate-400 shrink-0">
          {expanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-slate-800 truncate">{project.name}</h3>
            <StatusPill status={project.status} />
            <MissingFieldBadge count={project.issueCount} />
          </div>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
            <MapPin size={12} />
            {project.location}
            <span className="text-slate-300 mx-1">·</span>
            {project.subCount} subcontractor{project.subCount === 1 ? '' : 's'}
            {project.subsWithIssues > 0 && (
              <>
                <span className="text-slate-300 mx-1">·</span>
                <span className="text-amber-700">{project.subsWithIssues} with gaps</span>
              </>
            )}
          </p>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {visibleKeys.map((key) => (
                  <th key={key} className="px-3 py-2 whitespace-nowrap">
                    {labelFor(key)}
                  </th>
                ))}
                <th className="px-3 py-2 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(project.assignments || []).map((assignment) => (
                <SubcontractorRow
                  key={assignment.id}
                  assignment={assignment}
                  project={project}
                  visibleKeys={visibleKeys}
                />
              ))}
              {(!project.assignments || project.assignments.length === 0) && (
                <tr>
                  <td
                    colSpan={visibleKeys.length + 1}
                    className="px-3 py-6 text-sm text-slate-500 text-center"
                  >
                    No subcontractors assigned yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
