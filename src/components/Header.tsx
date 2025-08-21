import { useEffect, useState } from "react";
import Notifications from "./Notifications";

export default function Header() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="header">
      <div className="header-inner container">
        <div className="brand">
          <div className="brand-badge" />
          <div className="brand-name">OptiSpace</div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div className="header-clock">
            {now.toLocaleDateString()} • {now.toLocaleTimeString()}
          </div>
          <Notifications />
        </div>
      </div>
    </header>
  );
}
