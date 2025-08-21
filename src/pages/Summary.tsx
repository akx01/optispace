import KpiCard from "../components/kpi/KpiCard";
import TimeSeriesChart from "../components/charts/TimeSeriesChart";

export default function Summary() {
  return (
    <div>
      <div className="kpis" style={{ marginBottom: 12 }}>
        <KpiCard label="Latest" value="23°C" />
        <KpiCard label="Average" value="21.68°C" />
        <KpiCard label="Trend" value="+6.99% last hour" tone="success" />
      </div>
      <TimeSeriesChart />
    </div>
  );
}
