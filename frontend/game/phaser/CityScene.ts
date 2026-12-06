import * as Phaser from "phaser";
import { foot } from "@/game/audio";
import { useGame } from "@/game/store";
import { ensureWorldTextures, installHero } from "@/game/sprites";
import { BUILDINGS, CITY_NPCS, COLS, ROWS, TILE, tileAt, type Building } from "@/game/world";
import { consumeInteract, movement } from "./controls";

import type { Appearance, Facing } from "@/game/types";
import { drawBuilding, drawPlaza, PLAZA_BENCHES } from "./art";

type At = { x: number; y: number };

export class CityScene extends Phaser.Scene {
  private player?: Phaser.Physics.Arcade.Sprite;
  private spawn: At | null = null;
  private attract = false;
  private footstep = 0;
  private gloom?: Phaser.GameObjects.Rectangle;
  private buildings: { building: Building; art: Phaser.GameObjects.Graphics }[] = [];
  private revision = "";
  private look?: Appearance;
  private facing: Facing = "down";
  private checkpoint = 0;
  private citizens: Phaser.Physics.Arcade.Sprite[] = [];

  constructor() {
    super("city");
  }

  init(data: { at?: At }) {
    this.spawn = data.at || null;
    this.player = undefined;
    this.revision = "";
    this.checkpoint = 0;
    this.citizens = [];
  }

  create() {
    ensureWorldTextures(this);
    const save = useGame.getState().save;
    this.attract = useGame.getState().phase !== "play" || !save;
    this.paintGround();
    drawPlaza(this);
    this.paintBuildings();
    this.spawnCitizens();
    if (this.attract) this.scatterProps();
    this.cameras.main.setBounds(0, 0, COLS * TILE, ROWS * TILE);
    const { width, height } = this.scale.gameSize;
    this.gloom = this.add.rectangle(width / 2, height / 2, width, height, 0x07110e, 0.18).setScrollFactor(0).setDepth(4000);

    if (this.attract) {
      const ghost = this.add.rectangle(24 * TILE, 17 * TILE, 4, 4, 0x000000, 0);
      this.cameras.main.centerOn(ghost.x, ghost.y);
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
    this.look = appearance;
    this.facing = save!.facing;
    const at = this.spawn || (save!.place.kind === "city" ? { x: save!.place.x, y: save!.place.y } : { x: 5 * TILE + 8, y: 25 * TILE });
    this.player = this.physics.add.sprite(at.x, at.y, "hero", 0);
    this.physics.world.setBounds(0, 0, COLS * TILE, ROWS * TILE);
    this.player.setCollideWorldBounds(true);
    this.player.setSize(8, 6);
    this.player.setOffset(4, 16);
    this.player.play(`idle-${this.facing}`);
    this.cameras.main.centerOn(at.x, at.y);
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
    for (const [x, y] of PLAZA_BENCHES) {
      const bench = this.add.zone(x * TILE + 9, y * TILE + 4, 18, 6);
      this.physics.add.existing(bench, true);
      walls.add(bench);
    }
    this.physics.add.collider(this.player, walls);
    this.scatterProps();
    this.blockWater();

    this.freePlayer();
  }

  private paintGround() {
    const rt = this.add.renderTexture(0, 0, COLS * TILE, ROWS * TILE).setOrigin(0, 0).setDepth(0);
    rt.beginDraw();
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        rt.batchDraw(tileAt(x, y), x * TILE, y * TILE);
      }
    }
    rt.endDraw();
  }

  private paintBuildings() {
    this.buildings = BUILDINGS.map((building) => {
      const art = this.add.graphics().setDepth(building.y * TILE + building.h * TILE);
      this.add
        .text((building.x + building.w / 2) * TILE, building.y * TILE + 14, building.name.toUpperCase(), {
          fontFamily: "monospace",
          fontSize: "8px",
          color: "#F7F5E9",
          resolution: 4,
        })
        .setOrigin(0.5, 1)
        .setShadow(1, 1, "#07110e", 0, true, true)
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
      drawBuilding(art, building, state);

    }
  }

  private scatterProps() {
    const planted = new Set<string>();
    for (let i = 0; i < 140; i += 1) {
      const x = 2 + ((i * 7 + Math.floor(i / 13) * 3) % (COLS - 4));
      const y = 2 + ((i * 11) % (ROWS - 4));
      if (planted.has(`${x},${y}`)) continue;
      planted.add(`${x},${y}`);
      if (tileAt(x, y) !== "grass" && tileAt(x, y) !== "dark") continue;
      if (insideBuilding(x, y) || BUILDINGS.some(({ door }) => Math.abs(door.x - x) <= 1 && Math.abs(door.y - y) <= 2)) continue;
      const tree = this.add.image(x * TILE + 8, y * TILE + 8, "tree").setOrigin(0.5, 1).setDepth(y * TILE + 16);
      if (this.player) {
        const trunk = this.add.zone(tree.x, tree.y - 2, 6, 5);
        this.physics.add.existing(trunk, true);
        this.physics.add.collider(this.player, trunk);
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
      this.citizens.push(sprite);
    }
  }

  update(time: number) {
    const state = useGame.getState();
    const save = state.save;
    const revision = save ? `${save.dawn}:${Object.values(save.missions).join("")}` : "";
    if (revision !== this.revision) {
      this.revision = revision;
      this.redrawBuildings();
      if (this.gloom) this.tweens.add({ targets: this.gloom, alpha: save?.dawn ? 0.025 : 0.18, duration: 650 });
    }
    for (const citizen of this.citizens) {
      const home = citizen.getData("home") as Phaser.Math.Vector2;
      if (Phaser.Math.Distance.Between(citizen.x, citizen.y, home.x, home.y) > 22) {
        citizen.setVelocity((home.x - citizen.x) * 0.55, (home.y - citizen.y) * 0.55);
      }
      citizen.setDepth(citizen.y);
    }
    const player = this.player;
    if (!player || !save || this.attract) return;
    if (save.appearance !== this.look) {
      player.anims.stop();
      installHero(this, save.appearance);
      player.setTexture("hero", 0);
      this.look = save.appearance;
    }
    if (state.phase !== "play" || state.overlay) {
      player.setVelocity(0, 0);
      player.play(`idle-${this.facing}`, true);
      this.savePosition();
      return;
    }
    const step = movement(this.facing);
    this.facing = step.facing;
    const moving = Boolean(step.x || step.y);
    const speed = step.run ? 108 : 64;
    player.setVelocity(step.x * speed, step.y * speed).setDepth(player.y);
    player.play(`${moving ? "walk" : "idle"}-${this.facing}`, true);
    player.anims.timeScale = step.run ? 1.65 : 1;
    if (moving && time - this.footstep > (step.run ? 180 : 280)) {
      this.footstep = time;
      foot();
    }
    const hit = nearest(player.x, player.y, this.citizens);
    state.setHint(hit ? `E  ${hit.label}` : "");
    if (consumeInteract() && hit) {
      this.savePosition();
      this.use(hit);
      return;
    }
    if (time >= this.checkpoint) {
      this.checkpoint = time + 450;
      this.savePosition();
    }
  }

  private savePosition() {
    const player = this.player;
    const state = useGame.getState();
    const place = state.save?.place;
    if (!player || place?.kind !== "city" ||
        (place.x === player.x && place.y === player.y && state.save?.facing === this.facing)) return;
    state.patch((next) => {
      next.place = { kind: "city", x: player.x, y: player.y };
      next.facing = this.facing;
    });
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

}

function insideBuilding(x: number, y: number) {
  return BUILDINGS.some((building) => x >= building.x && x < building.x + building.w && y >= building.y && y < building.y + building.h);
}

function districtState(building: Building, missions: { guardian: boolean; broker: boolean; ens: boolean; swap: boolean; monolith: boolean } | undefined, dawn?: boolean) {
  if (building.id === "swap") return missions?.swap ? "lit" : "dim";
  if (dawn) return "lit";
  if (!missions) return "dim";
  if (building.id === "vault") return missions.guardian ? "lit" : "dim";
  if (building.id === "exchange") return missions.broker ? "lit" : missions.guardian ? "dim" : "dark";
  if (building.id === "hq") return missions.ens ? "lit" : missions.broker ? "dim" : "dark";
  if (building.id === "monolith") return "dark";
  if (building.id === "studio") return missions.broker ? "lit" : "dim";
  return "lit";
}

function nearest(x: number, y: number, citizens: Phaser.Physics.Arcade.Sprite[]): { kind: "door" | "npc"; id: string; label: string } | null {
  let best: { kind: "door" | "npc"; id: string; label: string; d: number } | null = null;
  for (const building of BUILDINGS) {
    const dx = building.door.x * TILE + 8 - x;
    const dy = building.door.y * TILE + 12 - y;
    const d = Math.hypot(dx, dy);
    if (d < 22 && (!best || d < best.d)) best = { kind: "door", id: building.id, label: building.name, d };
  }
  for (const citizen of citizens) {
    const d = Math.hypot(citizen.x - x, citizen.y - y);
    if (d < 15 && (!best || d < best.d)) best = { kind: "npc", label: "Citizen", id: citizen.getData("npc"), d };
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
