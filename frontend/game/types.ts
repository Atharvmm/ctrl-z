export type Facing = "down" | "up" | "left" | "right";

export type Appearance = {
  name: string;
  gender: "female" | "male";
  skin: number;
  eyes: number;
  brows: number;
  expression: number;
  facialHair: number;
  hair: number;
  hairColor: number;
  outfit: number;
  topColor: number;
  bottomColor: number;
  headwear: number;
  eyewear: number;
  accessory: number;
  shoes: number;
  shoeColor: number;
};

export type MissionKey = "guardian" | "broker" | "ens" | "swap" | "monolith";

export type CosmeticId =
  | "guardian-jacket"
  | "broker-shades"
  | "scout-pack"
  | "ens-headset"
  | "auditor-visor"
  | "liberator-crown";

export type Place =
  | { kind: "city"; x: number; y: number }
  | { kind: "room"; id: string; x?: number; y?: number };

export type Notice = { id: string; text: string; at: number };

export type Save = {
  appearance: Appearance;
  place: Place;
  facing: Facing;
  xp: number;
  missions: Record<MissionKey, boolean>;
  visited: string[];
  cosmetics: CosmeticId[];
  objective: string;
  notices: Notice[];
  settings: { music: number; sfx: number; muted: boolean };
  dawn: boolean;
};

export type Overlay =
  | null
  | "dialogue"
  | "confirm"
  | "result"
  | "pause"
  | "inventory"
  | "phone"
  | "map"
  | "how"
  | "settings"
  | "about"
  | "equip"
  | "studio"
  | "broker";

export const SKIN = ["#f3d2b5", "#e0ac7a", "#c68642", "#8d5524", "#4a2c17"];
export const HAIR_COLORS = ["#1b1b1b", "#4a2c17", "#d4a853", "#c45c26", "#c5fa83", "#80b9d8", "#8873b5", "#f7f5e9"];
export const EYE_COLORS = ["#14231e", "#386641", "#3d6f9a", "#8873b5", "#6b3a1f"];
export const CLOTH_COLORS = ["#386641", "#14231e", "#d4a853", "#80b9d8", "#8873b5", "#c45c26", "#f7f5e9", "#303b3b"];
export const SHOE_COLORS = ["#f7f5e9", "#14231e", "#d4a853", "#386641", "#80b9d8"];

export const HAIR = ["Short", "Swept", "Curly", "Long", "Ponytail", "Buzz", "Messy", "Undercut"];
export const FACIAL = ["None", "Stubble", "Moustache", "Beard", "Full beard"];
export const OUTFITS = ["Streetwear", "Hoodie", "Explorer", "Suit", "Jacket", "T-shirt", "Cargo", "Uniform"];
export const HEADWEAR = ["None", "Cap", "Backwards cap", "Beanie", "Bucket hat", "Cowboy hat", "Helmet", "Headphones"];
export const EYEWEAR = ["None", "Sunglasses", "Round spectacles", "Aviators", "Visor"];
export const ACCESSORIES = ["None", "Backpack", "Chain", "Scarf", "Earrings", "Watch", "Gloves", "Crossbody bag"];
export const SHOES = ["Sneakers", "Boots", "Formal shoes", "Futuristic shoes"];
export const EXPRESSIONS = ["Calm", "Smile", "Focused"];
export const BROWS = ["Soft", "Strong", "Arched"];

export const RANKS = [
  { level: 1, name: "Citizen", xp: 0 },
  { level: 2, name: "Recovery Rookie", xp: 80 },
  { level: 3, name: "Agent Commander", xp: 200 },
  { level: 4, name: "Market Architect", xp: 340 },
  { level: 5, name: "Economic Pioneer", xp: 500 },
  { level: 6, name: "Liberator", xp: 680 },
];

export function rankFor(xp: number) {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (xp >= rank.xp) current = rank;
  }
  const next = RANKS.find((rank) => rank.xp > xp);
  const span = next ? next.xp - current.xp : 1;
  const into = next ? xp - current.xp : span;
  return { ...current, next: next?.xp ?? null, progress: next ? into / span : 1 };
}

export const COSMETICS: { id: CosmeticId; name: string; note: string }[] = [
  { id: "guardian-jacket", name: "Guardian Jacket", note: "Issued when the Vault comes back online." },
  { id: "broker-shades", name: "Broker Shades", note: "Issued when a resale settles." },
  { id: "scout-pack", name: "Scout Backpack", note: "Issued when Scout joins." },
  { id: "ens-headset", name: "ENS Headset", note: "Issued when an agent identity is discovered." },
  { id: "auditor-visor", name: "Auditor Visor", note: "Issued at the Monolith." },
  { id: "liberator-crown", name: "Liberator Crown", note: "Issued when Aurelia wakes." },
];

export function defaultAppearance(): Appearance {
  return {
    name: "",
    gender: "female",
    skin: 1,
    eyes: 0,
    brows: 0,
    expression: 1,
    facialHair: 0,
    hair: 3,
    hairColor: 2,
    outfit: 1,
    topColor: 0,
    bottomColor: 1,
    headwear: 0,
    eyewear: 0,
    accessory: 0,
    shoes: 0,
    shoeColor: 1,
  };
}

export function defaultSave(appearance: Appearance): Save {
  return {
    appearance,
    place: { kind: "room", id: "apartment" },
    facing: "down",
    xp: 0,
    missions: { guardian: false, broker: false, ens: false, swap: false, monolith: false },
    visited: [],
    cosmetics: [],
    objective: "Leave the apartment and walk to the Vault.",
    notices: [{ id: "welcome", text: "Guardian: Meet me at the Vault. The apartment exit is to the south.", at: Date.now() }],
    settings: { music: 0.35, sfx: 0.6, muted: false },
    dawn: false,
  };
}
