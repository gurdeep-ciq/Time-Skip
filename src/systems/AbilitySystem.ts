import { ABILITIES } from "../config";
import { GameState } from "./GameState";

type AbilityKey = "orbShot" | "timeStop" | "heal";

/** Clamp an index to a stat table and return the scaled value at the upgrade level. */
function lvl<T>(table: T[], level: number): T {
  return table[Math.min(level, table.length - 1)];
}

/**
 * AbilitySystem — resolves the *current* numbers for each ability given its
 * upgrade level in GameState, and tracks cooldowns. One instance per GameScene
 * so cooldowns reset between runs.
 */
export class AbilitySystem {
  /** ability -> game-clock timestamp it becomes usable again. */
  private readyAt: Record<AbilityKey, number> = {
    orbShot: 0,
    timeStop: 0,
    heal: 0,
  };

  isUnlocked(key: AbilityKey): boolean {
    return GameState.data.abilities[key].unlocked;
  }

  private level(key: AbilityKey): number {
    return GameState.data.abilities[key].level;
  }

  canUse(key: AbilityKey, now: number): boolean {
    return this.isUnlocked(key) && now >= this.readyAt[key];
  }

  /** Returns 0..1 cooldown progress (1 = ready) for HUD display. */
  cooldownProgress(key: AbilityKey, now: number, cooldownMs: number): number {
    if (cooldownMs <= 0) return 1;
    const remaining = this.readyAt[key] - now;
    return remaining <= 0 ? 1 : 1 - remaining / cooldownMs;
  }

  // --- Orb shot ---------------------------------------------------------
  orbStats() {
    const l = this.level("orbShot");
    const o = ABILITIES.orbShot;
    return {
      damage: lvl(o.damage, l),
      cooldownMs: lvl(o.cooldownMs, l),
      speed: o.speed,
      lifespanMs: o.lifespanMs,
      radius: o.radius,
    };
  }
  triggerOrb(now: number): void {
    this.readyAt.orbShot = now + this.orbStats().cooldownMs;
  }

  // --- Time stop --------------------------------------------------------
  timeStopStats() {
    const l = this.level("timeStop");
    const t = ABILITIES.timeStop;
    return { durationMs: lvl(t.durationMs, l), cooldownMs: lvl(t.cooldownMs, l) };
  }
  triggerTimeStop(now: number): void {
    // Cooldown starts when time-stop *ends*, set by the caller via setReadyAt.
    this.readyAt.timeStop = now + this.timeStopStats().cooldownMs;
  }

  // --- Heal -------------------------------------------------------------
  healStats() {
    const l = this.level("heal");
    const h = ABILITIES.heal;
    return {
      amount: lvl(h.amount, l),
      demonBarSpike: lvl(h.demonBarSpike, l),
      cooldownMs: lvl(h.cooldownMs, l),
    };
  }
  triggerHeal(now: number): void {
    this.readyAt.heal = now + this.healStats().cooldownMs;
  }
}
