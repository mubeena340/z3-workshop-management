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
          {/* Hero Welcome Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-[#0F1B33] via-[#17294B] to-[#1D3B72] p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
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

          {/* 6-Card KPI Row */}
          {data.stats && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <KpiCard icon={Car} label="Total Vehicles" value={data.stats.totalVehicles} badge="Fleet" color="blue" />
              <KpiCard icon={Calendar} label="Appointments" value={data.stats.todayAppointments} badge="Scheduled" color="indigo" />
              <KpiCard icon={Wrench} label="In Service" value={data.stats.activeJobs} badge="Active" color="sky" />
              <KpiCard icon={AlertTriangle} label="Delayed Jobs" value={data.stats.delayedCount} badge="Bay Alert" color="red" />
              <KpiCard icon={CheckCircle2} label="Awaiting QC" value={data.stats.awaitingInspection} badge="Inspect" color="emerald" />
              <KpiCard
                icon={IndianRupee}
                label="Revenue"
                value={`₹${data.stats.totalRevenue.toLocaleString('en-IN')}`}
                badge="Collected"
                color="amber"
              />
            </div>
          )}

          {/* Middle Row: Performance Chart + Service Workflow Donut + Live Repair Status Dark Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Workshop Performance Bar Chart */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900">Workshop Performance</h2>
                <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">This Month</span>
              </div>
              <div className="h-44 flex items-end justify-between gap-3 pt-4 px-2">
                {[
                  { label: 'Week 1', rev: 55, srv: 45 },
                  { label: 'Week 2', rev: 82, srv: 74 },
                  { label: 'Week 3', rev: 78, srv: 80 },
                  { label: 'Week 4', rev: 70, srv: 68 },
                ].map((w) => (
                  <div key={w.label} className="flex-1 flex flex-col items-center gap-2">
                    <div className="w-full flex items-end justify-center gap-1.5 h-32">
                      <div style={{ height: `${w.rev}%` }} className="w-4 bg-blue-600 rounded-t-md" title="Revenue" />
                      <div style={{ height: `${w.srv}%` }} className="w-4 bg-sky-400 rounded-t-md" title="Services" />
                    </div>
                    <span className="text-[11px] text-slate-500 font-medium">{w.label}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-center gap-5 mt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> Revenue</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-sky-400" /> Services</span>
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
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    sky: 'bg-sky-50 text-sky-600',
    red: 'bg-red-50 text-red-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${colorMap[color] || colorMap.blue}`}>
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-[11px] font-medium text-slate-400">{badge}</span>
      </div>
      <div>
        <div className="text-xl font-bold text-slate-900">{value}</div>
        <div className="text-xs text-slate-500">{label}</div>
      </div>
    </div>
  );
}
