/**
 * Configurable multi-step workflow templates and status helpers.
 * Templates are data-driven so approval chains can grow without UI rewrites.
 */

export const STEP_STATUS = {
  COMPLETE: 'complete',
  PENDING_PREREQUISITES: 'pending_prerequisites',
  PENDING_OWNER_ACTION: 'pending_owner_action',
};

export const WORKFLOW_STATUS = {
  IN_PROGRESS: 'in_progress',
  COMPLETE: 'complete',
};

/** Default 3-step remediation workflow */
export const DEFAULT_WORKFLOW_TEMPLATE = {
  id: 'tmpl-default-remediation',
  name: 'Default remediation',
  description:
    'Define the responsible subcontractor, collect missing content, then prime-contractor approval.',
  version: 1,
  steps: [
    {
      key: 'define_function',
      label: 'Define function',
      ownerRole: 'gc_creator',
      actionType: 'select_subcontractor',
      description: 'Reference the subcontractor this workflow applies to.',
    },
    {
      key: 'provide_content',
      label: 'Provide content',
      ownerRole: 'referenced_sub',
      actionType: 'fill_field',
      description: 'Owner provides the missing or corrected field value.',
    },
    {
      key: 'approval',
      label: 'Approval',
      ownerRole: 'gc_creator',
      actionType: 'approve',
      description: 'Prime contractor approves the content; approval is written to the audit log.',
    },
  ],
};

export const FIELD_LABELS = {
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

export function fieldLabel(fieldKey) {
  return FIELD_LABELS[fieldKey] || fieldKey || 'Field';
}

export function actorFromUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export function contactFromSub(sub) {
  if (!sub) return null;
  return {
    id: sub.id,
    name: sub.contact?.name || sub.name,
    email: sub.contact?.email || '',
    phone: sub.contact?.phone || '',
    companyName: sub.name,
    role: 'sub',
  };
}

/**
 * Recompute step statuses from completion flags + ordering.
 * Completed steps stay complete; first incomplete is pending_owner_action;
 * later steps are pending_prerequisites.
 */
export function recomputeStepStatuses(steps) {
  let blocking = false;
  return steps.map((step) => {
    if (step.status === STEP_STATUS.COMPLETE || step.data?.completed === true) {
      return { ...step, status: STEP_STATUS.COMPLETE };
    }
    if (blocking) {
      return { ...step, status: STEP_STATUS.PENDING_PREREQUISITES };
    }
    blocking = true;
    return { ...step, status: STEP_STATUS.PENDING_OWNER_ACTION };
  });
}

export function workflowOverallStatus(steps) {
  return steps.every((s) => s.status === STEP_STATUS.COMPLETE)
    ? WORKFLOW_STATUS.COMPLETE
    : WORKFLOW_STATUS.IN_PROGRESS;
}

/** Read a displayable current value for a field from a subcontractor profile */
export function readFieldValue(sub, fieldKey) {
  if (!sub || !fieldKey) return '';
  switch (fieldKey) {
    case 'name':
      return sub.name || '';
    case 'largestPriorProjectValue':
      return sub.largestPriorProjectValue ?? '';
    case 'contactName':
      return sub.contact?.name || '';
    case 'contactEmail':
      return sub.contact?.email || '';
    case 'contactPhone':
      return sub.contact?.phone || '';
    case 'glCoverage':
      return sub.insurance?.gl?.occurrence ?? sub.insurance?.gl?.policyNumber ?? '';
    case 'autoCoverage':
      return sub.insurance?.auto?.limit ?? sub.insurance?.auto?.policyNumber ?? '';
    case 'insuranceStatus':
      return sub.insurance?.gl?.status || '';
    default:
      return '';
  }
}

/** Build a PATCH body to apply provided content onto a subcontractor profile */
export function patchFromFieldValue(fieldKey, value) {
  switch (fieldKey) {
    case 'name':
      return { name: value };
    case 'largestPriorProjectValue': {
      const n = value === '' || value == null ? null : Number(value);
      return { largestPriorProjectValue: Number.isFinite(n) ? n : null };
    }
    case 'contactName':
      return { contact: { name: value } };
    case 'contactEmail':
      return { contact: { email: value } };
    case 'contactPhone':
      return { contact: { phone: value } };
    case 'glCoverage': {
      const n = value === '' || value == null ? null : Number(value);
      if (Number.isFinite(n)) {
        return {
          insurance: {
            gl: { occurrence: n, status: 'ok', policyNumber: `GL-WF-${Date.now()}` },
          },
        };
      }
      return { insurance: { gl: { policyNumber: String(value), status: 'ok' } } };
    }
    case 'autoCoverage': {
      const n = value === '' || value == null ? null : Number(value);
      if (Number.isFinite(n)) {
        return {
          insurance: {
            auto: { limit: n, status: 'ok', policyNumber: `AU-WF-${Date.now()}` },
          },
        };
      }
      return { insurance: { auto: { policyNumber: String(value), status: 'ok' } } };
    }
    case 'insuranceStatus':
      return { insurance: { gl: { status: value || 'ok' } } };
    default:
      return {};
  }
}
