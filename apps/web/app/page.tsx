import Link from "next/link";

export default function HomePage() {
  return (
    <section className="grid">
      <div className="card" style={{ padding: 24 }}>
        <p style={{ margin: 0, color: "hsl(250 84% 46%)", fontWeight: 600 }}>GarageOS MVP</p>
        <h1 className="page-title" style={{ marginTop: 6 }}>
          Workflow, transparency, and delivery in one system.
        </h1>
        <p className="page-subtitle">
          Digitize check-in, estimate approvals, repairs, invoice and customer tracking using a single workflow.
        </p>

        <div className="row" style={{ marginTop: 14 }}>
          <Link href="/register" className="btn primary">
            Register Garage
          </Link>
          <Link href="/login" className="btn secondary">
            Staff Login
          </Link>
        </div>
      </div>
    </section>
  );
}
