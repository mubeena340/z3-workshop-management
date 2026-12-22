'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Package, ArrowUpRight, ArrowDownRight, Plus } from 'lucide-react';

interface SparePart {
  id: string;
  sku: string;
  name: string;
  category: string;
  stockQty: number;
  minStockQty: number;
  sellingPrice: number;
  unit: string;
}

export default function InventoryPage() {
  const [parts, setParts] = useState<SparePart[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Brakes');
  const [stockQty, setStockQty] = useState('10');
  const [minStockQty, setMinStockQty] = useState('5');
  const [costPrice, setCostPrice] = useState('500');
  const [sellingPrice, setSellingPrice] = useState('750');
  const [unit, setUnit] = useState('pcs');
  const [msg, setMsg] = useState('');

  async function load() {
    const res = await fetch('/api/inventory');
    if (res.ok) {
      const d = await res.json();
      setParts(d.parts || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function adjustStock(sparePartId: string, type: 'IN' | 'OUT') {
    await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'MOVEMENT',
        sparePartId,
        type,
        quantity: 1,
        reason: type === 'IN' ? 'Manual restock' : 'Issued to workshop bay',
      }),
    });
    load();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Inventory &amp; Spare Parts</h1>
            <p className="text-sm text-slate-500">Track stock levels, low-stock alerts, and audit-logged movements.</p>
          </div>
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
          >
            <Plus className="w-4 h-4" /> Add Spare Part
          </button>
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800 flex justify-between">
            <span>{msg}</span>
            <button onClick={() => setMsg('')} className="text-xs font-semibold">Dismiss</button>
          </div>
        )}

        {parts.filter((p) => p.stockQty <= p.minStockQty).length > 0 && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-2">
            <div className="text-sm font-bold text-red-800">
              Low-Stock Purchase Reminder ({parts.filter((p) => p.stockQty <= p.minStockQty).length} items need restocking)
            </div>
            <div className="flex flex-wrap gap-2">
              {parts
                .filter((p) => p.stockQty <= p.minStockQty)
                .map((p) => (
                  <span key={p.id} className="text-xs px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-800 font-medium">
                    {p.name}: <strong>{p.stockQty}</strong> left (Min: {p.minStockQty})
                  </span>
                ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="p-4">SKU & Part Name</th>
                <th className="p-4">Category</th>
                <th className="p-4">Stock</th>
                <th className="p-4">Selling Price</th>
                <th className="p-4">Quick Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {parts.map((p) => {
                const low = p.stockQty <= p.minStockQty;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="p-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <Package className="w-4 h-4 text-blue-600" />
                        {p.name}
                      </div>
                      <div className="text-xs text-slate-500">{p.sku}</div>
                    </td>
                    <td className="p-4 text-slate-600">{p.category}</td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          low ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {p.stockQty} {p.unit} {low ? '(Low)' : ''}
                      </span>
                    </td>
                    <td className="p-4 font-medium text-slate-900">₹{p.sellingPrice.toLocaleString('en-IN')}</td>
                    <td className="p-4 flex gap-2">
                      <button
                        onClick={() => adjustStock(p.id, 'IN')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 text-xs font-medium hover:bg-emerald-50 hover:text-emerald-700"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" /> +1 In
                      </button>
                      <button
                        onClick={() => adjustStock(p.id, 'OUT')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 text-xs font-medium hover:bg-amber-50 hover:text-amber-700"
                      >
                        <ArrowDownRight className="w-3.5 h-3.5" /> -1 Out
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Add Spare Part Modal */}
        {showAdd && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Add New Spare Part</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch('/api/inventory', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      sku,
                      name,
                      category,
                      stockQty: Number(stockQty),
                      minStockQty: Number(minStockQty),
                      costPrice: Number(costPrice),
                      sellingPrice: Number(sellingPrice),
                      unit,
                    }),
                  });
                  if (res.ok) {
                    setShowAdd(false);
                    setSku('');
                    setName('');
                    setMsg('Spare part added!');
                    load();
                  } else {
                    const d = await res.json();
                    setMsg(d.error || 'Failed to add spare part');
                  }
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">SKU</label>
                    <input
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="e.g. SP-FLT-009"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                    <input
                      required
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Part Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Bosch Oil Filter"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Stock Qty</label>
                    <input type="number" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Min Alert</label>
                    <input type="number" value={minStockQty} onChange={(e) => setMinStockQty(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
                    <input value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Cost Price (₹)</label>
                    <input type="number" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Selling Price (₹)</label>
                    <input type="number" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700">
                    Add Spare Part
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
