import { api } from './client';

export function login({ email, role }) {
  return api.post('/auth/login', { email, role });
}

export function listProjects() {
  return api.get('/projects');
}

export function getProject(id) {
  return api.get(`/projects/${id}`);
}

export function listProjectAssignments(projectId) {
  return api.get(`/projects/${projectId}/assignments`);
}

export function listSubcontractors(projectId) {
  const q = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
  return api.get(`/subcontractors${q}`);
}

export function getSubcontractor(id) {
  return api.get(`/subcontractors/${id}`);
}

export function updateSubcontractor(id, patch) {
  return api.patch(`/subcontractors/${id}`, patch);
}

export function getMyProfile() {
  return api.get('/me/profile');
}

export function getColumnPreferences(userId = 'gc-01') {
  return api.get(`/me/column-preferences?userId=${encodeURIComponent(userId)}`);
}

export function saveColumnPreferences(userId, visibleFieldKeys) {
  return api.put('/me/column-preferences', { userId, visibleFieldKeys });
}

/** @deprecated Prefer createWorkflow — still creates a full workflow instance */
export function triggerIssue(payload) {
  return api.post('/workflow/issues', payload);
}

export function listWorkflowTemplates() {
  return api.get('/workflow/templates');
}

export function listWorkflows({ projectId, status } = {}) {
  const params = new URLSearchParams();
  if (projectId) params.set('projectId', projectId);
  if (status) params.set('status', status);
  const q = params.toString();
  return api.get(`/workflows${q ? `?${q}` : ''}`);
}

export function getWorkflow(id) {
  return api.get(`/workflows/${id}`);
}

export function createWorkflow(payload) {
  return api.post('/workflows', payload);
}

export function updateWorkflowStep(workflowId, stepKey, payload) {
  return api.patch(`/workflows/${workflowId}/steps/${stepKey}`, payload);
}

export function listAuditLogs({ workflowId } = {}) {
  const params = new URLSearchParams();
  if (workflowId) params.set('workflowId', workflowId);
  const q = params.toString();
  return api.get(`/audit/logs${q ? `?${q}` : ''}`);
}

export function appendAuditLog(payload) {
  return api.post('/audit/logs', payload);
}
