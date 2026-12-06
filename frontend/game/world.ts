export const TILE = 16;
export const COLS = 48;
export const ROWS = 36;

export type MissionNeed = "guardian" | "broker" | "ens" | null;

export type Building = {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Tile the player stands on, just outside the wall. */
  door: { x: number; y: number };
  color: number;
  need: MissionNeed;
  npc: string;
};

export const BUILDINGS: Building[] = [
  { id: "apartment", name: "Apartment", x: 2, y: 18, w: 8, h: 6, door: { x: 5, y: 24 }, color: 0xc4a574, need: null, npc: "home" },
  { id: "clothier", name: "Clothier", x: 2, y: 4, w: 7, h: 5, door: { x: 5, y: 9 }, color: 0xc5fa83, need: null, npc: "tailor" },
  { id: "barber", name: "Barbershop", x: 11, y: 4, w: 5, h: 5, door: { x: 13, y: 9 }, color: 0xd4a853, need: null, npc: "barber" },
  { id: "vault", name: "The Vault", x: 16, y: 3, w: 12, h: 6, door: { x: 21, y: 9 }, color: 0x386641, need: null, npc: "guardian" },
  { id: "monolith", name: "The Monolith", x: 28, y: 1, w: 6, h: 5, door: { x: 31, y: 6 }, color: 0x303b3b, need: "ens", npc: "auditor" },
  { id: "hq", name: "Agent Headquarters", x: 34, y: 3, w: 12, h: 6, door: { x: 39, y: 9 }, color: 0x8873b5, need: "broker", npc: "scout" },
  { id: "exchange", name: "The Exchange", x: 34, y: 18, w: 12, h: 6, door: { x: 39, y: 24 }, color: 0xd4a853, need: "guardian", npc: "broker" },
  { id: "swap", name: "Swap Bank", x: 34, y: 27, w: 12, h: 6, door: { x: 39, y: 33 }, color: 0x80b9d8, need: null, npc: "teller" },
  { id: "studio", name: "RECLAIM Studio", x: 4, y: 27, w: 12, h: 6, door: { x: 9, y: 33 }, color: 0x80b9d8, need: null, npc: "studio" },
];

export type TileKind = "grass" | "dark" | "road" | "plaza" | "water";

export function tileAt(x: number, y: number): TileKind {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return "dark";
  const plaza = x >= 16 && x <= 31 && y >= 11 && y <= 22;
  const roadH = y === 15 || y === 16;
  const roadV = (x === 22 || x === 23) && y >= 8 && y <= 32;
  if (roadH || roadV) return "road";
  if ((x === 32 || x === 33) && y >= 8 && y <= 34) return "plaza";
  if (y === 24 && x >= 32 && x <= 45) return "plaza";
  if (x >= 18 && x <= 21 && y >= 13 && y <= 16) return "water";
  if (plaza) return "plaza";
  if (x >= 32 || y <= 8) return "dark";
  return "grass";
}

export function buildingById(id: string) {
  return BUILDINGS.find((building) => building.id === id);
}

export function doorPoint(id: string) {
  const building = buildingById(id);
  if (!building) return { x: 6 * TILE, y: 25 * TILE };
  return { x: building.door.x * TILE + TILE / 2, y: building.door.y * TILE + TILE / 2 };
}

export const CITY_NPCS = [
  { id: "citizen-1", name: "Citizen", x: 18, y: 18, color: 0x80b9d8 },
  { id: "citizen-2", name: "Citizen", x: 26, y: 13, color: 0xd4a853 },
  { id: "citizen-3", name: "Citizen", x: 20, y: 20, color: 0xc5fa83 },
  { id: "citizen-4", name: "Citizen", x: 28, y: 19, color: 0x8873b5 },
];

export type RoomProp = { id: string; label: string; x: number; y: number; kind: "talk" | "equip" | "phone" | "history" | "studio" | "broker" };

export const ROOMS: Record<string, { title: string; npc: string; npcName: string; color: number; props: RoomProp[] }> = {
  apartment: {
    title: "Apartment",
    npc: "home",
    npcName: "House terminal",
    color: 0xc4a574,
    props: [
      { id: "wardrobe", label: "Wardrobe", x: 3, y: 4, kind: "equip" },
      { id: "board", label: "Mission board", x: 12, y: 4, kind: "phone" },
      { id: "desk", label: "Recovery desk", x: 3, y: 8, kind: "history" },
    ],
  },
  vault: {
    title: "The Vault",
    npc: "guardian",
    npcName: "Guardian",
    color: 0x386641,
    props: [{ id: "vault-desk", label: "Contract desk", x: 12, y: 5, kind: "history" }],
  },
  exchange: {
    title: "The Exchange",
    npc: "broker",
    npcName: "Broker",
    color: 0xd4a853,
    props: [{ id: "stall", label: "Offer board", x: 3, y: 5, kind: "broker" }],
  },
  hq: {
    title: "Agent Headquarters",
    npc: "scout",
    npcName: "Scout",
    color: 0x8873b5,
    props: [{ id: "console", label: "Name console", x: 12, y: 5, kind: "talk" }],
  },
  studio: {
    title: "RECLAIM Studio",
    npc: "studio",
    npcName: "Studio clerk",
    color: 0x80b9d8,
    props: [{ id: "studio-desk", label: "Writing desk", x: 12, y: 5, kind: "studio" }],
  },
  swap: {
    title: "Swap Bank",
    npc: "teller",
    npcName: "Teller",
    color: 0x80b9d8,
    props: [],
  },
  clothier: {
    title: "Clothier",
    npc: "tailor",
    npcName: "Tailor",
    color: 0xc5fa83,
    props: [{ id: "rack", label: "Rack", x: 12, y: 5, kind: "equip" }],
  },
  barber: {
    title: "Barbershop",
    npc: "barber",
    npcName: "Barber",
    color: 0xd4a853,
    props: [{ id: "chair", label: "Chair", x: 12, y: 5, kind: "equip" }],
  },
  monolith: {
    title: "The Monolith",
    npc: "auditor",
    npcName: "Auditor",
    color: 0x303b3b,
    props: [],
  },
};
