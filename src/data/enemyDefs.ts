/** Data-driven enemy definitions. Add a new enemy = new entry + its art/anims. */

export interface EnemyAttack {
  damage: number;
  range: number; // how close to land the hit
  windupMs: number; // telegraph before the strike (dodge window)
  recoverMs: number; // pause after striking
}

export interface EnemyDef {
  type: string;
  hp: number;
  moveSpeed: number;
  roamDist: number; // patrol radius around spawn when calm
  aggroRange: number; // notice + chase the player within this
  deaggroRange: number; // give up and return beyond this
  attack: EnemyAttack;
  bloodDrop: number;
  /** Animation key prefix (e.g. "wolf" → wolf-idle/run/attack/death). */
  anims: string;
  /** Display scale + body size for the sprite. */
  scale: number;
  bodyW: number;
  bodyH: number;
  /** Flying enemies hover (no gravity) and move in 2D. */
  flying?: boolean;
  /** If set, the attack fires a projectile instead of striking in melee. */
  ranged?: { speed: number; projectile: string };
  /** Optional colour tint for sprite variants (e.g. the dire wolf). */
  tint?: number;
}

export const ENEMY_DEFS: Record<string, EnemyDef> = {
  wolf: {
    type: "wolf",
    hp: 50, // a full-charge orb (~42) nearly one-shots but it survives
    moveSpeed: 150,
    roamDist: 110,
    aggroRange: 270,
    deaggroRange: 440,
    attack: { damage: 12, range: 46, windupMs: 360, recoverMs: 650 },
    bloodDrop: 10,
    anims: "wolf",
    scale: 1,
    bodyW: 40,
    bodyH: 20,
  },
  bat: {
    type: "bat",
    hp: 40, // a full-charge orb (~42) one-shots it; weaker than the wolf
    moveSpeed: 120,
    roamDist: 70,
    aggroRange: 380, // notices the player from farther than the wolf
    deaggroRange: 600,
    attack: { damage: 10, range: 300, windupMs: 520, recoverMs: 1300 }, // ranged
    bloodDrop: 15,
    anims: "bat",
    scale: 1,
    bodyW: 26,
    bodyH: 22,
    flying: true,
    ranged: { speed: 320, projectile: "eye_shot" },
  },
  direwolf: {
    type: "direwolf",
    hp: 120, // much tougher than a normal wolf
    moveSpeed: 135,
    roamDist: 90,
    aggroRange: 320,
    deaggroRange: 520,
    attack: { damage: 18, range: 58, windupMs: 420, recoverMs: 640 },
    bloodDrop: 500, // a big reward for finding the secret
    anims: "wolf", // reuses the wolf art, scaled up + tinted
    scale: 1.5,
    bodyW: 60,
    bodyH: 30,
    tint: 0xc2604f,
  },
};
