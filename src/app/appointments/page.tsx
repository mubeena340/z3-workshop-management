'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Calendar, Check, X, Plus } from 'lucide-react';

interface Appointment {
  id: string;
  serviceType: string;
  scheduledDate: string;
  timeSlot: string;
  status: string;
  notes: string | null;
  customer: { name: string; phone: string };
  vehicle: { registrationNumber: string; make: string; model: string };
  branch: { name: string };
}

interface VehicleOption {
  id: string;
  registrationNumber: string;
  make: string;
  model: string;
}

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [showBook, setShowBook] = useState(false);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [vehicleId, setVehicleId] = useState('');
  const [serviceType, setServiceType] = useState('Periodic Service');
  const [scheduledDate, setScheduledDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('10:00 AM - 11:00 AM');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState('');
  const [reminders, setReminders] = useState<Array<{
    id: string;
    dueDate: string;
    dueOdometer: number | null;
    message: string;
    status: string;
    vehicle: { registrationNumber: string; make: string; model: string; customer: { name: string; phone: string } };
  }>>([]);

  async function load() {
    const [apptRes, remRes] = await Promise.all([fetch('/api/appointments'), fetch('/api/reminders')]);
    if (apptRes.ok) {
      const d = await apptRes.json();
      setAppointments(d.appointments || []);
    }
    if (remRes.ok) {
      const r = await remRes.json();
      setReminders(r.reminders || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function openBookModal() {
    setScheduledDate(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
    setShowBook(true);
    const res = await fetch('/api/vehicles');
    if (res.ok) {
      const d = await res.json();
      setVehicles(d.vehicles || []);
      if (d.vehicles?.[0]) setVehicleId(d.vehicles[0].id);
    }
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vehicleId, serviceType, scheduledDate, timeSlot, notes }),
    });
    if (res.ok) {
      setShowBook(false);
      setNotes('');
      setMsg('Appointment booked successfully!');
      load();
    } else {
      const d = await res.json();
      setMsg(d.error || 'Failed to book appointment');
    }
  }

  async function updateStatus(id: string, status: string) {
    await fetch('/api/appointments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    load();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Appointments &amp; Bookings</h1>
            <p className="text-sm text-slate-500">Book service slots, manage confirmations, and track schedules.</p>
          </div>
          <button
            onClick={openBookModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
          >
            <Plus className="w-4 h-4" /> Book Appointment
          </button>
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800 flex justify-between">
            <span>{msg}</span>
            <button onClick={() => setMsg('')} className="text-xs font-semibold">Dismiss</button>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="p-4">Date &amp; Slot</th>
                <th className="p-4">Customer &amp; Vehicle</th>
                <th className="p-4">Service Type</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {appointments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-500">
                    No appointments yet. Click &ldquo;Book Appointment&rdquo; to schedule one.
                  </td>
                </tr>
              ) : (
                appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="p-4">
                      <div className="font-medium text-slate-900 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        {new Date(a.scheduledDate).toLocaleDateString('en-IN')}
                      </div>
                      <div className="text-xs text-slate-500">{a.timeSlot}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-medium text-slate-900">{a.customer.name}</div>
                      <div className="text-xs text-slate-500">
                        {a.vehicle.registrationNumber} • {a.vehicle.make} {a.vehicle.model}
                      </div>
                    </td>
                    <td className="p-4 text-slate-700">{a.serviceType}</td>
                    <td className="p-4">
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                        {a.status}
                      </span>
                    </td>
                    <td className="p-4 flex gap-2">
                      {a.status === 'PENDING' && (
                        <button
                          onClick={() => updateStatus(a.id, 'CONFIRMED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium"
                        >
                          <Check className="w-3 h-3" /> Confirm
                        </button>
                      )}
                      {a.status !== 'CANCELLED' && a.status !== 'COMPLETED' && (
                        <button
                          onClick={() => updateStatus(a.id, 'CANCELLED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-600 text-xs font-medium hover:bg-red-50 hover:text-red-600"
                        >
                          <X className="w-3 h-3" /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Automated Service & Retention Reminders */}
        {reminders.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Automated Service &amp; Retention Reminders</h2>
              <p className="text-xs text-slate-500">Scheduled 6-month / mileage follow-ups with 1-click WhatsApp dispatch.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {reminders.map((r) => (
                <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {r.vehicle.customer.name} • {r.vehicle.registrationNumber}
                    </div>
                    <div className="text-xs text-slate-500">
                      Due: {new Date(r.dueDate).toLocaleDateString('en-IN')}
                      {r.dueOdometer ? ` or ${r.dueOdometer.toLocaleString('en-IN')} km` : ''}
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/${r.vehicle.customer.phone.replace(/\D/g, '')}?text=${encodeURIComponent(r.message)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 shrink-0"
                  >
                    Send WhatsApp
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Book Appointment Modal */}
        {showBook && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Book Service Appointment</h2>
              <form onSubmit={handleBook} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Select Vehicle</label>
                  <select
                    required
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.registrationNumber} - {v.make} {v.model}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Service Type</label>
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option>Periodic Service</option>
                    <option>AC Service</option>
                    <option>Brake &amp; Clutch</option>
                    <option>General Checkup</option>
                    <option>Running Repair</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                    <input
                      type="date"
                      required
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Time Slot</label>
                    <select
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    >
                      <option>09:00 AM - 10:00 AM</option>
                      <option>10:00 AM - 11:00 AM</option>
                      <option>11:30 AM - 12:30 PM</option>
                      <option>02:00 PM - 03:00 PM</option>
                      <option>04:00 PM - 05:00 PM</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any specific issue..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowBook(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700">
                    Confirm Booking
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
