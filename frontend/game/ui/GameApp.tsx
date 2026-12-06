"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { blip, startMusic, unlock } from "@/game/audio";
import { authorizeRefund, discover, inspectRefund, loadHistory, loadWallet, negotiate, quoteSwap, settleResale, studioStatus, verifyMonolith } from "@/game/missions";
import { enterWorld, createGame } from "@/game/phaser/createGame";
import { pad } from "@/game/phaser/controls";
import type { ResultSpec } from "@/game/store";
import { useGame } from "@/game/store";
import { paintPreview } from "@/game/sprites";
import type { ReactNode } from "react";
import {
  ACCESSORIES,
  BROWS,
  CLOTH_COLORS,
  COSMETICS,
  EYE_COLORS,
  EYEWEAR,
  EXPRESSIONS,
  FACIAL,
  HAIR,
  HAIR_COLORS,
  HEADWEAR,
  OUTFITS,
  SHOES,
  SHOE_COLORS,
  SKIN,
  rankFor,
  type Appearance,
  type Facing,
} from "@/game/types";
import { BUILDINGS } from "@/game/world";
import type { Activity, Dashboard } from "@/lib/types";

const LINES = [
  { k: "Aurelia, before", t: "They told us money would move freely." },
  { k: "The Great Lockdown", t: "Instead, they built a world where it could never come back." },
  { k: "Silent markets", t: "The markets fell silent." },
  { k: "Locked contracts", t: "The contracts remained locked." },
  { k: "A forgotten city", t: "And the city forgot what freedom felt like." },
  { k: "Guardian", t: "Recovery protocol initialized. Awaiting commander identification." },
];

export default function GameApp() {
  const parentRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<ReturnType<typeof createGame> | null>(null);
  const booted = useRef(false);
  const phase = useGame((s) => s.phase);
  const hydrate = useGame((s) => s.hydrate);
  const save = useGame((s) => s.save);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!parentRef.current || booted.current) return;
    booted.current = true;
    const game = createGame(parentRef.current);
    gameRef.current = game;
    return () => {
      game.destroy(true);
      gameRef.current = null;
      booted.current = false;
    };
  }, []);

  useEffect(() => {
    if (phase === "play" && gameRef.current) enterWorld(gameRef.current);
  }, [phase]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const state = useGame.getState();
      if (state.phase !== "play") return;
      if (event.key === "Escape") {
        state.setOverlay(state.overlay ? null : "pause");
      } else if (event.key.toLowerCase() === "i" && !state.overlay) state.setOverlay("inventory");
      else if (event.key.toLowerCase() === "m" && !state.overlay) state.setOverlay("map");
      else if (event.key.toLowerCase() === "j" && !state.overlay) state.setPhoneTab("missions");
      else if (event.key.toLowerCase() === "c" && !state.overlay) state.setPhoneTab("messages");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#14231e] text-[#F7F5E9]">
      <div ref={parentRef} className="absolute inset-0" />
      {phase === "menu" ? <Menu hasSave={Boolean(save)} /> : null}
      {phase === "cinematic" ? <Cinematic /> : null}
      {phase === "create" ? <Creator /> : null}
      {phase === "play" ? <PlayHud /> : null}
    </div>
  );
}

function Menu({ hasSave }: { hasSave: boolean }) {
  const beginNew = useGame((s) => s.beginNew);
  const continueGame = useGame((s) => s.continueGame);
  const setOverlay = useGame((s) => s.setOverlay);
  const overlay = useGame((s) => s.overlay);
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-auto bg-[#07110ecc] p-4">
      <div className="pixel-panel w-full max-w-xl p-6 md:p-8">
        <p className="font-pixel text-[10px] tracking-wide text-[#C5FA83]">2089 · AURELIA</p>
        <h1 className="mt-3 font-serif text-4xl leading-none text-[#F7F5E9] md:text-5xl">RECLAIM</h1>
        <p className="mt-2 font-serif text-2xl text-[#D4A853]">The Lost Economy</p>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#d5d0c3]">Ctrl+Z for spending. Nothing spent should be lost forever.</p>
        <div className="mt-6 grid gap-2">
          <MenuButton onClick={() => { unlock(); startMusic(); blip(); beginNew(); }}>New game</MenuButton>
          <MenuButton disabled={!hasSave} onClick={() => { unlock(); startMusic(); blip(); continueGame(); }}>Continue</MenuButton>
          <MenuButton onClick={() => setOverlay("how")}>How to play</MenuButton>
          <MenuButton onClick={() => setOverlay("settings")}>Settings</MenuButton>
          <MenuButton onClick={() => setOverlay("about")}>About RECLAIM</MenuButton>
        </div>
      </div>
      {overlay === "how" || overlay === "settings" || overlay === "about" ? <InfoCard /> : null}
    </div>
  );
}

function MenuButton({ children, onClick, disabled }: { children: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="border border-[#C5FA83] px-4 py-3 text-left text-sm text-[#F7F5E9] hover:bg-[#C5FA83] hover:text-[#14231e] disabled:opacity-40">
      {children}
    </button>
  );
}

function Cinematic() {
  const [index, setIndex] = useState(0);
  const setPhase = useGame((s) => s.setPhase);
  useEffect(() => {
    if (index >= LINES.length) return;
    const timer = window.setTimeout(() => setIndex((value) => value + 1), 4000);
    return () => window.clearTimeout(timer);
  }, [index]);
  const done = index >= LINES.length;
  const line = LINES[Math.min(index, LINES.length - 1)];
  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#07110e]">
      <div className="flex justify-end p-4">
        <button type="button" className="border border-[#C5FA83] px-3 py-2 text-xs" onClick={() => setPhase("create")}>Skip</button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <Skyline dark={index > 0} eyes={index >= 5} />
        <motion.p key={line.t} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-8 max-w-lg font-serif text-2xl leading-snug text-[#F7F5E9] md:text-3xl">
          {line.t}
        </motion.p>
        <p className="mt-4 text-xs uppercase tracking-[0.2em] text-[#C5FA83]">{line.k}</p>
        {done ? (
          <button type="button" className="mt-8 bg-[#C5FA83] px-4 py-3 text-sm text-[#14231e]" onClick={() => setPhase("create")}>
            Identify yourself
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Skyline({ dark, eyes }: { dark: boolean; eyes: boolean }) {
  return (
    <div className="relative h-28 w-full max-w-lg">
      {Array.from({ length: 9 }).map((_, index) => (
        <span
          key={index}
          className="absolute bottom-0 block"
          style={{
            left: `${index * 11}%`,
            width: index % 2 ? 28 : 18,
            height: 30 + ((index * 17) % 50),
            background: dark ? "#1c2b24" : "#386641",
            boxShadow: dark ? "none" : "inset 0 0 0 2px #C5FA83",
          }}
        />
      ))}
      {eyes ? (
        <span className="absolute bottom-8 left-1/2 h-2 w-8 -translate-x-1/2 bg-[#C5FA83] shadow-[0_0_12px_#C5FA83]" />
      ) : null}
    </div>
  );
}

function Creator() {
  const draft = useGame((s) => s.draft);
  const setDraft = useGame((s) => s.setDraft);
  const randomizeDraft = useGame((s) => s.randomizeDraft);
  const resetDraft = useGame((s) => s.resetDraft);
  const confirmCharacter = useGame((s) => s.confirmCharacter);
  const setPhase = useGame((s) => s.setPhase);
  const [tab, setTab] = useState<"body" | "hair" | "clothes" | "gear">("body");
  const [dir, setDir] = useState<Facing>("down");
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      frame.current = (frame.current + 1) % 2;
      if (canvasRef.current) paintPreview(canvasRef.current, draft, dir, frame.current);
      timer = window.setTimeout(tick, 420);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [draft, dir]);

  return (
    <div className="absolute inset-0 z-30 overflow-auto bg-[#14231e] p-4 md:p-8">
      <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-[280px_1fr]">
        <div className="pixel-panel flex flex-col items-center p-4">
          <canvas ref={canvasRef} width={128} height={192} className="h-48 w-32" />
          <div className="mt-3 flex gap-2 text-xs">
            {(["left", "down", "up", "right"] as Facing[]).map((item) => (
              <button key={item} type="button" className={chip(dir === item)} onClick={() => setDir(item)}>{item}</button>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-[#d5d0c3]">Idle preview. The same layers are what walk through Aurelia.</p>
        </div>
        <div className="pixel-panel p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-[#C5FA83]">Commander identification</p>
          <input
            value={draft.name}
            onChange={(event) => setDraft({ name: event.target.value })}
            placeholder="Name"
            className="mt-3 w-full border border-[#386641] bg-[#07110e] px-3 py-2 text-sm outline-none"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {(["body", "hair", "clothes", "gear"] as const).map((item) => (
              <button key={item} type="button" className={chip(tab === item)} onClick={() => setTab(item)}>{item}</button>
            ))}
          </div>
          <div className="mt-4 space-y-4 text-sm">
            {tab === "body" ? (
              <>
                <Picker label="Body" value={draft.gender} options={["female", "male"]} onChange={(gender) => setDraft({ gender: gender as Appearance["gender"] })} />
                <Swatches label="Skin" colors={SKIN} value={draft.skin} onChange={(skin) => setDraft({ skin })} />
                <Swatches label="Eyes" colors={EYE_COLORS} value={draft.eyes} onChange={(eyes) => setDraft({ eyes })} />
                <Picker label="Brows" value={String(draft.brows)} options={BROWS.map(String)} display={BROWS} onChange={(value) => setDraft({ brows: Number(value) })} />
                <Picker label="Expression" value={String(draft.expression)} options={EXPRESSIONS.map(String)} display={EXPRESSIONS} onChange={(value) => setDraft({ expression: Number(value) })} />
                <Picker label="Facial hair" value={String(draft.facialHair)} options={FACIAL.map(String)} display={FACIAL} onChange={(value) => setDraft({ facialHair: Number(value) })} />
              </>
            ) : null}
            {tab === "hair" ? (
              <>
                <Picker label="Hair" value={String(draft.hair)} options={HAIR.map(String)} display={HAIR} onChange={(value) => setDraft({ hair: Number(value) })} />
                <Swatches label="Hair colour" colors={HAIR_COLORS} value={draft.hairColor} onChange={(hairColor) => setDraft({ hairColor })} />
              </>
            ) : null}
            {tab === "clothes" ? (
              <>
                <Picker label="Outfit" value={String(draft.outfit)} options={OUTFITS.map(String)} display={OUTFITS} onChange={(value) => setDraft({ outfit: Number(value) })} />
                <Swatches label="Top" colors={CLOTH_COLORS} value={draft.topColor} onChange={(topColor) => setDraft({ topColor })} />
                <Swatches label="Bottom" colors={CLOTH_COLORS} value={draft.bottomColor} onChange={(bottomColor) => setDraft({ bottomColor })} />
                <Picker label="Shoes" value={String(draft.shoes)} options={SHOES.map(String)} display={SHOES} onChange={(value) => setDraft({ shoes: Number(value) })} />
                <Swatches label="Shoe colour" colors={SHOE_COLORS} value={draft.shoeColor} onChange={(shoeColor) => setDraft({ shoeColor })} />
              </>
            ) : null}
            {tab === "gear" ? (
              <>
                <Picker label="Headwear" value={String(draft.headwear)} options={HEADWEAR.map(String)} display={HEADWEAR} onChange={(value) => setDraft({ headwear: Number(value) })} />
                <Picker label="Eyewear" value={String(draft.eyewear)} options={EYEWEAR.map(String)} display={EYEWEAR} onChange={(value) => setDraft({ eyewear: Number(value) })} />
                <Picker label="Accessory" value={String(draft.accessory)} options={ACCESSORIES.map(String)} display={ACCESSORIES} onChange={(value) => setDraft({ accessory: Number(value) })} />
              </>
            ) : null}
          </div>
          {error ? <p className="mt-3 text-sm text-[#e7b2a2]">{error}</p> : null}
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="border border-[#C5FA83] px-3 py-2 text-xs" onClick={randomizeDraft}>Randomize</button>
            <button type="button" className="border border-[#386641] px-3 py-2 text-xs" onClick={resetDraft}>Reset</button>
            <button type="button" className="border border-[#386641] px-3 py-2 text-xs" onClick={() => setPhase("menu")}>Back</button>
            <button
              type="button"
              className="bg-[#C5FA83] px-3 py-2 text-xs text-[#14231e]"
              onClick={() => {
                const message = confirmCharacter();
                setError(message);
                if (!message) {
                  unlock();
                  startMusic();
                }
              }}
            >
              Enter Aurelia
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PlayHud() {
  const save = useGame((s) => s.save);
  const hint = useGame((s) => s.hint);
  const banner = useGame((s) => s.banner);
  const overlay = useGame((s) => s.overlay);
  const setOverlay = useGame((s) => s.setOverlay);
  const setPhoneTab = useGame((s) => s.setPhoneTab);
  if (!save) return null;
  const rank = rankFor(save.xp);
  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-20">
        <div className="flex items-start justify-between p-3 md:p-4">
          <div className="pixel-panel pointer-events-auto min-w-[9.5rem] px-3 py-2">
            <p className="text-sm">{save.appearance.name}</p>
            <p className="text-[10px] uppercase tracking-wide text-[#C5FA83]">Lv {rank.level} · {rank.name}</p>
            <div className="mt-1 h-1.5 w-28 bg-[#07110e]"><span className="block h-full bg-[#C5FA83]" style={{ width: `${Math.round(rank.progress * 100)}%` }} /></div>
          </div>
          <div className="flex gap-2">
            <HudButton onClick={() => setPhoneTab("wallet")}>Wallet</HudButton>
            <HudButton onClick={() => setPhoneTab("messages")}>Comms</HudButton>
            <HudButton onClick={() => setOverlay("map")}>Map</HudButton>
            <HudButton onClick={() => setOverlay("pause")}>Menu</HudButton>
          </div>
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3 md:bottom-4 md:left-4 md:right-4">
          <div className="pixel-panel max-w-xs px-3 py-2 text-xs leading-relaxed">{save.objective}</div>
          <div className="pixel-panel px-3 py-2 text-xs">{hint || "WASD to move · E to talk"}</div>
          <div className="hidden gap-2 md:flex">
            <HudButton onClick={() => setOverlay("inventory")}>Inventory</HudButton>
            <HudButton onClick={() => setPhoneTab("missions")}>Journal</HudButton>
          </div>
        </div>
        {banner ? <div className="absolute left-1/2 top-20 max-w-md -translate-x-1/2 pixel-panel px-4 py-3 text-sm">{banner}</div> : null}
      </div>
      <Joystick />
      {overlay ? <PlayOverlay /> : null}
    </>
  );
}

function HudButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="pointer-events-auto border border-[#C5FA83] bg-[#14231ee6] px-2 py-2 text-[10px] uppercase tracking-wide">
      {children}
    </button>
  );
}

function Joystick() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const point = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      pad.x = Math.max(-1, Math.min(1, x * 2));
      pad.y = Math.max(-1, Math.min(1, y * 2));
    };
    const end = () => {
      pad.x = 0;
      pad.y = 0;
    };
    node.addEventListener("pointerdown", point);
    node.addEventListener("pointermove", (event) => {
      if (event.buttons) point(event);
    });
    node.addEventListener("pointerup", end);
    node.addEventListener("pointerleave", end);
    return () => {
      node.removeEventListener("pointerdown", point);
      node.removeEventListener("pointerup", end);
    };
  }, []);
  return (
    <div className="absolute bottom-24 left-4 z-20 flex items-end gap-4 md:hidden">
      <div ref={ref} className="h-24 w-24 rounded-full border border-[#C5FA83] bg-[#14231ecc]" />
      <button type="button" className="h-16 w-16 rounded-full bg-[#C5FA83] text-xs text-[#14231e]" onPointerDown={() => { pad.interact = true; }}>
        E
      </button>
    </div>
  );
}

function PlayOverlay() {
  const overlay = useGame((s) => s.overlay);
  if (overlay === "dialogue") return <DialogueBox />;
  if (overlay === "confirm") return <ConfirmBox />;
  if (overlay === "result") return <ResultBox />;
  if (overlay === "pause") return <PauseBox />;
  if (overlay === "inventory") return <InventoryBox />;
  if (overlay === "phone") return <PhoneBox />;
  if (overlay === "map") return <MapBox />;
  if (overlay === "equip") return <EquipBox />;
  if (overlay === "studio") return <StudioBox />;
  if (overlay === "how" || overlay === "settings" || overlay === "about") return <InfoCard />;
  return null;
}

function DialogueBox() {
  const dialogue = useGame((s) => s.dialogue);
  const [shown, setShown] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setShown("");
    if (!dialogue) return;
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setShown(dialogue.text.slice(0, index));
      if (index >= dialogue.text.length) window.clearInterval(timer);
    }, 16);
    return () => window.clearInterval(timer);
  }, [dialogue]);
  if (!dialogue) return null;
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 p-4">
      <div className="pixel-panel mx-auto max-w-3xl p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs uppercase tracking-[0.16em] text-[#C5FA83]">{dialogue.speaker}</p>
          <button type="button" className="text-xs text-[#d5d0c3]" onClick={() => setShown(dialogue.text)}>Skip</button>
        </div>
        <p className="mt-2 min-h-16 text-sm leading-relaxed">{shown}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {dialogue.choices.map((choice) => (
            <button key={choice.label} type="button" disabled={busy} className="border border-[#C5FA83] px-3 py-2 text-xs disabled:opacity-50" onClick={() => { setBusy(true); void runChoice(choice.action, choice.name).finally(() => setBusy(false)); }}>
              {choice.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

async function runChoice(action?: string, name?: string) {
  const state = useGame.getState();
  const save = state.save;
  if (!save) return;
  if (!action || action === "close") {
    state.setOverlay(null);
    return;
  }
  if (action === "phone") {
    state.setPhoneTab("missions");
    return;
  }
  if (action === "equip") {
    state.setOverlay("equip");
    return;
  }
  if (action === "history") {
    state.setPhoneTab("history");
    return;
  }
  if (action === "studio") {
    state.setOverlay(null);
    try {
      state.openResult(await studioStatus());
    } catch (error) {
      state.openResult(fail(error));
    }
    return;
  }
  if (action === "inspect-refund") {
    try {
      const text = await inspectRefund();
      state.openDialogue({ speaker: "Guardian", text, choices: [{ label: "Authorize the refund", action: "confirm-refund" }, { label: "Not yet", action: "close" }] });
    } catch (error) {
      state.openResult(fail(error));
    }
    return;
  }
  if (action === "confirm-refund") {
    state.openConfirm({
      title: "Authorize Guardian",
      note: "This uses Alice Chen's prepared payment. Your commander name is what the city calls you. The refund still has to pass the deadline check.",
      action: "refund",
      rows: [
        { label: "Asset", value: "Priority onboarding escrow" },
        { label: "Amount", value: "100.00 HBAR" },
        { label: "Network", value: "Hedera testnet, or the coordinator if no hash is returned" },
        { label: "Fees", value: "None" },
        { label: "Recipient", value: "Alice Chen" },
        { label: "Result", value: "The full amount returns if delivery never came" },
      ],
    });
    return;
  }
  if (action === "confirm-settle") {
    state.openConfirm({
      title: "Approve the resale",
      note: "Lane, Moss, and Bob are simulated buyers. The transfer itself is checked by the same rules as the marketplace contract, and Studio access is checked on the server.",
      action: "settle",
      rows: [
        { label: "Asset", value: "Annual Pro access pass" },
        { label: "Amount", value: "64.00 HBAR" },
        { label: "Network", value: "Coordinator marketplace, matching RecoveryMarketplace" },
        { label: "Fees", value: "1.28 HBAR to the broker" },
        { label: "Recipient", value: "Alice receives 62.72 HBAR. Bob receives the pass." },
        { label: "Result", value: "Alice loses Studio. Bob gains it." },
      ],
    });
    return;
  }
  if (action === "run-broker") {
    try {
      state.openResult(await negotiate());
    } catch (error) {
      state.openResult(fail(error));
    }
    return;
  }
  if (action === "resolve" && name) {
    try {
      const result = await discover(name);
      state.openResult(result);
      if (result.ok) {
        state.finishMission("ens", 100, ["ens-headset", "scout-pack"], "Visit the Swap Bank, or open the Monolith.", "Scout found a name and called its endpoint.");
      }
    } catch (error) {
      state.openResult(fail(error));
    }
    return;
  }
  if (action === "quote") {
    try {
      const result = await quoteSwap();
      state.openResult(result);
      if (result.ok) state.finishMission("swap", 80, null, "The Swap Bank is online. The Monolith is the last door.", "A real Uniswap quote came back.");
    } catch (error) {
      state.openResult(fail(error));
    }
    return;
  }
  if (action === "verify-monolith") {
    try {
      const result = await verifyMonolith();
      state.openResult(result);
      if (result.ok) {
        state.finishMission("monolith", 160, ["auditor-visor", "liberator-crown"], "Aurelia is awake. Roam freely.", "The Monolith lost the pass.");
      }
    } catch (error) {
      state.openResult(fail(error));
    }
  }
}

function fail(error: unknown): ResultSpec {
  return {
    ok: false,
    title: "The action stopped",
    lines: [error instanceof Error ? error.message : "The ledger refused the action."],
    network: "Unchanged",
  };
}

function ConfirmBox() {
  const confirm = useGame((s) => s.confirm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!confirm) return null;
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-[#07110ecc] p-4">
      <div className="pixel-panel w-full max-w-lg p-5">
        <p className="text-xs uppercase tracking-[0.16em] text-[#D4A853]">Confirm</p>
        <h2 className="mt-2 font-serif text-3xl">{confirm.title}</h2>
        <dl className="mt-4 space-y-2 text-sm">
          {confirm.rows.map((row) => (
            <div key={row.label} className="grid grid-cols-[110px_1fr] gap-2">
              <dt className="text-[#C5FA83]">{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-[#d5d0c3]">{confirm.note}</p>
        {error ? <p className="mt-3 text-sm text-[#e7b2a2]">{error}</p> : null}
        <div className="mt-5 flex gap-2">
          <button type="button" className="border border-[#386641] px-3 py-2 text-xs" onClick={() => useGame.getState().setOverlay(null)}>Back</button>
          <button
            type="button"
            disabled={busy}
            className="bg-[#C5FA83] px-3 py-2 text-xs text-[#14231e] disabled:opacity-50"
            onClick={() => {
              setBusy(true);
              setError(null);
              void (confirm.action === "refund" ? authorizeRefund() : settleResale())
                .then((result) => {
                  useGame.getState().openResult(result);
                  if (!result.ok) return;
                  if (confirm.action === "refund") {
                    useGame.getState().finishMission("guardian", 120, "guardian-jacket", "The Exchange is open. Find Broker.", "Guardian returned the locked 100 HBAR.");
                  } else {
                    useGame.getState().finishMission("broker", 140, "broker-shades", "Agent Headquarters is awake. Meet Scout.", "The pass changed hands.");
                  }
                })
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Refused."))
                .finally(() => setBusy(false));
            }}
          >
            {busy ? "Working…" : "Authorize"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ResultBox() {
  const result = useGame((s) => s.result);
  if (!result) return null;
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-[#07110ecc] p-4">
      <div className="pixel-panel max-h-[80vh] w-full max-w-lg overflow-auto p-5">
        <p className="text-xs uppercase tracking-[0.16em] text-[#C5FA83]">{result.ok ? "Recorded" : "Stopped"}</p>
        <h2 className="mt-2 font-serif text-3xl">{result.title}</h2>
        <div className="mt-4 space-y-2 text-sm leading-relaxed">
          {result.lines.map((line) => <p key={line}>{line}</p>)}
        </div>
        <p className="mt-4 text-xs text-[#D4A853]">{result.network}</p>
        {result.tx ? <p className="mt-2 break-all font-mono text-[11px] text-[#d5d0c3]">{result.tx}</p> : null}
        {result.explorer ? <a className="mt-2 inline-block text-sm text-[#C5FA83] underline" href={result.explorer} target="_blank" rel="noreferrer">Open on HashScan</a> : null}
        <button type="button" className="mt-5 border border-[#C5FA83] px-3 py-2 text-xs" onClick={() => useGame.getState().setOverlay(null)}>Close</button>
      </div>
    </div>
  );
}

function PauseBox() {
  const setOverlay = useGame((s) => s.setOverlay);
  const setPhase = useGame((s) => s.setPhase);
  const wipe = useGame((s) => s.wipe);
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-[#07110ecc] p-4">
      <div className="pixel-panel w-full max-w-sm p-5">
        <h2 className="font-serif text-3xl">Paused</h2>
        <div className="mt-4 grid gap-2">
          <MenuButton onClick={() => setOverlay(null)}>Resume</MenuButton>
          <MenuButton onClick={() => setOverlay("how")}>How to play</MenuButton>
          <MenuButton onClick={() => setOverlay("settings")}>Settings</MenuButton>
          <MenuButton onClick={() => setOverlay("about")}>About</MenuButton>
          <MenuButton onClick={() => { setPhase("menu"); setOverlay(null); }}>Title</MenuButton>
          <MenuButton onClick={() => { wipe(); setPhase("menu"); }}>Erase this commander</MenuButton>
        </div>
      </div>
    </div>
  );
}

function InventoryBox() {
  const save = useGame((s) => s.save);
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadWallet().then(setDash).catch((reason: Error) => setError(reason.message));
  }, []);
  return (
    <Sheet title="Inventory" kicker="Fictional gear stays out of the ledger">
      <p className="text-xs uppercase tracking-[0.14em] text-[#C5FA83]">Cosmetics</p>
      <div className="mt-2 grid gap-2">
        {(save?.cosmetics.length ? save.cosmetics : ["none"]).map((id) => (
          <p key={id} className="border border-[#386641] px-3 py-2 text-sm">{id === "none" ? "Nothing earned yet." : COSMETICS.find((item) => item.id === id)?.name}</p>
        ))}
      </div>
      <p className="mt-4 text-xs uppercase tracking-[0.14em] text-[#D4A853]">Prepared ledger · Alice</p>
      {error ? <p className="mt-2 text-sm text-[#e7b2a2]">{error}</p> : null}
      <div className="mt-2 space-y-2">
        {(dash?.purchases || []).map((purchase) => (
          <p key={purchase.id} className="border border-[#303b3b] px-3 py-2 text-sm">{purchase.product} · {purchase.amount} HBAR · {purchase.status}</p>
        ))}
        {(dash?.entitlements || []).map((pass) => (
          <p key={pass.id} className="border border-[#303b3b] px-3 py-2 text-sm">{pass.product} · owner {pass.owner} · {pass.remaining} HBAR left · {pass.active ? "live" : "locked or inactive"}</p>
        ))}
      </div>
    </Sheet>
  );
}

function PhoneBox() {
  const tab = useGame((s) => s.phoneTab);
  const save = useGame((s) => s.save);
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [history, setHistory] = useState<Activity[]>([]);
  useEffect(() => {
    if (tab === "wallet") loadWallet().then(setDash).catch(() => setDash(null));
    if (tab === "history") loadHistory().then(setHistory).catch(() => setHistory([]));
  }, [tab]);
  return (
    <Sheet title="Communicator" kicker="Aurelia mesh">
      <div className="flex flex-wrap gap-2">
        {(["messages", "missions", "wallet", "history", "settings"] as const).map((item) => (
          <button key={item} type="button" className={chip(tab === item)} onClick={() => useGame.setState({ phoneTab: item })}>{item}</button>
        ))}
      </div>
      <div className="mt-4 space-y-2 text-sm">
        {tab === "messages" ? (save?.notices.length ? save.notices.map((notice) => <p key={notice.id} className="border border-[#386641] px-3 py-2">{notice.text}</p>) : <p>No messages yet.</p>) : null}
        {tab === "missions" ? (
          <>
            <p>{save?.objective}</p>
            <p>Vault {mark(save?.missions.guardian)} · Exchange {mark(save?.missions.broker)} · Names {mark(save?.missions.ens)} · Swap {mark(save?.missions.swap)} · Monolith {mark(save?.missions.monolith)}</p>
          </>
        ) : null}
        {tab === "wallet" && dash ? (
          <>
            <p>Prepared balance for Alice: {dash.stats.balance || dash.user.balance} HBAR.</p>
            <p className="text-xs text-[#d5d0c3]">This is the demo ledger, not your commander's pockets. HBAR here is testnet or coordinator credit, not earnings.</p>
          </>
        ) : null}
        {tab === "history" ? history.slice(0, 8).map((item) => (
          <p key={item.id} className="border border-[#303b3b] px-3 py-2">
            {item.summary}
            {item.explorer ? <a className="mt-1 block text-[#C5FA83] underline" href={item.explorer} target="_blank" rel="noreferrer">HashScan</a> : null}
          </p>
        )) : null}
        {tab === "settings" ? <SettingsForm /> : null}
      </div>
    </Sheet>
  );
}

function MapBox() {
  const save = useGame((s) => s.save);
  return (
    <Sheet title="Aurelia" kicker="Districts">
      <div className="grid gap-2">
        {BUILDINGS.map((building) => {
          const sealed = building.need && !save?.missions[building.need];
          return (
            <p key={building.id} className="flex items-center justify-between border border-[#386641] px-3 py-2 text-sm">
              <span>{building.name}</span>
              <span className="text-xs text-[#C5FA83]">{sealed ? "Sealed" : save?.visited.includes(building.id) ? "Visited" : "Open"}</span>
            </p>
          );
        })}
      </div>
    </Sheet>
  );
}

function EquipBox() {
  const save = useGame((s) => s.save);
  const equipCosmetic = useGame((s) => s.equipCosmetic);
  const patch = useGame((s) => s.patch);
  if (!save) return null;
  return (
    <Sheet title="Wardrobe" kicker="Cosmetics are not assets">
      <div className="grid gap-2">
        {save.cosmetics.length === 0 ? <p className="text-sm">Earn pieces by restoring districts.</p> : null}
        {save.cosmetics.map((id) => {
          const item = COSMETICS.find((entry) => entry.id === id);
          return (
            <button key={id} type="button" className="border border-[#C5FA83] px-3 py-2 text-left text-sm" onClick={() => equipCosmetic(id)}>
              Wear {item?.name}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-xs uppercase tracking-[0.14em] text-[#C5FA83]">Hair</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {HAIR.map((label, index) => (
          <button key={label} type="button" className={chip(save.appearance.hair === index)} onClick={() => patch((next) => { next.appearance.hair = index; })}>{label}</button>
        ))}
      </div>
      <div className="mt-3">
        <Swatches label="Colour" colors={HAIR_COLORS} value={save.appearance.hairColor} onChange={(hairColor) => patch((next) => { next.appearance.hairColor = hairColor; })} />
      </div>
    </Sheet>
  );
}

function StudioBox() {
  const [prompt, setPrompt] = useState("Tell the team the launch moved to Thursday.");
  const [output, setOutput] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="RECLAIM Studio" kicker="The pass decides who writes">
      <p className="text-sm leading-relaxed">The desk asks the server. A listed pass stays locked. After settlement, only the new owner gets a draft.</p>
      <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-3 h-24 w-full border border-[#386641] bg-[#07110e] p-2 text-sm outline-none" />
      <button
        type="button"
        disabled={busy}
        className="mt-3 bg-[#C5FA83] px-3 py-2 text-xs text-[#14231e]"
        onClick={() => {
          setBusy(true);
          void studioStatus()
            .then((result) => setOutput(result.lines.join("\n\n")))
            .catch((error: Error) => setOutput(error.message))
            .finally(() => setBusy(false));
        }}
      >
        {busy ? "Checking…" : "Check Alice and Bob"}
      </button>
      {output ? <pre className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-[#d5d0c3]">{output}</pre> : null}
    </Sheet>
  );
}

function Sheet({ title, kicker, children }: { title: string; kicker: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-[#07110ecc] p-4">
      <div className="pixel-panel max-h-[86vh] w-full max-w-lg overflow-auto p-5">
        <p className="text-xs uppercase tracking-[0.16em] text-[#C5FA83]">{kicker}</p>
        <h2 className="mt-2 font-serif text-3xl">{title}</h2>
        <div className="mt-4">{children}</div>
        <button type="button" className="mt-5 border border-[#C5FA83] px-3 py-2 text-xs" onClick={() => useGame.getState().setOverlay(null)}>Close</button>
      </div>
    </div>
  );
}

function InfoCard() {
  const overlay = useGame((s) => s.overlay);
  const setOverlay = useGame((s) => s.setOverlay);
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-[#07110ee6] p-4">
      <div className="pixel-panel max-h-[86vh] w-full max-w-lg overflow-auto p-5 text-sm leading-relaxed">
        {overlay === "how" ? (
          <>
            <h2 className="font-serif text-3xl">How to play</h2>
            <p className="mt-3">WASD or arrows move. Shift runs. E talks and enters doors. I inventory, J journal, M map, Esc pauses. On a phone, use the pad and the E button.</p>
            <p className="mt-2">Wake the Vault, then the Exchange, then the names, then the Monolith. Money moves only after you confirm it. Costumes never spend.</p>
          </>
        ) : null}
        {overlay === "about" ? (
          <>
            <h2 className="font-serif text-3xl">About</h2>
            <p className="mt-3">RECLAIM turns a real recovery into a city. Guardian refunds an eligible escrow. Broker resells unused access. Scout reads agent names. Studio checks the pass on the server.</p>
            <p className="mt-2">The prepared story uses Alice, Bob, and simulated buyers. A coordinator hash is not a Hedera transaction. A catalog name is not an ENS registration. A local swap estimate is not a Uniswap route.</p>
          </>
        ) : null}
        {overlay === "settings" ? (
          <>
            <h2 className="font-serif text-3xl">Settings</h2>
            <SettingsForm />
            <p className="mt-4 text-xs text-[#d5d0c3]">Audio is original synthesis, not a licensed track. Pixel art in the city is drawn in code.</p>
          </>
        ) : null}
        <button type="button" className="mt-5 border border-[#C5FA83] px-3 py-2 text-xs" onClick={() => setOverlay(null)}>Close</button>
      </div>
    </div>
  );
}

function SettingsForm() {
  const save = useGame((s) => s.save);
  const setSettings = useGame((s) => s.setSettings);
  const settings = save?.settings || { music: 0.35, sfx: 0.6, muted: false };
  return (
    <div className="mt-3 space-y-3 text-sm">
      <label className="block">Music
        <input type="range" min={0} max={1} step={0.05} value={settings.music} onChange={(event) => { setSettings({ music: Number(event.target.value) }); import("@/game/audio").then((audio) => audio.apply()); }} className="mt-1 w-full" />
      </label>
      <label className="block">Effects
        <input type="range" min={0} max={1} step={0.05} value={settings.sfx} onChange={(event) => { setSettings({ sfx: Number(event.target.value) }); import("@/game/audio").then((audio) => audio.apply()); }} className="mt-1 w-full" />
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={settings.muted} onChange={(event) => { setSettings({ muted: event.target.checked }); import("@/game/audio").then((audio) => audio.apply()); }} />
        Mute
      </label>
      <a className="inline-block text-[#C5FA83] underline" href="/activity">Open the full ledger</a>
    </div>
  );
}

function Picker({ label, value, options, display, onChange }: { label: string; value: string; options: string[]; display?: string[]; onChange: (value: string) => void }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-[#C5FA83]">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option, index) => (
          <button key={option} type="button" className={chip(value === option)} onClick={() => onChange(option)}>{display ? display[index] : option}</button>
        ))}
      </div>
    </div>
  );
}

function Swatches({ label, colors, value, onChange }: { label: string; colors: string[]; value: number; onChange: (value: number) => void }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-[#C5FA83]">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {colors.map((color, index) => (
          <button key={color} type="button" aria-label={color} onClick={() => onChange(index)} className="h-6 w-6 border" style={{ background: color, outline: value === index ? "2px solid #C5FA83" : "none" }} />
        ))}
      </div>
    </div>
  );
}

function chip(active: boolean) {
  return active ? "border border-[#C5FA83] bg-[#C5FA83] px-2 py-1 text-xs text-[#14231e]" : "border border-[#386641] px-2 py-1 text-xs";
}

function mark(done?: boolean) {
  return done ? "restored" : "dark";
}

