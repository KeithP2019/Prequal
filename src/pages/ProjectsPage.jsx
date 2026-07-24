import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Search, AlertTriangle, FolderKanban } from 'lucide-react';
import { listProjects } from '../api';
import { useColumnPreferences } from '../hooks/useColumnPreferences';
import ColumnPicker from '../components/projects/ColumnPicker';
import ProjectAccordion from '../components/projects/ProjectAccordion';

export default function ProjectsPage() {
  const { id: routeProjectId } = useParams();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const { visibleKeys, toggle, definitions } = useColumnPreferences();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await listProjects();
        if (cancelled) return;
        setProjects(data);
        const deepLink = routeProjectId && data.find((p) => p.id === routeProjectId);
        const firstIssue = data.find((p) => p.issueCount > 0) || data[0];
        const initial = deepLink || firstIssue;
        if (initial) setExpandedIds(new Set([initial.id]));
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load projects');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [routeProjectId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.assignments?.some((a) => a.subcontractor?.name?.toLowerCase().includes(q))
    );
  }, [projects, query]);

  const projectsWithGaps = projects.filter((p) => p.issueCount > 0).length;
  const totalIssues = projects.reduce((n, p) => n + (p.issueCount || 0), 0);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpandedIds(new Set(filtered.map((p) => p.id)));
  const collapseAll = () => setExpandedIds(new Set());

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FolderKanban className="text-blue-600" size={26} />
            Projects
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Manage subcontractors and insurance prequalification across active work.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700">
            {projects.length} projects
          </span>
          {projectsWithGaps > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
              <AlertTriangle size={14} />
              {projectsWithGaps} with gaps · {totalIssues} issues
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search projects or subcontractors…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="px-3 py-2 text-sm text-slate-600 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-3 py-2 text-sm text-slate-600 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg"
          >
            Collapse
          </button>
          <ColumnPicker definitions={definitions} visibleKeys={visibleKeys} onToggle={toggle} />
        </div>
      </div>

      {loading && (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500 text-sm">
          Loading projects…
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">{error}</div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-slate-500 text-sm">
          No projects match your search.
        </div>
      )}

      {!loading && !error && (
        <div className="space-y-3">
          {filtered.map((project) => (
            <ProjectAccordion
              key={project.id}
              project={project}
              expanded={expandedIds.has(project.id)}
              onToggle={() => toggleExpand(project.id)}
              visibleKeys={visibleKeys}
            />
          ))}
        </div>
      )}
    </main>
  );
}
