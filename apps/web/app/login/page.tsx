"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "../../lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      const data = await apiFetch<{ token: string; user: { role: string } }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ phone, password }),
      });
      localStorage.setItem("garageos_token", data.token);
      localStorage.setItem("garageos_role", data.user.role);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    }
  }

  return (
    <section style={{ maxWidth: 520, margin: "0 auto" }}>
      <form className="card" onSubmit={onSubmit}>
        <h2 className="page-title">Welcome Back</h2>
        <p className="page-subtitle">Use your owner, advisor, or mechanic credentials.</p>

        <div className="stack" style={{ marginTop: 12 }}>
          <input className="input" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          <input
            className="input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}

        <div className="stack" style={{ marginTop: 12 }}>
          <button className="btn primary" type="submit" style={{ width: "100%" }}>
            Sign In
          </button>
          <Link href="/register" className="btn secondary" style={{ textAlign: "center" }}>
            New Garage? Register
          </Link>
        </div>
      </form>
    </section>
  );
}
