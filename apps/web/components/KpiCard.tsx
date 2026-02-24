export function KpiCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="card">
      <p style={{ margin: 0, color: "#4b6470", fontSize: 13 }}>{label}</p>
      <p style={{ margin: "8px 0 0", fontSize: 30, fontWeight: 700 }}>{value}</p>
    </div>
  );
}
