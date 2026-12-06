import Phaser from "phaser";
import { foot } from "@/game/audio";
import { useGame } from "@/game/store";
import { ensureWorldTextures, installHero } from "@/game/sprites";
import { BUILDINGS, CITY_NPCS, COLS, ROWS, TILE, tileAt, type Building } from "@/game/world";
import { consumeInteract, pad } from "./controls";

type At = { x: number; y: number };

export class CityScene extends Phaser.Scene {
  private player?: Phaser.Physics.Arcade.Sprite;
  private keys?: Record<"up" | "down" | "left" | "right" | "shift" | "e", Phaser.Input.Keyboard.Key>;
  private spawn: At | null = null;
  private attract = false;
  private footstep = 0;
  private gloom?: Phaser.GameObjects.Rectangle;
  private buildings: { building: Building; art: Phaser.GameObjects.Graphics }[] = [];
  private revision = "";

  constructor() {
    super("city");
  }

  init(data: { at?: At }) {
    this.spawn = data.at || null;
  }

  create() {
    ensureWorldTextures(this);
    const save = useGame.getState().save;
    this.attract = useGame.getState().phase !== "play" || !save;
    this.paintGround();
    this.paintBuildings();
    this.spawnCitizens();
    if (this.attract) this.scatterProps();
    this.cameras.main.setBounds(0, 0, COLS * TILE, ROWS * TILE);
    this.gloom = this.add.rectangle(240, 135, 480, 270, 0x07110e, 0.28).setScrollFactor(0).setDepth(4000);

    if (this.attract) {
      const ghost = this.add.rectangle(24 * TILE, 17 * TILE, 4, 4, 0x000000, 0);
      this.cameras.main.startFollow(ghost, true, 0.04, 0.04);
      this.tweens.add({
        targets: ghost,
        x: 30 * TILE,
        y: 20 * TILE,
        duration: 9000,
        yoyo: true,
        repeat: -1,
      });
      return;
    }

    const appearance = save!.appearance;
    installHero(this, appearance);
    const at = this.spawn || (save!.place.kind === "city" ? { x: save!.place.x, y: save!.place.y } : { x: 5 * TILE + 8, y: 25 * TILE });
    this.player = this.physics.add.sprite(at.x, at.y, "hero", 0);
    this.player.setCollideWorldBounds(true);
    this.player.setSize(8, 6);
    this.player.setOffset(4, 16);
    this.player.play("idle-down");
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(40, 30);

    const walls = this.physics.add.staticGroup();
    for (const building of BUILDINGS) {
      const rect = this.add.rectangle(
        building.x * TILE + (building.w * TILE) / 2,
        building.y * TILE + (building.h * TILE) / 2,
        building.w * TILE,
        building.h * TILE,
      );
      this.physics.add.existing(rect, true);
      walls.add(rect);
    }
    this.physics.add.collider(this.player, walls);
    this.scatterProps();
    this.blockWater();

    const keyboard = this.input.keyboard!;
    keyboard.addCapture(["W", "A", "S", "D", "UP", "DOWN", "LEFT", "RIGHT", "SPACE", "SHIFT", "E"]);
    const arrows = keyboard.addKeys("UP,DOWN,LEFT,RIGHT") as Record<string, Phaser.Input.Keyboard.Key>;
    this.keys = {
      up: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      shift: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      e: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
    };
    this.arrows = arrows;
    this.syncLook();
  }

  private arrows?: Record<string, Phaser.Input.Keyboard.Key>;

  private paintGround() {
    const rt = this.add.renderTexture(0, 0, COLS * TILE, ROWS * TILE).setOrigin(0, 0).setDepth(0);
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        rt.draw(tileAt(x, y), x * TILE, y * TILE);
      }
    }
  }

  private paintBuildings() {
    this.buildings = BUILDINGS.map((building) => {
      const art = this.add.graphics().setDepth(building.y * TILE + building.h * TILE);
      this.add
        .text((building.x + building.w / 2) * TILE, building.y * TILE - 2, building.name.toUpperCase(), {
          fontFamily: "monospace",
          fontSize: "8px",
          color: "#F7F5E9",
          resolution: 4,
        })
        .setOrigin(0.5, 1)
        .setDepth(building.y * TILE + building.h * TILE + 2);
      return { building, art };
    });
    this.redrawBuildings();
  }

  private redrawBuildings() {
    const save = useGame.getState().save;
    for (const entry of this.buildings) {
      const { building, art } = entry;
      art.clear();
      const state = districtState(building, save?.missions, save?.dawn);
      const color = state === "lit" ? building.color : state === "dim" ? darken(building.color) : 0x1a2420;
      art.fillStyle(color, 1);
      art.fillRect(building.x * TILE, building.y * TILE, building.w * TILE, building.h * TILE);
      art.fillStyle(0x14231e, 1);
      art.fillRect(building.x * TILE, building.y * TILE, building.w * TILE, 5);
      const win = state === "lit" ? 0xc5fa83 : state === "dim" ? 0x6d7a55 : 0x101614;
      for (let col = 1; col < building.w - 1; col += 2) {
        art.fillStyle(win, 1);
        art.fillRect(building.x * TILE + col * TILE + 4, building.y * TILE + 10, 6, 5);
      }
      art.fillStyle(0xf7f5e9, 1);
      art.fillRect(building.door.x * TILE + 4, building.door.y * TILE + 2, 8, 12);
    }
  }

  private scatterProps() {
    for (let i = 0; i < 28; i += 1) {
      const x = 2 + ((i * 7) % (COLS - 4));
      const y = 2 + ((i * 5) % (ROWS - 4));
      if (tileAt(x, y) !== "grass" && tileAt(x, y) !== "dark") continue;
      if (insideBuilding(x, y)) continue;
      const tree = this.add.image(x * TILE + 8, y * TILE + 8, "tree").setOrigin(0.5, 1).setDepth(y * TILE + 16);
      if (this.player) {
        this.physics.add.existing(tree, true);
        this.physics.add.collider(this.player, tree);
      }
    }
    for (let x = 4; x < COLS - 2; x += 6) {
      if (insideBuilding(x, 15)) continue;
      this.add.image(x * TILE, 15 * TILE, "lamp").setOrigin(0.5, 1).setDepth(15 * TILE);
    }
  }

  private spawnCitizens() {
    for (const citizen of CITY_NPCS) {
      const sprite = this.physics.add.sprite(citizen.x * TILE, citizen.y * TILE, "citizen");
      sprite.setTint(citizen.color);
      sprite.setDepth(sprite.y);
      sprite.setVelocity(Phaser.Math.Between(-20, 20), Phaser.Math.Between(-16, 16));
      sprite.setBounce(1, 1);
      sprite.setCollideWorldBounds(false);
      sprite.setData("home", new Phaser.Math.Vector2(citizen.x * TILE, citizen.y * TILE));
      sprite.setData("npc", citizen.id);
    }
  }

  update(_time: number, delta: number) {
    const save = useGame.getState().save;
    const revision = save ? `${save.dawn}:${Object.values(save.missions).join("")}:${save.appearance.hair}:${save.appearance.outfit}:${save.appearance.headwear}:${save.appearance.eyewear}:${save.appearance.topColor}` : "";
    if (revision !== this.revision) {
      this.revision = revision;
      this.redrawBuildings();
      if (this.gloom) this.gloom.setAlpha(save?.dawn ? 0.05 : 0.28);
      if (this.player && save) {
        installHero(this, save.appearance);
        this.player.setTexture("hero", 0);
      }
    }

    const kids = this.children.list.filter((child) => child.getData && child.getData("home")) as Phaser.Physics.Arcade.Sprite[];
    for (const citizen of kids) {
      const home = citizen.getData("home") as Phaser.Math.Vector2;
      if (Phaser.Math.Distance.Between(citizen.x, citizen.y, home.x, home.y) > 42) {
        citizen.setVelocity(home.x - citizen.x, home.y - citizen.y);
        const scale = 18 / Math.hypot(citizen.body?.velocity.x || 1, citizen.body?.velocity.y || 1);
        citizen.setVelocity((home.x - citizen.x) * 0.4, (home.y - citizen.y) * 0.4);
        void scale;
      }
      citizen.setDepth(citizen.y);
    }

    if (!this.player || !this.keys || this.attract) return;
    this.freePlayer();
    const locked = useGame.getState().phase !== "play" || useGame.getState().overlay !== null;
    if (locked) {
      this.player.setVelocity(0, 0);
      const facing = useGame.getState().save?.facing || "down";
      this.player.play(`idle-${facing}`, true);
      useGame.getState().setHint("");
      return;
    }

    const up = this.keys.up.isDown || this.arrows?.UP.isDown;
    const down = this.keys.down.isDown || this.arrows?.DOWN.isDown;
    const left = this.keys.left.isDown || this.arrows?.LEFT.isDown;
    const right = this.keys.right.isDown || this.arrows?.RIGHT.isDown;
    let vx = (right ? 1 : 0) - (left ? 1 : 0) + pad.x;
    let vy = (down ? 1 : 0) - (up ? 1 : 0) + pad.y;
    const mag = Math.hypot(vx, vy) || 1;
    vx /= mag;
    vy /= mag;
    if (Math.abs(pad.x) < 0.15 && Math.abs(pad.y) < 0.15 && !left && !right && !up && !down) {
      vx = 0;
      vy = 0;
    }
    const run = this.keys.shift.isDown || pad.run;
    const speed = run && (vx || vy) ? 108 : 64;
    this.player.setVelocity(vx * speed, vy * speed);
    this.player.setDepth(this.player.y);

    let facing = useGame.getState().save?.facing || "down";
    if (Math.abs(vx) > Math.abs(vy) && vx !== 0) facing = vx > 0 ? "right" : "left";
    else if (vy !== 0) facing = vy > 0 ? "down" : "up";
    this.player.play(vx || vy ? `walk-${facing}` : `idle-${facing}`, true);
    if ((vx || vy) && this.time.now - this.footstep > (run ? 180 : 280)) {
      this.footstep = this.time.now;
      foot();
    }

    const hit = nearest(this.player.x, this.player.y);
    useGame.getState().setHint(hit ? `E  ${hit.label}` : "");
    const pressed = Phaser.Input.Keyboard.JustDown(this.keys.e) || consumeInteract();
    if (pressed && hit) this.use(hit);

    if (this.time.now % 800 < delta) {
      useGame.getState().movePlace({ kind: "city", x: this.player.x, y: this.player.y });
      useGame.getState().patch((next) => {
        next.facing = facing;
      });
    }
  }

  private freePlayer() {
    if (!this.player) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const x = body.center.x;
    const y = body.center.y;
    for (const building of BUILDINGS) {
      const left = building.x * TILE;
      const top = building.y * TILE;
      const right = left + building.w * TILE;
      const bottom = top + building.h * TILE;
      if (x > left + 1 && x < right - 1 && y > top + 1 && y < bottom - 1) {
        this.player.setPosition(building.door.x * TILE + 8, building.door.y * TILE + 8);
        this.player.setVelocity(0, 0);
      }
    }
  }

  private use(hit: { kind: "door" | "npc"; id: string; label: string }) {
    if (hit.kind === "npc") {
      useGame.getState().openDialogue(citizenLine(useGame.getState().save?.appearance.name || "Commander"));
      return;
    }
    const building = BUILDINGS.find((item) => item.id === hit.id);
    if (!building) return;
    const missions = useGame.getState().save?.missions;
    if (building.need && !missions?.[building.need]) {
      const reason =
        building.need === "guardian"
          ? "The Exchange stays shut until the Vault recovers a payment."
          : building.need === "broker"
            ? "Agent Headquarters is dark until the Exchange moves a pass."
            : "The Monolith does not open until Scout restores the names.";
      useGame.getState().toast(reason);
      return;
    }
    useGame.getState().visit(building.id, building.name);
    useGame.getState().movePlace({ kind: "room", id: building.id });
    this.scene.start("room", { room: building.id });
  }

  private blockWater() {
    if (!this.player) return;
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (tileAt(x, y) !== "water") continue;
        const rect = this.add.rectangle(x * TILE + 8, y * TILE + 8, TILE, TILE);
        this.physics.add.existing(rect, true);
        this.physics.add.collider(this.player, rect);
      }
    }
  }

  private syncLook() {
    const save = useGame.getState().save;
    if (this.gloom) this.gloom.setAlpha(save?.dawn ? 0.05 : 0.28);
  }
}

function insideBuilding(x: number, y: number) {
  return BUILDINGS.some((building) => x >= building.x && x < building.x + building.w && y >= building.y && y < building.y + building.h);
}

function darken(color: number) {
  const r = Math.floor(((color >> 16) & 255) * 0.45);
  const g = Math.floor(((color >> 8) & 255) * 0.45);
  const b = Math.floor((color & 255) * 0.45);
  return (r << 16) + (g << 8) + b;
}

function districtState(building: Building, missions: { guardian: boolean; broker: boolean; ens: boolean; swap: boolean; monolith: boolean } | undefined, dawn?: boolean) {
  if (dawn) return "lit";
  if (!missions) return "dim";
  if (building.id === "vault") return missions.guardian ? "lit" : "dim";
  if (building.id === "exchange") return missions.broker ? "lit" : missions.guardian ? "dim" : "dark";
  if (building.id === "hq") return missions.ens ? "lit" : missions.broker ? "dim" : "dark";
  if (building.id === "swap") return missions.swap ? "lit" : "dim";
  if (building.id === "monolith") return "dark";
  if (building.id === "studio") return missions.broker ? "lit" : "dim";
  return "lit";
}

function nearest(x: number, y: number): { kind: "door" | "npc"; id: string; label: string } | null {
  let best: { kind: "door" | "npc"; id: string; label: string; d: number } | null = null;
  for (const building of BUILDINGS) {
    const dx = building.door.x * TILE + 8 - x;
    const dy = building.door.y * TILE + 12 - y;
    const d = Math.hypot(dx, dy);
    if (d < 22 && (!best || d < best.d)) best = { kind: "door", id: building.id, label: building.name, d };
  }
  return best ? { kind: best.kind, id: best.id, label: best.label } : null;
}

function citizenLine(name: string) {
  return {
    speaker: "Citizen",
    text: `Keep walking, ${name}. The lights come back one contract at a time.`,
    choices: [{ label: "I will.", action: "close" }],
  };
}
