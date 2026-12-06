import * as Phaser from "phaser";
import { foot } from "@/game/audio";
import { scriptFor } from "@/game/dialogue";
import { useGame } from "@/game/store";
import { ensureWorldTextures, installHero } from "@/game/sprites";
import { ROOMS, doorPoint } from "@/game/world";
import { consumeInteract, movement } from "./controls";

import type { Appearance, Facing } from "@/game/types";
import { drawFixture, drawRoom } from "./art";

const COLS = 16;
const ROWS = 12;
const TILE = 16;

export class RoomScene extends Phaser.Scene {
  private roomId = "apartment";
  private player?: Phaser.Physics.Arcade.Sprite;
  private footstep = 0;
  private checkpoint = 0;
  private look?: Appearance;
  private facing: Facing = "up";
  private spawn?: { x?: number; y?: number };
  private spots: { x: number; y: number; label: string; kind: string }[] = [];

  constructor() {
    super("room");
  }

  init(data: { room?: string; at?: { x?: number; y?: number } }) {
    this.roomId = data.room && ROOMS[data.room] ? data.room : "apartment";
    this.spawn = data.at;
    this.checkpoint = 0;
  }

  create() {
    ensureWorldTextures(this);
    const save = useGame.getState().save;
    const room = ROOMS[this.roomId] || ROOMS.apartment;
    if (save) installHero(this, save.appearance);
    this.look = save?.appearance;
    this.facing = this.spawn ? (save?.facing || "up") : "up";

    drawRoom(this.add.graphics().setDepth(0), this.roomId, room.color);

    this.spots = [
      { x: 8 * TILE + 8, y: 4 * TILE, label: room.npcName, kind: "talk" },
      { x: 8 * TILE + 8, y: 10 * TILE + 8, label: "EXIT", kind: "exit" },
      ...room.props.map((prop) => ({ x: prop.x * TILE, y: prop.y * TILE, label: prop.label, kind: prop.kind })),
    ];

    const npc = this.add.sprite(8 * TILE + 8, 4 * TILE, "robot").setDepth(4 * TILE);
    npc.setTint(room.color);
    this.add.text(8 * TILE + 8, 3 * TILE, room.npcName, { fontFamily: "monospace", fontSize: "8px", color: "#F7F5E9", resolution: 4 }).setOrigin(0.5, 1).setDepth(4000);

    for (const prop of room.props) {
      drawFixture(this.add.graphics().setDepth(prop.y * TILE), prop, prop.x * TILE, prop.y * TILE, room.color);
      this.add
        .text(prop.x * TILE, prop.y * TILE - 10, prop.label, { fontFamily: "monospace", fontSize: "8px", color: "#C5FA83", resolution: 4 })
        .setOrigin(0.5, 1)
        .setDepth(4000);
    }
    this.add.text(8 * TILE + 8, 11 * TILE, "EXIT", { fontFamily: "monospace", fontSize: "8px", color: "#F7F5E9", resolution: 4 }).setOrigin(0.5).setDepth(20);

    const walls = this.physics.add.staticGroup();
    const addWall = (x: number, y: number, w: number, h: number) => {
      const rect = this.add.rectangle(x, y, w, h, 0x14231e, 0);
      this.physics.add.existing(rect, true);
      walls.add(rect);
    };
    addWall((COLS * TILE) / 2, 6, COLS * TILE, 12);
    addWall((COLS * TILE) / 2, ROWS * TILE - 6, COLS * TILE, 12);
    addWall(6, (ROWS * TILE) / 2, 12, ROWS * TILE);
    addWall(COLS * TILE - 6, (ROWS * TILE) / 2, 12, ROWS * TILE);

    for (const spot of this.spots) {
      if (spot.kind !== "exit") addWall(spot.x, spot.y - 1, 14, 5);
    }
    this.player = this.physics.add.sprite(this.spawn?.x ?? 136, this.spawn?.y ?? 128, "hero", 0);
    this.player.setCollideWorldBounds(true);
    this.player.setSize(8, 6);
    this.player.setOffset(4, 16);
    this.player.play(`idle-${this.facing}`);
    this.physics.add.collider(this.player, walls);
    this.cameras.main.setBackgroundColor("#14231e");
    const { width, height } = this.scale.gameSize;
    this.cameras.main.setZoom(Math.min((width - 10) / 256, (height - 10) / 192));
    this.cameras.main.centerOn(128, 96);
    this.physics.world.setBounds(TILE, TILE * 2, (COLS - 2) * TILE, (ROWS - 3) * TILE);

    this.add.text(128, 37, room.title.toUpperCase(), { fontFamily: "monospace", fontSize: "7px", color: "#C5FA83", resolution: 3 }).setOrigin(0.5).setDepth(10);
  }

  update(time: number) {
    const state = useGame.getState();
    const player = this.player;
    if (!player || !state.save) return;
    if (state.save.appearance !== this.look) {
      player.anims.stop();
      installHero(this, state.save.appearance);
      player.setTexture("hero", 0);
      this.look = state.save.appearance;
    }
    if (state.phase !== "play" || state.overlay) {
      player.setVelocity(0, 0);
      this.savePosition();
      return;
    }
    const step = movement(this.facing);
    this.facing = step.facing;
    const moving = Boolean(step.x || step.y);
    const speed = step.run ? 100 : 62;
    player.setVelocity(step.x * speed, step.y * speed).setDepth(player.y);
    player.play(`${moving ? "walk" : "idle"}-${this.facing}`, true);
    player.anims.timeScale = step.run ? 1.65 : 1;
    if (moving && time - this.footstep > (step.run ? 175 : 260)) {
      this.footstep = time;
      foot();
    }
    if (time >= this.checkpoint) {
      this.checkpoint = time + 450;
      this.savePosition();
    }

    let nearestSpot: (typeof this.spots)[number] | null = null;
    let best = 26;
    for (const spot of this.spots) {
      const distance = Phaser.Math.Distance.Between(player.x, player.y, spot.x, spot.y);
      if (distance < best) {
        best = distance;
        nearestSpot = spot;
      }
    }
    useGame.getState().setHint(nearestSpot ? `E  ${nearestSpot.label}` : "");
    if (!consumeInteract() || !nearestSpot) return;
    this.savePosition();
    if (nearestSpot.kind === "exit") {
      const at = doorPoint(this.roomId);
      state.patch((next) => {
        next.place = { kind: "city", x: at.x, y: at.y };
        if (this.roomId === "apartment" && !next.missions.guardian) next.objective = "Find Guardian at the Vault, north of the plaza.";
      });
      this.scene.start("city", { at });
      return;
    }
    const save = useGame.getState().save;
    if (!save) return;
    if (nearestSpot.kind === "talk") {
      const room = ROOMS[this.roomId];
      useGame.getState().openDialogue(scriptFor(room.npc, save.appearance.name, save));
      return;
    }
    if (nearestSpot.kind === "equip") useGame.getState().setOverlay("equip");
    else if (nearestSpot.kind === "phone") useGame.getState().setOverlay("phone");
    else if (nearestSpot.kind === "history") useGame.getState().setPhoneTab("history");
    else if (nearestSpot.kind === "studio") useGame.getState().setOverlay("studio");
    else if (nearestSpot.kind === "broker") useGame.getState().setOverlay("broker");
  }
  private savePosition() {
    const player = this.player;
    const state = useGame.getState();
    const place = state.save?.place;
    if (!player || place?.kind !== "room" || place.id !== this.roomId ||
        (place.x === player.x && place.y === player.y && state.save?.facing === this.facing)) return;
    state.patch((next) => {
      next.place = { kind: "room", id: this.roomId, x: player.x, y: player.y };
      next.facing = this.facing;
    });
  }
}
