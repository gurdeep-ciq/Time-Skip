import Phaser from "phaser";
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from "../config";
import { LEVELS, LEVEL_ORDER } from "../data/levels";
import { GameState } from "../systems/GameState";
import { ART } from "../art/register";

/**
 * LevelSelectScene — the hub the player returns to after beating or dying in a
 * level. Themed around the demon and time: the demon's face looms behind a
 * slowly ticking clock while embers drift up. Lists unlocked/beaten levels.
 */
export class LevelSelectScene extends Phaser.Scene {
  private hourHand?: Phaser.GameObjects.Rectangle;
  private minuteHand?: Phaser.GameObjects.Rectangle;
  private hoverSky!: Phaser.GameObjects.Image;
  private hoverLayer!: Phaser.GameObjects.TileSprite;
  private hoverBg!: Phaser.GameObjects.Container;

  constructor() {
    super("LevelSelectScene");
  }

  create(): void {
    this.buildBackdrop();
    this.buildHoverBg();
    this.buildMenu();
  }

  /** A hidden layer that previews a level's own backdrop on hover. */
  private buildHoverBg(): void {
    this.hoverSky = this.add.image(0, 0, ART.sky).setOrigin(0);
    this.hoverLayer = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, ART.ruins).setOrigin(0);
    // Behind the demon face (-80) and clock (-58) so they stay visible — only
    // the backdrop swaps to the hovered level's scenery.
    const scrim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0a0710, 0.25).setOrigin(0);
    this.hoverBg = this.add.container(0, 0, [this.hoverSky, this.hoverLayer, scrim]).setDepth(-90).setVisible(false);
  }

  private showLevelBg(theme: string | undefined): void {
    if (theme === "forest") {
      this.hoverSky.setTexture(ART.forestSky).clearTint();
      this.hoverLayer.setTexture(ART.forestNear);
    } else {
      this.hoverSky.setTexture(ART.sky).clearTint();
      this.hoverLayer.setTexture(ART.ruins);
    }
    this.hoverBg.setVisible(true);
  }

  private hideLevelBg(): void {
    this.hoverBg.setVisible(false);
  }

  private buildBackdrop(): void {
    this.add.image(0, 0, ART.sky).setOrigin(0).setTint(0x6a4055).setDepth(-100);
    this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, ART.ruins).setOrigin(0).setAlpha(0.6).setDepth(-95);

    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2 + 10;

    // The demon looms behind, breathing in and out.
    const face = this.add.image(cx, cy - 30, ART.demonFace).setScale(4.4).setTint(0x7a1822).setAlpha(0.16).setDepth(-80);
    this.tweens.add({ targets: face, alpha: 0.26, scale: 4.55, duration: 3200, yoyo: true, repeat: -1, ease: "Sine.InOut" });

    // Rising embers.
    this.add
      .particles(0, GAME_HEIGHT + 4, "pixel", {
        x: { min: 0, max: GAME_WIDTH },
        y: 0,
        lifespan: 6000,
        speedY: { min: -34, max: -12 },
        speedX: { min: -10, max: 10 },
        scale: { min: 1, max: 3 },
        alpha: { start: 0.5, end: 0 },
        tint: [0xc0263e, 0xe06a4a, 0x8a3bb0],
        frequency: 260,
        quantity: 1,
      })
      .setDepth(-70);

    this.buildClock(cx, cy);
  }

  /** A large translucent clock with slowly turning hands — the "time" motif. */
  private buildClock(cx: number, cy: number): void {
    const R = 150;
    const ring = this.add.graphics().setDepth(-60).setAlpha(0.3);
    ring.lineStyle(4, 0x8a78d8, 1).strokeCircle(cx, cy, R);
    ring.lineStyle(2, 0x8a78d8, 0.6).strokeCircle(cx, cy, R - 12);
    // Hour ticks.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const x0 = cx + Math.cos(a) * (R - 4);
      const y0 = cy + Math.sin(a) * (R - 4);
      const x1 = cx + Math.cos(a) * (R - (i % 3 === 0 ? 20 : 12));
      const y1 = cy + Math.sin(a) * (R - (i % 3 === 0 ? 20 : 12));
      ring.lineStyle(i % 3 === 0 ? 4 : 2, 0xb0a0e8, 1).lineBetween(x0, y0, x1, y1);
    }

    this.hourHand = this.add.rectangle(cx, cy, 7, R * 0.55, 0xcdbfff, 0.5).setOrigin(0.5, 1).setDepth(-59);
    this.minuteHand = this.add.rectangle(cx, cy, 4, R * 0.8, 0xe7defb, 0.55).setOrigin(0.5, 1).setDepth(-59);
    this.add.circle(cx, cy, 6, 0xcdbfff, 0.6).setDepth(-58);
  }

  private buildMenu(): void {
    this.add
      .text(GAME_WIDTH / 2, 64, "TIME-SKIP", {
        fontFamily: "monospace",
        fontSize: "52px",
        color: COLORS.uiText,
        stroke: "#1a0e1e",
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    // Blood counter with the droplet icon.
    this.add.image(GAME_WIDTH / 2 - 70, 116, "ui_blood").setScale(2.2);
    this.add
      .text(GAME_WIDTH / 2 - 52, 116, `${GameState.data.demonBlood}`, {
        fontFamily: "monospace",
        fontSize: "22px",
        color: "#ff8a98",
      })
      .setOrigin(0, 0.5);

    let y = 196;
    for (const id of LEVEL_ORDER) {
      const def = LEVELS[id];
      if (def.hidden) continue;
      const unlocked = def.unlockRequires.every((req) => GameState.data.levelsBeaten[req]);
      const beaten = !!GameState.data.levelsBeaten[id];
      const label = `${def.name}${beaten ? "  ✓" : ""}${unlocked ? "" : "  (locked)"}`;

      const txt = this.add
        .text(GAME_WIDTH / 2, y, label, {
          fontFamily: "monospace",
          fontSize: "26px",
          color: unlocked ? COLORS.uiText : "#665a77",
          backgroundColor: unlocked ? "#241a30cc" : undefined,
          padding: { x: 18, y: 10 },
        })
        .setOrigin(0.5);

      if (unlocked) {
        txt.setInteractive({ useHandCursor: true });
        txt.on("pointerover", () => {
          txt.setColor("#ffe66d");
          this.showLevelBg(def.theme);
        });
        txt.on("pointerout", () => {
          txt.setColor(COLORS.uiText);
          this.hideLevelBg();
        });
        txt.on("pointerdown", () => this.scene.start("GameScene", { levelId: id }));
      }
      y += 64;
    }

    const demo = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 64, "▶ Replay intro cutscene", {
        fontFamily: "monospace",
        fontSize: "16px",
        color: "#bfa8ff",
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    demo.on("pointerover", () => demo.setColor("#ffe66d"));
    demo.on("pointerout", () => demo.setColor("#bfa8ff"));
    demo.on("pointerdown", () => {
      this.scene.start("CutsceneScene", { cutsceneId: "intro", next: { scene: "GameScene", data: { levelId: "home" } } });
    });

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 36, "Click a level to enter", {
        fontFamily: "monospace",
        fontSize: "16px",
        color: "#9a8eaf",
      })
      .setOrigin(0.5);
  }

  update(time: number): void {
    // Hands sweep continuously — minute fast, hour slow.
    if (this.minuteHand) this.minuteHand.rotation = (time / 9000) * Math.PI * 2;
    if (this.hourHand) this.hourHand.rotation = (time / 108000) * Math.PI * 2;
  }
}
