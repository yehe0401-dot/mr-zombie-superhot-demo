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

export function buildAct3Train(cityAssets = null, matZombieBody = null) {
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
      // WIDE-OPEN REAR DOORWAY at Z = +6.0 looking straight out onto the rushing railway tracks & chasing horde!
      // Low rear safety threshold bar & glowing crimson rear warning lamps
      addBox(g, 1.8, 0.14, 0.35, 0, 0.02, zStart + 0.15, dimTrim, false, true);
      for (const s of [-1, 1]) {
        const rearLamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), M.lockRed);
        rearLamp.position.set(s * 0.92, 2.15, zStart + 0.16);
        g.add(rearLamp);
      }
      // Invisible waist-rail boundary at Z = +5.6 so player can lean right up to the open rear door without falling off!
      colliders.push({ minX: -2.2, maxX: 2.2, minY: 0, maxY: 3.2, minZ: zStart - 0.15, maxZ: zStart + 0.35 });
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

  // 3-Layer Rushing 3D Exterior AMERICAN TOWN BUILDINGS (matching Act 2 Dusk Street!) anchored to player Z!
  const exteriorGroup = new THREE.Group();
  g.add(exteriorGroup);
  let sSeed = 7719;
  const srnd = () => { sSeed = (sSeed * 16807) % 2147483647; return (sSeed - 1) / 2147483646; };

  const townModels = (cityAssets && cityAssets.models) ? cityAssets.models : {};
  const bldgKeys = ['building-a.glb', 'building-b.glb', 'building-c.glb', 'building-d.glb', 'building-e.glb', 'building-f.glb', 'building-g.glb', 'building-h.glb'];
  const skyKeys = ['building-skyscraper-a.glb', 'building-skyscraper-b.glb', 'building-skyscraper-d.glb'];
  const spawnTownProp = (fn, targetH) => {
    const entry = townModels[fn];
    if (!entry) return null;
    const cl = entry.root.clone(true);
    const sc = targetH / Math.max(0.1, entry.size.y);
    cl.scale.setScalar(sc);
    cl.position.set(-entry.center.x * sc, -entry.minY * sc, -entry.center.z * sc);
    const wrap = new THREE.Group();
    wrap.add(cl);
    return wrap;
  };

  // Near Layer: Real American Streetlights & Catenary Poles rushing past right outside the train!
  for (let i = 0; i < 10; i++) {
    const z0 = -56 + i * 11.5;
    for (const s of [-1, 1]) {
      const lamp = spawnTownProp('light-curved.glb', 5.6);
      const pole = new THREE.Group();
      if (lamp) {
        lamp.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        pole.add(lamp);
      } else {
        addBox(pole, 0.24, 7.5, 0.24, 0, 3.2, 0, silNear, false, false);
      }
      pole.position.set(s * 4.8, -0.45, z0);
      exteriorGroup.add(pole);
      exteriorUnits.push({ obj: pole, speed: 30.0, maxZ: 46, spanZ: 115 });
    }
  }

  // Mid Layer: Real Act-2 American Street Buildings & Trees rushing backward on both sides of the tracks!
  for (let i = 0; i < 14; i++) {
    const z0 = -76 + i * 10.5;
    for (const s of [-1, 1]) {
      const bGrp = new THREE.Group();
      const fn = bldgKeys[Math.floor(srnd() * bldgKeys.length)];
      const bh = 8.5 + srnd() * 7.5;
      const bMesh = spawnTownProp(fn, bh);
      if (bMesh) {
        bMesh.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        bGrp.add(bMesh);
      } else {
        addBox(bGrp, 6.0, bh, 6.0, 0, bh * 0.5, 0, silMid, false, false);
      }
      if (srnd() > 0.45) {
        const tr = spawnTownProp('tree-large.glb', 4.4);
        if (tr) {
          tr.position.set(-s * 4.2, 0, (srnd() - 0.5) * 3.0);
          bGrp.add(tr);
        }
      }
      bGrp.position.set(s * (11.5 + srnd() * 3.2), -0.45, z0);
      exteriorGroup.add(bGrp);
      exteriorUnits.push({ obj: bGrp, speed: 24.0, maxZ: 60, spanZ: 147 });
    }
  }

  // Far Layer: American Town Skyscrapers looming through the dusk mist!
  for (let i = 0; i < 10; i++) {
    const z0 = -90 + i * 16.5;
    for (const s of [-1, 1]) {
      const fn = skyKeys[Math.floor(srnd() * skyKeys.length)];
      const skMesh = spawnTownProp(fn, 22.0 + srnd() * 14.0);
      const sky = new THREE.Group();
      if (skMesh) sky.add(skMesh);
      else addBox(sky, 8.0, 24.0, 8.0, 0, 12.0, 0, silFar, false, false);
      sky.position.set(s * (25.0 + srnd() * 8.0), -0.45, z0);
      exteriorGroup.add(sky);
      exteriorUnits.push({ obj: sky, speed: 12.0, maxZ: 70, spanZ: 165 });
    }
  }

  // Bright Rear Door Tail-Spotlight illuminating the rushing steel rails & chasing zombie pack right behind Car 1!
  const rearFlood = new THREE.PointLight(0xdbe8ff, 6.5, 26.0, 1.3);
  rearFlood.position.set(0, 2.5, 9.5);
  g.add(rearFlood);
  const rearFlood2 = new THREE.PointLight(0xff4a58, 3.2, 18.0, 1.4);
  rearFlood2.position.set(0, 2.0, 16.0);
  g.add(rearFlood2);

  // RUSHING RAILWAY TRACKS + RELENTLESS CHASING ZOMBIE HORDE SPRINTING BEHIND THE OPEN REAR DOOR (Z = +6..+44)!
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x263042, roughness: 0.72, metalness: 0.35 });
  const railMat  = new THREE.MeshStandardMaterial({ color: 0x8ea4c4, roughness: 0.35, metalness: 0.75 });
  // Gravel track bed & gleaming twin steel rails stretching behind the moving train
  addBox(g, 5.4, 0.20, 48.0, 0, -0.52, 29.0, trackMat, false, true);
  addBox(g, 0.14, 0.14, 48.0, -0.95, -0.36, 29.0, railMat, false, false);
  addBox(g, 0.14, 0.14, 48.0,  0.95, -0.36, 29.0, railMat, false, false);
  const rushingSleepers = [];
  for (let i = 0; i < 24; i++) {
    const sl = addBox(g, 2.8, 0.10, 0.24, 0, -0.42, 6.5 + i * 1.8, dimTrim, false, false);
    rushingSleepers.push(sl);
  }

  // 36 Relentless Chasing Zombies sprinting right behind the open rear door (100% shootable & endless!)
  let hordeInstMesh = null;
  const hordeTransforms = [];
  const rearDummy = new THREE.Object3D();
  if (cityAssets && cityAssets.hordeZombieGeo) {
    const hMat = matZombieBody || new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.28, metalness: 0.55, flatShading: true });
    for (let i = 0; i < 36; i++) {
      const row = Math.floor(i / 4);
      const col = i % 4;
      const hx = ((col / 3) - 0.5) * 3.4 + (srnd() - 0.5) * 0.55;
      const hz = 7.4 + row * 2.15 + (srnd() - 0.5) * 0.85;
      hordeTransforms.push({
        x: hx, y: -0.32, z: hz,
        homeX: hx, homeZ: hz,
        sc: 0.96 + srnd() * 0.20,
        yaw: Math.PI + (srnd() - 0.5) * 0.25, // facing -Z (sprinting forward toward the open rear train door!)
        phase: srnd() * Math.PI * 2,
        speed: 1.8 + srnd() * 1.6,
        alive: true,
        hp: 3,
        respawnTimer: 0
      });
    }
    hordeInstMesh = new THREE.InstancedMesh(cityAssets.hordeZombieGeo, hMat, hordeTransforms.length);
    hordeInstMesh.castShadow = false;
    hordeInstMesh.receiveShadow = true;
    // Initialize matrices immediately so chasing zombies are 100% visible on Frame 1!
    hordeTransforms.forEach((ht, i) => {
      rearDummy.position.set(ht.x, ht.y, ht.z);
      rearDummy.rotation.set(0.28, ht.yaw, 0);
      rearDummy.scale.setScalar(ht.sc);
      rearDummy.updateMatrix();
      hordeInstMesh.setMatrixAt(i, rearDummy.matrix);
    });
    hordeInstMesh.instanceMatrix.needsUpdate = true;
    g.add(hordeInstMesh);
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
    for (const ht of hordeTransforms) {
      ht.alive = true;
      ht.hp = 3;
      ht.x = ht.homeX;
      ht.z = ht.homeZ;
      ht.respawnTimer = 0;
    }
  }

  function getFloorHeight() { return 0.0; }

  const minWorldZ = -20 - (NUM_CARS - 1) * CAR_STEP + 0.8;
  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(-2.12, Math.min(2.12, pos.x));
    pos.z = Math.max(minWorldZ, Math.min(5.2, pos.z));
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  let trainRunTime = 0;
  return {
    id: 'act3_train',
    actNumber: 3,
    name: '第三幕 · 10节单层夜行圣殿列车',
    nextActId: null,
    isFinalAct: true,
    hospitalWordTheme: false,
    atmosphere: {
      // Matches Act 2 Overcast Dusk-Street mist so the rushing town outside feels 100% continuous!
      bg: 0x8f9db3, fog: 0x8f9db3, fogDensity: 0.020,
      hemiSky: 0xd0def2, hemiGround: 0x56647a, hemiInt: 1.05,
      sunInt: 0.92, bounceInt: 0.42, backInt: 0.72, isDim: true
    },
    group: g,
    doors,
    destructibles,
    colliders,
    encounters,
    hordeInstMesh,
    hordeTransforms,
    // Spawn facing the WIDE-OPEN REAR DOOR (yaw = PI) so you immediately see the speeding tracks & chasing zombies!
    playerSpawn: { x: 0, z: 3.6, yaw: Math.PI },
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
    update(dt, simTime, playerZ = 0, playerX = 0, rawDt = 0) {
      // Train ALWAYS keeps moving forward continuously (even while standing at the rear door aiming!),
      // accelerating even faster when the player moves!
      const trainDt = Math.max(dt, (rawDt || 0.016) * 0.48);
      trainRunTime += trainDt;
      const swayRoll = Math.sin(trainRunTime * 1.65) * 0.007 + Math.sin(trainRunTime * 3.9) * 0.002;
      g.rotation.z = swayRoll;
      exteriorGroup.position.z = playerZ;
      const curCar = getCarIndexAtZ(playerZ);
      const midZ = carMeta[curCar].zMid;
      for (let i = 0; i < cabinLights.length; i++) {
        cabinLights[i].position.z = midZ + cabinLightOffsets[i];
      }
      for (const u of exteriorUnits) {
        u.obj.position.z += u.speed * trainDt;
        if (u.obj.position.z > u.maxZ) u.obj.position.z -= u.spanZ;
      }
      // Rush railway sleepers backward continuously under the moving train!
      for (const sl of rushingSleepers) {
        sl.position.z += 28.0 * trainDt;
        if (sl.position.z > 49.0) sl.position.z -= 43.2;
      }
      // Animate relentless chasing zombie pack sprinting furiously behind the open rear train door!
      if (hordeInstMesh) {
        for (let i = 0; i < hordeTransforms.length; i++) {
          const ht = hordeTransforms[i];
          if (!ht.alive) {
            ht.respawnTimer += trainDt;
            if (ht.respawnTimer >= 2.8) {
              ht.alive = true;
              ht.hp = 3;
              ht.x = ht.homeX;
              ht.z = 26.0 + Math.random() * 10.0;
              ht.respawnTimer = 0;
            } else {
              rearDummy.position.set(0, -100, 0);
              rearDummy.scale.setScalar(0.0001);
              rearDummy.updateMatrix();
              hordeInstMesh.setMatrixAt(i, rearDummy.matrix);
              continue;
            }
          }
          // Sprint furiously forward toward the open rear doorway (clamped right at Z = +7.1)
          if (ht.z > 7.1) {
            ht.z = Math.max(7.1, ht.z - ht.speed * trainDt);
          }
        }
        // Rigid 0.85m shoulder volume separation on the rushing tracks so rear-chasing zombies NEVER overlap!
        for (let i = 0; i < hordeTransforms.length; i++) {
          const a = hordeTransforms[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < hordeTransforms.length; j++) {
            const b = hordeTransforms[j];
            if (!b.alive) continue;
            const sdx = a.x - b.x, sdz = a.z - b.z;
            const sd = Math.hypot(sdx, sdz);
            if (sd < 0.85) {
              const nx = sd > 0.001 ? (sdx / sd) : Math.cos(i);
              const nz = sd > 0.001 ? (sdz / sd) : Math.sin(i);
              const push = (0.85 - sd) * 0.5;
              a.x = Math.max(-2.2, Math.min(2.2, a.x + nx * push));
              b.x = Math.max(-2.2, Math.min(2.2, b.x - nx * push));
              a.z = Math.max(7.1, a.z + nz * push);
              b.z = Math.max(7.1, b.z - nz * push);
            }
          }
        }
        for (let i = 0; i < hordeTransforms.length; i++) {
          const ht = hordeTransforms[i];
          if (!ht.alive) continue;
          const sprint = trainRunTime * 9.5 + ht.phase;
          const bob = Math.abs(Math.sin(sprint)) * 0.14;
          const latSway = Math.sin(sprint) * 0.09;
          // WWZ scramble pile right behind the open rear door (Z < 10.5) as zombies climb over each other!
          const nearDoorClimb = ht.z < 10.5 ? Math.max(0, (10.5 - ht.z) / 3.4) * ((i % 3) * 0.55) : 0;
          rearDummy.position.set(ht.x + latSway, ht.y + nearDoorClimb + bob, ht.z + Math.sin(sprint * 0.5) * 0.25);
          rearDummy.rotation.set(0.28 + nearDoorClimb * 0.25 + Math.sin(sprint) * 0.08, Math.PI + Math.atan2(-ht.x, Math.max(2, ht.z - 5)) * 0.35, Math.cos(sprint) * 0.10);
          rearDummy.scale.setScalar(ht.sc);
          rearDummy.updateMatrix();
          hordeInstMesh.setMatrixAt(i, rearDummy.matrix);
        }
        hordeInstMesh.instanceMatrix.needsUpdate = true;
      }
      return { swayRoll, swayBob: Math.sin(trainRunTime * 3.1) * 0.007 };
    }
  };
}
