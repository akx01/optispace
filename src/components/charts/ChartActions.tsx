import { downloadCSV } from "../../utils/csv";

export default function ChartActions({
  fileBase,
  labels,
  values,
  compareValues,
  onDownloadImage
}: {
  fileBase: string;
  labels: string[];
  values: number[];
  compareValues?: number[] | null;
  onDownloadImage?: () => void;
}) {
  function exportCurrent() {
    const rows = labels.map((l, i) => ({ time: l, value: values[i] ?? "" }));
    downloadCSV(`${fileBase}_current.csv`, rows);
  }
  function exportCompare() {
    if (!compareValues || compareValues.length === 0) return;
    const rows = labels.map((l, i) => ({ time: l, value: compareValues[i] ?? "" }));
    downloadCSV(`${fileBase}_previous.csv`, rows);
  }
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <button className="hd-btn" onClick={exportCurrent}>Export CSV</button>
      {compareValues && compareValues.length > 0 && (
        <button className="hd-btn" onClick={exportCompare}>Export Compare CSV</button>
      )}
      <button className="hd-btn" onClick={onDownloadImage}>Download PNG</button>
    </div>
  );
}
