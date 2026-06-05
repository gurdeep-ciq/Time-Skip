import Phaser from "phaser";
import { GAME_WIDTH, GAME_HEIGHT } from "../config";

export interface DialogueLine {
  /** Speaker name shown above the text. Omit for narration. */
  speaker?: string;
  text: string;
  /** Portrait swatch colour (fallback when no portrait image is given). */
  color?: number;
  /** Texture key for a headshot portrait shown in the box. */
  portrait?: string;
}

export interface DialogueChoice {
  label: string;
}

/**
 * DialogueManager — a self-contained dialogue box usable in ANY scene (the intro
 * cutscene, NPC conversations, the shop). It owns its own high-depth UI layer
 * and input listeners, which exist only while a conversation is running.
 *
 *   await dialogue.run([{ speaker: "Demon", text: "Follow my quest..." }]);
 *   const pick = await dialogue.ask("Your answer?", [{label:"Accept"},{label:"Refuse"}]);
 *
 * `active` lets the host scene gate its own input/world updates while talking.
 */
export class DialogueManager {
  active = false;
  private scene: Phaser.Scene;
  private layer?: Phaser.GameObjects.Container;
  private nameText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private portrait!: Phaser.GameObjects.Rectangle;
  private portraitImg!: Phaser.GameObjects.Image;

  // Typewriter state for the line in progress.
  private fullText = "";
  private revealed = 0;
  private typeEvent?: Phaser.Time.TimerEvent;
  private advance?: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Play lines in order; resolves when the player dismisses the last one. */
  async run(lines: DialogueLine[]): Promise<void> {
    this.begin();
    for (const line of lines) {
      await this.showLine(line);
    }
    this.end();
  }

  /** Show a prompt with buttons; resolves to the chosen index. */
  async ask(prompt: DialogueLine, choices: DialogueChoice[]): Promise<number> {
    this.begin();
    await this.typeOut(prompt);
    const idx = await this.showChoices(choices);
    this.end();
    return idx;
  }

  private begin(): void {
    if (this.layer) return;
    this.active = true;
    const layer = this.scene.add.container(0, 0).setDepth(2000).setScrollFactor(0);

    const boxY = GAME_HEIGHT - 150;
    const panel = this.scene.add.rectangle(GAME_WIDTH / 2, boxY + 55, GAME_WIDTH - 60, 120, 0x140e1f, 0.96).setStrokeStyle(2, 0x6a5acd);
    // Portrait frame (dark) + the headshot image (or a colour swatch fallback).
    this.portrait = this.scene.add.rectangle(70, boxY + 55, 78, 96, 0x0e0a16).setStrokeStyle(2, 0x6a5acd);
    this.portraitImg = this.scene.add.image(70, boxY + 55, "pixel").setVisible(false);
    this.nameText = this.scene.add.text(130, boxY + 8, "", { fontFamily: "monospace", fontSize: "18px", color: "#ffe66d" });
    this.bodyText = this.scene.add.text(130, boxY + 38, "", {
      fontFamily: "monospace",
      fontSize: "17px",
      color: "#f5f0ff",
      wordWrap: { width: GAME_WIDTH - 230 },
      lineSpacing: 4,
    });
    this.hint = this.scene.add
      .text(GAME_WIDTH - 50, boxY + 100, "▶", { fontFamily: "monospace", fontSize: "16px", color: "#9a8eaf" })
      .setOrigin(1, 1);

    layer.add([panel, this.portrait, this.portraitImg, this.nameText, this.bodyText, this.hint]);
    this.layer = layer;
  }

  private end(): void {
    this.typeEvent?.remove();
    this.typeEvent = undefined;
    this.advance = undefined;
    this.layer?.destroy();
    this.layer = undefined;
    this.active = false;
  }

  private showLine(line: DialogueLine): Promise<void> {
    return new Promise((resolve) => {
      this.typeOut(line);
      this.advance = () => {
        if (this.revealed < this.fullText.length) {
          // First press completes the reveal instantly.
          this.completeReveal();
        } else {
          this.detachAdvance();
          resolve();
        }
      };
      this.attachAdvance();
    });
  }

  /** Reveal a line's text with a typewriter effect; resolves when fully shown. */
  private typeOut(line: DialogueLine): Promise<void> {
    this.nameText.setText(line.speaker ?? "");
    const hasSpeaker = !!line.speaker;
    this.portrait.setVisible(hasSpeaker);
    // Show a headshot if one is provided (and loaded), else a colour swatch.
    if (hasSpeaker && line.portrait && this.scene.textures.exists(line.portrait)) {
      const tex = this.scene.textures.get(line.portrait).getSourceImage();
      const fit = Math.min(70 / tex.width, 88 / tex.height);
      this.portraitImg.setTexture(line.portrait).setScale(fit).clearTint().setVisible(true);
      this.portrait.isFilled = true;
      this.portrait.fillColor = 0x0e0a16;
    } else {
      this.portraitImg.setVisible(false);
      this.portrait.fillColor = hasSpeaker ? line.color ?? 0x888888 : 0x0e0a16;
    }
    this.fullText = line.text;
    this.revealed = 0;
    this.bodyText.setText("");
    this.hint.setVisible(false);

    return new Promise((resolve) => {
      this.typeEvent?.remove();
      this.typeEvent = this.scene.time.addEvent({
        delay: 18,
        repeat: this.fullText.length - 1,
        callback: () => {
          this.revealed++;
          this.bodyText.setText(this.fullText.slice(0, this.revealed));
          if (this.revealed >= this.fullText.length) {
            this.hint.setVisible(true);
            resolve();
          }
        },
      });
    });
  }

  private completeReveal(): void {
    this.typeEvent?.remove();
    this.revealed = this.fullText.length;
    this.bodyText.setText(this.fullText);
    this.hint.setVisible(true);
  }

  private showChoices(choices: DialogueChoice[]): Promise<number> {
    return new Promise((resolve) => {
      this.hint.setVisible(false);
      const buttons: Phaser.GameObjects.Text[] = [];
      const baseX = GAME_WIDTH - 60;
      let y = GAME_HEIGHT - 140;
      choices.forEach((c, i) => {
        const btn = this.scene.add
          .text(baseX, y, `▸ ${c.label}`, {
            fontFamily: "monospace",
            fontSize: "16px",
            color: "#f5f0ff",
            backgroundColor: "#2a2233",
            padding: { x: 10, y: 6 },
          })
          .setOrigin(1, 0)
          .setDepth(2001)
          .setScrollFactor(0)
          .setInteractive({ useHandCursor: true });
        btn.on("pointerover", () => btn.setColor("#ffe66d"));
        btn.on("pointerout", () => btn.setColor("#f5f0ff"));
        btn.on("pointerdown", (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
          e.stopPropagation?.();
          buttons.forEach((b) => b.destroy());
          resolve(i);
        });
        buttons.push(btn);
        this.layer?.add(btn);
        y += 34;
      });
    });
  }

  private attachAdvance(): void {
    this.scene.input.keyboard?.on("keydown-SPACE", this.onAdvance, this);
    this.scene.input.keyboard?.on("keydown-ENTER", this.onAdvance, this);
    this.scene.input.on("pointerdown", this.onAdvance, this);
  }

  private detachAdvance(): void {
    this.scene.input.keyboard?.off("keydown-SPACE", this.onAdvance, this);
    this.scene.input.keyboard?.off("keydown-ENTER", this.onAdvance, this);
    this.scene.input.off("pointerdown", this.onAdvance, this);
  }

  private onAdvance(): void {
    this.advance?.();
  }
}
