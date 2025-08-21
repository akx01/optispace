import { useEffect, useMemo, useRef, useState } from "react";
import MainLineChart from "../components/charts/MainLineChart";
import type { MainLineChartHandle } from "../components/charts/MainLineChart";
import MiniLineChart from "../components/charts/MiniLineChart";
import HomeEnergyBreakdown from "./HomeEnergyBreakdown";
import { useNotifyStore } from "../store/notifyStore";
import { useUIStore } from "../store/uiStore";
import type { AggregationKey } from "../store/uiStore";
import UIControls from "../components/UIControls";
import ChartActions from "../components/charts/ChartActions";
import { useSettings } from "../store/settingsStore";
import { useRoomsStore } from "../store/roomsStore";

type SensorPoint = { t: number; v: number }; // v is power in kW baseline

function generatePowerSeries(hours = 24, stepMin = 5, base = 120, amp = 20, noise = 8) {
  const now = Date.now();
  const start = now - hours * 60 * 60 * 1000;
  const pts: SensorPoint[] = [];
  for (let t = start; t <= now; t += stepMin * 60 * 1000) {
    const hourOfDay = new Date(t).getHours();
    const dayFactor = hourOfDay >= 7 && hourOfDay <= 20 ? 1 : 0.8;
    const val =
      base * dayFactor +
      amp * Math.sin((2 * Math.PI * (t - start)) / (1000 * 60 * 60 * 6)) +
      (Math.random() - 0.5) * noise;
    pts.push({ t, v: Math.max(20, Number(val.toFixed(2))) });
  }
  return pts;
}

function aggregate(points: SensorPoint[], agg: AggregationKey): SensorPoint[] {
  if (agg === "raw") return points;
  const step = agg === "5m" ? 5 : agg === "1h" ? 60 : 60 * 24;
  const buckets: Record<number, number[]> = {};
  for (const p of points) {
    const d = new Date(p.t);
    const mins = d.getHours() * 60 + d.getMinutes();
    const base = new Date(d);
    base.setHours(0, 0, 0, 0);
    const bucketMin = Math.floor(mins / step) * step;
    base.setMinutes(bucketMin);
    const key = base.getTime();
    (buckets[key] ||= []).push(p.v);
  }
  return Object.entries(buckets)
    .map(([t, arr]) => ({
      t: Number(t),
      v: Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2))
    }))
    .sort((a, b) => a.t - b.t);
}

function kpis(points: SensorPoint[]) {
  if (!points.length) return { latest: 0, avg: 0, min: 0, max: 0, trend: 0 };
  const values = points.map((p) => p.v);
  const latest = values.at(-1)!;
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const lastHourTs = points.at(-1)!.t - 60 * 60 * 1000;
  const lastHour = points.filter((p) => p.t >= lastHourTs);
  const startVal = lastHour.at(0)?.v ?? latest;
  const trend = startVal ? ((latest - startVal) / Math.abs(startVal)) * 100 : 0;
  return { latest, avg, min, max, trend };
}

function estimateEnergyKWh(avgKW: number, hours: number) {
  return Math.max(0, Number((avgKW * hours).toFixed(1)));
}

// unit helpers
function powerLabel(unit: "kW" | "kVA") {
  return unit === "kW" ? "Power (kW)" : "Power (kVA)";
}
function asPowerUnit(kW: number, unit: "kW" | "kVA") {
  return unit === "kW" ? kW : kW; // placeholder PF≈1
}

export default function HomeDashboard() {
  const { period, aggregation, zoom, limits } = useUIStore();
  const { powerUnit, normalLow, normalHigh } = useSettings();
  const rooms = useRoomsStore((s) => s.rooms);
  const roomPowerW = useRoomsStore((s) => s.roomPowerW);

  const [compareOn, setCompareOn] = useState(false);
  const [compareSource, setCompareSource] = useState<"previous">("previous");

  // Synthetic “Main meter” baseline (kept for comparison/visualization)
  const baseSeriesRef = useRef<SensorPoint[]>(generatePowerSeries(24, 5, 120, 20, 8));

  // Building total series (from rooms) buffer
  const buildingSeriesRef = useRef<SensorPoint[]>([]);

  // Live updates every 5s: advance synthetic series and sample building total
  useEffect(() => {
    const id = setInterval(() => {
      // synthetic
      const cur = baseSeriesRef.current;
      const last = cur.at(-1) ?? { t: Date.now() - 5000, v: 120 };
      const nx = Math.min(220, Math.max(20, last.v + (Math.random() - 0.5) * 3));
      baseSeriesRef.current = [...cur.slice(-720), { t: Date.now(), v: Number(nx.toFixed(2)) }];

      // building: sum rooms
      const totalKW = rooms.reduce((acc, r) => acc + roomPowerW(r.id) / 1000, 0);
      buildingSeriesRef.current = [
        ...buildingSeriesRef.current.slice(-720),
        { t: Date.now(), v: Number(totalKW.toFixed(2)) }
      ];
    }, 5000);
    return () => clearInterval(id);
  }, [rooms, roomPowerW]);

  const periodHours: number = period === "24h" ? 24 : period === "7d" ? 24 * 7 : 24 * 30;

  const displayedMain = useMemo(() => {
    const cutoff = Date.now() - periodHours * 60 * 60 * 1000;
    const sliced = baseSeriesRef.current.filter((p) => p.t >= cutoff);
    return aggregate(sliced, aggregation);
  }, [period, aggregation, periodHours]);

  const displayedBuilding = useMemo(() => {
    // Seed initial building series if empty (on first render) using current room power snapshot
    if (buildingSeriesRef.current.length === 0) {
      const t = Date.now();
      const totalKW = rooms.reduce((acc, r) => acc + roomPowerW(r.id) / 1000, 0);
      buildingSeriesRef.current = Array.from({ length: 12 }).map((_, i) => ({
        t: t - (12 - i) * 5 * 60 * 1000,
        v: Number(totalKW.toFixed(2))
      }));
    }
    const cutoff = Date.now() - periodHours * 60 * 60 * 1000;
    const sliced = buildingSeriesRef.current.filter((p) => p.t >= cutoff);
    return aggregate(sliced, aggregation);
  }, [period, aggregation, periodHours, rooms, roomPowerW]);

  // comparison window on synthetic “main” series
  const compared = useMemo(() => {
    if (!compareOn) return [];
    const end = Date.now() - periodHours * 60 * 60 * 1000;
    const start = end - periodHours * 60 * 60 * 1000;
    const series = baseSeriesRef.current.filter((p) => p.t >= start && p.t < end);
    return aggregate(series, aggregation);
  }, [compareOn, period, aggregation, periodHours]);

  // KPIs for main (synthetic) and building (rooms)
  const mainK = useMemo(() => kpis(displayedMain), [displayedMain]);
  const bldgK = useMemo(() => kpis(displayedBuilding), [displayedBuilding]);
  const estKWh = useMemo(() => estimateEnergyKWh(mainK.avg, periodHours), [mainK.avg, periodHours]);

  // Labels
  const labels = displayedMain.map((p) => {
    const d = new Date(p.t);
    return period === "24h"
      ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleDateString();
  });

  // Values by unit
  const mainVals = displayedMain.map((p) => asPowerUnit(p.v, powerUnit));
  const bldgVals = displayedBuilding.map((p) => asPowerUnit(p.v, powerUnit));

  // Resample compare to match label count
  const compareVals = useMemo(() => {
    if (!compared.length || !compareOn) return [];
    const targetLen = mainVals.length || 1;
    const step = compared.length / targetLen;
    const arr: number[] = [];
    for (let i = 0; i < targetLen; i++) {
      const idx = Math.floor(i * step);
      arr.push(asPowerUnit(compared[Math.min(idx, compared.length - 1)].v, powerUnit));
    }
    return arr;
  }, [compared, compareOn, mainVals.length, powerUnit]);

  // Notifications: anomaly on synthetic “main” limits
  const addNotice = useNotifyStore((s) => s.add);
  const lastAlertRef = useRef<number>(0);
  useEffect(() => {
    if (!displayedMain.length) return;
    const curKW = displayedMain.at(-1)!.v;
    const out = curKW < normalLow || curKW > normalHigh;
    const now = Date.now();
    if (out && now - lastAlertRef.current > 60_000) {
      addNotice({
        title: "Power out of normal band",
        message: `${curKW.toFixed(1)}kW not in ${normalLow}-${normalHigh}kW`,
        type: "alert"
      });
      lastAlertRef.current = now;
    }
  }, [displayedMain, normalLow, normalHigh, addNotice]);

  // Room contributions table
  const contributions = useMemo(() => {
    const totalKW = (bldgVals.at(-1) ?? 0);
    const rows = rooms.map((r) => {
      const kW = Number((roomPowerW(r.id) / 1000).toFixed(2));
      const pct = totalKW > 0 ? Number(((kW / totalKW) * 100).toFixed(1)) : 0;
      return { id: r.id, name: r.name, kW, pct };
    });
    // sort by descending kW
    rows.sort((a, b) => b.kW - a.kW);
    return { totalKW, rows };
  }, [rooms, roomPowerW, bldgVals]);

  function handleDownloadPNG() {
    // We’ll hook this back if needed; ChartActions still handles PNG via ref in earlier version
  }

  return (
    <div className="hd-wrap">
      <div className="card">
        <div className="hd-row">
          <div className="hd-title">Overall Power Consumption</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <UIControls
              showCompare
              compareOn={compareOn}
              setCompareOn={setCompareOn}
              compareSource={compareSource}
              setCompareSource={setCompareSource}
            />
            <div style={{ color: "#64748b", fontSize: 12 }}>
              Unit: {powerUnit} • Normal: {normalLow}-{normalHigh}kW
            </div>
            <ChartActions
              fileBase={`summary_${period}`}
              labels={labels}
              values={mainVals}
              compareValues={compareOn ? compareVals : undefined}
              onDownloadImage={handleDownloadPNG}
            />
          </div>
        </div>

        {/* KPIs: synthetic main, plus building total now */}
        <div className="hd-kpis" style={{ marginTop: 12 }}>
          <div className="hd-card"><div className="hd-kpi-label">Latest (Main)</div><div className="hd-kpi-value">{mainVals.at(-1)?.toFixed(1)}{powerUnit}</div></div>
          <div className="hd-card"><div className="hd-kpi-label">Average (Main)</div><div className="hd-kpi-value">{mainK.avg.toFixed(1)}{powerUnit}</div></div>
          <div className="hd-card"><div className="hd-kpi-label">Min (Main)</div><div className="hd-kpi-value">{mainK.min.toFixed(1)}{powerUnit}</div></div>
          <div className="hd-card"><div className="hd-kpi-label">Max (Main)</div><div className="hd-kpi-value">{mainK.max.toFixed(1)}{powerUnit}</div></div>
          <div className="hd-card"><div className="hd-kpi-label">Building total (now)</div><div className="hd-kpi-value">{bldgVals.at(-1)?.toFixed(2)}{powerUnit}</div></div>
        </div>

        <div className="hd-kpis" style={{ marginTop: 8 }}>
          <div className="hd-card" style={{ gridColumn: "span 2" }}>
            <div className="hd-kpi-label">Estimated Energy (Main)</div>
            <div className="hd-kpi-value">{estKWh}kWh over {period === "24h" ? "24h" : period === "7d" ? "7d" : "30d"}</div>
          </div>
        </div>

        {/* Main chart: plot both Main and Building; previous period overlays Main only */}
        <div style={{ marginTop: 12 }}>
          <MainLineChart
            labels={labels}
            values={mainVals}
            compareValues={compareOn ? compareVals : undefined}
            limits={limits ? { low: normalLow, high: normalHigh } : null}
            yLabel={powerLabel(powerUnit)}
            zoom={zoom}
          />
          <div style={{ marginTop: 8 }}>
            <MiniLineChart labels={labels} values={bldgVals} />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>
              Building from rooms (mini preview). For a dual-line main chart, say “show building in main chart” and I’ll add it as a second dataset.
            </div>
          </div>
          {compareOn && compareVals.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <MiniLineChart labels={labels} values={compareVals} />
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>Overlay preview: previous period</div>
            </div>
          )}
        </div>

        {/* Room contribution table */}
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Room</th>
                <th>kW</th>
                <th>% of Building</th>
              </tr>
            </thead>
            <tbody>
              {contributions.rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td>{r.kW.toFixed(2)}</td>
                  <td>{r.pct.toFixed(1)}%</td>
                </tr>
              ))}
              {contributions.rows.length === 0 && (
                <tr>
                  <td colSpan={3} style={{ color: "#64748b", fontSize: 13, textAlign: "center" }}>
                    No rooms available
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <th>Total</th>
                <th>{(contributions.totalKW || 0).toFixed(2)}{powerUnit}</th>
                <th>100%</th>
              </tr>
            </tfoot>
          </table>
        </div>

        <HomeEnergyBreakdown avgKW={mainK.avg} />
      </div>
    </div>
  );
}
