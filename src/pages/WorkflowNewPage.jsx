import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { createWorkflow, listProjects, listSubcontractors } from '../api';
import { useAuth } from '../context/AuthContext';
import { actorFromUser, FIELD_LABELS } from '../utils/workflowEngine';
import { showToast } from '../components/ui/ToastHost';

const FIELD_OPTIONS = Object.entries(FIELD_LABELS).map(([key, label]) => ({ key, label }));

export default function WorkflowNewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [subs, setSubs] = useState([]);
  const [projectId, setProjectId] = useState(searchParams.get('projectId') || '');
  const [subcontractorId, setSubcontractorId] = useState(searchParams.get('subcontractorId') || '');
  const [fieldKey, setFieldKey] = useState(searchParams.get('fieldKey') || 'largestPriorProjectValue');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listProjects()
      .then(setProjects)
      .catch((err) => showToast(err.message || 'Failed to load projects', 'error'));
  }, []);

  useEffect(() => {
    if (!projectId) {
      setSubs([]);
      return;
    }
    listSubcontractors(projectId)
      .then(setSubs)
      .catch((err) => showToast(err.message || 'Failed to load subcontractors', 'error'));
  }, [projectId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!projectId) {
      showToast('Select a project', 'error');
      return;
    }
    setSaving(true);
    try {
      const result = await createWorkflow({
        type: 'missing_data',
        projectId,
        subcontractorId: subcontractorId || undefined,
        fieldKey,
        message: `${FIELD_LABELS[fieldKey] || fieldKey} remediation`,
        actor: actorFromUser(user),
      });
      showToast('Workflow created', 'success');
      navigate(`/workflows/${result.workflowId}`, { replace: true });
    } catch (err) {
      showToast(err.message || 'Failed to create workflow', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="max-w-xl mx-auto px-4 sm:px-6 py-6">
      <Link
        to="/workflows"
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 mb-4"
      >
        <ArrowLeft size={16} />
        Back to workflows
      </Link>
      <h2 className="text-2xl font-bold text-slate-800 mb-1">New workflow</h2>
      <p className="text-sm text-slate-500 mb-6">
        Starts the default remediation template. Known fields are pre-filled.
      </p>

      <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Project</span>
          <select
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value);
              setSubcontractorId('');
            }}
            className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
            required
          >
            <option value="">Select project…</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700">Subcontractor (optional)</span>
          <select
            value={subcontractorId}
            onChange={(e) => setSubcontractorId(e.target.value)}
            className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
            disabled={!projectId}
          >
            <option value="">Select in step 1…</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700">Field to remediate</span>
          <select
            value={fieldKey}
            onChange={(e) => setFieldKey(e.target.value)}
            className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
          >
            {FIELD_OPTIONS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? 'Creating…' : 'Create workflow'}
        </button>
      </form>
    </main>
  );
}
