import { useMemo, useRef, useState } from "react";
type GroupKey = "day" | "week" | "month";
type MetricKey = "avg" | "min" | "max";
type Pt = { t: number; v: number };

// Power series (kW) synthetic
function genPower(hours = 24 * 30, stepMin = 5, base = 120, amp = 20, noise = 8) {
  const now = Date.now();
  const start = now - hours * 60 * 60 * 1000;
  const pts: Pt[] = [];
  for (let t = start; t <= now; t += stepMin * 60 * 1000) {
    const hod = new Date(t).getHours();
    const dayFactor = hod >= 7 && hod <= 20 ? 1 : 0.8;
    const v = Math.max(20, base * dayFactor + amp * Math.sin((2 * Math.PI * (t - start)) / (1000 * 60 * 60 * 6)) + (Math.random() - 0.5) * noise);
    pts.push({ t, v: Number(v.toFixed(2)) });
  }
  return pts;
}

function startOfDay(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function startOfWeek(ts: number) {
  const d = new Date(ts);
  const day = (d.getDay() + 6) % 7; // Monday=0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.getTime();
}
function startOfMonth(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  return d.getTime();
}

// Aggregate by day/week/month computing avg/min/max and estimated kWh for the bucket
function aggregateBy(points: Pt[], group: GroupKey) {
  const buckets: Record<number, number[]> = {};
  for (const p of points) {
    const key =
      group === "day" ? startOfDay(p.t) :
      group === "week" ? startOfWeek(p.t) :
      startOfMonth(p.t);
    (buckets[key] ||= []).push(p.v);
  }

  const rows = Object.entries(buckets)
    .map(([tStr, arr]) => {
      const t = Number(tStr);
      const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
      const min = Math.min(...arr);
      const max = Math.max(...arr);
      const hours = group === "day" ? 24 : group === "week" ? 24 * 7 : 24 * 30;
      const estKWh = Math.max(0, Number((avg * hours).toFixed(1)));
      return { t, avg: Number(avg.toFixed(2)), min: Number(min.toFixed(2)), max: Number(max.toFixed(2)), estKWh, hours };
    })
    .sort((a, b) => a.t - b.t);

  return rows;
}

function formatGroupLabel(t: number, group: GroupKey) {
  const d = new Date(t);
  if (group === "day") return d.toLocaleDateString();
  if (group === "week") {
    const end = new Date(t);
    end.setDate(end.getDate() + 6);
    return `${d.toLocaleDateString()} - ${end.toLocaleDateString()}`;
  }
  // month
  const month = d.toLocaleString(undefined, { month: "long", year: "numeric" });
  return month;
}

function toCSV(rows: { t: number; avg: number; min: number; max: number; estKWh: number; hours: number }[], group: GroupKey) {
  const header = `Group,Average kW,Min kW,Max kW,Estimated kWh,Hours\n`;
  const lines = rows.map((r) =>
    `"${formatGroupLabel(r.t, group)}",${r.avg},${r.min},${r.max},${r.estKWh},${r.hours}`
  );
  return header + lines.join("\n");
}

export default function History() {
  // Generate 90 days of data to make month/weekly aggregations meaningful
  const baseRef = useRef<Pt[]>(genPower(24 * 90, 5, 120, 20, 8));
  const [group, setGroup] = useState<GroupKey>("day");
  const [metric, setMetric] = useState<MetricKey>("avg");
  const [range, setRange] = useState<"30d" | "60d" | "90d">("30d");

  // Range filter
  const sliced = useMemo(() => {
    const hours = range === "30d" ? 24 * 30 : range === "60d" ? 24 * 60 : 24 * 90;
    const cutoff = Date.now() - hours * 60 * 60 * 1000;
    return baseRef.current.filter((p) => p.t >= cutoff);
  }, [range]);

  const rows = useMemo(() => aggregateBy(sliced, group), [sliced, group]);

  const totalKWh = useMemo(() => rows.reduce((a, r) => a + r.estKWh, 0), [rows]);
  const metricColName = metric === "avg" ? "Average kW" : metric === "min" ? "Min kW" : "Max kW";

  function downloadCSV() {
    const csv = toCSV(rows, group);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const name = `history_${group}_${range}_${new Date().toISOString().slice(0,10)}.csv`;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ fontSize: 20, fontWeight: 700 }}>History</div>
        <div className="hd-filters">
          <select className="hd-select" value={group} onChange={(e) => setGroup(e.target.value as GroupKey)}>
            <option value="day">Group by: Day</option>
            <option value="week">Group by: Week</option>
            <option value="month">Group by: Month</option>
          </select>
          <select className="hd-select" value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)}>
            <option value="avg">Metric: Average</option>
            <option value="min">Metric: Min</option>
            <option value="max">Metric: Max</option>
          </select>
          <select className="hd-select" value={range} onChange={(e) => setRange(e.target.value as any)}>
            <option value="30d">Last 30 days</option>
            <option value="60d">Last 60 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <button onClick={downloadCSV} className="hd-btn">Export CSV</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>{group === "day" ? "Date" : group === "week" ? "Week" : "Month"}</th>
              <th>{metricColName}</th>
              <th>Min kW</th>
              <th>Max kW</th>
              <th>Estimated kWh</th>
              <th>Hours</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${group}-${r.t}`}>
                <td>{formatGroupLabel(r.t, group)}</td>
                <td>{metric === "avg" ? r.avg.toFixed(2) : metric === "min" ? r.min.toFixed(2) : r.max.toFixed(2)}</td>
                <td>{r.min.toFixed(2)}</td>
                <td>{r.max.toFixed(2)}</td>
                <td>{r.estKWh.toFixed(1)}</td>
                <td>{r.hours}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} style={{ color: "#64748b", fontSize: 13, textAlign: "center" }}>No data in selected range</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={4} style={{ textAlign: "right" }}>Total Estimated kWh</th>
              <th>{totalKWh.toFixed(1)}</th>
              <th></th>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
