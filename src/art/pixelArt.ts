import Phaser from "phaser";

/** #rrggbb for a 0xRRGGBB number. */
export function toCss(n: number): string {
  return "#" + n.toString(16).padStart(6, "0");
}

/** Linear blend between two 0xRRGGBB colours; t=0 → a, t=1 → b. */
export function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff,
    ag = (a >> 8) & 0xff,
    ab = a & 0xff;
  const br = (b >> 16) & 0xff,
    bg = (b >> 8) & 0xff,
    bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

/**
 * Render a char-matrix sprite into a crisp CanvasTexture (1 cell = 1 texel).
 * `palette` maps each char to a css colour, or null/absent for transparent.
 * Display the result scaled up with nearest-neighbour for the pixel look.
 */
export function renderGridToTexture(
  scene: Phaser.Scene,
  key: string,
  rows: string[],
  palette: Record<string, string | null>
): string {
  const w = rows[0].length;
  const h = rows.length;
  // Reuse the existing canvas when possible so animation frames that reference
  // this key stay valid (removing + recreating would null out their frames).
  let tex: Phaser.Textures.CanvasTexture | null = null;
  if (scene.textures.exists(key)) {
    const existing = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
    if (existing && existing.width === w && existing.height === h && typeof existing.getContext === "function") {
      tex = existing;
    } else {
      scene.textures.remove(key);
    }
  }
  if (!tex) tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const col = palette[row[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  tex.refresh();
  return key;
}
