import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle,
  AlertTriangle,
  XCircle,
  ArrowLeft,
  ArrowRight,
  Upload,
} from 'lucide-react';
import { getMyProfile, getProject, getSubcontractor, updateSubcontractor } from '../api';
import { showToast } from './ui/ToastHost';
import { formatCurrency } from '../utils/format';

const STEPS = [
  { step: 1, label: 'Company Info' },
  { step: 2, label: 'Coverage Limits' },
  { step: 3, label: 'Safety Metrics' },
  { step: 4, label: 'Documents & W-9' },
];

function stepStatus(step, currentStep, completedSteps) {
  if (completedSteps.has(step)) return 'complete';
  if (step === currentStep) return 'active';
  return 'upcoming';
}

function profileToFormData(p) {
  return {
    companyName: p.name || '',
    largestPriorProjectValue: p.largestPriorProjectValue ?? '',
    contactName: p.contact?.name || '',
    contactEmail: p.contact?.email || '',
    contactPhone: p.contact?.phone || '',
    glPolicy: p.insurance?.gl?.policyNumber || '',
    glOccurrence: p.insurance?.gl?.occurrence ?? '',
    glAggregate: p.insurance?.gl?.aggregate ?? '',
    autoPolicy: p.insurance?.auto?.policyNumber || '',
    autoLimit: p.insurance?.auto?.limit ?? '',
    umbrellaPolicy: p.insurance?.umbrella?.policyNumber || '',
    umbrellaLimit: p.insurance?.umbrella?.limit ?? '',
    wcPolicy: p.insurance?.workersComp?.policyNumber || '',
    emr: p.safety?.emr ?? '',
    trir: p.safety?.trir ?? '',
  };
}

/**
 * Shared prequal wizard.
 * mode="self" — subcontractor edits their own profile
 * mode="gc" — prime contractor edits on behalf of a subcontractor
 */
export default function PrequalificationForm({
  mode = 'self',
  subcontractorId,
  projectId,
  returnTo = '/projects',
}) {
  const navigate = useNavigate();
  const isGcMode = mode === 'gc';
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileId, setProfileId] = useState(null);
  const [companyLabel, setCompanyLabel] = useState('');
  const [project, setProject] = useState(null);
  const [formData, setFormData] = useState({
    companyName: '',
    largestPriorProjectValue: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    glPolicy: '',
    glOccurrence: '',
    glAggregate: '',
    autoPolicy: '',
    autoLimit: '',
    umbrellaPolicy: '',
    umbrellaLimit: '',
    wcPolicy: '',
    emr: '',
    trir: '',
  });
  const [documents, setDocuments] = useState([]);

  const requirements = project?.requirements || { glOccurrence: 2000000, autoLimit: 1000000 };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        let p;
        let projectCtx = null;

        if (isGcMode && subcontractorId) {
          const [sub, proj] = await Promise.all([
            getSubcontractor(subcontractorId),
            projectId ? getProject(projectId) : Promise.resolve(null),
          ]);
          p = sub;
          projectCtx = proj
            ? { id: proj.id, name: proj.name, requirements: proj.requirements }
            : null;
        } else {
          const data = await getMyProfile();
          p = data.profile;
          projectCtx = data.project;
        }

        if (cancelled) return;
        setProfileId(p.id);
        setCompanyLabel(p.name || '');
        setProject(projectCtx);
        setDocuments(p.documents || []);
        setFormData(profileToFormData(p));

        const hasCompany = p.name && p.contact?.email;
        const hasCoverage = p.insurance?.gl?.policyNumber;
        if (!hasCompany) setCurrentStep(1);
        else if (!hasCoverage) setCurrentStep(2);
        else setCurrentStep(isGcMode ? 1 : 2);
        if (hasCompany) setCompletedSteps(new Set([1]));
      } catch (err) {
        showToast(err.message || 'Failed to load profile', 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isGcMode, subcontractorId, projectId]);

  const glOccurrenceNum = Number(formData.glOccurrence) || 0;
  const autoLimitNum = Number(formData.autoLimit) || 0;
  const isGlValid = glOccurrenceNum >= (requirements.glOccurrence || 0);
  const isAutoValid = autoLimitNum >= (requirements.autoLimit || 0);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? '' : value) : value,
    }));
  };

  const buildPatch = () => {
    if (currentStep === 1) {
      return {
        name: formData.companyName,
        largestPriorProjectValue:
          formData.largestPriorProjectValue === ''
            ? null
            : Number(formData.largestPriorProjectValue),
        contact: {
          name: formData.contactName,
          email: formData.contactEmail,
          phone: formData.contactPhone,
        },
      };
    }
    if (currentStep === 2) {
      return {
        insurance: {
          gl: {
            policyNumber: formData.glPolicy || null,
            occurrence: formData.glOccurrence === '' ? null : Number(formData.glOccurrence),
            aggregate: formData.glAggregate === '' ? null : Number(formData.glAggregate),
            status: isGlValid ? 'ok' : 'warning',
          },
          auto: {
            policyNumber: formData.autoPolicy || null,
            limit: formData.autoLimit === '' ? null : Number(formData.autoLimit),
            status: isAutoValid ? 'ok' : 'warning',
          },
          umbrella: {
            policyNumber: formData.umbrellaPolicy || null,
            limit: formData.umbrellaLimit === '' ? null : Number(formData.umbrellaLimit),
            status: formData.umbrellaPolicy ? 'ok' : 'warning',
          },
          workersComp: {
            policyNumber: formData.wcPolicy || null,
            status: formData.wcPolicy ? 'ok' : 'missing',
          },
        },
      };
    }
    if (currentStep === 3) {
      return {
        safety: {
          emr: formData.emr === '' ? null : Number(formData.emr),
          trir: formData.trir === '' ? null : Number(formData.trir),
        },
      };
    }
    return { documents };
  };

  const saveAndNext = async () => {
    if (currentStep === 2 && !isGlValid) return;
    if (!profileId) return;
    setSaving(true);
    try {
      await updateSubcontractor(profileId, buildPatch());
      setCompletedSteps((prev) => new Set([...prev, currentStep]));
      const syncNote = isGcMode
        ? 'Profile updated on behalf of subcontractor — synced across all projects'
        : 'Profile saved — synced across all projects';
      showToast(syncNote, 'success');
      if (currentStep < 4) {
        setCurrentStep((s) => s + 1);
      } else if (isGcMode) {
        navigate(returnTo);
      }
    } catch (err) {
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveAndReturn = async () => {
    if (currentStep === 2 && !isGlValid) return;
    if (!profileId) return;
    setSaving(true);
    try {
      await updateSubcontractor(profileId, buildPatch());
      showToast('Profile updated — returning', 'success');
      navigate(returnTo);
    } catch (err) {
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleFileStub = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const added = files.map((f, i) => ({
      id: `local-${Date.now()}-${i}`,
      name: f.name,
      type: f.name.toLowerCase().includes('w-9') || f.name.toLowerCase().includes('w9') ? 'w9' : 'coi',
    }));
    setDocuments((prev) => [...prev, ...added]);
    showToast(`${added.length} file(s) staged (upload stub)`, 'info');
    e.target.value = '';
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        {isGcMode ? 'Loading subcontractor profile…' : 'Loading your profile…'}
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row max-w-7xl mx-auto min-h-[calc(100vh-57px)]">
      {/* Mobile step chips */}
      <div className="lg:hidden border-b border-slate-200 bg-white px-3 py-3 overflow-x-auto">
        <div className="flex gap-2 min-w-max">
          {STEPS.map((s) => {
            const status = stepStatus(s.step, currentStep, completedSteps);
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => setCurrentStep(s.step)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border ${
                  status === 'active'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : status === 'complete'
                      ? 'bg-green-50 text-green-800 border-green-200'
                      : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {s.step}. {s.label}
              </button>
            );
          })}
        </div>
        {project && (
          <p className="text-xs text-slate-500 mt-2 px-1">
            Requirements for: <span className="font-medium text-slate-700">{project.name}</span>
          </p>
        )}
      </div>

      {/* Desktop sidebar */}
      <aside className="w-64 bg-slate-100 border-r border-slate-200 p-6 space-y-2 hidden lg:block shrink-0">
        <h2 className="text-xs font-semibold text-slate-400 tracking-wider uppercase mb-4">
          Progress Tracker
        </h2>
        {project && (
          <p className="text-xs text-slate-500 mb-4 pb-4 border-b border-slate-200">
            Project context:{' '}
            <span className="font-medium text-slate-700">{project.name}</span>
          </p>
        )}
        <nav className="space-y-1">
          {STEPS.map((s) => {
            const status = stepStatus(s.step, currentStep, completedSteps);
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => setCurrentStep(s.step)}
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm transition-all text-left ${
                  s.step === currentStep
                    ? 'bg-blue-50 text-blue-700 font-semibold border-l-4 border-blue-600 pl-2'
                    : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                {status === 'complete' && <CheckCircle size={16} className="text-green-600 shrink-0" />}
                {status === 'active' && (
                  <div className="w-5 h-5 rounded-full border-2 border-blue-600 flex items-center justify-center text-[10px] text-blue-600 font-bold shrink-0">
                    {s.step}
                  </div>
                )}
                {status === 'upcoming' && (
                  <div className="w-4 h-4 rounded-full border border-slate-300 bg-white shrink-0" />
                )}
                <span>{s.label}</span>
              </button>
            );
          })}
        </nav>
        <p className="text-xs text-slate-400 pt-6">
          {isGcMode
            ? 'Edits update the shared subcontractor profile used on every project.'
            : 'Your company profile is shared across all GC projects.'}
        </p>
      </aside>

      <main className="flex-1 p-4 sm:p-8 bg-white">
        <div className="max-w-2xl mx-auto">
          {isGcMode && (
            <div className="mb-4 px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-sm text-slate-700">
              Editing on behalf of{' '}
              <span className="font-semibold text-slate-900">
                {formData.companyName || companyLabel || 'subcontractor'}
              </span>
            </div>
          )}
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wide">
            Step {currentStep} of 4
          </span>

          {currentStep === 1 && (
            <>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mt-1 mb-6">Company Info</h2>
              <section className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Company name
                  </label>
                  <input
                    type="text"
                    name="companyName"
                    value={formData.companyName}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Largest prior project completed ($)
                  </label>
                  <input
                    type="number"
                    name="largestPriorProjectValue"
                    value={formData.largestPriorProjectValue}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Contact name
                    </label>
                    <input
                      type="text"
                      name="contactName"
                      value={formData.contactName}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Phone
                    </label>
                    <input
                      type="tel"
                      name="contactPhone"
                      value={formData.contactPhone}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    name="contactEmail"
                    value={formData.contactEmail}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
              </section>
            </>
          )}

          {currentStep === 2 && (
            <>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mt-1 mb-6">
                Liability & Coverage Limits
              </h2>
              <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded mb-6 text-sm text-blue-800">
                Enter policy thresholds exactly as stated on your active Certificate of Insurance
                (COI). Project minimums: GL {formatCurrency(requirements.glOccurrence)}, Auto{' '}
                {formatCurrency(requirements.autoLimit)}.
              </div>

              <section className="space-y-4 mb-8">
                <h3 className="text-md font-bold text-slate-700 pb-2 border-b border-slate-100">
                  General Liability (GL)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Policy Number
                    </label>
                    <input
                      type="text"
                      name="glPolicy"
                      value={formData.glPolicy}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Per Occurrence ($)
                    </label>
                    <input
                      type="number"
                      name="glOccurrence"
                      value={formData.glOccurrence}
                      onChange={handleChange}
                      className={`w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${
                        !isGlValid ? 'border-red-300 bg-red-50 text-red-900' : 'border-slate-200'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Aggregate Limit ($)
                    </label>
                    <input
                      type="number"
                      name="glAggregate"
                      value={formData.glAggregate}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                </div>
                {!isGlValid && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 flex items-start space-x-3 text-red-800 text-sm">
                    <XCircle size={18} className="text-red-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="font-bold">Below Project Threshold:</span> Per Occurrence must
                      meet{' '}
                      <span className="font-semibold">
                        {formatCurrency(requirements.glOccurrence)}
                      </span>
                      .
                    </div>
                  </div>
                )}
              </section>

              <section className="space-y-4 mb-8">
                <h3 className="text-md font-bold text-slate-700 pb-2 border-b border-slate-100">
                  Automobile Liability
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Policy Number
                    </label>
                    <input
                      type="text"
                      name="autoPolicy"
                      value={formData.autoPolicy}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Combined Single Limit ($)
                    </label>
                    <input
                      type="number"
                      name="autoLimit"
                      value={formData.autoLimit}
                      onChange={handleChange}
                      className={`w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${
                        !isAutoValid ? 'border-red-300 bg-red-50' : 'border-slate-200'
                      }`}
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4 mb-8">
                <h3 className="text-md font-bold text-slate-700 pb-2 border-b border-slate-100">
                  Umbrella & Workers&apos; Comp
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Umbrella policy #
                    </label>
                    <input
                      type="text"
                      name="umbrellaPolicy"
                      value={formData.umbrellaPolicy}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Umbrella limit ($)
                    </label>
                    <input
                      type="number"
                      name="umbrellaLimit"
                      value={formData.umbrellaLimit}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      WC policy #
                    </label>
                    <input
                      type="text"
                      name="wcPolicy"
                      value={formData.wcPolicy}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                </div>
              </section>
            </>
          )}

          {currentStep === 3 && (
            <>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mt-1 mb-6">Safety Metrics</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    EMR (Experience Modification Rate)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="emr"
                    value={formData.emr}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    TRIR
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    name="trir"
                    value={formData.trir}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
              </div>
            </>
          )}

          {currentStep === 4 && (
            <>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mt-1 mb-6">
                Documents & W-9
              </h2>
              <div className="border-2 border-dashed border-slate-200 rounded-lg p-6 text-center mb-4">
                <Upload className="mx-auto text-slate-400 mb-2" size={28} />
                <p className="text-sm text-slate-600 mb-3">
                  Upload COI, W-9, and supporting documents (stub — files stay local).
                </p>
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg cursor-pointer hover:bg-blue-700">
                  Choose files
                  <input type="file" multiple className="hidden" onChange={handleFileStub} />
                </label>
              </div>
              {documents.length > 0 ? (
                <ul className="space-y-2">
                  {documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded text-sm"
                    >
                      <span className="text-slate-800 truncate">{doc.name}</span>
                      <span className="text-xs text-slate-500 uppercase">{doc.type}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No documents on file yet.</p>
              )}
            </>
          )}

          <div className="pt-6 mt-8 border-t border-slate-200 flex flex-wrap justify-between gap-3">
            <button
              type="button"
              onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
              disabled={currentStep === 1}
              className="px-4 py-2 border border-slate-200 rounded text-slate-600 hover:bg-slate-50 text-sm flex items-center space-x-2 disabled:opacity-40"
            >
              <ArrowLeft size={16} /> <span>Back</span>
            </button>
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {isGcMode && currentStep < 4 && (
                <button
                  type="button"
                  onClick={saveAndReturn}
                  disabled={saving || (currentStep === 2 && !isGlValid)}
                  className="px-4 py-2 border border-slate-200 rounded text-slate-700 hover:bg-slate-50 text-sm font-medium disabled:opacity-40"
                >
                  {saving ? 'Saving…' : 'Save & return'}
                </button>
              )}
              <button
                type="button"
                onClick={saveAndNext}
                disabled={saving || (currentStep === 2 && !isGlValid)}
                className={`px-5 py-2 rounded text-white font-medium text-sm flex items-center space-x-2 transition-all ${
                  currentStep === 2 && !isGlValid
                    ? 'bg-slate-300 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 cursor-pointer'
                }`}
              >
                <span>
                  {saving
                    ? 'Saving…'
                    : currentStep === 4
                      ? isGcMode
                        ? 'Save & return'
                        : 'Save profile'
                      : 'Save & Next'}
                </span>
                {currentStep < 4 && <ArrowRight size={16} />}
              </button>
            </div>
          </div>
        </div>
      </main>

      <aside className="w-72 border-l border-slate-200 bg-slate-50 p-6 hidden xl:block sticky top-[57px] h-[calc(100vh-57px)] shrink-0">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Live Validation Summary</h3>
            <p className="text-xs text-slate-400 mt-0.5">Against project minimums</p>
          </div>
          <div className="space-y-3.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">General Liability</span>
              {isGlValid ? (
                <CheckCircle size={18} className="text-green-600" />
              ) : (
                <XCircle size={18} className="text-red-500" />
              )}
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Automobile Liability</span>
              {isAutoValid ? (
                <CheckCircle size={18} className="text-green-600" />
              ) : (
                <XCircle size={18} className="text-red-500" />
              )}
            </div>
            <div className="flex items-center justify-between text-sm text-slate-400">
              <span>Umbrella</span>
              {formData.umbrellaPolicy ? (
                <CheckCircle size={18} className="text-green-600" />
              ) : (
                <AlertTriangle size={18} className="text-amber-500" />
              )}
            </div>
            <div className="flex items-center justify-between text-sm text-slate-400">
              <span>Workers&apos; Comp</span>
              {formData.wcPolicy ? (
                <CheckCircle size={18} className="text-green-600" />
              ) : (
                <AlertTriangle size={18} className="text-amber-500" />
              )}
            </div>
          </div>
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-500">
              {isGcMode
                ? 'Changes you make here update the shared subcontractor profile across all projects.'
                : 'Updates sync to your shared subcontractor profile used by all assigned projects.'}
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
