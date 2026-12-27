'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, Clock, Wrench, AlertCircle, ThumbsUp, ThumbsDown } from 'lucide-react';
import CarDamageMap from '@/components/CarDamageMap';

const STAGES = [
  { key: 'VEHICLE_RECEIVED', label: 'Vehicle Received' },
  { key: 'INITIAL_INSPECTION', label: 'Initial Inspection' },
  { key: 'ESTIMATE_PREPARED', label: 'Estimate Prepared' },
  { key: 'AWAITING_APPROVAL', label: 'Awaiting Approval' },
  { key: 'REPAIR_IN_PROGRESS', label: 'Repair In Progress' },
  { key: 'ADDITIONAL_REPAIR_REQUIRED', label: 'Additional Repair' },
  { key: 'QUALITY_INSPECTION', label: 'Quality Inspection' },
  { key: 'READY_FOR_DELIVERY', label: 'Ready for Delivery' },
  { key: 'VEHICLE_DELIVERED', label: 'Vehicle Delivered' },
];

interface TrackedJob {
  jobNumber: string;
  currentStage: string;
  complaints: string;
  existingDamages: string | null;
  branch: { name: string; city: string; phone: string | null };
  customer: { name: string };
  vehicle: { registrationNumber: string; make: string; model: string; year: number };
  technician: { name: string } | null;
  stageLogs: Array<{ id: string; stage: string; notes: string | null; enteredAt: string }>;
  inspectionItems?: Array<{ id: string; category: string; itemName: string; status: string }>;
  qualityInspections?: Array<{
    id: string;
    checklistOk: boolean;
    roadTestOk: boolean;
    cleanlinessOk: boolean;
    status: string;
    notes: string | null;
    inspectedAt: string;
    inspector: { name: string };
  }>;
  additionalRequests: Array<{
    id: string;
    title: string;
    description: string;
    estimatedCost: number;
    status: string;
  }>;
  estimates: Array<{
    id: string;
    version: number;
    grandTotal: number;
    status: string;
    items: Array<{ id: string; description: string; quantity: number; totalPrice: number }>;
  }>;
}

export default function LiveTrackerPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">Loading live tracker...</div>}>
      <LiveTrackerContent />
    </Suspense>
  );
}

function LiveTrackerContent() {
  const { token } = useParams<{ token: string }>();
  const [job, setJob] = useState<TrackedJob | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    const res = await fetch(`/api/track/${token}`, { cache: 'no-store' });
    if (!res.ok) {
      setError('Tracking link not found.');
      return;
    }
    const data = await res.json();
    setJob(data.job);
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [token]);

  async function handleOneTap(requestId: string, decision: 'APPROVED' | 'REJECTED') {
    setSubmitting(true);
    await fetch(`/api/track/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId, decision }),
    });
    await load();
    setSubmitting(false);
  }

  async function handleEstimateTap(estimateId: string, decision: 'APPROVED' | 'REJECTED') {
    setSubmitting(true);
    await fetch(`/api/track/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estimateId, decision }),
    });
    await load();
    setSubmitting(false);
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-6 rounded-xl border border-slate-200 text-center max-w-md">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
          <p className="text-slate-700 font-medium">{error}</p>
        </div>
      </div>
    );
  }

  if (!job) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">Loading live tracker...</div>;
  }

  const currentIdx = STAGES.findIndex((s) => s.key === job.currentStage);

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  {job.vehicle.make} {job.vehicle.model} ({job.vehicle.registrationNumber})
                </h1>
                <p className="text-xs text-slate-500">
                  Job Card: {job.jobNumber} • {job.branch.name}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
              {job.currentStage.replace(/_/g, ' ')}
            </span>
          </div>
        </div>

        {/* One-Tap Initial Estimate Approval */}
        {job.estimates.filter((e) => e.status === 'SENT').map((est) => (
          <div key={est.id} className="bg-blue-50 border-2 border-blue-300 rounded-2xl p-6 shadow-sm">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-800">
              Estimate Approval Required (v{est.version})
            </span>
            <div className="mt-3 space-y-1.5 text-sm text-slate-700">
              {est.items.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>{item.description} × {item.quantity}</span>
                  <span className="font-medium">₹{item.totalPrice.toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
            <p className="text-base font-bold text-slate-900 mt-3 pt-2 border-t border-blue-200">
              Total (incl. 18% GST): ₹{est.grandTotal.toLocaleString('en-IN')}
            </p>
            <div className="mt-4 flex gap-3">
              <button
                disabled={submitting}
                onClick={() => handleEstimateTap(est.id, 'APPROVED')}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition"
              >
                <ThumbsUp className="w-4 h-4" /> Approve Estimate
              </button>
              <button
                disabled={submitting}
                onClick={() => handleEstimateTap(est.id, 'REJECTED')}
                className="flex-1 py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition"
              >
                <ThumbsDown className="w-4 h-4" /> Decline
              </button>
            </div>
          </div>
        ))}

        {/* One-Tap Additional Repair Approval */}
        {job.additionalRequests.filter((r) => r.status === 'PENDING').map((req) => (
          <div key={req.id} className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  One-Tap Approval Required
                </span>
                <h2 className="text-lg font-bold text-slate-900 mt-1">{req.title}</h2>
                <p className="text-sm text-slate-700 mt-1">{req.description}</p>
                <p className="text-base font-bold text-slate-900 mt-2">
                  Estimated Cost: ₹{req.estimatedCost.toLocaleString('en-IN')}
                </p>
              </div>
            </div>
            <div className="mt-4 flex gap-3">
              <button
                disabled={submitting}
                onClick={() => handleOneTap(req.id, 'APPROVED')}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition"
              >
                <ThumbsUp className="w-4 h-4" /> Approve Repair
              </button>
              <button
                disabled={submitting}
                onClick={() => handleOneTap(req.id, 'REJECTED')}
                className="flex-1 py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition"
              >
                <ThumbsDown className="w-4 h-4" /> Decline
              </button>
            </div>
          </div>
        ))}

        {/* Requested Services & Live Task Checklist */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 mb-2">Service Task Progress</h2>
          {job.inspectionItems && job.inspectionItems.length > 0 ? (
            <div className="space-y-2">
              {job.inspectionItems.map((item) => {
                const done = item.status === 'OK';
                return (
                  <div key={item.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                    <span className={done ? 'font-medium text-emerald-700' : 'text-slate-700'}>
                      {done ? '✓ ' : '⏳ '}
                      {item.itemName}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                      {done ? 'Done' : 'In Progress'}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {job.complaints.split(',').map((item, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200"
                >
                  {item.trim()}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Pre-Service Condition Map */}
        {job.existingDamages && (
          <CarDamageMap
            readOnly
            selectedZones={job.existingDamages.split(',').map((s) => s.trim()).filter(Boolean)}
          />
        )}

        {/* Final QC & Road Test Proof */}
        {job.qualityInspections && job.qualityInspections.length > 0 && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-emerald-900 mb-2">
              Final Quality Inspection &amp; Road Test ({job.qualityInspections[0].status})
            </h2>
            <div className="grid grid-cols-3 gap-2 text-xs text-emerald-800 mb-2">
              <div>Checklist: {job.qualityInspections[0].checklistOk ? '✓ Passed' : '✗ Pending'}</div>
              <div>Road Test: {job.qualityInspections[0].roadTestOk ? '✓ Passed' : '✗ Pending'}</div>
              <div>Cleanliness: {job.qualityInspections[0].cleanlinessOk ? '✓ Passed' : '✗ Pending'}</div>
            </div>
            <div className="text-xs text-emerald-700">
              Verified by <strong>{job.qualityInspections[0].inspector.name}</strong>
              {job.qualityInspections[0].notes ? ` • ${job.qualityInspections[0].notes}` : ''}
            </div>
          </div>
        )}

        {/* Google Review Prompt after Delivery */}
        {job.currentStage === 'VEHICLE_DELIVERED' && (
          <div className="bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Thank you for servicing with us!</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Loved our service? Help other car owners find us by leaving a quick Google Review.
              </p>
            </div>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${job.branch.name} ${job.branch.city} review`)}`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0 text-center transition"
            >
              ⭐ Leave a Google Review
            </a>
          </div>
        )}

        {/* 9-Stage Live Progress */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Live Repair Progress</h2>
          <div className="space-y-3">
            {STAGES.map((s, idx) => {
              const done = idx <= currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <div key={s.key} className="flex items-center gap-3">
                  {done ? (
                    <CheckCircle2 className={`w-5 h-5 shrink-0 ${isCurrent ? 'text-blue-600' : 'text-emerald-600'}`} />
                  ) : (
                    <Clock className="w-5 h-5 shrink-0 text-slate-300" />
                  )}
                  <span className={`text-sm ${isCurrent ? 'font-bold text-blue-700' : done ? 'font-medium text-slate-800' : 'text-slate-400'}`}>
                    {idx + 1}. {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Stage Timeline */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-3">Activity Updates</h2>
          <div className="space-y-2.5">
            {job.stageLogs.map((log) => (
              <div key={log.id} className="text-sm border-l-2 border-blue-200 pl-3 py-1">
                <div className="font-medium text-slate-800">{log.stage.replace(/_/g, ' ')}</div>
                {log.notes && <div className="text-xs text-slate-500">{log.notes}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
