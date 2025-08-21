import { useMemo } from "react";

export default function HomeEnergyBreakdown({ avgKW }:{ avgKW:number }) {
  // simple estimates using avg power
  const day = useMemo(()=> Math.max(0, Number((avgKW*24).toFixed(1))), [avgKW]);
  const week = useMemo(()=> Math.max(0, Number((avgKW*24*7).toFixed(1))), [avgKW]);
  const month = useMemo(()=> Math.max(0, Number((avgKW*24*30).toFixed(1))), [avgKW]);

  return (
    <div className="hd-kpis" style={{ marginTop: 8 }}>
      <div className="hd-card"><div className="hd-kpi-label">Energy (24h)</div><div className="hd-kpi-value">{day}kWh</div></div>
      <div className="hd-card"><div className="hd-kpi-label">Energy (7d)</div><div className="hd-kpi-value">{week}kWh</div></div>
      <div className="hd-card"><div className="hd-kpi-label">Energy (30d)</div><div className="hd-kpi-value">{month}kWh</div></div>
    </div>
  );
}
