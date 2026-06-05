import Phaser from "phaser";
import { PixelGrid } from "./PixelGrid";
import { renderGridToTexture } from "./pixelArt";

/**
 * NPC sprites — front-facing, two-frame breathing idles. Generated in the same
 * pixel style as the player. Each returns [frame0Key, frame1Key].
 */

const W = 48;
const H = 66;
const CX = 24;

function css(pal: Record<string, number>): Record<string, string | null> {
  const out: Record<string, string | null> = { ".": null };
  for (const k of Object.keys(pal)) out[k] = "#" + (pal[k] & 0xffffff).toString(16).padStart(6, "0");
  return out;
}

/** The old man: hunched, green robe, long white beard, glowing staff. */
export function renderOldMan(scene: Phaser.Scene, keyBase: string): [string, string] {
  const pal: Record<string, number> = {
    o: 0x0a0a0f,
    r: 0x4a7350, // robe mid
    R: 0x5d8a62, // robe light
    d: 0x35563b, // robe dark
    s: 0xd2a878, // skin
    j: 0xa97e54, // skin shadow
    w: 0xe6e2ea, // beard/hair white
    W: 0xbfb9c6, // beard shadow
    b: 0x5a3b22, // staff wood
    g: 0x6cf0d8, // staff glow
    m: 0xc9a85f, // trim
  };
  const keys: string[] = [];
  for (let f = 0; f < 2; f++) {
    const b = f === 0 ? 0 : -1; // breathing
    const g = new PixelGrid(W, H);
    // Robe body (wide, hunched).
    for (let y = 26 + b; y <= 60; y++) {
      const half = Math.round(10 + ((y - (26 + b)) / 34) * 8);
      g.span(y, CX - half, CX + half, "r");
    }
    // Hood/shoulders.
    g.ellipse(CX, 24 + b, 12, 8, "r");
    // Head + face.
    g.ellipse(CX, 16 + b, 8, 8, "s");
    g.fillRect(CX - 8, 8 + b, 16, 6, "r"); // hood brim over forehead
    g.px(CX - 3, 16 + b, "o"); // eyes
    g.px(CX + 3, 16 + b, "o");
    g.hLine(CX - 5, CX - 2, 14 + b, "W"); // bushy brows
    g.hLine(CX + 2, CX + 5, 14 + b, "W");
    // Long beard.
    for (let y = 19 + b; y <= 34 + b; y++) {
      const half = Math.round(7 - ((y - (19 + b)) / 15) * 4);
      g.span(y, CX - half, CX + half, "w");
    }
    g.px(CX, 22 + b, "j"); // mouth hint under beard edge
    // Robe shading + trim.
    for (let y = 26 + b; y <= 60; y++) {
      let min = -1;
      let max = -1;
      for (let x = 0; x < W; x++) if (g.get(x, y) === "r") { if (min < 0) min = x; max = x; }
      if (min < 0) continue;
      g.px(min, y, "d");
      g.px(min + 1, y, "R");
      g.px(max, y, "d");
    }
    g.hLine(CX - 4, CX + 4, 40, "m"); // sash
    // Arms + hands.
    g.fillRect(CX - 16, 30 + b, 5, 16, "r");
    g.fillRect(CX + 11, 30 + b, 5, 14, "r");
    g.fillRect(CX + 12, 44 + b, 5, 4, "s"); // hand on staff
    // Staff with glowing tip.
    g.vLine(CX + 17, 14 + b, 62, "b");
    g.vLine(CX + 18, 14 + b, 62, "b");
    g.ellipse(CX + 17, 12 + b, 3, 3, "g");
    g.outline("o");
    const key = `${keyBase}${f}`;
    renderGridToTexture(scene, key, g.toRows(), css(pal));
    keys.push(key);
  }
  return [keys[0], keys[1]];
}

/** The old woman: hunched, maroon shawl, grey bun. */
export function renderOldWoman(scene: Phaser.Scene, keyBase: string): [string, string] {
  const pal: Record<string, number> = {
    o: 0x0a0a0f,
    r: 0x7a2f3a, // shawl mid
    R: 0x944150, // shawl light
    d: 0x5a2230, // shawl dark
    s: 0xd6ad84, // skin
    j: 0xad8260, // skin shadow
    h: 0xc6c0d0, // grey hair
    H: 0xe2dde8, // hair light
    m: 0xcaa85f, // trim
  };
  const keys: string[] = [];
  for (let f = 0; f < 2; f++) {
    const b = f === 0 ? 0 : -1;
    const g = new PixelGrid(W, H);
    // Robe/shawl body (hunched, wide at the base).
    for (let y = 28 + b; y <= 60; y++) {
      const half = Math.round(9 + ((y - (28 + b)) / 32) * 9);
      g.span(y, CX - half, CX + half, "r");
    }
    // Shawl draped over the shoulders.
    g.triangle(CX, 24 + b, CX - 16, 40 + b, CX + 16, 40 + b, "d");
    // Head + hair.
    g.ellipse(CX, 17 + b, 8, 8, "s");
    g.ellipse(CX, 11 + b, 9, 6, "h"); // hair over the brow
    g.fillRect(CX - 9, 8 + b, 18, 5, "h");
    g.ellipse(CX, 7 + b, 4, 3, "h"); // bun
    g.px(CX - 1, 7 + b, "H");
    // Face.
    g.px(CX - 3, 17 + b, "o");
    g.px(CX + 3, 17 + b, "o");
    g.hLine(CX - 2, CX + 2, 21 + b, "j"); // gentle smile
    g.px(CX, 19 + b, "j"); // nose
    // Shawl shading + trim.
    for (let y = 28 + b; y <= 60; y++) {
      let min = -1;
      let max = -1;
      for (let x = 0; x < W; x++) if (g.get(x, y) === "r") { if (min < 0) min = x; max = x; }
      if (min < 0) continue;
      g.px(min, y, "d");
      g.px(min + 1, y, "R");
      g.px(max, y, "d");
    }
    g.hLine(CX - 5, CX + 5, 42, "m");
    g.outline("o");
    const key = `${keyBase}${f}`;
    renderGridToTexture(scene, key, g.toRows(), css(pal));
    keys.push(key);
  }
  return [keys[0], keys[1]];
}

/** The wanderer: a grey hooded traveller (no arcane glow). */
export function renderWanderer(scene: Phaser.Scene, keyBase: string): [string, string] {
  const pal: Record<string, number> = {
    o: 0x0a0a0f,
    c: 0x6b6f7a, // cloak mid
    C: 0x868b98, // cloak light
    d: 0x4c505a, // cloak dark
    f: 0x14141a, // hood shadow
    s: 0xc79a6c, // skin
    e: 0x2a2a30, // eyes (no glow)
    p: 0x7a5a3a, // pack
  };
  const keys: string[] = [];
  for (let fr = 0; fr < 2; fr++) {
    const b = fr === 0 ? 0 : -1;
    const g = new PixelGrid(W, H);
    for (let y = 24 + b; y <= 60; y++) {
      const half = Math.round(9 + ((y - (24 + b)) / 36) * 8);
      g.span(y, CX - half, CX + half, "c");
    }
    g.ellipse(CX, 18 + b, 12, 14, "c"); // hood
    g.ellipse(CX, 4 + b, 4, 6, "c"); // hood point
    g.ellipse(CX, 20 + b, 7, 8, "f"); // hood opening
    g.ellipse(CX, 24 + b, 5, 5, "s"); // face
    g.fillRect(CX - 6, 14 + b, 12, 8, "f"); // brow shadow
    g.px(CX - 2, 22 + b, "e");
    g.px(CX + 2, 22 + b, "e");
    // Backpack peeking over the shoulder.
    g.fillRect(CX + 8, 28 + b, 8, 12, "p");
    // Shading.
    for (let y = 18 + b; y <= 60; y++) {
      let min = -1;
      let max = -1;
      for (let x = 0; x < W; x++) if (g.get(x, y) === "c") { if (min < 0) min = x; max = x; }
      if (min < 0) continue;
      g.px(min, y, "C");
      g.px(max, y, "d");
    }
    g.outline("o");
    const key = `${keyBase}${fr}`;
    renderGridToTexture(scene, key, g.toRows(), css(pal));
    keys.push(key);
  }
  return [keys[0], keys[1]];
}

export const NPC_ART_SIZE = { w: W, h: H };

// ---- Dialogue portraits (head-and-shoulders close-ups) ----------------
const PW = 52;
const PH = 60;
const PCX = 26;

/** Old man portrait: hooded head, big white beard. */
export function renderOldManPortrait(scene: Phaser.Scene, key: string): void {
  const pal: Record<string, number> = {
    o: 0x0a0a0f,
    r: 0x4a7350,
    R: 0x5d8a62,
    d: 0x35563b,
    s: 0xd2a878,
    j: 0xa97e54,
    w: 0xe6e2ea,
    W: 0xbfb9c6,
    m: 0xc9a85f,
  };
  const g = new PixelGrid(PW, PH);
  // Shoulders / robe.
  for (let y = 44; y < PH; y++) g.span(y, PCX - 18 - (y - 44), PCX + 18 + (y - 44), "r");
  g.hLine(PCX - 5, PCX + 5, 46, "m"); // collar trim
  // Head + hood.
  g.ellipse(PCX, 24, 14, 15, "s"); // face
  g.ellipse(PCX, 13, 16, 11, "r"); // hood over the brow
  g.fillRect(PCX - 16, 6, 32, 8, "r");
  // Eyes + brows.
  g.fillRect(PCX - 6, 22, 3, 2, "o");
  g.fillRect(PCX + 3, 22, 3, 2, "o");
  g.hLine(PCX - 8, PCX - 3, 20, "W");
  g.hLine(PCX + 3, PCX + 8, 20, "W");
  // Big beard.
  for (let y = 27; y <= 52; y++) {
    const half = Math.round(12 - ((y - 27) / 25) * 7);
    g.span(y, PCX - half, PCX + half, "w");
  }
  g.px(PCX, 30, "j"); // nose under beard line
  // Beard shading.
  for (let y = 27; y <= 52; y++) {
    let min = -1;
    for (let x = 0; x <= PW; x++) if (g.get(x, y) === "w") { if (min < 0) min = x; }
    if (min >= 0) g.px(min, y, "W");
  }
  g.px(PCX - 13, 14, "R"); // hood highlight
  g.px(PCX - 14, 48, "d"); // robe shadow
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** Old woman portrait: grey-haired head + maroon shawl. */
export function renderOldWomanPortrait(scene: Phaser.Scene, key: string): void {
  const pal: Record<string, number> = {
    o: 0x0a0a0f,
    r: 0x7a2f3a,
    R: 0x944150,
    d: 0x5a2230,
    s: 0xd6ad84,
    j: 0xad8260,
    h: 0xc6c0d0,
    H: 0xe2dde8,
  };
  const g = new PixelGrid(PW, PH);
  for (let y = 42; y < PH; y++) g.span(y, PCX - 18 - (y - 42), PCX + 18 + (y - 42), "r");
  g.triangle(PCX, 36, PCX - 20, 58, PCX + 20, 58, "d"); // shawl drape
  g.ellipse(PCX, 24, 14, 15, "s"); // face
  g.ellipse(PCX, 12, 16, 9, "h"); // hair
  g.fillRect(PCX - 16, 5, 32, 7, "h");
  g.ellipse(PCX, 5, 6, 4, "h"); // bun
  g.px(PCX - 3, 4, "H");
  g.fillRect(PCX - 6, 22, 3, 2, "o"); // eyes
  g.fillRect(PCX + 3, 22, 3, 2, "o");
  g.hLine(PCX - 4, PCX + 4, 30, "j"); // smile
  g.px(PCX, 26, "j"); // nose
  for (let y = 5; y <= 18; y++) {
    let min = -1;
    for (let x = 0; x < PW; x++) if (g.get(x, y) === "h") { if (min < 0) min = x; }
    if (min >= 0) g.px(min + 1, y, "H");
  }
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}

/** Wanderer portrait: grey hooded head, shadowed face. */
export function renderWandererPortrait(scene: Phaser.Scene, key: string): void {
  const pal: Record<string, number> = {
    o: 0x0a0a0f,
    c: 0x6b6f7a,
    C: 0x868b98,
    d: 0x4c505a,
    f: 0x14141a,
    s: 0xc79a6c,
    e: 0x2a2a30,
  };
  const g = new PixelGrid(PW, PH);
  for (let y = 44; y < PH; y++) g.span(y, PCX - 20 - (y - 44), PCX + 20 + (y - 44), "c");
  g.ellipse(PCX, 22, 18, 20, "c"); // hood
  g.ellipse(PCX, 3, 5, 7, "c"); // point
  g.ellipse(PCX, 26, 10, 12, "f"); // hood opening
  g.ellipse(PCX, 32, 7, 7, "s"); // lower face
  g.fillRect(PCX - 9, 14, 18, 12, "f"); // brow shadow
  g.fillRect(PCX - 5, 30, 3, 2, "e");
  g.fillRect(PCX + 3, 30, 3, 2, "e");
  // Hood shading.
  for (let y = 4; y <= 50; y++) {
    let min = -1;
    let max = -1;
    for (let x = 0; x < PW; x++) if (g.get(x, y) === "c") { if (min < 0) min = x; max = x; }
    if (min < 0) continue;
    g.px(min, y, "C");
    g.px(max, y, "d");
  }
  g.outline("o");
  renderGridToTexture(scene, key, g.toRows(), css(pal));
}
