import { create } from "zustand";

export type Notice = {
  id: string;
  title: string;
  message: string;
  ts: number;
  type: "tip" | "alert" | "suggestion";
};

type State = {
  items: Notice[];
  add: (n: Omit<Notice, "id" | "ts"> & Partial<Pick<Notice, "id" | "ts">>) => void;
  clear: () => void;
};

export const useNotifyStore = create<State>((set) => ({
  items: [
    { id: "n1", type: "tip", title: "Optimize AC schedule", message: "Reduce cooling by 1°C after 7pm.", ts: Date.now() },
    { id: "n2", type: "suggestion", title: "Occupancy-based lighting", message: "Turn off lights when occupancy <20%.", ts: Date.now() - 3600000 }
  ],
  add: (n) =>
    set((s) => ({
      items: [{ id: n.id ?? `n-${Date.now()}`, ts: n.ts ?? Date.now(), title: n.title, message: n.message, type: n.type ?? "alert" }, ...s.items].slice(0, 60)
    })),
  clear: () => set({ items: [] })
}));
