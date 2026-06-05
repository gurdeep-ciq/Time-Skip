import Phaser from "phaser";
import type { DialogueManager } from "../systems/DialogueManager";
import { GameState } from "../systems/GameState";
import { SaveManager } from "../systems/SaveManager";
import { GAME_WIDTH, GAME_HEIGHT } from "../config";
import { ART } from "../art/register";
import { poseKey } from "../art/playerArt";

/**
 * Cutscene registry — each cutscene is an async script. It receives helpers to
 * place/tween placeholder actors and to run dialogue, and resolves when done;
 * CutsceneScene then transitions to the configured next scene.
 *
 * Cutscenes are plain code (not data) so branching and timing read naturally.
 * The full demon intro lands in Milestone 3; `demo` here proves the framework.
 */
export interface CutsceneContext {
  scene: Phaser.Scene;
  dialogue: DialogueManager;
  /** Add a placeholder rectangle "actor"; returns it for tweening. */
  actor: (x: number, y: number, w: number, h: number, color: number) => Phaser.GameObjects.Rectangle;
  /** Add a sprite/image by texture key; returns it for tweening. */
  image: (x: number, y: number, key: string, scale?: number) => Phaser.GameObjects.Image;
  /** Resolve after ms (cutscene-paced beats). */
  wait: (ms: number) => Promise<void>;
  /** Title-card style centred text that fades in/out. */
  caption: (text: string, ms?: number) => Promise<void>;
}

export type CutsceneFn = (ctx: CutsceneContext) => Promise<void>;

const COL = { demon: 0x8b0000, player: 0x4ad6c0 };

const demon = (text: string) => ({ speaker: "Demon", text, color: COL.demon, portrait: ART.demonFace });

export const CUTSCENES: Record<string, CutsceneFn> = {
  // The opening. The demon offers his quest, gives the time-stop fragment and the
  // blood orb, and explains the demon bar and controls before sending you onward.
  intro: async ({ scene, dialogue, image, wait, caption }) => {
    // Atmospheric backdrop: dim ruins under a blood moon, a dark ground line.
    scene.add.image(0, 0, ART.sky).setOrigin(0).setTint(0x3e2a40);
    scene.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, ART.ruins).setOrigin(0).setAlpha(0.8);
    scene.add.rectangle(0, GAME_HEIGHT - 46, GAME_WIDTH, 46, 0x140d18).setOrigin(0);
    scene.add.rectangle(0, GAME_HEIGHT - 46, GAME_WIDTH, 3, 0x2a1e30).setOrigin(0);

    await caption("In the ruins where the world goes quiet,\nsomething ancient stirs.", 1400);

    // The demon's face looms from the dark; the hero stands dwarfed on a rise
    // (kept above the dialogue box so it stays visible).
    const fiend = image(GAME_WIDTH * 0.6, GAME_HEIGHT * 0.36, ART.demonFace, 3.0).setAlpha(0);
    scene.add.ellipse(150, GAME_HEIGHT - 168, 96, 26, 0x140d18);
    const hero = image(150, GAME_HEIGHT - 162, poseKey("idle0"), 0.8).setOrigin(0.5, 1);
    hero.setAlpha(0);
    scene.tweens.add({ targets: fiend, alpha: 1, duration: 1100, ease: "Sine.In" });
    scene.tweens.add({ targets: fiend, scale: 3.12, duration: 2600, yoyo: true, repeat: -1, ease: "Sine.InOut" });
    scene.tweens.add({ targets: hero, alpha: 1, duration: 800, delay: 500 });
    await wait(1100);

    await dialogue.run([
      demon("So. A mortal wanders into my ruin. Small. Soft. Already half mine."),
      demon("I am the end of your kind. But endings can wait — if you amuse me."),
    ]);

    // Refusing means instant death; loop until the player accepts.
    let accepted = false;
    while (!accepted) {
      const pick = await dialogue.ask(demon("Follow my quest and grow strong enough to face me... or die where you stand. Choose."), [
        { label: "Accept the quest" },
        { label: "Refuse" },
      ]);
      if (pick === 0) {
        accepted = true;
      } else {
        await dialogue.run([demon("Then there is nothing more to say.")]);
        await caption("YOU DIED", 1100);
        await dialogue.run([demon("...unless you reconsider. I am patient.")]);
      }
    }

    await dialogue.run([
      demon("Good. Take this — a fragment of my own being. Swallow it."),
      { text: "You place the shard on your tongue. It burns, then sinks into you." },
      demon("Now time itself flinches when you will it. Hold right-click — and the world holds its breath."),
      { text: "(Time-Stop unlocked. Hold it to freeze foes — but it feeds my corruption in you.)" },
    ]);
    GameState.data.abilities.timeStop.unlocked = true;
    // A teal pulse as the fragment sinks in and time bends.
    scene.cameras.main.flash(400, 90, 240, 220);
    scene.tweens.add({ targets: hero, scaleX: 0.78, scaleY: 0.62, yoyo: true, duration: 220 });
    await wait(450);

    await dialogue.run([
      demon("And this: my blood orb. You cannot wield it raw — take it to the old man in the next village."),
      demon("He will brew it into something you can stomach. Then your hands will throw my fire."),
    ]);

    await dialogue.run([
      demon("One more truth. Feel that pressure rising in your chest? That is me, seeping in."),
      demon("Watch the bar at the corner of your eye. When it fills, my face will be the last thing you see."),
      demon("Demon fragments slow it. Collect them. Survive. Grow strong. Then come and die properly."),
    ]);

    await caption("Find the old man. The village lies ahead.", 1400);

    GameState.setFlag("introSeen");
    SaveManager.save();
  },

  // Framework smoke-test: a demon looms, speaks, you answer, fade out.
  demo: async ({ dialogue, actor, wait, caption }) => {
    await caption("...", 700);
    const demon = actor(680, 280, 120, 200, COL.demon);
    const player = actor(220, 360, 28, 44, COL.player);
    demon.setAlpha(0);
    await wait(150);
    demon.scene.tweens.add({ targets: demon, alpha: 1, duration: 600 });
    await wait(600);

    await dialogue.run([
      { speaker: "Demon", text: "You are small. Weak. And yet you stand before me.", color: COL.demon },
      { speaker: "Demon", text: "Follow my quest and grow strong enough to face me... or die where you stand.", color: COL.demon },
    ]);

    const pick = await dialogue.ask(
      { speaker: "Demon", text: "What say you?", color: COL.demon },
      [{ label: "Accept the quest" }, { label: "Refuse" }]
    );

    if (pick === 1) {
      await dialogue.run([{ speaker: "Demon", text: "Then your story ends here.", color: COL.demon }]);
    } else {
      player.scene.tweens.add({ targets: player, x: 320, duration: 500 });
      await dialogue.run([
        { speaker: "Demon", text: "Wise. Take my fragment — swallow it, and time itself will bend to you.", color: COL.demon },
        { text: "You swallow the fragment. The world stutters around you." },
      ]);
    }
    await caption("(demo cutscene complete)", 800);
  },
};
