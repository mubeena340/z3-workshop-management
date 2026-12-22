'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wrench, ShieldCheck, ArrowRight } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { role: 'Super Admin', email: 'superadmin@z3.in', desc: 'Platform & multi-branch control' },
  { role: 'Workshop Admin', email: 'admin@z3.in', desc: 'Workshop ops, staff & settings' },
  { role: 'Workshop Manager', email: 'manager@z3.in', desc: 'Bay-idle alerts & tech assignment' },
  { role: 'Service Advisor', email: 'advisor@z3.in', desc: 'Intake, job cards & estimates' },
  { role: 'Technician', email: 'tech@z3.in', desc: 'Repairs, photos & extra work' },
  { role: 'Quality Inspector', email: 'qc@z3.in', desc: 'Final QC sign-off & rework' },
  { role: 'Inventory Manager', email: 'inventory@z3.in', desc: 'Parts stock & low-stock alerts' },
  { role: 'Accountant', email: 'accountant@z3.in', desc: 'GST invoices & payments' },
  { role: 'Customer', email: 'customer@z3.in', desc: 'Live tracking & 1-tap approval' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('manager@z3.in');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e?: React.FormEvent, overrideEmail?: string) {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: overrideEmail || email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        setLoading(false);
        return;
      }
      window.location.href = '/';
    } catch {
      setError('Network error');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Login Form */}
        <div className="lg:col-span-5 bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Z3 Auto Care</h1>
              <p className="text-xs text-slate-500">Workshop Management System</p>
            </div>
          </div>

          <h2 className="text-lg font-semibold text-slate-800 mb-1">Sign in to your workspace</h2>
          <p className="text-sm text-slate-500 mb-6">Role-based access for all 9 workshop functions.</p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={(e) => handleLogin(e)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Right: 9-Role Quick Demo Switcher */}
        <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-semibold text-slate-900">9-Role RBAC Demo Access</h3>
          </div>
          <p className="text-sm text-slate-500 mb-5">
            Click any role below to sign in instantly with demo credentials (<code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">password123</code>).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  handleLogin(undefined, acc.email);
                }}
                className="text-left p-3 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 transition group"
              >
                <div className="text-sm font-semibold text-slate-800 group-hover:text-blue-700">
                  {acc.role}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{acc.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
