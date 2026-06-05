/**
 * PixelGrid — a tiny char-matrix drawing surface for authoring pixel-art sprites
 * in code. Each cell holds a single palette character ('.' = transparent).
 * Build a sprite with the drawing ops, then `toRows()` for the renderer.
 */
export class PixelGrid {
  readonly w: number;
  readonly h: number;
  private cells: string[][];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.cells = Array.from({ length: h }, () => Array.from({ length: w }, () => "."));
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.w && y >= 0 && y < this.h;
  }

  get(x: number, y: number): string {
    return this.inBounds(x, y) ? this.cells[y][x] : ".";
  }

  px(x: number, y: number, ch: string): void {
    if (this.inBounds(x, y)) this.cells[y][x] = ch;
  }

  hLine(x0: number, x1: number, y: number, ch: string): void {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.px(x, y, ch);
  }

  vLine(x: number, y0: number, y1: number, ch: string): void {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) this.px(x, y, ch);
  }

  fillRect(x: number, y: number, w: number, h: number, ch: string): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, ch);
  }

  /** Filled triangle through the three points. */
  triangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, ch: string): void {
    const minX = Math.min(ax, bx, cx);
    const maxX = Math.max(ax, bx, cx);
    const minY = Math.min(ay, by, cy);
    const maxY = Math.max(ay, by, cy);
    const sign = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) =>
      (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d1 = sign(x, y, ax, ay, bx, by);
        const d2 = sign(x, y, bx, by, cx, cy);
        const d3 = sign(x, y, cx, cy, ax, ay);
        const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
        const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
        if (!(hasNeg && hasPos)) this.px(x, y, ch);
      }
    }
  }

  /** Filled ellipse centred at (cx, cy) with radii rx, ry. */
  ellipse(cx: number, cy: number, rx: number, ry: number, ch: string): void {
    for (let y = -ry; y <= ry; y++) {
      for (let x = -rx; x <= rx; x++) {
        if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1.02) this.px(cx + x, cy + y, ch);
      }
    }
  }

  /** Horizontal span fill on row y from x0..x1 inclusive. */
  span(y: number, x0: number, x1: number, ch: string): void {
    this.hLine(x0, x1, y, ch);
  }

  /** A thick line from (x0,y0) to (x1,y1); `half` is the half-thickness. */
  thickLine(x0: number, y0: number, x1: number, y1: number, half: number, ch: string): void {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = Math.round(x0 + (x1 - x0) * t);
      const cy = Math.round(y0 + (y1 - y0) * t);
      for (let yy = -half; yy <= half; yy++) for (let xx = -half; xx <= half; xx++) this.px(cx + xx, cy + yy, ch);
    }
  }

  /** Replace one char with another only where it currently matches `from`. */
  replaceWhere(x: number, y: number, w: number, h: number, from: string, to: string): void {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) if (this.get(xx, yy) === from) this.px(xx, yy, to);
  }

  /**
   * Wrap the silhouette in an outline: every transparent cell 4-adjacent to a
   * non-transparent, non-outline cell becomes `ch`. Gives a crisp pixel edge.
   */
  outline(ch: string): void {
    const toMark: [number, number][] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== ".") continue;
        const n = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)];
        if (n.some((c) => c !== "." && c !== ch)) toMark.push([x, y]);
      }
    }
    for (const [x, y] of toMark) this.px(x, y, ch);
  }

  /** Mirror the left half onto the right (for symmetric sprites like faces). */
  mirror(): void {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < Math.floor(this.w / 2); x++) {
        this.cells[y][this.w - 1 - x] = this.cells[y][x];
      }
    }
  }

  toRows(): string[] {
    return this.cells.map((row) => row.join(""));
  }
}
