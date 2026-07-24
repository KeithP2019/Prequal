import React from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function SubLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/sub/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex justify-between items-center sticky top-0 z-20">
        <Link to="/sub" className="flex items-center gap-3 min-w-0">
          <div className="bg-blue-600 p-2 rounded text-white shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-base sm:text-lg text-slate-800 leading-tight truncate">
              Subcontractor Portal
            </h1>
            <p className="text-xs text-slate-500 truncate">{user?.companyName || 'Prequalification'}</p>
          </div>
        </Link>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-sm text-slate-600 hidden md:block truncate max-w-[180px]">
            {user?.name || user?.email}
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
