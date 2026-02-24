import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <div className="card" style={{ padding: 24 }}>
        <h1 style={{ marginTop: 0 }}>GarageOS MVP</h1>
        <p style={{ color: "#4b6470" }}>
          Digital workflow for garage operations from check-in to delivery.
        </p>
        <div className="row">
          <Link href="/login" className="btn primary">
            Staff Login
          </Link>
          <span style={{ color: "#4b6470", alignSelf: "center" }}>
            Customer tracking opens via tokenized link
          </span>
        </div>
      </div>
    </main>
  );
}
