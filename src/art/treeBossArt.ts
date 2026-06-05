import Phaser from "phaser";
import { PixelGrid } from "./PixelGrid";
import { renderGridToTexture } from "./pixelArt";

/**
 * The Elder Tree boss — a towering, gnarled, angry tree with a face. Authored
 * tall (rooted at the bottom) and scaled up in-game to fill the screen. Frames:
 * idle sway (2) and a roar (mouth open, eyes blazing) used while attacking.
 */

const W = 132;
const H = 252;
const CX = 66;

const PAL: Record<string, number> = {
  o: 0x0a0805,
  "1": 0x281b11, // bark darkest
  "2": 0x3a2917, // bark dark
  "3": 0x4a3520, // bark mid
  "4": 0x5f4628, // bark light
  f: 0x140d08, // hollow
  e: 0xffb028, // eye glow
  E: 0xff4a1a, // eye core
  w: 0xd8c8a8, // teeth
  m: 0x0a0604, // mouth
  l: 0x1e3a24, // leaf dark
  L: 0x2c5233, // leaf
  g: 0x57e7d0, // arcane
};

function trunkHalf(y: number): number {
  // Base flare → narrow mid → slight crown widen.
  if (y > 210) return 34 + (y - 210);
  if (y > 150) return 30 - Math.round((y - 150) * 0.05);
  if (y > 90) return 27;
  return 24;
}

function drawTreeBoss(sway: number, roar: boolean): string[] {
  const g = new PixelGrid(W, H);

  // Roots.
  g.fillRect(CX - 46, H - 12, 92, 10, "2");
  g.triangle(CX - 46, H - 2, CX - 60, H - 2, CX - 40, H - 12, "2");
  g.triangle(CX + 46, H - 2, CX + 60, H - 2, CX + 40, H - 12, "2");

  // Trunk.
  for (let y = 70; y < H - 2; y++) {
    const half = trunkHalf(y);
    const wob = Math.round(Math.sin(y * 0.06) * 2);
    g.span(y, CX - half + wob, CX + half + wob, "3");
  }

  // Big branches (arms), sway at the tips.
  const arms: [number, number, number, number][] = [
    [CX - 22, 120, CX - 58 + sway, 70],
    [CX + 22, 130, CX + 60 + sway, 78],
    [CX - 18, 96, CX - 44 + sway, 40],
    [CX + 18, 100, CX + 46 + sway, 46],
    [CX, 86, CX + Math.round(sway * 0.5), 24],
  ];
  for (const [bx, by, tx, ty] of arms) {
    g.thickLine(bx, by, Math.round((bx + tx) / 2), Math.round((by + ty) / 2), 5, "2");
    g.thickLine(Math.round((bx + tx) / 2), Math.round((by + ty) / 2), tx, ty, 3, "2");
    g.ellipse(tx, ty, 16, 13, "l"); // leaf cluster
  }
  g.ellipse(CX + sway, 40, 30, 22, "l");

  // Leaf shading.
  for (let y = 0; y < 110; y++) {
    let min = -1;
    let max = -1;
    for (let x = 0; x < W; x++) if (g.get(x, y) === "l") { if (min < 0) min = x; max = x; }
    if (min < 0) continue;
    for (let x = min; x <= max; x++) if (g.get(x, y) === "l" && (x - min <= 3 || y <= 6)) g.px(x, y, "L");
  }

  // Bark shading: lit left, dark right + knots.
  for (let y = 70; y < H - 2; y++) {
    let min = -1;
    let max = -1;
    for (let x = 0; x < W; x++) if (g.get(x, y) === "3") { if (min < 0) min = x; max = x; }
    if (min < 0) continue;
    g.px(min, y, "4");
    if (min + 1 <= max) g.px(min + 1, y, "4");
    g.px(max, y, "1");
    if (y % 14 === 0) g.fillRect(CX - 4, y, 6, 3, "2"); // bark seams
  }
  g.ellipse(CX - 10, 230, 4, 5, "1"); // knot
  g.ellipse(CX + 14, 215, 3, 4, "1");

  // --- Face (around y150–200) ---
  const eyeY = 150;
  for (const ex of [CX - 17, CX + 17]) {
    g.ellipse(ex, eyeY, 8, 6, "f"); // socket
    g.ellipse(ex, eyeY, 5, 4, "e");
    g.ellipse(ex, eyeY, 2, 2, "E");
    if (roar) g.ellipse(ex, eyeY, 6, 5, "e"); // blaze brighter
  }
  // Angry brows.
  g.thickLine(CX - 26, eyeY - 9, CX - 10, eyeY - 4, 1, "1");
  g.thickLine(CX + 26, eyeY - 9, CX + 10, eyeY - 4, 1, "1");
  // Mouth.
  if (roar) {
    g.ellipse(CX, 190, 16, 13, "m");
    for (let i = 0; i < 6; i++) g.triangle(CX - 14 + i * 6, 178, CX - 10 + i * 6, 178, CX - 12 + i * 6, 186, "w");
    for (let i = 0; i < 5; i++) g.triangle(CX - 11 + i * 6, 202, CX - 7 + i * 6, 202, CX - 9 + i * 6, 194, "w");
  } else {
    for (let i = 0; i < 7; i++) {
      const mx = CX - 18 + i * 6;
      g.fillRect(mx, 188 + (i % 2 === 0 ? 0 : 2), 5, 2, "m");
    }
  }
  // Arcane motes.
  g.px(CX - 24, 130, "g");
  g.px(CX + 26, 140, "g");

  g.outline("o");
  return g.toRows();
}

const css = (): Record<string, string | null> => {
  const out: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(PAL)) out[k] = "#" + (PAL[k] & 0xffffff).toString(16).padStart(6, "0");
  return out;
};

export function renderElderTree(scene: Phaser.Scene, base: string): void {
  renderGridToTexture(scene, `${base}_idle0`, drawTreeBoss(0, false), css());
  renderGridToTexture(scene, `${base}_idle1`, drawTreeBoss(3, false), css());
  renderGridToTexture(scene, `${base}_roar`, drawTreeBoss(1, true), css());
}

export const ELDER_TREE_SIZE = { w: W, h: H };

/** A thorn projectile the tree spits across the arena. */
export function renderThorn(scene: Phaser.Scene, key: string): void {
  const g = new PixelGrid(18, 12);
  const pal: Record<string, number> = { o: 0x1a0f08, b: 0x6b4a24, B: 0x8a6232, t: 0x3a2714, g: 0x57e7d0 };
  g.triangle(0, 6, 14, 1, 14, 11, "b"); // pointed body
  g.triangle(2, 6, 12, 3, 12, 9, "B"); // light
  g.px(15, 6, "t");
  g.px(16, 5, "t");
  g.px(16, 7, "t");
  g.px(6, 6, "g");
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), pal2css(pal));
}

/** A thorny barrier door that seals the boss arena. */
export function renderDoor(scene: Phaser.Scene, key: string): void {
  const w = 28;
  const h = 240;
  const g = new PixelGrid(w, h);
  const pal: Record<string, number> = { o: 0x0a0805, v: 0x2f1f3a, V: 0x4a3358, t: 0x57303a, g: 0x8a3bb0 };
  g.fillRect(2, 0, w - 4, h, "v"); // bramble mass
  // Woven vines.
  for (let y = 0; y < h; y += 10) {
    g.thickLine(2, y, w - 3, y + 6, 1, "V");
    g.thickLine(w - 3, y + 2, 2, y + 9, 1, "V");
  }
  // Thorns poking out.
  for (let y = 8; y < h; y += 22) {
    g.triangle(2, y, 2, y + 6, -3, y + 3, "t");
    g.triangle(w - 3, y + 4, w - 3, y + 10, w + 2, y + 7, "t");
  }
  g.px(w / 2, h / 2, "g");
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), pal2css(pal));
}

function pal2css(pal: Record<string, number>): Record<string, string | null> {
  const out: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(pal)) out[k] = "#" + (pal[k] & 0xffffff).toString(16).padStart(6, "0");
  return out;
}
