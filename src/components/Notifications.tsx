import { useState } from "react";
import { useNotifyStore } from "../store/notifyStore";

export default function Notifications() {
  const { items, clear } = useNotifyStore();
  const [open, setOpen] = useState(false);

  return (
    <div style={{ position: "relative" }}>
      <button onClick={() => setOpen((o) => !o)} className="notice" aria-label="notifications">
        <span role="img" aria-label="bell">🔔</span>
        <span className="badge">{Math.min(99, items.length)}</span>
      </button>
      {open && (
        <div className="dropdown">
          <div className="dropdown-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span>Tips & Suggestions</span>
            <button onClick={clear} className="hd-btn" style={{ padding: "4px 8px" }}>Clear</button>
          </div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {items.map((n) => (
              <li key={n.id} className="dropdown-item">
                <div className="dropdown-title">{n.title}</div>
                <div className="dropdown-msg">{n.message}</div>
                <div className="dropdown-ts">{new Date(n.ts).toLocaleTimeString()}</div>
              </li>
            ))}
            {items.length === 0 && (
              <li className="dropdown-item" style={{ color: "#64748b", fontSize: 13 }}>No notifications</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
