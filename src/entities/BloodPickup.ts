import Phaser from "phaser";

/**
 * BloodPickup — demon blood dropped by a slain enemy. Pops out, falls to the
 * ground (collides with platforms), then glows and bobs. The player collects it
 * by walking into it (overlap handled by the scene).
 */
export class BloodPickup extends Phaser.Physics.Arcade.Image {
  readonly amount: number;
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene, x: number, y: number, amount: number) {
    super(scene, x, y, "env_blood_drop");
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.amount = amount;
    this.setScale(1.6);
    this.setDepth(5);
    this.body.setSize(14, 14);
    this.body.setBounce(0.3);
    this.body.setDragX(80);
    // Pop out of the corpse.
    this.body.setVelocity(Phaser.Math.Between(-70, 70), Phaser.Math.Between(-200, -130));
    // Glow + bob.
    scene.tweens.add({ targets: this, scale: 1.9, duration: 600, yoyo: true, repeat: -1, ease: "Sine.InOut" });
  }
}
