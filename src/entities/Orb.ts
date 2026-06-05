import Phaser from "phaser";
import { COLORS } from "../config";

/**
 * Orb — the player's projectile (granted by the old man's blood-orb stew).
 * Flies straight in the fired direction, unaffected by gravity, and expires
 * after its lifespan or on hitting something damageable / a wall.
 */
export class Orb extends Phaser.Physics.Arcade.Image {
  damage = 0;
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0, "orb");
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setTint(COLORS.orb);
    this.disableBody(true, true);
  }

  /**
   * Fire in a normalised direction (nx, ny). `scale` grows the orb visually with
   * charge; damage is passed in already scaled.
   */
  fire(
    x: number,
    y: number,
    nx: number,
    ny: number,
    speed: number,
    damage: number,
    lifespanMs: number,
    scale: number
  ): void {
    this.enableBody(true, x, y, true, true);
    this.damage = damage;
    this.body.setAllowGravity(false);
    this.setScale(scale);
    this.body.setCircle(7);
    this.setVelocity(speed * nx, speed * ny);
    this.scene.time.delayedCall(lifespanMs, () => {
      if (this.active) this.kill();
    });
  }

  kill(): void {
    this.disableBody(true, true);
  }
}
