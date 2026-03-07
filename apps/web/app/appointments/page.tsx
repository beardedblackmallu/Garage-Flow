"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

type Settings = {
  id: string;
  serviceBays: number;
  workingHoursStart: string;
  workingHoursEnd: string;
  maxCarsPerHour: number;
  maxCarsPerDay: number;
};

type VehicleOption = {
  id: string;
  numberPlate: string;
  make: string;
  model: string;
  customer: { name: string; phone: string };
};

type Slot = {
  startTime: string;
  available: boolean;
  overlapLoad: number;
  hourlyLoad: number;
};

type SlotsResponse = {
  date: string;
  dayCount: number;
  dayUtilizationPercent: number;
  slots: Slot[];
};

type Appointment = {
  id: string;
  serviceType: string;
  startTime: string;
  expectedDuration: number;
  status: "SCHEDULED" | "ARRIVED" | "CANCELLED" | "COMPLETED";
  vehicle: {
    numberPlate: string;
    customer: {
      name: string;
      phone: string;
    };
  };
};

const today = new Date().toISOString().slice(0, 10);

export default function AppointmentsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [slots, setSlots] = useState<SlotsResponse | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [date, setDate] = useState(today);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [book, setBook] = useState({
    vehicleId: "",
    serviceType: "Oil Service",
    startTime: "",
    expectedDuration: 60,
    notes: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function loadAll(selectedDate = date) {
    try {
      setError(null);
      const [settingsData, vehiclesData, slotsData, appointmentsData] = await Promise.all([
        apiFetch<Settings>("/appointments/settings"),
        apiFetch<VehicleOption[]>("/vehicles"),
        apiFetch<SlotsResponse>(`/appointments/slots?date=${selectedDate}&durationMinutes=${durationMinutes}`),
        apiFetch<Appointment[]>(`/appointments?date=${selectedDate}`),
      ]);
      setSettings(settingsData);
      setVehicles(vehiclesData);
      setSlots(slotsData);
      setAppointments(appointmentsData);

      if (vehiclesData.length > 0 && !book.vehicleId) {
        setBook((prev) => ({ ...prev, vehicleId: vehiclesData[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load appointment data");
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;

    try {
      setError(null);
      setSuccess(null);
      const updated = await apiFetch<Settings>("/appointments/settings", {
        method: "POST",
        body: JSON.stringify({
          workingHoursStart: settings.workingHoursStart,
          workingHoursEnd: settings.workingHoursEnd,
          maxCarsPerHour: Number(settings.maxCarsPerHour),
          maxCarsPerDay: Number(settings.maxCarsPerDay),
        }),
      });
      setSettings(updated);
      setSuccess("Capacity settings updated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update settings");
    }
  }

  async function refreshSlots(e: FormEvent) {
    e.preventDefault();
    await loadAll(date);
  }

  async function createAppointment(e: FormEvent) {
    e.preventDefault();

    try {
      setError(null);
      setSuccess(null);
      await apiFetch("/appointments", {
        method: "POST",
        body: JSON.stringify({
          vehicleId: book.vehicleId,
          serviceType: book.serviceType,
          startTime: new Date(book.startTime).toISOString(),
          expectedDuration: Number(book.expectedDuration),
          notes: book.notes || undefined,
        }),
      });
      setSuccess("Appointment created.");
      setBook((prev) => ({ ...prev, startTime: "", notes: "" }));
      await loadAll(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create appointment");
    }
  }

  async function updateStatus(appointmentId: string, status: Appointment["status"]) {
    try {
      setError(null);
      setSuccess(null);
      await apiFetch(`/appointments/${appointmentId}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      setSuccess(`Appointment marked ${status}.`);
      await loadAll(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update appointment status");
    }
  }

  return (
    <section className="grid">
      <div className="card">
        <h1 className="page-title">Appointments & Capacity</h1>
        <p className="page-subtitle">Manage slots, capacity utilization, and planned vehicle inflow.</p>
        {error ? <p className="notice error" style={{ marginTop: 12 }}>{error}</p> : null}
        {success ? <p className="notice success" style={{ marginTop: 12 }}>{success}</p> : null}
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={saveSettings}>
          <h3 style={{ marginTop: 0 }}>Capacity Settings</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Working Start (HH:MM)</span>
              <input className="input" placeholder="09:00" value={settings?.workingHoursStart ?? ""} onChange={(e) => setSettings((prev) => (prev ? { ...prev, workingHoursStart: e.target.value } : prev))} />
            </label>
            <label className="field">
              <span className="field-label">Working End (HH:MM)</span>
              <input className="input" placeholder="19:00" value={settings?.workingHoursEnd ?? ""} onChange={(e) => setSettings((prev) => (prev ? { ...prev, workingHoursEnd: e.target.value } : prev))} />
            </label>
            <label className="field">
              <span className="field-label">Max Cars Per Hour</span>
              <input className="input" type="number" min={1} value={settings?.maxCarsPerHour ?? 1} onChange={(e) => setSettings((prev) => (prev ? { ...prev, maxCarsPerHour: Number(e.target.value) } : prev))} />
            </label>
            <label className="field">
              <span className="field-label">Max Cars Per Day</span>
              <input className="input" type="number" min={1} value={settings?.maxCarsPerDay ?? 1} onChange={(e) => setSettings((prev) => (prev ? { ...prev, maxCarsPerDay: Number(e.target.value) } : prev))} />
            </label>
            <p className="muted" style={{ margin: 0 }}>Service Bays: {settings?.serviceBays ?? "-"}</p>
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} type="submit">Save Settings</button>
        </form>

        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={refreshSlots}>
          <h3 style={{ marginTop: 0 }}>Slot Availability</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Date</span>
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Duration (Minutes)</span>
              <input className="input" type="number" min={15} step={15} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
            </label>
            <button type="submit" className="btn secondary">Refresh Slots</button>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            Utilization: {slots?.dayUtilizationPercent ?? "-"}% ({slots?.dayCount ?? "-"} bookings)
          </p>
          <div className="stack" style={{ marginTop: 10, maxHeight: 220, overflow: "auto" }}>
            {slots?.slots.slice(0, 14).map((slot) => (
              <div key={slot.startTime} className="row" style={{ justifyContent: "space-between" }}>
                <span>{new Date(slot.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                <span className={slot.available ? "notice success" : "notice error"} style={{ padding: "2px 8px" }}>
                  {slot.available ? "Available" : "Full"}
                </span>
              </div>
            ))}
            {(slots?.slots.length ?? 0) === 0 ? <div className="state-card">No slots available for selected date.</div> : null}
          </div>
        </form>
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={createAppointment}>
          <h3 style={{ marginTop: 0 }}>Book Appointment</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Vehicle</span>
              <select className="select" value={book.vehicleId} onChange={(e) => setBook((prev) => ({ ...prev, vehicleId: e.target.value }))} required>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.numberPlate} | {v.customer.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Service Type</span>
              <input className="input" placeholder="Oil Service" value={book.serviceType} onChange={(e) => setBook((prev) => ({ ...prev, serviceType: e.target.value }))} required />
            </label>
            <label className="field">
              <span className="field-label">Start Time</span>
              <input className="input" type="datetime-local" value={book.startTime} onChange={(e) => setBook((prev) => ({ ...prev, startTime: e.target.value }))} required />
            </label>
            <label className="field">
              <span className="field-label">Expected Duration (Minutes)</span>
              <input className="input" type="number" min={15} step={15} value={book.expectedDuration} onChange={(e) => setBook((prev) => ({ ...prev, expectedDuration: Number(e.target.value) }))} required />
            </label>
            <label className="field">
              <span className="field-label">Notes</span>
              <textarea className="textarea" placeholder="Optional notes" value={book.notes} onChange={(e) => setBook((prev) => ({ ...prev, notes: e.target.value }))} />
            </label>
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} type="submit" disabled={vehicles.length === 0}>Create Appointment</button>
          {vehicles.length === 0 ? <div className="state-card" style={{ marginTop: 12 }}>No vehicles found. Create job cards first.</div> : null}
        </form>

        <div className="card" style={{ flex: 2, minWidth: 360 }}>
          <h3 style={{ marginTop: 0 }}>Appointments ({date})</h3>
          <div className="stack">
            {appointments.map((apt) => (
              <div key={apt.id} className="card" style={{ borderStyle: "dashed" }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{apt.serviceType}</strong>
                  <span className="status-pill">{apt.status}</span>
                </div>
                <p className="muted" style={{ margin: "6px 0 0" }}>{apt.vehicle.numberPlate} | {apt.vehicle.customer.name} ({apt.vehicle.customer.phone})</p>
                <p className="muted" style={{ margin: "6px 0 0" }}>{new Date(apt.startTime).toLocaleString()} | {apt.expectedDuration} min</p>
                <div className="row" style={{ marginTop: 10 }}>
                  <button className="btn secondary" onClick={() => updateStatus(apt.id, "ARRIVED")}>Mark Arrived</button>
                  <button className="btn primary" onClick={() => updateStatus(apt.id, "COMPLETED")}>Complete</button>
                  <button className="btn danger" onClick={() => updateStatus(apt.id, "CANCELLED")}>Cancel</button>
                </div>
              </div>
            ))}
            {appointments.length === 0 ? <div className="state-card">No appointments for selected date.</div> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
