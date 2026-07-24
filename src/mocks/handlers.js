import { createStore, DEFAULT_VISIBLE_COLUMNS } from './data';
import { deriveMissingFields, insuranceRollupStatus } from '../utils/missingFields';
import {
  DEFAULT_WORKFLOW_TEMPLATE,
  STEP_STATUS,
  WORKFLOW_STATUS,
  contactFromSub,
  fieldLabel,
  patchFromFieldValue,
  readFieldValue,
  recomputeStepStatuses,
  workflowOverallStatus,
} from '../utils/workflowEngine';

const store = createStore();
const MOCK_DELAY_MS = 280;

function delay(ms = MOCK_DELAY_MS) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function json(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    data,
  };
}

function getSub(id) {
  return store.subcontractors.find((s) => s.id === id);
}

function getProject(id) {
  return store.projects.find((p) => p.id === id);
}

function enrichAssignment(assignment, requirements) {
  const sub = getSub(assignment.subcontractorId);
  if (!sub) return null;
  const missingFields = deriveMissingFields(sub, requirements);
  return {
    ...assignment,
    subcontractor: {
      ...sub,
      missingFields,
      insuranceRollup: insuranceRollupStatus(sub, missingFields),
    },
  };
}

function projectSummary(project) {
  const projectAssignments = store.assignments.filter((a) => a.projectId === project.id);
  const enriched = projectAssignments
    .map((a) => enrichAssignment(a, project.requirements))
    .filter(Boolean);
  const issueCount = enriched.reduce((n, a) => n + (a.subcontractor.missingFields?.length || 0), 0);
  const subsWithIssues = enriched.filter((a) => a.subcontractor.missingFields?.length > 0).length;
  const openWorkflows = store.workflows.filter(
    (w) => w.projectId === project.id && w.status !== WORKFLOW_STATUS.COMPLETE
  ).length;
  return {
    ...project,
    subCount: enriched.length,
    issueCount,
    subsWithIssues,
    openWorkflows,
    assignments: enriched,
  };
}

function resolveActor(body, headers) {
  if (body?.actor?.id) return body.actor;
  const auth = headers?.Authorization || '';
  if (auth.includes('mock-gc-token')) {
    return { id: 'gc-01', name: 'Sarah Jenkins', email: 'sarah@gc.example', role: 'gc' };
  }
  const subMatch = auth.match(/mock-sub-token-(.+)/);
  if (subMatch) {
    const sub = getSub(subMatch[1]);
    return contactFromSub(sub) || { id: subMatch[1], name: 'Subcontractor', role: 'sub' };
  }
  return { id: 'unknown', name: 'Unknown', role: 'unknown' };
}

function appendAudit({ workflowId, stepKey, action, actor, details }) {
  store.auditSeq += 1;
  const entry = {
    id: `audit-${store.auditSeq}`,
    workflowId: workflowId || null,
    stepKey: stepKey || null,
    action,
    actor: actor || null,
    details: details || {},
    timestamp: new Date().toISOString(),
  };
  store.auditLogs.push(entry);
  return entry;
}

function resolveStepOwner(def, createdBy, referencedSub) {
  if (def.ownerRole === 'referenced_sub') {
    return referencedSub
      ? contactFromSub(referencedSub)
      : { id: null, name: 'TBD (select subcontractor)', email: '', role: 'sub' };
  }
  return {
    id: createdBy.id,
    name: createdBy.name,
    email: createdBy.email || '',
    phone: createdBy.phone || '',
    role: createdBy.role || 'gc',
  };
}

function buildStepsFromTemplate(template, { createdBy, subcontractorId, fieldKey }) {
  const referencedSub = subcontractorId ? getSub(subcontractorId) : null;
  const now = new Date().toISOString();
  const steps = template.steps.map((def) => ({
    key: def.key,
    label: def.label,
    description: def.description,
    actionType: def.actionType,
    ownerRole: def.ownerRole,
    owner: resolveStepOwner(def, createdBy, referencedSub),
    status: STEP_STATUS.PENDING_PREREQUISITES,
    data: {},
    completedAt: null,
    completedBy: null,
  }));

  // Pre-fill known content
  const define = steps.find((s) => s.key === 'define_function');
  if (define && subcontractorId && referencedSub) {
    define.data = {
      subcontractorId,
      subcontractorName: referencedSub.name,
      completed: true,
    };
    define.status = STEP_STATUS.COMPLETE;
    define.completedAt = now;
    define.completedBy = createdBy;
  }

  const provide = steps.find((s) => s.key === 'provide_content');
  if (provide) {
    const existing = referencedSub ? readFieldValue(referencedSub, fieldKey) : '';
    provide.data = {
      fieldKey: fieldKey || null,
      fieldLabel: fieldLabel(fieldKey),
      value: existing === null || existing === undefined ? '' : String(existing),
      prefilled: existing !== '' && existing != null,
    };
  }

  return recomputeStepStatuses(steps);
}

function enrichWorkflow(wf) {
  const project = wf.projectId ? getProject(wf.projectId) : null;
  const subId =
    wf.steps?.find((s) => s.key === 'define_function')?.data?.subcontractorId ||
    wf.subcontractorId;
  const sub = subId ? getSub(subId) : null;
  return {
    ...wf,
    project: project ? { id: project.id, name: project.name, location: project.location } : null,
    subcontractor: sub
      ? { id: sub.id, name: sub.name, contact: sub.contact }
      : null,
    fieldLabel: fieldLabel(wf.fieldKey),
  };
}

function applyContentToSub(subcontractorId, fieldKey, value) {
  const idx = store.subcontractors.findIndex((s) => s.id === subcontractorId);
  if (idx < 0) return null;
  const patch = patchFromFieldValue(fieldKey, value);
  store.subcontractors[idx] = deepMerge(store.subcontractors[idx], patch);
  return store.subcontractors[idx];
}

/**
 * In-memory REST handler. Called by api/client when VITE_USE_MOCK !== 'false'.
 * path is relative to /api (e.g. '/projects')
 */
export async function mockRequest(method, path, { body, headers } = {}) {
  await delay();
  const url = path.replace(/^\/api/, '') || '/';
  const parts = url.split('?');
  const pathname = parts[0];
  const qs = parts[1] ? new URLSearchParams(parts[1]) : new URLSearchParams();
  const segments = pathname.split('/').filter(Boolean);

  // POST /auth/login
  if (method === 'POST' && pathname === '/auth/login') {
    const { email, role } = body || {};
    if (!email || !role) return json({ message: 'email and role required' }, 400);
    if (role === 'gc') {
      return json({
        token: 'mock-gc-token',
        user: { id: 'gc-01', name: 'Sarah Jenkins', email, role: 'gc' },
      });
    }
    const match = store.subcontractors.find(
      (s) => s.contact?.email?.toLowerCase() === String(email).toLowerCase()
    );
    const sub = match || store.subcontractors[0];
    return json({
      token: `mock-sub-token-${sub.id}`,
      user: {
        id: sub.id,
        name: sub.contact?.name || sub.name,
        email: sub.contact?.email || email,
        role: 'sub',
        subcontractorId: sub.id,
        companyName: sub.name,
      },
    });
  }

  // GET /projects
  if (method === 'GET' && pathname === '/projects') {
    return json(store.projects.map(projectSummary));
  }

  // GET /projects/:id
  if (method === 'GET' && segments[0] === 'projects' && segments.length === 2) {
    const project = store.projects.find((p) => p.id === segments[1]);
    if (!project) return json({ message: 'Not found' }, 404);
    return json(projectSummary(project));
  }

  // GET /projects/:id/assignments
  if (method === 'GET' && segments[0] === 'projects' && segments[2] === 'assignments') {
    const project = store.projects.find((p) => p.id === segments[1]);
    if (!project) return json({ message: 'Not found' }, 404);
    const list = store.assignments
      .filter((a) => a.projectId === project.id)
      .map((a) => enrichAssignment(a, project.requirements))
      .filter(Boolean);
    return json(list);
  }

  // GET /subcontractors (optional projectId filter)
  if (method === 'GET' && pathname === '/subcontractors') {
    const projectId = qs.get('projectId');
    if (projectId) {
      const ids = new Set(
        store.assignments.filter((a) => a.projectId === projectId).map((a) => a.subcontractorId)
      );
      return json(store.subcontractors.filter((s) => ids.has(s.id)));
    }
    return json(store.subcontractors.map((s) => ({ ...s })));
  }

  // GET /subcontractors/:id
  if (method === 'GET' && segments[0] === 'subcontractors' && segments.length === 2) {
    const sub = getSub(segments[1]);
    if (!sub) return json({ message: 'Not found' }, 404);
    const missingFields = deriveMissingFields(sub);
    return json({
      ...sub,
      missingFields,
      insuranceRollup: insuranceRollupStatus(sub, missingFields),
    });
  }

  // PATCH /subcontractors/:id
  if (method === 'PATCH' && segments[0] === 'subcontractors' && segments.length === 2) {
    const idx = store.subcontractors.findIndex((s) => s.id === segments[1]);
    if (idx < 0) return json({ message: 'Not found' }, 404);
    store.subcontractors[idx] = deepMerge(store.subcontractors[idx], body || {});
    const sub = store.subcontractors[idx];
    const missingFields = deriveMissingFields(sub);
    return json({
      ...sub,
      missingFields,
      insuranceRollup: insuranceRollupStatus(sub, missingFields),
    });
  }

  // GET /me/profile (subcontractor)
  if (method === 'GET' && pathname === '/me/profile') {
    const auth = headers?.Authorization || '';
    const subIdMatch = auth.match(/mock-sub-token-(.+)/);
    const subId = subIdMatch?.[1] || store.subcontractors[0].id;
    const sub = getSub(subId);
    if (!sub) return json({ message: 'Not found' }, 404);
    const firstAssignment = store.assignments.find((a) => a.subcontractorId === sub.id);
    const project = firstAssignment
      ? store.projects.find((p) => p.id === firstAssignment.projectId)
      : store.projects[0];
    return json({
      profile: sub,
      project: project
        ? { id: project.id, name: project.name, requirements: project.requirements }
        : null,
      assignment: firstAssignment || null,
    });
  }

  // GET /me/column-preferences?userId=
  if (method === 'GET' && segments[0] === 'me' && segments[1] === 'column-preferences') {
    const userId = qs.get('userId') || 'gc-01';
    let visibleFieldKeys = store.columnPreferences[userId]?.visibleFieldKeys;
    if (!visibleFieldKeys) {
      try {
        const stored = localStorage.getItem(`prequal.columnPrefs.${userId}`);
        if (stored) visibleFieldKeys = JSON.parse(stored);
      } catch {
        /* ignore */
      }
    }
    if (!visibleFieldKeys) visibleFieldKeys = [...DEFAULT_VISIBLE_COLUMNS];
    return json({ userId, visibleFieldKeys });
  }

  // PUT /me/column-preferences
  if (method === 'PUT' && pathname === '/me/column-preferences') {
    const userId = body?.userId || 'gc-01';
    const visibleFieldKeys = body?.visibleFieldKeys || DEFAULT_VISIBLE_COLUMNS;
    store.columnPreferences[userId] = { userId, visibleFieldKeys };
    try {
      localStorage.setItem(
        `prequal.columnPrefs.${userId}`,
        JSON.stringify(visibleFieldKeys)
      );
    } catch {
      /* ignore */
    }
    return json(store.columnPreferences[userId]);
  }

  // GET /workflow/templates
  if (method === 'GET' && pathname === '/workflow/templates') {
    return json([DEFAULT_WORKFLOW_TEMPLATE]);
  }

  // GET /workflows
  if (method === 'GET' && pathname === '/workflows') {
    let list = store.workflows.map(enrichWorkflow);
    const projectId = qs.get('projectId');
    const status = qs.get('status');
    if (projectId) list = list.filter((w) => w.projectId === projectId);
    if (status) list = list.filter((w) => w.status === status);
    list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return json(list);
  }

  // POST /workflows — create instance from template (default remediation)
  if (method === 'POST' && pathname === '/workflows') {
    const actor = resolveActor(body, headers);
    const templateId = body?.templateId || DEFAULT_WORKFLOW_TEMPLATE.id;
    const template =
      templateId === DEFAULT_WORKFLOW_TEMPLATE.id ? DEFAULT_WORKFLOW_TEMPLATE : null;
    if (!template) return json({ message: 'Unknown template' }, 400);

    const projectId = body?.projectId || null;
    const subcontractorId = body?.subcontractorId || null;
    const assignmentId = body?.assignmentId || null;
    const fieldKey = body?.fieldKey || null;
    const now = new Date().toISOString();

    store.workflowSeq += 1;
    const id = `wf-${store.workflowSeq}`;
    const steps = buildStepsFromTemplate(template, {
      createdBy: actor,
      subcontractorId,
      fieldKey,
    });

    const workflow = {
      id,
      templateId: template.id,
      templateName: template.name,
      templateVersion: template.version,
      projectId,
      assignmentId,
      subcontractorId,
      fieldKey,
      message: body?.message || null,
      type: body?.type || 'missing_data',
      createdBy: actor,
      createdAt: now,
      updatedAt: now,
      status: workflowOverallStatus(steps),
      steps,
    };
    store.workflows.push(workflow);

    appendAudit({
      workflowId: id,
      stepKey: null,
      action: 'workflow.created',
      actor,
      details: {
        templateId: template.id,
        projectId,
        subcontractorId,
        fieldKey,
        prefilledDefine: Boolean(subcontractorId),
      },
    });

    if (subcontractorId) {
      appendAudit({
        workflowId: id,
        stepKey: 'define_function',
        action: 'step.completed',
        actor,
        details: { subcontractorId, prefilled: true },
      });
    }

    return json({ ok: true, workflowId: id, issueId: id, workflow: enrichWorkflow(workflow) }, 201);
  }

  // GET /workflows/:id
  if (method === 'GET' && segments[0] === 'workflows' && segments.length === 2) {
    const wf = store.workflows.find((w) => w.id === segments[1]);
    if (!wf) return json({ message: 'Not found' }, 404);
    return json(enrichWorkflow(wf));
  }

  // PATCH /workflows/:id/steps/:stepKey
  if (
    method === 'PATCH' &&
    segments[0] === 'workflows' &&
    segments[2] === 'steps' &&
    segments.length === 4
  ) {
    const wf = store.workflows.find((w) => w.id === segments[1]);
    if (!wf) return json({ message: 'Not found' }, 404);
    const stepKey = segments[3];
    const stepIdx = wf.steps.findIndex((s) => s.key === stepKey);
    if (stepIdx < 0) return json({ message: 'Step not found' }, 404);

    const step = wf.steps[stepIdx];
    if (step.status === STEP_STATUS.PENDING_PREREQUISITES) {
      return json({ message: 'Step is waiting on prerequisites' }, 409);
    }

    const actor = resolveActor(body, headers);
    const now = new Date().toISOString();
    const action = body?.action || 'update';

    if (step.actionType === 'select_subcontractor') {
      const subId = body?.subcontractorId;
      if (!subId) return json({ message: 'subcontractorId required' }, 400);
      const sub = getSub(subId);
      if (!sub) return json({ message: 'Subcontractor not found' }, 404);

      step.data = {
        subcontractorId: subId,
        subcontractorName: sub.name,
        completed: true,
      };
      step.status = STEP_STATUS.COMPLETE;
      step.completedAt = now;
      step.completedBy = actor;
      wf.subcontractorId = subId;

      // Refresh owner + prefill on provide_content
      const provide = wf.steps.find((s) => s.key === 'provide_content');
      if (provide) {
        provide.owner = contactFromSub(sub);
        const existing = readFieldValue(sub, wf.fieldKey);
        provide.data = {
          ...provide.data,
          fieldKey: wf.fieldKey,
          fieldLabel: fieldLabel(wf.fieldKey),
          value:
            provide.data?.value ||
            (existing === null || existing === undefined ? '' : String(existing)),
          prefilled: Boolean(existing !== '' && existing != null),
        };
        if (provide.status === STEP_STATUS.COMPLETE) {
          // keep as-is if already completed
        }
      }

      appendAudit({
        workflowId: wf.id,
        stepKey,
        action: 'step.completed',
        actor,
        details: { subcontractorId: subId, subcontractorName: sub.name },
      });
    } else if (step.actionType === 'fill_field') {
      const value = body?.value;
      if (value === undefined || value === null || String(value).trim() === '') {
        return json({ message: 'value required' }, 400);
      }
      const subId =
        wf.steps.find((s) => s.key === 'define_function')?.data?.subcontractorId ||
        wf.subcontractorId;
      if (!subId) return json({ message: 'Define function must select a subcontractor first' }, 409);

      step.data = {
        ...step.data,
        fieldKey: wf.fieldKey,
        fieldLabel: fieldLabel(wf.fieldKey),
        value: String(value),
        completed: true,
      };
      step.status = STEP_STATUS.COMPLETE;
      step.completedAt = now;
      step.completedBy = actor;

      applyContentToSub(subId, wf.fieldKey, value);

      appendAudit({
        workflowId: wf.id,
        stepKey,
        action: 'step.completed',
        actor,
        details: {
          fieldKey: wf.fieldKey,
          value: String(value),
          appliedToSubcontractorId: subId,
        },
      });
    } else if (step.actionType === 'approve') {
      if (!body?.approved) {
        return json({ message: 'approved must be true to complete this step' }, 400);
      }
      step.data = {
        approved: true,
        approvedAt: now,
        approvedBy: actor,
        completed: true,
      };
      step.status = STEP_STATUS.COMPLETE;
      step.completedAt = now;
      step.completedBy = actor;

      appendAudit({
        workflowId: wf.id,
        stepKey,
        action: 'field.approved',
        actor,
        details: {
          fieldKey: wf.fieldKey,
          approved: true,
          approvedAt: now,
          approvedBy: actor,
        },
      });
    } else {
      return json({ message: `Unsupported actionType: ${step.actionType}` }, 400);
    }

    wf.steps = recomputeStepStatuses(wf.steps);
    wf.status = workflowOverallStatus(wf.steps);
    wf.updatedAt = now;

    if (action !== 'update') {
      appendAudit({
        workflowId: wf.id,
        stepKey,
        action: `step.${action}`,
        actor,
        details: body?.details || {},
      });
    }

    return json(enrichWorkflow(wf));
  }

  // GET /audit/logs?workflowId=
  if (method === 'GET' && pathname === '/audit/logs') {
    let logs = [...store.auditLogs];
    const workflowId = qs.get('workflowId');
    if (workflowId) logs = logs.filter((l) => l.workflowId === workflowId);
    logs.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    return json(logs);
  }

  // POST /audit/logs
  if (method === 'POST' && pathname === '/audit/logs') {
    const actor = resolveActor(body, headers);
    const entry = appendAudit({
      workflowId: body?.workflowId,
      stepKey: body?.stepKey,
      action: body?.action || 'custom',
      actor,
      details: body?.details || {},
    });
    return json(entry, 201);
  }

  // Legacy stub — redirects into real workflow create
  if (method === 'POST' && pathname === '/workflow/issues') {
    const actor = resolveActor(body, headers);
    const created = await mockRequest('POST', '/workflows', {
      body: { ...body, actor },
      headers,
    });
    return created;
  }

  return json({ message: `No mock handler for ${method} ${pathname}` }, 404);
}

function deepMerge(target, source) {
  const out = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key]) &&
      target[key] &&
      typeof target[key] === 'object'
    ) {
      out[key] = deepMerge(target[key], source[key]);
    } else {
      out[key] = source[key];
    }
  }
  return out;
}
