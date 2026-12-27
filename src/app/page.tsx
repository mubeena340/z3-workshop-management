'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import {
  Car,
  Calendar,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  IndianRupee,
  Clock,
  ExternalLink,
  ArrowUpRight,
  Package,
} from 'lucide-react';

interface DashboardData {
  roleView: string;
  stats?: {
    totalVehicles: number;
    todayAppointments: number;
    activeJobs: number;
    awaitingApproval: number;
    awaitingInspection: number;
    completedJobs: number;
    delayedCount: number;
    totalRevenue: number;
    pendingReceivables: number;
    lowStockCount: number;
    leakageCount?: number;
  };
  delayedJobs?: Array<{
    id: string;
    jobNumber: string;
    bayNumber: string;
    currentStage: string;
    delayReason: string | null;
    trackingToken?: string;
    vehicle: { registrationNumber: string; make: string; model: string };
    customer: { name: string };
  }>;
  activeBayJobs?: Array<{
    id: string;
    jobNumber: string;
    bayNumber: string | null;
    currentStage: string;
    isDelayed: boolean;
    vehicle: { registrationNumber: string; make: string; model: string };
    technician: { name: string } | null;
  }>;
  lowStockParts?: Array<{
    id: string;
    sku: string;
    name: string;
    stockQty: number;
    minStockQty: number;
  }>;
  technicians?: Array<{
    id: string;
    name: string;
    skillCategory: string | null;
    assignedJobs: Array<{ id: string; jobNumber: string; currentStage: string }>;
  }>;
  customer?: {
    name: string;
    vehicles: Array<{ id: string; registrationNumber: string; make: string; model: string; year: number }>;
    jobCards: Array<{
      id: string;
      jobNumber: string;
      currentStage: string;
      trackingToken: string;
      vehicle: { registrationNumber: string; make: string; model: string };
      additionalRequests: Array<{ id: string; title: string; estimatedCost: number; status: string }>;
    }>;
  };
  notifications?: Array<{ id: string; title: string; message: string; type: string; link: string | null }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then(setData)
      .catch(console.error);
  }, []);

  const featuredJob = data?.delayedJobs?.[0];

  return (
    <AppShell>
      {!data ? (
        <div className="p-8 text-sm text-slate-500">Loading Z3 Connect Dashboard...</div>
      ) : data.roleView === 'CUSTOMER' && data.customer ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#0F1B33] via-[#162749] to-[#1E3A6E] p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">Welcome back, {data.customer.name}</h1>
              <p className="text-sm text-slate-300 mt-1">
                Track your vehicle&apos;s live repair progress, approve estimates in one tap, and manage bookings.
              </p>
            </div>
            <div className="flex gap-2.5">
              <Link
                href="/appointments"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl shadow-sm transition"
              >
                + Book Appointment
              </Link>
              <Link
                href="/customers"
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-sm font-medium rounded-xl transition"
              >
                + Add Vehicle
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Active Service Jobs</h2>
              {data.customer.jobCards.length === 0 ? (
                <p className="text-sm text-slate-500">No active service jobs.</p>
              ) : (
                <div className="space-y-3">
                  {data.customer.jobCards.map((job) => (
                    <div key={job.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 text-sm">
                          {job.jobNumber} • {job.vehicle.registrationNumber}
                        </span>
                        <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 font-medium">
                          {job.currentStage.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {job.vehicle.make} {job.vehicle.model}
                      </p>
                      <div className="mt-3">
                        <Link
                          href={`/track/${job.trackingToken}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          Open Live Repair Tracker <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-4">My Vehicles</h2>
              <div className="space-y-3">
                {data.customer.vehicles.map((v) => (
                  <div key={v.id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{v.registrationNumber}</div>
                      <div className="text-xs text-slate-500">{v.make} {v.model} ({v.year})</div>
                    </div>
                    <Link href="/appointments" className="text-xs font-semibold text-blue-600 hover:underline">
                      Book Service
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Hero Welcome Banner with subtle decorative wave */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0F1B33] via-[#17294B] to-[#1D3B72] p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <svg className="absolute right-0 top-0 h-full w-64 text-white/5 pointer-events-none" viewBox="0 0 200 100" preserveAspectRatio="none">
              <path d="M0,100 C60,20 140,80 200,0 L200,100 Z" fill="currentColor" />
            </svg>
            <div className="relative z-10">
              <h1 className="text-2xl font-bold tracking-tight">Workshop Operations Overview</h1>
              <p className="text-sm text-slate-300 mt-1">
                Active Role: <span className="font-semibold text-white">{(data.roleView || 'STAFF').replace(/_/g, ' ')}</span> • Real-time bay &amp; workflow telemetry
              </p>
            </div>
            <div className="flex gap-2.5">
              <Link
                href="/jobs"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl shadow-sm transition"
              >
                + New Job Card
              </Link>
              <Link
                href="/appointments"
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-sm font-medium rounded-xl transition"
              >
                Bookings
              </Link>
            </div>
          </div>

          {/* 6-Card Pastel-Tinted Luxury KPI Row */}
          {data.stats && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <KpiCard icon={Car} label="Total Vehicles" value={data.stats.totalVehicles} badge="Fleet" color="blue" />
              <KpiCard icon={Calendar} label="Appointments" value={data.stats.todayAppointments} badge="Scheduled" color="indigo" />
              <KpiCard icon={Wrench} label="In Service" value={data.stats.activeJobs} badge="Active" color="emerald" />
              <KpiCard icon={AlertTriangle} label="Delayed Jobs" value={data.stats.delayedCount} badge="Bay Alert" color="orange" />
              <KpiCard icon={CheckCircle2} label="Awaiting QC" value={data.stats.awaitingInspection} badge="Inspect" color="sky" />
              <KpiCard
                icon={IndianRupee}
                label="Revenue"
                value={`₹${data.stats.totalRevenue.toLocaleString('en-IN')}`}
                badge="Collected"
                color="rose"
              />
            </div>
          )}

          {/* Live Interactive Bay Floor-Plan (Bays 1–6) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Live Workshop Bay Floor-Plan</h2>
                <p className="text-xs text-slate-500">Real-time bay occupancy • Click any bay to manage job</p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium">
                <span className="flex items-center gap-1 text-emerald-700"><span className="w-2 h-2 rounded-full bg-emerald-500" /> On Track</span>
                <span className="flex items-center gap-1 text-red-700"><span className="w-2 h-2 rounded-full bg-red-500" /> Delayed</span>
                <span className="flex items-center gap-1 text-slate-500"><span className="w-2 h-2 rounded-full bg-slate-300" /> Available</span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4', 'Bay 5', 'Bay 6'].map((bayName) => {
                const jobInBay = data.activeBayJobs?.find((j) => j.bayNumber === bayName);
                const isDelayed = jobInBay?.isDelayed;
                return (
                  <Link
                    key={bayName}
                    href="/jobs"
                    className={`p-3.5 rounded-xl border transition flex flex-col justify-between min-h-[104px] ${
                      !jobInBay
                        ? 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                        : isDelayed
                        ? 'bg-red-50/80 border-red-300 hover:border-red-400'
                        : 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{bayName}</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          !jobInBay ? 'bg-slate-300' : isDelayed ? 'bg-red-500' : 'bg-emerald-500'
                        }`}
                      />
                    </div>
                    {jobInBay ? (
                      <div className="mt-2">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {jobInBay.vehicle.registrationNumber}
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          {jobInBay.vehicle.make} {jobInBay.vehicle.model}
                        </div>
                        <div className="text-[10px] font-medium text-blue-700 mt-1 truncate">
                          {jobInBay.currentStage.replace(/_/g, ' ')}
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 mt-4">Available</div>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Middle Row: Performance Chart + Service Workflow Donut + Live Repair Status Dark Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Workshop Performance Smooth Area-Wave Chart */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">Workshop Performance</h2>
                <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">This Month</span>
              </div>
              <svg viewBox="0 0 320 130" className="w-full h-40 overflow-visible">
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
                  </linearGradient>
                  <linearGradient id="srvGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path d="M10,95 C60,40 110,75 160,55 C210,35 260,25 310,45 L310,120 L10,120 Z" fill="url(#revGrad)" />
                <path d="M10,95 C60,40 110,75 160,55 C210,35 260,25 310,45" fill="none" stroke="#2563eb" strokeWidth="2.5" />
                <path d="M10,108 C60,78 110,96 160,82 C210,70 260,85 310,65 L310,120 L10,120 Z" fill="url(#srvGrad)" />
                <path d="M10,108 C60,78 110,96 160,82 C210,70 260,85 310,65" fill="none" stroke="#8b5cf6" strokeWidth="2" />
                {[10, 110, 210, 310].map((x, i) => (
                  <text key={x} x={x} y="128" fontSize="9" fill="#64748b" textAnchor={i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}>
                    Week {i + 1}
                  </text>
                ))}
              </svg>
              <div className="flex items-center justify-center gap-5 mt-2 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> This Month</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-violet-500" /> Last Month</span>
              </div>
            </div>

            {/* Service Workflow Donut */}
            <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between">
              <h2 className="text-sm font-bold text-slate-900">Service Workflow</h2>
              <div className="flex items-center justify-center my-4">
                <div className="relative w-32 h-32 rounded-full border-[12px] border-emerald-500 flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-xl font-bold text-slate-900">
                      {data.stats && data.stats.activeJobs > 0
                        ? `${Math.max(0, Math.round(((data.stats.activeJobs - data.stats.delayedCount) / data.stats.activeJobs) * 100))}%`
                        : '100%'}
                    </div>
                    <div className="text-[11px] text-slate-500">On Track</div>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Active</span>
                  <span className="font-semibold text-slate-900">{data.stats?.activeJobs ?? 0}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500" /> Delayed</span>
                  <span className="font-semibold text-slate-900">{data.stats?.delayedCount ?? 0}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500" /> Awaiting Approval</span>
                  <span className="font-semibold text-slate-900">{data.stats?.awaitingApproval ?? 0}</span>
                </div>
              </div>
            </div>

            {/* Live Repair Status Dark Card */}
            <div className="lg:col-span-4 rounded-2xl bg-[#0F1B33] text-white p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Live Repair Status</h2>
                <Link href="/jobs" className="text-xs text-blue-400 hover:underline flex items-center gap-1">
                  View All <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {featuredJob ? (
                <div className="my-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-slate-400">#{featuredJob.jobNumber}</div>
                      <div className="text-base font-bold">{featuredJob.vehicle.make} {featuredJob.vehicle.model}</div>
                      <div className="text-xs text-slate-400">{featuredJob.vehicle.registrationNumber} • {featuredJob.bayNumber}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {featuredJob.currentStage.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Mini Progress Bar */}
                  <div className="flex items-center gap-1.5">
                    {['Rec', 'Insp', 'Est', 'Rep', 'QC', 'Rdy'].map((step, i) => (
                      <div key={step} className="flex-1 text-center">
                        <div className={`h-1.5 rounded-full mb-1 ${i < 4 ? 'bg-emerald-500' : i === 4 ? 'bg-blue-500' : 'bg-slate-700'}`} />
                        <span className="text-[10px] text-slate-400">{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="my-6 text-xs text-slate-400">All bays are currently clear.</div>
              )}

              <Link
                href="/jobs"
                className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-center text-xs font-semibold transition"
              >
                Open Job Cards Board
              </Link>
            </div>
          </div>

          {/* Bottom Row: Bay-Idle Alerts + Technician Workload + Low Stock */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  Bay-Idle &amp; Delay Alerts
                </h2>
                <Link href="/jobs" className="text-xs text-blue-600 hover:underline font-medium">View All</Link>
              </div>
              {!data.delayedJobs?.length ? (
                <p className="text-sm text-slate-500">No delayed jobs. All bays are on schedule.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.delayedJobs.map((job) => (
                    <div key={job.id} className="p-3.5 rounded-xl bg-red-50/80 border border-red-200/80 flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {job.jobNumber} • {job.vehicle.registrationNumber}
                        </div>
                        <p className="text-xs text-red-800 mt-0.5">
                          {job.delayReason || `Stuck in ${job.currentStage.replace(/_/g, ' ')} > 2 hrs`}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded shrink-0">
                        {job.bayNumber || 'Bay'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Technician Workload &amp; Low Stock</h2>
              <div className="space-y-2.5">
                {data.technicians?.map((tech) => (
                  <div key={tech.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{tech.name}</div>
                      <div className="text-xs text-slate-500">{tech.skillCategory || 'General'}</div>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
                      {tech.assignedJobs.length} Active Jobs
                    </span>
                  </div>
                ))}
              </div>

              {data.lowStockParts && data.lowStockParts.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-amber-800 flex items-center gap-1.5 mb-2">
                    <Package className="w-3.5 h-3.5" /> Low-Stock Parts ({data.lowStockParts.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.lowStockParts.map((p) => (
                      <span key={p.id} className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                        {p.name} ({p.stockQty} left)
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {data.stats && (data.stats.leakageCount ?? 0) > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-rose-800">Revenue Leakage Detector</div>
                      <div className="text-[11px] text-rose-700">
                        {data.stats.leakageCount} item(s) need billing/follow-up (₹{data.stats.pendingReceivables.toLocaleString('en-IN')} pending)
                      </div>
                    </div>
                    <Link href="/billing" className="text-xs font-semibold text-rose-700 hover:underline shrink-0">
                      Review →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  badge,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  badge: string;
  color: string;
}) {
  const cardBg: Record<string, string> = {
    blue: 'bg-gradient-to-br from-blue-50 to-indigo-50/70 border-blue-200/70',
    indigo: 'bg-gradient-to-br from-indigo-50 to-violet-50/70 border-indigo-200/70',
    sky: 'bg-gradient-to-br from-sky-50 to-cyan-50/70 border-sky-200/70',
    orange: 'bg-gradient-to-br from-orange-50 to-amber-50/70 border-orange-200/70',
    emerald: 'bg-gradient-to-br from-emerald-50 to-teal-50/70 border-emerald-200/70',
    rose: 'bg-gradient-to-br from-rose-50 to-pink-50/70 border-rose-200/70',
  };
  const iconBg: Record<string, string> = {
    blue: 'bg-blue-600 text-white shadow-sm',
    indigo: 'bg-indigo-600 text-white shadow-sm',
    sky: 'bg-sky-600 text-white shadow-sm',
    orange: 'bg-orange-500 text-white shadow-sm',
    emerald: 'bg-emerald-600 text-white shadow-sm',
    rose: 'bg-rose-500 text-white shadow-sm',
  };
  const strokeColor: Record<string, string> = {
    blue: '#2563eb',
    indigo: '#4f46e5',
    sky: '#0284c7',
    orange: '#f97316',
    emerald: '#059669',
    rose: '#e11d48',
  };
  return (
    <div className={`relative overflow-hidden rounded-2xl border p-4 shadow-sm flex flex-col justify-between gap-2.5 ${cardBg[color] || cardBg.blue}`}>
      <svg className="absolute right-0 bottom-0 w-24 h-12 opacity-25 pointer-events-none" viewBox="0 0 100 40" preserveAspectRatio="none">
        <path d="M0,35 Q25,10 50,25 T100,8" fill="none" stroke={strokeColor[color] || '#2563eb'} strokeWidth="3" />
      </svg>
      <div className="flex items-center justify-between relative z-10">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconBg[color] || iconBg.blue}`}>
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-[11px] font-semibold text-slate-500 bg-white/80 px-2 py-0.5 rounded-full">{badge}</span>
      </div>
      <div className="relative z-10">
        <div className="text-xl font-bold text-slate-900">{value}</div>
        <div className="text-xs font-medium text-slate-600">{label}</div>
      </div>
    </div>
  );
}
