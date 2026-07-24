import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GitBranch, Plus, RefreshCw } from 'lucide-react';
import { listWorkflows } from '../api';
import StatusPill from '../components/ui/StatusPill';
import { fieldLabel } from '../utils/workflowEngine';
import { showToast } from '../components/ui/ToastHost';

function formatWhen(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function WorkflowsPage() {
  const navigate = useNavigate();
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const data = await listWorkflows(
        filter === 'all' ? {} : { status: filter === 'open' ? 'in_progress' : filter }
      );
      setWorkflows(data);
    } catch (err) {
      showToast(err.message || 'Failed to load workflows', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filter]);

  const startBlank = () => {
    navigate('/workflows/new');
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <GitBranch className="text-blue-600" size={26} />
            Workflows
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Configurable multi-step remediation with owners, statuses, and audit history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
          <button
            type="button"
            onClick={startBlank}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
          >
            <Plus size={14} />
            New workflow
          </button>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        {[
          { id: 'all', label: 'All' },
          { id: 'open', label: 'In progress' },
          { id: 'complete', label: 'Complete' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 text-sm rounded-lg border ${
              filter === f.id
                ? 'bg-blue-50 border-blue-200 text-blue-800 font-medium'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500 text-sm">
          Loading workflows…
        </div>
      )}

      {!loading && workflows.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500 text-sm">
          No workflows yet. Click a missing field on Projects, or start a new workflow.
        </div>
      )}

      {!loading && workflows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-2">Workflow</th>
                <th className="px-4 py-2">Project</th>
                <th className="px-4 py-2">Subcontractor</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Updated</th>
              </tr>
            </thead>
            <tbody>
              {workflows.map((wf) => {
                const active = wf.steps?.find((s) => s.status === 'pending_owner_action');
                return (
                  <tr key={wf.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Link
                        to={`/workflows/${wf.id}`}
                        className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        {wf.templateName || 'Workflow'}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {fieldLabel(wf.fieldKey)}
                        {active ? ` · ${active.label}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {wf.project?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700">
                      {wf.subcontractor?.name || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={wf.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500 whitespace-nowrap">
                      {formatWhen(wf.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
