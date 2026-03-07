"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type SessionIdentity = {
  name?: string;
  role?: string;
};

function formatRole(role?: string) {
  if (!role) return "User";
  return role
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function AppHeader() {
  const router = useRouter();
  const [hasSession, setHasSession] = useState(false);
  const [identity, setIdentity] = useState<SessionIdentity | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("garageos_token");
    setHasSession(Boolean(token));

    if (!token) {
      setIdentity(null);
      return;
    }

    let tokenPayload: Record<string, unknown> = {};
    try {
      tokenPayload = JSON.parse(atob(token.split(".")[1])) as Record<string, unknown>;
    } catch {
      tokenPayload = {};
    }

    let storedUser: Record<string, unknown> = {};
    try {
      storedUser = JSON.parse(localStorage.getItem("garageos_user") ?? "{}") as Record<string, unknown>;
    } catch {
      storedUser = {};
    }

    setIdentity({
      name: typeof storedUser.name === "string" ? storedUser.name : undefined,
      role:
        typeof storedUser.role === "string"
          ? storedUser.role
          : typeof tokenPayload.role === "string"
            ? tokenPayload.role
            : undefined,
    });
  }, []);

  function logout() {
    localStorage.removeItem("garageos_token");
    localStorage.removeItem("garageos_role");
    localStorage.removeItem("garageos_user");
    setHasSession(false);
    setIdentity(null);
    router.push("/login");
  }

  return (
    <header className="card" style={{ marginBottom: 14, padding: "12px 16px" }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <Link href={hasSession ? "/dashboard" : "/"} style={{ fontFamily: "Space Grotesk, Inter, sans-serif", fontWeight: 700 }}>
          GarageOS
        </Link>
        <div className="row" style={{ gap: 8, alignItems: "center" }}>
          {hasSession ? (
            <>
              <div className="notice info" style={{ padding: "6px 10px", fontWeight: 600 }}>
                {identity?.name ? `${identity.name} • ` : ""}
                {formatRole(identity?.role)}
              </div>
              <button type="button" className="btn secondary" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/register" className="btn secondary">
                Register
              </Link>
              <Link href="/login" className="btn primary">
                Login
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
