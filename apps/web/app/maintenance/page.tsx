"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

type Rule = {
  id: string;
  serviceType: string;
  kmInterval: number | null;
  timeIntervalDays: number | null;
  estimatedCostLow: string | null;
  estimatedCostHigh: string | null;
  isActive: boolean;
};

type Reminder = {
  id: string;
  dueDate: string;
  status: "UPCOMING" | "OVERDUE" | "SENT" | "COMPLETED" | "DISMISSED";
  vehicle: {
    numberPlate: string;
    customer: { name: string; phone: string };
  };
  rule: { serviceType: string };
};

export default function MaintenancePage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [ruleForm, setRuleForm] = useState({
    serviceType: "Oil Service",
    kmInterval: 5000,
    timeIntervalDays: 180,
    estimatedCostLow: 1500,
    estimatedCostHigh: 3000,
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function loadAll() {
    try {
      setError(null);
      const [rulesData, remindersData] = await Promise.all([
        apiFetch<Rule[]>("/maintenance/rules"),
        apiFetch<Reminder[]>("/maintenance/reminders"),
      ]);
      setRules(rulesData);
      setReminders(remindersData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load maintenance data");
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function createRule(e: FormEvent) {
    e.preventDefault();
    try {
      setError(null);
      setSuccess(null);
      await apiFetch("/maintenance/rules", {
        method: "POST",
        body: JSON.stringify(ruleForm),
      });
      setSuccess("Maintenance rule created.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create rule");
    }
  }

  async function runDaily() {
    try {
      setError(null);
      setSuccess(null);
      const result = await apiFetch<{ createdCount: number }>("/maintenance/reminders/run-daily", {
        method: "POST",
      });
      setSuccess(`Reminder job completed. Created ${result.createdCount} reminders.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run reminder job");
    }
  }

  async function setReminderStatus(reminderId: string, status: Reminder["status"]) {
    try {
      setError(null);
      setSuccess(null);
      await apiFetch(`/maintenance/reminders/${reminderId}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      setSuccess(`Reminder status updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update reminder status");
    }
  }

  return (
    <section className="grid">
      <div className="card">
        <h1 className="page-title">Preventive Maintenance Engine</h1>
        <p className="page-subtitle">Define maintenance rules and generate upcoming/overdue reminders.</p>
        {error ? <p className="notice error" style={{ marginTop: 12 }}>{error}</p> : null}
        {success ? <p className="notice success" style={{ marginTop: 12 }}>{success}</p> : null}
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={createRule}>
          <h3 style={{ marginTop: 0 }}>Create Rule</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Service Type</span>
              <input className="input" value={ruleForm.serviceType} onChange={(e) => setRuleForm((p) => ({ ...p, serviceType: e.target.value }))} />
            </label>
            <label className="field">
              <span className="field-label">KM Interval</span>
              <input className="input" type="number" value={ruleForm.kmInterval} onChange={(e) => setRuleForm((p) => ({ ...p, kmInterval: Number(e.target.value) }))} />
            </label>
            <label className="field">
              <span className="field-label">Time Interval (Days)</span>
              <input className="input" type="number" value={ruleForm.timeIntervalDays} onChange={(e) => setRuleForm((p) => ({ ...p, timeIntervalDays: Number(e.target.value) }))} />
            </label>
            <div className="row">
              <label className="field" style={{ flex: 1 }}>
                <span className="field-label">Estimated Cost Low</span>
                <input className="input" type="number" value={ruleForm.estimatedCostLow} onChange={(e) => setRuleForm((p) => ({ ...p, estimatedCostLow: Number(e.target.value) }))} />
              </label>
              <label className="field" style={{ flex: 1 }}>
                <span className="field-label">Estimated Cost High</span>
                <input className="input" type="number" value={ruleForm.estimatedCostHigh} onChange={(e) => setRuleForm((p) => ({ ...p, estimatedCostHigh: Number(e.target.value) }))} />
              </label>
            </div>
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} type="submit">Create Rule</button>
        </form>

        <div className="card" style={{ flex: 2, minWidth: 360 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h3 style={{ marginTop: 0 }}>Rules</h3>
            <button className="btn secondary" onClick={runDaily}>Run Daily Reminder Job</button>
          </div>
          <div className="stack">
            {rules.map((rule) => (
              <div key={rule.id} className="card" style={{ borderStyle: "dashed" }}>
                <strong>{rule.serviceType}</strong>
                <p className="muted" style={{ margin: "6px 0 0" }}>
                  Interval: {rule.kmInterval ?? "-"} km / {rule.timeIntervalDays ?? "-"} days | Cost: {rule.estimatedCostLow ?? "-"} - {rule.estimatedCostHigh ?? "-"}
                </p>
              </div>
            ))}
            {rules.length === 0 ? <div className="state-card">No maintenance rules yet.</div> : null}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Reminders</h3>
        <div className="stack">
          {reminders.map((rem) => (
            <div key={rem.id} className="card" style={{ borderStyle: "dashed" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong>{rem.rule.serviceType}</strong>
                <span className="status-pill">{rem.status}</span>
              </div>
              <p className="muted" style={{ margin: "6px 0 0" }}>
                {rem.vehicle.numberPlate} | {rem.vehicle.customer.name} ({rem.vehicle.customer.phone})
              </p>
              <p className="muted" style={{ margin: "6px 0 0" }}>
                Due: {new Date(rem.dueDate).toLocaleDateString()}
              </p>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn secondary" onClick={() => setReminderStatus(rem.id, "SENT")}>Mark Sent</button>
                <button className="btn primary" onClick={() => setReminderStatus(rem.id, "COMPLETED")}>Mark Completed</button>
                <button className="btn danger" onClick={() => setReminderStatus(rem.id, "DISMISSED")}>Dismiss</button>
              </div>
            </div>
          ))}
          {reminders.length === 0 ? <div className="state-card">No reminders generated yet.</div> : null}
        </div>
      </div>
    </section>
  );
}
