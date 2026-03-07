"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { IN_PHONE_PATTERN, normalizeIndianPhoneInput } from "../../lib/phone";

type ServicePackage = {
  id: string;
  name: string;
  includedServices: string[];
  validityMonths: number | null;
  validityKm: number | null;
  price: string;
  maxVisits: number;
  isActive: boolean;
};

export default function PackagesPage() {
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pkgForm, setPkgForm] = useState({
    name: "Basic Care",
    includedServicesCsv: "Oil Service, General Checkup",
    validityMonths: 12,
    validityKm: 10000,
    price: 7999,
    maxVisits: 4,
  });
  const [purchaseForm, setPurchaseForm] = useState({
    customerPhone: "",
    packageId: "",
    vehicleId: "",
  });

  async function loadData() {
    try {
      setError(null);
      const data = await apiFetch<ServicePackage[]>("/packages");
      setPackages(data);
      if (data.length > 0 && !purchaseForm.packageId) {
        setPurchaseForm((prev) => ({ ...prev, packageId: data[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load packages");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function createPackage(e: FormEvent) {
    e.preventDefault();
    try {
      setError(null);
      setSuccess(null);
      await apiFetch("/packages", {
        method: "POST",
        body: JSON.stringify({
          name: pkgForm.name,
          includedServices: pkgForm.includedServicesCsv.split(",").map((s) => s.trim()).filter(Boolean),
          validityMonths: Number(pkgForm.validityMonths),
          validityKm: Number(pkgForm.validityKm),
          price: Number(pkgForm.price),
          maxVisits: Number(pkgForm.maxVisits),
        }),
      });
      setSuccess("Service package created.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create package");
    }
  }

  async function purchasePackage(e: FormEvent) {
    e.preventDefault();
    try {
      setError(null);
      setSuccess(null);
      await apiFetch("/packages/purchase", {
        method: "POST",
        body: JSON.stringify({
          customerPhone: purchaseForm.customerPhone,
          packageId: purchaseForm.packageId,
          vehicleId: purchaseForm.vehicleId || undefined,
        }),
      });
      setSuccess("Package purchased successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to purchase package");
    }
  }

  return (
    <section className="grid">
      <div className="card">
        <h1 className="page-title">AMC & Service Packages</h1>
        <p className="page-subtitle">Build recurring revenue with packaged service plans.</p>
        {error ? <p className="notice error" style={{ marginTop: 12 }}>{error}</p> : null}
        {success ? <p className="notice success" style={{ marginTop: 12 }}>{success}</p> : null}
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={createPackage}>
          <h3 style={{ marginTop: 0 }}>Create Package</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Package Name</span>
              <input className="input" value={pkgForm.name} onChange={(e) => setPkgForm((p) => ({ ...p, name: e.target.value }))} />
            </label>
            <label className="field">
              <span className="field-label">Included Services (Comma Separated)</span>
              <input className="input" value={pkgForm.includedServicesCsv} onChange={(e) => setPkgForm((p) => ({ ...p, includedServicesCsv: e.target.value }))} />
            </label>
            <div className="row">
              <label className="field" style={{ flex: 1 }}>
                <span className="field-label">Validity (Months)</span>
                <input className="input" type="number" value={pkgForm.validityMonths} onChange={(e) => setPkgForm((p) => ({ ...p, validityMonths: Number(e.target.value) }))} />
              </label>
              <label className="field" style={{ flex: 1 }}>
                <span className="field-label">Validity (KM)</span>
                <input className="input" type="number" value={pkgForm.validityKm} onChange={(e) => setPkgForm((p) => ({ ...p, validityKm: Number(e.target.value) }))} />
              </label>
            </div>
            <div className="row">
              <label className="field" style={{ flex: 1 }}>
                <span className="field-label">Price (INR)</span>
                <input className="input" type="number" value={pkgForm.price} onChange={(e) => setPkgForm((p) => ({ ...p, price: Number(e.target.value) }))} />
              </label>
              <label className="field" style={{ flex: 1 }}>
                <span className="field-label">Max Visits</span>
                <input className="input" type="number" value={pkgForm.maxVisits} onChange={(e) => setPkgForm((p) => ({ ...p, maxVisits: Number(e.target.value) }))} />
              </label>
            </div>
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} type="submit">Create Package</button>
        </form>

        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={purchasePackage}>
          <h3 style={{ marginTop: 0 }}>Purchase Package</h3>
          <div className="stack">
            <label className="field">
              <span className="field-label">Customer Phone</span>
              <div className="phone-input">
                <span className="phone-prefix">+91</span>
                <input
                  className="input phone-control"
                  placeholder="8248034405"
                  value={purchaseForm.customerPhone}
                  onChange={(e) => setPurchaseForm((p) => ({ ...p, customerPhone: normalizeIndianPhoneInput(e.target.value) }))}
                  inputMode="numeric"
                  pattern={IN_PHONE_PATTERN}
                  maxLength={10}
                  required
                />
              </div>
            </label>
            <label className="field">
              <span className="field-label">Package</span>
              <select className="select" value={purchaseForm.packageId} onChange={(e) => setPurchaseForm((p) => ({ ...p, packageId: e.target.value }))}>
                {packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>{pkg.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Vehicle ID (Optional)</span>
              <input className="input" placeholder="vehicle_uuid" value={purchaseForm.vehicleId} onChange={(e) => setPurchaseForm((p) => ({ ...p, vehicleId: e.target.value }))} />
            </label>
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} type="submit">Purchase</button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Packages</h3>
        <div className="stack">
          {packages.map((pkg) => (
            <div key={pkg.id} className="card" style={{ borderStyle: "dashed" }}>
              <strong>{pkg.name}</strong>
              <p className="muted" style={{ margin: "6px 0 0" }}>
                INR {pkg.price} | Visits: {pkg.maxVisits} | Validity: {pkg.validityMonths ?? "-"} months / {pkg.validityKm ?? "-"} km
              </p>
              <p className="muted" style={{ margin: "6px 0 0" }}>
                Services: {pkg.includedServices.join(", ")}
              </p>
            </div>
          ))}
          {packages.length === 0 ? <div className="state-card">No packages created yet.</div> : null}
        </div>
      </div>
    </section>
  );
}
