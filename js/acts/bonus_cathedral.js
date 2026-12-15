import * as THREE from 'three';
import { createArchMaterials, addBox, addStairFlightZ, addHingedDoor, resolveBoxCollisions } from '../arch_utils.js';

// ==============================================================================
// BONUS ARENA: 哥特玫瑰窗圣堂 (GOTHIC CATHEDRAL — PRESERVED ARCHITECTURAL SHOWCASE)
// ==============================================================================

export function buildBonusCathedral() {
  const M = createArchMaterials();
  const g = new THREE.Group();
  const doors = [];
  const destructibles = [];
  const colliders = [];

  addBox(g, 16.4, 0.16, 32, 0, -0.08, -6, M.floor, false, true);
  addBox(g, 16.4, 0.24, 32, 0, 11.4, -6, M.ceil, false, false);
  addBox(g, 16.4, 11.6, 0.26, 0, 5.7, -22.1, M.white, false, true);
  addBox(g, 16.4, 11.6, 0.26, 0, 5.7, 10.1, M.white, false, true);

  // Iconic Luminous Gothic Rose Window above the High Altar
  const roseRing = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.55, 16), M.softGrey);
  roseRing.position.set(0, 7.6, -21.9);
  const roseGlow = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), M.glowWin);
  roseGlow.position.set(0, 7.6, -21.92);
  g.add(roseRing, roseGlow);

  // Choir Loft (Y = 3.6, Z: 3.5..10.0) + Dual Side Staircases
  addBox(g, 16.0, 0.22, 6.6, 0, 3.49, 6.7, M.floor, true, true);
  addBox(g, 11.4, 1.0, 0.08, 0, 4.1, 3.45, M.glass, false, false, colliders);
  addStairFlightZ(g, -6.5, 2.2, 0, 3.6, -2.5, 3.5, 18, M.stair);
  addStairFlightZ(g,  6.5, 2.2, 0, 3.6, -2.5, 3.5, 18, M.stair);

  // Raised High Altar Platform (Z: -21.8..-14.5, Y = 0.75)
  addBox(g, 8.0, 0.75, 7.4, 0, 0.375, -18.2, M.stair, true, true);
  addBox(g, 2.6, 1.05, 1.1, 0, 1.275, -18.8, M.white, true, true, colliders);

  // Tall Gothic Columns, Pointed Vault Arches & Pews
  for (const s of [-1, 1]) {
    addBox(g, 0.26, 11.6, 32, s * 8.2, 5.7, -6, M.white, false, true);
    for (let z = 6; z >= -18; z -= 4.8) {
      addBox(g, 0.65, 11.4, 0.65, s * 5.2, 5.7, z, M.softGrey, true, true, colliders);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 5.6), M.glowWin);
      win.position.set(s * 8.04, 5.4, z - 2.4);
      win.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      g.add(win);
      if (z < 1 && z > -14) {
        addBox(g, 3.2, 0.85, 0.48, s * 3.1, 0.425, z, M.white, true, true, colliders);
      }
    }
  }
  addHingedDoor(g, 0, 0, 9.85, 2.2, 3.0, Math.PI, -1, M.door, M.midGrey, doors, destructibles);

  const encounters = [
    { id: 0, name: '圣堂中殿 · 第一波', wordsPerZ: 1, triggered: false, cleared: false, spawns: [{ x: 0, z: -15.5 }, { x: -3.2, z: -12.0 }, { x: 3.2, z: -12.0 }] },
    { id: 1, name: '圣堂祭坛 · 第二波', wordsPerZ: 2, triggered: false, cleared: false, spawns: [{ x: -4.2, z: -16.5 }, { x: 4.2, z: -16.5 }, { x: 0, z: -18.0 }, { x: -2.5, z: -8.0 }, { x: 2.5, z: -8.0 }] }
  ];

  function resetAct() {
    for (const enc of encounters) { enc.triggered = false; enc.cleared = false; }
  }

  function getFloorHeight(x, z) {
    if (z >= 3.5) return 3.6;
    if (z > -2.5 && z < 3.5 && Math.abs(x) >= 5.3) return ((z + 2.5) / 6.0) * 3.6;
    if (z <= -14.5 && Math.abs(x) <= 4.1) return 0.75;
    return 0.0;
  }

  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(-7.6, Math.min(7.6, pos.x));
    pos.z = Math.max(-21.2, Math.min(9.2, pos.z));
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  return {
    id: 'bonus_cathedral',
    actNumber: 4,
    name: '奖励关 · 哥特玫瑰窗圣堂',
    nextActId: null,
    isFinalAct: true,
    hospitalWordTheme: false,
    atmosphere: {
      bg: 0xedf0f4, fog: 0xedf0f4, fogDensity: 0.022,
      hemiSky: 0xffffff, hemiGround: 0xe8edf4, hemiInt: 1.65,
      sunInt: 1.55, bounceInt: 0.95, backInt: 1.15, isDim: false
    },
    group: g,
    doors,
    destructibles,
    colliders,
    encounters,
    playerSpawn: { x: 0, z: 1.2, yaw: 0 },
    getFloorHeight,
    clampPosition,
    resetAct,
    unlockExit() {},
    isExitUnlocked: () => encounters[encounters.length - 1].cleared,
    checkEncounterTrigger() {
      if (!encounters[0].triggered) return encounters[0];
      if (encounters[0].cleared && !encounters[1].triggered) return encounters[1];
      return null;
    },
    checkExitReached() { return false; },
    update() { return { swayRoll: 0, swayBob: 0 }; }
  };
}
