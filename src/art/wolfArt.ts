import Phaser from "phaser";
import { PixelGrid } from "./PixelGrid";
import { renderGridToTexture } from "./pixelArt";

/**
 * The forest wolf — a dark-furred demon minion with glowing red eyes. Built
 * procedurally as a side-facing quadruped with idle / run / attack / death
 * frames. Faces RIGHT; the Enemy entity flips X by movement direction.
 */

const W = 60;
const H = 40;
const GROUND = 37;

const PAL: Record<string, number> = {
  o: 0x0a0a0c, // outline
  "1": 0x24272f, // fur dark
  "2": 0x343845, // fur mid
  "3": 0x474e5d, // fur light (back highlight)
  b: 0x1c1f26, // belly / underside
  e: 0xff5a3a, // eye glow (demon)
  w: 0xe9dcc2, // teeth
  m: 0x140206, // open mouth
  n: 0x14141a, // nose
};

interface WolfParams {
  dy?: number; // body bob
  headDy?: number; // head dip (attack)
  headDx?: number; // head thrust forward (lunge)
  tail?: number; // tail tip vertical offset
  mouth?: boolean; // open jaw + teeth
  // foot x positions: [frontNear, frontFar, backNear, backFar]
  feet: [number, number, number, number];
  feetY?: [number, number, number, number];
  dead?: number; // 0..1 collapse amount
}

function drawWolf(p: WolfParams): string[] {
  const g = new PixelGrid(W, H);

  if (p.dead && p.dead > 0) {
    // Collapsed: body lying low, legs splayed, eye dimmed.
    const cy = GROUND - 5 + Math.round(p.dead * 3);
    g.ellipse(28, cy, 17, 5, "2");
    g.ellipse(28, cy + 2, 15, 3, "b");
    g.ellipse(44, cy + 1, 7, 4, "2"); // head down
    g.fillRect(49, cy + 1, 6, 3, "2"); // snout on ground
    g.px(54, cy + 2, "n");
    // splayed legs
    g.thickLine(20, cy + 2, 14, GROUND + 1, 2, "1");
    g.thickLine(36, cy + 2, 42, GROUND + 1, 2, "1");
    g.px(45, cy, "e"); // faint eye
    g.thickLine(12, cy, 3, cy + 4, 2, "2"); // tail down
    g.outline("o");
    return g.toRows();
  }

  const cy = GROUND - 11 + (p.dy ?? 0);
  const headX = 45 + (p.headDx ?? 0);
  const headY = cy - 2 + (p.headDy ?? 0);

  // Tail (drawn first, behind).
  g.thickLine(13, cy - 1, 4, cy - 8 + (p.tail ?? 0), 3, "2");
  g.px(4, cy - 8 + (p.tail ?? 0), "1");

  // Far legs (behind body) — darker.
  drawLeg(g, 37, cy + 5, p.feet[1], (p.feetY?.[1] ?? GROUND), "1");
  drawLeg(g, 17, cy + 5, p.feet[3], (p.feetY?.[3] ?? GROUND), "1");

  // Body.
  g.ellipse(27, cy, 16, 9, "2");
  g.ellipse(27, cy + 3, 14, 5, "b"); // underside
  // Back highlight.
  for (let x = 14; x <= 40; x++) g.px(x, cy - 8 + Math.round(Math.sin((x - 14) * 0.2) * 0.5), "3");

  // Near legs (in front) — mid tone.
  drawLeg(g, 39, cy + 5, p.feet[0], (p.feetY?.[0] ?? GROUND), "2");
  drawLeg(g, 19, cy + 5, p.feet[2], (p.feetY?.[2] ?? GROUND), "2");

  // Neck + head.
  g.thickLine(38, cy - 3, headX - 2, headY, 5, "2");
  g.ellipse(headX, headY, 8, 7, "2");
  // Ears.
  g.fillRect(headX - 5, headY - 9, 3, 5, "1");
  g.fillRect(headX, headY - 9, 3, 5, "1");
  // Snout.
  g.fillRect(headX + 5, headY + 1, 8, 4, "2");
  g.px(headX + 12, headY + 1, "n");
  g.px(headX + 12, headY + 2, "n");
  // Eye (glowing).
  g.px(headX + 2, headY - 1, "e");
  g.px(headX + 3, headY - 1, "e");
  g.px(headX + 2, headY, "e");

  // Open maw with fangs (attack).
  if (p.mouth) {
    g.fillRect(headX + 5, headY + 5, 9, 4, "m");
    g.px(headX + 6, headY + 5, "w");
    g.px(headX + 9, headY + 5, "w");
    g.px(headX + 12, headY + 5, "w");
    g.px(headX + 7, headY + 8, "w");
    g.px(headX + 10, headY + 8, "w");
  }

  g.outline("o");
  return g.toRows();
}

function drawLeg(g: PixelGrid, hipX: number, hipY: number, footX: number, footY: number, ch: string): void {
  const kneeX = Math.round((hipX + footX) / 2);
  const kneeY = Math.round((hipY + footY) / 2);
  g.thickLine(hipX, hipY, kneeX, kneeY, 2, ch);
  g.thickLine(kneeX, kneeY, footX, footY, 2, ch);
  g.fillRect(footX - 2, footY - 1, 5, 2, ch); // paw
}

const css = (): Record<string, string | null> => {
  const out: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(PAL)) out[k] = "#" + (PAL[k] & 0xffffff).toString(16).padStart(6, "0");
  return out;
};

/** Render all wolf frames. Returns the frame-key lists by animation. */
export function renderWolf(scene: Phaser.Scene, base: string): Record<string, string[]> {
  const frames: WolfParams[] = [];
  const make = (key: string, p: WolfParams) => {
    renderGridToTexture(scene, key, drawWolf(p), css());
    frames.push(p);
  };

  // Idle: gentle breathing + tail flick.
  make(`${base}_idle0`, { feet: [38, 36, 18, 16], tail: 0, dy: 0 });
  make(`${base}_idle1`, { feet: [38, 36, 18, 16], tail: -2, dy: -1 });

  // Run: 4-frame gallop (legs gather then extend, body bobs).
  make(`${base}_run0`, { feet: [44, 40, 22, 14], dy: 1, tail: -2 });
  make(`${base}_run1`, { feet: [34, 30, 14, 10], dy: -2, tail: -3 });
  make(`${base}_run2`, { feet: [40, 46, 12, 20], dy: 1, tail: -2 });
  make(`${base}_run3`, { feet: [30, 36, 18, 24], dy: -2, tail: -1 });

  // Attack: crouch, lunge with open maw.
  make(`${base}_atk0`, { feet: [36, 34, 20, 18], headDy: 2, dy: 1, tail: 2 });
  make(`${base}_atk1`, { feet: [42, 40, 16, 14], headDy: 4, headDx: 4, dy: 0, mouth: true });
  make(`${base}_atk2`, { feet: [40, 38, 18, 16], headDy: 1, headDx: 2, dy: 0, mouth: true });

  // Death: collapse.
  make(`${base}_die0`, { feet: [38, 36, 18, 16], dead: 0.3, dy: 2 });
  make(`${base}_die1`, { feet: [38, 36, 18, 16], dead: 0.7 });
  make(`${base}_die2`, { feet: [38, 36, 18, 16], dead: 1 });

  return {
    idle: [`${base}_idle0`, `${base}_idle1`],
    run: [`${base}_run0`, `${base}_run1`, `${base}_run2`, `${base}_run3`],
    attack: [`${base}_atk0`, `${base}_atk1`, `${base}_atk2`],
    death: [`${base}_die0`, `${base}_die1`, `${base}_die2`],
  };
}

export const WOLF_SIZE = { w: W, h: H };
