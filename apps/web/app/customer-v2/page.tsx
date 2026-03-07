"use client";

import { FormEvent, useState } from "react";
import { apiFetch } from "../../lib/api";
import { IN_PHONE_PATTERN, normalizeIndianPhoneInput } from "../../lib/phone";

export default function CustomerV2Page() {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function requestOtp(e: FormEvent) {
    e.preventDefault();
    try {
      setError(null);
      const res = await apiFetch<{ devOtp: string }>("/customer-account/request-otp", {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      setMessage(`OTP sent (dev): ${res.devOtp}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP request failed");
    }
  }

  async function verifyOtp(e: FormEvent) {
    e.preventDefault();
    try {
      setError(null);
      const res = await apiFetch<{ token: string }>("/customer-account/verify-otp", {
        method: "POST",
        body: JSON.stringify({ phone, otp }),
      });
      setToken(res.token);
      setMessage("OTP verified.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP verification failed");
    }
  }

  async function loadDashboard() {
    if (!token) return;
    try {
      setError(null);
      const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";
      const response = await fetch(`${API_BASE}/customer-account/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message ?? "Failed to load customer dashboard");
      setDashboard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load customer dashboard");
    }
  }

  return (
    <section className="grid">
      <div className="card">
        <h1 className="page-title">Customer App v2 (MVP)</h1>
        <p className="page-subtitle">OTP login, multi-vehicle view, upcoming services, and packages.</p>
        {error ? <p className="notice error" style={{ marginTop: 12 }}>{error}</p> : null}
        {message ? <p className="notice success" style={{ marginTop: 12 }}>{message}</p> : null}
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={requestOtp}>
          <h3 style={{ marginTop: 0 }}>Request OTP</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Customer Phone</span>
              <div className="phone-input">
                <span className="phone-prefix">+91</span>
                <input
                  className="input phone-control"
                  placeholder="8248034405"
                  value={phone}
                  onChange={(e) => setPhone(normalizeIndianPhoneInput(e.target.value))}
                  inputMode="numeric"
                  pattern={IN_PHONE_PATTERN}
                  maxLength={10}
                  required
                />
              </div>
            </label>
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} type="submit">Request OTP</button>
        </form>

        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={verifyOtp}>
          <h3 style={{ marginTop: 0 }}>Verify OTP</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">OTP</span>
              <input className="input" placeholder="123456" value={otp} onChange={(e) => setOtp(e.target.value)} required />
            </label>
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} type="submit">Verify OTP</button>
        </form>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3 style={{ marginTop: 0 }}>Customer Dashboard</h3>
          <button className="btn secondary" onClick={loadDashboard} disabled={!token}>Load Dashboard</button>
        </div>
        {!dashboard ? <div className="state-card">No dashboard loaded yet.</div> : (
          <div className="stack">
            <div className="card" style={{ borderStyle: "dashed" }}>
              <strong>{dashboard.customer.name}</strong>
              <p className="muted" style={{ margin: "6px 0 0" }}>{dashboard.customer.phone}</p>
            </div>
            {(dashboard.vehicles ?? []).map((v: any) => (
              <div key={v.id} className="card" style={{ borderStyle: "dashed" }}>
                <strong>{v.numberPlate} ({v.make} {v.model})</strong>
                <p className="muted" style={{ margin: "6px 0 0" }}>Health: {v.healthScore} | Total Spent: INR {v.totalSpent}</p>
                <p className="muted" style={{ margin: "6px 0 0" }}>Upcoming Services: {v.upcomingServices.length}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
