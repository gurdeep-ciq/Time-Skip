import Phaser from "phaser";
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from "../config";
import { DialogueManager } from "../systems/DialogueManager";
import { CUTSCENES, type CutsceneContext } from "../data/cutscenes";

interface CutsceneSceneData {
  cutsceneId: string;
  /** Scene to start when the cutscene finishes. */
  next: { scene: string; data?: object };
}

/**
 * CutsceneScene — plays a registered cutscene script (dialogue + placeholder
 * actors) then transitions to the next scene. Reusable for the intro and any
 * future story beats.
 */
export class CutsceneScene extends Phaser.Scene {
  constructor() {
    super("CutsceneScene");
  }

  async create(data: CutsceneSceneData): Promise<void> {
    this.cameras.main.setBackgroundColor(0x000000);
    const dialogue = new DialogueManager(this);

    const ctx: CutsceneContext = {
      scene: this,
      dialogue,
      actor: (x, y, w, h, color) => this.add.rectangle(x, y, w, h, color),
      image: (x, y, key, scale = 1) => this.add.image(x, y, key).setScale(scale),
      wait: (ms) => new Promise((res) => this.time.delayedCall(ms, res)),
      caption: (text, ms = 800) => this.caption(text, ms),
    };

    const fn = CUTSCENES[data.cutsceneId];
    if (fn) {
      try {
        await fn(ctx);
      } catch (e) {
        console.warn("Cutscene error:", e);
      }
    } else {
      console.warn("Unknown cutscene:", data.cutsceneId);
    }

    this.cameras.main.fadeOut(500, 0, 0, 0);
    this.time.delayedCall(550, () => this.scene.start(data.next.scene, data.next.data));
  }

  /** Centred title-card text that fades in, holds, and fades out. */
  private caption(text: string, ms: number): Promise<void> {
    return new Promise((resolve) => {
      const t = this.add
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, text, {
          fontFamily: "monospace",
          fontSize: "22px",
          color: COLORS.uiText,
          align: "center",
        })
        .setOrigin(0.5)
        .setAlpha(0)
        .setDepth(100);
      this.tweens.add({
        targets: t,
        alpha: 1,
        duration: 300,
        yoyo: true,
        hold: ms,
        onComplete: () => {
          t.destroy();
          resolve();
        },
      });
    });
  }
}
