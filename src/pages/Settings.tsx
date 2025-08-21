import { useSettings } from "../store/settingsStore";

export default function Settings() {
  const { theme, powerUnit, tempUnit, normalLow, normalHigh, setTheme, setPowerUnit, setTempUnit, setNormalRange } = useSettings();

  function onRangeSave(e: React.FormEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const low = Number((form.elements.namedItem("low") as HTMLInputElement).value);
    const high = Number((form.elements.namedItem("high") as HTMLInputElement).value);
    if (Number.isFinite(low) && Number.isFinite(high) && high > low) {
      setNormalRange(low, high);
    } else {
      alert("Please enter a valid range. High must be greater than Low.");
    }
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>Appearance</div>
        <div style={{ display: "flex", gap: 12 }}>
          <label className="hd-check">
            <input
              type="radio"
              name="theme"
              checked={theme === "light"}
              onChange={() => setTheme("light")}
            />
            <span>Light</span>
          </label>
          <label className="hd-check">
            <input
              type="radio"
              name="theme"
              checked={theme === "dark"}
              onChange={() => setTheme("dark")}
            />
            <span>Dark (placeholder)</span>
          </label>
        </div>
        <div style={{ color: "#64748b", fontSize: 13, marginTop: 8 }}>
          Dark theme hook is in place; style tokens can be swapped later.
        </div>
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>Units</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Power</div>
            <select className="hd-select" value={powerUnit} onChange={(e) => setPowerUnit(e.target.value as any)}>
              <option value="kW">kW</option>
              <option value="kVA">kVA</option>
            </select>
          </div>
          <div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Temperature</div>
            <select className="hd-select" value={tempUnit} onChange={(e) => setTempUnit(e.target.value as any)}>
              <option value="C">°C</option>
              <option value="F">°F</option>
            </select>
          </div>
        </div>
        <div style={{ color: "#64748b", fontSize: 13, marginTop: 8 }}>
          Unit preferences affect labels and simple conversions on charts/KPIs.
        </div>
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>Normal Limits (Power)</div>
        <form onSubmit={onRangeSave} style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "#64748b", fontSize: 13 }}>Low</span>
            <input
              className="hd-select"
              style={{ width: 100 }}
              name="low"
              type="number"
              step="1"
              defaultValue={normalLow}
            />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: "#64748b", fontSize: 13 }}>High</span>
            <input
              className="hd-select"
              style={{ width: 100 }}
              name="high"
              type="number"
              step="1"
              defaultValue={normalHigh}
            />
          </label>
          <button className="hd-btn" type="submit">Save</button>
          <div style={{ color: "#64748b", fontSize: 13 }}>
            Current: {normalLow}-{normalHigh}
          </div>
        </form>
      </div>
    </div>
  );
}
