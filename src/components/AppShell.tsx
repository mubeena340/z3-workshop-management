'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Wrench,
  Users,
  Calendar,
  Package,
  Receipt,
  Shield,
  LogOut,
  Bell,
  Search,
  Menu,
  X,
  BarChart3,
} from 'lucide-react';

export interface UserSession {
  userId: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [appName, setAppName] = useState('Z3 Connect');
  const [clockedInAt, setClockedInAt] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.workshop?.name) setAppName(d.workshop.name);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) throw new Error('Unauthorized');
        return res.json();
      })
      .then((data) => {
        setUser(data.user);
        setLoading(false);
      })
      .catch(() => {
        router.push('/login');
      });
  }, [router]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/customers?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Loading Z3 Connect Workshop...</div>
      </div>
    );
  }

  const can = (mod: string, act = 'view') =>
    user?.roles.includes('SUPER_ADMIN') || user?.permissions.includes(`${mod}:${act}`);

  const navItems = [
    { href: '/', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { href: '/customers', label: 'Customers & Vehicles', icon: Users, show: can('customers') || can('vehicles') },
    { href: '/appointments', label: 'Appointments', icon: Calendar, show: can('appointments') },
    { href: '/jobs', label: 'Job Cards & QC', icon: Wrench, show: can('job_cards') || can('quality_inspection') },
    { href: '/inventory', label: 'Inventory', icon: Package, show: can('inventory') },
    { href: '/billing', label: 'Billing & Payments', icon: Receipt, show: can('billing') },
    { href: '/reports', label: 'Reports (Day/Wk/Mo)', icon: BarChart3, show: can('reports') },
    { href: '/admin', label: 'RBAC & Audit Logs', icon: Shield, show: can('users') || can('audit_logs') },
  ].filter((item) => item.show);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#DBEAFE] via-[#E0E7FF] to-[#EDE9FE] text-slate-900 flex flex-col">
      <div className="flex flex-1 min-h-0">
        {/* Luxury Obsidian-Navy Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 w-64 bg-[#0A1120] text-slate-300 transform transition-transform lg:translate-x-0 lg:static lg:inset-auto flex flex-col border-r border-slate-800/80 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-extrabold text-sm shadow-md">
                Z3
              </div>
              <div>
                <span className="font-bold text-white text-sm block leading-tight">{appName}</span>
                <span className="text-[11px] text-slate-400">Automotive Workshop</span>
              </div>
            </Link>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {can('job_cards', 'create') && (
              <Link
                href="/jobs?new=1"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 mb-3 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-500 text-white shadow-sm transition"
              >
                + New Service
              </Link>
            )}
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Bottom Promo & Sign Out */}
          <div className="p-3 space-y-3 border-t border-slate-800/80">
            <div className="rounded-xl bg-gradient-to-br from-slate-800/90 to-slate-900 p-3.5 border border-amber-500/20">
              <div className="text-xs font-semibold text-amber-400">Z3 Executive Suite</div>
              <div className="text-[11px] text-slate-400">Drive Better. Service Smarter.</div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-red-500/10 hover:text-red-400 transition"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3 flex-1">
              <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-slate-600">
                <Menu className="w-5 h-5" />
              </button>
              <form onSubmit={handleSearch} className="relative max-w-md w-full hidden sm:block">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search customers, vehicles, job cards..."
                  className="w-full pl-9 pr-4 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </form>
            </div>

            <div className="flex items-center gap-4">
              {!user?.roles.includes('CUSTOMER') && (
                <button
                  type="button"
                  onClick={() =>
                    setClockedInAt((prev) =>
                      prev ? null : new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    clockedInAt
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                      : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {clockedInAt ? `Clocked In (${clockedInAt}) • Clock Out` : 'Clock In Shift'}
                </button>
              )}
              <Link href="/jobs" className="relative p-2 text-slate-500 hover:text-slate-700">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500"></span>
              </Link>
              <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                  {user?.name?.charAt(0) || 'Z'}
                </div>
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold text-slate-900 leading-tight">{user?.name}</div>
                  <div className="text-[11px] text-slate-500 leading-tight">
                    {user?.roles[0]?.replace(/_/g, ' ')}
                  </div>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>

          {/* Bottom Status Bar */}
          <footer className="bg-white border-t border-slate-200 px-6 py-2.5 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-4">
              <span className="font-medium text-slate-700">Z3 Auto Service – Main Branch</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-600 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Online
              </span>
            </div>
            <div>Z3 Connect Workshop ERP • Real-Time Database Sync</div>
          </footer>
        </div>
      </div>
    </div>
  );
}
