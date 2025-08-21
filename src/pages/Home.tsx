import HomeTiles from "./_homeTiles";
import HomeDashboard from "../sections/HomeDashboard";
import { useRoomsStore } from "../store/roomsStore";

function ScenesBar() {
  const applyScene = useRoomsStore(s => s.applyScene);
  return (
    <div className="card" style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12 }}>
      <div style={{ fontWeight:700 }}>Scenes</div>
      <div style={{ display:"flex", gap:8 }}>
        <button className="hd-btn" onClick={()=>applyScene("work")}>Work</button>
        <button className="hd-btn" onClick={()=>applyScene("after_hours")}>After-hours</button>
        <button className="hd-btn" onClick={()=>applyScene("cleaning")}>Cleaning</button>
      </div>
      <div style={{ fontSize:12, color:"#64748b" }}>Apply presets across all rooms</div>
    </div>
  );
}

export default function Home(){
  return (
    <div style={{ display:"grid", gap:14 }}>
      <HomeTiles />
      <ScenesBar />
      <HomeDashboard />
    </div>
  );
}
