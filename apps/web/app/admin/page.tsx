"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

type Garage = {
  id: string;
  garageCode: string;
  name: string;
  ownerName: string;
  phone: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  subscriptionStatus: string;
  _count: {
    jobCards: number;
    users: number;
  };
};

type Metrics = {
  activeGarages: number;
  activeJobs: number;
  deliveredJobs: number;
};

export default function AdminPage() {
  const [garages, setGarages] = useState<Garage[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadData() {
    try {
      setIsLoading(true);
      const [garagesData, metricsData] = await Promise.all([
        apiFetch<Garage[]>("/admin/garages"),
        apiFetch<Metrics>("/admin/metrics"),
      ]);
      setGarages(garagesData);
      setMetrics(metricsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin panel");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function updateGarageStatus(garageId: string, status: "APPROVED" | "REJECTED" | "SUSPENDED") {
    try {
      setError(null);
      await apiFetch(`/admin/garages/${garageId}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update garage status");
    }
  }

  return (
    <section className="grid">
      <div className="card">
        <h1 className="page-title">Platform Admin</h1>
        <p className="page-subtitle">Approve garages, monitor usage, and enforce account status.</p>
        {error ? <p className="notice error" style={{ marginTop: 12 }}>{error}</p> : null}
      </div>

      <div className="grid columns-3">
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Active Garages</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>{metrics?.activeGarages ?? "-"}</p>
        </div>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Active Jobs</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>{metrics?.activeJobs ?? "-"}</p>
        </div>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Delivered Jobs</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>{metrics?.deliveredJobs ?? "-"}</p>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Garages</h3>
        {isLoading ? <div className="state-card loading">Loading garage list...</div> : null}
        <div className="stack">
          {!isLoading && garages.map((garage) => (
            <div key={garage.id} className="card" style={{ borderStyle: "dashed" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <strong>{garage.name}</strong>
                  <p className="muted" style={{ margin: "4px 0 0" }}>
                    {garage.garageCode} | {garage.ownerName} | {garage.phone}
                  </p>
                  <p className="muted" style={{ margin: "4px 0 0" }}>
                    Status: {garage.status} | Subscription: {garage.subscriptionStatus}
                  </p>
                  <p className="muted" style={{ margin: "4px 0 0" }}>
                    Jobs: {garage._count.jobCards} | Users: {garage._count.users}
                  </p>
                </div>
                <div className="row">
                  <button className="btn primary" onClick={() => updateGarageStatus(garage.id, "APPROVED")}>
                    Approve
                  </button>
                  <button className="btn secondary" onClick={() => updateGarageStatus(garage.id, "REJECTED")}>
                    Reject
                  </button>
                  <button className="btn danger" onClick={() => updateGarageStatus(garage.id, "SUSPENDED")}>
                    Suspend
                  </button>
                </div>
              </div>
            </div>
          ))}
          {!isLoading && garages.length === 0 ? <div className="state-card">No garages found yet.</div> : null}
        </div>
      </div>
    </section>
  );
}
