import React from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PrequalificationForm from '../components/PrequalificationForm';

export default function GcSubEditPage() {
  const { projectId, subId } = useParams();
  const location = useLocation();
  const fallback = projectId ? `/projects/${projectId}` : '/projects';
  const returnTo =
    typeof location.state?.returnTo === 'string' && location.state.returnTo.startsWith('/')
      ? location.state.returnTo
      : fallback;

  return (
    <div>
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center gap-3">
        <Link
          to={returnTo}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={16} />
          Back
        </Link>
        <span className="text-slate-300">|</span>
        <p className="text-sm text-slate-600">
          Updating subcontractor profile on their behalf
        </p>
      </div>
      <PrequalificationForm
        mode="gc"
        subcontractorId={subId}
        projectId={projectId}
        returnTo={returnTo}
      />
    </div>
  );
}
