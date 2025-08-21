import { useMemo, useState } from "react";
import { useRoomsStore } from "../store/roomsStore";
import Sparkline from "../components/charts/Sparkline";

type TabKey = "controls" | "schedules";

export default function Rooms(){
  const rooms = useRoomsStore(s => s.rooms);
  const roomPowerW = useRoomsStore(s => s.roomPowerW);
  const deviceCounts = useRoomsStore(s => s.deviceCounts);
  const getSparkline = useRoomsStore(s => s.getSparkline);

  const [open, setOpen] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);

  const current = useMemo(()=> rooms.find(r => r.id === roomId) ?? null, [rooms, roomId]);

  function openRoom(id:string){
    setRoomId(id); setOpen(true);
  }
  function closeRoom(){ setOpen(false); }

  return (
    <div style={{ display:"grid", gap:14 }}>
      <div className="rooms-grid">
        {rooms.map(r=>{
          const counts = deviceCounts(r.id);
          const powerKW = (roomPowerW(r.id)/1000).toFixed(2);
          const occPct = Math.min(100, Math.round((r.occupancy/(r.capacity||1))*100));
          const spark = getSparkline(r.id);
          return (
            <div key={r.id} className="room-card" onClick={()=>openRoom(r.id)}>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8 }}>
                <div style={{ fontWeight:700 }}>{r.name}</div>
                <span style={{ fontSize:12, padding:"4px 8px", borderRadius:8, background:"#dbeafe", color:"#2563eb" }}>active</span>
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, alignItems:"center" }}>
                <div>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:"#64748b" }}>
                    <span>Occupancy</span><span>{r.occupancy}/{r.capacity}</span>
                  </div>
                  <div style={{ height:8, background:"#e2e8f0", borderRadius:6, marginTop:6 }}>
                    <div style={{ width:`${occPct}%`, height:8, background:"#f59e0b", borderRadius:6 }} />
                  </div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:13, color:"#64748b" }}>Room Power</div>
                  <div style={{ fontWeight:700 }}>{powerKW}kW</div>
                </div>

                <div style={{ fontSize:14 }}>
                  🌬️ AC: {counts.ac.on}/{counts.ac.total} on
                </div>
                <div style={{ display:"flex", justifyContent:"flex-end" }}>
                  <Sparkline values={spark} width={140} height={30} />
                </div>

                <div style={{ fontSize:14 }}>
                  🌀 Fans: {counts.fan.on}/{counts.fan.total} on
                </div>
                <div style={{ fontSize:14 }}>
                  💡 Lights: {counts.light.on}/{counts.light.total} on
                </div>

                <div style={{ fontSize:13, color:"#2563eb", fontWeight:600 }}>View details</div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Drawer */}
      <div className={`drawer ${open?"open":""}`}>
        <div className="drawer-head">
          <div className="drawer-title">{current?.name ?? "Room Details"}</div>
          <button onClick={closeRoom} aria-label="Close">✖</button>
        </div>

        {current && <RoomPanel roomId={current.id} />}
      </div>
    </div>
  );
}

function RoomPanel({ roomId }: { roomId:string }) {
  const room = useRoomsStore(s => s.rooms.find(r => r.id === roomId)!);
  const toggleDevice = useRoomsStore(s => s.toggleDevice);
  const setDevicePower = useRoomsStore(s => s.setDevicePower);
  const setOccupancy = useRoomsStore(s => s.setOccupancy);
  const roomPowerW = useRoomsStore(s => s.roomPowerW);
  const getRoomSeries = useRoomsStore(s => s.getRoomSeries);
  const addSchedule = useRoomsStore(s => s.addSchedule);
  const removeSchedule = useRoomsStore(s => s.removeSchedule);

  const [tab, setTab] = useState<TabKey>("controls");

  const acs = room.devices.filter(d => d.type==="ac");
  const fans = room.devices.filter(d => d.type==="fan");
  const lights = room.devices.filter(d => d.type==="light");

  const totalKW = (roomPowerW(roomId)/1000).toFixed(2);
  const series = getRoomSeries(roomId);
  const values = series.map(p=>p.v);

  return (
    <div className="drawer-body">
      {/* Tabs */}
      <div style={{ display:"flex", gap:8 }}>
        <button className="hd-btn" onClick={()=>setTab("controls")} style={{ background: tab==="controls" ? "#e0e7ff" : "#fff" }}>Controls</button>
        <button className="hd-btn" onClick={()=>setTab("schedules")} style={{ background: tab==="schedules" ? "#e0e7ff" : "#fff" }}>Schedules</button>
      </div>

      {/* Summary */}
      <div className="card">
        <div style={{ fontWeight:700, marginBottom:6 }}>Summary</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          <div style={{ background:"#eff6ff" }} className="card">
            <div style={{ fontSize:13, color:"#475569" }}>Room Power</div>
            <div style={{ fontWeight:700, color:"#2563eb" }}>{totalKW}kW</div>
          </div>
          <div style={{ background:"#ecfeff" }} className="card">
            <div style={{ fontSize:13, color:"#475569" }}>Occupancy</div>
            <div style={{ fontWeight:700, color:"#059669" }}>{room.occupancy}/{room.capacity}</div>
          </div>
        </div>
        <div style={{ marginTop:10 }}>
          <label style={{ fontSize:13 }}>
            Set Occupancy:
            <input
              type="number"
              min={0}
              max={room.capacity}
              defaultValue={room.occupancy}
              onChange={e=>setOccupancy(roomId, Math.max(0, Math.min(room.capacity, Number(e.target.value))))}
              className="hd-select"
              style={{ marginLeft:8, width:100 }}
            />
          </label>
        </div>
      </div>

      {tab==="controls" ? (
        <>
          {/* Recent Power */}
          <div className="card">
            <div style={{ fontWeight:700, marginBottom:8 }}>Recent Power</div>
            <div className="hd-mini" style={{ padding: 8 }}>
              <Sparkline values={values} width={320} height={80} />
            </div>
            <div style={{ color:"#64748b", fontSize:12 }}>Last ~30 minutes</div>
          </div>

          {/* AC Controls */}
          <div className="card">
            <div style={{ fontWeight:700, marginBottom:8 }}>AC</div>
            {acs.length === 0 && <div style={{ color:"#64748b", fontSize:13 }}>No AC devices</div>}
            {acs.map(d=>(
              <div key={d.id} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"8px 0", borderTop:"1px solid #f1f5f9" }}>
                <div>
                  <div style={{ fontWeight:600 }}>{d.name}</div>
                  <div style={{ fontSize:12, color:"#64748b" }}>{d.powerW}W when on</div>
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <button
                    onClick={()=>toggleDevice(roomId, d.id)}
                    style={{ padding:"8px 14px", borderRadius:999, border:"0", background: d.on ? "#7c3aed" : "#9ca3af", color:"#fff", cursor:"pointer" }}
                  >
                    {d.on? "Turn Off":"Turn On"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Fans */}
          <div className="card">
            <div style={{ fontWeight:700, marginBottom:8 }}>Fans</div>
            {fans.length === 0 && <div style={{ color:"#64748b", fontSize:13 }}>No fan devices</div>}
            {fans.map(d=>(
              <div key={d.id} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"8px 0", borderTop:"1px solid #f1f5f9" }}>
                <div>
                  <div style={{ fontWeight:600 }}>{d.name}</div>
                  <div style={{ fontSize:12, color:"#64748b" }}>{d.powerW}W when on</div>
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <label style={{ fontSize:12, color:"#64748b" }}>Power (W)</label>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    defaultValue={d.powerW}
                    onChange={e=>setDevicePower(roomId, d.id, Math.max(5, Number(e.target.value)))}
                    className="hd-select"
                    style={{ width:90 }}
                  />
                  <button onClick={()=>toggleDevice(roomId, d.id)} className="hd-btn">
                    {d.on? "Turn Off":"Turn On"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Lights */}
          <div className="card">
            <div style={{ fontWeight:700, marginBottom:8 }}>Lights</div>
            {lights.length === 0 && <div style={{ color:"#64748b", fontSize:13 }}>No light devices</div>}
            {lights.map(d=>(
              <div key={d.id} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"8px 0", borderTop:"1px solid #f1f5f9" }}>
                <div>
                  <div style={{ fontWeight:600 }}>{d.name}</div>
                  <div style={{ fontSize:12, color:"#64748b" }}>{d.powerW}W when on</div>
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <button onClick={()=>toggleDevice(roomId, d.id)} className="hd-btn">
                    {d.on? "Turn Off":"Turn On"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        // Schedules tab
        <SchedulesPanel roomId={roomId} />
      )}
    </div>
  );
}

function SchedulesPanel({ roomId }:{ roomId:string }) {
  const room = useRoomsStore(s => s.rooms.find(r => r.id === roomId)!);
  const addSchedule = useRoomsStore(s => s.addSchedule);
  const removeSchedule = useRoomsStore(s => s.removeSchedule);

  function onAdd(e: React.FormEvent) {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    const type = (f.elements.namedItem("type") as HTMLSelectElement).value as "ac"|"fan"|"light";
    const daysSel = (f.elements.namedItem("days") as HTMLSelectElement).value; // "0,1,2"
    const start = (f.elements.namedItem("start") as HTMLInputElement).value || "09:00";
    const end = (f.elements.namedItem("end") as HTMLInputElement).value || "18:00";
    const action = (f.elements.namedItem("action") as HTMLSelectElement).value as "on"|"off";
    const days = daysSel.split(",").map(s=>Number(s)).filter(n=>!Number.isNaN(n));
    addSchedule(roomId, { type, days, start, end, action });
    f.reset();
  }

  return (
    <div className="card">
      <div style={{ fontWeight:700, marginBottom:8 }}>Schedules</div>

      <div className="table-wrap" style={{ marginTop:8 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Device</th>
              <th>Days</th>
              <th>Start</th>
              <th>End</th>
              <th>Action</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {room.schedules.map(s=>(
              <tr key={s.id}>
                <td>{s.type}</td>
                <td>{s.days.join(",")}</td>
                <td>{s.start}</td>
                <td>{s.end}</td>
                <td>{s.action}</td>
                <td>
                  <button className="hd-btn" onClick={()=>removeSchedule(roomId, s.id)}>Remove</button>
                </td>
              </tr>
            ))}
            {room.schedules.length === 0 && (
              <tr>
                <td colSpan={6} style={{ color:"#64748b", fontSize:13, textAlign:"center" }}>No schedules yet</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={onAdd} style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr 1fr auto", gap:8, marginTop:12 }}>
        <select name="type" className="hd-select" defaultValue="light">
          <option value="ac">AC</option>
          <option value="fan">Fan</option>
          <option value="light">Light</option>
        </select>
        <input name="days" className="hd-select" placeholder="Days e.g. 1,2,3,4,5" />
        <input name="start" className="hd-select" placeholder="Start HH:MM" />
        <input name="end" className="hd-select" placeholder="End HH:MM" />
        <select name="action" className="hd-select" defaultValue="on">
          <option value="on">On</option>
          <option value="off">Off</option>
        </select>
        <button className="hd-btn" type="submit">Add</button>
      </form>

      <div style={{ color:"#64748b", fontSize:12, marginTop:8 }}>
        Days: 0=Sun ... 6=Sat. Schedules apply every minute. Action applies while time is within [start, end).
      </div>
    </div>
  );
}
