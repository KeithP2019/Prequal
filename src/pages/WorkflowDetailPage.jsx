import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CircleDashed,
  Clock,
  Mail,
  Phone,
  User,
} from 'lucide-react';
import {
  getWorkflow,
  listAuditLogs,
  listSubcontractors,
  updateWorkflowStep,
} from '../api';
import { useAuth } from '../context/AuthContext';
import StatusPill from '../components/ui/StatusPill';
import { showToast } from '../components/ui/ToastHost';
import { actorFromUser, STEP_STATUS } from '../utils/workflowEngine';

function formatWhen(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function StepIcon({ status }) {
  if (status === STEP_STATUS.COMPLETE) {
    return <CheckCircle2 className="text-green-600 shrink-0" size={20} />;
  }
  if (status === STEP_STATUS.PENDING_OWNER_ACTION) {
    return <Clock className="text-blue-600 shrink-0" size={20} />;
  }
  return <CircleDashed className="text-slate-400 shrink-0" size={20} />;
}

function OwnerCard({ owner }) {
  if (!owner) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Owner</p>
      <p className="font-medium text-slate-800 flex items-center gap-1.5">
        <User size={14} className="text-slate-400" />
        {owner.name || '—'}
        {owner.companyName && owner.companyName !== owner.name && (
          <span className="text-slate-500 font-normal">({owner.companyName})</span>
        )}
      </p>
      <div className="mt-1 space-y-0.5 text-xs text-slate-600">
        {owner.email && (
          <p className="flex items-center gap-1.5">
            <Mail size={12} /> {owner.email}
          </p>
        )}
        {owner.phone && (
          <p className="flex items-center gap-1.5">
            <Phone size={12} /> {owner.phone}
          </p>
        )}
      </div>
    </div>
  );
}

function DefineFunctionAction({ workflow, step, onComplete, saving }) {
  const [subs, setSubs] = useState([]);
  const [subId, setSubId] = useState(step.data?.subcontractorId || '');

  useEffect(() => {
    if (!workflow.projectId) return;
    listSubcontractors(workflow.projectId)
      .then(setSubs)
      .catch(() => setSubs([]));
  }, [workflow.projectId]);

  if (step.status === STEP_STATUS.COMPLETE) {
    return (
      <p className="text-sm text-slate-600">
        Referenced subcontractor:{' '}
        <span className="font-medium text-slate-800">
          {step.data?.subcontractorName || step.data?.subcontractorId}
        </span>
      </p>
    );
  }

  if (step.status !== STEP_STATUS.PENDING_OWNER_ACTION) {
    return <p className="text-sm text-slate-500">Waiting on prior steps.</p>;
  }

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Subcontractor</span>
        <select
          value={subId}
          onChange={(e) => setSubId(e.target.value)}
          className="mt-1 w-full max-w-md border border-slate-200 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">Select subcontractor…</option>
          {subs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={!subId || saving}
        onClick={() => onComplete({ subcontractorId: subId })}
        className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Save & continue'}
      </button>
    </div>
  );
}

function ProvideContentAction({ workflow, step, onComplete, saving }) {
  const [value, setValue] = useState(step.data?.value ?? '');

  useEffect(() => {
    setValue(step.data?.value ?? '');
  }, [step.data?.value]);

  if (step.status === STEP_STATUS.COMPLETE) {
    return (
      <p className="text-sm text-slate-600">
        Provided value for <span className="font-medium">{step.data?.fieldLabel || workflow.fieldLabel}</span>:{' '}
        <span className="font-medium text-slate-800">{step.data?.value}</span>
      </p>
    );
  }

  if (step.status !== STEP_STATUS.PENDING_OWNER_ACTION) {
    return <p className="text-sm text-slate-500">Waiting on prior steps.</p>;
  }

  const isNumeric = ['largestPriorProjectValue', 'glCoverage', 'autoCoverage'].includes(
    workflow.fieldKey
  );

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="text-sm font-medium text-slate-700">
          {step.data?.fieldLabel || workflow.fieldLabel || 'Value'}
        </span>
        {step.data?.prefilled && (
          <span className="ml-2 text-xs text-amber-700">Pre-filled from profile</span>
        )}
        <input
          type={isNumeric ? 'number' : 'text'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="mt-1 w-full max-w-md border border-slate-200 rounded-lg px-3 py-2 text-sm"
          placeholder="Enter value…"
        />
      </label>
      <button
        type="button"
        disabled={!String(value).trim() || saving}
        onClick={() => onComplete({ value })}
        className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Submit content'}
      </button>
    </div>
  );
}

function ApprovalAction({ step, onComplete, saving }) {
  const [checked, setChecked] = useState(false);

  if (step.status === STEP_STATUS.COMPLETE) {
    return (
      <div className="text-sm text-slate-600 space-y-1">
        <p>
          Approved by{' '}
          <span className="font-medium text-slate-800">
            {step.data?.approvedBy?.name || step.completedBy?.name || '—'}
          </span>
        </p>
        <p className="text-xs text-slate-500">
          {formatWhen(step.data?.approvedAt || step.completedAt)}
        </p>
      </div>
    );
  }

  if (step.status !== STEP_STATUS.PENDING_OWNER_ACTION) {
    return <p className="text-sm text-slate-500">Waiting on prior steps.</p>;
  }

  return (
    <div className="space-y-3">
      <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="mt-0.5 rounded border-slate-300"
        />
        <span>
          I approve this field content. Approval records my user identity and timestamp in the
          audit log.
        </span>
      </label>
      <button
        type="button"
        disabled={!checked || saving}
        onClick={() => onComplete({ approved: true })}
        className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? 'Recording…' : 'Record approval'}
      </button>
    </div>
  );
}

export default function WorkflowDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const [workflow, setWorkflow] = useState(null);
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingStep, setSavingStep] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [wf, logs] = await Promise.all([getWorkflow(id), listAuditLogs({ workflowId: id })]);
      setWorkflow(wf);
      setAudit(logs);
    } catch (err) {
      showToast(err.message || 'Failed to load workflow', 'error');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const completeStep = async (stepKey, payload) => {
    setSavingStep(stepKey);
    try {
      const updated = await updateWorkflowStep(id, stepKey, {
        ...payload,
        actor: actorFromUser(user),
      });
      setWorkflow(updated);
      const logs = await listAuditLogs({ workflowId: id });
      setAudit(logs);
      showToast('Step updated — logged to audit history', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update step', 'error');
    } finally {
      setSavingStep(null);
    }
  };

  if (loading) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 text-center text-slate-500 text-sm">
        Loading workflow…
      </main>
    );
  }

  if (!workflow) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 text-center text-slate-500 text-sm">
        Workflow not found.{' '}
        <Link to="/workflows" className="text-blue-600 hover:underline">
          Back to list
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6">
      <Link
        to={typeof location.state?.returnTo === 'string' ? location.state.returnTo : '/workflows'}
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 mb-4"
      >
        <ArrowLeft size={16} />
        Back
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">{workflow.templateName}</h2>
          <p className="text-sm text-slate-500 mt-1">
            {workflow.project?.name || 'No project'}
            {workflow.fieldLabel ? ` · ${workflow.fieldLabel}` : ''}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Created by {workflow.createdBy?.name} · {formatWhen(workflow.createdAt)}
          </p>
        </div>
        <StatusPill status={workflow.status} />
      </div>

      <ol className="space-y-4 mb-8">
        {workflow.steps.map((step, index) => (
          <li
            key={step.key}
            className={`bg-white border rounded-lg p-4 ${
              step.status === STEP_STATUS.PENDING_OWNER_ACTION
                ? 'border-blue-300 ring-1 ring-blue-100'
                : 'border-slate-200'
            }`}
          >
            <div className="flex items-start gap-3 mb-3">
              <StepIcon status={step.status} />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-800">
                    {index + 1}. {step.label}
                  </h3>
                  <StatusPill status={step.status} />
                </div>
                {step.description && (
                  <p className="text-sm text-slate-500 mt-0.5">{step.description}</p>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-[200px_1fr] gap-4">
              <OwnerCard owner={step.owner} />
              <div>
                {step.actionType === 'select_subcontractor' && (
                  <DefineFunctionAction
                    workflow={workflow}
                    step={step}
                    saving={savingStep === step.key}
                    onComplete={(payload) => completeStep(step.key, payload)}
                  />
                )}
                {step.actionType === 'fill_field' && (
                  <ProvideContentAction
                    workflow={workflow}
                    step={step}
                    saving={savingStep === step.key}
                    onComplete={(payload) => completeStep(step.key, payload)}
                  />
                )}
                {step.actionType === 'approve' && (
                  <ApprovalAction
                    step={step}
                    saving={savingStep === step.key}
                    onComplete={(payload) => completeStep(step.key, payload)}
                  />
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800 text-sm">Audit history</h3>
          <p className="text-xs text-slate-500">All updates via the logging API</p>
        </div>
        {audit.length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-500">No audit entries yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {audit.map((entry) => (
              <li key={entry.id} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium text-slate-800">{entry.action}</p>
                  <time className="text-xs text-slate-400">{formatWhen(entry.timestamp)}</time>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {entry.actor?.name || 'System'}
                  {entry.stepKey ? ` · step ${entry.stepKey}` : ''}
                </p>
                {entry.details && Object.keys(entry.details).length > 0 && (
                  <pre className="mt-2 text-xs text-slate-600 bg-slate-50 rounded p-2 overflow-x-auto">
                    {JSON.stringify(entry.details, null, 2)}
                  </pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
