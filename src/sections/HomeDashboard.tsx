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
  const [compareOn, setCompareOn] = useState(false);
  const [compareSource, setCompareSource] = useState<"previous">("previous");

  const baseSeriesRef = useRef<SensorPoint[]>(generatePowerSeries(24, 5, 120, 20, 8));
  const chartRef = useRef<MainLineChartHandle>(null);

  useEffect(() => {
    const id = setInterval(() => {
      const cur = baseSeriesRef.current;
      const last = cur.at(-1)!;
      const nx = Math.min(220, Math.max(20, last.v + (Math.random() - 0.5) * 3));
      const nextPoint = { t: Date.now(), v: Number(nx.toFixed(2)) };
      baseSeriesRef.current = [...cur.slice(-720), nextPoint];
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const periodHours: number = period === "24h" ? 24 : period === "7d" ? 24 * 7 : 24 * 30;

  const displayed = useMemo(() => {
    const cutoff = Date.now() - periodHours * 60 * 60 * 1000;
    const sliced = baseSeriesRef.current.filter((p) => p.t >= cutoff);
    return aggregate(sliced, aggregation);
  }, [period, aggregation, periodHours]);

  const compared = useMemo(() => {
    if (!compareOn) return [];
    const end = Date.now() - periodHours * 60 * 60 * 1000;
    const start = end - periodHours * 60 * 60 * 1000;
    const series = baseSeriesRef.current.filter((p) => p.t >= start && p.t < end);
    return aggregate(series, aggregation);
  }, [compareOn, period, aggregation, periodHours]);

  const { latest, avg, min, max, trend } = useMemo(() => kpis(displayed), [displayed]);
  const estKWh = useMemo(() => estimateEnergyKWh(avg, periodHours), [avg, periodHours]);

  const labels = displayed.map((p) => {
    const d = new Date(p.t);
    return period === "24h"
      ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleDateString();
  });

  const values = displayed.map((p) => asPowerUnit(p.v, powerUnit));
  const comparedVals = compared.map((p) => asPowerUnit(p.v, powerUnit));

  const addNotice = useNotifyStore((s) => s.add);
  const lastAlertRef = useRef<number>(0);
  useEffect(() => {
    if (!displayed.length) return;
    const curKW = displayed.at(-1)!.v;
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
  }, [displayed, normalLow, normalHigh, addNotice]);

  function handleDownloadPNG() {
    chartRef.current?.savePNG(`summary_${period}.png`);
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
              values={values}
              compareValues={compareOn ? comparedVals : undefined}
              onDownloadImage={handleDownloadPNG}
            />
          </div>
        </div>

        <div className="hd-kpis" style={{ marginTop: 12 }}>
          <div className="hd-card">
            <div className="hd-kpi-label">Latest</div>
            <div className="hd-kpi-value">
              {values.at(-1)?.toFixed(1)}
              {powerUnit}
            </div>
          </div>
          <div className="hd-card">
            <div className="hd-kpi-label">Average</div>
            <div className="hd-kpi-value">
              {asPowerUnit(avg, powerUnit).toFixed(1)}
              {powerUnit}
            </div>
          </div>
          <div className="hd-card">
            <div className="hd-kpi-label">Min</div>
            <div className="hd-kpi-value">
              {asPowerUnit(min, powerUnit).toFixed(1)}
              {powerUnit}
            </div>
          </div>
          <div className="hd-card">
            <div className="hd-kpi-label">Max</div>
            <div className="hd-kpi-value">
              {asPowerUnit(max, powerUnit).toFixed(1)}
              {powerUnit}
            </div>
          </div>
          <div className="hd-card">
            <div className="hd-kpi-label">Trend (last hour)</div>
            <div className={`hd-kpi-value ${trend >= 0 ? "hd-kpi-success" : "hd-kpi-danger"}`}>
              {(trend >= 0 ? "+" : "") + trend.toFixed(2)}%
            </div>
          </div>
        </div>

        <div className="hd-kpis" style={{ marginTop: 8 }}>
          <div className="hd-card" style={{ gridColumn: "span 2" }}>
            <div className="hd-kpi-label">Estimated Energy</div>
            <div className="hd-kpi-value">
              {estKWh}kWh over {period === "24h" ? "24h" : period === "7d" ? "7d" : "30d"}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <MainLineChart
            ref={chartRef}
            labels={labels}
            values={values}
            compareValues={compareOn ? comparedVals : undefined}
            limits={limits ? { low: normalLow, high: normalHigh } : null}
            yLabel={powerLabel(powerUnit)}
            zoom={zoom}
          />
          {compareOn && comparedVals.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <MiniLineChart labels={labels} values={comparedVals} />
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>
                Overlay preview: previous period
              </div>
            </div>
          )}
        </div>

        <div style={{ marginTop: 8 }}>
          <MiniLineChart labels={labels} values={values} />
        </div>

        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Class</th>
                <th>Name</th>
                <th>Status</th>
                <th>Quantity Kind</th>
                <th>Last Observation</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Sensor</td>
                <td>Main Power</td>
                <td>OK</td>
                <td>Power</td>
                <td>{new Date().toLocaleString()}</td>
              </tr>
              <tr>
                <td>Sensor</td>
                <td>Floor 2 Power</td>
                <td>OK</td>
                <td>Power</td>
                <td>{new Date().toLocaleString()}</td>
              </tr>
              <tr>
                <td>Sensor</td>
                <td>HVAC Power</td>
                <td>OK</td>
                <td>Power</td>
                <td>{new Date().toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <HomeEnergyBreakdown avgKW={avg} />
      </div>
    </div>
  );
}
