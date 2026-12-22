'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Receipt, IndianRupee } from 'lucide-react';

interface Invoice {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  paidAmount: number;
  status: string;
  issuedAt: string;
  customer: { name: string; phone: string };
  jobCard: { jobNumber: string; vehicle: { registrationNumber: string } };
}

export default function BillingPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  async function load() {
    const res = await fetch('/api/invoices');
    if (res.ok) {
      const d = await res.json();
      setInvoices(d.invoices || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function recordPayment(invoice: Invoice) {
    const balance = invoice.totalAmount - invoice.paidAmount;
    if (balance <= 0) return;
    await fetch('/api/invoices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoiceId: invoice.id, amount: balance, method: 'UPI' }),
    });
    load();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Billing & GST Invoices</h1>
          <p className="text-sm text-slate-500">Manage customer invoices, GST calculations, and payment collections.</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="p-4">Invoice #</th>
                <th className="p-4">Customer & Vehicle</th>
                <th className="p-4">Total (incl. GST)</th>
                <th className="p-4">Paid</th>
                <th className="p-4">Status</th>
                <th className="p-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-500">
                    No invoices generated yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="p-4 font-semibold text-slate-900 flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-blue-600" />
                      {inv.invoiceNumber}
                    </td>
                    <td className="p-4">
                      <div className="font-medium text-slate-900">{inv.customer.name}</div>
                      <div className="text-xs text-slate-500">
                        {inv.jobCard.jobNumber} • {inv.jobCard.vehicle.registrationNumber}
                      </div>
                    </td>
                    <td className="p-4 font-semibold text-slate-900">₹{inv.totalAmount.toLocaleString('en-IN')}</td>
                    <td className="p-4 text-slate-600">₹{inv.paidAmount.toLocaleString('en-IN')}</td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="p-4">
                      {inv.status !== 'PAID' && (
                        <button
                          onClick={() => recordPayment(inv)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                        >
                          <IndianRupee className="w-3.5 h-3.5" /> Collect Full UPI
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
