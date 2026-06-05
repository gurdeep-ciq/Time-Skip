import Phaser from "phaser";
import type { DialogueLine } from "../systems/DialogueManager";

export interface NpcConfig {
  x: number;
  y: number;
  name: string;
  color?: number;
  sprite?: "oldMan" | "wanderer" | "oldWoman";
  /** Conversation lines, or a function returning them (for dynamic/branching). */
  lines: DialogueLine[] | (() => DialogueLine[]);
  /** Optional id into the npcScripts registry for scripted, flag-aware behaviour. */
  script?: string;
}

const SCALE = 0.7;

/**
 * Npc — a talkable character drawn with a generated, breathing pixel sprite.
 * A floating "[E]" key-cap appears when the player is close. The host scene
 * drives interaction so all input stays centralised.
 */
export class Npc extends Phaser.GameObjects.Sprite {
  readonly npcName: string;
  private lines: NpcConfig["lines"];
  private script?: string;
  private prompt: Phaser.GameObjects.Container;
  private static readonly RANGE = 80;

  constructor(scene: Phaser.Scene, cfg: NpcConfig) {
    const kind = cfg.sprite ?? "wanderer";
    const tex = kind === "oldMan" ? "npc_oldman0" : kind === "oldWoman" ? "npc_oldwoman0" : "npc_wanderer0";
    const anim = kind === "oldMan" ? "npc-oldman" : kind === "oldWoman" ? "npc-oldwoman" : "npc-wanderer";
    super(scene, cfg.x, cfg.y, tex);
    scene.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setScale(SCALE);
    this.play(anim);

    this.npcName = cfg.name;
    this.lines = cfg.lines;
    this.script = cfg.script;

    const cap = scene.add.rectangle(0, 0, 20, 20, 0x140e1f).setStrokeStyle(2, 0xffe66d);
    const key = scene.add
      .text(0, 0, "E", { fontFamily: "monospace", fontSize: "13px", color: "#ffe66d" })
      .setOrigin(0.5);
    const capY = cfg.y - this.displayHeight - 14;
    this.prompt = scene.add.container(cfg.x, capY, [cap, key]).setVisible(false).setDepth(60);
    scene.tweens.add({ targets: this.prompt, y: capY - 6, duration: 600, yoyo: true, repeat: -1, ease: "Sine.InOut" });
  }

  updateProximity(playerX: number, playerY: number): boolean {
    const inRange = Phaser.Math.Distance.Between(this.x, this.y, playerX, playerY) <= Npc.RANGE;
    this.prompt.setVisible(inRange);
    return inRange;
  }

  hidePrompt(): void {
    this.prompt.setVisible(false);
  }

  getLines(): DialogueLine[] {
    return typeof this.lines === "function" ? this.lines() : this.lines;
  }

  getScript(): string | undefined {
    return this.script;
  }

  destroy(fromScene?: boolean): void {
    this.prompt.destroy();
    super.destroy(fromScene);
  }
}
