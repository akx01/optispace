import { useUIStore } from "../store/uiStore";
import type { PeriodKey, AggregationKey } from "../store/uiStore";

export default function UIControls({
  showCompare = false,
  compareOn,
  setCompareOn,
  compareSource,
  setCompareSource
}: {
  showCompare?: boolean;
  compareOn?: boolean;
  setCompareOn?: (v: boolean) => void;
  compareSource?: "previous";
  setCompareSource?: (v: "previous") => void;
}) {
  const { period, aggregation, zoom, limits, setPeriod, setAggregation, setZoom, setLimits } = useUIStore();
  return (
    <div className="hd-filters">
      <select className="hd-select" value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)}>
        <option value="24h">Last 24 hours</option>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
      </select>
      <select className="hd-select" value={aggregation} onChange={(e) => setAggregation(e.target.value as AggregationKey)}>
        <option value="raw">All data</option>
        <option value="5m">5 min</option>
        <option value="1h">1 hour</option>
        <option value="1d">1 day</option>
      </select>
      <label className="hd-check">
        <input type="checkbox" checked={zoom} onChange={(e) => setZoom(e.target.checked)} />
        <span>Zoom scale to dataset</span>
      </label>
      <label className="hd-check">
        <input type="checkbox" checked={limits} onChange={(e) => setLimits(e.target.checked)} />
        <span>Normal limits</span>
      </label>
      {showCompare && setCompareOn && (
        <>
          <label className="hd-check">
            <input type="checkbox" checked={!!compareOn} onChange={(e) => setCompareOn(e.target.checked)} />
            <span>Compare</span>
          </label>
          {setCompareSource && (
            <select className="hd-select" value={compareSource ?? "previous"} onChange={(e) => setCompareSource(e.target.value as "previous")} disabled={!compareOn}>
              <option value="previous">Previous period</option>
            </select>
          )}
        </>
      )}
    </div>
  );
}
