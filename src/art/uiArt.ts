import Phaser from "phaser";
import { PixelGrid } from "./PixelGrid";
import { renderGridToTexture } from "./pixelArt";

/** HUD icons + ability emblems, generated as small pixel sprites (transparent bg). */

function css(pal: Record<string, number>): Record<string, string | null> {
  const out: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(pal)) out[k] = "#" + (pal[k] & 0xffffff).toString(16).padStart(6, "0");
  return out;
}

function fromRows(scene: Phaser.Scene, key: string, rows: string[], pal: Record<string, number>): void {
  renderGridToTexture(scene, key, rows, css(pal));
}

// Each glyph is a 16x16 (or 18x18) sprite. '.' transparent.
export function renderUiIcons(scene: Phaser.Scene): void {
  // Demon skull (demon bar).
  fromRows(
    scene,
    "ui_skull",
    [
      "..H......H..",
      ".HH......HH.",
      ".HwwwwwwwwH.",
      ".wwwwwwwwww.",
      "wwwwwwwwwwww",
      "wweewwwweeww",
      "wweewwwweeww",
      "wwwwwwwwwwww",
      ".wwwwwwwwww.",
      ".ww.w.w.ww..",
      "..w.w.w.w...",
      "...wwwww....",
    ],
    { w: 0xd8d2e0, H: 0x6b1b2a, e: 0x2a0a10 }
  );

  // Heart (health).
  fromRows(
    scene,
    "ui_heart",
    [
      ".rr..rr.",
      "rRRrrRRr",
      "rRRRRRRr",
      "rRRRRRRr",
      ".rRRRRr.",
      "..rRRr..",
      "...rr...",
      "........",
    ],
    { r: 0x8a1f2e, R: 0x57d66a }
  );

  // Blood droplet (currency).
  fromRows(
    scene,
    "ui_blood",
    [
      "...dd...",
      "..dddd..",
      ".dddDdd.",
      "ddddDddd",
      "dddddddd",
      "dddddddd",
      ".dddddd.",
      "..dddd..",
    ],
    { d: 0xc0263e, D: 0xf06a7a }
  );

  // Orb emblem (orb-shot).
  fromRows(
    scene,
    "ui_orb",
    [
      "..gggg..",
      ".gGGGGg.",
      "gGGWWGGg",
      "gGWWWGGg",
      "gGGWGGGg",
      "gGGGGGGg",
      ".gGGGGg.",
      "..gggg..",
    ],
    { g: 0xb9962a, G: 0xffe66d, W: 0xfffbe0 }
  );

  // Hourglass emblem (time-stop).
  fromRows(
    scene,
    "ui_hourglass",
    [
      "wwwwwww",
      "wWWWWWw",
      ".wSSSw.",
      "..wSw..",
      "..wSw..",
      ".wsssw.",
      "wWsssWw",
      "wwwwwww",
    ],
    { w: 0xd7e6f5, W: 0x9fc2e0, S: 0x5aa0d6, s: 0x7fc0ea }
  );

  // Heal emblem (cross).
  fromRows(
    scene,
    "ui_heal",
    [
      "..GG..",
      "..GG..",
      "GGGGGG",
      "GGGGGG",
      "..GG..",
      "..GG..",
    ],
    { G: 0xc9ffd6 }
  );
}

/** A small bordered bar frame texture of arbitrary size (drawn via PixelGrid). */
export function renderBarFrame(scene: Phaser.Scene, key: string, w: number, h: number): void {
  const g = new PixelGrid(w, h);
  g.fillRect(0, 0, w, h, "o"); // border
  g.fillRect(1, 1, w - 2, h - 2, "b"); // inner track
  fromRows(scene, key, g.toRows(), { o: 0x07060c, b: 0x231d2e });
}
