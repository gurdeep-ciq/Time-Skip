import type { DialogueManager } from "../systems/DialogueManager";
import { GameState } from "../systems/GameState";
import { SaveManager } from "../systems/SaveManager";

/** What an NPC script is allowed to ask of its host scene (kept narrow to avoid
 *  a circular import on GameScene). */
export interface NpcScriptScene {
  getDialogue(): DialogueManager;
  grantAbility(key: "orbShot" | "timeStop" | "heal"): void;
  /** Reveal the (previously dormant) time portal for this level. */
  activatePortal(): void;
}

export type NpcScriptFn = (scene: NpcScriptScene) => Promise<void>;

const OLD_MAN = 0x6fae8a;
const OLD_WOMAN = 0xb86b78;
const old = (text: string) => ({ speaker: "Old Man", text, color: OLD_MAN, portrait: "portrait_oldman" });
const crone = (text: string) => ({ speaker: "Old Woman", text, color: OLD_WOMAN, portrait: "portrait_oldwoman" });

/**
 * The old man at the village. His conversation advances the home-level tutorial
 * based on story flags:
 *   1. first talk        -> brews the blood orb into a stew (grants orb shot),
 *                           sends you to shoot the box in the tree.
 *   2. with a fragment   -> explains fragments slow the demon bar, asks you to
 *                           bring more items for stews, reveals the time portal.
 *   3. afterwards         -> friendly revisit lines.
 */
export const NPC_SCRIPTS: Record<string, NpcScriptFn> = {
  oldMan: async (scene) => {
    const d = scene.getDialogue();
    const s = GameState.data;

    // Step 1 — brew the orb stew.
    if (!s.flags.homeOrbStew) {
      await d.run([
        old("Ahh — the demon sent you to me. I can smell his fragment in your belly."),
        old("You carry his blood orb, too. Hand it here... a moment over the fire..."),
        { text: "The old man stirs the orb into a bubbling stew and offers you the bowl." },
        old("Drink. Its power becomes yours — now your hands can hurl demon orbs."),
        { text: "You drink. Energy crackles down your arms. (Orb Shot unlocked — press J or click.)" },
        old("There — see that box lodged in the tree? Shoot it down. Something precious is inside."),
      ]);
      scene.grantAbility("orbShot");
      GameState.setFlag("homeOrbStew");
      SaveManager.save();
      return;
    }

    // Step 2 — you've recovered the fragment from the box.
    if (!s.flags.homeComplete && s.fragments >= 1) {
      await d.run([
        old("You got it! A demon fragment — rare and precious."),
        old("Keep these close. Each one you hold slows the demon's hold on you — the bar fills slower."),
        old("There are many more fragments and demon items scattered across his lands."),
        old("Bring every one you find back to me. I'll brew them into stews that grant you new powers."),
        old("Now — step through that time portal to travel onward. It marks the end of every place you'll roam."),
      ]);
      GameState.setFlag("homeComplete");
      SaveManager.save();
      scene.activatePortal();
      return;
    }

    // Step 1.5 — reminder if the box hasn't been broken yet.
    if (!s.flags.homeComplete) {
      await d.run([old("That box in the tree won't open itself. Shoot it down — press J or click.")]);
      return;
    }

    // Step 3 — the demon heart: brew the heal stew (free, for saving his wife).
    if (s.flags.hasDemonHeart && !s.flags.healStewMade) {
      await d.run([
        old("You... you saved my wife. You brought her home to me. I have no words — only thanks."),
        old("And you carry a demon heart. Give it here — no charge, never, for the one who saved her."),
        { text: "The old man simmers the demon heart into a dark, pulsing brew and offers the bowl." },
        old("Drink. It will knit your wounds in a heartbeat... but it feeds the demon's hold on you greatly."),
        { text: "(Heal unlocked — press L. It restores health but spikes the demon bar.)" },
      ]);
      scene.grantAbility("heal");
      GameState.setFlag("healStewMade");
      SaveManager.save();
      return;
    }

    // Step 4 — revisits.
    await d.run([
      old("Welcome back, traveller. Found any more fragments or demon items for me?"),
      old("Stay strong out there. The demon is always watching that bar of yours."),
    ]);
  },

  // The old woman you rescue past the boss arena — she gives the demon heart.
  oldWomanRescue: async (scene) => {
    const d = scene.getDialogue();
    if (!GameState.hasFlag("hasDemonHeart")) {
      await d.run([
        crone("Oh— bless you! You slew that monstrous tree... I'd been hiding from its beasts for days."),
        crone("Here, take this — a demon heart, cut from one of his creatures. I cannot wield it, but you can."),
        { text: "She presses a still-warm demon heart into your hands." },
        crone("Carry it to the old man in the village — my husband. He'll know what to make of it."),
        crone("Go on through the portal, dear. I'll find my own way home."),
      ]);
      GameState.setFlag("hasDemonHeart");
      SaveManager.save();
    } else {
      await d.run([crone("Hurry to the village, dear. The portal will carry you.")]);
    }
  },

  // The old woman, now safe at home (the old man's wife). Upgrade shop comes later.
  oldWomanHome: async (scene) => {
    const d = scene.getDialogue();
    await d.run([
      crone("Thank you again for saving me, dear one."),
      crone("Once I've settled, I'll be able to strengthen your powers — for a price in demon blood."),
    ]);
  },
};
