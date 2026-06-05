import Phaser from "phaser";
import { GAME_WIDTH, GAME_HEIGHT, PLAYER, ABILITY_COLORS } from "../config";
import type { GameScene } from "./GameScene";
import { GameState } from "../systems/GameState";
import { ART } from "../art/register";

interface UISceneData {
  gameScene: GameScene;
}

type AbilityKey = "orbShot" | "timeStop" | "heal";

interface AbilityIcon {
  key: AbilityKey;
  frame: Phaser.GameObjects.Rectangle;
  base: Phaser.GameObjects.Rectangle;
  emblem: Phaser.GameObjects.Image;
  wedge: Phaser.GameObjects.Graphics;
}

const BAR_W = 200;
const BAR_H = 14;
const ICON = 30;
const EMBLEM: Record<AbilityKey, string> = { orbShot: "ui_orb", timeStop: "ui_hourglass", heal: "ui_heal" };

/**
 * UIScene — pixel-art HUD. Icon-led bars (demon skull / heart / blood droplet),
 * ability emblems that only appear once unlocked and darken with a radial clock
 * sweep while on cooldown, plus the demon-face veil and time-stop tint.
 */
export class UIScene extends Phaser.Scene {
  private level!: GameScene;
  private demonOverlay!: Phaser.GameObjects.Container;
  private demonBarGfx!: Phaser.GameObjects.Graphics;
  private healthBarGfx!: Phaser.GameObjects.Graphics;
  private demonHud: (Phaser.GameObjects.Image | Phaser.GameObjects.Graphics)[] = [];
  private bloodText!: Phaser.GameObjects.Text;
  private icons: AbilityIcon[] = [];
  private timeStopOverlay!: Phaser.GameObjects.Rectangle;
  private timeStopText!: Phaser.GameObjects.Text;
  private bossBar!: Phaser.GameObjects.Container;
  private bossBarFill!: Phaser.GameObjects.Rectangle;

  constructor() {
    super("UIScene");
  }

  create(data: UISceneData): void {
    this.level = data.gameScene;
    this.icons = [];
    this.demonHud = [];
    this.buildDemonOverlay();
    this.buildBars();
    this.buildAbilityIcons();
    this.buildTimeStopOverlay();
    this.buildBossBar();
  }

  private buildBossBar(): void {
    const w = 520;
    const x = (GAME_WIDTH - w) / 2;
    const label = this.add
      .text(GAME_WIDTH / 2, 18, "THE ELDER TREE", { fontFamily: "monospace", fontSize: "16px", color: "#e8c89a" })
      .setOrigin(0.5, 0);
    const frame = this.add.rectangle(x - 2, 40, w + 4, 18, 0x07060c).setOrigin(0);
    const track = this.add.rectangle(x, 42, w, 14, 0x231d2e).setOrigin(0);
    this.bossBarFill = this.add.rectangle(x, 42, w, 14, 0x8a2b1a).setOrigin(0);
    this.bossBar = this.add.container(0, 0, [frame, track, this.bossBarFill, label]).setDepth(600).setVisible(false);
  }

  private buildDemonOverlay(): void {
    this.demonOverlay = this.add.container(0, 0).setDepth(500);
    this.demonOverlay.add(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0));
    // The detailed demon face, scaled to loom over the screen.
    const face = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 10, ART.demonFace).setScale(3.2);
    this.demonOverlay.add(face);
    this.demonOverlay.setAlpha(0);
  }

  /** Draw a rounded, gradient-filled bar into a Graphics object. */
  private drawBar(g: Phaser.GameObjects.Graphics, x: number, y: number, ratio: number, top: number, bot: number): void {
    g.clear();
    const r = BAR_H / 2;
    g.fillStyle(0x07060c, 1).fillRoundedRect(x - 2, y - 2, BAR_W + 4, BAR_H + 4, r + 2); // frame
    g.fillStyle(0x231d2e, 1).fillRoundedRect(x, y, BAR_W, BAR_H, r); // track
    const fw = Math.max(0, BAR_W * Phaser.Math.Clamp(ratio, 0, 1));
    if (fw > 3) {
      g.fillGradientStyle(top, top, bot, bot, 1); // vertical gradient (glossy)
      g.fillRoundedRect(x, y, fw, BAR_H, Math.min(r, fw / 2));
      // A subtle top sheen.
      g.fillStyle(0xffffff, 0.18).fillRoundedRect(x + 1, y + 1, Math.max(0, fw - 2), Math.max(1, BAR_H / 2 - 1), Math.min(r, fw / 2));
    }
  }

  private buildBars(): void {
    const skull = this.add.image(20, 31, "ui_skull").setScale(1.8);
    this.demonBarGfx = this.add.graphics();
    this.demonHud = [skull, this.demonBarGfx];
    if (this.level.isSafe()) this.demonHud.forEach((o) => o.setVisible(false));

    this.add.image(20, 63, "ui_heart").setScale(2.0);
    this.healthBarGfx = this.add.graphics();

    // Blood counter (droplet).
    this.add.image(GAME_WIDTH - 96, 26, "ui_blood").setScale(2.2);
    this.bloodText = this.add
      .text(GAME_WIDTH - 80, 14, "0", { fontFamily: "monospace", fontSize: "22px", color: "#ff8a98" })
      .setOrigin(0, 0);
  }

  private buildAbilityIcons(): void {
    const order: AbilityKey[] = ["orbShot", "timeStop", "heal"];
    const y = GAME_HEIGHT - 30;
    order.forEach((key, i) => {
      const x = 30 + i * (ICON + 10);
      const frame = this.add.rectangle(x, y, ICON + 4, ICON + 4, 0x100c18).setStrokeStyle(2, ABILITY_COLORS[key]);
      const base = this.add.rectangle(x, y, ICON, ICON, ABILITY_COLORS[key], 0.18);
      const emblem = this.add.image(x, y, EMBLEM[key]).setScale(2.2);
      const wedge = this.add.graphics();
      const mask = this.make.graphics({}, false);
      mask.fillStyle(0xffffff).fillRect(x - ICON / 2, y - ICON / 2, ICON, ICON);
      wedge.setMask(mask.createGeometryMask());
      this.icons.push({ key, frame, base, emblem, wedge });
    });
  }

  private buildTimeStopOverlay(): void {
    this.timeStopOverlay = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x3a6ea5, 0.18)
      .setOrigin(0)
      .setDepth(450)
      .setVisible(false);
    this.timeStopText = this.add
      .text(GAME_WIDTH / 2, 60, "◷ TIME STOPPED", { fontFamily: "monospace", fontSize: "22px", color: "#bfe3ff" })
      .setOrigin(0.5)
      .setDepth(451)
      .setVisible(false);
  }

  update(): void {
    // While a conversation is open, hide the HUD so the dialogue box (drawn by
    // GameScene) reads cleanly on top of everything.
    this.scene.setVisible(!this.level.isDialogueActive());

    const ratio = this.level.getDemonBar().ratio();
    if (!this.level.isSafe()) this.drawBar(this.demonBarGfx, 42, 24, ratio, 0xff6a72, 0x7a0d18);
    this.demonOverlay.setAlpha(this.level.isSafe() ? 0 : Math.min(1, ratio * ratio * 1.1));

    this.drawBar(this.healthBarGfx, 42, 56, this.level.getPlayer().health / PLAYER.maxHealth, 0x8affb0, 0x2e8f4a);
    this.bloodText.setText(`${GameState.data.demonBlood + this.level.getRunBlood()}`);

    this.updateAbilityIcons();

    const stopped = this.level.isTimeStopped();
    this.timeStopOverlay.setVisible(stopped);
    this.timeStopText.setVisible(stopped);

    const boss = this.level.getBoss();
    this.bossBar.setVisible(!!boss);
    if (boss) this.bossBarFill.width = 520 * Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1);
  }

  private updateAbilityIcons(): void {
    const ab = this.level.getAbilities();
    const now = this.time.now;
    const cd: Record<AbilityKey, number> = {
      orbShot: ab.orbStats().cooldownMs,
      timeStop: ab.timeStopStats().cooldownMs,
      heal: ab.healStats().cooldownMs,
    };
    for (const icon of this.icons) {
      const unlocked = ab.isUnlocked(icon.key);
      icon.frame.setVisible(unlocked);
      icon.base.setVisible(unlocked);
      icon.emblem.setVisible(unlocked);
      icon.wedge.setVisible(unlocked);
      if (!unlocked) continue;

      const progress = ab.cooldownProgress(icon.key, now, cd[icon.key]);
      icon.wedge.clear();
      if (progress < 1) {
        const cx = icon.base.x;
        const cy = icon.base.y;
        const a0 = -Math.PI / 2 + progress * Math.PI * 2;
        const a1 = -Math.PI / 2 + Math.PI * 2;
        icon.wedge.fillStyle(0x000000, 0.66);
        icon.wedge.slice(cx, cy, ICON, a0, a1, false);
        icon.wedge.fillPath();
      }
    }
  }
}
