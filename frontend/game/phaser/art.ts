import type Phaser from "phaser";
import { TILE, type Building, type RoomProp } from "../world";

type Graphics = Phaser.GameObjects.Graphics;

function tint(color: number, amount: number) {
  const channel = (shift: number) => Math.min(255, Math.round(((color >> shift) & 255) * amount));
  return channel(16) * 65536 + channel(8) * 256 + channel(0);
}

function fill(g: Graphics, color: number, x: number, y: number, w: number, h: number, alpha = 1) {
  g.fillStyle(color, alpha).fillRect(x, y, w, h);
}

export function drawBuilding(g: Graphics, building: Building, state: "dark" | "dim" | "lit") {
  const { id } = building;
  const x = building.x * TILE;
  const y = building.y * TILE;
  const w = building.w * TILE;
  const h = building.h * TILE;
  const base = state === "lit" ? building.color : tint(building.color, state === "dim" ? .67 : .4);
  const accent = state === "lit" ? 0xdaf9a5 : state === "dim" ? 0xa99d75 : 0x464f53;
  const curve = id === "vault" || id === "hq" || id === "monolith" ? 9 : 3;
  const front = h - 30;
  fill(g, 0x09110f, x + 5, y + h - 5, w + 6, 12, .55);
  g.fillStyle(0x151d25).fillRoundedRect(x + 1, y, w - 2, h, curve);
  g.fillStyle(tint(base, .69)).fillRoundedRect(x + 3, y + 2, w - 6, h - 4, curve);
  fill(g, tint(base, .85), x + 5, y + front, w - 10, 26);
  fill(g, tint(base, .46), x + 5, y + front, w - 10, 3);
  fill(g, tint(base, .47), x + 5, y + h - 4, w - 10, 3);
  const roof = y + 7;
  const roofHeight = Math.max(5, front - 14);
  if (id === "vault" || id === "hq" || id === "monolith") {
    const deck = id === "monolith" ? 0x25283d : 0x263b3b;
    fill(g, deck, x + 15, roof, w - 30, roofHeight);
    fill(g, tint(base, 1.4), x + 15, roof, w - 30, 2);
    for (let i = 19; i < w - 20; i += 9) {
      fill(g, tint(base, .85), x + i, roof + 4, 1, Math.max(1, roofHeight - 7));
    }
    fill(g, accent, x + w / 2 - 13, roof + 4, 26, 2, .8);
    fill(g, accent, x + w / 2 - 2, roof + 6, 4, Math.max(1, roofHeight - 7), .62);
  } else if (id === "exchange" || id === "studio" || id === "swap") {
    for (let i = 9; i < w - 15; i += 15) {
      fill(g, 0x304555, x + i, roof + 1, 10, roofHeight);
      fill(g, tint(base, 1.35), x + i, roof + 1, 9, 2);
      for (let j = 8; j < roofHeight; j += 8) fill(g, 0x142322, x + i, roof + j, 10, 1);
    }
  } else {
    for (let row = 3; row < roofHeight; row += 6) {
      fill(g, tint(base, 1.23), x + 6, roof + row, w - 12, 1);
      for (let i = 8 + (row % 4); i < w - 10; i += 12) {
        fill(g, tint(base, .48), x + i, roof + row, 1, 4);
      }
    }
  }
  const doorX = building.door.x * TILE + 8;
  for (let i = 13; i < w - 16; i += 17) {
    if (Math.abs(x + i + 4 - doorX) < 14) continue;
    fill(g, 0x121c25, x + i, y + front + 6, 11, 12);
    fill(g, accent, x + i + 1, y + front + 7, 9, 8, state === "lit" ? .91 : .65);
    fill(g, 0x435552, x + i + 5, y + front + 7, 1, 8);
    fill(g, tint(base, 1.25), x + i - 1, y + front + 17, 13, 2);
    if (state === "lit") fill(g, accent, x + i - 2, y + front + 19, 15, 5, .16);
  }
  fill(g, 0x152124, doorX - 8, y + h - 19, 16, 19);
  fill(g, accent, doorX - 7, y + h - 18, 14, 2);
  fill(g, 0x546763, doorX - 5, y + h - 15, 10, 14);
  fill(g, tint(base, 1.15), doorX - 4, y + h - 14, 8, 6);
  fill(g, 0xe6dba8, doorX + 3, y + h - 6, 1, 2);
  fill(g, 0x778778, doorX - 10, y + h, 20, 4);
  fill(g, accent, doorX - 6, y + h + 4, 12, 3, .7);
}

export const PLAZA_BENCHES = [[17, 19], [28, 12], [28, 21], [17, 12]];

export function drawPlaza(scene: Phaser.Scene) {
  const g = scene.add.graphics().setDepth(1);
  for (let x = 1; x < 47; x += 2) {
    fill(g, 0xc8b898, x * TILE, 16 * TILE - 1, 8, 2, .62);
  }
  const cx = 19.5 * TILE;
  const cy = 14.3 * TILE;
  g.lineStyle(2, 0x9baba0).strokeRect(18 * TILE - 2, 13 * TILE - 2, 4 * TILE + 4, 2 * TILE + 4);
  g.fillStyle(0xc8e0d0).fillCircle(cx, cy, 7);
  g.fillStyle(0x5e8f98).fillCircle(cx, cy, 4);
  const water = scene.add.rectangle(cx, cy, 3, 3, 0xd3f2f6).setDepth(2);
  scene.tweens.add({ targets: water, scale: 3, alpha: .14, duration: 950, repeat: -1, yoyo: true });
  for (const [x, y] of PLAZA_BENCHES) {
    fill(g, 0x303d32, x * TILE, y * TILE, 18, 7);
    fill(g, 0x8b7359, x * TILE + 1, y * TILE, 16, 4);
    fill(g, 0xcba47c, x * TILE + 1, y * TILE + 1, 16, 1);
  }
}

export function drawRoom(g: Graphics, id: string, color: number) {
  const home = id === "apartment" || id === "barber" || id === "clothier";
  fill(g, 0x172228, 0, 0, 256, 192);
  fill(g, home ? 0x68604d : 0x3b4d49, 12, 28, 232, 150);
  fill(g, 0x203330, 12, 10, 232, 26);
  fill(g, tint(color, .72), 12, 15, 232, 14);
  fill(g, tint(color, 1.2), 12, 28, 232, 2);
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 14; col++) {
      const x = 16 + col * 16;
      const y = 34 + row * 11;
      fill(g, 0x14231e, x, y, 15, 1, .3);
      fill(g, 0xf7f5e9, x, y + 1, home ? 15 : 2, 1, .09);
    }
  }
  fill(g, 0x102320, 11, 34, 5, 141);
  fill(g, 0x102320, 240, 34, 5, 141);
  fill(g, 0x11221e, 17, 175, 222, 5);
  fill(g, 0x252f2d, 117, 173, 38, 14);
  fill(g, 0xa9b985, 118, 174, 36, 1);
  fill(g, 0xd4a853, 132, 179, 8, 2);
  for (const x of [40, 82, 165, 208]) {
    fill(g, 0x132329, x - 10, 13, 22, 14);
    fill(g, home ? 0xe5c579 : 0x75aaa8, x - 8, 15, 18, 10);
    fill(g, 0x334b42, x, 15, 2, 10);
    fill(g, 0xecddb1, x - 8, 25, 18, 1, .7);
  }
  fill(g, 0x162d29, 105, 47, 62, 27);
  fill(g, tint(color, 1.12), 107, 48, 58, 1);
  fill(g, tint(color, .6), 108, 50, 56, 21);
  fill(g, 0xc5fa83, 110, 68, 52, 1, .45);
  if (id === "apartment") {
    fill(g, 0x4f4939, 191, 101, 38, 55);
    fill(g, 0xc6bca0, 193, 102, 32, 47);
    fill(g, 0xf1e5c6, 196, 104, 26, 10);
    fill(g, 0x687b90, 193, 116, 32, 28);
    fill(g, 0xa2afbe, 193, 116, 32, 3);
  }
  if (id === "vault" || id === "monolith") {
    for (const x of [46, 220]) {
      g.fillStyle(0x1a272c).fillCircle(x, 118, 18);
      g.lineStyle(2, tint(color, 1.4)).strokeCircle(x, 118, 16);
      g.lineStyle(1, 0x8fae9d).strokeCircle(x, 118, 11);
      fill(g, tint(color, 1.45), x - 4, 114, 8, 8);
      fill(g, 0xe5e6ad, x - 1, 117, 2, 2);
    }
  }
  if (id === "exchange" || id === "studio" || id === "hq" || id === "swap") {
    for (const x of [48, 211]) {
      fill(g, 0x25332f, x - 15, 112, 30, 17);
      fill(g, tint(color, .45), x - 15, 126, 30, 4);
      fill(g, tint(color, 1.15), x - 15, 112, 30, 1);
      for (let tick = 0; tick < 6; tick++) {
        const bar = 2 + ((tick * 11 + x) % 9);
        fill(g, 0xc5fa83, x - 11 + tick * 4, 124 - bar, 2, bar, .82);
      }
    }
  }
  if (home) {
    fill(g, 0x222f2a, 98, 99, 76, 46);
    fill(g, tint(color, .69), 100, 101, 72, 42);
    fill(g, tint(color, 1.22), 103, 104, 66, 36, .65);
    fill(g, tint(color, .53), 106, 107, 60, 30);
  }
}

export function drawFixture(g: Graphics, prop: RoomProp, x: number, y: number, color: number) {
  fill(g, 0x101e1c, x - 12, y - 7, 26, 12, .65);
  fill(g, prop.kind === "equip" ? 0x594239 : 0x253739, x - 12, y - 14, 24, 16);
  fill(g, tint(color, 1.15), x - 11, y - 14, 22, 2);
  fill(g, tint(color, .8), x - 11, y - 5, 22, 2);
  if (prop.kind === "equip") {
    fill(g, 0xe4c78e, x - 1, y - 10, 2, 8);
  } else {
    fill(g, 0x14231e, x - 7, y - 11, 14, 6);
    fill(g, 0xc5fa83, x - 6, y - 10, 10, 2, .85);
  }
}
