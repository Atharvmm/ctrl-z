import { create } from "zustand";
import { bindSettings, blip, complete } from "./audio";
import {
  type Appearance,
  type CosmeticId,
  type MissionKey,
  type Overlay,
  type Place,
  type Save,
  defaultAppearance,
  defaultSave,
} from "./types";

const KEY = "reclaim.game.v1";
const SETTINGS_KEY = "reclaim.settings";
const DEFAULT_SETTINGS = { music: 0.35, sfx: 0.6, muted: false };

export type DialogueChoice = {
  label: string;
  say?: string;
  action?: string;
  name?: string;
};

export type Dialogue = {
  speaker: string;
  text: string;
  choices: DialogueChoice[];
};

export type ConfirmSpec = ({ action: "refund"; purchaseId: number }
  | { action: "settle"; listingId: number; offerId: number; buyerId: string; price: string; fee: string }) & {
  title: string;
  rows: { label: string; value: string }[];
  note: string;
};

export type ResultSpec = {
  ok: boolean;
  title: string;
  lines: string[];
  tx?: string | null;
  explorer?: string | null;
  network: string;
};

type GameState = {
  phase: "menu" | "cinematic" | "create" | "play";
  save: Save | null;
  settings: Save["settings"];
  overlay: Overlay;
  hint: string;
  banner: string;
  pending: boolean;
  dialogue: Dialogue | null;
  confirm: ConfirmSpec | null;
  result: ResultSpec | null;
  phoneTab: "messages" | "missions" | "wallet" | "history" | "settings";
  draft: Appearance;
  hydrated: boolean;
  hydrate: () => void;
  setPhase: (phase: GameState["phase"]) => void;
  setDraft: (patch: Partial<Appearance>) => void;
  randomizeDraft: () => void;
  resetDraft: () => void;
  beginNew: () => void;
  confirmCharacter: () => string | null;
  continueGame: () => boolean;
  patch: (recipe: (save: Save) => void) => void;
  setOverlay: (overlay: Overlay) => void;
  setHint: (hint: string) => void;
  toast: (text: string) => void;
  openDialogue: (dialogue: Dialogue) => void;
  openConfirm: (confirm: ConfirmSpec) => void;
  openResult: (result: ResultSpec) => void;
  visit: (id: string, label: string) => void;
  finishMission: (key: MissionKey, xp: number, cosmetic: CosmeticId | CosmeticId[] | null, objective: string, notice: string) => void;
  setPhoneTab: (tab: GameState["phoneTab"]) => void;
  equipCosmetic: (id: CosmeticId) => void;
  movePlace: (place: Place) => void;
  setSettings: (patch: Partial<Save["settings"]>) => void;
  wipe: () => void;
};

function load(): Save | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Save;
    if (!data?.appearance?.name || !data.place || !data.missions) return null;
    const base = defaultSave({ ...defaultAppearance(), ...data.appearance });
    return { ...base, ...data, appearance: base.appearance, missions: { ...base.missions, ...data.missions } };
  } catch {
    return null;
  }
}

function persist(save: Save | null) {
  try {
    if (save) window.localStorage.setItem(KEY, JSON.stringify(save));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Gameplay can continue in memory when storage is unavailable.
  }
}

function loadSettings(save: Save | null) {
  try {
    return { ...DEFAULT_SETTINGS, ...save?.settings, ...JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch {
    return save?.settings || DEFAULT_SETTINGS;
  }
}

function pick<T>(list: T[]) {
  return list[Math.floor(Math.random() * list.length)];
}

export const useGame = create<GameState>((set, get) => ({
  phase: "menu",
  save: null,
  settings: DEFAULT_SETTINGS,
  overlay: null,
  hint: "",
  banner: "",
  pending: false,
  dialogue: null,
  confirm: null,
  result: null,
  phoneTab: "missions",
  draft: defaultAppearance(),
  hydrated: false,
  hydrate: () => {
    const save = load();
    bindSettings(() => get().settings);
    set({ save, settings: loadSettings(save), hydrated: true, draft: defaultAppearance() });
  },
  setPhase: (phase) => set({ phase, overlay: null }),
  setDraft: (patch) => set({ draft: { ...get().draft, ...patch } }),
  randomizeDraft: () => {
    const current = get().draft;
    set({
      draft: {
        ...current,
        gender: pick(["female", "male"]),
        skin: pick([0, 1, 2, 3, 4]),
        eyes: pick([0, 1, 2, 3, 4]),
        brows: pick([0, 1, 2]),
        expression: pick([0, 1, 2]),
        facialHair: pick([0, 1, 2, 3, 4]),
        hair: pick([0, 1, 2, 3, 4, 5, 6, 7]),
        hairColor: pick([0, 1, 2, 3, 4, 5, 6, 7]),
        outfit: pick([0, 1, 2, 3, 4, 5, 6, 7]),
        topColor: pick([0, 1, 2, 3, 4, 5, 6, 7]),
        bottomColor: pick([0, 1, 2, 3, 4, 5, 6, 7]),
        headwear: pick([0, 1, 2, 3, 4, 5, 6, 7]),
        eyewear: pick([0, 1, 2, 3, 4]),
        accessory: pick([0, 1, 2, 3, 4, 5, 6, 7]),
        shoes: pick([0, 1, 2, 3]),
        shoeColor: pick([0, 1, 2, 3, 4]),
      },
    });
    blip();
  },
  resetDraft: () => set({ draft: { ...defaultAppearance(), name: get().draft.name } }),
  beginNew: () => set({ phase: "cinematic", draft: defaultAppearance(), overlay: null }),
  confirmCharacter: () => {
    const name = get().draft.name.trim();
    if (!/^[A-Za-z][A-Za-z' -]{1,15}$/.test(name)) {
      return "Use 2–16 letters. Spaces, apostrophes, and hyphens are fine.";
    }
    const appearance = { ...get().draft, name };
    const save = { ...defaultSave(appearance), settings: get().settings };
    persist(save);
    set({ save, phase: "play", overlay: null });
    return null;
  },
  continueGame: () => {
    const save = get().save || load();
    if (!save) return false;
    set({ save, phase: "play", overlay: null });
    return true;
  },
  patch: (recipe) => {
    const save = get().save;
    if (!save) return;
    const next = structuredClone(save);
    recipe(next);
    if (Object.keys(next.appearance).every((key) => next.appearance[key as keyof Appearance] === save.appearance[key as keyof Appearance])) {
      next.appearance = save.appearance;
    }
    persist(next);
    set({ save: next });
  },
  setOverlay: (overlay) => set({ overlay }),
  setPhoneTab: (phoneTab) => set({ phoneTab, overlay: "phone" }),
  setHint: (hint) => {
    if (get().hint !== hint) set({ hint });
  },
  toast: (text) => {
    set({ banner: text });
    window.setTimeout(() => {
      if (get().banner === text) set({ banner: "" });
    }, 4200);
  },
  openDialogue: (dialogue) => set({ dialogue, overlay: "dialogue" }),
  openConfirm: (confirm) => set({ confirm, overlay: "confirm" }),
  openResult: (result) => set({ result, overlay: "result" }),
  visit: (id, label) => {
    const save = get().save;
    if (!save || save.visited.includes(id)) return;
    get().patch((next) => {
      next.visited.push(id);
      next.xp += 20;
      next.notices.unshift({ id: `visit-${id}`, text: `${label} is on your map.`, at: Date.now() });
      next.notices = next.notices.slice(0, 16);
    });
    blip();
  },
  finishMission: (key, xp, cosmetic, objective, notice) => {
    const save = get().save;
    if (!save || save.missions[key]) return;
    get().patch((next) => {
      next.missions[key] = true;
      next.xp += xp;
      next.objective = objective;
      const earned = cosmetic ? (Array.isArray(cosmetic) ? cosmetic : [cosmetic]) : [];
      for (const item of earned) {
        if (!next.cosmetics.includes(item)) next.cosmetics.push(item);
      }
      if (key === "monolith") next.dawn = true;
      next.notices.unshift({ id: `mission-${key}`, text: notice, at: Date.now() });
      next.notices = next.notices.slice(0, 16);
    });
    complete();
  },
  equipCosmetic: (id) => {
    const save = get().save;
    if (!save || !save.cosmetics.includes(id)) return;
    get().patch((next) => {
      if (id === "guardian-jacket") {
        next.appearance.outfit = 4;
        next.appearance.topColor = 0;
      } else if (id === "broker-shades") next.appearance.eyewear = 1;
      else if (id === "scout-pack") next.appearance.accessory = 1;
      else if (id === "ens-headset") next.appearance.headwear = 7;
      else if (id === "auditor-visor") next.appearance.eyewear = 4;
      else if (id === "liberator-crown") next.appearance.headwear = 8;
    });
    blip();
  },
  movePlace: (place) => get().patch((next) => { next.place = place; }),
  setSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // The current session still uses these settings.
    }
    get().patch((next) => { next.settings = settings; });
  },
  wipe: () => {
    persist(null);
    set({ save: null, phase: "menu", overlay: null, dialogue: null });
  },
}));
