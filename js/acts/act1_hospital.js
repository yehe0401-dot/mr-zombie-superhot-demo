import * as THREE from 'three';
import { createArchMaterials, addBox, addStairFlightZ, addHingedDoor, resolveBoxCollisions, makeDiegeticTextTexture } from '../arch_utils.js?v=77';
import { DIFF_SELECTOR_WORDS, HORDE_SELECTOR_WORDS } from '../vocab.js?v=135';

// ==============================================================================
// ACT 1: 圣犹大医院 (ST. JUDE HOSPITAL — REALISTIC MULTI-ROOM HOSPITAL ARCHITECTURE)
// - Realistic 3.3m floor-to-ceiling rooms, solid sealed walls (ZERO gaps!),
//   closed doors physically block zombies until you open or blast them open!
// - Flow:
//   1. 2F Room 204 (Patient Ward: bed, IV stand, bedside lamp, tall mullioned window,
//      solid hallway wall + observation glass + solid hinged ward door)
//   2. 2F Hospital Corridor & Nurse Station (wall handrails, closed adjacent ward doors,
//      recessed ceiling lights, enclosed stairwell descending to 1F)
//   3. 1F Main Hospital Lobby (reception counter, waiting chairs, structural columns,
//      Main Double Glass Exit Doors -> Broad Street Act 2!)
// ==============================================================================

export function buildAct1Hospital() {
  const M = createArchMaterials();
  const g = new THREE.Group();
  const doors = [];
  const destructibles = [];
  const colliders = [];

  const trimDark = new THREE.MeshStandardMaterial({ color: 0x9aa6b8, roughness: 0.72, metalness: 0.12 });
  const floorTile = new THREE.MeshStandardMaterial({ color: 0xe4eaf2, roughness: 0.36, metalness: 0.05 });

  // ============================================================================
  // FLOOR 2 (Y = 3.2m, Ceiling = 6.5m -> realistic 3.3m room height!)
  //   - Room 204 (Patient Ward): X [-4.6..+4.6], Z [+4.4..+10.4]
  //   - 2F Corridor:             X [-4.6..+4.6], Z [-1.6..+4.4]
  //   - Enclosed Stairwell:      X [-1.6..+1.6], Z [-7.6..-1.6] (descends Y=3.2 -> Y=0.0)
  // ============================================================================

  // 2F Floors & Realistic 3.3m Dropped Ceiling over Ward + Corridor
  addBox(g, 9.6, 0.20, 12.2, 0, 3.10, 4.4, floorTile, true, true);
  addBox(g, 9.6, 0.22, 12.2, 0, 6.60, 4.4, M.ceil, false, false);
  // 2F Side Walls (X = ±4.7, completely sealed!)
  addBox(g, 0.24, 3.5, 12.4, -4.7, 4.95, 4.4, M.white, false, true, colliders);
  addBox(g, 0.24, 3.5, 12.4,  4.7, 4.95, 4.4, M.white, false, true, colliders);
  // Rear Wall of Room 204 (Z = +10.5)
  addBox(g, 9.6, 3.5, 0.24, 0, 4.95, 10.5, M.white, false, true, colliders);

  // Realistic Baseboard Trim + Corridor Handrails on 2F Walls
  for (const s of [-1, 1]) {
    addBox(g, 0.06, 0.14, 12.0, s * 4.56, 3.27, 4.4, trimDark, false, false);
    addBox(g, 0.08, 0.06, 5.6,  s * 4.52, 4.10, 1.4, M.midGrey, false, false); // hospital corridor handrail
  }
  // Tall Mullioned Exterior Hospital Window on West Wall of Room 204
  const wardWin = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), M.glowWin);
  wardWin.position.set(-4.56, 4.85, 7.6);
  wardWin.rotation.y = Math.PI * 0.5;
  g.add(wardWin);
  for (const wz of [6.5, 7.6, 8.7]) addBox(g, 0.06, 1.95, 0.06, -4.55, 4.85, wz, trimDark, false, false);
  addBox(g, 0.06, 0.06, 3.45, -4.55, 4.85, 7.6, trimDark, false, false);

  // Recessed Ceiling Light Panels in Room 204 & 2F Corridor
  for (const lz of [8.4, 6.2, 2.6, 0.0]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.55), M.glowWin);
    l.position.set(0, 6.48, lz);
    l.rotation.x = Math.PI * 0.5;
    g.add(l);
  }

  // ROOM 204 PARTITION WALL (Z = +4.4) — ZERO GAPS! Sealed flush to doorframe (door X: -0.75..+0.75)!
  // Left solid wall: X [-4.7..-0.75] (width 3.95, center -2.725)
  addBox(g, 3.95, 3.5, 0.24, -2.725, 4.95, 4.4, M.white, true, true, colliders);
  // Right wall with realistic 2-Shot Shatterable Hospital Observation Glass Window: X [+0.75..+4.7]
  addBox(g, 3.95, 1.05, 0.24, 2.725, 3.725, 4.4, M.white, true, true, colliders);
  addBox(g, 3.95, 0.90, 0.24, 2.725, 6.15,  4.4, M.white, true, true, colliders);
  const glassObj = { id: 'glass', broken: false, hp: 2, mesh: null, meshes: [], worldPos: new THREE.Vector3(2.725, 4.98, 4.4) };
  const wardGlass = addBox(g, 3.95, 1.55, 0.06, 2.725, 4.98, 4.4, M.glass, false, false, colliders, glassObj);
  glassObj.mesh = wardGlass;
  glassObj.meshes = [wardGlass];
  destructibles.push(glassObj);
  // Lintel above door: X [-0.85..+0.85]
  addBox(g, 1.70, 1.05, 0.24, 0, 6.08, 4.4, M.white, true, true);
  // SOLID Hinged Ward Door at (0, 3.2, 4.4) with diegetic stenciled instruction!
  const wardDoor = addHingedDoor(g, 0, 3.2, 4.4, 1.50, 2.35, 0, 1, M.door, trimDark, doors, destructibles, colliders);
  const wardSignTex = makeDiegeticTextTexture('右键开镜 · 选难度 / 尸海模式', 'ZERO·TWO·THREE·FOUR | OCEAN', '#111216', 'transparent', '#ff1022');
  const wardSignMat = new THREE.MeshBasicMaterial({ map: wardSignTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  const wardSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.56), wardSignMat);
  wardSignMesh.position.set(0.75, 1.48, 0.042); // mounted directly on the inward-facing door leaf!
  wardDoor.dObj.mesh.add(wardSignMesh);

  // Room 204 Furniture: Realistic Hospital Bed ('bed') + IV Stand + Bedside Cabinet & Lamp ('lamp')
  const bedGrp = new THREE.Group();
  bedGrp.position.set(-2.9, 3.2, 8.2);
  const bedFrame = addBox(bedGrp, 1.30, 0.42, 2.20, 0, 0.26, 0, M.softGrey, true, true);
  const mattress = addBox(bedGrp, 1.22, 0.20, 2.10, 0, 0.57, 0, M.white, true, true);
  addBox(bedGrp, 0.80, 0.12, 0.40, 0, 0.72, 0.78, M.softGrey, true, true); // pillow
  const headboard = addBox(bedGrp, 1.32, 0.92, 0.10, 0, 0.66, 1.06, trimDark, true, true);
  g.add(bedGrp);
  const bedObj = {
    id: 'bed', word: 'bed', phonetic: '/bed/', cn: '[场景器物] 病床',
    color: 0x00b8ff, hex: '#00b8ff',
    mesh: bedGrp, meshes: [bedFrame, mattress, headboard],
    worldPos: new THREE.Vector3(-2.9, 3.85, 8.2), broken: false
  };
  destructibles.push(bedObj);
  colliders.push({ minX: -3.6, maxX: -2.2, minY: 3.2, maxY: 4.2, minZ: 7.0, maxZ: 9.4, owner: bedObj });

  // Bedside Cabinet & Lamp ('lamp')
  const lampGrp = new THREE.Group();
  lampGrp.position.set(-1.6, 3.2, 9.1);
  addBox(lampGrp, 0.52, 0.72, 0.52, 0, 0.36, 0, M.softGrey, true, true);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.28, 8), M.white);
  lampShade.position.set(0, 1.00, 0);
  lampGrp.add(lampShade);
  g.add(lampGrp);
  destructibles.push({
    id: 'lamp', word: 'lamp', phonetic: '/læmp/', cn: '[场景器物] 台灯',
    color: 0x00b8ff, hex: '#00b8ff',
    mesh: lampShade, meshes: [lampShade],
    worldPos: new THREE.Vector3(-1.6, 4.20, 9.1), broken: false
  });
  colliders.push({ minX: -1.9, maxX: -1.3, minY: 3.2, maxY: 4.1, minZ: 8.8, maxZ: 9.4 });

  // 2F Corridor Nurse Station Desk (real waist-high cover on the right side of the hallway!)
  addBox(g, 2.4, 1.05, 0.95, 3.2, 3.725, 1.0, M.white, true, true, colliders);
  addBox(g, 2.45, 0.08, 1.02, 3.2, 4.27, 1.0, trimDark, false, false);

  // 2F Front Stairwell Bulkhead Wall (Z = -1.6) — sealed on both sides of the 2.8m Stairwell Entry (X: -1.4..+1.4)!
  addBox(g, 3.3, 3.5, 0.24, -3.05, 4.95, -1.6, M.white, true, true, colliders);
  addBox(g, 3.3, 3.5, 0.24,  3.05, 4.95, -1.6, M.white, true, true, colliders);

  // ============================================================================
  // ENCLOSED HOSPITAL STAIRWELL (X: -1.45..+1.45, Z: -1.6 -> -7.6, Y: 3.2 -> 0.0)
  // ============================================================================
  addStairFlightZ(g, 0, 2.8, 0.0, 3.2, -7.6, -1.6, 16, M.stair);
  // Solid Stairwell Side Walls so neither player nor zombies can ever fall off or clip through!
  addBox(g, 0.24, 6.8, 6.2, -1.52, 3.3, -4.6, M.white, true, true, colliders);
  addBox(g, 0.24, 6.8, 6.2,  1.52, 3.3, -4.6, M.white, true, true, colliders);
  addBox(g, 3.3, 0.24, 6.4, 0, 6.60, -4.6, M.ceil, false, false);

  // ============================================================================
  // FLOOR 1: MAIN HOSPITAL LOBBY & ENTRANCE (Y = 0.0, Ceiling = 4.6m, X: -6.0..+6.0, Z: -7.6..-19.2)
  // ============================================================================
  addBox(g, 12.6, 0.18, 12.2, 0, -0.09, -13.4, floorTile, false, true);
  addBox(g, 12.6, 0.24, 12.2, 0, 4.65, -13.4, M.ceil, false, false);
  // Lobby Side Walls & Rear Wall (sealed around Stairwell Exit at Z = -7.6!)
  addBox(g, 0.26, 4.8, 12.4, -6.1, 2.4, -13.4, M.white, false, true, colliders);
  addBox(g, 0.26, 4.8, 12.4,  6.1, 2.4, -13.4, M.white, false, true, colliders);
  addBox(g, 4.6,  4.8, 0.26, -3.8, 2.4, -7.6, M.white, true, true, colliders);
  addBox(g, 4.6,  4.8, 0.26,  3.8, 2.4, -7.6, M.white, true, true, colliders);

  // Lobby Architectural Columns, Floor-to-Ceiling Side Windows & Recessed Ceiling Lights
  for (const s of [-1, 1]) {
    addBox(g, 0.45, 4.6, 0.45, s * 3.6, 2.3, -11.2, M.softGrey, true, true, colliders);
    addBox(g, 0.45, 4.6, 0.45, s * 3.6, 2.3, -15.6, M.softGrey, true, true, colliders);
    const lWin = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 2.6), M.glowWin);
    lWin.position.set(s * 5.94, 2.3, -13.4);
    lWin.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    g.add(lWin);
  }
  for (const lz of [-10.0, -13.4, -16.8]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.65), M.glowWin);
    l.position.set(0, 4.52, lz);
    l.rotation.x = Math.PI * 0.5;
    g.add(l);
  }

  // Lobby L-Shaped Front Reception Desk + Waiting Room Benches (Waist-High Cover!)
  addBox(g, 3.2, 1.05, 0.95, -3.6, 0.525, -13.0, M.white, true, true, colliders);
  addBox(g, 3.26, 0.08, 1.02, -3.6, 1.07, -13.0, trimDark, false, false);
  addBox(g, 2.4, 0.85, 0.75,  3.8, 0.425, -12.6, M.softGrey, true, true, colliders);
  addBox(g, 1.6, 0.92, 0.85,  1.2, 0.46,  -15.2, M.white, true, true, colliders);

  // MAIN HOSPITAL DOUBLE GLASS EXIT DOORS (Z = -19.2) -> Broad Street (Act 2)!
  addBox(g, 4.8, 4.8, 0.28, -3.7, 2.4, -19.2, M.white, true, true, colliders);
  addBox(g, 4.8, 4.8, 0.28,  3.7, 2.4, -19.2, M.white, true, true, colliders);
  addBox(g, 3.0, 1.8, 0.28,  0.0, 3.9, -19.2, M.white, true, true);
  const exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.9), new THREE.MeshBasicMaterial({ color: 0xc8d4e5 }));
  exitGlow.position.set(0, 1.45, -19.7);
  g.add(exitGlow);

  const exitOwner = { broken: false };
  const exitCollider = { minX: -1.6, maxX: 1.6, minY: 0, maxY: 3.2, minZ: -19.5, maxZ: -18.9, owner: exitOwner };
  colliders.push(exitCollider);
  const exitBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.16), M.lockRed);
  exitBar.position.set(0, 2.95, -18.98);
  g.add(exitBar);

  const mainExit = addHingedDoor(g, 0, 0, -19.05, 2.2, 2.75, 0, 1, M.door, trimDark, doors, destructibles, colliders);
  mainExit.dObj.onBreak = () => unlockExit();
  // Diegetic stenciled warning right on the 1F Hospital Main Exit Door (30:00 countdown!)
  const exitSignTex = makeDiegeticTextTexture('在列车启动之前消灭他们', '倒计时  30:00', '#ff1022', 'rgba(17,18,22,0.92)', '#ff1022');
  const exitSignMat = new THREE.MeshBasicMaterial({ map: exitSignTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  const exitSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 0.84), exitSignMat);
  exitSignMesh.position.set(1.10, 1.68, 0.042);
  mainExit.dObj.mesh.add(exitSignMesh);

  // Prominent 3D floating "从这里出去 →" Exit Indicator right in front of the 1F Hospital Main Exit Door!
  const exitIndTex = makeDiegeticTextTexture('出口 · 从这里出去 ↓', 'EXIT TO STREET', '#ffffff', 'rgba(0,168,85,0.92)', '#00d66b');
  const exitIndSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: exitIndTex, transparent: true }));
  exitIndSpr.scale.set(2.4, 0.96, 1);
  exitIndSpr.position.set(0, 3.65, -17.6);
  exitIndSpr.raycast = () => {}; // Never block gunshots or LOS raycasts!
  g.add(exitIndSpr);

  // Single Iconic 4-Core Difficulty Selector Zombie standing right in front of the player!
  // Right-click Truth-Glasses -> shows all 4 cores at once:
  //   ZERO  -> 难度：0（无核心 · 不可进车站）
  //   TWO   -> 难度：小学（全词显示 · 单核）
  //   THREE -> 难度：高中（半词提示 · 双核）
  //   FOUR  -> 难度：大学（无词盲拼 · 三核）
  const encounters = [
    {
      id: 0, name: '204病房 · 难度抉择 / 尸海入口', wordsPerZ: 4, triggered: false, cleared: false,
      isDifficultySelector: true,
      spawns: [
        {
          x: -0.75, z: 5.4, isCore: true, isSelector: true,
          forcedWords: DIFF_SELECTOR_WORDS,
          headTag: '右键选难度', headSub: 'ZERO / TWO / THREE / FOUR', headColor: '#00d8ff'
        },
        {
          x: 1.15, z: 5.4, isCore: true, isSelector: true,
          forcedWords: HORDE_SELECTOR_WORDS,
          headTag: '尸海模式', headSub: '右键输入 OCEAN 直接进入', headColor: '#ff1022'
        }
      ]
    }
  ];

  let exitUnlocked = false;
  function unlockExit() {
    exitUnlocked = true;
    exitOwner.broken = true;
    exitBar.material = M.openGrn;
  }

  function resetAct() {
    exitUnlocked = false;
    exitOwner.broken = false;
    exitBar.material = M.lockRed;
    for (const enc of encounters) {
      enc.triggered = false;
      enc.cleared = false;
    }
  }

  function getFloorHeight(x, z) {
    if (z >= -1.6) return 3.2;
    if (z < -1.6 && z > -7.6) {
      const t = (z - (-7.6)) / (-1.6 - (-7.6));
      return t * 3.2;
    }
    return 0.0;
  }

  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(-5.7, Math.min(5.7, pos.x));
    pos.z = Math.max(-19.2, Math.min(10.1, pos.z));
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  return {
    id: 'act1_hospital',
    actNumber: 1,
    name: '第一幕 · 圣犹大医院',
    nextActId: 'act2_street',
    hospitalWordTheme: true,
    atmosphere: {
      bg: 0xedf0f4, fog: 0xedf0f4, fogDensity: 0.022,
      hemiSky: 0xffffff, hemiGround: 0xe8edf4, hemiInt: 1.55,
      sunInt: 1.45, bounceInt: 0.85, backInt: 1.05, isDim: false
    },
    group: g,
    doors,
    destructibles,
    colliders,
    encounters,
    playerSpawn: { x: 0.3, z: 8.6, yaw: 0.0 },
    getFloorHeight,
    clampPosition,
    resetAct,
    unlockExit,
    isExitUnlocked: () => exitUnlocked,
    checkEncounterTrigger() {
      if (!encounters[0].triggered) return encounters[0];
      return null;
    },
    checkExitReached(pos) {
      return exitUnlocked && Math.abs(pos.x) < 2.2 && pos.z < -18.2;
    },
    getObjectivePos(pos) {
      if (!encounters[0].cleared) return { x: 0.2, z: 5.4, label: '右键输入核心词选难度' };
      if (pos.z > -1.5) return { x: 0.0, z: -4.5, label: '下楼梯前往出口' };
      return { x: 0.0, z: -19.0, label: '医院大门出口' };
    },
    update(dt, simTime) {
      exitIndSpr.position.y = 3.65 + Math.sin((simTime || 0) * 3.5) * 0.12;
      return { swayRoll: 0, swayBob: 0 };
    }
  };
}
