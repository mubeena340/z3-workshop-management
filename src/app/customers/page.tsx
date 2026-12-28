'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Search, AlertTriangle, Car, Plus, Pencil, Trash2 } from 'lucide-react';

interface Vehicle {
  id: string;
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  fuelType: string;
  currentOdometer: number;
  customer: { name: string; phone: string };
  recurringAlerts: string[];
  serviceHistory?: Array<{
    id: string;
    jobNumber: string;
    serviceDate: string;
    odometer: number;
    complaints: string;
    workPerformed: string;
    partsReplaced: string | null;
    totalCost: number;
  }>;
}

export default function CustomersPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [q, setQ] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [regNo, setRegNo] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2023');
  const [fuelType, setFuelType] = useState('Petrol');
  const [odometer, setOdometer] = useState('15000');
  const [msg, setMsg] = useState('');
  const [customersList, setCustomersList] = useState<Array<{ id: string; name: string; phone: string }>>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [roles, setRoles] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [historyVehicle, setHistoryVehicle] = useState<Vehicle | null>(null);

  const can = (mod: string, act: string) =>
    roles.includes('SUPER_ADMIN') || permissions.includes(`${mod}:${act}`);

  // New Customer modal state
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');

  async function load(query = '') {
    const res = await fetch(`/api/vehicles?q=${encodeURIComponent(query)}`);
    if (res.ok) {
      const d = await res.json();
      setVehicles(d.vehicles || []);
    }
  }

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setRoles(d.user.roles || []);
          setPermissions(d.user.permissions || []);
        }
      });
    load();
  }, []);

  async function openAdd() {
    setEditingVehicle(null);
    setRegNo('');
    setMake('');
    setModel('');
    setYear('2023');
    setFuelType('Petrol');
    setOdometer('15000');
    const res = await fetch('/api/customers');
    if (res.ok) {
      const d = await res.json();
      setCustomersList(d.customers || []);
      if (d.customers?.[0]) setSelectedCustomerId(d.customers[0].id);
    }
    setShowModal(true);
  }

  function openEdit(v: Vehicle) {
    setEditingVehicle(v);
    setRegNo(v.registrationNumber);
    setMake(v.make);
    setModel(v.model);
    setYear(String(v.year));
    setFuelType(v.fuelType);
    setOdometer(String(v.currentOdometer));
    setShowModal(true);
  }

  async function handleSaveVehicle(e: React.FormEvent) {
    e.preventDefault();
    if (editingVehicle) {
      const res = await fetch('/api/vehicles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingVehicle.id,
          make,
          model,
          year: Number(year),
          fuelType,
          currentOdometer: Number(odometer),
        }),
      });
      if (res.ok) {
        setShowModal(false);
        setMsg(`Updated ${editingVehicle.registrationNumber}!`);
        load(q);
      } else {
        const d = await res.json();
        setMsg(d.error || 'Failed to update vehicle');
      }
      return;
    }

    const res = await fetch('/api/vehicles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: selectedCustomerId || undefined,
        registrationNumber: regNo,
        make,
        model,
        year: Number(year),
        fuelType,
        currentOdometer: Number(odometer),
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setShowModal(false);
      setMsg(`Vehicle ${d.vehicle.registrationNumber} added!`);
      load(q);
    } else {
      setMsg(d.error || 'Failed to add vehicle');
    }
  }

  async function handleCreateCustomer(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: custName, phone: custPhone, email: custEmail }),
    });
    const d = await res.json();
    if (res.ok) {
      setShowCustomerModal(false);
      setCustName('');
      setCustPhone('');
      setCustEmail('');
      setMsg(`Customer ${d.customer.name} (${d.customer.phone}) created!`);
      load(q);
    } else {
      setMsg(d.error || 'Failed to create customer');
    }
  }

  async function handleDelete(v: Vehicle) {
    const res = await fetch(`/api/vehicles?id=${v.id}`, { method: 'DELETE' });
    if (res.ok) {
      setMsg(`Removed vehicle ${v.registrationNumber}`);
      load(q);
    } else {
      const d = await res.json();
      setMsg(d.error || 'Failed to remove vehicle');
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Customers &amp; Vehicles</h1>
            <p className="text-sm text-slate-500">Searchable vehicle profiles with Repeat-Repair Intelligence.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  load(e.target.value);
                }}
                placeholder="Search reg no, make, model..."
                className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            {can('customers', 'create') && (
              <button
                onClick={() => setShowCustomerModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium rounded-lg shrink-0 transition"
              >
                <Plus className="w-4 h-4" /> New Customer
              </button>
            )}
            <button
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg shrink-0 transition"
            >
              <Plus className="w-4 h-4" /> Add Vehicle
            </button>
          </div>
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800 flex justify-between">
            <span>{msg}</span>
            <button onClick={() => setMsg('')} className="text-xs font-semibold">Dismiss</button>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="p-4">Customer Name</th>
                <th className="p-4">Phone Number</th>
                <th className="p-4">Vehicle Number</th>
                <th className="p-4">Vehicle Type</th>
                <th className="p-4">Year</th>
                <th className="p-4">Fuel</th>
                <th className="p-4">Odometer</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {vehicles.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="p-4 font-semibold text-slate-900">{v.customer.name}</td>
                  <td className="p-4">{v.customer.phone}</td>
                  <td className="p-4 font-semibold text-blue-700">{v.registrationNumber}</td>
                  <td className="p-4">
                    <div>{v.make} {v.model}</div>
                    {v.recurringAlerts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setHistoryVehicle(v)}
                        className="text-[11px] text-amber-700 hover:text-amber-900 underline flex items-center gap-1 mt-0.5 font-medium"
                      >
                        <AlertTriangle className="w-3 h-3" /> Repeat issue flagged (View History)
                      </button>
                    )}
                  </td>
                  <td className="p-4">{v.year}</td>
                  <td className="p-4">{v.fuelType}</td>
                  <td className="p-4 font-medium">{v.currentOdometer.toLocaleString('en-IN')} km</td>
                  <td className="p-4 flex items-center gap-2">
                    <button
                      onClick={() => openEdit(v)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                      title="Edit Vehicle"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(v)}
                      className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                      title="Remove Vehicle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add / Edit Vehicle Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingVehicle ? `Edit Vehicle (${editingVehicle.registrationNumber})` : 'Register New Vehicle'}
              </h2>
              <form onSubmit={handleSaveVehicle} className="space-y-3">
                {!editingVehicle && can('customers', 'create') && customersList.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Customer</label>
                    <div className="flex gap-2">
                      <select
                        value={selectedCustomerId}
                        onChange={(e) => setSelectedCustomerId(e.target.value)}
                        className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                      >
                        {customersList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.phone})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!selectedCustomerId) return;
                          const res = await fetch(`/api/customers?id=${selectedCustomerId}`, { method: 'DELETE' });
                          if (res.ok) {
                            const updatedList = customersList.filter((c) => c.id !== selectedCustomerId);
                            setCustomersList(updatedList);
                            setSelectedCustomerId(updatedList[0]?.id || '');
                            setMsg('Customer permanently deleted!');
                            load(q);
                          }
                        }}
                        className="px-3 py-2 rounded-lg border border-red-200 text-red-600 text-xs font-medium hover:bg-red-50 shrink-0"
                        title="Permanently delete selected customer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
                {!editingVehicle && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Registration Number</label>
                    <input
                      required
                      value={regNo}
                      onChange={(e) => setRegNo(e.target.value)}
                      placeholder="e.g. KA05AB1234"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white placeholder:text-slate-400 uppercase"
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Make</label>
                    <input
                      required
                      value={make}
                      onChange={(e) => setMake(e.target.value)}
                      placeholder="e.g. Honda"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white placeholder:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Model</label>
                    <input
                      required
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder="e.g. City VX"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white placeholder:text-slate-400"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Year</label>
                    <input
                      type="number"
                      required
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Fuel</label>
                    <select
                      value={fuelType}
                      onChange={(e) => setFuelType(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                    >
                      <option>Petrol</option>
                      <option>Diesel</option>
                      <option>CNG</option>
                      <option>Electric</option>
                      <option>Hybrid</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Odometer</label>
                    <input
                      type="number"
                      value={odometer}
                      onChange={(e) => setOdometer(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700">
                    {editingVehicle ? 'Save Changes' : 'Add Vehicle'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* New Customer Modal */}
        {showCustomerModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Register New Customer</h2>
              <form onSubmit={handleCreateCustomer} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="Enter customer name"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp / Phone Number</label>
                  <input
                    required
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="e.g. +91 9876543210"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowCustomerModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700">
                    Create Customer
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Vehicle Repeat-Repair History Modal */}
        {historyVehicle && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Service History — {historyVehicle.registrationNumber}
                </h2>
                <button
                  onClick={() => setHistoryVehicle(null)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Close
                </button>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
                {historyVehicle.recurringAlerts.map((a, i) => (
                  <p key={i} className="text-xs text-amber-900 font-medium">{a}</p>
                ))}
              </div>
              <div className="space-y-3">
                {!historyVehicle.serviceHistory?.length ? (
                  <p className="text-xs text-slate-500">No past service history records found.</p>
                ) : (
                  historyVehicle.serviceHistory.map((h) => (
                    <div key={h.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1">
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>{h.jobNumber} • {new Date(h.serviceDate).toLocaleDateString('en-IN')}</span>
                        <span>{h.odometer.toLocaleString('en-IN')} km</span>
                      </div>
                      <div><strong>Previous Complaint:</strong> {h.complaints}</div>
                      <div><strong>Work Performed:</strong> {h.workPerformed}</div>
                      {h.partsReplaced && <div><strong>Parts Replaced:</strong> {h.partsReplaced}</div>}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
