import { useNavigate } from "react-router-dom";

export default function HomeTiles(){
  const nav = useNavigate();
  const items = [
    { title: "Summary", desc: "KPIs, charts, notifications", to: "/" },
    { title: "Rooms", desc: "Overview and controls", to: "/rooms" },
    { title: "Sensors", desc: "Live values and charts", to: "/sensors" },
    { title: "History", desc: "Trends by day/week/month", to: "/history" },
    { title: "Service", desc: "Health and tickets", to: "/service" },
    { title: "Settings", desc: "Preferences and access", to: "/settings" },
  ];
  return (
    <div className="nav-tiles">
      {items.map((it)=>(
        <div key={it.title} className="nav-tile" onClick={()=>nav(it.to)}>
          <div className="nav-tile-title">{it.title}</div>
          <div className="nav-tile-desc">{it.desc}</div>
        </div>
      ))}
    </div>
  );
}
