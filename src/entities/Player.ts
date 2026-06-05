import Phaser from "phaser";
import { PHYSICS, PLAYER } from "../config";
import { poseKey } from "../art/playerArt";

const SCALE = 0.5; // 88×132 art → ~44×66 on screen

/**
 * Player — the hooded demon-hunter. Renders the generated pixel sprite and picks
 * an animation from its movement state: front-facing idle when still, the side
 * run cycle when moving, and jump/fall poses while airborne (flipped by facing).
 */
const CLIMB_SPEED = 150;

export class Player extends Phaser.Physics.Arcade.Sprite {
  health = PLAYER.maxHealth;
  facing: 1 | -1 = 1;
  climbing = false;
  private invulnUntil = 0;
  private animState: "idle" | "run" | "jump" | "fall" | "climb" = "idle";
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, poseKey("idle0"));
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setScale(SCALE);
    // Slim body covering torso + legs (matches the old 28×44 feel after scaling).
    this.body.setSize(56, 88);
    this.body.setOffset(16, 43);
    this.body.setCollideWorldBounds(true);
    this.play("pl-idle");
  }

  handleInput(
    cursors: Phaser.Types.Input.Keyboard.CursorKeys,
    keys: {
      left: Phaser.Input.Keyboard.Key;
      right: Phaser.Input.Keyboard.Key;
      jump: Phaser.Input.Keyboard.Key;
      down: Phaser.Input.Keyboard.Key;
    },
    onClimbable: boolean
  ): void {
    const left = cursors.left?.isDown || keys.left.isDown;
    const right = cursors.right?.isDown || keys.right.isDown;
    const up = cursors.up?.isDown || keys.jump.isDown;
    const down = cursors.down?.isDown || keys.down.isDown;

    // --- Climbing a trunk (ladder-style) ---
    if (this.climbing) {
      this.body.setAllowGravity(false);
      this.setVelocityY(up ? -CLIMB_SPEED : down ? CLIMB_SPEED : 0);
      this.setVelocityX(left && !right ? -CLIMB_SPEED : right && !left ? CLIMB_SPEED : 0);
      if (left) this.facing = -1;
      else if (right) this.facing = 1;
      if (!onClimbable) this.stopClimb();
      return;
    }
    if (onClimbable && (up || down)) {
      this.climbing = true;
      this.body.setAllowGravity(false);
      this.setVelocity(0, 0);
      return;
    }

    // --- Normal movement ---
    if (left && !right) {
      this.setVelocityX(-PHYSICS.moveSpeed);
      this.facing = -1;
    } else if (right && !left) {
      this.setVelocityX(PHYSICS.moveSpeed);
      this.facing = 1;
    } else {
      this.setVelocityX(0);
    }

    const jumpPressed = Phaser.Input.Keyboard.JustDown(cursors.up!) || Phaser.Input.Keyboard.JustDown(keys.jump);
    if (jumpPressed && this.body.blocked.down) {
      this.setVelocityY(-PHYSICS.jumpVelocity);
    }
  }

  private stopClimb(): void {
    this.climbing = false;
    this.body.setAllowGravity(true);
  }

  /** Choose the right animation/pose for the current movement state. */
  updateVisual(): void {
    if (this.climbing) {
      this.setFlipX(false);
      if (this.animState !== "climb") {
        this.animState = "climb";
        this.play("pl-idle", true);
      }
      return;
    }
    const onGround = this.body.blocked.down;
    const vx = this.body.velocity.x;
    const vy = this.body.velocity.y;
    let next: typeof this.animState;
    if (!onGround) next = vy < -30 ? "jump" : "fall";
    else if (Math.abs(vx) > 20) next = "run";
    else next = "idle";

    // Idle is a front view (never flipped); the others are side profiles.
    this.setFlipX(next !== "idle" && this.facing < 0);

    if (next !== this.animState) {
      this.animState = next;
      if (next === "run") this.play("pl-run", true);
      else if (next === "idle") this.play("pl-idle", true);
      else {
        this.anims.stop();
        this.setTexture(poseKey(next === "jump" ? "jump" : "fall"));
      }
    }
  }

  takeDamage(amount: number, now: number): void {
    if (now < this.invulnUntil || this.health <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this.invulnUntil = now + 700;
    this.setTintFill(0xff6b6b);
    this.scene.time.delayedCall(110, () => {
      if (this.active) this.clearTint();
    });
    if (this.health <= 0) this.emit("died");
  }

  heal(amount: number): void {
    this.health = Math.min(PLAYER.maxHealth, this.health + amount);
  }

  isInvulnerable(now: number): boolean {
    return now < this.invulnUntil;
  }
}
