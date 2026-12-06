import { useGame } from "@/game/store";
import type { Facing } from "@/game/types";

export const pad = { x: 0, y: 0, run: false, interact: false };
const keys = new Set<string>();
const movementKeys = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift", "e"]);

export function bindWorldControls() {
  const clear = () => { keys.clear(); pad.interact = false; };
  const down = (event: KeyboardEvent) => {
    const { phase, overlay } = useGame.getState();
    const key = event.key.toLowerCase();
    if (phase !== "play" || overlay || event.ctrlKey || event.metaKey ||
        (event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable]") ||
        !movementKeys.has(key)) return;
    event.preventDefault();
    if (key === "e" && !event.repeat) pad.interact = true;
    keys.add(key);
  };
  const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
  const unsubscribe = useGame.subscribe((state, before) => {
    if (state.overlay !== before.overlay || state.phase !== before.phase) clear();
  });
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  return () => {
    unsubscribe();
    clear();
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", clear);
  };
}

export function movement(facing: Facing) {
  const held = (letter: string, arrow: string) => Number(keys.has(letter) || keys.has(arrow));
  const x = held("d", "arrowright") - held("a", "arrowleft") + pad.x;
  const y = held("s", "arrowdown") - held("w", "arrowup") + pad.y;
  const length = Math.hypot(x, y);
  const run = keys.has("shift") || pad.run;
  if (length < 0.15) return { x: 0, y: 0, run, facing };
  if (Math.abs(x) > Math.abs(y)) facing = x > 0 ? "right" : "left";
  else facing = y > 0 ? "down" : "up";
  return { x: x / Math.max(length, 1), y: y / Math.max(length, 1), run, facing };
}

export function consumeInteract() {
  const pressed = pad.interact;
  pad.interact = false;
  return pressed;
}
