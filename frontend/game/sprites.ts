import type { Appearance, Facing } from "./types";
import { CLOTH_COLORS, EYE_COLORS, HAIR_COLORS, SHOE_COLORS, SKIN } from "./types";

export const FW = 16;
export const FH = 24;

type Ctx = CanvasRenderingContext2D;

function box(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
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
  box(ctx, ox + 4 + step, oy + 20, 3, app.shoes === 1 ? 3 : 2, shoe);
  box(ctx, ox + 9 - step, oy + 20, 3, app.shoes === 1 ? 3 : 2, shoe);
  if (app.shoes === 3) {
    box(ctx, ox + 4 + step, oy + 20, 3, 1, "#c5fa83");
    box(ctx, ox + 9 - step, oy + 20, 3, 1, "#c5fa83");
  }
  box(ctx, ox + 5, oy + 16, 2, 4, pants);
  box(ctx, ox + 9, oy + 16, 2, 4, pants);
  box(ctx, ox + (16 - shoulder) / 2, oy + 11, shoulder, 6, top);
  if (app.outfit === 1 || app.outfit === 4) box(ctx, ox + 3, oy + 11, 2, 4, top);
  if (app.outfit === 3) {
    box(ctx, ox + 7, oy + 12, 2, 5, "#f7f5e9");
    box(ctx, ox + 7, oy + 16, 2, 1, "#d4a853");
  }
  if (app.outfit === 7) box(ctx, ox + 6, oy + 12, 4, 1, "#c5fa83");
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
  box(ctx, ox + 5, oy + 6, 2, 2, eye);
  box(ctx, ox + 9, oy + 6, 2, 2, eye);
  box(ctx, ox + 6, oy + 6, 1, 1, "#f7f5e9");
  box(ctx, ox + 10, oy + 6, 1, 1, "#f7f5e9");
  const mouth = app.expression === 1 ? "#c45c26" : app.expression === 2 ? "#14231e" : "#a86b55";
  box(ctx, ox + (app.expression === 1 ? 6 : 7), oy + 8, app.expression === 1 ? 4 : 2, 1, mouth);
  if (app.brows > 0) {
    box(ctx, ox + 5, oy + 5, 2, 1, hair);
    box(ctx, ox + 9, oy + 5, 2, 1, hair);
  }

  drawHair(ctx, app, hair, ox, oy, "down");
  drawFaceExtra(ctx, app, hair, ox, oy);
  drawHeadgear(ctx, app, ox, oy, "down");
  if (app.accessory === 1) {
    box(ctx, ox + 2, oy + 12, 2, 4, "#386641");
    box(ctx, ox + 12, oy + 12, 2, 4, "#386641");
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
  box(ctx, ox + 6, oy + 20 + (step < 0 ? 0 : 0), 4, 2, shoe);
  box(ctx, ox + 7, oy + 19, 2, 2, shoe);
  box(ctx, ox + 6, oy + 15, 3, 5, pants);
  box(ctx, ox + 5, oy + 11, 5, 5, top);
  box(ctx, ox + 6, oy + 9, 3, 2, skin);
  box(ctx, ox + 5, oy + 4, 6, 6, skin);
  box(ctx, ox + 8, oy + 6, 2, 2, eye);
  box(ctx, ox + 9, oy + 6, 1, 1, "#f7f5e9");
  drawHair(ctx, app, hair, ox + 1, oy, "side");
  drawHeadgear(ctx, app, ox, oy, "side");
  if (app.accessory === 1) box(ctx, ox + 3, oy + 12, 3, 5, "#386641");
}

function drawUp(ctx: Ctx, app: Appearance, frame: number, ox: number, oy: number) {
  const skin = SKIN[app.skin] || SKIN[0];
  const hair = HAIR_COLORS[app.hairColor] || HAIR_COLORS[0];
  const top = CLOTH_COLORS[app.topColor] || CLOTH_COLORS[0];
  const pants = CLOTH_COLORS[app.bottomColor] || CLOTH_COLORS[1];
  const shoe = SHOE_COLORS[app.shoeColor] || SHOE_COLORS[0];
  const step = frame === 1 ? -1 : frame === 2 ? 1 : 0;
  box(ctx, ox + 4, oy + 22, 8, 1, "rgba(0,0,0,0.35)");
  box(ctx, ox + 4 + step, oy + 20, 3, 2, shoe);
  box(ctx, ox + 9 - step, oy + 20, 3, 2, shoe);
  box(ctx, ox + 5, oy + 16, 2, 4, pants);
  box(ctx, ox + 9, oy + 16, 2, 4, pants);
  box(ctx, ox + 3, oy + 11, 10, 6, top);
  box(ctx, ox + 6, oy + 9, 4, 2, skin);
  box(ctx, ox + 4, oy + 3, 8, 7, hair);
  if (app.hair === 5) box(ctx, ox + 5, oy + 4, 6, 4, skin);
  if (app.accessory === 1 || app.accessory === 7) box(ctx, ox + 4, oy + 12, 8, 5, app.accessory === 1 ? "#386641" : "#d4a853");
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
  if (app.facialHair === 1) box(ctx, ox + 5, oy + 8, 6, 1, "rgba(20,20,20,0.35)");
  if (app.facialHair === 2 || app.facialHair === 4) box(ctx, ox + 6, oy + 8, 4, 1, hair);
  if (app.facialHair === 3 || app.facialHair === 4) box(ctx, ox + 5, oy + 9, 6, 2, hair);
  if (app.accessory === 4) {
    box(ctx, ox + 3, oy + 7, 1, 1, "#d4a853");
    box(ctx, ox + 12, oy + 7, 1, 1, "#d4a853");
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
  if (app.eyewear === 1 && dir !== "up") box(ctx, ox + 4, oy + 6, 8, 2, "#14231e");
  if (app.eyewear === 2 && dir !== "up") {
    box(ctx, ox + 4, oy + 6, 3, 3, "rgba(128,185,216,0.8)");
    box(ctx, ox + 9, oy + 6, 3, 3, "rgba(128,185,216,0.8)");
  }
  if (app.eyewear === 3 && dir !== "up") box(ctx, ox + 4, oy + 6, 8, 2, "rgba(20,35,30,0.55)");
  if (app.eyewear === 4 && dir !== "up") box(ctx, ox + 4, oy + 5, 8, 3, "rgba(136,115,181,0.85)");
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
