import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import StatusPill from '../ui/StatusPill';
import { formatCoverage, formatCurrency } from '../../utils/format';
import { showToast } from '../ui/ToastHost';
import { createWorkflow } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { actorFromUser } from '../../utils/workflowEngine';

const FIELD_LABELS = {
  name: 'Contractor name',
  largestPriorProjectValue: 'Largest prior project',
  insuranceStatus: 'Insurance status',
  glCoverage: 'GL coverage',
  autoCoverage: 'Auto coverage',
  contactName: 'Contact name',
  contactEmail: 'Contact email',
  contactPhone: 'Contact phone',
  trade: 'Trade',
  assignmentStatus: 'Assignment status',
};

function cellClass(isMissing) {
  return isMissing
    ? 'bg-amber-50/80 text-amber-950 cursor-pointer hover:bg-amber-100 outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
    : '';
}

/** Prefer a project deep-link so the accordion re-expands after returning from edit. */
function buildReturnTo(location, projectId) {
  const search = location.search || '';
  if (location.pathname.startsWith('/projects')) {
    return `/projects/${projectId}${search}`;
  }
  return `${location.pathname}${search}` || `/projects/${projectId}`;
}

export default function SubcontractorRow({ assignment, project, visibleKeys, onIssueTriggered }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const sub = assignment.subcontractor;
  const missing = new Set(sub.missingFields || []);
  const editPath = `/projects/${project.id}/subcontractors/${sub.id}/edit`;
  const returnTo = buildReturnTo(location, project.id);
  const editState = { returnTo };

  const handleMissingClick = async (fieldKey) => {
    if (!missing.has(fieldKey)) return;
    try {
      const result = await createWorkflow({
        type: 'missing_data',
        projectId: project.id,
        subcontractorId: sub.id,
        assignmentId: assignment.id,
        fieldKey,
        message: `${FIELD_LABELS[fieldKey] || fieldKey} missing or invalid for ${sub.name} on ${project.name}`,
        actor: actorFromUser(user),
      });
      showToast(`Workflow started — ${FIELD_LABELS[fieldKey] || fieldKey}`, 'success');
      onIssueTriggered?.(result);
      navigate(`/workflows/${result.workflowId}`, { state: { returnTo } });
    } catch (err) {
      showToast(err.message || 'Failed to start workflow', 'error');
    }
  };

  const renderCell = (key) => {
    const isMissing = missing.has(key);
    const props = isMissing
      ? {
          role: 'button',
          tabIndex: 0,
          onClick: () => handleMissingClick(key),
          onKeyDown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleMissingClick(key);
            }
          },
          title: 'Click to start remediation workflow',
        }
      : {};

    switch (key) {
      case 'name':
        return (
          <td
            key={key}
            className={`px-3 py-2 text-sm font-medium ${isMissing ? 'bg-amber-50/80' : ''}`}
          >
            <Link
              to={editPath}
              state={editState}
              className="text-blue-600 hover:text-blue-800 hover:underline"
              title={`Update ${sub.name || 'subcontractor'} (same workflow as subcontractor login)`}
            >
              {sub.name || '—'}
            </Link>
            {isMissing && <span className="sr-only"> (missing)</span>}
          </td>
        );
      case 'largestPriorProjectValue':
        return (
          <td key={key} className={`px-3 py-2 text-sm tabular-nums ${cellClass(isMissing)}`} {...props}>
            {isMissing ? (
              <span className="font-medium text-amber-800">Missing</span>
            ) : (
              formatCurrency(sub.largestPriorProjectValue)
            )}
          </td>
        );
      case 'insuranceStatus':
        return (
          <td key={key} className={`px-3 py-2 ${cellClass(isMissing)}`} {...props}>
            <StatusPill status={sub.insuranceRollup} />
          </td>
        );
      case 'glCoverage':
        return (
          <td key={key} className={`px-3 py-2 text-sm tabular-nums ${cellClass(isMissing)}`} {...props}>
            {isMissing ? (
              <span className="font-medium text-amber-800">Issue</span>
            ) : (
              formatCoverage(sub.insurance?.gl)
            )}
          </td>
        );
      case 'autoCoverage':
        return (
          <td key={key} className={`px-3 py-2 text-sm tabular-nums ${cellClass(isMissing)}`} {...props}>
            {isMissing ? (
              <span className="font-medium text-amber-800">Issue</span>
            ) : (
              formatCoverage(sub.insurance?.auto)
            )}
          </td>
        );
      case 'contactName':
        return (
          <td key={key} className={`px-3 py-2 text-sm ${cellClass(isMissing)}`} {...props}>
            {isMissing ? <span className="font-medium text-amber-800">Missing</span> : sub.contact?.name || '—'}
          </td>
        );
      case 'contactEmail':
        return (
          <td key={key} className={`px-3 py-2 text-sm ${cellClass(isMissing)}`} {...props}>
            {isMissing ? <span className="font-medium text-amber-800">Missing</span> : sub.contact?.email || '—'}
          </td>
        );
      case 'contactPhone':
        return (
          <td key={key} className={`px-3 py-2 text-sm ${cellClass(isMissing)}`} {...props}>
            {isMissing ? <span className="font-medium text-amber-800">Missing</span> : sub.contact?.phone || '—'}
          </td>
        );
      case 'trade':
        return (
          <td key={key} className="px-3 py-2 text-sm text-slate-600">
            {assignment.trade}
          </td>
        );
      case 'assignmentStatus':
        return (
          <td key={key} className="px-3 py-2">
            <StatusPill status={assignment.status} />
          </td>
        );
      default:
        return (
          <td key={key} className="px-3 py-2 text-sm">
            —
          </td>
        );
    }
  };

  return (
    <tr className="border-t border-slate-100 hover:bg-slate-50/60">
      {visibleKeys.map(renderCell)}
      <td className="px-3 py-2 text-right whitespace-nowrap">
        <Link
          to={editPath}
          state={editState}
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800"
          title={`Update ${sub.name} on their behalf`}
        >
          <Pencil size={14} />
          Edit
        </Link>
      </td>
    </tr>
  );
}

export { FIELD_LABELS };
