"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

type ReportsData = {
  jobsByStatus: Array<{ status: string; _count: { id: number } }>;
  mechanicProductivity: Array<{
    mechanicId: string;
    mechanicName: string;
    deliveredJobs: number;
    totalMinutes: number;
    revenueGenerated?: number;
  }>;
  revenueByDay: Array<{ date: string; revenue: number }>;
  revenueByServiceType: Array<{ serviceType: string; revenue: number }>;
  repeatCustomerPercent: number;
  repeatCustomerTrend: Array<{ month: string; repeatPercent: number }>;
  trackingLinkOpenRate: number;
  averageEstimateApprovalHours: number;
  estimateApprovalTrend: Array<{ date: string; avgHours: number }>;
  photoCompliancePercent: number;
  photoComplianceTrend: Array<{ month: string; compliancePercent: number }>;
  avgTicketSize: number;
  monthlyGrossMarginPercent: number;
  marginReadyJobs: number;
};

export default function ReportsPage() {
  const [data, setData] = useState<ReportsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setIsLoading(true);
        const response = await apiFetch<ReportsData>("/reports/overview");
        setData(response);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load reports");
      } finally {
        setIsLoading(false);
      }
    }

    load();
  }, []);

  return (
    <section className="grid">
      <div className="card">
        <h1 className="page-title">Reports</h1>
        <p className="page-subtitle">Revenue, productivity, compliance, and customer-behavior insights.</p>
        {error ? <p className="notice error" style={{ marginTop: 12 }}>{error}</p> : null}
      </div>

      {isLoading ? <div className="state-card loading">Loading reports and trend data...</div> : null}

      <div className="grid columns-3">
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Repeat Customers</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>{data?.repeatCustomerPercent ?? "-"}%</p>
        </div>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Tracking Link Open Rate</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>{data?.trackingLinkOpenRate ?? "-"}%</p>
        </div>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Photo Compliance</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>{data?.photoCompliancePercent ?? "-"}%</p>
        </div>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Avg Estimate Approval Time</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>{data?.averageEstimateApprovalHours ?? "-"}h</p>
        </div>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Avg Ticket Size</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>INR {data?.avgTicketSize ?? "-"}</p>
        </div>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Monthly Gross Margin</p>
          <p style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 700 }}>{data?.monthlyGrossMarginPercent ?? "-"}%</p>
        </div>
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="card" style={{ flex: 1, minWidth: 320 }}>
          <h3 style={{ marginTop: 0 }}>Revenue by Day</h3>
          <div className="stack">
            {data?.revenueByDay.map((entry) => (
              <div key={entry.date} className="row" style={{ justifyContent: "space-between" }}>
                <span>{entry.date}</span>
                <strong>INR {entry.revenue.toFixed(2)}</strong>
              </div>
            ))}
            {(data?.revenueByDay.length ?? 0) === 0 ? <div className="state-card">No revenue data yet.</div> : null}
          </div>
        </div>

        <div className="card" style={{ flex: 1, minWidth: 320 }}>
          <h3 style={{ marginTop: 0 }}>Revenue by Service Type</h3>
          <div className="stack">
            {data?.revenueByServiceType.map((entry) => (
              <div key={entry.serviceType} className="row" style={{ justifyContent: "space-between" }}>
                <span>{entry.serviceType}</span>
                <strong>INR {entry.revenue.toFixed(2)}</strong>
              </div>
            ))}
            {(data?.revenueByServiceType.length ?? 0) === 0 ? <div className="state-card">No service data yet.</div> : null}
          </div>
        </div>
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="card" style={{ flex: 1, minWidth: 320 }}>
          <h3 style={{ marginTop: 0 }}>Mechanic Productivity (Revenue Aware)</h3>
          <div className="stack">
            {data?.mechanicProductivity.map((mechanic) => (
              <div key={mechanic.mechanicId} className="card" style={{ borderStyle: "dashed" }}>
                <strong>{mechanic.mechanicName}</strong>
                <p className="muted" style={{ margin: "6px 0 0" }}>
                  Jobs Delivered: {mechanic.deliveredJobs} | Time Logged: {mechanic.totalMinutes} min | Revenue: INR {mechanic.revenueGenerated ?? 0}
                </p>
              </div>
            ))}
            {(data?.mechanicProductivity.length ?? 0) === 0 ? <div className="state-card">No mechanic data yet.</div> : null}
          </div>
        </div>

        <div className="card" style={{ flex: 1, minWidth: 320 }}>
          <h3 style={{ marginTop: 0 }}>Repeat Customer Trend</h3>
          <div className="stack">
            {data?.repeatCustomerTrend.map((entry) => (
              <div key={entry.month} className="row" style={{ justifyContent: "space-between" }}>
                <span>{entry.month}</span>
                <strong>{entry.repeatPercent}%</strong>
              </div>
            ))}
            {(data?.repeatCustomerTrend.length ?? 0) === 0 ? <div className="state-card">No trend data yet.</div> : null}
          </div>
        </div>
      </div>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="card" style={{ flex: 1, minWidth: 320 }}>
          <h3 style={{ marginTop: 0 }}>Estimate Approval Trend (Avg Hours)</h3>
          <div className="stack">
            {data?.estimateApprovalTrend.map((entry) => (
              <div key={entry.date} className="row" style={{ justifyContent: "space-between" }}>
                <span>{entry.date}</span>
                <strong>{entry.avgHours}h</strong>
              </div>
            ))}
            {(data?.estimateApprovalTrend.length ?? 0) === 0 ? <div className="state-card">No approval trend data yet.</div> : null}
          </div>
        </div>

        <div className="card" style={{ flex: 1, minWidth: 320 }}>
          <h3 style={{ marginTop: 0 }}>Photo Compliance Trend</h3>
          <div className="stack">
            {data?.photoComplianceTrend.map((entry) => (
              <div key={entry.month} className="row" style={{ justifyContent: "space-between" }}>
                <span>{entry.month}</span>
                <strong>{entry.compliancePercent}%</strong>
              </div>
            ))}
            {(data?.photoComplianceTrend.length ?? 0) === 0 ? <div className="state-card">No compliance trend data yet.</div> : null}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Jobs by Status</h3>
        <div className="row">
          {data?.jobsByStatus.map((item) => (
            <div key={item.status} className="card" style={{ minWidth: 140 }}>
              <p className="muted" style={{ margin: 0 }}>{item.status}</p>
              <p style={{ margin: "6px 0 0", fontWeight: 700, fontSize: 20 }}>{item._count.id}</p>
            </div>
          ))}
          {(data?.jobsByStatus.length ?? 0) === 0 ? <div className="state-card">No job status data yet.</div> : null}
        </div>
      </div>
    </section>
  );
}
