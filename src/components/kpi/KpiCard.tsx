type Tone = "default" | "success" | "warn" | "danger";

export default function KpiCard({ label, value, tone = "default" }: { label: string; value: string; tone?: Tone; }) {
  const className =
    tone === "success" ? "kpi-value kpi-success" :
    tone === "warn" ? "kpi-value kpi-warn" :
    tone === "danger" ? "kpi-value kpi-danger" : "kpi-value";
  return (
    <div className="card">
      <div className="kpi-label">{label}</div>
      <div className={className}>{value}</div>
    </div>
  );
}
