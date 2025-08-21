import { create } from "zustand";

export type DeviceType = "ac" | "fan" | "light";

export type Device = {
id: string;
type: DeviceType;
name: string;
on: boolean;
powerW: number;
};

export type RoomState = {
id: string;
name: string;
occupancy: number;
capacity: number;
devices: Device[];
};

type RoomsSlice = {
rooms: RoomState[];
toggleDevice: (roomId: string, deviceId: string) => void;
setDevicePower: (roomId: string, deviceId: string, powerW: number) => void;
setOccupancy: (roomId: string, occupancy: number) => void;
roomPowerW: (roomId: string) => number;
deviceCounts: (roomId: string) => {
ac: { total: number; on: number };
fan: { total: number; on: number };
light: { total: number; on: number };
};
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
]
}
];
}

export const useRoomsStore = create<RoomsSlice>((set, get) => ({
rooms: seedRooms(),
toggleDevice: (roomId, deviceId) =>
set((state) => ({
rooms: state.rooms.map((r) =>
r.id !== roomId
? r
: {
...r,
devices: r.devices.map((d) => (d.id === deviceId ? { ...d, on: !d.on } : d))
}
)
})),
setDevicePower: (roomId, deviceId, powerW) =>
set((state) => ({
rooms: state.rooms.map((r) =>
r.id !== roomId
? r
: {
...r,
devices: r.devices.map((d) => (d.id === deviceId ? { ...d, powerW } : d))
}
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
}
}));