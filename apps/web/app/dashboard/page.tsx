"use client";

import { FormEvent, useEffect, useState } from "react";
import { KpiCard } from "../../components/KpiCard";
import { apiFetch } from "../../lib/api";

type Summary = {
  todayJobs: number;
  pendingApprovals: number;
  inProgress: number;
  delivered: number;
  revenueToday: number;
  revenueMonthToDate: number;
};

type Job = {
  id: string;
  jobCode: string;
  status: string;
  customerIssues: string;
  trackingToken: string;
  vehicle: {
    numberPlate: string;
    make: string;
    model: string;
    customer: {
      name: string;
      phone: string;
    };
  };
  estimate?: {
    approvalStatus: string;
    total: string;
  };
};

const initialCheckin = {
  customerName: "",
  customerPhone: "",
  vehicleNumber: "",
  make: "",
  model: "",
  odometerReading: 0,
  issuesReported: "",
  photos: ["https://example.com/a.jpg", "https://example.com/b.jpg"],
  fuelLevel: "Half",
  accessoriesChecklist: ["Spare Wheel", "Tool Kit"],
};

export default function DashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [checkin, setCheckin] = useState(initialCheckin);

  async function loadData() {
    try {
      const [summaryData, jobsData] = await Promise.all([
        apiFetch<Summary>("/dashboard/summary"),
        apiFetch<Job[]>("/job-cards"),
      ]);
      setSummary(summaryData);
      setJobs(jobsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function submitCheckin(e: FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      await apiFetch("/job-cards/check-in", {
        method: "POST",
        body: JSON.stringify(checkin),
      });
      setCheckin(initialCheckin);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in failed");
    }
  }

  async function updateStatus(jobId: string, toStatus: string) {
    try {
      await apiFetch(`/job-cards/${jobId}/status`, {
        method: "POST",
        body: JSON.stringify({ toStatus }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    }
  }

  return (
    <main>
      <h1>Workshop Dashboard</h1>
      {error ? <p style={{ color: "#bb3e03" }}>{error}</p> : null}

      <div className="grid columns-3">
        <KpiCard label="Today's Jobs" value={summary?.todayJobs ?? "-"} />
        <KpiCard label="Pending Approvals" value={summary?.pendingApprovals ?? "-"} />
        <KpiCard label="In Progress" value={summary?.inProgress ?? "-"} />
        <KpiCard label="Delivered" value={summary?.delivered ?? "-"} />
        <KpiCard label="Revenue Today" value={summary?.revenueToday ?? "-"} />
        <KpiCard label="Revenue MTD" value={summary?.revenueMonthToDate ?? "-"} />
      </div>

      <div className="row" style={{ marginTop: 18, alignItems: "flex-start" }}>
        <form className="card" style={{ flex: 1, minWidth: 320 }} onSubmit={submitCheckin}>
          <h3 style={{ marginTop: 0 }}>Vehicle Check-In</h3>
          <div className="grid">
            <input
              className="input"
              placeholder="Customer Name"
              value={checkin.customerName}
              onChange={(e) => setCheckin((prev) => ({ ...prev, customerName: e.target.value }))}
              required
            />
            <input
              className="input"
              placeholder="Phone"
              value={checkin.customerPhone}
              onChange={(e) => setCheckin((prev) => ({ ...prev, customerPhone: e.target.value }))}
              required
            />
            <input
              className="input"
              placeholder="Vehicle Number"
              value={checkin.vehicleNumber}
              onChange={(e) => setCheckin((prev) => ({ ...prev, vehicleNumber: e.target.value }))}
              required
            />
            <input
              className="input"
              placeholder="Make"
              value={checkin.make}
              onChange={(e) => setCheckin((prev) => ({ ...prev, make: e.target.value }))}
              required
            />
            <input
              className="input"
              placeholder="Model"
              value={checkin.model}
              onChange={(e) => setCheckin((prev) => ({ ...prev, model: e.target.value }))}
              required
            />
            <textarea
              className="textarea"
              placeholder="Issues Reported"
              value={checkin.issuesReported}
              onChange={(e) => setCheckin((prev) => ({ ...prev, issuesReported: e.target.value }))}
              required
            />
          </div>
          <button type="submit" className="btn primary" style={{ marginTop: 10 }}>
            Create Job Card
          </button>
        </form>

        <section className="card" style={{ flex: 2, minWidth: 360 }}>
          <h3 style={{ marginTop: 0 }}>Active Job Cards</h3>
          <div className="grid">
            {jobs.map((job) => (
              <article key={job.id} className="card" style={{ borderStyle: "dashed" }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{job.jobCode}</strong>
                  <span className="status-pill">{job.status}</span>
                </div>
                <p style={{ marginBottom: 6 }}>
                  {job.vehicle.customer.name} - {job.vehicle.numberPlate} ({job.vehicle.make} {job.vehicle.model})
                </p>
                <p style={{ color: "#4b6470", marginTop: 0 }}>{job.customerIssues}</p>
                <div className="row">
                  <button className="btn secondary" onClick={() => updateStatus(job.id, "QC")}>
                    Move to QC
                  </button>
                  <button className="btn secondary" onClick={() => updateStatus(job.id, "READY_FOR_PICKUP")}>
                    Ready for Pickup
                  </button>
                  <button className="btn primary" onClick={() => updateStatus(job.id, "DELIVERED")}>
                    Delivered
                  </button>
                </div>
              </article>
            ))}
            {jobs.length === 0 ? <p>No jobs yet.</p> : null}
          </div>
        </section>
      </div>
    </main>
  );
}
