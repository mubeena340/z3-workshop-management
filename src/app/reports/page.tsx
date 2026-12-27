'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Printer, BarChart3 } from 'lucide-react';

interface ReportData {
  period: string;
  summary: {
    totalJobs: number;
    completedCount: number;
    totalRevenue: number;
    totalBilled: number;
    pendingAmount: number;
  };
  jobs: Array<{
    id: string;
    jobNumber: string;
    currentStage: string;
    actualHours?: number;
    vehicle: { registrationNumber: string; make: string; model: string };
    customer: { name: string };
    technician: { name: string } | null;
    invoice?: { totalAmount: number; paidAmount: number; status: string } | null;
    partRequests?: Array<{ quantity: number; sparePart: { costPrice: number; name: string } }>;
  }>;
  serviceHistory?: Array<{
    id: string;
    jobNumber: string;
    serviceDate: string;
    odometer: number;
    complaints: string;
    workPerformed: string;
    vehicle: { registrationNumber: string; make: string; model: string };
  }>;
}

export default function ReportsPage() {
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('month');
  const [data, setData] = useState<ReportData | null>(null);

  useEffect(() => {
    fetch(`/api/reports?period=${period}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setData);
  }, [period]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-blue-600" /> Workshop Reports
            </h1>
            <p className="text-sm text-slate-500">Printable Day, Week, and Month operational &amp; revenue reports.</p>
          </div>
          <div className="flex items-center gap-2">
            {(['day', 'week', 'month'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                  period === p ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {p} Report
              </button>
            ))}
            <button
              onClick={() => {
                if (!data) return;
                const rows = [
                  ['Job Number', 'Vehicle', 'Customer', 'Technician', 'Stage', 'Billed (INR)'],
                  ...data.jobs.map((j) => [
                    j.jobNumber,
                    `${j.vehicle.registrationNumber} ${j.vehicle.make} ${j.vehicle.model}`,
                    j.customer.name,
                    j.technician?.name || 'Unassigned',
                    j.currentStage,
                    String(j.invoice?.totalAmount || 0),
                  ]),
                ];
                const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `z3-${period}-gstr-report.csv`;
                a.click();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              Export CSV (GSTR-1)
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>

        {!data ? (
          <div className="text-sm text-slate-500">Loading report...</div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500">Total Jobs</div>
                <div className="text-xl font-bold text-slate-900">{data.summary.totalJobs}</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500">Completed / Ready</div>
                <div className="text-xl font-bold text-emerald-600">{data.summary.completedCount}</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500">Revenue Collected</div>
                <div className="text-xl font-bold text-slate-900">
                  ₹{data.summary.totalRevenue.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500">Pending Balance</div>
                <div className="text-xl font-bold text-amber-600">
                  ₹{data.summary.pendingAmount.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="p-4">Job #</th>
                    <th className="p-4">Vehicle</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Technician</th>
                    <th className="p-4">Stage</th>
                    <th className="p-4">Billed</th>
                    <th className="p-4">Parts + Labour Cost</th>
                    <th className="p-4">Gross Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {data.jobs.map((j) => {
                    const billed = j.invoice?.totalAmount || 0;
                    const partsCost = (j.partRequests || []).reduce(
                      (s, pr) => s + pr.quantity * pr.sparePart.costPrice,
                      0
                    );
                    const labourCost = Math.round((j.actualHours || 0) * 500);
                    const totalCost = partsCost + labourCost;
                    const grossProfit = billed - totalCost;
                    const isLoss = billed > 0 && grossProfit < 0;
                    return (
                      <tr key={j.id} className={isLoss ? 'bg-red-50/70' : ''}>
                        <td className="p-4 font-semibold text-slate-900">{j.jobNumber}</td>
                        <td className="p-4">
                          {j.vehicle.registrationNumber} • {j.vehicle.make} {j.vehicle.model}
                        </td>
                        <td className="p-4">{j.customer.name}</td>
                        <td className="p-4">{j.technician?.name || 'Unassigned'}</td>
                        <td className="p-4 text-xs font-medium">{j.currentStage.replace(/_/g, ' ')}</td>
                        <td className="p-4 font-medium">₹{billed.toLocaleString('en-IN')}</td>
                        <td className="p-4 text-xs text-slate-600">
                          ₹{totalCost.toLocaleString('en-IN')} (P: ₹{partsCost} + L: ₹{labourCost})
                        </td>
                        <td className={`p-4 font-bold ${isLoss ? 'text-red-600' : 'text-emerald-700'}`}>
                          {billed > 0 ? `₹${grossProfit.toLocaleString('en-IN')}${isLoss ? ' (LOSS)' : ''}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {data.serviceHistory && data.serviceHistory.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">
                  Completed Service History
                </div>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="p-4">Date</th>
                      <th className="p-4">Job #</th>
                      <th className="p-4">Vehicle</th>
                      <th className="p-4">Odometer</th>
                      <th className="p-4">Work Performed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-700">
                    {data.serviceHistory.map((h) => (
                      <tr key={h.id}>
                        <td className="p-4">{new Date(h.serviceDate).toLocaleDateString('en-IN')}</td>
                        <td className="p-4 font-semibold text-slate-900">{h.jobNumber}</td>
                        <td className="p-4">{h.vehicle.registrationNumber} • {h.vehicle.make} {h.vehicle.model}</td>
                        <td className="p-4">{h.odometer.toLocaleString('en-IN')} km</td>
                        <td className="p-4">{h.workPerformed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
