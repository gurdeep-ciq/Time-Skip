import Phaser from "phaser";
import type { EnemyDef } from "../data/enemyDefs";
import type { Player } from "./Player";
import type { TimeStopController } from "../systems/TimeStopController";

export interface EnemyContext {
  player: Player;
  timeStop: TimeStopController;
  /** Spawn a blood pickup at (x, y). */
  dropBlood: (x: number, y: number, amount: number) => void;
  /** Fire an enemy projectile from (x,y) toward (tx,ty). */
  spawnEnemyShot: (x: number, y: number, tx: number, ty: number, speed: number, damage: number, texture: string) => void;
}

type State = "roam" | "chase" | "attack" | "return";
type AttackPhase = "windup" | "strike" | "recover";

/**
 * Enemy — data-driven AI. Ground enemies walk/roam and bite; flying enemies
 * hover, keep their distance and fire projectiles. Both roam near spawn, chase
 * within aggro range, return past deaggro range, freeze under time-stop, react
 * to damage, and drop blood on death.
 */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  private def: EnemyDef;
  private ctx: EnemyContext;
  private hp: number;
  private spawnX: number;
  private spawnY: number;
  private aiState: State = "roam";
  private dead = false;
  private frozenPaused = false;

  private roamDir: 1 | -1 = 1;
  private roamPauseUntil = 0;
  private nextRoamDecision = 0;

  private attackPhase: AttackPhase = "windup";
  private phaseT = 0;
  private staggerUntil = 0;

  private hpBg: Phaser.GameObjects.Rectangle;
  private hpFill: Phaser.GameObjects.Rectangle;

  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene, x: number, y: number, def: EnemyDef, ctx: EnemyContext) {
    super(scene, x, y, `${def.anims}_${def.flying ? "fly0" : "idle0"}`);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.def = def;
    this.ctx = ctx;
    this.hp = def.hp;
    this.spawnX = x;
    this.spawnY = y;
    this.setScale(def.scale);

    const fw = this.width;
    const fh = this.height;
    if (def.flying) {
      this.setOrigin(0.5, 0.5);
      this.body.setAllowGravity(false);
      this.body.setSize(def.bodyW, def.bodyH);
      this.body.setOffset((fw - def.bodyW) / 2, (fh - def.bodyH) / 2);
    } else {
      this.setOrigin(0.5, 1);
      this.body.setSize(def.bodyW, def.bodyH);
      this.body.setOffset((fw - def.bodyW) / 2, fh - def.bodyH - 3);
    }

    if (def.tint !== undefined) this.setTint(def.tint);
    this.play(`${def.anims}-${def.flying ? "fly" : "idle"}`);
    ctx.timeStop.register(this.body);

    this.hpBg = scene.add.rectangle(x, y, 40, 5, 0x07060c).setOrigin(0.5, 1).setDepth(40).setVisible(false);
    this.hpFill = scene.add.rectangle(x, y, 38, 3, 0xff4133).setOrigin(0.5, 1).setDepth(41).setVisible(false);
  }

  private moveAnim(): string {
    return this.def.flying ? `${this.def.anims}-fly` : `${this.def.anims}-run`;
  }

  tick(time: number, dt: number, frozen: boolean): void {
    if (this.dead) {
      this.updateHpBar();
      return;
    }
    if (frozen) {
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
    // Knockback stagger: let the recoil play out before the AI steers again.
    if (time < this.staggerUntil) {
      this.updateHpBar();
      return;
    }

    const p = this.ctx.player;
    const d = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);

    switch (this.aiState) {
      case "roam":
        this.roam(time);
        if (d <= this.def.aggroRange) this.aiState = "chase";
        break;
      case "chase":
        if (d <= this.def.attack.range) this.startAttack(p.x);
        else if (d > this.def.deaggroRange) this.aiState = "return";
        else this.approach(p.x, p.y, this.def.moveSpeed);
        break;
      case "attack":
        this.holdStill();
        this.tickAttack(dt, d);
        break;
      case "return":
        if (d <= this.def.aggroRange) {
          this.aiState = "chase";
        } else if (this.atHome()) {
          this.holdStill();
          this.aiState = "roam";
          this.roamPauseUntil = time + 600;
        } else {
          this.approach(this.spawnX, this.spawnY, this.def.moveSpeed * 0.8);
        }
        break;
    }

    this.updateHpBar();
  }

  private atHome(): boolean {
    return this.def.flying
      ? Phaser.Math.Distance.Between(this.x, this.y, this.spawnX, this.spawnY) < 10
      : Math.abs(this.x - this.spawnX) < 8;
  }

  private holdStill(): void {
    if (this.def.flying) this.setVelocity(0, 0);
    else this.setVelocityX(0);
  }

  private roam(time: number): void {
    if (this.def.flying) {
      // Gentle hover that drifts back toward the spawn point.
      const dx = this.x - this.spawnX;
      const dy = this.y - this.spawnY;
      this.setVelocity(-dx * 0.9 + Math.sin(time / 600) * 40, -dy * 0.9 + Math.cos(time / 480) * 30);
      this.play(this.moveAnim(), true);
      return;
    }
    if (time < this.roamPauseUntil) {
      this.setVelocityX(0);
      this.play(`${this.def.anims}-idle`, true);
      return;
    }
    this.setVelocityX(this.def.moveSpeed * 0.4 * this.roamDir);
    this.setFlipX(this.roamDir < 0);
    this.play(`${this.def.anims}-run`, true);
    if (this.x > this.spawnX + this.def.roamDist) this.roamDir = -1;
    else if (this.x < this.spawnX - this.def.roamDist) this.roamDir = 1;
    if (time > this.nextRoamDecision) {
      this.nextRoamDecision = time + 1400 + Math.random() * 1600;
      if (Math.random() < 0.5) this.roamPauseUntil = time + 700 + Math.random() * 700;
      else this.roamDir = this.roamDir === 1 ? -1 : 1;
    }
  }

  /** Move toward a target — horizontally for ground, in 2D for flyers, while
   *  keeping a flyer at its preferred shooting distance. */
  private approach(tx: number, ty: number, speed: number): void {
    if (this.def.flying) {
      const dist = Phaser.Math.Distance.Between(this.x, this.y, tx, ty);
      const ang = Math.atan2(ty - this.y, tx - this.x);
      // Kite: close in if far, back off if too near, otherwise hover.
      let s = speed;
      if (dist < this.def.attack.range * 0.7) s = -speed * 0.7;
      else if (dist <= this.def.attack.range) s = 0;
      this.setVelocity(Math.cos(ang) * s + Math.sin(this.scene.time.now / 300) * 12, Math.sin(ang) * s);
      this.setFlipX(tx < this.x);
    } else {
      const dir = tx < this.x ? -1 : 1;
      this.setVelocityX(speed * dir);
      this.setFlipX(dir < 0);
    }
    this.play(this.moveAnim(), true);
  }

  private startAttack(px: number): void {
    this.aiState = "attack";
    this.attackPhase = "windup";
    this.phaseT = 0;
    this.holdStill();
    this.setFlipX(px < this.x);
    this.play(`${this.def.anims}-attack`, true);
  }

  private tickAttack(dt: number, d: number): void {
    this.phaseT += dt * 1000;
    const a = this.def.attack;
    const p = this.ctx.player;
    if (this.attackPhase === "windup" && this.phaseT >= a.windupMs) {
      this.attackPhase = "strike";
      this.phaseT = 0;
      this.strike(d);
    } else if (this.attackPhase === "strike" && this.phaseT >= 150) {
      this.attackPhase = "recover";
      this.phaseT = 0;
    } else if (this.attackPhase === "recover" && this.phaseT >= a.recoverMs) {
      if (d <= a.range) this.startAttack(p.x);
      else if (d <= this.def.aggroRange) this.aiState = "chase";
      else this.aiState = "return";
    }
  }

  private strike(d: number): void {
    const a = this.def.attack;
    const p = this.ctx.player;
    if (this.def.ranged) {
      // Fire toward where the player is standing right now.
      this.ctx.spawnEnemyShot(this.x, this.y, p.x, p.y, this.def.ranged.speed, a.damage, this.def.ranged.projectile);
    } else if (d <= a.range + 14 && !p.isInvulnerable(this.scene.time.now)) {
      p.takeDamage(a.damage, this.scene.time.now);
    }
  }

  takeDamage(amount: number): void {
    if (this.dead) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hpBg.setVisible(true);
    this.hpFill.setVisible(true);
    if (this.hp <= 0) {
      this.die();
    } else {
      this.hitReact();
      if (this.aiState === "roam" || this.aiState === "return") this.aiState = "chase"; // aggro on hit
    }
  }

  /** The take-damage animation: white flash, a squash, and a knockback recoil. */
  private hitReact(): void {
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => {
      if (!this.active || this.dead) return;
      if (this.def.tint !== undefined) this.setTint(this.def.tint);
      else this.clearTint();
    });
    this.scene.tweens.add({ targets: this, scaleX: this.def.scale * 1.15, scaleY: this.def.scale * 0.82, duration: 70, yoyo: true });
    const dir = this.x < this.ctx.player.x ? -1 : 1;
    if (this.def.flying) this.setVelocity(150 * dir, -60);
    else this.setVelocityX(170 * dir);
    this.staggerUntil = this.scene.time.now + 160;
  }

  private die(): void {
    this.dead = true;
    this.setVelocity(0, 0);
    if (this.def.flying) this.body.setAllowGravity(true); // bats fall when slain
    this.clearTint();
    this.hpBg.setVisible(false);
    this.hpFill.setVisible(false);
    this.ctx.timeStop.unregister(this.body);
    this.play(`${this.def.anims}-death`);
    this.once("animationcomplete", () => {
      this.ctx.dropBlood(this.x, this.y - 6, this.def.bloodDrop);
      this.hpBg.destroy();
      this.hpFill.destroy();
      this.destroy();
    });
  }

  private updateHpBar(): void {
    if (!this.hpBg.visible) return;
    const top = this.y - this.displayHeight / 2 - 8;
    this.hpBg.setPosition(this.x, top);
    this.hpFill.setPosition(this.x, top);
    this.hpFill.width = 38 * (this.hp / this.def.hp);
  }

  destroy(fromScene?: boolean): void {
    if (this.hpBg?.active) this.hpBg.destroy();
    if (this.hpFill?.active) this.hpFill.destroy();
    super.destroy(fromScene);
  }
}
