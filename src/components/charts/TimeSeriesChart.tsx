import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler
} from "chart.js";

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler);

export default function TimeSeriesChart(){
  const labels = ["12:00","13:00","14:00","15:00","16:00","17:00"];
  const data = {
    labels,
    datasets: [{
      label: "Temperature (°C)",
      data: [21,22.2,21.8,22.5,23.0,22.7],
      borderColor: "rgba(59,130,246,0.9)",
      backgroundColor: "rgba(59,130,246,0.12)",
      fill: true,
      tension: 0.3,
      pointRadius: 2
    }]
  };
  const options:any = {
    responsive:true,
    maintainAspectRatio:false,
    plugins:{ legend:{ display:false } },
    scales:{ x:{ ticks:{ color:"#64748b" } }, y:{ ticks:{ color:"#64748b" } } }
  };
  return (
    <div className="card chart-wrap">
      <Line data={data} options={options} />
    </div>
  );
}
