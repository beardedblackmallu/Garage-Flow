"use client";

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
    <main style={{ maxWidth: 460 }}>
      <form className="card" onSubmit={onSubmit}>
        <h2 style={{ marginTop: 0 }}>Login</h2>
        <p style={{ color: "#4b6470", marginTop: 0 }}>Use your advisor/mechanic/owner credentials.</p>

        <label>Phone</label>
        <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} required />

        <label style={{ marginTop: 10, display: "block" }}>Password</label>
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error ? <p style={{ color: "#bb3e03" }}>{error}</p> : null}

        <button className="btn primary" type="submit" style={{ marginTop: 12, width: "100%" }}>
          Sign In
        </button>
      </form>
    </main>
  );
}
