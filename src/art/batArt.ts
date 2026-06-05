import Phaser from "phaser";
import { PixelGrid } from "./PixelGrid";
import { renderGridToTexture } from "./pixelArt";

/**
 * The cyclops bat — a flying demon minion with one large glowing eye that it
 * fires at the player. Front-facing so it flips cleanly. Frames: fly (wing
 * flap), attack (eye charges), death (folds and falls).
 */

const W = 56;
const H = 46;
const CX = 28;

const PAL: Record<string, number> = {
  o: 0x080610, // outline
  "1": 0x241a30, // wing dark / membrane edge
  "2": 0x37294a, // wing membrane
  "3": 0x2a1f38, // body
  e: 0xf0e8dc, // sclera
  i: 0xff5a3a, // iris
  I: 0xffd23a, // iris glow (charging)
  p: 0x120206, // pupil
  h: 0xffffff, // highlight
};

interface BatParams {
  flap: number; // wing tip vertical offset
  eye: number; // 0 normal .. 1 charging (bigger/brighter)
  dead?: number; // 0..1 collapse
}

function drawBat(p: BatParams): string[] {
  const g = new PixelGrid(W, H);
  const dy = p.dead ? Math.round(p.dead * 6) : 0;
  const bodyY = 24 + dy;

  if (p.dead && p.dead > 0.5) {
    // Folded, falling.
    g.ellipse(CX, bodyY, 8, 7, "3");
    g.triangle(CX - 7, bodyY, CX - 16, bodyY + 8, CX - 6, bodyY + 6, "2");
    g.triangle(CX + 7, bodyY, CX + 16, bodyY + 8, CX + 6, bodyY + 6, "2");
    g.ellipse(CX, bodyY - 1, 4, 4, "e");
    g.px(CX, bodyY - 1, "p");
    g.outline("o");
    return g.toRows();
  }

  // Wings (membrane triangles with a bony top edge). flap raises/lowers tips.
  const tipY = bodyY - 4 + p.flap;
  // Left wing.
  g.triangle(CX - 6, bodyY - 3, CX - 26, tipY, CX - 10, bodyY + 9, "2");
  g.triangle(CX - 10, bodyY + 9, CX - 26, tipY, CX - 20, bodyY + 12, "2");
  g.thickLine(CX - 6, bodyY - 3, CX - 26, tipY, 0, "1");
  // Right wing.
  g.triangle(CX + 6, bodyY - 3, CX + 26, tipY, CX + 10, bodyY + 9, "2");
  g.triangle(CX + 10, bodyY + 9, CX + 26, tipY, CX + 20, bodyY + 12, "2");
  g.thickLine(CX + 6, bodyY - 3, CX + 26, tipY, 0, "1");

  // Body.
  g.ellipse(CX, bodyY, 9, 9, "3");
  // Ears.
  g.triangle(CX - 6, bodyY - 8, CX - 9, bodyY - 16, CX - 2, bodyY - 9, "3");
  g.triangle(CX + 6, bodyY - 8, CX + 9, bodyY - 16, CX + 2, bodyY - 9, "3");
  // Little feet.
  g.px(CX - 3, bodyY + 9, "1");
  g.px(CX + 3, bodyY + 9, "1");

  // One large eye (grows + glows while charging).
  const r = 6 + Math.round(p.eye * 2);
  g.ellipse(CX, bodyY - 1, r, r, "e");
  g.ellipse(CX, bodyY - 1, r - 2, r - 2, p.eye > 0.4 ? "I" : "i");
  g.ellipse(CX, bodyY - 1, 2, 2, "p");
  g.px(CX - 2, bodyY - 3, "h");

  g.outline("o");
  return g.toRows();
}

const css = (): Record<string, string | null> => {
  const out: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(PAL)) out[k] = "#" + (PAL[k] & 0xffffff).toString(16).padStart(6, "0");
  return out;
};

export function renderBat(scene: Phaser.Scene, base: string): void {
  const make = (key: string, p: BatParams) => renderGridToTexture(scene, key, drawBat(p), css());
  make(`${base}_fly0`, { flap: -7, eye: 0 });
  make(`${base}_fly1`, { flap: 0, eye: 0 });
  make(`${base}_fly2`, { flap: 8, eye: 0 });
  // Attack frames still flap (it stays airborne) while the eye charges + glows.
  make(`${base}_atk0`, { flap: -7, eye: 0.6 });
  make(`${base}_atk1`, { flap: 8, eye: 1 });
  make(`${base}_die0`, { flap: 6, eye: 0, dead: 0.3 });
  make(`${base}_die1`, { flap: 0, eye: 0, dead: 1 });
}

/** The bat's eye, fired as a projectile. */
export function renderEyeShot(scene: Phaser.Scene, key: string): void {
  const g = new PixelGrid(14, 14);
  const pal: Record<string, number> = { o: 0x080610, e: 0xf0e8dc, i: 0xff5a3a, p: 0x120206, h: 0xffffff, t: 0xff8a5a };
  g.ellipse(7, 7, 5, 5, "e");
  g.ellipse(7, 7, 3, 3, "i");
  g.ellipse(7, 7, 1, 1, "p");
  g.px(5, 5, "h");
  // a little trailing wisp
  g.px(1, 7, "t");
  g.px(2, 6, "t");
  g.px(2, 8, "t");
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), pal2css(pal));
}

function pal2css(pal: Record<string, number>): Record<string, string | null> {
  const out: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(pal)) out[k] = "#" + (pal[k] & 0xffffff).toString(16).padStart(6, "0");
  return out;
}

export const BAT_SIZE = { w: W, h: H };
