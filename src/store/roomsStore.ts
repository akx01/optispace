import { create } from "zustand";
import { useNotifyStore } from "./notifyStore";

export type DeviceType = "ac" | "fan" | "light";

export type Device = {
  id: string;
  type: DeviceType;
  name: string;
  on: boolean;
  powerW: number; // watts when on
};

export type ScheduleEntry = {
  id: string;
  type: DeviceType;           // which devices the schedule targets
  days: number[];             // 0=Sun ... 6=Sat
  start: string;              // "HH:MM" 24h
  end: string;                // "HH:MM" 24h (inclusive start, exclusive end)
  action: "on" | "off";
};

export type RoomState = {
  id: string;
  name: string;
  occupancy: number;
  capacity: number;
  devices: Device[];
  schedules: ScheduleEntry[]; // new
};

type RoomsSlice = {
  rooms: RoomState[];
  // power history per room: {t, vKW}
  history: Record<string, Array<{ t: number; v: number }>>;
  // actions
  toggleDevice: (roomId: string, deviceId: string) => void;
  setDevicePower: (roomId: string, deviceId: string, powerW: number) => void;
  setOccupancy: (roomId: string, occupancy: number) => void;
  roomPowerW: (roomId: string) => number;
  deviceCounts: (roomId: string) => {
    ac: { total: number; on: number };
    fan: { total: number; on: number };
    light: { total: number; on: number };
  };
  pushSample: (roomId: string, vKW: number) => void;
  getSparkline: (roomId: string) => Array<number>;
  getRoomSeries: (roomId: string) => Array<{ t: number; v: number }>;
  // schedules
  addSchedule: (roomId: string, entry: Omit<ScheduleEntry, "id">) => void;
  removeSchedule: (roomId: string, entryId: string) => void;
  applySchedulesNow: () => void;
  // scenes
  applyScene: (scene: "work" | "after_hours" | "cleaning") => void;
};

function seedRooms(): RoomState[] {
  return [
    {
      id: "r1",
      name: "Conference Room A",
      occupancy: 8,
      capacity: 12,
      devices: [
        { id: "ac1", type: "ac", name: "AC Unit", on: true, powerW: 1500 },
        { id: "fan1", type: "fan", name: "Ceiling Fan 1", on: true, powerW: 60 },
        { id: "fan2", type: "fan", name: "Ceiling Fan 2", on: false, powerW: 60 },
        { id: "light1", type: "light", name: "Downlight 1", on: true, powerW: 12 },
        { id: "light2", type: "light", name: "Downlight 2", on: true, powerW: 12 },
        { id: "light3", type: "light", name: "Downlight 3", on: false, powerW: 12 },
        { id: "light4", type: "light", name: "Downlight 4", on: true, powerW: 12 }
      ],
      schedules: [
        // Example: AC on 09:00-18:00 Mon-Fri, off otherwise
        { id: "sch-r1-1", type: "ac", days: [1,2,3,4,5], start: "09:00", end: "18:00", action: "on" },
        // Lights off after 20:00 every day
        { id: "sch-r1-2", type: "light", days: [0,1,2,3,4,5,6], start: "20:00", end: "23:59", action: "off" }
      ]
    },
    {
      id: "r2",
      name: "Office Floor 2",
      occupancy: 24,
      capacity: 50,
      devices: [
        { id: "ac2", type: "ac", name: "HVAC Zone", on: true, powerW: 2800 },
        { id: "fan3", type: "fan", name: "Ceiling Fan A", on: true, powerW: 55 },
        { id: "fan4", type: "fan", name: "Ceiling Fan B", on: true, powerW: 55 },
        { id: "fan5", type: "fan", name: "Ceiling Fan C", on: false, powerW: 55 },
        { id: "light5", type: "light", name: "Row Lights 1", on: true, powerW: 80 },
        { id: "light6", type: "light", name: "Row Lights 2", on: false, powerW: 80 },
        { id: "light7", type: "light", name: "Row Lights 3", on: true, powerW: 80 }
      ],
      schedules: [
        { id: "sch-r2-1", type: "light", days: [1,2,3,4,5], start: "08:30", end: "19:00", action: "on" },
        { id: "sch-r2-2", type: "fan",  days: [1,2,3,4,5], start: "09:00", end: "18:00", action: "on" }
      ]
    }
  ];
}

function computeKW(room: RoomState) {
  const w = room.devices.reduce((sum, d) => sum + (d.on ? d.powerW : 0), 0);
  return Number((w / 1000).toFixed(2));
}

function hmToMinutes(hm: string) {
  const [h, m] = hm.split(":").map(Number);
  return h*60 + m;
}

export const useRoomsStore = create<RoomsSlice>((set, get) => ({
  rooms: seedRooms(),
  history: {},

  toggleDevice: (roomId, deviceId) =>
    set((state) => ({
      rooms: state.rooms.map((r) =>
        r.id !== roomId
          ? r
          : { ...r, devices: r.devices.map((d) => (d.id === deviceId ? { ...d, on: !d.on } : d)) }
      )
    })),

  setDevicePower: (roomId, deviceId, powerW) =>
    set((state) => ({
      rooms: state.rooms.map((r) =>
        r.id !== roomId
          ? r
          : { ...r, devices: r.devices.map((d) => (d.id === deviceId ? { ...d, powerW } : d)) }
      )
    })),

  setOccupancy: (roomId, occupancy) =>
    set((state) => ({
      rooms: state.rooms.map((r) => (r.id === roomId ? { ...r, occupancy } : r))
    })),

  roomPowerW: (roomId) => {
    const room = get().rooms.find((r) => r.id === roomId);
    if (!room) return 0;
    return room.devices.reduce((sum, d) => sum + (d.on ? d.powerW : 0), 0);
  },

  deviceCounts: (roomId) => {
    const room = get().rooms.find((r) => r.id === roomId);
    const zero = { total: 0, on: 0 };
    const out = { ac: { ...zero }, fan: { ...zero }, light: { ...zero } };
    if (!room) return out;
    for (const d of room.devices) {
      out[d.type].total += 1;
      if (d.on) out[d.type].on += 1;
    }
    return out;
  },

  pushSample: (roomId, vKW) =>
    set((state) => {
      const list = state.history[roomId] ? [...state.history[roomId]] : [];
      list.push({ t: Date.now(), v: vKW });
      const trimmed = list.slice(-360); // ~30min @ 5s
      return { history: { ...state.history, [roomId]: trimmed } };
    }),

  getSparkline: (roomId) => {
    const list = get().history[roomId] ?? [];
    return list.map((p) => p.v);
  },

  getRoomSeries: (roomId) => {
    return get().history[roomId] ?? [];
  },

  addSchedule: (roomId, entry) =>
    set((state) => ({
      rooms: state.rooms.map((r) =>
        r.id !== roomId ? r : { ...r, schedules: [...r.schedules, { id: `sch-${Date.now()}`, ...entry }] }
      )
    })),

  removeSchedule: (roomId, entryId) =>
    set((state) => ({
      rooms: state.rooms.map((r) =>
        r.id !== roomId ? r : { ...r, schedules: r.schedules.filter((s) => s.id !== entryId) }
      )
    })),

  applySchedulesNow: () => {
    const now = new Date();
    const day = now.getDay(); // 0=Sun
    const minutes = now.getHours() * 60 + now.getMinutes();

    set((state) => {
      const rooms = state.rooms.map((r) => {
        let updated = { ...r, devices: [...r.devices] };
        for (const sch of r.schedules) {
          if (!sch.days.includes(day)) continue;
          const st = hmToMinutes(sch.start);
          const en = hmToMinutes(sch.end);
          const inWindow = st <= minutes && minutes < en;
          // If in window, enforce action; if not in window and action is off, do nothing; keep simple rule.
          if (inWindow) {
            updated.devices = updated.devices.map((d) =>
              d.type === sch.type ? { ...d, on: sch.action === "on" } : d
            );
          }
        }
        return updated;
      });
      return { rooms };
    });
  },

  applyScene: (scene) => {
    set((state) => {
      let rooms = state.rooms.map((r) => {
        let devices = [...r.devices];
        if (scene === "work") {
          // AC on, lights on, fans on
          devices = devices.map((d) =>
            d.type === "ac" || d.type === "light" || d.type === "fan" ? { ...d, on: true } : d
          );
        } else if (scene === "after_hours") {
          // Lights off, fans off; AC off
          devices = devices.map((d) =>
            d.type === "ac" || d.type === "light" || d.type === "fan" ? { ...d, on: false } : d
          );
        } else if (scene === "cleaning") {
          // Lights on, fans on, AC off
          devices = devices.map((d) =>
            d.type === "light" || d.type === "fan" ? { ...d, on: true } : d.type === "ac" ? { ...d, on: false } : d
          );
        }
        return { ...r, devices };
      });
      return { rooms };
    });

    // Notify
    const addNotice = useNotifyStore.getState().add;
    const label =
      scene === "work" ? "Work"
      : scene === "after_hours" ? "After-hours"
      : "Cleaning";
    addNotice({ title: "Scene applied", message: `${label} scene applied to all rooms.`, type: "suggestion" });
  }
}));

// Background sampler + policy engine (every 5s) + schedule tick (every 60s)
(function initBackground() {
  let started = false;
  const lastSuggest: Map<string, number> = new Map();
  const lastAlert: Map<string, number> = new Map();

  const start = () => {
    if (started) return;
    started = true;

    // 5s: power sampling + policies
    setInterval(() => {
      const { rooms, pushSample } = useRoomsStore.getState();
      const addNotice = useNotifyStore.getState().add;

      rooms.forEach((r) => {
        const vKW = computeKW(r);
        pushSample(r.id, vKW);

        // Suggestion: unoccupied with fans/lights on
        const anyFanOrLightOn = r.devices.some((d) => (d.type === "fan" || d.type === "light") && d.on);
        if (r.occupancy === 0 && anyFanOrLightOn) {
          const now = Date.now();
          const last = lastSuggest.get(r.id) ?? 0;
          if (now - last > 60_000) {
            addNotice({
              title: "Save energy: room unoccupied",
              message: `${r.name}: turn off lights/fans to reduce consumption.`,
              type: "suggestion"
            });
            lastSuggest.set(r.id, now);
          }
        }

        // Alert: power > threshold
        const THRESH_KW = 3.5;
        if (vKW > THRESH_KW) {
          const now = Date.now();
          const last = lastAlert.get(r.id) ?? 0;
          if (now - last > 60_000) {
            addNotice({
              title: "High room power",
              message: `${r.name}: ${vKW.toFixed(2)}kW exceeds ${THRESH_KW.toFixed(1)}kW.`,
              type: "alert"
            });
            lastAlert.set(r.id, now);
          }
        }
      });
    }, 5000);

    // 60s: schedules
    setInterval(() => {
      useRoomsStore.getState().applySchedulesNow();
    }, 60_000);
  };

  start();
})();
