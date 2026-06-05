import Phaser from "phaser";
import { GAME_WIDTH, GAME_HEIGHT } from "../config";
import { buildPlayerTextures, poseKey, RUN_FRAMES, IDLE_FRAMES } from "./playerArt";
import {
  renderSky,
  renderRuins,
  renderGroundTile,
  renderPlatformTile,
  renderTree,
  renderGrassTuft,
  renderBush,
  renderLeaf,
  renderCrate,
  renderOrb,
  renderForestSky,
  renderForestTrees,
  renderBloodDrop,
  renderPortal,
  renderSpikes,
} from "./envArt";
import {
  renderOldMan,
  renderWanderer,
  renderOldWoman,
  renderOldManPortrait,
  renderWandererPortrait,
  renderOldWomanPortrait,
} from "./npcArt";
import { renderUiIcons } from "./uiArt";
import { renderDemonFace } from "./demonArt";
import { renderWolf } from "./wolfArt";
import { renderBat, renderEyeShot } from "./batArt";
import { renderElderTree, renderThorn, renderDoor } from "./treeBossArt";

/** Texture keys used across scenes. */
export const ART = {
  sky: "env_sky",
  ruins: "env_ruins",
  ground: "env_ground",
  platform: "env_platform",
  tree: "tree",
  grass: "env_grass",
  bush: "env_bush",
  leaf: "env_leaf",
  crate: "env_crate",
  demonFace: "demon_face",
  oldMan: "npc_oldman",
  wanderer: "npc_wanderer",
  oldWoman: "npc_oldwoman",
  portraitOldMan: "portrait_oldman",
  portraitWanderer: "portrait_wanderer",
  portraitOldWoman: "portrait_oldwoman",
  forestSky: "env_forest_sky",
  forestFar: "env_forest_far",
  forestNear: "env_forest_near",
  bloodDrop: "env_blood_drop",
  portal: "env_portal",
  spikes: "env_spikes",
  elderTree: "elder_tree",
  thorn: "thorn",
  door: "boss_door",
};

/** Form-independent world/UI textures. Call once at boot. */
export function generateWorldArt(scene: Phaser.Scene): void {
  renderSky(scene, ART.sky, GAME_WIDTH, GAME_HEIGHT);
  renderRuins(scene, ART.ruins, Math.round(GAME_WIDTH * 1.5), GAME_HEIGHT);
  renderGroundTile(scene, ART.ground, 32);
  renderPlatformTile(scene, ART.platform, 24);
  renderTree(scene, ART.tree); // -> tree0..tree3
  renderGrassTuft(scene, ART.grass);
  renderBush(scene, ART.bush); // -> env_bush0/1
  renderLeaf(scene, ART.leaf);
  renderCrate(scene, ART.crate);
  renderOrb(scene, "orb");
  renderDemonFace(scene, ART.demonFace);
  renderOldMan(scene, ART.oldMan); // -> npc_oldman0/1
  renderWanderer(scene, ART.wanderer); // -> npc_wanderer0/1
  renderOldWoman(scene, ART.oldWoman); // -> npc_oldwoman0/1
  renderOldManPortrait(scene, ART.portraitOldMan);
  renderWandererPortrait(scene, ART.portraitWanderer);
  renderOldWomanPortrait(scene, ART.portraitOldWoman);
  renderForestSky(scene, ART.forestSky, GAME_WIDTH, GAME_HEIGHT);
  renderForestTrees(scene, ART.forestFar, Math.round(GAME_WIDTH * 1.4), GAME_HEIGHT, 0x16241a);
  renderForestTrees(scene, ART.forestNear, Math.round(GAME_WIDTH * 1.4), GAME_HEIGHT, 0x0c160e);
  renderBloodDrop(scene, ART.bloodDrop);
  renderPortal(scene, ART.portal);
  renderSpikes(scene, ART.spikes);
  renderWolf(scene, "wolf"); // -> wolf_idle0.., wolf_run0.., wolf_atk0.., wolf_die0..
  renderBat(scene, "bat"); // -> bat_fly0-2, bat_atk0-1, bat_die0-1
  renderEyeShot(scene, "eye_shot");
  renderElderTree(scene, ART.elderTree); // -> elder_tree_idle0/1, elder_tree_roar
  renderThorn(scene, ART.thorn);
  renderDoor(scene, ART.door);
  renderUiIcons(scene);
}

/** (Re)render the player's pose textures for a form level. */
export function refreshPlayer(scene: Phaser.Scene, formLevel: number): void {
  buildPlayerTextures(scene, formLevel);
}

/** Create animations once (they persist in the global anim manager). */
export function createAnims(scene: Phaser.Scene): void {
  const A = scene.anims;
  if (!A.exists("pl-idle")) {
    A.create({ key: "pl-idle", frames: IDLE_FRAMES.map((p) => ({ key: poseKey(p) })), frameRate: 2.2, repeat: -1 });
  }
  if (!A.exists("pl-run")) {
    A.create({ key: "pl-run", frames: RUN_FRAMES.map((p) => ({ key: poseKey(p) })), frameRate: 11, repeat: -1 });
  }
  if (!A.exists("npc-oldman")) {
    A.create({ key: "npc-oldman", frames: [{ key: "npc_oldman0" }, { key: "npc_oldman1" }], frameRate: 1.6, repeat: -1 });
  }
  if (!A.exists("npc-wanderer")) {
    A.create({ key: "npc-wanderer", frames: [{ key: "npc_wanderer0" }, { key: "npc_wanderer1" }], frameRate: 1.6, repeat: -1 });
  }
  if (!A.exists("npc-oldwoman")) {
    A.create({ key: "npc-oldwoman", frames: [{ key: "npc_oldwoman0" }, { key: "npc_oldwoman1" }], frameRate: 1.6, repeat: -1 });
  }
  if (!A.exists("tree-sway")) {
    A.create({
      key: "tree-sway",
      frames: [{ key: "tree0" }, { key: "tree1" }, { key: "tree2" }, { key: "tree3" }],
      frameRate: 5,
      repeat: -1,
    });
  }
  if (!A.exists("bush-sway")) {
    A.create({ key: "bush-sway", frames: [{ key: "env_bush0" }, { key: "env_bush1" }], frameRate: 1.4, repeat: -1, yoyo: true });
  }
  // Wolf.
  const wf = (n: string[]) => n.map((k) => ({ key: k }));
  if (!A.exists("wolf-idle")) A.create({ key: "wolf-idle", frames: wf(["wolf_idle0", "wolf_idle1"]), frameRate: 2, repeat: -1 });
  if (!A.exists("wolf-run")) A.create({ key: "wolf-run", frames: wf(["wolf_run0", "wolf_run1", "wolf_run2", "wolf_run3"]), frameRate: 12, repeat: -1 });
  if (!A.exists("wolf-attack")) A.create({ key: "wolf-attack", frames: wf(["wolf_atk0", "wolf_atk1", "wolf_atk2"]), frameRate: 12, repeat: 0 });
  if (!A.exists("wolf-death")) A.create({ key: "wolf-death", frames: wf(["wolf_die0", "wolf_die1", "wolf_die2"]), frameRate: 8, repeat: 0 });
  // Bat.
  if (!A.exists("bat-fly")) A.create({ key: "bat-fly", frames: wf(["bat_fly0", "bat_fly1", "bat_fly2"]), frameRate: 9, repeat: -1, yoyo: true });
  if (!A.exists("bat-attack")) A.create({ key: "bat-attack", frames: wf(["bat_atk0", "bat_atk1"]), frameRate: 9, repeat: -1 });
  if (!A.exists("bat-death")) A.create({ key: "bat-death", frames: wf(["bat_die0", "bat_die1"]), frameRate: 6, repeat: 0 });
  // Elder Tree boss.
  if (!A.exists("elder-idle")) A.create({ key: "elder-idle", frames: wf(["elder_tree_idle0", "elder_tree_idle1"]), frameRate: 1.2, repeat: -1, yoyo: true });
}
