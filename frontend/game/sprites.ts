import type { Appearance, Facing } from "./types";
import { CLOTH_COLORS, EYE_COLORS, HAIR_COLORS, SHOE_COLORS, SKIN } from "./types";

export const FW = 16;
export const FH = 24;

type Ctx = CanvasRenderingContext2D;

function box(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function drawShoe(ctx: Ctx, style: number, color: string, x: number, y: number, side = false) {
  const width = side ? 4 : 3;
  if (style === 1) {
    box(ctx, x, y - 2, width, 4, color);
    box(ctx, x, y - 1, width, 1, "#4d615b");
  } else if (style === 2) {
    box(ctx, x, y, width + 1, 2, color);
    box(ctx, x + 1, y, 1, 1, "#d4a853");
  } else {
    box(ctx, x, y, width, 2, color);
    box(ctx, x, y + 1, width, 1, style === 3 ? "#c5fa83" : "#c8c9b9");
  }
}

function drawOutfitDetails(ctx: Ctx, app: Appearance, x: number, y: number, facing: "front" | "side" | "back") {
  const center = facing === "side" ? x + 7 : x + 8;
  switch (app.outfit) {
    case 0: // Streetwear
      box(ctx, center - 2, y + 15, 4, 1, "#80b9d8");
      break;
    case 1: // Hoodie
      box(ctx, center - 2, y + 11, 4, 2, "#263b33");
      box(ctx, center - 1, y + 14, 3, 2, "#52675b");
      break;
    case 2: // Explorer
      box(ctx, center - 2, y + 12, 1, 4, "#d4a853");
      box(ctx, center + 1, y + 12, 1, 4, "#d4a853");
      break;
    case 3: // Suit
      box(ctx, center - 1, y + 12, 2, 4, "#f7f5e9");
      box(ctx, center, y + 13, 1, 2, "#8873b5");
      break;
    case 4: // Jacket
      box(ctx, center - 2, y + 12, 2, 1, "#c5fa83");
      box(ctx, center, y + 12, 1, 4, "#263b33");
      break;
    case 5: // T-shirt
      box(ctx, center - 2, y + 11, 4, 1, "#f7f5e9");
      box(ctx, center - 1, y + 13, 2, 2, "#c45c26");
      break;
    case 6: // Cargo
      box(ctx, center - 2, y + 15, 4, 1, "#6b5337");
      box(ctx, center + 1, y + 17, 2, 2, "#9a8057");
      break;
    case 7: // Uniform
      box(ctx, center - 2, y + 12, 4, 1, "#c5fa83");
      box(ctx, center + 1, y + 14, 1, 2, "#80b9d8");
      break;
  }
}

function drawDown(ctx: Ctx, app: Appearance, frame: number, ox: number, oy: number) {
  const skin = SKIN[app.skin] || SKIN[0];
  const hair = HAIR_COLORS[app.hairColor] || HAIR_COLORS[0];
  const top = CLOTH_COLORS[app.topColor] || CLOTH_COLORS[0];
  const pants = CLOTH_COLORS[app.bottomColor] || CLOTH_COLORS[1];
  const shoe = SHOE_COLORS[app.shoeColor] || SHOE_COLORS[0];
  const eye = EYE_COLORS[app.eyes] || EYE_COLORS[0];
  const narrow = app.gender === "female" ? 1 : 0;
  const step = frame === 1 ? -1 : frame === 2 ? 1 : 0;
  const shoulder = 10 - narrow;

  box(ctx, ox + 4, oy + 22, 8, 1, "rgba(0,0,0,0.35)");
  box(ctx, ox + 5, oy + 16, 2, 4, pants);
  box(ctx, ox + 9, oy + 16, 2, 4, pants);
  drawShoe(ctx, app.shoes, shoe, ox + 4 + step, oy + 20);
  drawShoe(ctx, app.shoes, shoe, ox + 9 - step, oy + 20);
  box(ctx, ox + (16 - shoulder) / 2, oy + 11, shoulder, 6, top);
  if (app.outfit === 1 || app.outfit === 4) box(ctx, ox + 3, oy + 11, 2, 4, top);
  drawOutfitDetails(ctx, app, ox, oy, "front");
  if (app.accessory === 2) box(ctx, ox + 6, oy + 12, 4, 1, "#d4a853");
  if (app.accessory === 3) box(ctx, ox + 4, oy + 11, 8, 2, "#8873b5");
  if (app.accessory === 5) box(ctx, ox + 3, oy + 14, 2, 1, "#d4a853");
  if (app.accessory === 6) {
    box(ctx, ox + 3, oy + 14, 2, 2, "#303b3b");
    box(ctx, ox + 11, oy + 14, 2, 2, "#303b3b");
  }
  if (app.accessory === 7) box(ctx, ox + 11, oy + 13, 3, 3, "#d4a853");

  box(ctx, ox + 6, oy + 9, 4, 2, skin);
  box(ctx, ox + 4, oy + 4, 8, 6, skin);
  drawHair(ctx, app, hair, ox, oy, "down");
  box(ctx, ox + 5, oy + 7, 2, 2, eye);
  box(ctx, ox + 9, oy + 7, 2, 2, eye);
  box(ctx, ox + 6, oy + 7, 1, 1, "#f7f5e9");
  box(ctx, ox + 10, oy + 7, 1, 1, "#f7f5e9");
  if (app.brows === 0) {
    box(ctx, ox + 6, oy + 6, 1, 1, "#6b4938");
    box(ctx, ox + 9, oy + 6, 1, 1, "#6b4938");
  } else if (app.brows === 1) {
    box(ctx, ox + 5, oy + 6, 3, 1, "#342620");
    box(ctx, ox + 8, oy + 6, 3, 1, "#342620");
  } else {
    box(ctx, ox + 5, oy + 5, 2, 1, "#5b392d");
    box(ctx, ox + 9, oy + 5, 2, 1, "#5b392d");
    box(ctx, ox + 7, oy + 6, 1, 1, "#5b392d");
    box(ctx, ox + 8, oy + 6, 1, 1, "#5b392d");
  }
  const mouth = app.expression === 1 ? "#a44934" : app.expression === 2 ? "#14231e" : "#805948";
  box(ctx, ox + 7, oy + 9, 2, 1, mouth);
  if (app.expression === 1) box(ctx, ox + 6, oy + 10, 4, 1, mouth);
  if (app.expression === 2) box(ctx, ox + 9, oy + 9, 1, 1, mouth);
  drawFaceExtra(ctx, app, hair, ox, oy);
  drawHeadgear(ctx, app, ox, oy, "down");
  if (app.accessory === 1) {
    box(ctx, ox + 2, oy + 12, 2, 4, "#263c36");
    box(ctx, ox + 12, oy + 12, 2, 4, "#263c36");
    box(ctx, ox + 2, oy + 14, 1, 1, "#c5fa83");
    box(ctx, ox + 13, oy + 14, 1, 1, "#c5fa83");
  }
}

function drawSide(ctx: Ctx, app: Appearance, frame: number, ox: number, oy: number) {
  const skin = SKIN[app.skin] || SKIN[0];
  const hair = HAIR_COLORS[app.hairColor] || HAIR_COLORS[0];
  const top = CLOTH_COLORS[app.topColor] || CLOTH_COLORS[0];
  const pants = CLOTH_COLORS[app.bottomColor] || CLOTH_COLORS[1];
  const shoe = SHOE_COLORS[app.shoeColor] || SHOE_COLORS[0];
  const eye = EYE_COLORS[app.eyes] || EYE_COLORS[0];
  const step = frame === 0 ? 0 : frame === 1 ? -1 : 1;
  box(ctx, ox + 5, oy + 22, 6, 1, "rgba(0,0,0,0.35)");
  box(ctx, ox + 5 - step, oy + 16, 2, 4, pants);
  box(ctx, ox + 7 + step, oy + 16, 2, 4, pants);
  drawShoe(ctx, app.shoes, shoe, ox + 5 - step, oy + 20, true);
  drawShoe(ctx, app.shoes, shoe, ox + 7 + step, oy + 20, true);
  box(ctx, ox + 5, oy + 11, app.gender === "female" ? 5 : 6, 5, top);
  drawOutfitDetails(ctx, app, ox, oy, "side");
  box(ctx, ox + 6, oy + 9, 3, 2, skin);
  box(ctx, ox + 5, oy + 4, 6, 6, skin);
  box(ctx, ox + 8, oy + 6, 2, 2, eye);
  box(ctx, ox + 9, oy + 6, 1, 1, "#f7f5e9");
  drawHair(ctx, app, hair, ox, oy, "side");
  if (app.facialHair >= 2) box(ctx, ox + 9, oy + 8, 2, app.facialHair >= 3 ? 2 : 1, hair);
  drawHeadgear(ctx, app, ox, oy, "side");
  if (app.accessory === 1) {
    box(ctx, ox + 2, oy + 12, 4, 5, "#386641");
    box(ctx, ox + 2, oy + 13, 3, 1, "#c5fa83");
  }
  if (app.accessory === 2) box(ctx, ox + 9, oy + 11, 2, 1, "#d4a853");
  if (app.accessory === 3) box(ctx, ox + 4, oy + 11, 7, 2, "#8873b5");
  if (app.accessory === 4) box(ctx, ox + 5, oy + 8, 1, 1, "#d4a853");
  if (app.accessory === 5) box(ctx, ox + 8, oy + 15, 2, 1, "#d4a853");
  if (app.accessory === 6) box(ctx, ox + 8, oy + 15, 2, 2, "#303b3b");
  if (app.accessory === 7) box(ctx, ox + 5, oy + 13, 4, 3, "#d4a853");
}

function drawUp(ctx: Ctx, app: Appearance, frame: number, ox: number, oy: number) {
  const skin = SKIN[app.skin] || SKIN[0];
  const hair = HAIR_COLORS[app.hairColor] || HAIR_COLORS[0];
  const top = CLOTH_COLORS[app.topColor] || CLOTH_COLORS[0];
  const pants = CLOTH_COLORS[app.bottomColor] || CLOTH_COLORS[1];
  const shoe = SHOE_COLORS[app.shoeColor] || SHOE_COLORS[0];
  const step = frame === 1 ? -1 : frame === 2 ? 1 : 0;
  box(ctx, ox + 4, oy + 22, 8, 1, "rgba(0,0,0,0.35)");
  box(ctx, ox + 5, oy + 16, 2, 4, pants);
  box(ctx, ox + 9, oy + 16, 2, 4, pants);
  drawShoe(ctx, app.shoes, shoe, ox + 4 + step, oy + 20);
  drawShoe(ctx, app.shoes, shoe, ox + 9 - step, oy + 20);
  box(ctx, ox + 3, oy + 11, app.gender === "female" ? 9 : 10, 6, top);
  drawOutfitDetails(ctx, app, ox, oy, "back");
  box(ctx, ox + 6, oy + 9, 4, 2, skin);
  box(ctx, ox + 4, oy + 3, 8, 7, hair);
  if (app.hair === 1) box(ctx, ox + 8, oy + 2, 5, 2, hair);
  if (app.hair === 2) {
    box(ctx, ox + 5, oy + 2, 3, 2, hair);
    box(ctx, ox + 3, oy + 5, 2, 3, hair);
  }
  if (app.hair === 5) box(ctx, ox + 5, oy + 5, 6, 4, skin);
  if (app.hair === 6) {
    box(ctx, ox + 4, oy + 2, 2, 3, hair);
    box(ctx, ox + 10, oy + 1, 2, 4, hair);
  }
  if (app.hair === 7) box(ctx, ox + 4, oy + 7, 3, 2, skin);
  if (app.hair === 3) box(ctx, ox + 4, oy + 8, 8, 5, hair);
  if (app.hair === 4) box(ctx, ox + 7, oy + 8, 3, 6, hair);
  if (app.accessory === 3) box(ctx, ox + 4, oy + 11, 8, 2, "#8873b5");
  if (app.accessory === 1 || app.accessory === 7) box(ctx, ox + 4, oy + 12, 8, 5, app.accessory === 1 ? "#386641" : "#d4a853");
  if (app.accessory === 1) box(ctx, ox + 5, oy + 14, 6, 2, "#c5fa83");
  drawHeadgear(ctx, app, ox, oy, "up");
}

function drawHair(ctx: Ctx, app: Appearance, hair: string, ox: number, oy: number, dir: "down" | "side") {
  const style = app.hair;
  if (style === 5) {
    box(ctx, ox + 5, oy + 3, 6, 2, hair);
    return;
  }
  box(ctx, ox + 4, oy + 3, 8, 3, hair);
  if (style === 0) return;
  if (style === 1) box(ctx, ox + 9, oy + 2, 3, 3, hair);
  if (style === 2) {
    box(ctx, ox + 3, oy + 4, 2, 3, hair);
    box(ctx, ox + 11, oy + 4, 2, 3, hair);
    box(ctx, ox + 5, oy + 2, 2, 2, hair);
  }
  if (style === 3 || style === 4) {
    box(ctx, ox + 3, oy + 6, 2, style === 3 ? 8 : 5, hair);
    box(ctx, ox + 11, oy + 6, 2, style === 3 ? 8 : 5, hair);
    if (style === 4 && dir === "down") box(ctx, ox + 11, oy + 10, 3, 3, hair);
  }
  if (style === 6) {
    box(ctx, ox + 3, oy + 2, 3, 3, hair);
    box(ctx, ox + 10, oy + 3, 3, 4, hair);
  }
  if (style === 7) {
    box(ctx, ox + 3, oy + 5, 2, 3, skinTone(app));
    box(ctx, ox + 11, oy + 4, 3, 4, hair);
  }
}

function skinTone(app: Appearance) {
  return SKIN[app.skin] || SKIN[0];
}

function drawFaceExtra(ctx: Ctx, app: Appearance, hair: string, ox: number, oy: number) {
  if (app.facialHair === 1) {
    box(ctx, ox + 5, oy + 9, 1, 1, "#71534a");
    box(ctx, ox + 10, oy + 9, 1, 1, "#71534a");
    box(ctx, ox + 7, oy + 10, 2, 1, "#71534a");
  }
  if (app.facialHair === 2 || app.facialHair === 4) {
    box(ctx, ox + 5, oy + 9, 2, 1, hair);
    box(ctx, ox + 9, oy + 9, 2, 1, hair);
  }
  if (app.facialHair === 3) box(ctx, ox + 6, oy + 10, 4, 1, hair);
  if (app.facialHair === 4) box(ctx, ox + 5, oy + 10, 6, 2, hair);
  if (app.accessory === 4) {
    box(ctx, ox + 3, oy + 7, 1, 1, "#f7e0a0");
    box(ctx, ox + 12, oy + 7, 1, 1, "#f7e0a0");
  }
}

function drawHeadgear(ctx: Ctx, app: Appearance, ox: number, oy: number, dir: "down" | "side" | "up") {
  const hat = app.headwear === 8 ? "#d4a853" : CLOTH_COLORS[app.topColor] || "#386641";
  if (app.headwear === 1) {
    box(ctx, ox + 4, oy + 3, 8, 2, hat);
    box(ctx, ox + 4, oy + 5, 9, 1, hat);
  } else if (app.headwear === 2) {
    box(ctx, ox + 4, oy + 3, 8, 2, hat);
    box(ctx, ox + 3, oy + 5, 8, 1, hat);
  } else if (app.headwear === 3) {
    box(ctx, ox + 4, oy + 2, 8, 4, "#8873b5");
  } else if (app.headwear === 4) {
    box(ctx, ox + 3, oy + 3, 10, 2, "#d4a853");
    box(ctx, ox + 2, oy + 5, 12, 1, "#d4a853");
  } else if (app.headwear === 5) {
    box(ctx, ox + 4, oy + 2, 8, 2, "#8d5524");
    box(ctx, ox + 2, oy + 4, 12, 1, "#8d5524");
  } else if (app.headwear === 6) {
    box(ctx, ox + 3, oy + 2, 10, 5, "#303b3b");
    if (dir === "down") box(ctx, ox + 5, oy + 5, 6, 2, "#80b9d8");
  } else if (app.headwear === 7) {
    box(ctx, ox + 3, oy + 5, 2, 3, "#14231e");
    box(ctx, ox + 11, oy + 5, 2, 3, "#14231e");
    box(ctx, ox + 4, oy + 4, 8, 1, "#c5fa83");
  } else if (app.headwear === 8) {
    box(ctx, ox + 4, oy + 1, 8, 2, "#d4a853");
    box(ctx, ox + 5, oy + 0, 1, 2, "#d4a853");
    box(ctx, ox + 8, oy + 0, 1, 2, "#d4a853");
    box(ctx, ox + 11, oy + 0, 1, 2, "#d4a853");
  }
  if (dir === "up" || !app.eyewear) return;
  const lensY = oy + (dir === "down" ? 7 : 6);
  if (app.eyewear === 1) box(ctx, ox + 4, lensY, 8, 2, "#14231e");
  if (app.eyewear === 2) {
    box(ctx, ox + 4, lensY, 3, 2, "rgba(128,185,216,0.8)");
    box(ctx, ox + 9, lensY, 3, 2, "rgba(128,185,216,0.8)");
  }
  if (app.eyewear === 3) box(ctx, ox + 4, lensY, 8, 2, "rgba(20,35,30,0.55)");
  if (app.eyewear === 4) box(ctx, ox + 4, lensY - 1, 8, 3, "rgba(136,115,181,0.85)");
}

export function paintCharacter(ctx: Ctx, app: Appearance, dir: Facing, frame: number, ox: number, oy: number) {
  if (dir === "left") {
    const temp = document.createElement("canvas");
    temp.width = FW;
    temp.height = FH;
    const tctx = temp.getContext("2d");
    if (!tctx) return;
    tctx.imageSmoothingEnabled = false;
    drawSide(tctx, app, frame, 0, 0);
    ctx.save();
    ctx.translate(ox + FW, oy);
    ctx.scale(-1, 1);
    ctx.drawImage(temp, 0, 0);
    ctx.restore();
    return;
  }
  if (dir === "right") drawSide(ctx, app, frame, ox, oy);
  else if (dir === "up") drawUp(ctx, app, frame, ox, oy);
  else drawDown(ctx, app, frame, ox, oy);
}

export function characterSheet(app: Appearance) {
  const canvas = document.createElement("canvas");
  canvas.width = FW * 3;
  canvas.height = FH * 4;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = false;
  const dirs: Facing[] = ["down", "right", "up", "left"];
  dirs.forEach((dir, row) => {
    for (let frame = 0; frame < 3; frame += 1) {
      paintCharacter(ctx, app, dir, frame, frame * FW, row * FH);
    }
  });
  return canvas;
}

export function paintPreview(canvas: HTMLCanvasElement, app: Appearance, dir: Facing, frame: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const scale = Math.floor(canvas.width / FW);
  const off = document.createElement("canvas");
  off.width = FW;
  off.height = FH;
  const octx = off.getContext("2d");
  if (!octx) return;
  octx.imageSmoothingEnabled = false;
  paintCharacter(octx, app, dir, frame, 0, 0);
  ctx.drawImage(off, 0, 0, FW, FH, 0, 0, FW * scale, FH * scale);
}

const DIRS: Facing[] = ["down", "right", "up", "left"];

export function installHero(scene: Phaser.Scene, app: Appearance) {
  const sheet = characterSheet(app);
  DIRS.forEach((dir) => {
    const walk = `walk-${dir}`;
    const idle = `idle-${dir}`;
    if (scene.anims.exists(walk)) scene.anims.remove(walk);
    if (scene.anims.exists(idle)) scene.anims.remove(idle);
  });
  if (scene.textures.exists("hero")) scene.textures.remove("hero");
  scene.textures.addSpriteSheet("hero", sheet as unknown as HTMLImageElement, { frameWidth: FW, frameHeight: FH });
  DIRS.forEach((dir, row) => {
    const walk = `walk-${dir}`;
    const idle = `idle-${dir}`;
    scene.anims.create({
      key: walk,
      frames: [
        { key: "hero", frame: row * 3 + 1 },
        { key: "hero", frame: row * 3 + 2 },
      ],
      frameRate: 6,
      repeat: -1,
    });
    scene.anims.create({
      key: idle,
      frames: [{ key: "hero", frame: row * 3 }],
      frameRate: 1,
    });
  });
}

const PORTRAIT_COLORS: Record<string, string> = {
  Guardian: "#79b295", Broker: "#d4a853", Scout: "#80b9d8", Auditor: "#afa2dd",
};

export function paintAgentPortrait(canvas: HTMLCanvasElement, agent: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const accent = PORTRAIT_COLORS[agent] || "#c5fa83";
  ctx.clearRect(0, 0, 32, 32);
  box(ctx, 0, 0, 32, 32, "#152720");
  for (let line = 3; line < 30; line += 4) box(ctx, 2, line, 28, 1, "#254139");
  box(ctx, 5, 26, 22, 6, "#334d48");
  box(ctx, 11, 22, 10, 8, "#10271e");
  box(ctx, 6, 10, 20, 11, "#364e49");
  box(ctx, 9, 6, 14, 17, accent);
  box(ctx, 12, 4, 8, 2, accent);
  box(ctx, 9, 12, 14, 6, "#10201c");
  box(ctx, 11, 14, 3, 2, "#e5fbbf");
  box(ctx, 18, 14, 3, 2, "#e5fbbf");
  box(ctx, 13, 21, 6, 1, "#3f5b4e");
  box(ctx, 14, 27, 4, 3, accent);
}

export function ensureWorldTextures(scene: Phaser.Scene) {
  if (scene.textures.exists("tree")) return;
  const make = (key: string, paint: (ctx: Ctx) => void, w = 16, h = 16) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    paint(ctx);
    scene.textures.addCanvas(key, canvas);
  };
  make("grass", (ctx) => {
    box(ctx, 0, 0, 16, 16, "#386641");
    box(ctx, 2, 3, 2, 2, "#2f5736");
    box(ctx, 10, 9, 2, 2, "#4e8a52");
    box(ctx, 6, 12, 1, 2, "#c5fa83");
  });
  make("dark", (ctx) => {
    box(ctx, 0, 0, 16, 16, "#1c2b24");
    box(ctx, 4, 6, 3, 2, "#24352c");
    box(ctx, 11, 2, 2, 2, "#14231e");
  });
  make("road", (ctx) => {
    box(ctx, 0, 0, 16, 16, "#303b3b");
    box(ctx, 7, 7, 2, 2, "#4a5555");
  });
  make("plaza", (ctx) => {
    box(ctx, 0, 0, 16, 16, "#4d5c52");
    box(ctx, 0, 0, 16, 1, "#5e6e63");
    box(ctx, 0, 15, 16, 1, "#3c4a42");
  });
  make("water", (ctx) => {
    box(ctx, 0, 0, 16, 16, "#3d7e9a");
    box(ctx, 2, 4, 6, 2, "#80b9d8");
    box(ctx, 8, 10, 5, 2, "#c5e4f2");
  });
  make("tree", (ctx) => {
    box(ctx, 7, 12, 2, 6, "#4a2c17");
    box(ctx, 3, 4, 10, 9, "#1f6b3a");
    box(ctx, 5, 2, 6, 4, "#2f8a48");
    box(ctx, 4, 6, 2, 2, "#c5fa83");
  }, 16, 20);
  make("lamp", (ctx) => {
    box(ctx, 7, 6, 2, 10, "#303b3b");
    box(ctx, 5, 2, 6, 4, "#d4a853");
    box(ctx, 6, 3, 4, 2, "#f7f5e9");
  }, 16, 20);
  make("citizen", (ctx) => {
    box(ctx, 5, 18, 6, 2, "rgba(0,0,0,0.3)");
    box(ctx, 5, 14, 2, 4, "#14231e");
    box(ctx, 9, 14, 2, 4, "#14231e");
    box(ctx, 4, 8, 8, 6, "#f7f5e9");
    box(ctx, 5, 2, 6, 6, "#e0ac7a");
    box(ctx, 4, 1, 8, 3, "#1b1b1b");
    box(ctx, 6, 4, 1, 1, "#14231e");
    box(ctx, 9, 4, 1, 1, "#14231e");
  }, 16, 22);
  make("robot", (ctx) => {
    box(ctx, 4, 16, 3, 4, "#303b3b");
    box(ctx, 9, 16, 3, 4, "#303b3b");
    box(ctx, 3, 8, 10, 8, "#d7d3c4");
    box(ctx, 4, 2, 8, 6, "#386641");
    box(ctx, 5, 4, 6, 2, "#c5fa83");
    box(ctx, 2, 9, 2, 4, "#d4a853");
  }, 16, 22);
}
