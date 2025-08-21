import { Line } from "react-chartjs-2";
import { Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Filler } from "chart.js";
ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Filler);

export default function MiniLineChart({ labels, values }:{ labels:string[]; values:number[] }){
  const data = { labels, datasets: [{ label:"overview", data: values, borderColor:"rgba(100,116,139,0.9)", backgroundColor:"rgba(100,116,139,0.15)", fill:true, pointRadius:0, tension:0.25 }] };
  const options:any = { responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } }, scales:{ x:{ display:false }, y:{ display:false } } };
  return <div className="hd-mini card"><Line data={data} options={options} /></div>;
}
