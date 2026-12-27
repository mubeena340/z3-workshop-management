'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import CarDamageMap from '@/components/CarDamageMap';
import { SERVICE_DEPARTMENTS } from '@/lib/serviceCatalog';
import { Plus, ExternalLink, CheckCircle, AlertTriangle, Wrench, FileText, PlusCircle, Share2, Copy } from 'lucide-react';

interface Job {
  id: string;
  jobNumber: string;
  currentStage: string;
  bayNumber: string | null;
  complaints: string;
  priority: string;
  isDelayed: boolean;
  trackingToken: string;
  customer: { id: string; name: string; phone: string };
  vehicle: { id: string; registrationNumber: string; make: string; model: string };
  technician: { id: string; name: string } | null;
  estimates: Array<{ id: string; grandTotal: number; status: string }>;
  inspectionItems?: Array<{ id: string; category: string; itemName: string; status: string }>;
}

interface CannedJob {
  id: string;
  name: string;
  category: string;
  items: Array<{ itemType: string; name: string; quantity: number; unitPrice: number }>;
}

const STAGES = [
  'VEHICLE_RECEIVED',
  'INITIAL_INSPECTION',
  'ESTIMATE_PREPARED',
  'AWAITING_APPROVAL',
  'REPAIR_IN_PROGRESS',
  'ADDITIONAL_REPAIR_REQUIRED',
  'QUALITY_INSPECTION',
  'READY_FOR_DELIVERY',
  'VEHICLE_DELIVERED',
];

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [stageFilter, setStageFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string; vehicles: Array<{ id: string; registrationNumber: string; make: string; model: string; currentOdometer: number }> }>>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [complaints, setComplaints] = useState('');
  const [odometerIn, setOdometerIn] = useState('40000');
  const [bayNumber, setBayNumber] = useState('Bay 1');
  const [beforePhotos, setBeforePhotos] = useState<Array<{ caption: string; imageUrl: string }>>([]);
  const [damageZones, setDamageZones] = useState<string[]>([]);
  const [technicians, setTechnicians] = useState<Array<{ id: string; name: string; skillCategory: string | null }>>([]);
  const [selectedTechId, setSelectedTechId] = useState('');
  const [selectedDept, setSelectedDept] = useState(SERVICE_DEPARTMENTS[0].name);
  const [selectedSubs, setSelectedSubs] = useState<string[]>([]);
  const [msg, setMsg] = useState('');

  // Canned Jobs Estimate Builder state
  const [estimateJob, setEstimateJob] = useState<Job | null>(null);
  const [cannedJobs, setCannedJobs] = useState<CannedJob[]>([]);
  const [estItems, setEstItems] = useState<Array<{ itemType: string; description: string; quantity: number; unitPrice: number }>>([]);

  // Additional Repair Request state
  const [extraJob, setExtraJob] = useState<Job | null>(null);
  const [extraTitle, setExtraTitle] = useState('');
  const [extraDesc, setExtraDesc] = useState('');
  const [extraCost, setExtraCost] = useState('');

  async function loadJobs() {
    const url = stageFilter ? `/api/jobs?stage=${stageFilter}` : '/api/jobs';
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      setJobs(data.jobs || []);
    }
  }

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setPermissions(d.user.permissions || []);
          setRoles(d.user.roles || []);
        }
      });
  }, []);

  useEffect(() => {
    loadJobs();
    if (typeof window !== 'undefined' && window.location.search.includes('new=1')) {
      openCreateModal();
    }
    const timer = setInterval(loadJobs, 10000);
    return () => clearInterval(timer);
  }, [stageFilter]);

  const can = (mod: string, act: string) =>
    roles.includes('SUPER_ADMIN') || permissions.includes(`${mod}:${act}`);

  async function openCreateModal() {
    setShowCreate(true);
    const [custRes, dashRes] = await Promise.all([fetch('/api/customers'), fetch('/api/dashboard')]);
    if (custRes.ok) {
      const data = await custRes.json();
      setCustomers(data.customers || []);
      if (data.customers?.[0]) {
        setSelectedCustomerId(data.customers[0].id);
        const firstVeh = data.customers[0].vehicles?.[0];
        setSelectedVehicleId(firstVeh?.id || '');
        if (firstVeh) setOdometerIn(String(firstVeh.currentOdometer));
      }
    }
    if (dashRes.ok) {
      const d = await dashRes.json();
      setTechnicians(d.technicians || []);
    }
  }

  async function openEstimateModal(job: Job) {
    setEstimateJob(job);
    const res = await fetch('/api/canned-jobs');
    if (res.ok) {
      const d = await res.json();
      setCannedJobs(d.cannedJobs || []);
      if (d.cannedJobs?.[0]) {
        setEstItems(
          d.cannedJobs[0].items.map((i: { itemType: string; name: string; quantity: number; unitPrice: number }) => ({
            itemType: i.itemType,
            description: i.name,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
          }))
        );
      }
    }
  }

  async function handleSendEstimate(e: React.FormEvent) {
    e.preventDefault();
    if (!estimateJob || estItems.length === 0) return;
    const res = await fetch('/api/estimates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobCardId: estimateJob.id, items: estItems }),
    });
    if (res.ok) {
      setEstimateJob(null);
      setMsg(`Estimate sent to ${estimateJob.customer.name} for ${estimateJob.jobNumber}`);
      loadJobs();
    } else {
      const d = await res.json();
      setMsg(d.error || 'Failed to send estimate');
    }
  }

  async function handleSendExtraRepair(e: React.FormEvent) {
    e.preventDefault();
    if (!extraJob) return;
    const res = await fetch(`/api/jobs/${extraJob.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'ADD_ADDITIONAL_REPAIR',
        title: extraTitle,
        description: extraDesc,
        estimatedCost: Number(extraCost),
      }),
    });
    if (res.ok) {
      setExtraJob(null);
      setExtraTitle('');
      setExtraDesc('');
      setExtraCost('');
      setMsg(`One-tap approval request pushed to ${extraJob.customer.name}'s tracking link!`);
      loadJobs();
    }
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: selectedCustomerId,
        vehicleId: selectedVehicleId,
        complaints,
        odometerIn: Number(odometerIn),
        bayNumber,
        technicianId: selectedTechId || null,
        existingDamages: damageZones.length > 0 ? damageZones.join(', ') : null,
        inspectionItems: selectedSubs.length > 0
          ? selectedSubs.map((s) => ({ category: selectedDept, itemName: s, status: 'ATTENTION' }))
          : undefined,
        photos: beforePhotos.map((p) => ({ stage: 'BEFORE', caption: p.caption, imageUrl: p.imageUrl })),
      }),
    });
    if (res.ok) {
      const created = await res.json();
      setShowCreate(false);
      setComplaints('');
      setBeforePhotos([]);
      setDamageZones([]);
      const trackUrl = `${window.location.origin}/track/${created.job.trackingToken}`;
      setMsg(`Job Card ${created.job.jobNumber} created! Share tracking link: ${trackUrl}`);
      loadJobs();
    } else {
      const d = await res.json();
      setMsg(d.error || 'Failed to create job card');
    }
  }

  async function updateStage(jobId: string, stage: string) {
    const res = await fetch(`/api/jobs/${jobId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_STAGE', stage }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || 'Stage update failed');
    } else {
      setMsg(`Updated stage to ${stage.replace(/_/g, ' ')}`);
      loadJobs();
    }
  }

  async function submitQC(jobId: string, status: 'APPROVED' | 'REJECTED') {
    const res = await fetch(`/api/jobs/${jobId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'QUALITY_INSPECTION',
        status,
        checklistOk: status === 'APPROVED',
        roadTestOk: status === 'APPROVED',
        cleanlinessOk: status === 'APPROVED',
        notes: status === 'APPROVED' ? 'All checks passed' : 'Needs rework',
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || 'QC action failed');
    } else {
      setMsg(`Quality Inspection ${status}`);
      loadJobs();
    }
  }

  const activeCustomer = customers.find((c) => c.id === selectedCustomerId);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {roles.includes('CUSTOMER') ? 'My Service Jobs' : 'Job Cards & 9-Stage Workflow'}
            </h1>
            <p className="text-sm text-slate-500">
              {roles.includes('CUSTOMER')
                ? 'Track your vehicle repair progress and open live tracking links.'
                : 'Manage vehicle intake, canned-job estimates, extra approvals, and quality inspection.'}
            </p>
          </div>
          {can('job_cards', 'create') && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
            >
              <Plus className="w-4 h-4" /> New Job Card
            </button>
          )}
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800 flex justify-between">
            <span>{msg}</span>
            <button onClick={() => setMsg('')} className="text-xs font-semibold">Dismiss</button>
          </div>
        )}

        {/* Stage Filter (Staff Only) */}
        {!roles.includes('CUSTOMER') && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            <button
              onClick={() => setStageFilter('')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                stageFilter === '' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              All Stages
            </button>
            {STAGES.map((s) => (
              <button
                key={s}
                onClick={() => setStageFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  stageFilter === s ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {s.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}

        {/* Jobs Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="p-4">Job Card</th>
                <th className="p-4">Vehicle &amp; Customer</th>
                <th className="p-4">Stage</th>
                <th className="p-4">Technician / Bay</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {jobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50/70">
                  <td className="p-4">
                    <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-blue-600" />
                      {job.jobNumber}
                    </div>
                    {job.isDelayed && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-red-700 bg-red-50 px-2 py-0.5 rounded mt-1">
                        <AlertTriangle className="w-3 h-3" /> Delayed
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="font-medium text-slate-900">
                      {job.vehicle.registrationNumber} • {job.vehicle.make} {job.vehicle.model}
                    </div>
                    <div className="text-xs text-slate-500">{job.customer.name} ({job.customer.phone})</div>
                    <div className="text-xs text-blue-700 font-medium mt-0.5">{job.complaints}</div>
                  </td>
                  <td className="p-4">
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                      {job.currentStage.replace(/_/g, ' ')}
                    </span>
                    {job.inspectionItems && job.inspectionItems.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {job.inspectionItems.map((item) => {
                          const done = item.status === 'OK';
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={async () => {
                                await fetch(`/api/jobs/${job.id}`, {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ action: 'TOGGLE_TASK', itemId: item.id }),
                                });
                                loadJobs();
                              }}
                              className={`px-2 py-0.5 rounded text-[11px] font-medium border transition ${
                                done
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 line-through'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50'
                              }`}
                              title="Click to toggle task completion"
                            >
                              {done ? '✓ ' : '○ '}
                              {item.itemName}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td className="p-4 text-xs text-slate-600">
                    <div>{job.technician?.name || 'Unassigned'}</div>
                    <div className="text-slate-400">{job.bayNumber || 'No Bay'}</div>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/track/${job.trackingToken}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Tracker <ExternalLink className="w-3 h-3" />
                      </Link>
                      {!roles.includes('CUSTOMER') && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const url = `${window.location.origin}/track/${job.trackingToken}`;
                              navigator.clipboard.writeText(url);
                              setMsg(`Copied tracking link for ${job.jobNumber}: ${url}`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            title="Copy Tracking Link"
                          >
                            <Copy className="w-3 h-3" /> Copy
                          </button>
                          <a
                            href={`https://wa.me/${job.customer.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                              `Hi ${job.customer.name}, track your ${job.vehicle.make} ${job.vehicle.model} (${job.vehicle.registrationNumber}) live repair status here: ${typeof window !== 'undefined' ? window.location.origin : ''}/track/${job.trackingToken}`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                          >
                            <Share2 className="w-3 h-3" /> WhatsApp
                          </a>
                        </>
                      )}
                      {can('estimates', 'create') && (
                        <button
                          onClick={() => openEstimateModal(job)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100"
                        >
                          <FileText className="w-3 h-3" /> Estimate
                        </button>
                      )}
                      {!roles.includes('CUSTOMER') && (
                        <button
                          onClick={() => setExtraJob(job)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-200 bg-amber-50 text-amber-800 text-xs font-medium hover:bg-amber-100"
                        >
                          <PlusCircle className="w-3 h-3" /> Extra Repair
                        </button>
                      )}
                      {job.currentStage === 'QUALITY_INSPECTION' && can('quality_inspection', 'approve') ? (
                        <>
                          <button
                            onClick={() => submitQC(job.id, 'APPROVED')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                          >
                            <CheckCircle className="w-3 h-3" /> QC Pass
                          </button>
                          <button
                            onClick={() => submitQC(job.id, 'REJECTED')}
                            className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700"
                          >
                            QC Reject
                          </button>
                        </>
                      ) : !roles.includes('CUSTOMER') ? (
                        <select
                          value={job.currentStage}
                          onChange={(e) => updateStage(job.id, e.target.value)}
                          className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                          ))}
                        </select>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Create Job Card Modal */}
        {showCreate && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Create Digital Job Card</h2>
              <form onSubmit={handleCreateJob} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Customer</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => {
                      setSelectedCustomerId(e.target.value);
                      const c = customers.find((x) => x.id === e.target.value);
                      const firstVeh = c?.vehicles?.[0];
                      setSelectedVehicleId(firstVeh?.id || '');
                      if (firstVeh) setOdometerIn(String(firstVeh.currentOdometer));
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vehicle</label>
                  <select
                    value={selectedVehicleId}
                    onChange={(e) => {
                      setSelectedVehicleId(e.target.value);
                      const v = activeCustomer?.vehicles.find((x) => x.id === e.target.value);
                      if (v) setOdometerIn(String(v.currentOdometer));
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    {activeCustomer?.vehicles.length === 0 ? (
                      <option value="">-- No vehicles registered for this customer --</option>
                    ) : (
                      activeCustomer?.vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.registrationNumber} - {v.make} {v.model}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Odometer (km)</label>
                    <input
                      type="number"
                      value={odometerIn}
                      onChange={(e) => setOdometerIn(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Service Bay</label>
                    <input
                      type="text"
                      value={bayNumber}
                      onChange={(e) => setBayNumber(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assign Specialist / Team Head
                  </label>
                  <select
                    value={selectedTechId}
                    onChange={(e) => setSelectedTechId(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">-- Assign Later (Workshop Manager) --</option>
                    {technicians.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.skillCategory || 'General'})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Service Department</label>
                  <select
                    value={selectedDept}
                    onChange={(e) => setSelectedDept(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mb-2"
                  >
                    {SERVICE_DEPARTMENTS.map((d) => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {SERVICE_DEPARTMENTS.find((d) => d.name === selectedDept)?.subServices.map((sub) => {
                      const active = selectedSubs.includes(sub);
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? selectedSubs.filter((s) => s !== sub)
                              : [...selectedSubs, sub];
                            setSelectedSubs(next);
                            setComplaints(next.join(', '));
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">Selected Services / Complaints</label>
                    <div className="flex gap-1.5">
                      {(['en-IN', 'ta-IN'] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => {
                            const SR = (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void }; webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).SpeechRecognition ||
                              (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).webkitSpeechRecognition;
                            if (!SR) {
                              setMsg('Voice input requires Chrome or Edge.');
                              return;
                            }
                            const rec = new SR();
                            rec.lang = lang;
                            rec.onresult = (ev) => {
                              const text = ev.results[0][0].transcript;
                              setComplaints((prev) => (prev ? `${prev}, ${text}` : text));
                            };
                            rec.start();
                          }}
                          className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700"
                        >
                          🎤 {lang === 'en-IN' ? 'Voice (EN)' : 'Voice (தமிழ்)'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    required
                    rows={2}
                    value={complaints}
                    onChange={(e) => setComplaints(e.target.value)}
                    placeholder="Tap sub-services above or type custom issues..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <CarDamageMap
                  selectedZones={damageZones}
                  onToggleZone={(zone) =>
                    setDamageZones((prev) =>
                      prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone]
                    )
                  }
                />
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Before-Service Vehicle Photos (Any number of angles)
                  </label>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      files.forEach((file) => {
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setBeforePhotos((prev) => [
                              ...prev,
                              { caption: file.name, imageUrl: reader.result as string },
                            ]);
                          }
                        };
                        reader.readAsDataURL(file);
                      });
                    }}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
                  />
                  {beforePhotos.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {beforePhotos.map((p, idx) => (
                        <img
                          key={idx}
                          src={p.imageUrl}
                          alt={p.caption}
                          className="w-14 h-14 object-cover rounded-lg border border-slate-200"
                        />
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700">
                    Create Job Card
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Instant Canned Jobs Estimate Builder Modal */}
        {estimateJob && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                Instant Canned-Jobs Estimate ({estimateJob.jobNumber})
              </h2>
              <form onSubmit={handleSendEstimate} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Select Preset Package</label>
                  <select
                    onChange={(e) => {
                      const cj = cannedJobs.find((c) => c.id === e.target.value);
                      if (cj) {
                        setEstItems(
                          cj.items.map((i) => ({
                            itemType: i.itemType,
                            description: i.name,
                            quantity: i.quantity,
                            unitPrice: i.unitPrice,
                          }))
                        );
                      }
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    {cannedJobs.map((cj) => (
                      <option key={cj.id} value={cj.id}>{cj.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {estItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                      <input
                        value={item.description}
                        onChange={(e) => {
                          const next = [...estItems];
                          next[idx].description = e.target.value;
                          setEstItems(next);
                        }}
                        className="col-span-7 border border-slate-300 rounded px-2 py-1.5"
                      />
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => {
                          const next = [...estItems];
                          next[idx].quantity = Number(e.target.value);
                          setEstItems(next);
                        }}
                        className="col-span-2 border border-slate-300 rounded px-2 py-1.5"
                      />
                      <input
                        type="number"
                        value={item.unitPrice}
                        onChange={(e) => {
                          const next = [...estItems];
                          next[idx].unitPrice = Number(e.target.value);
                          setEstItems(next);
                        }}
                        className="col-span-3 border border-slate-300 rounded px-2 py-1.5"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-sm font-semibold">
                  <span>Estimated Total (+18% GST)</span>
                  <span>
                    ₹{(estItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0) * 1.18).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setEstimateJob(null)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700">
                    Dispatch Estimate
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Additional Repair Request Modal */}
        {extraJob && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                Request One-Tap Approval ({extraJob.jobNumber})
              </h2>
              <form onSubmit={handleSendExtraRepair} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Issue Title</label>
                  <input
                    required
                    value={extraTitle}
                    onChange={(e) => setExtraTitle(e.target.value)}
                    placeholder="e.g. Worn Front Brake Pads"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Inspection Justification</label>
                  <textarea
                    required
                    rows={3}
                    value={extraDesc}
                    onChange={(e) => setExtraDesc(e.target.value)}
                    placeholder="Explain why this extra repair is needed..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Extra Cost (₹)</label>
                  <input
                    required
                    type="number"
                    value={extraCost}
                    onChange={(e) => setExtraCost(e.target.value)}
                    placeholder="2950"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setExtraJob(null)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-amber-600 text-white font-medium rounded-lg hover:bg-amber-700">
                    Push to Customer Link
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
