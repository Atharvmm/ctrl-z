import Phaser from "phaser";
import { foot } from "@/game/audio";
import { scriptFor } from "@/game/dialogue";
import { useGame } from "@/game/store";
import { ensureWorldTextures, installHero } from "@/game/sprites";
import { ROOMS, doorPoint } from "@/game/world";
import { consumeInteract, pad } from "./controls";

const COLS = 16;
const ROWS = 12;
const TILE = 16;

export class RoomScene extends Phaser.Scene {
  private roomId = "apartment";
  private player?: Phaser.Physics.Arcade.Sprite;
  private keys?: Record<"up" | "down" | "left" | "right" | "shift" | "e", Phaser.Input.Keyboard.Key>;
  private arrows?: Record<string, Phaser.Input.Keyboard.Key>;
  private footstep = 0;
  private revision = "";
  private spots: { x: number; y: number; label: string; kind: string }[] = [];

  constructor() {
    super("room");
  }

  init(data: { room?: string }) {
    this.roomId = data.room || "apartment";
  }

  create() {
    ensureWorldTextures(this);
    const save = useGame.getState().save;
    const room = ROOMS[this.roomId] || ROOMS.apartment;
    if (save) installHero(this, save.appearance);

    const floor = this.add.graphics().setDepth(0);
    floor.fillStyle(0x24342c, 1);
    floor.fillRect(0, 0, COLS * TILE, ROWS * TILE);
    floor.fillStyle(room.color, 0.35);
    floor.fillRect(TILE, TILE, (COLS - 2) * TILE, (ROWS - 2) * TILE);
    floor.fillStyle(0x14231e, 1);
    floor.fillRect(2 * TILE, 2 * TILE, 4 * TILE, 2 * TILE);

    this.spots = [
      { x: 8 * TILE + 8, y: 4 * TILE, label: room.npcName, kind: "talk" },
      { x: 8 * TILE + 8, y: 10 * TILE + 8, label: "EXIT", kind: "exit" },
      ...room.props.map((prop) => ({ x: prop.x * TILE, y: prop.y * TILE, label: prop.label, kind: prop.kind })),
    ];

    const npc = this.add.sprite(8 * TILE + 8, 4 * TILE, "robot").setDepth(4 * TILE);
    npc.setTint(room.color);
    this.add.text(8 * TILE + 8, 3 * TILE, room.npcName, { fontFamily: "monospace", fontSize: "8px", color: "#F7F5E9", resolution: 4 }).setOrigin(0.5, 1).setDepth(4000);

    for (const prop of room.props) {
      this.add.rectangle(prop.x * TILE, prop.y * TILE, 12, 12, 0xf7f5e9, 0.85).setDepth(prop.y * TILE);
      this.add
        .text(prop.x * TILE, prop.y * TILE - 10, prop.label, { fontFamily: "monospace", fontSize: "8px", color: "#C5FA83", resolution: 4 })
        .setOrigin(0.5, 1)
        .setDepth(4000);
    }
    this.add.text(8 * TILE, 11 * TILE, "EXIT", { fontFamily: "monospace", fontSize: "8px", color: "#F7F5E9", resolution: 4 }).setOrigin(0.5).setDepth(20);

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

    this.player = this.physics.add.sprite(8 * TILE + 8, 8 * TILE, "hero", 0);
    this.player.setCollideWorldBounds(true);
    this.player.setSize(8, 6);
    this.player.setOffset(4, 16);
    this.player.play("idle-up");
    this.physics.add.collider(this.player, walls);
    this.cameras.main.setBackgroundColor("#14231e");
    this.cameras.main.setZoom(1.55);
    this.cameras.main.setBounds(0, 0, COLS * TILE, ROWS * TILE);
    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    this.physics.world.setBounds(TILE, TILE, (COLS - 2) * TILE, (ROWS - 2) * TILE);
    this.player.setCollideWorldBounds(true);

    const keyboard = this.input.keyboard!;
    keyboard.addCapture(["W", "A", "S", "D", "UP", "DOWN", "LEFT", "RIGHT", "SHIFT", "E"]);
    this.arrows = keyboard.addKeys("UP,DOWN,LEFT,RIGHT") as Record<string, Phaser.Input.Keyboard.Key>;
    this.keys = {
      up: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      shift: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      e: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
    };
    this.add.text(8, 6, room.title, { fontFamily: "monospace", fontSize: "8px", color: "#C5FA83", resolution: 4 }).setScrollFactor(0).setDepth(10);
  }

  update() {
    const look = useGame.getState().save;
    const revision = look
      ? `${look.appearance.outfit}${look.appearance.hair}${look.appearance.headwear}${look.appearance.eyewear}${look.appearance.topColor}${look.appearance.hairColor}${look.appearance.skin}${look.appearance.accessory}`
      : "";
    if (this.player && look && revision !== this.revision) {
      this.revision = revision;
      installHero(this, look.appearance);
      this.player.setTexture("hero", 0);
    }
    if (!this.player || !this.keys) return;
    const locked = useGame.getState().phase !== "play" || useGame.getState().overlay !== null;
    if (locked) {
      this.player.setVelocity(0, 0);
      return;
    }
    const up = this.keys.up.isDown || this.arrows?.UP.isDown;
    const down = this.keys.down.isDown || this.arrows?.DOWN.isDown;
    const left = this.keys.left.isDown || this.arrows?.LEFT.isDown;
    const right = this.keys.right.isDown || this.arrows?.RIGHT.isDown;
    let vx = (right ? 1 : 0) - (left ? 1 : 0) + pad.x;
    let vy = (down ? 1 : 0) - (up ? 1 : 0) + pad.y;
    const mag = Math.hypot(vx, vy) || 1;
    if (Math.abs(pad.x) < 0.2 && Math.abs(pad.y) < 0.2 && !left && !right && !up && !down) {
      vx = 0;
      vy = 0;
    } else {
      vx /= mag;
      vy /= mag;
    }
    const speed = this.keys.shift.isDown || pad.run ? 100 : 62;
    this.player.setVelocity(vx * speed, vy * speed);
    this.player.setDepth(this.player.y);
    let facing: "up" | "down" | "left" | "right" = "down";
    if (Math.abs(vx) > Math.abs(vy) && vx) facing = vx > 0 ? "right" : "left";
    else if (vy) facing = vy > 0 ? "down" : "up";
    else facing = useGame.getState().save?.facing || "down";
    this.player.play(vx || vy ? `walk-${facing}` : `idle-${facing}`, true);
    if ((vx || vy) && this.time.now - this.footstep > 260) {
      this.footstep = this.time.now;
      foot();
    }

    let nearestSpot: (typeof this.spots)[number] | null = null;
    let best = 26;
    for (const spot of this.spots) {
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, spot.x, spot.y);
      if (distance < best) {
        best = distance;
        nearestSpot = spot;
      }
    }
    useGame.getState().setHint(nearestSpot ? `E  ${nearestSpot.label}` : "");
    const pressed = Phaser.Input.Keyboard.JustDown(this.keys.e) || consumeInteract();
    if (!pressed || !nearestSpot) return;
    if (nearestSpot.kind === "exit") {
      const at = doorPoint(this.roomId);
      useGame.getState().movePlace({ kind: "city", x: at.x, y: at.y });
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
    else if (nearestSpot.kind === "history") useGame.getState().setOverlay("phone");
    else if (nearestSpot.kind === "studio") useGame.getState().setOverlay("studio");
  }
}
