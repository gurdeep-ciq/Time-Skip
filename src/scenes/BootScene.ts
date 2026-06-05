import Phaser from "phaser";
import { SaveManager } from "../systems/SaveManager";
import { GameState } from "../systems/GameState";
import { generateWorldArt, refreshPlayer, createAnims } from "../art/register";
import { fragmentsToForm } from "../art/playerArt";

/**
 * BootScene — generates all placeholder rectangle textures (art swapped later),
 * loads any saved progress, then hands off to the level select hub.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  create(): void {
    // 1px texture used by particle emitters; the orb/crate are detailed sprites.
    this.makeRect("pixel", 1, 1, 0xffffff);

    SaveManager.load();

    // Generate pixel art + animations.
    generateWorldArt(this);
    refreshPlayer(this, fragmentsToForm(GameState.data.fragments));
    createAnims(this);

    // New game: play the demon intro, then drop the player into the village.
    // Returning players (intro already seen) go straight to the level select.
    if (GameState.hasFlag("introSeen")) {
      this.scene.start("LevelSelectScene");
    } else {
      this.scene.start("CutsceneScene", {
        cutsceneId: "intro",
        next: { scene: "GameScene", data: { levelId: "home" } },
      });
    }
  }

  /** Generate a 1-colour rectangle texture we can tint per use. */
  private makeRect(key: string, w: number, h: number, color: number): void {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(color, 1);
    g.fillRect(0, 0, w, h);
    g.generateTexture(key, w, h);
    g.destroy();
  }
}
