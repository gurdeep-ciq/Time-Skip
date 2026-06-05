import Phaser from "phaser";

export type LootKind = "fragment" | "blood" | "none";

/**
 * Breakable — a static destructible (e.g. the box in a tree the old man tells
 * you to shoot down). Takes orb damage; when destroyed it emits "broken" with
 * its loot kind so the scene can drop a fragment / blood at its position.
 */
export class Breakable extends Phaser.Physics.Arcade.Image {
  private hp: number;
  readonly loot: LootKind;
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: Phaser.Scene, x: number, y: number, hp = 20, loot: LootKind = "none") {
    super(scene, x, y, "env_crate");
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.hp = hp;
    this.loot = loot;
  }

  hit(damage: number): void {
    this.hp -= damage;
    // Flash on hit + a little shake.
    this.setTintFill(0xffe9c0);
    this.scene.time.delayedCall(70, () => {
      if (this.active) this.clearTint();
    });
    if (this.hp <= 0) {
      this.emit("broken", this.loot, this.x, this.y);
      this.destroy();
    }
  }
}
