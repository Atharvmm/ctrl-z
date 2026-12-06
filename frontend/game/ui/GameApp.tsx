"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { blip, startMusic, unlock } from "@/game/audio";
import { authorizeRefund, campaignListing, discover, inspectRefund, loadHistory, loadWallet, negotiate, prepareRefund, prepareSettlement, quoteSwap, settleResale, studioStatus, verifyMonolith } from "@/game/missions";
import { enterWorld, createGame } from "@/game/phaser/createGame";
import { bindWorldControls, pad } from "@/game/phaser/controls";
import type { ResultSpec } from "@/game/store";
import { useGame } from "@/game/store";
import { paintAgentPortrait, paintPreview } from "@/game/sprites";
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
import { BUILDINGS, COLS, ROWS, TILE, doorPoint } from "@/game/world";
import type { Activity, Dashboard, Listing } from "@/lib/types";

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
    const resume = new URLSearchParams(window.location.search).get("resume") === "1";
    if (!resume || !useGame.getState().continueGame()) return;

    const resumeMusic = () => {
      window.removeEventListener("pointerdown", resumeMusic);
      window.removeEventListener("keydown", resumeMusic);
      if (useGame.getState().phase === "play") startMusic();
    };
    window.addEventListener("pointerdown", resumeMusic);
    window.addEventListener("keydown", resumeMusic);
    return () => {
      window.removeEventListener("pointerdown", resumeMusic);
      window.removeEventListener("keydown", resumeMusic);
    };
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
    if (gameRef.current) enterWorld(gameRef.current, phase);
  }, [phase]);

  useEffect(() => {
    const releaseWorldControls = bindWorldControls();
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.repeat || event.metaKey || event.ctrlKey || target?.closest("input, textarea, select, [contenteditable]")) return;
      const state = useGame.getState();
      if (state.phase !== "play" || state.pending) return;
      if (event.key === "Escape") {
        state.setOverlay(state.overlay ? null : "pause");
      } else if (event.key.toLowerCase() === "i" && !state.overlay) state.setOverlay("inventory");
      else if (event.key.toLowerCase() === "m" && !state.overlay) state.setOverlay("map");
      else if (event.key.toLowerCase() === "j" && !state.overlay) state.setPhoneTab("missions");
      else if (event.key.toLowerCase() === "c" && !state.overlay) state.setPhoneTab("messages");
    };
    window.addEventListener("keydown", onKey);
    return () => { releaseWorldControls(); window.removeEventListener("keydown", onKey); };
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
    <div className="game-title absolute inset-0 z-20 flex items-end overflow-auto p-4 sm:items-center sm:p-10">
      <div className="game-title-card pixel-panel w-full max-w-md p-6 md:p-8">
        <p className="font-pixel text-[10px] tracking-wide text-[#C5FA83]">2089 · AURELIA</p>
        <h1 className="mt-3 font-serif text-4xl leading-none text-[#F7F5E9] md:text-5xl">RECLAIM</h1>
        <p className="mt-2 font-serif text-2xl text-[#D4A853]">The Lost Economy</p>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#d5d0c3]">Ctrl+Z for spending. Nothing spent should be lost forever.</p>
        <div className="mt-6 grid gap-2">
          <MenuButton onClick={() => { if (hasSave && !window.confirm("Start a new commander? Your current commander is kept until you enter Aurelia.")) return; unlock(); startMusic(); blip(); beginNew(); }}>New game</MenuButton>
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
  const updateFace = (change: Partial<Appearance>) => {
    setDir("down");
    setDraft(change);
  };

  useEffect(() => {
    const paint = () => {
      if (canvasRef.current) paintPreview(canvasRef.current, draft, dir, frame.current);
    };
    paint();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      frame.current = (frame.current + 1) % 3;
      paint();
    }, 420);
    return () => window.clearInterval(timer);
  }, [draft, dir]);

  return (
    <div className="absolute inset-0 z-30 overflow-auto bg-[#14231e] p-4 md:p-8">
      <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-[280px_1fr]">
        <div className="pixel-panel sticky top-0 z-10 flex items-center justify-center gap-3 p-3 md:static md:flex-col md:justify-start md:p-4">
          <canvas ref={canvasRef} width={128} height={192} role="img" aria-label="Avatar preview" className="avatar-preview h-24 w-16 shrink-0 md:h-48 md:w-32" />
          <div className="flex flex-wrap justify-center gap-2 text-xs md:mt-3">
            {(["left", "down", "up", "right"] as Facing[]).map((item) => (
              <button key={item} type="button" aria-pressed={dir === item} className={chip(dir === item)} onClick={() => setDir(item)}>{item}</button>
            ))}
          </div>
          <p className="mt-3 hidden text-center text-xs text-[#d5d0c3] md:block">Idle preview</p>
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
              <button key={item} type="button" aria-pressed={tab === item} className={chip(tab === item)} onClick={() => setTab(item)}>{item}</button>
            ))}
          </div>
          <div className="mt-4 space-y-4 text-sm">
            {tab === "body" ? (
              <>
                <Picker label="Body" value={draft.gender} options={["female", "male"]} onChange={(gender) => setDraft({ gender: gender as Appearance["gender"] })} />
                <Swatches label="Skin" colors={SKIN} value={draft.skin} onChange={(skin) => setDraft({ skin })} />
                <Swatches label="Eyes" colors={EYE_COLORS} value={draft.eyes} onChange={(eyes) => updateFace({ eyes })} />
                <IndexPicker label="Brows" value={draft.brows} options={BROWS} onChange={(brows) => updateFace({ brows })} />
                <IndexPicker label="Expression" value={draft.expression} options={EXPRESSIONS} onChange={(expression) => updateFace({ expression })} />
                <IndexPicker label="Facial hair" value={draft.facialHair} options={FACIAL} onChange={(facialHair) => updateFace({ facialHair })} />
                {draft.eyewear > 0 || draft.headwear === 6 ? (
                  <p className="text-xs text-[#d5d0c3]">Eyewear and helmets can cover parts of the face.</p>
                ) : null}
              </>
            ) : null}
            {tab === "hair" ? (
              <>
                <IndexPicker label="Hair" value={draft.hair} options={HAIR} onChange={(hair) => setDraft({ hair })} />
                <Swatches label="Hair colour" colors={HAIR_COLORS} value={draft.hairColor} onChange={(hairColor) => setDraft({ hairColor })} />
              </>
            ) : null}
            {tab === "clothes" ? (
              <>
                <IndexPicker label="Outfit" value={draft.outfit} options={OUTFITS} onChange={(outfit) => setDraft({ outfit })} />
                <Swatches label="Top" colors={CLOTH_COLORS} value={draft.topColor} onChange={(topColor) => setDraft({ topColor })} />
                <Swatches label="Bottom" colors={CLOTH_COLORS} value={draft.bottomColor} onChange={(bottomColor) => setDraft({ bottomColor })} />
                <IndexPicker label="Shoes" value={draft.shoes} options={SHOES} onChange={(shoes) => setDraft({ shoes })} />
                <Swatches label="Shoe colour" colors={SHOE_COLORS} value={draft.shoeColor} onChange={(shoeColor) => setDraft({ shoeColor })} />
              </>
            ) : null}
            {tab === "gear" ? (
              <>
                <IndexPicker label="Headwear" value={draft.headwear} options={HEADWEAR} onChange={(headwear) => setDraft({ headwear })} />
                <IndexPicker label="Eyewear" value={draft.eyewear} options={EYEWEAR} onChange={(eyewear) => updateFace({ eyewear })} />
                <IndexPicker label="Accessory" value={draft.accessory} options={ACCESSORIES} onChange={(accessory) => setDraft({ accessory })} />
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
      <div inert={Boolean(overlay)} className="pointer-events-none absolute inset-0 z-20">
        <div className="flex items-start justify-between p-3 md:p-4">
          <div className="pixel-panel pointer-events-auto min-w-[9.5rem] px-3 py-2">
            <p className="text-sm">{save.appearance.name}</p>
            <p className="text-[10px] uppercase tracking-wide text-[#C5FA83]">Lv {rank.level} · {rank.name}</p>
            <div className="mt-1 h-1.5 w-28 bg-[#07110e]"><span className="block h-full bg-[#C5FA83]" style={{ width: `${Math.round(rank.progress * 100)}%` }} /></div>
          </div>
          <div className="flex flex-wrap justify-end gap-1.5">
            <HudButton onClick={() => setPhoneTab("wallet")}>Wallet</HudButton>
            <HudButton onClick={() => setPhoneTab("messages")}>Comms</HudButton>
            <HudButton onClick={() => setOverlay("map")}>Map</HudButton>
            <span className="md:hidden"><HudButton onClick={() => setOverlay("inventory")}>Gear</HudButton></span>
            <HudButton onClick={() => setOverlay("pause")}>Menu</HudButton>
          </div>
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3 md:bottom-4 md:left-4 md:right-4">
          <div className="pixel-panel max-w-xs px-3 py-2 text-xs leading-relaxed">{save.objective}</div>
          <div className="pixel-panel hidden px-3 py-2 text-xs md:block">{hint || "WASD to move · E to interact"}</div>
          <div className="hidden gap-2 md:flex">
            <HudButton onClick={() => setOverlay("inventory")}>Inventory</HudButton>
            <HudButton onClick={() => setPhoneTab("missions")}>Journal</HudButton>
          </div>
        </div>
        {banner ? <div className="absolute left-1/2 top-20 max-w-md -translate-x-1/2 pixel-panel px-4 py-3 text-sm">{banner}</div> : null}
      </div>
      {!overlay ? <Joystick hint={hint} /> : null}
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

function Joystick({ hint }: { hint: string }) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const pointer = useRef<number | null>(null);
  const update = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) / 31;
    const y = (event.clientY - rect.top - rect.height / 2) / 31;
    const length = Math.max(1, Math.hypot(x, y));
    pad.x = x / length;
    pad.y = y / length;
    pad.run = Math.hypot(x, y) > 1.25;
    setPosition({ x: pad.x * 26, y: pad.y * 26 });
  };
  const reset = () => {
    pointer.current = null;
    pad.x = pad.y = 0;
    pad.run = false;
    setPosition({ x: 0, y: 0 });
  };
  useEffect(() => () => { pad.x = pad.y = 0; pad.run = false; }, []);
  return (
    <div className="game-touch pointer-events-none absolute inset-x-4 bottom-20 z-20 flex items-end justify-between">
      <div className="game-stick pointer-events-auto relative grid h-24 w-24 touch-none place-items-center rounded-full"
        aria-label="Movement joystick"
        onPointerDown={(event) => {
          if (pointer.current !== null) return;
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          update(event);
        }}
        onPointerMove={(event) => { if (pointer.current === event.pointerId) update(event); }}
        onLostPointerCapture={reset} onPointerCancel={reset}
      >
        <span className="game-stick-thumb h-10 w-10 rounded-full" style={{ transform: `translate(${position.x}px, ${position.y}px)` }} />
      </div>
      {hint ? <button type="button" className="pointer-events-auto min-h-12 max-w-40 touch-manipulation border border-[#C5FA83] bg-[#C5FA83] px-4 py-2 text-sm text-[#14231e]" onClick={() => { pad.interact = true; }}>
        {hint.replace(/^E\s*/, "")}
      </button> : null}
    </div>
  );
}

function PlayOverlay() {
  const overlay = useGame((s) => s.overlay);
  if (overlay === "dialogue") return <DialogueBox />;
  if (overlay === "confirm") return <ConfirmBox />;
  if (overlay === "broker") return <BrokerBox />;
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
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const portrait = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!dialogue) return;
    if (portrait.current) paintAgentPortrait(portrait.current, dialogue.speaker);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealed(dialogue.text.length);
      return;
    }
    setRevealed(0);
    const started = performance.now();
    const timer = window.setInterval(() => {
      const count = Math.floor((performance.now() - started) / 9);
      setRevealed((current) => Math.max(current, count));
      if (count >= dialogue.text.length) window.clearInterval(timer);
    }, 32);
    return () => window.clearInterval(timer);
  }, [dialogue]);
  if (!dialogue) return null;
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 p-4">
      <div className="pixel-panel mx-auto max-w-3xl p-4">
        <div className="flex items-start gap-3">
          <canvas ref={portrait} width={32} height={32} aria-hidden="true" className="game-portrait h-12 w-12 shrink-0 border border-[#386641] sm:h-16 sm:w-16" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs uppercase tracking-[0.16em] text-[#C5FA83]">{dialogue.speaker}</p>
              {busy ? <span role="status" className="text-xs text-[#d5d0c3]">Checking the ledger…</span> :
                revealed < dialogue.text.length ? <button type="button" className="shrink-0 text-xs underline" onClick={() => setRevealed(dialogue.text.length)}>Show text</button> : null}
            </div>
            <p className="relative mt-2 text-sm leading-relaxed">
              <span className="invisible" aria-hidden="true">{dialogue.text}</span>
              <span className="absolute inset-0" aria-hidden="true">{dialogue.text.slice(0, revealed)}</span>
              <span className="sr-only">{dialogue.text}</span>
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {dialogue.choices.map((choice) => (
            <button key={choice.label} type="button" disabled={busy} className="border border-[#C5FA83] px-3 py-2 text-xs disabled:opacity-50" onClick={() => {
              if (useGame.getState().pending) return;
              useGame.setState({ pending: true });
              setBusy(true);
              void runChoice(choice.action, choice.name).finally(() => { useGame.setState({ pending: false }); setBusy(false); });
            }}>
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
    state.setOverlay("studio");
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
    try {
      state.openConfirm(await prepareRefund());
    } catch (error) {
      state.openResult(fail(error));
    }
    return;
  }
  if (action === "broker") {
    state.setOverlay("broker");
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
      if (result.ok) state.toast("Uniswap returned a quote. A completed swap is still required to restore the bank.");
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

function BrokerBox() {
  const [listing, setListing] = useState<Listing | null>(null);
  const [minimum, setMinimum] = useState("");
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    campaignListing().then((result) => {
      if (!active) return;
      setListing(result);
      setMinimum(result.minPrice);
    }).catch((error: Error) => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);
  const canSettle = listing && ["accepted", "funded", "settled"].includes(listing.status);
  return (
    <Sheet title="Broker’s offer board" kicker="The Exchange">
      {loadingNotice(busy)}
      {listing ? <>
        <p className="text-sm">{listing.product} · {listing.remaining} HBAR of term remaining</p>
        <ul className="my-3 space-y-1 text-sm">
          {listing.offers.map((offer) => (
            <li key={offer.id} className="flex justify-between gap-3 border-b border-[#386641] py-2">
              <span>{offer.buyer}{offer.id === listing.acceptedOfferId ? " · Accepted" : ""}</span>
              <span>{offer.price} HBAR</span>
            </li>
          ))}
        </ul>
        {listing.status === "active" ? (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
            event.preventDefault();
            if (useGame.getState().pending) return;
            useGame.setState({ pending: true });
            setBusy(true);
            setMessage("");
            void negotiate(listing, minimum).then((updated) => {
              setListing(updated);
              setMessage(updated.status === "active" ? "No funded buyer met your minimum. Adjust your minimum to run another round." : "");
            }).catch((error: Error) => setMessage(error.message))
              .finally(() => { useGame.setState({ pending: false }); setBusy(false); });
          }}>
            <label className="text-sm">Minimum price (HBAR)
              <input required value={minimum} inputMode="decimal" onChange={(event) => setMinimum(event.target.value)} className="mt-1 block w-40 border border-[#386641] bg-[#07110e] p-2" />
            </label>
            <button disabled={busy} className="border border-[#C5FA83] px-3 py-2 text-sm disabled:opacity-50">Negotiate</button>
          </form>
        ) : null}
        {canSettle ? <button className="bg-[#C5FA83] px-3 py-2 text-sm text-[#14231e]" onClick={() => useGame.getState().openConfirm(prepareSettlement(listing))}>Review settlement</button> : null}
      </> : null}
      {message ? <p role="status" className="mt-3 text-sm text-[#D4A853]">{message}</p> : null}
    </Sheet>
  );
}

function loadingNotice(busy: boolean) {
  return busy ? <p role="status" className="mb-3 text-sm text-[#D4A853]">Checking the ledger…</p> : null;
}

function ConfirmBox() {
  const confirm = useGame((s) => s.confirm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!confirm) return null;
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-[#07110ecc] p-4">
      <div className="pixel-panel max-h-[88dvh] w-full max-w-lg overflow-auto p-5">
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
          <button type="button" className="border border-[#386641] px-3 py-2 text-xs" disabled={busy} onClick={() => useGame.getState().setOverlay(confirm.action === "settle" ? "broker" : "dialogue")}>Back</button>
          <button
            type="button"
            disabled={busy}
            className="bg-[#C5FA83] px-3 py-2 text-xs text-[#14231e] disabled:opacity-50"
            onClick={() => {
              if (useGame.getState().pending) return;
              useGame.setState({ pending: true });
              setBusy(true);
              setError(null);
              void (confirm.action === "refund" ? authorizeRefund(confirm.purchaseId) : settleResale(confirm))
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
                .finally(() => { useGame.setState({ pending: false }); setBusy(false); });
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
          {result.lines.map((line, index) => <p key={index}>{line}</p>)}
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
          <MenuButton onClick={() => { if (window.confirm("Erase this commander and local progress? The demo ledger is shared and will keep its history.")) wipe(); }}>Erase this commander</MenuButton>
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
  const [status, setStatus] = useState("");
  useEffect(() => {
    setStatus("");
    if (tab !== "wallet" && tab !== "history") return;
    let active = true;
    setStatus("Loading the ledger…");
    const request = tab === "wallet" ? loadWallet().then((data) => { if (active) setDash(data); })
      : loadHistory().then((data) => { if (active) setHistory(data); });
    void request.then(() => { if (active) setStatus(""); })
      .catch((error: Error) => { if (active) setStatus(error.message); });
    return () => { active = false; };
  }, [tab]);
  return (
    <Sheet title="Communicator" kicker="Aurelia mesh">
      <div className="flex flex-wrap gap-2">
        {(["messages", "missions", "wallet", "history", "settings"] as const).map((item) => (
          <button key={item} type="button" className={chip(tab === item)} onClick={() => useGame.setState({ phoneTab: item })}>{item}</button>
        ))}
      </div>
      <div className="mt-4 space-y-2 text-sm">
        {status ? <p role="status">{status}</p> : null}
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
      <p className="mb-3 text-sm text-[#d5d0c3]">Walk to a building’s entrance to enter. Sealed districts unlock as you progress.</p>
      <div className="game-map relative mb-4 overflow-hidden border border-[#386641]" style={{ aspectRatio: `${COLS} / ${ROWS}` }}>
        {BUILDINGS.map((building) => (
          <span key={building.id} title={building.name} className="absolute grid place-items-center overflow-hidden border border-[#f7f5e940] text-[8px] font-bold text-[#F7F5E9] sm:text-[10px]"
            style={{ left: `${building.x / COLS * 100}%`, top: `${building.y / ROWS * 100}%`, width: `${building.w / COLS * 100}%`, height: `${building.h / ROWS * 100}%`, background: `#${building.color.toString(16).padStart(6, "0")}75` }}>
            {building.id === "hq" ? "HQ" : building.id.toUpperCase()}
          </span>
        ))}
        {save ? (() => {
          const point = save.place.kind === "city" ? save.place : doorPoint(save.place.id);
          return <span aria-label="Your position" className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#C5FA83] ring-2 ring-[#14231e]" style={{ left: `${point.x / (COLS * TILE) * 100}%`, top: `${point.y / (ROWS * TILE) * 100}%` }} />;
        })() : null}
      </div>
      <ul aria-label="District status" className="divide-y divide-[#386641]">
        {BUILDINGS.map((building) => {
          const sealed = building.need && !save?.missions[building.need];
          return (
            <li key={building.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>{building.name}</span>
              <span className="text-xs text-[#d5d0c3]">{sealed ? "Sealed" : save?.visited.includes(building.id) ? "Visited" : "Unvisited"}</span>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

function EquipBox() {
  const save = useGame((s) => s.save);
  const equipCosmetic = useGame((s) => s.equipCosmetic);
  const patch = useGame((s) => s.patch);
  if (!save) return null;
  const { appearance } = save;
  const room = save.place.kind === "room" ? save.place.id : "";
  const updateLook = (change: Partial<Appearance>) => patch((next) => { Object.assign(next.appearance, change); });
  return (
    <Sheet title={room === "barber" ? "Barbershop" : room === "clothier" ? "Clothier" : "Wardrobe"} kicker="Appearance">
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
      {room !== "barber" ? <div className="mt-4 space-y-3">
        <IndexPicker label="Outfit" value={appearance.outfit} options={OUTFITS} onChange={(outfit) => updateLook({ outfit })} />
        <Swatches label="Top colour" colors={CLOTH_COLORS} value={appearance.topColor} onChange={(topColor) => updateLook({ topColor })} />
        <Swatches label="Bottom colour" colors={CLOTH_COLORS} value={appearance.bottomColor} onChange={(bottomColor) => updateLook({ bottomColor })} />
      </div> : null}
      <p className="mt-4 text-xs uppercase tracking-[0.14em] text-[#C5FA83]">Hair</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {HAIR.map((label, index) => (
          <button key={label} type="button" className={chip(save.appearance.hair === index)} onClick={() => patch((next) => { next.appearance.hair = index; })}>{label}</button>
        ))}
      </div>
      <div className="mt-3">
        <Swatches label="Hair colour" colors={HAIR_COLORS} value={appearance.hairColor} onChange={(hairColor) => updateLook({ hairColor })} />
      </div>
      <div className="mt-3">
        <IndexPicker label="Facial hair" value={appearance.facialHair} options={FACIAL} onChange={(facialHair) => updateLook({ facialHair })} />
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
      <textarea aria-label="Draft prompt" maxLength={2000} value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-3 h-24 w-full border border-[#386641] bg-[#07110e] p-2 text-sm outline-none" />
      <button
        type="button"
        disabled={busy || !prompt.trim()}
        className="mt-3 bg-[#C5FA83] px-3 py-2 text-xs text-[#14231e]"
        onClick={() => {
          setBusy(true);
          void studioStatus(prompt)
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
  const pending = useGame((s) => s.pending);
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-[#07110ecc] p-4">
      <div className="pixel-panel max-h-[86vh] w-full max-w-lg overflow-auto p-5">
        <p className="text-xs uppercase tracking-[0.16em] text-[#C5FA83]">{kicker}</p>
        <h2 className="mt-2 font-serif text-3xl">{title}</h2>
        <div className="mt-4">{children}</div>
        <button type="button" className="mt-5 border border-[#C5FA83] px-3 py-2 text-xs" disabled={pending} onClick={() => useGame.getState().setOverlay(null)}>Close</button>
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
  const settings = useGame((s) => s.settings);
  const setSettings = useGame((s) => s.setSettings);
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

function IndexPicker({ label, value, options, onChange }: { label: string; value: number; options: string[]; onChange: (value: number) => void }) {
  return <Picker label={label} value={value} options={options.map((_, index) => index)} display={options} onChange={onChange} />;
}

function Picker<T extends string | number>({ label, value, options, display, onChange }: { label: string; value: T; options: T[]; display?: string[]; onChange: (value: T) => void }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-[#C5FA83]">{label}</p>
      <div role="group" aria-label={label} className="mt-2 flex flex-wrap gap-2">
        {options.map((option, index) => (
          <button key={option} type="button" aria-pressed={value === option} className={chip(value === option)} onClick={() => onChange(option)}>{display ? display[index] : option}</button>
        ))}
      </div>
    </div>
  );
}

function Swatches({ label, colors, value, onChange }: { label: string; colors: string[]; value: number; onChange: (value: number) => void }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.14em] text-[#C5FA83]">{label}</p>
      <div role="group" aria-label={label} className="mt-2 flex flex-wrap gap-2">
        {colors.map((color, index) => (
          <button key={color} type="button" aria-label={color} aria-pressed={value === index} onClick={() => onChange(index)} className="avatar-swatch h-6 w-6 border" style={{ background: color, outline: value === index ? "2px solid #C5FA83" : "none" }} />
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

