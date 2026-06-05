import Phaser from "phaser";
import { PixelGrid } from "./PixelGrid";
import { renderGridToTexture } from "./pixelArt";

/**
 * Environment art — generated pixel textures for the background, terrain and
 * props, in the same hand-shaded pixel style as the player. Trees come as two
 * frames so the canopy can sway.
 */

const GROUND = {
  grass: 0x3a6b3f,
  grassHi: 0x4f8a4f,
  grassLo: 0x2c5232,
  dirt: 0x4a382a,
  dirtHi: 0x5b4633,
  dirtLo: 0x35281d,
  rock: 0x3a3340,
};

const TREE = {
  bark: 0x4a3324,
  barkHi: 0x5d4230,
  barkLo: 0x32221655 & 0xffffff,
  leaf: 0x2f5d3a,
  leafHi: 0x3f7a4c,
  leafLo: 0x214428,
  glow: 0x57e7d0,
};

/** Layered dusk-into-night sky with a blood moon and stars (full screen, fixed). */
export function renderSky(scene: Phaser.Scene, key: string, w: number, h: number): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#140a1e");
  grad.addColorStop(0.45, "#241430");
  grad.addColorStop(0.75, "#3a2238");
  grad.addColorStop(1, "#4a2a32");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stars (deterministic scatter).
  let seed = 1337;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  ctx.fillStyle = "#cfc6e6";
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rnd() * w);
    const y = Math.floor(rnd() * h * 0.6);
    const s = rnd() > 0.85 ? 2 : 1;
    ctx.globalAlpha = 0.4 + rnd() * 0.6;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;

  // Blood moon with a soft halo.
  const mx = w * 0.78;
  const my = h * 0.24;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
  halo.addColorStop(0, "rgba(220,90,90,0.5)");
  halo.addColorStop(1, "rgba(220,90,90,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 90, my - 90, 180, 180);
  ctx.fillStyle = "#c64a4a";
  ctx.beginPath();
  ctx.arc(mx, my, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b03e3e";
  ctx.beginPath();
  ctx.arc(mx + 10, my - 6, 30, 0, Math.PI * 2);
  ctx.fill();
  tex.refresh();
}

/** A parallax silhouette band of jagged dead trees / ruins (transparent above). */
export function renderRuins(scene: Phaser.Scene, key: string, w: number, h: number): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  let seed = 99;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  // Rolling base.
  ctx.fillStyle = "#1c1426";
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const y = h * 0.55 + Math.sin(x * 0.01) * 22 + rnd() * 14;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  // Dead trees / broken spires.
  ctx.strokeStyle = "#160f1f";
  ctx.fillStyle = "#160f1f";
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(rnd() * w);
    const baseY = h * 0.6 + rnd() * 20;
    const ht = 40 + rnd() * 70;
    ctx.lineWidth = 3 + rnd() * 3;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + (rnd() - 0.5) * 14, baseY - ht);
    ctx.stroke();
    // a couple of bare branches
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, baseY - ht * 0.6);
    ctx.lineTo(x + 12, baseY - ht * 0.7);
    ctx.moveTo(x, baseY - ht * 0.45);
    ctx.lineTo(x - 12, baseY - ht * 0.55);
    ctx.stroke();
  }
  tex.refresh();
}

/** A tileable terrain tile (grassy top, textured dirt body). */
export function renderGroundTile(scene: Phaser.Scene, key: string, size = 32): void {
  const g = new PixelGrid(size, size);
  const pal: Record<string, number> = {
    g: GROUND.grass,
    h: GROUND.grassHi,
    l: GROUND.grassLo,
    d: GROUND.dirt,
    H: GROUND.dirtHi,
    L: GROUND.dirtLo,
    r: GROUND.rock,
  };
  g.fillRect(0, 0, size, size, "d"); // dirt body
  // dirt speckle
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < size * 2; i++) {
    const x = Math.floor(rnd() * size);
    const y = 6 + Math.floor(rnd() * (size - 6));
    g.px(x, y, rnd() > 0.5 ? "H" : "L");
  }
  for (let i = 0; i < 5; i++) g.px(Math.floor(rnd() * size), 8 + Math.floor(rnd() * (size - 10)), "r");
  // grass cap
  g.fillRect(0, 0, size, 6, "g");
  g.hLine(0, size - 1, 0, "h");
  for (let x = 0; x < size; x += 2) g.px(x, 1, "h");
  g.hLine(0, size - 1, 6, "l");
  // a few grass blades dripping down
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(rnd() * size);
    g.vLine(x, 6, 6 + 1 + Math.floor(rnd() * 3), "g");
  }
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** A small floating-platform tile (grass + dirt slab). */
export function renderPlatformTile(scene: Phaser.Scene, key: string, size = 24): void {
  const g = new PixelGrid(size, size);
  const pal: Record<string, number> = { g: GROUND.grass, h: GROUND.grassHi, d: GROUND.dirt, L: GROUND.dirtLo };
  g.fillRect(0, 0, size, size, "d");
  for (let y = 5; y < size; y += 3) g.hLine(0, size - 1, y, "L");
  g.fillRect(0, 0, size, 5, "g");
  g.hLine(0, size - 1, 0, "h");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** Four-frame tree: trunk, branches and leaf clusters that sway in a flowy loop. */
export function renderTree(scene: Phaser.Scene, keyBase: string): string[] {
  const pal: Record<string, number> = {
    b: TREE.bark,
    B: TREE.barkHi,
    o: 0x130b08,
    f: TREE.leaf,
    F: TREE.leafHi,
    d: TREE.leafLo,
    g: TREE.glow,
  };
  const W = 124;
  const H = 174;
  const cx = 58;
  const FRAMES = 4;
  const keys: string[] = [];

  // Branches: base on the trunk, tip out in the canopy. Higher tips sway more.
  const branches: { bx: number; by: number; tx: number; ty: number; r: number }[] = [
    { bx: cx - 5, by: 118, tx: cx - 38, ty: 84, r: 20 },
    { bx: cx + 5, by: 124, tx: cx + 40, ty: 92, r: 19 },
    { bx: cx - 4, by: 92, tx: cx - 32, ty: 52, r: 18 },
    { bx: cx + 4, by: 98, tx: cx + 32, ty: 58, r: 17 },
    { bx: cx, by: 86, tx: cx, ty: 40, r: 22 },
  ];

  for (let frame = 0; frame < FRAMES; frame++) {
    const sway = Math.sin((frame / FRAMES) * Math.PI * 2); // -1..1, cyclic
    const g = new PixelGrid(W, H);

    // Trunk.
    for (let y = 96; y < H - 4; y++) {
      const lean = Math.round(Math.sin(y * 0.03) * 2);
      g.fillRect(cx - 8 + lean, y, 16, 1, "b");
      g.px(cx - 8 + lean, y, "B");
      if (y % 7 === 0) g.px(cx + 3 + lean, y, "o");
    }
    g.fillRect(cx - 16, H - 8, 34, 6, "b"); // root flare
    g.px(cx - 16, H - 8, "B");

    // Branches (tips bend with sway, more for higher branches).
    for (const br of branches) {
      const lift = (H - br.ty) / H; // higher → larger
      const tx = Math.round(br.tx + sway * 6 * lift);
      const ty = Math.round(br.ty + Math.abs(sway) * 2);
      const midx = Math.round((br.bx + tx) / 2);
      const midy = Math.round((br.by + ty) / 2);
      g.thickLine(br.bx, br.by, midx, midy, 3, "b");
      g.thickLine(midx, midy, tx, ty, 2, "b");
      g.px(midx, midy, "B");
      // Leaf cluster at the tip.
      g.ellipse(tx, ty, br.r, Math.round(br.r * 0.85), "f");
    }
    // Knit clusters together with a central canopy.
    g.ellipse(cx + Math.round(sway * 3), 70, 30, 24, "f");

    // Shade + highlight the canopy.
    for (let y = 0; y < 120; y++) {
      let min = -1;
      let max = -1;
      for (let x = 0; x < W; x++) if (g.get(x, y) === "f") { if (min < 0) min = x; max = x; }
      if (min < 0) continue;
      for (let x = min; x <= max; x++) {
        if (g.get(x, y) !== "f") continue;
        if (x - min <= 3 || y <= 8) g.px(x, y, "F");
        else if (max - x <= 3) g.px(x, y, "d");
      }
    }
    // Faint arcane motes drifting in the leaves.
    g.px(cx - 10 + Math.round(sway * 4), 60, "g");
    g.px(cx + 16 + Math.round(sway * 3), 80, "g");

    g.outline("o");
    const key = `${keyBase}${frame}`;
    renderGridToTexture(scene, key, g.toRows(), css(pal));
    keys.push(key);
  }
  return keys;
}

/** The player's energy orb — a glowing demon-fire sphere. Light-toned so it can
 *  be tinted toward red as the shot charges. */
export function renderOrb(scene: Phaser.Scene, key: string): void {
  const g = new PixelGrid(20, 20);
  const pal: Record<string, number> = {
    a: 0xff9a3a, // outer glow (orange)
    b: 0xffc24a, // mid
    c: 0xffe680, // inner
    d: 0xfff4c8, // hot
    w: 0xffffff, // core / highlight
  };
  g.ellipse(10, 10, 9, 9, "a");
  g.ellipse(10, 10, 7, 7, "b");
  g.ellipse(10, 10, 5, 5, "c");
  g.ellipse(10, 10, 3, 3, "d");
  g.ellipse(10, 10, 1, 1, "w");
  g.px(7, 7, "w"); // specular highlight
  g.px(8, 7, "d");
  g.px(7, 8, "d");
  // A faint swirl of energy.
  g.px(13, 11, "d");
  g.px(12, 13, "c");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** Forest sky: a deep misty-green gradient with a pale moon and a few stars. */
export function renderForestSky(scene: Phaser.Scene, key: string, w: number, h: number): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#0c141a");
  grad.addColorStop(0.5, "#152019");
  grad.addColorStop(1, "#1d2a1c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  let seed = 555;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  ctx.fillStyle = "#bcd0c8";
  for (let i = 0; i < 60; i++) {
    ctx.globalAlpha = 0.3 + rnd() * 0.5;
    ctx.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h * 0.5), 1, 1);
  }
  ctx.globalAlpha = 1;
  // Pale moon with mist halo.
  const mx = w * 0.22;
  const my = h * 0.2;
  const halo = ctx.createRadialGradient(mx, my, 6, mx, my, 80);
  halo.addColorStop(0, "rgba(190,210,180,0.45)");
  halo.addColorStop(1, "rgba(190,210,180,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 80, my - 80, 160, 160);
  ctx.fillStyle = "#cdd9c2";
  ctx.beginPath();
  ctx.arc(mx, my, 26, 0, Math.PI * 2);
  ctx.fill();
  // Mist bands.
  ctx.fillStyle = "rgba(120,150,120,0.06)";
  for (let i = 0; i < 5; i++) ctx.fillRect(0, h * 0.45 + i * 16, w, 8);
  tex.refresh();
}

/** A parallax band of layered forest tree silhouettes (transparent above). */
export function renderForestTrees(scene: Phaser.Scene, key: string, w: number, h: number, shade: number): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  let seed = 313;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const col = "#" + (shade & 0xffffff).toString(16).padStart(6, "0");
  ctx.fillStyle = col;
  // Ground fill.
  ctx.fillRect(0, h * 0.7, w, h * 0.3);
  // Conifer / leafy tree silhouettes of varied height.
  for (let x = -10; x < w + 10; x += 26 + Math.floor(rnd() * 16)) {
    const baseY = h * 0.74 + rnd() * 10;
    const th = 70 + rnd() * 90;
    const tw = 18 + rnd() * 14;
    // trunk
    ctx.fillRect(x - 2, baseY - th * 0.4, 4, th * 0.4);
    // layered canopy triangles (pine-ish)
    for (let l = 0; l < 3; l++) {
      const ly = baseY - th * (0.35 + l * 0.22);
      const lw = tw * (1 - l * 0.22);
      ctx.beginPath();
      ctx.moveTo(x, ly - th * 0.28);
      ctx.lineTo(x - lw, ly);
      ctx.lineTo(x + lw, ly);
      ctx.closePath();
      ctx.fill();
    }
  }
  tex.refresh();
}

/** A tileable row of hazard spikes (sit on a surface, tips up). */
export function renderSpikes(scene: Phaser.Scene, key: string): void {
  const g = new PixelGrid(16, 18);
  const pal: Record<string, number> = { o: 0x131318, m: 0x565d6b, M: 0x848da0, b: 0x2a2e36 };
  g.fillRect(0, 14, 16, 4, "b"); // base
  g.triangle(0, 16, 7, 16, 3, 0, "m"); // spike 1
  g.triangle(8, 16, 15, 16, 12, 2, "m"); // spike 2
  g.thickLine(3, 1, 1, 15, 0, "M"); // edge highlights
  g.thickLine(12, 3, 10, 15, 0, "M");
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** The time portal — a swirling rift the player jumps into to finish a level. */
export function renderPortal(scene: Phaser.Scene, key: string): void {
  const W = 72;
  const H = 108;
  const g = new PixelGrid(W, H);
  const cx = 36;
  const cy = 54;
  const pal: Record<string, number> = {
    o: 0x140826,
    a: 0x3a1c6e, // outer rift
    b: 0x5a3ab0, // mid
    c: 0x8a6ff0, // inner
    t: 0x57e7d0, // teal swirl
    w: 0xeae0ff, // bright core
  };
  // Concentric oval rift.
  g.ellipse(cx, cy, 30, 50, "a");
  g.ellipse(cx, cy, 23, 40, "b");
  g.ellipse(cx, cy, 15, 28, "c");
  g.ellipse(cx, cy, 7, 16, "w");
  // Swirl arcs (teal) spiralling toward the centre.
  for (let i = 0; i < 70; i++) {
    const ang = i * 0.5;
    const rad = i * 0.42;
    const x = Math.round(cx + Math.cos(ang) * rad * 0.6);
    const y = Math.round(cy + Math.sin(ang) * rad);
    if (g.get(x, y) !== ".") g.px(x, y, i % 5 === 0 ? "t" : g.get(x, y));
  }
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** A glowing demon-blood pickup that drops from slain enemies. */
export function renderBloodDrop(scene: Phaser.Scene, key: string): void {
  const g = new PixelGrid(14, 14);
  const pal: Record<string, number> = { o: 0x3a0410, d: 0xb01530, D: 0xe23a52, h: 0xff8a98, g: 0x57e7d0 };
  g.ellipse(7, 8, 5, 5, "d");
  g.ellipse(7, 8, 3, 3, "D");
  g.px(5, 6, "h");
  g.px(6, 6, "h");
  g.px(7, 4, "d"); // little top point (droplet)
  g.px(10, 10, "g"); // arcane fleck
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** A small drifting leaf for particle effects. */
export function renderLeaf(scene: Phaser.Scene, key: string): void {
  const g = new PixelGrid(8, 10);
  const pal: Record<string, number> = { f: TREE.leaf, F: TREE.leafHi, o: 0x16301c };
  g.ellipse(4, 5, 3, 4, "f");
  g.vLine(4, 2, 8, "F"); // vein
  g.px(3, 3, "F");
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** Two-frame foreground bush with a subtle sway. */
export function renderBush(scene: Phaser.Scene, keyBase: string): string[] {
  const pal: Record<string, number> = {
    f: 0x274a2c,
    F: 0x356b3c,
    d: 0x183420,
    o: 0x0c1c12,
    g: 0x2f5d3a,
  };
  const W = 80;
  const H = 48;
  const keys: string[] = [];
  for (let frame = 0; frame < 2; frame++) {
    const g = new PixelGrid(W, H);
    const s = frame === 0 ? 0 : 2; // subtle top sway
    const blobs: [number, number, number][] = [
      [18, 34, 15],
      [40, 30 - s, 18],
      [60, 34, 15],
      [30, 26 + s, 12],
      [50, 28 - s, 12],
    ];
    for (const [bx, by, r] of blobs) g.ellipse(bx, by, r, Math.round(r * 0.85), "f");
    g.fillRect(0, 40, W, 8, "f"); // base
    for (let y = 0; y < H; y++) {
      let min = -1;
      let max = -1;
      for (let x = 0; x < W; x++) if (g.get(x, y) === "f") { if (min < 0) min = x; max = x; }
      if (min < 0) continue;
      for (let x = min; x <= max; x++) {
        if (g.get(x, y) !== "f") continue;
        if (y <= 16 || x - min <= 2) g.px(x, y, "F");
        else if (y >= 38) g.px(x, y, "d");
      }
    }
    g.outline("o");
    const key = `${keyBase}${frame}`;
    renderGridToTexture(scene, key, g.toRows(), css(pal));
    keys.push(key);
  }
  return keys;
}

/** A detailed wooden crate with metal brackets and faint glowing cracks. */
export function renderCrate(scene: Phaser.Scene, key: string): void {
  const S = 40;
  const g = new PixelGrid(S, S);
  const pal: Record<string, number> = {
    o: 0x1a0f08,
    w: 0x7a532f, // plank
    W: 0x95683b, // plank light
    d: 0x553820, // plank dark / gap
    m: 0x6b6f7a, // metal bracket
    M: 0x8d92a0, // metal light
    n: 0x2a2d34, // nail
    g: 0x57e7d0, // glowing crack (fragment within)
  };
  g.fillRect(0, 0, S, S, "w");
  // Vertical planks with gaps + grain.
  for (let x = 4; x < S; x += 9) g.vLine(x, 1, S - 2, "d");
  for (let x = 0; x < S; x += 9) g.vLine(x + 1, 1, S - 2, "W");
  for (let y = 6; y < S; y += 7) for (let x = 2; x < S; x += 5) g.px(x, y, "d");
  // Outer frame.
  g.fillRect(0, 0, S, 3, "W");
  g.fillRect(0, S - 3, S, 3, "d");
  // Diagonal brace.
  g.thickLine(3, S - 4, S - 4, 3, 1, "W");
  g.thickLine(3, 3, S - 4, S - 4, 1, "d");
  // Metal corner brackets + nails.
  for (const [cx, cy] of [
    [0, 0],
    [S - 8, 0],
    [0, S - 8],
    [S - 8, S - 8],
  ] as [number, number][]) {
    g.fillRect(cx, cy, 8, 8, "m");
    g.px(cx + 1, cy + 1, "M");
    g.px(cx + 6, cy + 1, "n");
    g.px(cx + 1, cy + 6, "n");
  }
  // Faint glowing cracks hinting the fragment inside.
  g.px(20, 14, "g");
  g.px(21, 16, "g");
  g.px(19, 18, "g");
  g.px(22, 20, "g");
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** A grass tuft decoration. */
export function renderGrassTuft(scene: Phaser.Scene, key: string): void {
  const g = new PixelGrid(18, 12);
  const pal: Record<string, number> = { g: GROUND.grass, h: GROUND.grassHi, o: 0x18331c };
  for (const [x, hgt] of [
    [3, 8],
    [6, 11],
    [9, 9],
    [12, 11],
    [15, 7],
  ] as [number, number][]) {
    g.vLine(x, 12 - hgt, 11, "g");
    g.px(x, 12 - hgt, "h");
  }
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

function css(pal: Record<string, number>): Record<string, string | null> {
  const out: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(pal)) out[k] = "#" + (pal[k] & 0xffffff).toString(16).padStart(6, "0");
  return out;
}
