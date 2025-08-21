import { useMemo, useRef, useState } from "react";

type GroupKey = "day" | "week" | "month";
type MetricKey = "avg" | "min" | "max";
type Pt = { t: number; v: number };

// Power series (kW) synthetic for 90 days to support wide ranges
function genPower(hours = 24 * 90, stepMin = 5, base = 120, amp = 20, noise = 8) {
  const now = Date.now();
  const start = now - hours * 60 * 60 * 1000;
  const pts: Pt[] = [];
  for (let t = start; t <= now; t += stepMin * 60 * 1000) {
    const hod = new Date(t).getHours();
    const dayFactor = hod >= 7 && hod <= 20 ? 1 : 0.8;
    const v = Math.max(
      20,
      base * dayFactor + amp * Math.sin((2 * Math.PI * (t - start)) / (1000 * 60 * 60 * 6)) + (Math.random() - 0.5) * noise
    );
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
      // Estimate hours for the bucket by inferring from timestamps around t
      // For simplicity: day=24h, week=168h, month=30d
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
  const month = d.toLocaleString(undefined, { month: "long", year: "numeric" });
  return month;
}

function toCSV(rows: { t: number; avg: number; min: number; max: number; estKWh: number; hours: number }[], group: GroupKey) {
  const header = `Group,Average kW,Min kW,Max kW,Estimated kWh,Hours\n`;
  const lines = rows.map((r) => `"${formatGroupLabel(r.t, group)}",${r.avg},${r.min},${r.max},${r.estKWh},${r.hours}`);
  return header + lines.join("\n");
}

// Integrate kW samples to kWh over arbitrary time window
function integrateKWh(samples: Pt[], t0: number, t1: number) {
  if (samples.length < 2) return 0;
  let kWh = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    // Only integrate segments that intersect [t0, t1]
    const segStart = Math.max(a.t, t0);
    const segEnd = Math.min(b.t, t1);
    if (segEnd > segStart) {
      const dtSec = (segEnd - segStart) / 1000;
      kWh += (a.v * dtSec) / 3600; // rectangular with left sample
    }
  }
  return Number(kWh.toFixed(2));
}

export default function History() {
  const baseRef = useRef<Pt[]>(genPower(24 * 90, 5, 120, 20, 8));
  const [group, setGroup] = useState<GroupKey>("day");
  const [metric, setMetric] = useState<MetricKey>("avg");

  // Date range state (inclusive to end of day)
  const todayISO = new Date().toISOString().slice(0, 10);
  const [fromISO, setFromISO] = useState<string>(todayISO); // default today
  const [toISO, setToISO] = useState<string>(todayISO);

  // Parsed timestamps for filtering
  const { tFrom, tToEnd } = useMemo(() => {
    const parse = (iso: string) => {
      const d = new Date(iso + "T00:00:00");
      return d.getTime();
    };
    const t0 = parse(fromISO);
    const t1 = parse(toISO) + 24 * 60 * 60 * 1000 - 1; // inclusive end of day
    return { tFrom: Math.min(t0, t1), tToEnd: Math.max(t0, t1) };
  }, [fromISO, toISO]);

  // Filter raw samples to the date window
  const windowed = useMemo(() => {
    return baseRef.current.filter((p) => p.t >= tFrom && p.t <= tToEnd);
  }, [tFrom, tToEnd]);

  // Aggregate within window
  const rows = useMemo(() => aggregateBy(windowed, group), [windowed, group]);
  const totalKWh = useMemo(() => integrateKWh(baseRef.current, tFrom, tToEnd), [tFrom, tToEnd]);

  const metricColName = metric === "avg" ? "Average kW" : metric === "min" ? "Min kW" : "Max kW";

  function downloadCSV() {
    const csv = toCSV(rows, group);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const name = `history_${group}_${fromISO}_to_${toISO}.csv`;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="card" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>History</div>
          <div className="hd-filters" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, color: "#64748b" }}>From</span>
              <input className="hd-select" type="date" value={fromISO} onChange={(e) => setFromISO(e.target.value)} />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, color: "#64748b" }}>To</span>
              <input className="hd-select" type="date" value={toISO} onChange={(e) => setToISO(e.target.value)} />
            </label>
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
            <button onClick={downloadCSV} className="hd-btn">Export CSV</button>
          </div>
        </div>

        {/* Summary for the selected date range */}
        <div className="hd-kpis">
          <div className="hd-card" style={{ gridColumn: "span 2" }}>
            <div className="hd-kpi-label">Date range</div>
            <div className="hd-kpi-value">{fromISO} → {toISO}</div>
          </div>
          <div className="hd-card">
            <div className="hd-kpi-label">Total Energy</div>
            <div className="hd-kpi-value">{totalKWh.toFixed(2)}kWh</div>
          </div>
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
                <td>{(metric === "avg" ? r.avg : metric === "min" ? r.min : r.max).toFixed(2)}</td>
                <td>{r.min.toFixed(2)}</td>
                <td>{r.max.toFixed(2)}</td>
                <td>{r.estKWh.toFixed(1)}</td>
                <td>{r.hours}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} style={{ color: "#64748b", fontSize: 13, textAlign: "center" }}>
                  No data in selected range
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={4} style={{ textAlign: "right" }}>Total Energy (kWh)</th>
              <th>{totalKWh.toFixed(2)}</th>
              <th></th>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
