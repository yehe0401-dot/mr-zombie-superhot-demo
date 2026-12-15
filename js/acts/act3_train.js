import * as THREE from 'three';
import { createArchMaterials, addBox, addHingedDoor, resolveBoxCollisions } from '../arch_utils.js?v=77';

// ==============================================================================
// ACT 3: 10 节单层昏暗夜行圣殿列车 (10-CAR SINGLE-LEVEL NOCTURNAL EXPRESS)
// - Clean, realistic 1-story passenger carriages (height 3.2m, 276m walkable!)
// - Zero obstructing center stairs: pure Train-to-Busan / Snowpiercer corridor sightlines
// - Car 1..10 escalate 1 -> 2 -> ... -> 10 zombies (each car spawns ONCE)
// - Clearing Car c turns the forward bulkhead bar RED -> GREEN & unlocks gangway
// - 3-layer rushing 3D exterior night city / gantry / tree silhouettes track player Z
// ==============================================================================

export function buildAct3Train() {
  const M = createArchMaterials();
  const g = new THREE.Group();
  const doors = [];
  const destructibles = [];
  const colliders = [];
  const exteriorUnits = [];
  const NUM_CARS = 10;
  const CAR_LEN = 26.0;
  const GANGWAY = 1.6;
  const CAR_STEP = CAR_LEN + GANGWAY; // 27.6m
  const CAR_H = 3.2;

  const dimWall = new THREE.MeshStandardMaterial({ color: 0x5c687e, roughness: 0.84, metalness: 0.08 });
  const dimTrim = new THREE.MeshStandardMaterial({ color: 0x414c60, roughness: 0.78, metalness: 0.16 });
  const dimFloor = new THREE.MeshStandardMaterial({ color: 0x465266, roughness: 0.48, metalness: 0.12 });
  const dimCeil = new THREE.MeshStandardMaterial({ color: 0x394354, roughness: 0.88, metalness: 0.06 });
  const dimSeat = new THREE.MeshStandardMaterial({ color: 0x556278, roughness: 0.80, metalness: 0.06 });
  const dimLampMat = new THREE.MeshBasicMaterial({ color: 0xdceaff });
  const dimGlass = new THREE.MeshStandardMaterial({ color: 0x9ab8dc, transparent: true, opacity: 0.11, roughness: 0.12, metalness: 0.30 });
  const silNear = new THREE.MeshBasicMaterial({ color: 0x0d111a });
  const silMid  = new THREE.MeshBasicMaterial({ color: 0x161d2b });
  const silFar  = new THREE.MeshBasicMaterial({ color: 0x252f42 });
  const winDimWarm = new THREE.MeshBasicMaterial({ color: 0xc2d8f5 });
  const winDimAmber = new THREE.MeshBasicMaterial({ color: 0xf0c278 });

  const carMeta = [];
  const encounters = [];

  for (let c = 0; c < NUM_CARS; c++) {
    const zOff = -c * CAR_STEP;
    const zStart = 6 + zOff;
    const zEnd = -20 + zOff;
    const zMid = -7 + zOff;

    // Single-level carriage floor & sleek 3.2m roof
    addBox(g, 4.8, 0.14, CAR_LEN, 0, -0.07, zMid, dimFloor, false, true);
    addBox(g, 5.1, 0.18, CAR_LEN, 0, CAR_H + 0.05, zMid, dimCeil, false, false);

    // Side walls + wide panoramic single-level night windows
    for (const s of [-1, 1]) {
      addBox(g, 0.22, 0.92, CAR_LEN, s * 2.5, 0.46, zMid, dimWall, false, true);
      addBox(g, 0.22, 0.60, CAR_LEN, s * 2.5, CAR_H - 0.30, zMid, dimWall, false, false);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(25, 1.72), dimGlass);
      pane.position.set(s * 2.52, 1.78, zMid);
      pane.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      g.add(pane);
    }

    // Window mullions, commuter seats (waist-high crouch cover!), overhead handrails & ceiling light strips
    for (let z = 4.5; z >= -18.5; z -= 2.6) {
      const wz = z + zOff;
      for (const s of [-1, 1]) {
        addBox(g, 0.24, CAR_H, 0.26, s * 2.38, CAR_H * 0.5, wz, dimTrim, false, true, colliders);
        if (z < 3.5 && z > -17.0) {
          addBox(g, 0.88, 0.42, 0.54, s * 1.82, 0.21, wz - 1.0, dimSeat, false, true, colliders);
          addBox(g, 0.88, 0.64, 0.14, s * 1.82, 0.66, wz - 1.22, dimTrim, false, true, colliders);
        }
      }
      addBox(g, 4.8, 0.12, 0.16, 0, CAR_H - 0.08, wz, dimCeil, false, false);
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.20), dimLampMat);
      lamp.position.set(0, CAR_H - 0.06, wz - 1.3);
      lamp.rotation.x = Math.PI * 0.5;
      g.add(lamp);
    }

    // End bulkheads (with central 1.45m doorway)
    for (const s of [-1, 1]) {
      addBox(g, 1.65, CAR_H, 0.22, s * 1.60, CAR_H * 0.5, zEnd, dimWall, false, true, colliders);
      if (c === 0) addBox(g, 1.65, CAR_H, 0.22, s * 1.60, CAR_H * 0.5, zStart, dimWall, false, true, colliders);
    }
    addBox(g, 1.6, 0.95, 0.22, 0, CAR_H - 0.48, zEnd, dimWall, false, true);

    let gateCollider = null;
    let gateBar = null;
    if (c < NUM_CARS - 1) {
      const gz = zEnd - GANGWAY * 0.5;
      addBox(g, 1.9, 0.14, GANGWAY + 0.3, 0, -0.07, gz, dimTrim, false, true);
      addBox(g, 2.0, 0.16, GANGWAY + 0.3, 0, CAR_H - 0.02, gz, dimCeil, false, false);
      for (const s of [-1, 1]) {
        addBox(g, 0.14, CAR_H, GANGWAY + 0.2, s * 0.98, CAR_H * 0.5, gz, dimTrim, false, true, colliders);
      }
      const gateOwner = { broken: false };
      gateCollider = { minX: -1.1, maxX: 1.1, minY: 0, maxY: CAR_H, minZ: zEnd - 0.35, maxZ: zEnd + 0.35, owner: gateOwner };
      colliders.push(gateCollider);

      // Glowing RED -> GREEN status bar directly above the single-level forward bulkhead door!
      gateBar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.12), M.lockRed);
      gateBar.position.set(0, 2.34, zEnd + 0.18);
      g.add(gateBar);

      addHingedDoor(g, 0, 0, zEnd + 0.15, 1.40, 2.18, 0, 1, dimWall, dimTrim, doors, destructibles, colliders);
    } else {
      // Car 10 Head Locomotive Armored Bulkhead + Sanctum Core Console
      addBox(g, 4.8, CAR_H, 0.30, 0, CAR_H * 0.5, zEnd, dimTrim, false, true, colliders);
      const altar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.22), new THREE.MeshBasicMaterial({ color: 0x00d8ff }));
      altar.position.set(0, 1.85, zEnd + 0.24);
      g.add(altar);
    }

    if (c === 0) {
      addHingedDoor(g, 0, 0, zStart - 0.15, 1.40, 2.18, Math.PI, -1, dimWall, dimTrim, doors, destructibles, colliders);
    }

    carMeta.push({ index: c, zStart, zEnd, zMid, zOff, gateCollider, gateBar });

    // Escalating single-level aisle spawns for Car c: (c + 1) zombies!
    const allCarSpawns = [
      { x:  0.0, z: -16.5 + zOff }, { x: -0.9, z: -14.8 + zOff },
      { x:  0.9, z: -14.8 + zOff }, { x:  0.0, z: -12.5 + zOff },
      { x: -1.0, z: -10.8 + zOff }, { x:  1.0, z: -10.8 + zOff },
      { x:  0.0, z:  -8.5 + zOff }, { x: -0.9, z:  -6.5 + zOff },
      { x:  0.9, z:  -6.5 + zOff }, { x:  0.0, z:  -4.2 + zOff }
    ];
    encounters.push({
      id: c,
      name: `第 ${c + 1}/${NUM_CARS} 节车厢 · 抽检`,
      // Exact 100-word exam across 10 carriages:
      // Car 1..4: 1+2+3+4 = 10 words (1 core/z); Car 5..10: (5+6+7+8+9+10)*2 = 90 words (2 cores/z) -> 100 words total!
      wordsPerZ: c < 4 ? 1 : 2,
      triggered: false,
      cleared: false,
      spawns: allCarSpawns.slice(0, c + 1)
    });
  }

  // 3 Soft Dim Interior Cabin PointLights dynamically tracking player's current carriage
  const cabinLights = [];
  const cabinLightOffsets = [8.0, -0.5, -8.5];
  for (let i = 0; i < 3; i++) {
    const pt = new THREE.PointLight(0xcbe0ff, 3.6, 13.5, 1.5);
    pt.position.set(0, 2.75, -7 + cabinLightOffsets[i]);
    g.add(pt);
    cabinLights.push(pt);
  }

  // 3-Layer Rushing 3D Exterior City Silhouettes anchored to player Z!
  const exteriorGroup = new THREE.Group();
  g.add(exteriorGroup);
  let sSeed = 7719;
  const srnd = () => { sSeed = (sSeed * 16807) % 2147483647; return (sSeed - 1) / 2147483646; };

  for (let i = 0; i < 8; i++) {
    const z0 = -56 + i * 12;
    for (const s of [-1, 1]) {
      const pole = new THREE.Group();
      addBox(pole, 0.24, 9.0, 0.24, 0, 3.2, 0, silNear, false, false);
      addBox(pole, 1.8, 0.14, 0.14, -s * 0.85, 5.2, 0, silNear, false, false);
      if (i % 3 === 0) {
        const sig = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 0.18), winDimAmber);
        sig.position.set(-s * 0.35, 2.4, 0);
        pole.add(sig);
      }
      pole.position.set(s * 4.4, -0.5, z0);
      exteriorGroup.add(pole);
      exteriorUnits.push({ obj: pole, speed: 34.0, maxZ: 40, spanZ: 96 });
    }
  }

  for (let i = 0; i < 14; i++) {
    const z0 = -75 + i * 9.3;
    for (const s of [-1, 1]) {
      const bGrp = new THREE.Group();
      const bw = 3.8 + srnd() * 4.5, bd = 4.5 + srnd() * 4.5, bh = 6.5 + srnd() * 11.5;
      addBox(bGrp, bw, bh, bd, 0, bh * 0.5 - 2.2, 0, silMid, false, false);
      if (srnd() > 0.35) {
        addBox(bGrp, bw * 0.55, 1.8 + srnd() * 1.8, bd * 0.55, (srnd() - 0.5) * 1.2, bh - 1.4, 0, silMid, false, false);
      } else {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.8, 7), silMid);
        tank.position.set(0, bh - 0.5, 0);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.8, 7), silMid);
        roof.position.set(0, bh + 0.8, 0);
        bGrp.add(tank, roof);
      }
      const faceX = -s * (bw * 0.5 + 0.04);
      const floors = Math.min(5, Math.floor(bh / 2.6));
      for (let fl = 0; fl < floors; fl++) {
        if (srnd() > 0.42) {
          const wDot = new THREE.Mesh(new THREE.PlaneGeometry(1.1 + srnd() * 1.2, 0.42), srnd() > 0.5 ? winDimWarm : winDimAmber);
          wDot.position.set(faceX, 1.2 + fl * 2.3, (srnd() - 0.5) * (bd * 0.55));
          wDot.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          bGrp.add(wDot);
        }
      }
      if (srnd() > 0.5) {
        const crown = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.6, 6), silNear);
        crown.position.set(-s * (bw * 0.5 + 2.2), 1.6, (srnd() - 0.5) * 3.0);
        bGrp.add(crown);
      }
      bGrp.position.set(s * (11.5 + srnd() * 5.5), 0, z0);
      exteriorGroup.add(bGrp);
      exteriorUnits.push({ obj: bGrp, speed: 23.0, maxZ: 55, spanZ: 130 });
    }
  }

  for (let i = 0; i < 10; i++) {
    const z0 = -90 + i * 16;
    for (const s of [-1, 1]) {
      const tw = 6.0 + srnd() * 6.0, th = 18.0 + srnd() * 22.0, td = 7.0 + srnd() * 6.0;
      const sky = new THREE.Group();
      addBox(sky, tw, th, td, 0, th * 0.5 - 3.0, 0, silFar, false, false);
      if (srnd() > 0.4) addBox(sky, 0.35, 6.5, 0.35, 0, th + 0.2, 0, silFar, false, false);
      sky.position.set(s * (27 + srnd() * 11), 0, z0);
      exteriorGroup.add(sky);
      exteriorUnits.push({ obj: sky, speed: 11.0, maxZ: 65, spanZ: 160 });
    }
  }

  function getCarIndexAtZ(z) {
    const idx = Math.floor((6.0 - z) / CAR_STEP);
    return Math.max(0, Math.min(NUM_CARS - 1, idx));
  }

  function onEncounterCleared(enc) {
    const cm = carMeta[enc.id];
    if (!cm) return;
    if (cm.gateCollider && cm.gateCollider.owner) cm.gateCollider.owner.broken = true;
    if (cm.gateBar) cm.gateBar.material = M.openGrn;
  }

  function resetAct() {
    for (const cm of carMeta) {
      if (cm.gateCollider && cm.gateCollider.owner) cm.gateCollider.owner.broken = false;
      if (cm.gateBar) cm.gateBar.material = M.lockRed;
    }
    for (const enc of encounters) {
      enc.triggered = false;
      enc.cleared = false;
    }
  }

  function getFloorHeight() { return 0.0; }

  const minWorldZ = -20 - (NUM_CARS - 1) * CAR_STEP + 0.8;
  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(-2.12, Math.min(2.12, pos.x));
    pos.z = Math.max(minWorldZ, Math.min(5.2, pos.z));
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  return {
    id: 'act3_train',
    actNumber: 3,
    name: '第三幕 · 10节单层夜行圣殿列车',
    nextActId: null,
    isFinalAct: true,
    hospitalWordTheme: false,
    atmosphere: {
      bg: 0x47566e, fog: 0x47566e, fogDensity: 0.017,
      hemiSky: 0xa8c0e4, hemiGround: 0x283244, hemiInt: 0.72,
      sunInt: 0.45, bounceInt: 0.25, backInt: 0.58, isDim: true
    },
    group: g,
    doors,
    destructibles,
    colliders,
    encounters,
    playerSpawn: { x: 0, z: 3.4, yaw: 0 },
    getFloorHeight,
    clampPosition,
    resetAct,
    onEncounterCleared,
    unlockExit() {},
    isExitUnlocked: () => encounters[NUM_CARS - 1].cleared,
    checkEncounterTrigger(pos) {
      const c = getCarIndexAtZ(pos.z);
      const enc = encounters[c];
      if (!enc || enc.triggered) return null;
      if (c === 0 || encounters[c - 1].cleared) return enc;
      return null;
    },
    checkExitReached() { return false; },
    getObjectivePos(pos) {
      const c = getCarIndexAtZ(pos.z);
      return { x: 0, z: carMeta[c].zEnd - 2.0, label: `向前推进 · 第 ${c + 1}/10 节` };
    },
    update(dt, simTime, playerZ = 0) {
      const swayRoll = Math.sin(simTime * 1.45) * 0.007 + Math.sin(simTime * 3.7) * 0.002;
      g.rotation.z = swayRoll;
      exteriorGroup.position.z = playerZ;
      const curCar = getCarIndexAtZ(playerZ);
      const midZ = carMeta[curCar].zMid;
      for (let i = 0; i < cabinLights.length; i++) {
        cabinLights[i].position.z = midZ + cabinLightOffsets[i];
      }
      for (const u of exteriorUnits) {
        u.obj.position.z += u.speed * dt;
        if (u.obj.position.z > u.maxZ) u.obj.position.z -= u.spanZ;
      }
      return { swayRoll, swayBob: Math.sin(simTime * 2.9) * 0.007 };
    }
  };
}
