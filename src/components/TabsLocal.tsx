import { useState } from "react";
import clsx from "clsx";

const labels = ["Summary","Relations","Additional Info","Sensor values","History","Service"] as const;
type Tab = typeof labels[number];

export default function TabsLocal() {
  const [active, setActive] = useState<Tab>("Summary");
  return (
    <div>
      <div className="tabs">
        {labels.map(l => (
          <button
            key={l}
            className={clsx("tab-btn", active===l && "active")}
            onClick={()=>setActive(l)}
          >
            {l}
          </button>
        ))}
      </div>
      <div style={{ marginTop: 12 }}>
        <div className="card">
          <div style={{ fontSize: 14, color: "#475569" }}>
            Active tab: <span style={{ fontWeight: 600, color: "#0f172a" }}>{active}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
