import Phaser from "phaser";
import { GAME_WIDTH, GAME_HEIGHT, PHYSICS, COLORS } from "./config";
import { BootScene } from "./scenes/BootScene";
import { LevelSelectScene } from "./scenes/LevelSelectScene";
import { GameScene } from "./scenes/GameScene";
import { UIScene } from "./scenes/UIScene";
import { CutsceneScene } from "./scenes/CutsceneScene";
import { ArtPreviewScene } from "./scenes/ArtPreviewScene";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: COLORS.bg,
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: PHYSICS.gravity },
      debug: false,
    },
  },
  scene: [BootScene, CutsceneScene, LevelSelectScene, GameScene, UIScene, ArtPreviewScene],
});

// Dev-only hook so tests/tools can drive scenes directly.
if (import.meta.env.DEV) {
  (window as Window & { __game?: Phaser.Game }).__game = game;
}
