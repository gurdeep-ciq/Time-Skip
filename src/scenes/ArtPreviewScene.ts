import Phaser from "phaser";
import { GAME_WIDTH, GAME_HEIGHT } from "../config";
import { renderPlayerForm, RUN_FRAMES, IDLE_FRAMES, type PlayerPose } from "../art/playerArt";

/**
 * ArtPreviewScene — dev gallery for judging sprite detail + animation. Shows the
 * idle (breathing), the 4-frame run (animated), and the jump/fall poses, plus the
 * shadow→form progression. Started manually (scene.start('ArtPreviewScene')).
 */
export class ArtPreviewScene extends Phaser.Scene {
  constructor() {
    super("ArtPreviewScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x14101c);
    const label = (x: number, y: number, t: string, size = 13) =>
      this.add.text(x, y, t, { fontFamily: "monospace", fontSize: `${size}px`, color: "#9a8eaf" }).setOrigin(0.5);

    label(GAME_WIDTH / 2, 18, "PLAYER ANIMATIONS (full form)", 18);

    const scale = 2.2;
    const footY = 300;

    // Render every pose to its own texture once.
    const allPoses: PlayerPose[] = [...IDLE_FRAMES, ...RUN_FRAMES, "jump", "fall"];
    for (const p of allPoses) renderPlayerForm(this, 1, `p_${p}`, p);

    // Animated idle (breathing).
    const idle = this.add.image(110, footY, "p_idle0").setOrigin(0.5, 1).setScale(scale);
    label(110, footY + 16, "idle (breathing)");
    let ib = 0;
    this.time.addEvent({ delay: 520, loop: true, callback: () => { ib ^= 1; idle.setTexture(`p_${IDLE_FRAMES[ib]}`); } });

    // Animated run (4 frames).
    const run = this.add.image(300, footY, "p_run0").setOrigin(0.5, 1).setScale(scale);
    label(300, footY + 16, "run (4 frames) →");
    let rf = 0;
    this.time.addEvent({ delay: 110, loop: true, callback: () => { rf = (rf + 1) % 4; run.setTexture(`p_${RUN_FRAMES[rf]}`); } });

    // Jump + fall (static poses).
    this.add.image(470, footY, "p_jump").setOrigin(0.5, 1).setScale(scale);
    label(470, footY + 16, "jump");
    this.add.image(630, footY, "p_fall").setOrigin(0.5, 1).setScale(scale);
    label(630, footY + 16, "fall");

    // Run frames laid out individually so each frame is inspectable.
    label(GAME_WIDTH / 2, footY + 44, "run frames 0–3");
    RUN_FRAMES.forEach((p, i) => {
      const x = 290 + i * 90;
      this.add.image(x, GAME_HEIGHT - 18, `p_${p}`).setOrigin(0.5, 1).setScale(1.25);
      label(x, GAME_HEIGHT - 8, `${i}`, 11);
    });

    // Shadow → form (idle).
    [0, 0.5, 1].forEach((f, i) => {
      const key = `pf_${i}`;
      renderPlayerForm(this, f, key, "idle0");
      const x = 60 + i * 60;
      this.add.image(x, GAME_HEIGHT - 18, key).setOrigin(0.5, 1).setScale(1.05);
      label(x, GAME_HEIGHT - 8, `${Math.round(f * 100)}%`, 11);
    });
  }
}
