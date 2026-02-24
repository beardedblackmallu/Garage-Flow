import { notFound } from "next/navigation";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

type TrackingResponse = {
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

async function getData(token: string): Promise<TrackingResponse | null> {
  const response = await fetch(`${API_BASE}/dashboard/timeline/${token}`, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Failed to load tracking page");
  return response.json();
}

export default async function TrackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await getData(token);

  if (!data) {
    notFound();
  }

  return (
    <main>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>{data.garage.name}</h1>
        <p>
          Job ID: <strong>{data.jobCode}</strong>
        </p>
        <span className="status-pill">{data.status}</span>
      </div>

      <section className="card" style={{ marginTop: 14 }}>
        <h2 style={{ marginTop: 0 }}>Repair Timeline</h2>
        <div className="grid">
          {data.statusLogs.map((log, idx) => (
            <div key={`${log.createdAt}-${idx}`} className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <strong>{log.toStatus}</strong>
                {log.note ? <p style={{ margin: "4px 0 0", color: "#4b6470" }}>{log.note}</p> : null}
              </div>
              <small>{new Date(log.createdAt).toLocaleString()}</small>
            </div>
          ))}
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
          </div>
        ) : (
          <p>Estimate not shared yet.</p>
        )}
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <h2 style={{ marginTop: 0 }}>Photos</h2>
        <div className="grid columns-3">
          {data.photos.map((photo, idx) => (
            <figure key={`${photo.imageUrl}-${idx}`} className="card" style={{ margin: 0 }}>
              <img src={photo.imageUrl} alt={`${photo.stage} photo`} style={{ width: "100%", borderRadius: 8 }} />
              <figcaption style={{ marginTop: 6, color: "#4b6470", fontSize: 12 }}>{photo.stage}</figcaption>
            </figure>
          ))}
          {data.photos.length === 0 ? <p>No photos uploaded yet.</p> : null}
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
          <p>Invoice will appear when vehicle is ready for pickup.</p>
        )}
      </section>
    </main>
  );
}
