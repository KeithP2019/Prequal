import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function SubLoginPage() {
  const { login, loading, error } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('marcus@apexelec.com');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login({ email, role: 'sub' });
      navigate('/sub', { replace: true });
    } catch {
      /* error surfaced via AuthContext */
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-blue-600 p-2.5 rounded text-white">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h1 className="font-bold text-xl text-slate-800">Subcontractor Portal</h1>
            <p className="text-sm text-slate-500">Provide coverage & documents</p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Company email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Demo: try marcus@apexelec.com or office@clearpathplumb.com
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Password
            </label>
            <input
              type="password"
              placeholder="•••••••• (stub — any value)"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-medium py-2.5 rounded-lg text-sm"
          >
            {loading ? 'Signing in…' : 'Continue'}
          </button>
        </form>
        <p className="text-xs text-slate-500 mt-6 text-center">
          GC team member?{' '}
          <Link to="/login" className="text-blue-600 hover:underline">
            Sign in to GC Portal
          </Link>
        </p>
      </div>
    </div>
  );
}
