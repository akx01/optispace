import TimeSeriesChart from "../components/charts/TimeSeriesChart";

export default function SensorValues() {
  return (
    <div>
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ fontWeight: 700 }}>Sensor values</div>
        <div style={{ fontSize: 14, color: "#475569", marginTop: 4 }}>
          Static chart for now; we’ll add multiple sensors and filters next.
        </div>
      </div>
      <TimeSeriesChart />
    </div>
  );
}
