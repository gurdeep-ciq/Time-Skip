import Phaser from "phaser";
import type { Player } from "./Player";
import type { TimeStopController } from "../systems/TimeStopController";
import { ART } from "../art/register";

export interface BossContext {
  player: Player;
  timeStop: TimeStopController;
  /** The far wall of the arena (opposite the tree) — anti-camp spikes start here. */
  arenaLeftX: number;
  spawnEnemyShot: (x: number, y: number, tx: number, ty: number, speed: number, damage: number, tex: string) => void;
  spawnSpikeWave: (fromX: number, toX: number, y: number) => void;
  onDefeated: (x: number, y: number) => void;
}

const SCALE = 1.9;
const MAX_HP = 630; // 15 × the 42 max-charge orb damage

/**
 * Elder Tree — the Level 1 boss. Stationary, screen-tall. Spits thorns across
 * the arena, swings a branch if you get close, and (if you camp far away too
 * long) erupts ground spikes from the far wall to herd you back in.
 */
export class ElderTree extends Phaser.Physics.Arcade.Sprite {
  private ctx: BossContext;
  hp = MAX_HP;
  readonly maxHp = MAX_HP;
  private dead = false;
  private frozenPaused = false;

  private thornTimer = 1200;
  private swingPhase: "none" | "windup" | "active" = "none";
  private swingT = 0;
  private swingCd = 0;
  private campT = 0;
  private campCd = 0;
  private swingZone?: Phaser.GameObjects.Rectangle;

  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene, x: number, y: number, ctx: BossContext) {
    super(scene, x, y, `${ART.elderTree}_idle0`);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.ctx = ctx;
    this.setOrigin(0.5, 1);
    this.setScale(SCALE);
    this.setDepth(-8);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    // Hittable trunk/face region.
    this.body.setSize(78, 230);
    this.body.setOffset((132 - 78) / 2, 18);
    this.play("elder-idle");
    ctx.timeStop.register(this.body);
  }

  /** The mouth, where thorns are spat from. */
  private mouth(): { x: number; y: number } {
    return { x: this.x, y: this.y - this.displayHeight * 0.46 };
  }

  tick(dt: number): void {
    if (this.dead) return;
    if (this.ctx.timeStop.active) {
      if (!this.frozenPaused) {
        this.anims.pause();
        this.frozenPaused = true;
      }
      return;
    }
    if (this.frozenPaused) {
      this.anims.resume();
      this.frozenPaused = false;
    }

    const ms = dt * 1000;
    const p = this.ctx.player;
    const dx = Math.abs(p.x - this.x);

    // --- Thornshot ---
    this.thornTimer -= ms;
    if (this.thornTimer <= 0) {
      this.thornTimer = 2200;
      this.roar();
      const m = this.mouth();
      const t = ART.thorn;
      this.ctx.spawnEnemyShot(m.x, m.y, p.x, p.y, 300, 14, t);
      this.ctx.spawnEnemyShot(m.x, m.y, p.x, p.y - 80, 300, 14, t);
    }

    // --- Branch swing (close) ---
    this.swingCd -= ms;
    if (this.swingPhase === "none" && dx < 210 && this.swingCd <= 0) {
      this.swingPhase = "windup";
      this.swingT = 0;
      this.showSwingTelegraph();
    } else if (this.swingPhase === "windup") {
      this.swingT += ms;
      if (this.swingT >= 420) {
        this.swingPhase = "active";
        this.swingT = 0;
        this.doSwing();
      }
    } else if (this.swingPhase === "active") {
      this.swingT += ms;
      if (this.swingT >= 220) {
        this.swingPhase = "none";
        this.swingCd = 2200;
        this.swingZone?.destroy();
        this.swingZone = undefined;
      }
    }

    // --- Anti-camp spikes (far + timed) ---
    this.campCd -= ms;
    if (dx > 380) this.campT += ms;
    else this.campT = 0;
    if (this.campT > 4000 && this.campCd <= 0) {
      this.campT = 0;
      this.campCd = 6000;
      // Erupt from the far wall (opposite the tree) toward mid-arena.
      const fromX = this.ctx.arenaLeftX + 40;
      const toX = Math.round((this.ctx.arenaLeftX + this.x) / 2);
      this.ctx.spawnSpikeWave(fromX, toX, this.y);
    }
  }

  private roar(): void {
    if (this.dead) return;
    this.anims.stop();
    this.setTexture(`${ART.elderTree}_roar`);
    this.scene.time.delayedCall(350, () => {
      if (this.active && !this.dead) this.play("elder-idle");
    });
  }

  private showSwingTelegraph(): void {
    const zx = this.x - 110;
    const zy = this.y - 60;
    this.swingZone = this.scene.add
      .rectangle(zx, zy, 220, 120, 0xff3b30, 0.18)
      .setOrigin(1, 0.5)
      .setDepth(20);
    this.scene.tweens.add({ targets: this.swingZone, alpha: 0.4, duration: 200, yoyo: true, repeat: 1 });
  }

  private doSwing(): void {
    // Active damage in the swing zone in front of the trunk.
    const p = this.ctx.player;
    const left = this.x - 230;
    if (p.x >= left && p.x <= this.x && p.y >= this.y - 130 && !p.isInvulnerable(this.scene.time.now)) {
      p.takeDamage(22, this.scene.time.now);
      const dir = p.x < this.x ? -1 : 1;
      p.setVelocity(260 * dir, -220);
    }
    if (this.swingZone) this.swingZone.setFillStyle(0xff5a3a, 0.5);
  }

  takeDamage(amount: number): void {
    if (this.dead) return;
    this.hp = Math.max(0, this.hp - amount);
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      if (this.active && !this.dead) this.clearTint();
    });
    if (this.hp <= 0) this.die();
  }

  private die(): void {
    this.dead = true;
    this.anims.stop();
    this.swingZone?.destroy();
    this.ctx.timeStop.unregister(this.body);
    this.setTexture(`${ART.elderTree}_idle0`);
    this.scene.tweens.add({ targets: this, alpha: 0.2, angle: -4, duration: 1100, ease: "Sine.In" });
    this.scene.cameras.main.shake(500, 0.01);
    this.scene.time.delayedCall(1100, () => {
      this.ctx.onDefeated(this.x, this.y - 60);
      this.destroy();
    });
  }

  isDead(): boolean {
    return this.dead;
  }
}
