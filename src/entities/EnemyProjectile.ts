import Phaser from "phaser";
import type { TimeStopController } from "../systems/TimeStopController";

/**
 * EnemyProjectile — a straight-flying shot (e.g. the bat's eye) aimed at where
 * the player stood when fired. Freezes under time-stop; damages the player on
 * contact; dies on a wall or after its lifespan.
 */
export class EnemyProjectile extends Phaser.Physics.Arcade.Image {
  readonly damage: number;
  private timeStop: TimeStopController;
  declare body: Phaser.Physics.Arcade.Body;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    tx: number,
    ty: number,
    speed: number,
    damage: number,
    texture: string,
    timeStop: TimeStopController
  ) {
    super(scene, x, y, texture);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.damage = damage;
    this.timeStop = timeStop;
    this.setDepth(15);
    this.setScale(1.4);
    this.body.setAllowGravity(false);
    this.body.setSize(12, 12);
    const a = Math.atan2(ty - y, tx - x);
    this.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
    this.setRotation(a);
    timeStop.register(this.body);
    scene.time.delayedCall(2800, () => this.kill());
  }

  kill(): void {
    if (!this.active) return;
    this.timeStop.unregister(this.body);
    this.destroy();
  }
}
