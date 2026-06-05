import Phaser from "phaser";

interface FrozenRecord {
  body: Phaser.Physics.Arcade.Body;
  vx: number;
  vy: number;
  gravity: boolean;
}

/**
 * TimeStopController — freezes registered physics bodies (enemies, enemy
 * projectiles) for a duration. Anything the player controls is NOT registered,
 * so the player keeps moving. The demon bar is deliberately advanced elsewhere
 * regardless of this state — stopping time still costs you against the demon.
 *
 * Enemies should check `active` to skip their AI while frozen, and call
 * `register(body)` on spawn / `unregister(body)` on death.
 */
export class TimeStopController {
  active = false;
  /** True while held open (right-click); ends only when released. */
  private held = false;
  private endsAt = 0;
  private bodies = new Set<Phaser.Physics.Arcade.Body>();
  private frozen: FrozenRecord[] = [];
  /** Called when time resumes, so callers can drop the screen overlay. */
  onEnd?: () => void;

  register(body: Phaser.Physics.Arcade.Body): void {
    this.bodies.add(body);
    // If we're freezing right now, lock the newcomer too.
    if (this.active) this.freezeBody(body);
  }

  unregister(body: Phaser.Physics.Arcade.Body): void {
    this.bodies.delete(body);
    this.frozen = this.frozen.filter((f) => f.body !== body);
  }

  activate(now: number, durationMs: number): void {
    this.held = false;
    this.active = true;
    this.endsAt = now + durationMs;
    this.frozen = [];
    for (const body of this.bodies) this.freezeBody(body);
  }

  /** Begin a held time-stop (right-click). Lasts until disengage(). */
  engage(): void {
    if (this.active) return;
    this.active = true;
    this.held = true;
    this.endsAt = Infinity;
    this.frozen = [];
    for (const body of this.bodies) this.freezeBody(body);
  }

  /** Release a held time-stop. */
  disengage(): void {
    if (this.active && this.held) this.deactivate();
  }

  private freezeBody(body: Phaser.Physics.Arcade.Body): void {
    this.frozen.push({
      body,
      vx: body.velocity.x,
      vy: body.velocity.y,
      gravity: body.allowGravity,
    });
    body.setVelocity(0, 0);
    body.setAllowGravity(false);
    body.moves = false;
  }

  update(now: number): void {
    if (this.active && now >= this.endsAt) this.deactivate();
  }

  private deactivate(): void {
    this.active = false;
    this.held = false;
    for (const f of this.frozen) {
      if (!f.body) continue;
      f.body.moves = true;
      f.body.setAllowGravity(f.gravity);
      f.body.setVelocity(f.vx, f.vy);
    }
    this.frozen = [];
    this.onEnd?.();
  }

  remainingMs(now: number): number {
    return this.active ? Math.max(0, this.endsAt - now) : 0;
  }
}
