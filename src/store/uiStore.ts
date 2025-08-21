import { create } from "zustand";

export type PeriodKey = "24h" | "7d" | "30d";
export type AggregationKey = "raw" | "5m" | "1h" | "1d";

type UIState = {
  period: PeriodKey;
  aggregation: AggregationKey;
  zoom: boolean;
  limits: boolean;
  setPeriod: (p: PeriodKey) => void;
  setAggregation: (a: AggregationKey) => void;
  setZoom: (z: boolean) => void;
  setLimits: (l: boolean) => void;
};

export const useUIStore = create<UIState>((set) => ({
  period: "24h",
  aggregation: "raw",
  zoom: false,
  limits: false,
  setPeriod: (period) => set({ period }),
  setAggregation: (aggregation) => set({ aggregation }),
  setZoom: (zoom) => set({ zoom }),
  setLimits: (limits) => set({ limits })
}));
