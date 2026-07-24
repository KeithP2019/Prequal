import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function GcLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex justify-between items-center sticky top-0 z-20">
        <div className="flex items-center gap-6">
          <Link to="/projects" className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded text-white">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h1 className="font-bold text-lg text-slate-800 leading-tight">GC Portal</h1>
              <p className="text-xs text-slate-500">Insurance prequalification</p>
            </div>
          </Link>
          <nav className="hidden sm:flex items-center gap-1">
            <NavLink
              to="/projects"
              className={({ isActive }) =>
                `px-3 py-1.5 rounded text-sm font-medium ${
                  isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              Projects
            </NavLink>
            <NavLink
              to="/workflows"
              className={({ isActive }) =>
                `px-3 py-1.5 rounded text-sm font-medium ${
                  isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              Workflows
            </NavLink>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm text-slate-600 hidden sm:block">
            Admin: <span className="font-medium text-slate-800">{user?.name}</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 px-2 py-1.5 rounded hover:bg-slate-100"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
