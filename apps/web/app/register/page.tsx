"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { apiFetch } from "../../lib/api";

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
          <input
            className="input"
            placeholder="Garage Name"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            required
          />
          <input
            className="input"
            placeholder="Owner Name"
            value={form.ownerName}
            onChange={(e) => setForm((prev) => ({ ...prev, ownerName: e.target.value }))}
            required
          />
          <input
            className="input"
            placeholder="Phone (+91...)"
            value={form.phone}
            onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
            required
          />
          <input
            className="input"
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            required
          />
          <input
            className="input"
            type="number"
            min={1}
            placeholder="Service Bays"
            value={form.serviceBays}
            onChange={(e) => setForm((prev) => ({ ...prev, serviceBays: Number(e.target.value) }))}
            required
          />
          <input
            className="input"
            type="number"
            min={1}
            placeholder="Avg cars/day"
            value={form.averageCarsPerDay}
            onChange={(e) => setForm((prev) => ({ ...prev, averageCarsPerDay: Number(e.target.value) }))}
            required
          />
        </div>

        <div className="stack" style={{ marginTop: 12 }}>
          <textarea
            className="textarea"
            placeholder="Address"
            value={form.address}
            onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
            required
          />
          <input
            className="input"
            placeholder="Brands serviced (comma separated)"
            value={brandsInput}
            onChange={(e) => setBrandsInput(e.target.value)}
            required
          />
          <input
            className="input"
            type="password"
            placeholder="Owner Password"
            value={form.adminPassword}
            onChange={(e) => setForm((prev) => ({ ...prev, adminPassword: e.target.value }))}
            required
          />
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
