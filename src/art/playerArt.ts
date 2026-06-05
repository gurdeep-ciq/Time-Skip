import Phaser from "phaser";
import { PixelGrid } from "./PixelGrid";
import { renderGridToTexture, toCss, lerpColor } from "./pixelArt";

/**
 * The player: a hooded demon-hunter. Authored once at full form; `formLevel`
 * (0 = pure shadow, 1 = fully realised) darkens the palette toward a silhouette
 * so the character gains form as demon fragments are collected.
 *
 * Animations (side-scroller):
 *   idle0/idle1            — front view, subtle breathing bob (standing still)
 *   run0..run3             — side profile run cycle: arm swing, leg stride, body bob
 *   jump / fall            — side profile airborne poses
 * The Player entity flips X for leftward facing.
 */

const PAL: Record<string, number> = {
  o: 0x070610, // outline
  "1": 0x1b212c, // cloak — deepest fold
  "2": 0x2a3340, // cloak — dark
  "3": 0x39455a, // cloak — mid (base)
  "4": 0x4b5a73, // cloak — light
  "5": 0x607694, // cloak — highlight
  f: 0x0c0c15, // hood interior shadow
  e: 0x8ff8e7, // eye glow
  k: 0xb9824f, // skin — mid
  j: 0x875733, // skin — shadow
  l: 0xd8aa78, // skin — light
  u: 0x6c4a2c, // leather tunic — mid
  v: 0x4a3120, // leather — dark
  w: 0x8c6238, // leather — light / stitching
  b: 0x2c1d12, // belt
  m: 0xcaa85f, // buckle / metal
  p: 0x3c281a, // pouch
  r: 0x2c2738, // trousers
  t: 0x17101c, // boot — dark
  T: 0x2e2333, // boot — light
  g: 0x57e7d0, // arcane teal glow
};

const W = 88;
const H = 132;
const CX = 44;

export type PlayerPose = "idle0" | "idle1" | "run0" | "run1" | "run2" | "run3" | "jump" | "fall";
export const RUN_FRAMES: PlayerPose[] = ["run0", "run1", "run2", "run3"];
export const IDLE_FRAMES: PlayerPose[] = ["idle0", "idle1"];
const ALL_POSES: PlayerPose[] = ["idle0", "idle1", "run0", "run1", "run2", "run3", "jump", "fall"];

/** Stable texture key for a pose. */
export const poseKey = (pose: PlayerPose): string => `pl_${pose}`;

/** Fragments collected → form level (0 shadow, 1 full). Full form at 6 fragments. */
export function fragmentsToForm(fragments: number): number {
  return Phaser.Math.Clamp(fragments / 6, 0, 1);
}

/** (Re)render all player pose textures at a form level. Keys stay stable so any
 *  existing sprites/animations pick up the new pixels automatically. */
export function buildPlayerTextures(scene: Phaser.Scene, formLevel: number): void {
  for (const pose of ALL_POSES) renderPlayerForm(scene, formLevel, poseKey(pose), pose);
}

const gridCache: Partial<Record<PlayerPose, string[]>> = {};

// ---- Shared helpers ---------------------------------------------------

function shadeCloak(g: PixelGrid): void {
  for (let y = 0; y < H; y++) {
    let min = -1;
    let max = -1;
    for (let x = 0; x < W; x++) {
      if (g.get(x, y) === "3") {
        if (min < 0) min = x;
        max = x;
      }
    }
    if (min < 0) continue;
    for (let x = min; x <= max; x++) {
      if (g.get(x, y) !== "3") continue;
      const d = x - min;
      const e = max - x;
      if (d <= 2) g.px(x, y, "5");
      else if (d <= 6) g.px(x, y, "4");
      else if (e <= 1) g.px(x, y, "1");
      else if (e <= 5) g.px(x, y, "2");
    }
  }
}

/** A detailed gloved hand centred at (cx, cy); fingers point toward `dir` (+1 = right). */
function drawHand(g: PixelGrid, cx: number, cy: number, dir: 1 | -1): void {
  const s = dir > 0 ? 1 : -1;
  // Wrist wrap / cuff with a strap accent.
  g.fillRect(cx - 4, cy - 5, 8, 3, "v");
  g.px(dir > 0 ? cx - 4 : cx + 3, cy - 4, "b");
  // Palm (back of glove) with a knuckle shadow line and palm shading.
  g.fillRect(cx - 4, cy - 2, 8, 6, "k");
  g.hLine(cx - 4, cx + 3, cy - 2, "j");
  g.px(cx - 4, cy + 3, "j");
  g.px(cx + 3, cy + 3, "j");
  // Three separated fingers (gaps between them get outlined → reads as digits).
  const fx = dir > 0 ? cx + 4 : cx - 4;
  const tip = fx + s;
  for (const fy of [cy - 1, cy + 1, cy + 3]) {
    g.px(fx, fy, "k");
    g.px(tip, fy, "l");
  }
  // Thumb on the inner/upper side.
  g.px(dir > 0 ? cx - 4 : cx + 3, cy - 3, "k");
  g.px(dir > 0 ? cx - 5 : cx + 4, cy - 2, "l");
}

/** A leg from hip to foot, with a knee bend and a boot. */
function drawLeg(g: PixelGrid, hipX: number, hipY: number, footX: number, footY: number): void {
  const kneeX = Math.round((hipX + footX) / 2);
  const kneeY = Math.round((hipY + footY) / 2);
  g.thickLine(hipX, hipY, kneeX, kneeY, 3, "r");
  g.thickLine(kneeX, kneeY, footX, footY - 5, 3, "r");
  g.fillRect(footX - 5, footY - 5, 14, 6, "t");
  g.hLine(footX - 5, footX + 8, footY - 5, "T");
  g.hLine(footX - 5, footX + 6, footY, "1");
}

// ---- Front (idle) with a breathing offset -----------------------------

function buildFront(breath: number): string[] {
  const g = new PixelGrid(W, H);
  const b = breath; // upper-body vertical offset

  const hwAt = (y: number): number => {
    const k: [number, number][] = [
      [52, 23],
      [64, 22],
      [82, 21],
      [98, 24],
      [120, 30],
      [124, 28],
    ];
    if (y <= k[0][0]) return k[0][1];
    if (y >= k[k.length - 1][0]) return k[k.length - 1][1];
    for (let i = 0; i < k.length - 1; i++) {
      const [y0, w0] = k[i];
      const [y1, w1] = k[i + 1];
      if (y >= y0 && y <= y1) return Math.round(w0 + (w1 - w0) * ((y - y0) / (y1 - y0)));
    }
    return k[0][1];
  };

  for (let y = 52; y <= 124; y++) g.span(y, CX - hwAt(y), CX + hwAt(y), "3");
  g.ellipse(CX, 30 + b, 23, 25, "3");
  g.ellipse(CX, 10 + b, 6, 9, "3");
  g.ellipse(CX - 19, 55 + b, 13, 11, "3");
  g.ellipse(CX + 19, 55 + b, 13, 11, "3");

  // Arms emerge from the robe, forearms forward to the gloved hands.
  g.thickLine(CX - 20, 60 + b, CX - 24, 84 + b, 4, "3");
  g.thickLine(CX - 24, 84 + b, CX - 15, 100 + b, 3, "3");
  g.thickLine(CX + 20, 60 + b, CX + 24, 84 + b, 4, "3");
  g.thickLine(CX + 24, 84 + b, CX + 15, 100 + b, 3, "3");

  shadeCloak(g);

  g.fillRect(CX - 18, 96 + b, 7, 5, "k");
  g.fillRect(CX + 12, 96 + b, 7, 5, "k");
  drawHand(g, CX - 15, 104 + b, -1);
  drawHand(g, CX + 15, 104 + b, 1);

  for (let y = 66; y <= 122; y++) {
    if (y % 9 !== 0) {
      if (g.get(CX - 7, y) !== ".") g.px(CX - 7, y, "2");
      if (g.get(CX + 9, y) !== ".") g.px(CX + 9, y, "2");
    }
  }

  // Hood opening + face.
  g.ellipse(CX, 34 + b, 14, 16, "f");
  g.ellipse(CX, 44 + b, 9, 9, "k");
  g.fillRect(CX - 11, 28 + b, 22, 13, "f");
  g.vLine(CX, 41 + b, 47 + b, "l");
  g.px(CX - 1, 46 + b, "l");
  g.ellipse(CX - 6, 47 + b, 2, 2, "j");
  g.ellipse(CX + 6, 47 + b, 2, 2, "j");
  g.hLine(CX - 4, CX + 4, 50 + b, "j");
  g.fillRect(CX - 7, 39 + b, 4, 3, "e");
  g.fillRect(CX + 4, 39 + b, 4, 3, "e");
  g.hLine(CX - 8, CX + 8, 37 + b, "f");

  // Leather tunic V + arcane rune.
  for (let y = 52; y <= 80; y++) {
    const half = Math.round(((y - 52) / 28) * 10);
    if (half <= 0) continue;
    g.span(y + b, CX - half, CX + half, "u");
    g.px(CX - half, y + b, "v");
    g.px(CX + half, y + b, "v");
    if (y % 5 === 0) {
      g.px(CX - half + 1, y + b, "w");
      g.px(CX + half - 1, y + b, "w");
    }
  }
  g.vLine(CX, 52 + b, 80 + b, "v");
  g.vLine(CX + 1, 52 + b, 80 + b, "v");
  g.px(CX, 66 + b, "g");
  g.px(CX - 1, 67 + b, "g");
  g.px(CX + 1, 67 + b, "g");
  g.px(CX, 68 + b, "g");
  g.px(CX, 70 + b, "g");

  // Belt + buckle + pouch (fixed — only the upper body breathes).
  for (let y = 84; y <= 90; y++) g.span(y, CX - hwAt(y) + 1, CX + hwAt(y) - 1, "b");
  g.fillRect(CX - 4, 85, 8, 5, "m");
  g.fillRect(CX + 12, 88, 8, 11, "p");
  g.fillRect(CX + 12, 88, 8, 2, "b");

  // Trousers + boots.
  g.fillRect(CX - 13, 116, 11, 10, "r");
  g.fillRect(CX + 2, 116, 11, 10, "r");
  g.fillRect(CX - 14, 124, 13, 8, "t");
  g.fillRect(CX + 1, 124, 14, 8, "t");
  g.hLine(CX - 14, CX - 2, 124, "T");
  g.hLine(CX + 1, CX + 14, 124, "T");
  g.hLine(CX - 14, CX - 4, 131, "1");
  g.hLine(CX + 1, CX + 12, 131, "1");

  g.outline("o");
  return g.toRows();
}

// ---- Side profile (run / jump / fall) ---------------------------------

interface SideSpec {
  dy: number; // body bob offset
  footA: [number, number]; // front (near) leg foot, x relative to CX
  footB: [number, number]; // back leg foot
  hand: [number, number]; // near hand position, x relative to CX
  capeTip?: number; // extra horizontal sway of the cape tip
}

function buildSide(spec: SideSpec): string[] {
  const g = new PixelGrid(W, H);
  const dy = spec.dy;
  const hipY = 106 + dy;
  const cape = spec.capeTip ?? 0;

  // Back leg (drawn behind the torso).
  drawLeg(g, CX - 3, hipY, CX + spec.footB[0], spec.footB[1]);

  // Torso + cape (mid-cloak), short enough that the legs show and move.
  const hemY = 110 + dy;
  for (let y = 52 + dy; y <= hemY; y++) {
    const t = (y - (52 + dy)) / (hemY - (52 + dy) + 1);
    const front = CX + 12;
    const back = Math.round(CX - 9 - t * 14);
    g.span(y, back, front, "3");
  }
  g.thickLine(CX - 20, hemY - 8, CX - 26 + cape, hemY + 12, 4, "3"); // cape tip

  // Hood (head bobs with the body).
  g.ellipse(CX - 2, 30 + dy, 18, 22, "3");
  g.ellipse(CX - 13, 13 + dy, 6, 9, "3");
  g.ellipse(CX - 15, 26 + dy, 7, 9, "3");

  // Near arm sleeve toward the hand.
  const shX = CX + 5;
  const shY = 58 + dy;
  const hx = CX + spec.hand[0];
  const hy = spec.hand[1];
  g.thickLine(shX, shY, Math.round((shX + hx) / 2), Math.round((shY + hy) / 2), 4, "3");
  g.thickLine(Math.round((shX + hx) / 2), Math.round((shY + hy) / 2), hx, hy - 5, 3, "3");

  shadeCloak(g);

  // Front leg (over the torso).
  drawLeg(g, CX + 1, hipY, CX + spec.footA[0], spec.footA[1]);

  // Face (front of hood): skin, nose, one glowing eye.
  g.ellipse(CX + 6, 40 + dy, 8, 10, "f");
  g.ellipse(CX + 8, 44 + dy, 7, 8, "k");
  g.fillRect(CX + 1, 30 + dy, 16, 11, "f");
  g.px(CX + 15, 42 + dy, "l");
  g.px(CX + 15, 43 + dy, "k");
  g.px(CX + 14, 41 + dy, "l");
  g.fillRect(CX + 6, 39 + dy, 4, 3, "e");
  g.hLine(CX + 4, CX + 13, 37 + dy, "f");
  g.hLine(CX + 7, CX + 13, 49 + dy, "j");

  // Belt.
  for (let y = 84 + dy; y <= 90 + dy; y++) g.span(y, CX - 8, CX + 12, "b");
  g.fillRect(CX + 2, 85 + dy, 7, 5, "m");

  // Arcane rune.
  g.px(CX + 6, 66 + dy, "g");
  g.px(CX + 7, 67 + dy, "g");
  g.px(CX + 6, 68 + dy, "g");

  // Forearm skin + the detailed hand.
  g.fillRect(hx - 3, hy - 7, 6, 6, "k");
  drawHand(g, hx, hy, 1);

  g.outline("o");
  return g.toRows();
}

const SIDE_SPECS: Record<string, SideSpec> = {
  // Run cycle — contacts bob low (dy +2), passes bob high (dy -3); hand swings
  // forward then back; the two legs swap which is leading.
  run0: { dy: 2, footA: [14, 124], footB: [-13, 124], hand: [-4, 96], capeTip: 2 },
  run1: { dy: -3, footA: [7, 117], footB: [-3, 124], hand: [12, 84], capeTip: -1 },
  run2: { dy: 2, footA: [-12, 124], footB: [14, 124], hand: [20, 84], capeTip: 2 },
  run3: { dy: -3, footA: [-3, 124], footB: [6, 117], hand: [4, 92], capeTip: -1 },
  // Airborne.
  jump: { dy: -2, footA: [7, 112], footB: [-6, 116], hand: [14, 66], capeTip: -6 },
  fall: { dy: 1, footA: [9, 127], footB: [-8, 128], hand: [22, 92], capeTip: -8 },
};

function gridFor(pose: PlayerPose): string[] {
  if (gridCache[pose]) return gridCache[pose]!;
  let rows: string[];
  if (pose === "idle0") rows = buildFront(0);
  else if (pose === "idle1") rows = buildFront(-1);
  else rows = buildSide(SIDE_SPECS[pose]);
  gridCache[pose] = rows;
  return rows;
}

/** Render the player at a given form level + pose into a texture. */
export function renderPlayerForm(scene: Phaser.Scene, formLevel: number, key: string, pose: PlayerPose = "idle0"): string {
  const f = Phaser.Math.Clamp(formLevel, 0, 1);
  const shadow = 0x0b0a16;
  const palette: Record<string, string | null> = { ".": null };
  for (const ch of Object.keys(PAL)) {
    const trueCol = PAL[ch];
    if (ch === "e") palette[ch] = toCss(lerpColor(0xc9fff4, 0x8ff8e7, f));
    else if (ch === "g") palette[ch] = toCss(lerpColor(0x2bbfa9, 0x6cf0d8, f));
    else if (ch === "o") palette[ch] = toCss(lerpColor(0x2f8f86, 0x070610, f));
    else palette[ch] = toCss(lerpColor(lerpColor(trueCol, shadow, 0.9), trueCol, f));
  }
  return renderGridToTexture(scene, key, gridFor(pose), palette);
}

export const PLAYER_ART_SIZE = { w: W, h: H };
