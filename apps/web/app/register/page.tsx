"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { apiFetch } from "../../lib/api";
import { IN_PHONE_PATTERN, normalizeIndianPhoneInput } from "../../lib/phone";

type RegisterPayload = {
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  serviceBays: number;
  brandsServiced: string[];
  averageCarsPerDay: number;
  adminPassword: string;
};

type RegisterResponse = {
  garageCode: string;
  trialEndsAt: string;
  credentialDispatch?: {
    attempted: boolean;
    sent: boolean;
    channels: string[];
  };
};

export default function RegisterPage() {
  const [form, setForm] = useState<RegisterPayload>({
    name: "",
    ownerName: "",
    phone: "",
    email: "",
    address: "",
    serviceBays: 1,
    brandsServiced: [],
    averageCarsPerDay: 1,
    adminPassword: "",
  });
  const [brandsInput, setBrandsInput] = useState("");
  const [result, setResult] = useState<RegisterResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);

    try {
      const payload = {
        ...form,
        brandsServiced: brandsInput
          .split(",")
          .map((b) => b.trim())
          .filter(Boolean),
      };

      const data = await apiFetch<RegisterResponse>("/garages/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    }
  }

  return (
    <section className="grid" style={{ maxWidth: 860, margin: "0 auto" }}>
      <div className="card">
        <h2 className="page-title">Register Your Garage</h2>
        <p className="page-subtitle">Create owner access and activate a 30-day trial.</p>
      </div>

      <form className="card" onSubmit={onSubmit}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <label className="field">
            <span className="field-label">Garage Name</span>
            <input
              className="input"
              placeholder="Test Garage"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Owner Name</span>
            <input
              className="input"
              placeholder="Vishnu"
              value={form.ownerName}
              onChange={(e) => setForm((prev) => ({ ...prev, ownerName: e.target.value }))}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Phone</span>
            <div className="phone-input">
              <span className="phone-prefix">+91</span>
              <input
                className="input phone-control"
                placeholder="8248034405"
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: normalizeIndianPhoneInput(e.target.value) }))}
                inputMode="numeric"
                pattern={IN_PHONE_PATTERN}
                maxLength={10}
                required
              />
            </div>
          </label>
          <label className="field">
            <span className="field-label">Email</span>
            <input
              className="input"
              type="email"
              placeholder="owner@garage.com"
              value={form.email}
              onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Service Bays</span>
            <input
              className="input"
              type="number"
              min={1}
              value={form.serviceBays}
              onChange={(e) => setForm((prev) => ({ ...prev, serviceBays: Number(e.target.value) }))}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Average Cars Per Day</span>
            <input
              className="input"
              type="number"
              min={1}
              value={form.averageCarsPerDay}
              onChange={(e) => setForm((prev) => ({ ...prev, averageCarsPerDay: Number(e.target.value) }))}
              required
            />
          </label>
        </div>

        <div className="stack" style={{ marginTop: 12 }}>
          <label className="field">
            <span className="field-label">Address</span>
            <textarea
              className="textarea"
              placeholder="Garage street and area"
              value={form.address}
              onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Brands Serviced</span>
            <input
              className="input"
              placeholder="Honda, Hyundai, Tata"
              value={brandsInput}
              onChange={(e) => setBrandsInput(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Owner Password</span>
            <input
              className="input"
              type="password"
              placeholder="Minimum 6 characters"
              value={form.adminPassword}
              onChange={(e) => setForm((prev) => ({ ...prev, adminPassword: e.target.value }))}
              required
            />
          </label>
        </div>

        {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}
        {result ? (
          <div className="card" style={{ marginTop: 12, background: "hsl(152 69% 41% / 0.08)" }}>
            <p style={{ margin: 0 }}>
              Garage created. Code: <strong>{result.garageCode}</strong>
            </p>
            <p className="muted" style={{ marginTop: 8 }}>
              Trial ends: {new Date(result.trialEndsAt).toLocaleDateString()}
            </p>
            {result.credentialDispatch?.attempted ? (
              <p className="muted" style={{ marginTop: 8 }}>
                Login credentials dispatch: {result.credentialDispatch.sent ? "Sent" : "Failed"}
                {result.credentialDispatch.channels.length
                  ? ` (${result.credentialDispatch.channels.join(", ")})`
                  : ""}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="row" style={{ marginTop: 14 }}>
          <button type="submit" className="btn primary">
            Register Garage
          </button>
          <Link href="/login" className="btn secondary">
            Go to Login
          </Link>
        </div>
      </form>
    </section>
  );
}
