import { forwardRef, useImperativeHandle, useRef } from "react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
  Filler
} from "chart.js";

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler);

export type MainLineChartHandle = {
  savePNG: (filename: string) => void;
  getCanvas: () => HTMLCanvasElement | null;
};

const MainLineChart = forwardRef<MainLineChartHandle, {
  labels: string[];
  values: number[];
  limits?: { low: number; high: number } | null;
  compareValues?: number[] | null;
  yLabel?: string;
  zoom?: boolean;
}>(({ labels, values, limits, compareValues, yLabel = "Value", zoom = false }, ref) => {
  const chartRef = useRef<any>(null);

  const minVal = Math.min(...values, ...(compareValues?.length ? compareValues : [Infinity]));
  const maxVal = Math.max(...values, ...(compareValues?.length ? compareValues : [-Infinity]));
  const pad = Number.isFinite(maxVal - minVal) ? Math.max(1, Math.round((maxVal - minVal) * 0.1)) : 5;
  const suggestedMin = zoom ? Math.floor(minVal - pad) : undefined;
  const suggestedMax = zoom ? Math.ceil(maxVal + pad) : undefined;

  const datasets: any[] = [
    {
      label: "Current",
      data: values,
      borderColor: "rgba(59,130,246,0.95)",
      backgroundColor: "rgba(59,130,246,0.12)",
      fill: true,
      tension: 0.3,
      pointRadius: 0
    }
  ];
  if (compareValues && compareValues.length) {
    datasets.push({
      label: "Previous",
      data: compareValues,
      borderColor: "rgba(100,116,139,0.9)",
      backgroundColor: "rgba(100,116,139,0.08)",
      fill: false,
      tension: 0.25,
      pointRadius: 0,
      borderDash: [6, 4]
    });
  }
  if (limits) {
    datasets.push(
      {
        label: "Upper",
        data: values.map(() => limits.high),
        borderColor: "rgba(16,185,129,0.75)",
        borderDash: [6, 4],
        fill: false,
        pointRadius: 0
      },
      {
        label: "Lower",
        data: values.map(() => limits.low),
        borderColor: "rgba(244,63,94,0.75)",
        borderDash: [6, 4],
        fill: false,
        pointRadius: 0
      }
    );
  }

  const data: any = { labels, datasets };
  const options: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: true, position: "top", labels: { boxWidth: 12, color: "#0f172a" } },
      tooltip: { mode: "index", intersect: false }
    },
    interaction: { mode: "nearest", intersect: false },
    scales: {
      x: { ticks: { color: "#64748b" } },
      y: {
        ticks: { color: "#64748b" },
        title: { display: true, text: yLabel },
        suggestedMin,
        suggestedMax
      }
    }
  };

  useImperativeHandle(ref, () => ({
    savePNG: (filename: string) => {
      const canvas = chartRef.current?.canvas as HTMLCanvasElement | undefined;
      if (!canvas) return;
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    },
    getCanvas: () => chartRef.current?.canvas ?? null
  }));

  return (
    <div className="hd-chart card">
      <Line ref={chartRef} data={data} options={options} />
    </div>
  );
});

export default MainLineChart;
