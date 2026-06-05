import Phaser from "phaser";
import { COLORS, ABILITIES, DEMON_BAR, GAME_WIDTH, GAME_HEIGHT } from "../config";
import { LEVELS, type LevelDef } from "../data/levels";
import { Player } from "../entities/Player";
import { ART, refreshPlayer } from "../art/register";
import { fragmentsToForm } from "../art/playerArt";
import { lerpColor } from "../art/pixelArt";
import { Orb } from "../entities/Orb";
import { Breakable, type LootKind } from "../entities/Breakable";
import { Enemy } from "../entities/Enemy";
import { BloodPickup } from "../entities/BloodPickup";
import { EnemyProjectile } from "../entities/EnemyProjectile";
import { ElderTree } from "../entities/ElderTree";
import { ENEMY_DEFS } from "../data/enemyDefs";
import { Npc } from "../entities/Npc";
import { NPC_SCRIPTS } from "../data/npcScripts";
import { DialogueManager } from "../systems/DialogueManager";
import { DemonBar } from "../systems/DemonBar";
import { AbilitySystem } from "../systems/AbilitySystem";
import { TimeStopController } from "../systems/TimeStopController";
import { GameState } from "../systems/GameState";
import { SaveManager } from "../systems/SaveManager";

interface GameSceneData {
  levelId: string;
}

/**
 * GameScene — one playable level. Builds geometry from a LevelDef, runs the
 * player, abilities (orb shot, time stop), the demon bar, and resolves the two
 * ways a level ends: death (health 0 OR demon bar full) or the time portal.
 */
export class GameScene extends Phaser.Scene {
  private def!: LevelDef;
  private player!: Player;
  private demonBar = new DemonBar();
  private abilities = new AbilitySystem();
  private timeStop = new TimeStopController();
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private orbs!: Phaser.GameObjects.Group;
  private breakables!: Phaser.Physics.Arcade.StaticGroup;
  private enemies: Enemy[] = [];
  private bloodPickups: BloodPickup[] = [];
  private enemyShots: EnemyProjectile[] = [];
  private boss?: ElderTree;
  private doors!: Phaser.Physics.Arcade.StaticGroup;
  private arenaLocked = false;
  private bossDefeated = false;
  private arenaCamScrollX = 0;
  private npcs: Npc[] = [];
  private dialogue!: DialogueManager;
  private nearbyNpc?: Npc;
  private ruins?: Phaser.GameObjects.TileSprite;
  private farTrees?: Phaser.GameObjects.TileSprite;
  private portal?: Phaser.GameObjects.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    jump: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    shoot: Phaser.Input.Keyboard.Key;
    timeStop: Phaser.Input.Keyboard.Key;
    heal: Phaser.Input.Keyboard.Key;
    interact: Phaser.Input.Keyboard.Key;
  };
  private climbZones: Phaser.Geom.Rectangle[] = [];
  private spikes!: Phaser.Physics.Arcade.StaticGroup;
  private bigTrees: Phaser.GameObjects.Sprite[] = [];
  private caveVeil?: Phaser.GameObjects.Rectangle;
  private surfaceVeil?: Phaser.GameObjects.Rectangle;
  private runBlood = 0;
  private ended = false;
  // Orb charging.
  private charging = false;
  private chargeStart = 0;
  private chargeGfx?: Phaser.GameObjects.Image;

  constructor() {
    super("GameScene");
  }

  create(data: GameSceneData): void {
    this.def = LEVELS[data.levelId];
    this.ended = false;
    this.runBlood = 0;
    this.demonBar.reset();
    this.abilities = new AbilitySystem();
    this.timeStop = new TimeStopController();
    this.boss = undefined;
    this.arenaLocked = false;
    this.bossDefeated = false;
    this.doors = this.physics.add.staticGroup();

    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.physics.world.setBounds(0, 0, this.def.worldWidth, this.def.worldHeight);
    this.cameras.main.setBounds(0, 0, this.def.worldWidth, this.def.worldHeight);

    this.dialogue = new DialogueManager(this);

    // Keep the player sprite's "form" in sync with collected fragments.
    refreshPlayer(this, fragmentsToForm(GameState.data.fragments));

    this.buildBackground();
    this.buildCave();
    this.buildPlatforms();
    this.buildClimbables();
    this.buildSpikes();
    this.buildProps();
    this.buildBreakables();
    this.buildNpcs();
    this.buildTutorials();

    // Player.
    this.player = new Player(this, this.def.playerSpawn.x, this.def.playerSpawn.y);
    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.overlap(this.player, this.spikes, () => this.spikeHurt());
    // Follow horizontally; the vertical scroll is managed in update() so the
    // surface sits near the bottom of the view (no empty black below).
    this.cameras.main.startFollow(this.player, true, 0.1, 0);
    this.player.once("died", () => this.endLevel(false));

    // Orbs (pooled projectiles).
    this.orbs = this.add.group({ classType: Orb, maxSize: 24, runChildUpdate: false });
    this.physics.add.collider(this.orbs, this.platforms, (orb) => (orb as Orb).kill());
    this.physics.add.overlap(this.orbs, this.breakables, (orb, box) => {
      const o = orb as Orb;
      (box as Breakable).hit(o.damage);
      o.kill();
    });

    // Blood pickups (walk over to collect). Colliders are added per-drop.
    this.bloodPickups = [];

    this.buildEnemies();
    this.buildBoss();
    this.buildPortal();
    this.bindInput();

    // HUD overlay scene.
    this.scene.launch("UIScene", { gameScene: this });
  }

  private buildBackground(): void {
    if (this.def.theme === "forest") {
      this.add.image(0, 0, ART.forestSky).setOrigin(0).setScrollFactor(0).setDepth(-100);
      this.farTrees = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, ART.forestFar).setOrigin(0).setScrollFactor(0).setDepth(-92);
      this.ruins = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, ART.forestNear).setOrigin(0).setScrollFactor(0).setDepth(-88);
      // Drifting fireflies.
      this.add
        .particles(0, 0, "pixel", {
          x: { min: 0, max: this.def.worldWidth },
          y: { min: 150, max: 470 },
          lifespan: 2600,
          speedX: { min: -14, max: 14 },
          speedY: { min: -14, max: 14 },
          scale: { min: 1, max: 2.5 },
          alpha: { start: 0.9, end: 0 },
          tint: [0x9ff0a0, 0xfff0a0, 0x9fe0ff],
          frequency: 180,
          quantity: 1,
        })
        .setDepth(-2);
      return;
    }
    // Default: dusk sky + ruins band.
    this.add.image(0, 0, ART.sky).setOrigin(0).setScrollFactor(0).setDepth(-100);
    this.ruins = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, ART.ruins).setOrigin(0).setScrollFactor(0).setDepth(-90);
  }

  private buildEnemies(): void {
    this.enemies = [];
    const ctx = {
      player: this.player,
      timeStop: this.timeStop,
      dropBlood: (x: number, y: number, amount: number) => this.dropBlood(x, y, amount),
      spawnEnemyShot: (x: number, y: number, tx: number, ty: number, speed: number, damage: number, tex: string) =>
        this.spawnEnemyShot(x, y, tx, ty, speed, damage, tex),
    };
    for (const e of this.def.enemies ?? []) {
      const def = ENEMY_DEFS[e.type];
      if (!def) continue;
      this.enemies.push(new Enemy(this, e.x, e.y, def, ctx));
    }
    if (this.enemies.length) {
      this.physics.add.collider(this.enemies, this.platforms);
      this.physics.add.overlap(this.orbs, this.enemies, (orb, enemy) => {
        const o = orb as Orb;
        (enemy as Enemy).takeDamage(o.damage);
        o.kill();
      });
    }
  }

  private buildBoss(): void {
    if (!this.def.boss) return;
    this.boss = new ElderTree(this, this.def.boss.x, this.def.boss.y, {
      player: this.player,
      timeStop: this.timeStop,
      arenaLeftX: this.def.arena?.leftDoorX ?? this.def.boss.x - 480,
      spawnEnemyShot: (x, y, tx, ty, speed, damage, tex) => this.spawnEnemyShot(x, y, tx, ty, speed, damage, tex),
      spawnSpikeWave: (fromX, toX, yy) => this.spawnSpikeWave(fromX, toX, yy),
      onDefeated: (x, y) => this.onBossDefeated(x, y),
    });
    this.physics.add.overlap(this.orbs, this.boss, (orb) => {
      const o = orb as Orb;
      this.boss?.takeDamage(o.damage);
      o.kill();
    });
  }

  /** Seal the arena: drop a thorn door behind and ahead, trapping the player. */
  private lockArena(): void {
    if (this.arenaLocked || !this.def.arena) return;
    this.arenaLocked = true;
    // Freeze the camera centred on the arena for the whole fight.
    const center = (this.def.arena.leftDoorX + this.def.arena.rightDoorX) / 2;
    const cam = this.cameras.main;
    cam.stopFollow();
    this.arenaCamScrollX = Phaser.Math.Clamp(center - cam.width / 2, 0, this.def.worldWidth - cam.width);
    for (const dx of [this.def.arena.leftDoorX, this.def.arena.rightDoorX]) {
      const door = this.add.sprite(dx, 500, ART.door).setOrigin(0.5, 1).setDepth(6);
      this.physics.add.existing(door, true);
      (door.body as Phaser.Physics.Arcade.StaticBody).setSize(28, 240).setOffset(0, 0);
      this.doors.add(door);
      door.setY(280).setAlpha(0); // slam down
      this.tweens.add({ targets: door, y: 500, alpha: 1, duration: 350, ease: "Bounce.Out" });
    }
    this.physics.add.collider(this.player, this.doors);
    this.cameras.main.shake(250, 0.008);
  }

  private spawnSpikeWave(fromX: number, toX: number, y: number): void {
    const step = 42;
    const n = Math.max(1, Math.floor((toX - fromX) / step));
    for (let i = 0; i < n; i++) {
      const x = fromX + i * step;
      this.time.delayedCall(i * 110, () => {
        if (this.ended) return;
        const ts = this.add.tileSprite(x, y, step, 18, ART.spikes).setOrigin(0, 1).setDepth(2);
        ts.setScale(1, 0.15);
        this.tweens.add({ targets: ts, scaleY: 1, duration: 130 });
        const zone = this.add.zone(x, y - 15, step, 14).setOrigin(0, 0);
        this.physics.add.existing(zone, true);
        const ov = this.physics.add.overlap(this.player, zone, () => this.spikeHurt());
        this.time.delayedCall(1700, () => {
          this.physics.world.removeCollider(ov);
          this.tweens.add({ targets: ts, scaleY: 0.1, alpha: 0, duration: 200, onComplete: () => ts.destroy() });
          zone.destroy();
        });
      });
    }
  }

  private onBossDefeated(x: number, y: number): void {
    this.boss = undefined;
    this.bossDefeated = true;
    // Hand the camera back to the player.
    this.cameras.main.startFollow(this.player, true, 0.1, 0);
    // Open both doors.
    this.doors.getChildren().forEach((d) => {
      const door = d as Phaser.GameObjects.Sprite;
      this.tweens.add({ targets: door, y: 260, alpha: 0, duration: 500, ease: "Sine.In", onComplete: () => door.destroy() });
    });
    // Rewards: 500 blood + a demon fragment.
    this.dropBlood(x, y, 500);
    GameState.data.fragments += 1;
    SaveManager.save();
    refreshPlayer(this, fragmentsToForm(GameState.data.fragments));
    this.flashPickup(x, y - 30, "DEMON FRAGMENT", "#c08bff");
  }

  /** The active boss (for the HUD bar), only while the arena is engaged. */
  getBoss(): ElderTree | undefined {
    return this.arenaLocked && this.boss && !this.boss.isDead() ? this.boss : undefined;
  }

  private dropBlood(x: number, y: number, amount: number): void {
    const b = new BloodPickup(this, x, y, amount);
    this.bloodPickups.push(b);
    this.physics.add.collider(b, this.platforms);
    this.physics.add.overlap(this.player, b, () => this.collectBlood(b));
  }

  private spawnEnemyShot(x: number, y: number, tx: number, ty: number, speed: number, damage: number, tex: string): void {
    const shot = new EnemyProjectile(this, x, y, tx, ty, speed, damage, tex, this.timeStop);
    this.enemyShots.push(shot);
    this.physics.add.collider(shot, this.platforms, () => shot.kill());
    this.physics.add.overlap(this.player, shot, () => {
      if (!this.player.isInvulnerable(this.time.now)) this.player.takeDamage(shot.damage, this.time.now);
      shot.kill();
    });
  }

  private collectBlood(pickup: BloodPickup): void {
    if (!pickup.active) return;
    const amount = pickup.amount;
    this.addBlood(amount);
    this.flashPickup(pickup.x, pickup.y, `+${amount} blood`, "#ff7a8a");
    pickup.destroy();
  }

  private buildPlatforms(): void {
    this.platforms = this.physics.add.staticGroup();
    for (const p of this.def.platforms) {
      const tile = p.h >= 32 ? ART.ground : ART.platform;
      const ts = this.add.tileSprite(p.x + p.w / 2, p.y + p.h / 2, p.w, p.h, tile);
      this.physics.add.existing(ts, true);
      (ts.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
      this.platforms.add(ts);
    }
  }

  /** Dark earth backdrop for underground sections, drawn in world space so it
   *  only fills the view once the camera scrolls below the surface. */
  private buildCave(): void {
    const top = this.def.caveBelow;
    if (top === undefined) return;
    const groundTop = top - 40; // top of the surface floor (its grassy line)
    const w = this.def.worldWidth;

    // Dark earth fills from the grass line down — behind solid floor it's hidden,
    // but it shows through a hole as a dark, empty opening.
    const h = this.def.worldHeight - groundTop;
    this.add.rectangle(0, groundTop, w, h, 0x16100f).setOrigin(0).setDepth(-50);
    for (let i = 0; i < Math.floor(w / 80); i++) {
      const x = 40 + i * 80;
      const y = top + 40 + ((i * 53) % (this.def.worldHeight - top - 60));
      this.add.rectangle(x, y, 3, 3, 0x241a18).setOrigin(0).setDepth(-49);
    }

    // Occlusion veils sit OUTSIDE the floor band (groundTop..top), so the solid
    // ground + grass stays visible from both sides while contents are hidden:
    //  - caveVeil hides the tunnel below the floor when you're on the surface
    //  - surfaceVeil hides the surface above the floor when you're underground
    this.caveVeil = this.add
      .rectangle(0, top, w, this.def.worldHeight - top, 0x05040a)
      .setOrigin(0)
      .setDepth(300);
    this.surfaceVeil = this.add
      .rectangle(0, 0, w, groundTop, 0x05040a)
      .setOrigin(0)
      .setDepth(300)
      .setAlpha(0);
  }

  private buildClimbables(): void {
    this.climbZones = [];
    for (const c of this.def.climbables ?? []) {
      this.climbZones.push(new Phaser.Geom.Rectangle(c.x, c.y, c.w, c.h));
    }
  }

  private buildSpikes(): void {
    this.spikes = this.physics.add.staticGroup();
    for (const s of this.def.spikes ?? []) {
      this.add.tileSprite(s.x, s.y, s.w, 18, ART.spikes).setOrigin(0, 1).setDepth(1); // visual
      const zone = this.add.zone(s.x, s.y - 15, s.w, 13).setOrigin(0, 0); // damage area at the tips
      this.physics.add.existing(zone, true);
      this.spikes.add(zone);
    }
  }

  private spikeHurt(): void {
    const now = this.time.now;
    if (this.player.isInvulnerable(now)) return;
    this.player.takeDamage(18, now);
    this.player.setVelocityY(-320); // bounce off the spikes
  }

  /** True when the player is overlapping a climbable trunk. */
  private onClimbable(): boolean {
    return this.climbZones.some((r) => Phaser.Geom.Rectangle.Contains(r, this.player.x, this.player.y - 24));
  }

  private buildProps(): void {
    this.bigTrees = [];
    for (const prop of this.def.props ?? []) {
      if (prop.type === "bigtree") {
        const t = this.add.sprite(prop.x, prop.y, "tree0").setOrigin(0.5, 1).setDepth(-10).setScale(2.4).play("tree-sway");
        this.bigTrees.push(t);
      } else if (prop.type === "tree") {
        this.add.sprite(prop.x, prop.y, "tree0").setOrigin(0.5, 1).setDepth(-10).play("tree-sway");
        // Leaves drifting down from the canopy.
        this.add
          .particles(prop.x, prop.y - 130, ART.leaf, {
            x: { min: -46, max: 46 },
            y: { min: -20, max: 20 },
            lifespan: 4200,
            speedX: { min: -18, max: 18 },
            speedY: { min: 8, max: 26 },
            gravityY: 10,
            accelerationX: { min: -8, max: 8 },
            rotate: { min: 0, max: 360 },
            scale: { min: 0.7, max: 1 },
            alpha: { start: 0.9, end: 0 },
            frequency: 650,
            quantity: 1,
          })
          .setDepth(-9);
      } else if (prop.type === "bush") {
        // Foreground bush, in front of the player, with a subtle sway.
        this.add.sprite(prop.x, prop.y, "env_bush0").setOrigin(0.5, 1).setDepth(50).play("bush-sway");
      } else {
        this.add.image(prop.x, prop.y, ART.grass).setOrigin(0.5, 1).setDepth(-5);
      }
    }
  }

  private buildBreakables(): void {
    this.breakables = this.physics.add.staticGroup();
    (this.def.breakables ?? []).forEach((b, i) => {
      // Breakables are finite: skip any already destroyed in a prior visit.
      const id = `${this.def.id}:${i}`;
      if (GameState.data.brokenBreakables[id]) return;
      const box = new Breakable(this, b.x, b.y, b.hp ?? 20, b.loot ?? "none");
      box.once("broken", (loot: LootKind, x: number, y: number) => {
        GameState.data.brokenBreakables[id] = true;
        SaveManager.save();
        this.onBreakableBroken(loot, x, y);
      });
      this.breakables.add(box);
    });
  }

  private buildNpcs(): void {
    this.npcs = [];
    for (const n of this.def.npcs ?? []) {
      if (n.requiresFlag && !GameState.hasFlag(n.requiresFlag)) continue;
      this.npcs.push(
        new Npc(this, {
          x: n.x,
          y: n.y,
          name: n.name,
          color: n.color,
          sprite: n.sprite,
          lines: n.lines ?? [],
          script: n.script,
        })
      );
    }
  }

  /** Floating in-world control hints (the tutorial level teaches the controls here). */
  private buildTutorials(): void {
    for (const t of this.def.tutorials ?? []) {
      this.add
        .text(t.x, t.y, t.text, {
          fontFamily: "monospace",
          fontSize: "15px",
          color: "#cdbfe6",
          align: "center",
          lineSpacing: 4,
        })
        .setOrigin(0.5)
        .setAlpha(0.85)
        .setDepth(40);
    }
  }

  private buildPortal(): void {
    if (!this.def.portal) return;
    // A flag-gated portal stays hidden until the story reveals it.
    const gate = this.def.portalRequiresFlag;
    if (gate && !GameState.hasFlag(gate)) return;
    this.spawnPortal();
  }

  private spawnPortal(): void {
    if (this.portal || !this.def.portal) return;
    const { x, y } = this.def.portal;
    const portal = this.add.sprite(x, y, ART.portal).setDepth(-1);
    this.physics.add.existing(portal, true);
    (portal.body as Phaser.Physics.Arcade.StaticBody).setSize(48, 96);
    // Swirl + breathe.
    this.tweens.add({ targets: portal, scaleX: { from: 0.92, to: 1.06 }, scaleY: { from: 1.04, to: 0.96 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.InOut" });
    this.tweens.add({ targets: portal, alpha: { from: 0.82, to: 1 }, duration: 600, yoyo: true, repeat: -1 });
    // Motes spiralling around it.
    this.add
      .particles(x, y, "pixel", {
        speed: { min: 10, max: 30 },
        angle: { min: 0, max: 360 },
        lifespan: 900,
        scale: { min: 1, max: 2.5 },
        alpha: { start: 0.8, end: 0 },
        tint: [0x8a6ff0, 0x57e7d0],
        frequency: 90,
        quantity: 1,
        emitZone: { type: "edge", source: new Phaser.Geom.Ellipse(0, 0, 56, 96), quantity: 24 } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      })
      .setDepth(-1);
    this.physics.add.overlap(this.player, portal, () => this.endLevel(true));
    this.portal = portal;
  }

  /** Called by NPC scripts (e.g. the old man) to reveal a dormant portal. */
  activatePortal(): void {
    this.spawnPortal();
    if (this.portal) {
      const p = this.portal;
      p.setScale(0);
      this.tweens.add({ targets: p, scale: 1, duration: 500, ease: "Back.Out" });
      this.flashPickup(p.x, p.y - 70, "TIME PORTAL OPENED", "#bfa8ff");
    }
  }

  /** Unlock an ability (used by NPC scripts / cutscene grants). */
  grantAbility(key: "orbShot" | "timeStop" | "heal"): void {
    GameState.data.abilities[key].unlocked = true;
    SaveManager.save();
  }

  getDialogue(): DialogueManager {
    return this.dialogue;
  }

  isSafe(): boolean {
    return !!this.def.safe;
  }

  isDialogueActive(): boolean {
    return this.dialogue.active;
  }

  private bindInput(): void {
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.keys = {
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      jump: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      shoot: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
      timeStop: kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
      heal: kb.addKey(Phaser.Input.Keyboard.KeyCodes.L),
      interact: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
    };
    // Right-click should not open the browser menu (it holds time-stop).
    this.input.mouse?.disableContextMenu();
    // Hold left mouse to charge the orb; release to fire toward the cursor.
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (p.leftButtonDown()) this.beginCharge();
    });
    this.input.on("pointerup", (p: Phaser.Input.Pointer) => {
      if (p.leftButtonReleased()) this.releaseCharge();
    });
  }

  update(time: number, delta: number): void {
    if (this.ended) return;
    const dt = delta / 1000;

    const cam = this.cameras.main;
    if (this.arenaLocked && !this.bossDefeated) {
      // Boss fight: hold the camera fixed, centred on the arena.
      cam.scrollX = Phaser.Math.Linear(cam.scrollX, this.arenaCamScrollX, 0.12);
      cam.scrollY = Phaser.Math.Linear(cam.scrollY, 0, 0.12);
    } else {
      // Vertical camera: on the surface keep the view at the top (ground near
      // the bottom, sky above); underground, centre on the player.
      const underground = this.def.caveBelow !== undefined && this.player.y >= this.def.caveBelow;
      const maxY = Math.max(0, this.def.worldHeight - cam.height);
      const targetY = underground ? Phaser.Math.Clamp(this.player.y - cam.height * 0.5, 0, maxY) : 0;
      cam.scrollY = Phaser.Math.Linear(cam.scrollY, targetY, 0.12);
    }

    const scrollX = cam.scrollX;
    if (this.farTrees) this.farTrees.tilePositionX = scrollX * 0.18;
    if (this.ruins) this.ruins.tilePositionX = scrollX * 0.35;

    // A climbed tree turns translucent so the player reads in front of the canopy.
    if (this.bigTrees.length) {
      const targetA = this.player.climbing ? 0.45 : 1;
      for (const t of this.bigTrees) t.setAlpha(Phaser.Math.Linear(t.alpha, targetA, 0.2));
    }
    // Tunnel/surface occlusion: hide whichever side the player isn't in.
    if (this.def.caveBelow !== undefined && this.caveVeil && this.surfaceVeil) {
      const underground = this.player.y >= this.def.caveBelow;
      this.caveVeil.setAlpha(Phaser.Math.Linear(this.caveVeil.alpha, underground ? 0 : 1, 0.25));
      this.surfaceVeil.setAlpha(Phaser.Math.Linear(this.surfaceVeil.alpha, underground ? 1 : 0, 0.25));
    }

    // While a conversation is open, freeze the player and pause the demon bar
    // so the player is never killed mid-sentence. Combat resumes on dismiss.
    if (this.dialogue.active) {
      this.player.setVelocityX(0);
      this.player.updateVisual();
      if (this.timeStop.active) this.timeStop.disengage();
      return;
    }

    this.player.handleInput(this.cursors, this.keys, this.onClimbable());
    this.player.updateVisual();
    this.updateNpcInteraction(time);

    // Orb charging: J or left-mouse held grows the shot (and the demon bar).
    if (Phaser.Input.Keyboard.JustDown(this.keys.shoot)) this.beginCharge();
    if (Phaser.Input.Keyboard.JustUp(this.keys.shoot)) this.releaseCharge();
    if (this.charging) this.updateCharge(time, dt);

    // Time-stop: held as long as right-mouse (or K) is down; costs demon bar.
    this.updateTimeStop();

    if (Phaser.Input.Keyboard.JustDown(this.keys.heal)) this.tryHeal(time);

    this.timeStop.update(time);

    // Enemies (frozen while time is stopped).
    const frozen = this.timeStop.active;
    for (const e of this.enemies) if (e.active) e.tick(time, dt, frozen);

    // Boss arena: seal it once the player crosses in; tick the boss while engaged.
    if (this.def.arena && !this.arenaLocked && !this.bossDefeated && this.player.x > this.def.arena.triggerX) {
      this.lockArena();
    }
    if (this.arenaLocked && this.boss && !this.boss.isDead()) this.boss.tick(dt);

    // Safe hubs (the village) have no demon-bar threat. Elsewhere the bar
    // RECOVERS when idle and rises from using demon powers (time-stop here;
    // orb-charging and heal add corruption where they happen).
    if (!this.def.safe) {
      if (this.timeStop.active) this.demonBar.addCorruption(DEMON_BAR.timeStopPerSec * dt);
      this.demonBar.update(dt);
      if (this.demonBar.full) this.endLevel(false);
    }
  }

  private updateNpcInteraction(_time: number): void {
    this.nearbyNpc = undefined;
    for (const npc of this.npcs) {
      if (npc.updateProximity(this.player.x, this.player.y) && !this.nearbyNpc) {
        this.nearbyNpc = npc;
      }
    }
    const wantsTalk = Phaser.Input.Keyboard.JustDown(this.keys.interact);
    if (this.nearbyNpc && wantsTalk) {
      const npc = this.nearbyNpc;
      npc.hidePrompt();
      this.player.setVelocityX(0);
      const scriptId = npc.getScript();
      if (scriptId && NPC_SCRIPTS[scriptId]) {
        void NPC_SCRIPTS[scriptId](this);
      } else {
        void this.dialogue.run(npc.getLines());
      }
    }
  }

  /** Where the player "casts" from — roughly the hands at chest height. */
  private castOrigin(): { x: number; y: number } {
    return { x: this.player.x + this.player.facing * 7, y: this.player.y - 38 };
  }

  private beginCharge(): void {
    const now = this.time.now;
    if (this.charging || this.ended || this.dialogue.active) return;
    if (!this.abilities.canUse("orbShot", now)) return;
    this.charging = true;
    this.chargeStart = now;
    const o = this.castOrigin();
    // The detailed orb sprite gathering energy in the hands.
    this.chargeGfx = this.add.image(o.x, o.y, "orb").setDepth(60).setScale(0.5);
  }

  /** 0..1 charge fraction held so far. */
  private chargeFraction(now: number): number {
    return Math.min(1, (now - this.chargeStart) / ABILITIES.orbShot.charge.maxMs);
  }

  private updateCharge(now: number, dt: number): void {
    const f = this.chargeFraction(now);
    const charge = ABILITIES.orbShot.charge;
    if (this.chargeGfx) {
      // Loads in the hands, not at the feet; grows + warms up as it charges.
      const o = this.castOrigin();
      const pulse = 1 + Math.sin(now / 60) * 0.06;
      this.chargeGfx.setPosition(o.x, o.y);
      this.chargeGfx.setScale((0.5 + f * 1.1) * pulse);
      this.chargeGfx.setRotation(now / 220);
      // Warms white → orange while charging; flashes red at max damage.
      if (f >= 1) {
        this.chargeGfx.setTint(Math.floor(now / 80) % 2 === 0 ? 0xff2a1a : 0xffffff);
      } else {
        this.chargeGfx.setTint(lerpColor(0xffffff, 0xff7a2a, f));
      }
    }
    // Holding pours into the demon bar (no effect in safe hubs).
    if (!this.def.safe) this.demonBar.spike(charge.demonPerSec * dt);
  }

  private releaseCharge(): void {
    if (!this.charging) return;
    this.charging = false;
    const now = this.time.now;
    const f = this.chargeFraction(now);
    this.chargeGfx?.destroy();
    this.chargeGfx = undefined;
    this.fireOrb(f, now);
  }

  /** Fire from the hands toward the mouse cursor, scaled by charge fraction f. */
  private fireOrb(f: number, now: number): void {
    if (this.ended || this.dialogue.active) return;
    const stats = this.abilities.orbStats();
    const charge = ABILITIES.orbShot.charge;
    const orb = this.orbs.get() as Orb | null;
    if (!orb) return;

    const o = this.castOrigin();
    const world = this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const ang = Math.atan2(world.y - o.y, world.x - o.x);
    const nx = Math.cos(ang);
    const ny = Math.sin(ang);
    this.player.facing = nx < 0 ? -1 : 1;

    const damage = stats.damage * (1 + f * (charge.maxDamageMult - 1));
    const scale = 1 + f * (charge.maxScaleMult - 1);
    orb.fire(o.x + nx * 12, o.y + ny * 12, nx, ny, stats.speed, damage, stats.lifespanMs, scale);
    // Tint from white (light shot) toward red at full charge.
    orb.setTint(lerpColor(0xffffff, 0xff2a1a, f));
    this.abilities.triggerOrb(now);
  }

  /** Hold right-mouse (or K) to keep time stopped; release to resume. */
  private updateTimeStop(): void {
    if (!this.abilities.isUnlocked("timeStop")) return;
    const want = this.input.activePointer.rightButtonDown() || this.keys.timeStop.isDown;
    if (want && !this.timeStop.active) this.timeStop.engage();
    else if (!want && this.timeStop.active) this.timeStop.disengage();
  }

  private tryHeal(now: number): void {
    if (!this.abilities.canUse("heal", now)) return;
    const stats = this.abilities.healStats();
    this.player.heal(stats.amount);
    this.demonBar.spike(stats.demonBarSpike); // risk/reward
    this.abilities.triggerHeal(now);
    if (this.demonBar.full) this.endLevel(false);
  }

  private onBreakableBroken(loot: LootKind, x: number, y: number): void {
    if (loot === "blood") {
      this.spawnBlood(x, y, 5);
    } else if (loot === "fragment") {
      // Fragments are picked up automatically and shown briefly; the old man
      // turns them into stews (wired up with the home level).
      GameState.data.fragments += 1;
      SaveManager.save();
      // Gaining a fragment grows the player's form.
      refreshPlayer(this, fragmentsToForm(GameState.data.fragments));
      this.flashPickup(x, y, "DEMON FRAGMENT", "#c08bff");
    }
  }

  private spawnBlood(x: number, y: number, amount: number): void {
    this.addBlood(amount);
    this.flashPickup(x, y, `+${amount} blood`, "#ff7a8a");
  }

  private flashPickup(x: number, y: number, label: string, color: string): void {
    const t = this.add
      .text(x, y, label, { fontFamily: "monospace", fontSize: "14px", color })
      .setOrigin(0.5)
      .setDepth(800);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  // --- accessors for the UI scene --------------------------------------
  getDemonBar(): DemonBar {
    return this.demonBar;
  }
  getPlayer(): Player {
    return this.player;
  }
  getRunBlood(): number {
    return this.runBlood;
  }
  getAbilities(): AbilitySystem {
    return this.abilities;
  }
  isTimeStopped(): boolean {
    return this.timeStop.active;
  }
  getTimeStop(): TimeStopController {
    return this.timeStop;
  }

  addBlood(amount: number): void {
    this.runBlood += amount;
  }

  private endLevel(beaten: boolean): void {
    if (this.ended) return;
    this.ended = true;

    GameState.addBlood(this.runBlood);
    if (beaten) GameState.data.levelsBeaten[this.def.id] = true;
    SaveManager.save();

    const msg = beaten ? "LEVEL COMPLETE" : "YOU DIED";
    const color = beaten ? "#7affb0" : "#ff5a6a";
    this.cameras.main.fade(600, 0, 0, 0);

    const cx = this.cameras.main.midPoint.x;
    const cy = this.cameras.main.midPoint.y;
    this.add
      .text(cx, cy, msg, { fontFamily: "monospace", fontSize: "48px", color })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1000);

    this.time.delayedCall(900, () => {
      this.scene.stop("UIScene");
      this.scene.start("LevelSelectScene");
    });
  }
}
