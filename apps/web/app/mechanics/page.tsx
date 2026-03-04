"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

type LeaderboardItem = {
  rank: number;
  mechanicId: string;
  mechanicName: string;
  jobsCompleted: number;
  avgRepairTimeMinutes: number;
  revenueGenerated: number;
  reworkRate: number;
  score: number;
};

export default function MechanicsPage() {
  const [items, setItems] = useState<LeaderboardItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setError(null);
        const data = await apiFetch<{ leaderboard: LeaderboardItem[] }>("/mechanic-analytics/leaderboard");
        setItems(data.leaderboard);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load mechanic analytics");
      }
    }

    load();
  }, []);

  return (
    <section className="grid">
      <div className="card">
        <h1 className="page-title">Mechanic Performance Analytics</h1>
        <p className="page-subtitle">Leaderboard view for productivity, revenue, and rework rate.</p>
        {error ? <p className="notice error" style={{ marginTop: 12 }}>{error}</p> : null}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Leaderboard</h3>
        <div className="stack">
          {items.map((m) => (
            <div key={m.mechanicId} className="card" style={{ borderStyle: "dashed" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong>#{m.rank} {m.mechanicName}</strong>
                <span className="status-pill">Score {m.score}</span>
              </div>
              <p className="muted" style={{ margin: "6px 0 0" }}>
                Jobs: {m.jobsCompleted} | Avg Repair: {m.avgRepairTimeMinutes} min | Revenue: INR {m.revenueGenerated} | Rework: {m.reworkRate}%
              </p>
            </div>
          ))}
          {items.length === 0 ? <div className="state-card">No mechanic analytics yet.</div> : null}
        </div>
      </div>
    </section>
  );
}
