import Phaser from "phaser";
import { PixelGrid } from "./PixelGrid";
import { renderGridToTexture } from "./pixelArt";

/**
 * The demon's face — the dread that fades in as the demon bar fills, and the
 * looming presence on the level-select screen. A detailed, symmetric pixel piece.
 */

const W = 132;
const H = 124;
const CX = 66;

const PAL: Record<string, number> = {
  o: 0x0a0307, // outline
  d: 0x37070f, // face deepest
  r: 0x55101a, // face dark
  m: 0x731823, // face mid
  l: 0x8f2630, // face light
  h: 0x1c1018, // horn dark
  H: 0x3a2630, // horn light
  k: 0x120206, // mouth interior
  w: 0xe9dcc2, // fang
  W: 0xb7a37e, // fang shadow
  e: 0xffd23a, // eye glow
  E: 0xff7a1e, // eye core
  g: 0xff4133, // glowing vein
};

export function renderDemonFace(scene: Phaser.Scene, key: string): string {
  const g = new PixelGrid(W, H);

  // --- Horns: thick, curved, sweeping up and out (left side; mirrored later).
  const hornSegs: [number, number, number][] = [
    // x, y, half-thickness
    [46, 46, 9],
    [38, 34, 8],
    [30, 22, 7],
    [24, 12, 5],
    [21, 4, 3],
  ];
  for (let i = 0; i < hornSegs.length - 1; i++) {
    const [x0, y0, t0] = hornSegs[i];
    const [x1, y1] = hornSegs[i + 1];
    g.thickLine(x0, y0, x1, y1, t0, "h");
  }
  // Horn inner highlight + ridges.
  for (let i = 0; i < hornSegs.length - 1; i++) {
    const [x0, y0] = hornSegs[i];
    const [x1, y1] = hornSegs[i + 1];
    g.thickLine(x0 + 2, y0, x1 + 2, y1, 1, "H");
  }

  // --- Face mass: a broad brow tapering to a chin (left half).
  for (let y = 30; y <= 116; y++) {
    let half: number;
    if (y < 44) half = 26 + (y - 30); // brow widening
    else if (y < 86) half = 40 - Math.round((y - 44) * 0.2); // cheeks
    else half = 32 - Math.round((y - 86) * 1.0); // jaw to chin
    if (half < 2) half = 2;
    g.span(y, CX - half, CX, "m");
  }

  // Heavy brow ridge (angry, angled down toward the centre).
  for (let x = CX - 40; x <= CX; x++) {
    const y = 50 + Math.round((CX - x) * 0.18);
    g.fillRect(x, y - 4, 1, 7, "d");
  }

  // --- Eye: angry glowing slit set under the brow.
  g.ellipse(CX - 24, 60, 11, 7, "k"); // socket
  // Slanted glowing eye.
  for (let i = 0; i < 14; i++) {
    const ex = CX - 33 + i;
    const ey = 60 + Math.round(i * 0.45);
    g.fillRect(ex, ey - 2, 1, 4, "e");
    g.px(ex, ey, "E");
  }
  g.px(CX - 20, 60, "E");

  // --- Nose / snout: nostril slit low-centre.
  g.fillRect(CX - 6, 78, 4, 10, "d");
  g.px(CX - 4, 86, "k");

  // --- Snarling mouth: wide, jagged, with fangs top and bottom.
  for (let y = 92; y <= 104; y++) {
    const half = 30 - (y - 92);
    g.span(y, CX - half, CX, "k");
  }
  // Upper fangs (point down).
  for (let fi = 0; fi < 5; fi++) {
    const fx = CX - 28 + fi * 6;
    const len = 4 + (fi % 2) * 2;
    for (let j = 0; j < len; j++) {
      g.hLine(fx - (len - j) / 2, fx + (len - j) / 2, 92 + j, "w");
    }
    g.px(fx, 92 + len, "W");
  }
  // Lower fangs (point up).
  for (let fi = 0; fi < 4; fi++) {
    const fx = CX - 25 + fi * 6;
    const len = 3 + (fi % 2) * 2;
    for (let j = 0; j < len; j++) {
      g.hLine(fx - (len - j) / 2, fx + (len - j) / 2, 104 - j, "w");
    }
  }

  // --- Shading: lighter cheekbone, darker edges.
  for (let y = 30; y <= 116; y++) {
    let min = -1;
    for (let x = 0; x <= CX; x++) if (g.get(x, y) === "m") { if (min < 0) min = x; }
    if (min < 0) continue;
    g.px(min, y, "r");
    if (min + 1 <= CX) g.px(min + 1, y, "r");
  }
  g.ellipse(CX - 26, 74, 6, 5, "l"); // cheekbone highlight

  // --- Glowing veins on the brow/cheek.
  g.thickLine(CX - 10, 36, CX - 22, 48, 0, "g");
  g.thickLine(CX - 22, 48, CX - 18, 56, 0, "g");
  g.thickLine(CX - 30, 70, CX - 36, 82, 0, "g");

  g.mirror();
  g.outline("o");
  const palette: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(PAL)) palette[k] = "#" + (PAL[k] & 0xffffff).toString(16).padStart(6, "0");
  return renderGridToTexture(scene, key, g.toRows(), palette);
}

export const DEMON_FACE_SIZE = { w: W, h: H };
