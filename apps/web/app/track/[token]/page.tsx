"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

type TrackingResponse = {
  id: string;
  garage: { name: string };
  jobCode: string;
  status: string;
  estimate: {
    partsTotal: string;
    labourTotal: string;
    tax: string;
    total: string;
    approvalStatus: string;
  } | null;
  invoice: {
    paymentStatus: string;
    paymentMode: string | null;
    warrantyNotes: string | null;
    invoiceUrl: string | null;
  } | null;
  photos: Array<{ imageUrl: string; stage: string }>;
  statusLogs: Array<{ toStatus: string; createdAt: string; note: string | null }>;
};

export default function TrackPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token;

  const [data, setData] = useState<TrackingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clarification, setClarification] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function loadData() {
    if (!token) return;

    setError(null);
    setIsLoading(true);
    const response = await fetch(`${API_BASE}/dashboard/timeline/${token}`, { cache: "no-store" });

    if (response.status === 404) {
      setError("Invalid tracking link.");
      setData(null);
      setIsLoading(false);
      return;
    }

    if (!response.ok) {
      setError("Failed to load tracking page.");
      setIsLoading(false);
      return;
    }

    const json = (await response.json()) as TrackingResponse;
    setData(json);
    setIsLoading(false);
  }

  useEffect(() => {
    loadData();
  }, [token]);

  async function sendEstimateAction(action: "APPROVED" | "REJECTED" | "NEEDS_CLARIFICATION") {
    if (!data) return;

    setError(null);
    setMessage(null);

    const response = await fetch(`${API_BASE}/estimates/${data.id}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        clarificationNote: action === "NEEDS_CLARIFICATION" ? clarification : undefined,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ message: "Action failed" }));
      setError(err.message ?? "Action failed");
      return;
    }

    setMessage(`Estimate ${action.toLowerCase().replace("_", " ")} recorded.`);
    setClarification("");
    await loadData();
  }

  if (error && !data && !isLoading) {
    return (
      <section>
        <div className="card">
          <h2 className="page-title">Tracking Error</h2>
          <p className="notice error" style={{ marginTop: 12 }}>{error}</p>
        </div>
      </section>
    );
  }

  if (isLoading || !data) {
    return (
      <section>
        <div className="card">
          <div className="state-card loading">Loading repair timeline...</div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="card">
        <h1 className="page-title">{data.garage.name}</h1>
        <p className="page-subtitle">
          Job ID: <strong>{data.jobCode}</strong>
        </p>
        <span className="status-pill">{data.status}</span>
      </div>

      {error ? <p className="notice error" style={{ marginTop: 14 }}>{error}</p> : null}
      {message ? <p className="notice success" style={{ marginTop: 14 }}>{message}</p> : null}

      <section className="card" style={{ marginTop: 14 }}>
        <h2 style={{ marginTop: 0 }}>Repair Timeline</h2>
        <div className="grid">
          {data.statusLogs.map((log, idx) => (
            <div key={`${log.createdAt}-${idx}`} className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <strong>{log.toStatus}</strong>
                {log.note ? <p className="muted" style={{ margin: "4px 0 0" }}>{log.note}</p> : null}
              </div>
              <small className="muted">{new Date(log.createdAt).toLocaleString()}</small>
            </div>
          ))}
          {data.statusLogs.length === 0 ? <div className="state-card">No timeline events yet.</div> : null}
        </div>
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <h2 style={{ marginTop: 0 }}>Estimate</h2>
        {data.estimate ? (
          <div className="grid">
            <p>Parts: INR {data.estimate.partsTotal}</p>
            <p>Labour: INR {data.estimate.labourTotal}</p>
            <p>Tax: INR {data.estimate.tax}</p>
            <p>
              <strong>Total: INR {data.estimate.total}</strong>
            </p>
            <p>Approval Status: {data.estimate.approvalStatus}</p>

            {data.estimate.approvalStatus === "PENDING" ? (
              <>
                <div className="row">
                  <button className="btn primary" onClick={() => sendEstimateAction("APPROVED")}>
                    Approve
                  </button>
                  <button className="btn danger" onClick={() => sendEstimateAction("REJECTED")}>
                    Reject
                  </button>
                </div>
                <label className="field">
                  <span className="field-label">Clarification Note</span>
                  <textarea
                    className="textarea"
                    placeholder="Need clarification? Write your note"
                    value={clarification}
                    onChange={(e) => setClarification(e.target.value)}
                  />
                </label>
                <button className="btn secondary" onClick={() => sendEstimateAction("NEEDS_CLARIFICATION")}>
                  Request Clarification
                </button>
              </>
            ) : null}
          </div>
        ) : (
          <div className="state-card">Estimate not shared yet.</div>
        )}
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <h2 style={{ marginTop: 0 }}>Photos</h2>
        <div className="grid columns-3">
          {data.photos.map((photo, idx) => (
            <figure key={`${photo.imageUrl}-${idx}`} className="card" style={{ margin: 0 }}>
              <img src={photo.imageUrl} alt={`${photo.stage} photo`} style={{ width: "100%", borderRadius: 10 }} />
              <figcaption className="muted" style={{ marginTop: 6, fontSize: 12 }}>{photo.stage}</figcaption>
            </figure>
          ))}
          {data.photos.length === 0 ? <div className="state-card">No photos uploaded yet.</div> : null}
        </div>
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <h2 style={{ marginTop: 0 }}>Invoice</h2>
        {data.invoice ? (
          <div className="grid">
            <p>Payment Status: {data.invoice.paymentStatus}</p>
            <p>Payment Mode: {data.invoice.paymentMode ?? "N/A"}</p>
            <p>Warranty: {data.invoice.warrantyNotes ?? "N/A"}</p>
            {data.invoice.invoiceUrl ? (
              <a href={data.invoice.invoiceUrl} target="_blank" rel="noreferrer" className="btn secondary">
                Download Invoice PDF
              </a>
            ) : null}
          </div>
        ) : (
          <div className="state-card">Invoice will appear when vehicle is ready for pickup.</div>
        )}
      </section>
    </section>
  );
}
