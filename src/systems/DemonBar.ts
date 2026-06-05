import { DEMON_BAR } from "../config";
import { GameState } from "./GameState";

/**
 * DemonBar — the central tension mechanic.
 *
 * Fills steadily over time. Fragments delivered to the old man slow the fill.
 * The heal ability will spike it. When it reaches max, the player dies.
 * Crucially, time-stop does NOT pause the bar — freezing the world still
 * costs you against the demon.
 */
export class DemonBar {
  value = 0;
  /** Set true when the bar hits max; GameScene watches this to kill the player. */
  full = false;

  /** Idle recovery: the bar steadily decays when no demon power is in use. */
  update(dtSeconds: number): void {
    this.value = Math.max(0, this.value - DEMON_BAR.decayPerSec * dtSeconds);
  }

  /** Using a demon power raises corruption. Fragments lessen how much it rises. */
  addCorruption(amount: number): void {
    this.value = Math.min(DEMON_BAR.max, this.value + amount * (1 - GameState.fragmentFillReduction()));
    if (this.value >= DEMON_BAR.max) this.full = true;
  }

  /** Backwards-compatible alias (heal etc. push the bar up by a flat chunk). */
  spike(amount: number): void {
    this.addCorruption(amount);
  }

  /** 0..1 — drives the demon-face overlay alpha. */
  ratio(): number {
    return this.value / DEMON_BAR.max;
  }

  reset(): void {
    this.value = 0;
    this.full = false;
  }
}
