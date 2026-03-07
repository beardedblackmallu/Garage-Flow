"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function HomePage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const hasSession = Boolean(localStorage.getItem("garageos_token"));
    if (hasSession) {
      router.replace("/dashboard");
      return;
    }
    setChecked(true);
  }, [router]);

  if (!checked) {
    return (
      <section className="grid">
        <div className="state-card loading">Checking session...</div>
      </section>
    );
  }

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
