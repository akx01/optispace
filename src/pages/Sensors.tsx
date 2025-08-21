import { useEffect, useMemo, useRef } from "react";
import MainLineChart from "../components/charts/MainLineChart";
import type { MainLineChartHandle } from "../components/charts/MainLineChart";

import MiniLineChart from "../components/charts/MiniLineChart";
import { useUIStore } from "../store/uiStore";
import type { AggregationKey } from "../store/uiStore";
import UIControls from "../components/UIControls";
import ChartActions from "../components/charts/ChartActions";
import { useSettings } from "../store/settingsStore";

type Point = { t:number; v:number };

function genPower(hours=24, stepMin=5, base=120, amp=20, noise=8){
  const now = Date.now();
  const start = now - hours*60*60*1000;
  const pts:Point[]=[];
  for (let t=start;t<=now;t+=stepMin*60*1000){
    const hod=new Date(t).getHours();
    const dayFactor = (hod>=7 && hod<=20)?1:0.8;
    const v = Math.max(20, base*dayFactor + amp*Math.sin((2*Math.PI*(t-start))/(1000*60*60*6)) + (Math.random()-0.5)*noise);
    pts.push({t,v:Number(v.toFixed(2))});
  }
  return pts;
}
function genTemp(hours=24, stepMin=5, base=22, amp=2.2, noise=1.0){
  const now = Date.now();
  const start = now - hours*60*60*1000;
  const pts:Point[]=[];
  for (let t=start;t<=now;t+=stepMin*60*1000){
    const v = base + amp*Math.sin((2*Math.PI*(t-start))/(1000*60*60*8)) + (Math.random()-0.5)*noise;
    pts.push({t,v:Number(v.toFixed(2))});
  }
  return pts;
}
function genHumid(hours=24, stepMin=5, base=58, amp=4, noise=2.0){
  const now = Date.now();
  const start = now - hours*60*60*1000;
  const pts:Point[]=[];
  for (let t=start;t<=now;t+=stepMin*60*1000){
    const v = base + amp*Math.sin((2*Math.PI*(t-start))/(1000*60*60*10)) + (Math.random()-0.5)*(noise);
    pts.push({t,v:Number(v.toFixed(2))});
  }
  return pts;
}
function aggregate(points:Point[], agg:AggregationKey):Point[]{
  if (agg==="raw") return points;
  const step = agg==="5m"? 5 : agg==="1h"? 60 : 60*24;
  const buckets:Record<number, number[]> = {};
  for (const p of points){
    const d=new Date(p.t);
    const mins=d.getHours()*60+d.getMinutes();
    const base=new Date(d); base.setHours(0,0,0,0);
    const bucketMin=Math.floor(mins/step)*step;
    base.setMinutes(bucketMin);
    const key=base.getTime();
    (buckets[key] ||= []).push(p.v);
  }
  return Object.entries(buckets)
    .map(([t,arr])=>({t:Number(t), v:Number((arr.reduce((a,b)=>a+b,0)/arr.length).toFixed(2))}))
    .sort((a,b)=>a.t-b.t);
}

// unit helpers (power only here)
function powerLabel(unit: "kW" | "kVA") { return unit === "kW" ? "Power (kW)" : "Power (kVA)"; }
function asPowerUnit(kW: number, unit: "kW" | "kVA") { return unit === "kW" ? kW : kW; /* placeholder PF≈1 */ }

export default function Sensors(){
  const { period, aggregation, zoom, limits } = useUIStore();
  const { powerUnit, normalLow, normalHigh } = useSettings();

  const h = period==="24h"?24:period==="7d"?24*7:24*30;

  const powerRef = useRef<Point[]>(genPower(24,5,120,20,8));
  const tempRef  = useRef<Point[]>(genTemp(24,5,22,2.2,1.0));
  const humidRef = useRef<Point[]>(genHumid(24,5,58,4,2.0));

  const powerChartRef = useRef<MainLineChartHandle>(null);
  const tempChartRef = useRef<MainLineChartHandle>(null);
  const humidChartRef = useRef<MainLineChartHandle>(null);

  useEffect(()=>{
    const id = setInterval(()=>{
      const now = Date.now();

      const lastP = powerRef.current.at(-1)!.v;
      const pNext = Math.min(220, Math.max(20, lastP + (Math.random()-0.5)*3));
      powerRef.current = [...powerRef.current.slice(-720), { t: now, v: Number(pNext.toFixed(2)) }];

      const lastT = tempRef.current.at(-1)!.v;
      const tNext = lastT + (Math.random()-0.5)*0.2;
      tempRef.current = [...tempRef.current.slice(-720), { t: now, v: Number(tNext.toFixed(2)) }];

      const lastH = humidRef.current.at(-1)!.v;
      const hNext = lastH + (Math.random()-0.5)*0.6;
      humidRef.current = [...humidRef.current.slice(-720), { t: now, v: Number(hNext.toFixed(2)) }];
    }, 5000);
    return ()=>clearInterval(id);
  }, []);

  const sliceAgg = (ref: React.MutableRefObject<Point[]>)=>{
    const cutoff = Date.now()-h*60*60*1000;
    const sliced = ref.current.filter(p=>p.t>=cutoff);
    return aggregate(sliced, aggregation);
  };

  const power = useMemo(()=> sliceAgg(powerRef), [period, aggregation, h]);
  const temp = useMemo(()=> sliceAgg(tempRef), [period, aggregation, h]);
  const humid = useMemo(()=> sliceAgg(humidRef), [period, aggregation, h]);

  const mkLabels = (pts:Point[])=> pts.map(p=>{
    const d=new Date(p.t);
    return period==="24h"? d.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) : d.toLocaleDateString();
  });
  const mkVals = (pts:Point[])=> pts.map(p=>p.v);

  const pLabels = mkLabels(power); const pValsKW = mkVals(power);
  const pVals = pValsKW.map(v => asPowerUnit(v, powerUnit));
  const tLabels = mkLabels(temp);  const tVals = mkVals(temp);
  const hLabels = mkLabels(humid); const hVals = mkVals(humid);

  return (
    <div style={{ display:"grid", gap:14 }}>
      <div className="card" style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap: 10 }}>
        <div style={{ fontSize:20, fontWeight:700 }}>Sensors</div>
        <div style={{ color:"#64748b", fontSize:12 }}>
          Unit: {powerUnit} • Normal: {normalLow}-{normalHigh}kW
        </div>
        <UIControls />
      </div>

      {/* Power */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ fontWeight:700 }}>{powerLabel(powerUnit)}</div>
        <ChartActions
          fileBase={`sensors_power_${period}`}
          labels={pLabels}
          values={pVals}
          onDownloadImage={()=> powerChartRef.current?.savePNG(`sensors_power_${period}.png`)}
        />
      </div>
      <MainLineChart
        ref={powerChartRef}
        labels={pLabels}
        values={pVals}
        limits={limits? { low: normalLow, high: normalHigh } : null}
        yLabel={powerLabel(powerUnit)}
        zoom={zoom}
      />
      <MiniLineChart labels={pLabels} values={pVals} />

      {/* Temperature + Humidity */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
        <div>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div style={{ fontWeight:700 }}>Temperature (°C)</div>
            <ChartActions
              fileBase={`sensors_temp_${period}`}
              labels={tLabels}
              values={tVals}
              onDownloadImage={()=> tempChartRef.current?.savePNG(`sensors_temp_${period}.png`)}
            />
          </div>
          <MainLineChart ref={tempChartRef} labels={tLabels} values={tVals} yLabel="Temperature (°C)" zoom={zoom} />
        </div>
        <div>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div style={{ fontWeight:700 }}>Humidity (%)</div>
            <ChartActions
              fileBase={`sensors_humidity_${period}`}
              labels={hLabels}
              values={hVals}
              onDownloadImage={()=> humidChartRef.current?.savePNG(`sensors_humidity_${period}.png`)}
            />
          </div>
          <MainLineChart ref={humidChartRef} labels={hLabels} values={hVals} yLabel="Humidity (%)" zoom={zoom} />
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Sensor</th><th>Unit</th><th>Status</th><th>Last</th></tr></thead>
          <tbody>
            <tr><td>Main Power</td><td>{powerUnit}</td><td>OK</td><td>{pVals.length? pVals.at(-1)!.toFixed(1): "-"}</td></tr>
            <tr><td>Room Temperature</td><td>°C</td><td>OK</td><td>{tVals.length? tVals.at(-1)!.toFixed(1): "-"}</td></tr>
            <tr><td>Room Humidity</td><td>%</td><td>OK</td><td>{hVals.length? hVals.at(-1)!.toFixed(1): "-"}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
