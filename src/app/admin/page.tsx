'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Shield, Users, FileText, Plus } from 'lucide-react';

interface AdminData {
  users: Array<{
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    branch: { name: string } | null;
    userRoles: Array<{ role: { name: string; displayName: string } }>;
  }>;
  roles: Array<{
    id: string;
    name: string;
    displayName: string;
    description: string | null;
    _count: { rolePermissions: number };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entity: string;
    details: string | null;
    createdAt: string;
    user: { name: string; email: string } | null;
  }>;
  stageAccountability?: Array<{
    name: string;
    email: string;
    stagesCompleted: number;
  }>;
}

export default function AdminPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empPassword, setEmpPassword] = useState('password123');
  const [empRole, setEmpRole] = useState('TECHNICIAN');
  const [empSkill, setEmpSkill] = useState('Engine & Brakes');
  const [msg, setMsg] = useState('');
  const [appName, setAppName] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [customFields, setCustomFields] = useState<Array<{ id: string; module: string; label: string; fieldType: string }>>([]);
  const [cfModule, setCfModule] = useState('JobCard');
  const [cfLabel, setCfLabel] = useState('');
  const [cfType, setCfType] = useState('text');

  function load() {
    fetch('/api/admin')
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(console.error);
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.workshop) {
          setAppName(d.workshop.name || '');
          setAppPhone(d.workshop.phone || '');
        }
      });
    fetch('/api/custom-fields')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.fields) setCustomFields(d.fields);
      });
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: empName,
        email: empEmail,
        password: empPassword,
        roleName: empRole,
        skillCategory: empSkill,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setShowAddEmp(false);
      setEmpName('');
      setEmpEmail('');
      setMsg(`Employee ${d.user.name} added!`);
      load();
    } else {
      setMsg(d.error || 'Failed to add employee');
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Employees, Payroll &amp; RBAC</h1>
            <p className="text-sm text-slate-500">Add staff, monitor attendance/payroll, stage accountability, and audit logs.</p>
          </div>
          <button
            onClick={() => setShowAddEmp(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
          >
            <Plus className="w-4 h-4" /> Add Employee
          </button>
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800 flex justify-between">
            <span>{msg}</span>
            <button onClick={() => setMsg('')} className="text-xs font-semibold">Dismiss</button>
          </div>
        )}

        {!data ? (
          <div className="text-sm text-slate-500">Loading admin data...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* White-Label / LCNC App Branding */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                White-Label &amp; LCNC App Settings
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Customize the application/workshop name and contact details without touching code.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch('/api/settings', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: appName, phone: appPhone }),
                  });
                  if (res.ok) {
                    setMsg('White-label settings saved! Refresh to see updated branding.');
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Application / Workshop Name</label>
                  <input
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Workshop Phone</label>
                  <input
                    value={appPhone}
                    onChange={(e) => setAppPhone(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition"
                >
                  Save Branding
                </button>
              </form>
            </div>

            {/* Universal LCNC Custom Fields Builder */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Universal LCNC Custom Fields Builder
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Add or remove custom fields across any module (Job Cards, Customers, Vehicles, Appointments, Inventory, Invoices).
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch('/api/custom-fields', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ module: cfModule, label: cfLabel, fieldType: cfType }),
                  });
                  if (res.ok) {
                    setCfLabel('');
                    setMsg(`Added custom field "${cfLabel}" to ${cfModule}`);
                    load();
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end mb-4"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Module</label>
                  <select
                    value={cfModule}
                    onChange={(e) => setCfModule(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="JobCard">Job Card</option>
                    <option value="Customer">Customer</option>
                    <option value="Vehicle">Vehicle</option>
                    <option value="Appointment">Appointment</option>
                    <option value="SparePart">Inventory / Spare Part</option>
                    <option value="Invoice">Invoice / Billing</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Field Label</label>
                  <input
                    required
                    value={cfLabel}
                    onChange={(e) => setCfLabel(e.target.value)}
                    placeholder="e.g. Insurance Policy #"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={cfType}
                    onChange={(e) => setCfType(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="text">Text</option>
                    <option value="number">Number</option>
                    <option value="date">Date</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
                >
                  + Add Field
                </button>
              </form>

              {customFields.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {customFields.map((f) => (
                    <div
                      key={f.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <span className="font-semibold text-blue-700">{f.module}:</span>
                      <span className="text-slate-800">{f.label} ({f.fieldType})</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/custom-fields?id=${f.id}`, { method: 'DELETE' });
                          load();
                        }}
                        className="text-red-600 hover:text-red-800 font-bold ml-1"
                        title="Remove Field"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Roles */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-4">
                <Shield className="w-4 h-4 text-blue-600" /> 9-Role Permission Matrix (Editable)
              </h2>
              <div className="space-y-2.5">
                {data.roles.map((r) => (
                  <div key={r.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-slate-900">{r.displayName}</div>
                      <div className="text-xs text-slate-500">{r.description}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextName = window.prompt(`Rename role "${r.displayName}" to:`, r.displayName);
                        if (nextName && nextName.trim() && nextName !== r.displayName) {
                          const res = await fetch('/api/admin', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ roleId: r.id, displayName: nextName.trim() }),
                          });
                          if (res.ok) {
                            setMsg(`Renamed role to "${nextName.trim()}"`);
                            load();
                          }
                        }
                      }}
                      className="px-2.5 py-1 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0"
                    >
                      Rename
                    </button>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 shrink-0">
                      {r._count.rolePermissions} perms
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Audit Logs */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-4">
                <FileText className="w-4 h-4 text-blue-600" /> Recent Audit Logs
              </h2>
              <div className="space-y-2.5 max-h-[480px] overflow-y-auto">
                {data.auditLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{log.action}</span>
                      <span className="text-slate-400">{new Date(log.createdAt).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="text-slate-600 mt-0.5">{log.details}</div>
                    <div className="text-slate-400 mt-0.5">By: {log.user?.email || 'System'}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Employee Stage Accountability */}
            {data.stageAccountability && (
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6">
                <h2 className="text-base font-semibold text-slate-900 mb-4">
                  Employee Stage Accountability (Completed Stages)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {data.stageAccountability.map((emp) => (
                    <div key={emp.email} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{emp.name}</div>
                        <div className="text-xs text-slate-500">{emp.email}</div>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-600 text-white">
                        {emp.stagesCompleted} stages
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Staff, Attendance & Payroll */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-4">
                <Users className="w-4 h-4 text-blue-600" /> Staff, Attendance &amp; Payroll
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2 pr-4">Branch</th>
                      <th className="py-2 pr-4">Attendance</th>
                      <th className="py-2 pr-4">Est. Monthly Pay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.users
                      .filter((u) => u.userRoles[0]?.role?.name !== 'CUSTOMER')
                      .map((u) => {
                        const roleName = u.userRoles[0]?.role?.name || '';
                        const basePay =
                          roleName === 'SUPER_ADMIN' ? 65000 :
                          roleName === 'WORKSHOP_ADMIN' ? 45000 :
                          roleName === 'WORKSHOP_MANAGER' ? 38000 :
                          roleName === 'SERVICE_ADVISOR' ? 28000 :
                          roleName === 'TECHNICIAN' ? 24000 :
                          roleName === 'QUALITY_INSPECTOR' ? 26000 :
                          roleName === 'INVENTORY_MANAGER' ? 25000 :
                          roleName === 'ACCOUNTANT' ? 30000 : 0;
                        return (
                          <tr key={u.id}>
                            <td className="py-2.5 pr-4 font-medium text-slate-900">
                              <div className="flex items-center gap-2">
                                <span>{u.name}</span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const nextName = window.prompt(`Edit name for ${u.name}:`, u.name);
                                    if (nextName && nextName.trim() && nextName.trim() !== u.name) {
                                      const res = await fetch('/api/admin', {
                                        method: 'PATCH',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ userId: u.id, name: nextName.trim() }),
                                      });
                                      if (res.ok) {
                                        setMsg(`Updated name to "${nextName.trim()}"`);
                                        load();
                                      }
                                    }
                                  }}
                                  className="text-[11px] px-2 py-0.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  Edit
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 pr-4 text-slate-600">{u.email}</td>
                            <td className="py-2.5 pr-4">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                                {u.userRoles.map((ur) => ur.role.displayName).join(', ')}
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 text-slate-500">{u.branch?.name || 'All Branches'}</td>
                            <td className="py-2.5 pr-4">
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                                {u.isActive ? 'Present' : 'Inactive'}
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 font-medium text-slate-800">
                              ₹{basePay.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Customer Accounts (Separate from Staff) */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-4">
                <Users className="w-4 h-4 text-emerald-600" /> Customer Accounts
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4">Customer Name</th>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Branch</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.users
                      .filter((u) => u.userRoles[0]?.role?.name === 'CUSTOMER')
                      .map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-4 font-medium text-slate-900">{u.name}</td>
                          <td className="py-2.5 pr-4 text-slate-600">{u.email}</td>
                          <td className="py-2.5 pr-4 text-slate-500">{u.branch?.name || 'Main Branch'}</td>
                          <td className="py-2.5 pr-4">
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                              Active Customer
                            </span>
                          </td>
                          <td className="py-2.5 pr-4">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch(`/api/customers?id=${u.id}`, { method: 'DELETE' });
                                if (res.ok) {
                                  setMsg(`Removed customer ${u.name}`);
                                  load();
                                }
                              }}
                              className="text-xs px-2.5 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Add Employee Modal */}
        {showAddEmp && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Add New Employee</h2>
              <form onSubmit={handleAddEmployee} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="Employee name"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    placeholder="employee@z3.in"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={empPassword}
                    onChange={(e) => setEmpPassword(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                    <select
                      value={empRole}
                      onChange={(e) => setEmpRole(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    >
                      <option value="TECHNICIAN">Technician</option>
                      <option value="SERVICE_ADVISOR">Service Advisor</option>
                      <option value="WORKSHOP_MANAGER">Workshop Manager</option>
                      <option value="QUALITY_INSPECTOR">Quality Inspector</option>
                      <option value="INVENTORY_MANAGER">Inventory Manager</option>
                      <option value="ACCOUNTANT">Accountant</option>
                      <option value="WORKSHOP_ADMIN">Workshop Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Skill / Specialty</label>
                    <input
                      value={empSkill}
                      onChange={(e) => setEmpSkill(e.target.value)}
                      placeholder="e.g. Engine & Brakes"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAddEmp(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700">
                    Add Employee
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
