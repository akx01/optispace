import { create } from "zustand";

export type Theme = "light" | "dark";
export type PowerUnit = "kW" | "kVA";
export type TempUnit = "C" | "F";

type SettingsState = {
  theme: Theme;
  powerUnit: PowerUnit;
  tempUnit: TempUnit;
  normalLow: number;   // for power chart band
  normalHigh: number;  // for power chart band
  setTheme: (t: Theme) => void;
  setPowerUnit: (u: PowerUnit) => void;
  setTempUnit: (u: TempUnit) => void;
  setNormalRange: (low: number, high: number) => void;
};

const STORAGE_KEY = "optispace_settings_v1";

function loadInitial(): Omit<SettingsState, "setTheme" | "setPowerUnit" | "setTempUnit" | "setNormalRange"> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      return {
        theme: (data.theme ?? "light") as Theme,
        powerUnit: (data.powerUnit ?? "kW") as PowerUnit,
        tempUnit: (data.tempUnit ?? "C") as TempUnit,
        normalLow: typeof data.normalLow === "number" ? data.normalLow : 90,
        normalHigh: typeof data.normalHigh === "number" ? data.normalHigh : 170
      };
    }
  } catch {}
  return { theme: "light", powerUnit: "kW", tempUnit: "C", normalLow: 90, normalHigh: 170 };
}

export const useSettings = create<SettingsState>((set, get) => {
  const init = loadInitial();
  return {
    ...init,
    setTheme: (theme) => {
      set({ theme }); persist();
    },
    setPowerUnit: (powerUnit) => {
      set({ powerUnit }); persist();
    },
    setTempUnit: (tempUnit) => {
      set({ tempUnit }); persist();
    },
    setNormalRange: (low, high) => {
      set({ normalLow: low, normalHigh: high }); persist();
    }
  };

  function persist() {
    const s = get();
    const data = {
      theme: s.theme,
      powerUnit: s.powerUnit,
      tempUnit: s.tempUnit,
      normalLow: s.normalLow,
      normalHigh: s.normalHigh
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
});
