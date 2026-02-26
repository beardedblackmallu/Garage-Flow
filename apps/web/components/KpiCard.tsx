export function KpiCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="card">
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        {label}
      </p>
      <p style={{ margin: "8px 0 0", fontSize: 30, fontWeight: 700, color: "hsl(250 84% 46%)" }}>{value}</p>
    </div>
  );
}
