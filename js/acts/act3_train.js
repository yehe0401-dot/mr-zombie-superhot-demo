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

    // End bulkheads (with central 1.45m doorway; Car 0 rear end stays WIDE-OPEN panoramic observation deck!)
    for (const s of [-1, 1]) {
      addBox(g, 1.65, CAR_H, 0.22, s * 1.60, CAR_H * 0.5, zEnd, dimWall, false, true, colliders);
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
      // WIDE-OPEN 4.4m PANORAMIC REAR OBSERVATION DECK at Z = +6.0 looking straight down the rushing American Street!
      addBox(g, 4.8, 0.16, 0.36, 0, 0.02, zStart + 0.15, dimTrim, false, true);
      // Sleek corner posts + low waist-high safety bar (ZERO sightline obstruction!)
      for (const s of [-1, 1]) {
        addBox(g, 0.18, CAR_H, 0.18, s * 2.38, CAR_H * 0.5, zStart + 0.08, dimTrim, false, false);
        const rearLamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.14), M.lockRed);
        rearLamp.position.set(s * 2.24, 2.35, zStart + 0.16);
        g.add(rearLamp);
      }
      addBox(g, 4.6, 0.08, 0.08, 0, 0.88, zStart + 0.16, dimTrim, false, false);
      colliders.push({ minX: -2.4, maxX: 2.4, minY: 0, maxY: 3.2, minZ: zStart - 0.15, maxZ: zStart + 0.35 });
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

  // ENDLESS SEAMLESS LOOPING ACT-2 AMERICAN STREET TREADMILL (exact same road, sidewalks, crosswalks,
  // 3-story windowed buildings with ZERO white text signs, streetlights, traffic lights & trees!)
  const exteriorGroup = new THREE.Group();
  g.add(exteriorGroup);
  let sSeed = 7719;
  const srnd = () => { sSeed = (sSeed * 16807) % 2147483647; return (sSeed - 1) / 2147483646; };

  const townModels = (cityAssets && cityAssets.models) ? cityAssets.models : {};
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

  const stRoadMat = new THREE.MeshStandardMaterial({ color: 0x6b778a, roughness: 0.88, metalness: 0.04 });
  const stWalkMat = new THREE.MeshStandardMaterial({ color: 0xbcc6d4, roughness: 0.85, metalness: 0.03 });
  const stLineMat = new THREE.MeshBasicMaterial({ color: 0xe6ecf5 });
  const stWallMat = new THREE.MeshStandardMaterial({ color: 0x738096, roughness: 0.85, metalness: 0.05 });
  const stLedgeMat = new THREE.MeshStandardMaterial({ color: 0x556175, roughness: 0.80, metalness: 0.08 });
  const stGlassMat = new THREE.MeshStandardMaterial({ color: 0x9cb4d2, transparent: true, opacity: 0.28, roughness: 0.15, metalness: 0.22 });
  const stDarkInMat = new THREE.MeshBasicMaterial({ color: 0x202736 });

  // Build 6 seamless 24m-long Act-2 American Street chunks (144m continuous loop!) rushing backward at 22 m/s!
  const CHUNK_LEN = 24.0;
  const NUM_CHUNKS = 6;
  const TOTAL_LOOP = CHUNK_LEN * NUM_CHUNKS; // 144m
  const watchGroups = [];
  const watchCoreMeshes = [];
  const watchCoreGeo = new THREE.OctahedronGeometry(0.072, 0);
  const watchCoreMat = new THREE.MeshBasicMaterial({ color: 0xff1022, transparent: true, opacity: 0.94, depthTest: true });
  const watchDummy = new THREE.Object3D();
  const watchCoreDummy = new THREE.Object3D();
  for (let i = 0; i < NUM_CHUNKS; i++) {
    const chunk = new THREE.Group();
    const z0 = -60 + i * CHUNK_LEN;

    // Exact Act-2 Broad Street asphalt + sidewalks + crosswalk stripes
    addBox(chunk, 12.0, 0.12, CHUNK_LEN, 0, -0.58, 0, stRoadMat, false, true);
    for (const s of [-1, 1]) {
      addBox(chunk, 4.2, 0.22, CHUNK_LEN, s * 8.1, -0.48, 0, stWalkMat, false, true);
      // Center lane dashes & crosswalk stripes
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 4.2), stLineMat);
      dash.rotation.x = -Math.PI * 0.5;
      dash.position.set(s * 2.8, -0.50, 0);
      chunk.add(dash);
    }
    if (i % 2 === 0) {
      for (let cw = -4.2; cw <= 4.2; cw += 1.4) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 2.4), stLineMat);
        stripe.rotation.x = -Math.PI * 0.5;
        stripe.position.set(cw, -0.49, 8.5);
        chunk.add(stripe);
      }
    }

    // Both sides: Exact Act-2 3-Story Windowed Buildings (NO white text signs!) right along the sidewalk (X = ±14.2, face ±9.2)
    for (const s of [-1, 1]) {
      const bX = s * 14.4;
      const faceX = s * 9.2;
      const bw = 10.4, bd = 12.6, fh = 3.5, totalH = fh * 3;
      addBox(chunk, bw, totalH, bd, bX, totalH * 0.5 - 0.48, -2.0, stWallMat, false, true);
      addBox(chunk, bw + 0.4, 0.34, bd + 0.4, bX, totalH - 0.32, -2.0, stLedgeMat, false, false);
      for (let fl = 0; fl < 3; fl++) {
        addBox(chunk, 0.34, 0.26, bd + 0.2, faceX - s * 0.06, (fl + 1) * fh - 0.48, -2.0, stLedgeMat, false, false);
        // Clean recessed glass windows on 1F (panoramic storefront) and 2F/3F (2 wide bays) — ZERO text signs!
        if (fl === 0) {
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.95), stDarkInMat);
          pane.position.set(faceX - s * 0.04, 1.45, -2.0);
          pane.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          chunk.add(pane);
          const gl = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.95), stGlassMat);
          gl.position.set(faceX - s * 0.08, 1.45, -2.0);
          gl.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          chunk.add(gl);
        } else {
          for (const wz of [-5.0, 1.0]) {
            const wIn = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.85), stDarkInMat);
            wIn.position.set(faceX - s * 0.04, fl * fh + 1.45, wz);
            wIn.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
            chunk.add(wIn);
            addBox(chunk, 0.36, 0.14, 3.3, faceX - s * 0.08, fl * fh + 0.52, wz, stLedgeMat, false, false);
          }
        }
      }

      // Real Act-2 Streetlights, Traffic Lights & Trees on the sidewalks!
      const lamp = spawnTownProp('light-curved.glb', 5.6);
      if (lamp) {
        lamp.position.set(s * 6.5, -0.38, 6.2);
        lamp.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        chunk.add(lamp);
      }
      if (i % 2 === 0) {
        const tl = spawnTownProp('traffic-light.glb', 5.2);
        if (tl) {
          tl.position.set(s * 6.4, -0.38, -9.8);
          tl.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          chunk.add(tl);
        }
      } else {
        const tr = spawnTownProp('tree-large.glb', 4.5);
        if (tr) {
          tr.position.set(s * 8.2, -0.38, 8.6);
          chunk.add(tr);
        }
      }
      // Background skyscraper behind each chunk
      const sk = spawnTownProp(skyKeys[(i + (s > 0 ? 1 : 0)) % skyKeys.length], 22.0 + (i % 3) * 5.0);
      if (sk) {
        sk.position.set(s * 26.0, -0.45, -1.0);
        chunk.add(sk);
      }
    }

    // Silent "Gaze / Salute" Prop Zombies (注目礼道具丧尸) lining BOTH sidewalks right outside the train windows!
    // Dynamically swivel in unison to follow the player as the train roars past and pulls away!
    if (cityAssets && cityAssets.hordeZombieGeo) {
      const propZMat = matZombieBody || new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.28, metalness: 0.55, flatShading: true });
      const perSide = 16; // 2 dense rows x 8 along each 24m sidewalk = 32 watching prop zombies per chunk (192 total!)
      const watchInst = new THREE.InstancedMesh(cityAssets.hordeZombieGeo, propZMat, perSide * 2);
      watchInst.castShadow = false;
      watchInst.receiveShadow = true;
      watchInst.frustumCulled = false;
      const watchCoreInst = new THREE.InstancedMesh(watchCoreGeo, watchCoreMat, perSide * 2);
      watchCoreInst.frustumCulled = false;
      watchCoreInst.visible = false; // Revealed inside Right-Click Truth-Glasses (depthTest:true prevents bleeding through walls!)
      const items = [];
      let idx = 0;
      for (const s of [-1, 1]) {
        const faceInYaw = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        for (let r = 0; r < 2; r++) {
          for (let k = 0; k < 8; k++) {
            const px = s * (6.25 + r * 1.15 + (srnd() - 0.5) * 0.32);
            const pz = -10.8 + k * 3.05 + (r * 1.4) + (srnd() - 0.5) * 0.55;
            const sc = 0.94 + srnd() * 0.20;
            const jitter = (srnd() - 0.5) * 0.16;
            items.push({ px, pz, sc, jitter });
            watchDummy.position.set(px, -0.36, pz);
            watchDummy.rotation.set(0.04, faceInYaw + jitter, 0);
            watchDummy.scale.setScalar(sc);
            watchDummy.updateMatrix();
            watchInst.setMatrixAt(idx, watchDummy.matrix);
            watchCoreDummy.position.set(px, -0.36 + 1.56 * sc, pz);
            watchCoreDummy.rotation.set(0, faceInYaw + jitter, 0);
            watchCoreDummy.scale.set(0.88, 1.12, 0.88);
            watchCoreDummy.updateMatrix();
            watchCoreInst.setMatrixAt(idx, watchCoreDummy.matrix);
            idx++;
          }
        }
      }
      watchInst.instanceMatrix.needsUpdate = true;
      watchCoreInst.instanceMatrix.needsUpdate = true;
      chunk.add(watchInst, watchCoreInst);
      watchCoreMeshes.push(watchCoreInst);
      watchGroups.push({ inst: watchInst, coreInst: watchCoreInst, chunk, items });
    }

    // Highway overpass every 3rd chunk for dramatic high-speed parallax!
    if (i % 3 === 1) {
      addBox(chunk, 20.0, 0.55, 4.2, 0, 5.2, 9.0, stWallMat, false, false);
      addBox(chunk, 1.2, 5.6, 3.2, -8.8, 2.4, 9.0, stLedgeMat, false, false);
      addBox(chunk, 1.2, 5.6, 3.2,  8.8, 2.4, 9.0, stLedgeMat, false, false);
    }

    chunk.position.set(0, 0, z0);
    exteriorGroup.add(chunk);
    exteriorUnits.push({ obj: chunk, speed: 22.0, maxZ: 84.0, spanZ: TOTAL_LOOP });
  }

  // Bright Rear Deck Tail-Spotlight illuminating the rushing street, tracks & chasing zombie pack!
  const rearFlood = new THREE.PointLight(0xe4efff, 5.5, 28.0, 1.3);
  rearFlood.position.set(0, 2.8, 10.5);
  g.add(rearFlood);

  // RUSHING RAILWAY TRACKS BEHIND THE OPEN REAR DECK (clean tracks — NO trailing track horde;
  // instead, zombies climb directly UP ONTO the moving train deck, capped at max 10 climbers simultaneously!)
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x263042, roughness: 0.72, metalness: 0.35 });
  const railMat  = new THREE.MeshStandardMaterial({ color: 0x8ea4c4, roughness: 0.35, metalness: 0.75 });
  addBox(g, 5.4, 0.20, 48.0, 0, -0.52, 29.0, trackMat, false, true);
  addBox(g, 0.14, 0.14, 48.0, -0.95, -0.36, 29.0, railMat, false, false);
  addBox(g, 0.14, 0.14, 48.0,  0.95, -0.36, 29.0, railMat, false, false);
  const rushingSleepers = [];
  for (let i = 0; i < 24; i++) {
    const sl = addBox(g, 2.8, 0.10, 0.24, 0, -0.42, 6.5 + i * 1.8, dimTrim, false, false);
    rushingSleepers.push(sl);
  }

  // 1) TOWERING WORLD WAR Z 3D CLIMBING TSUNAMI HORDE CHASING RIGHT BEHIND THE MOVING TRAIN (center Z = 9..34m!)
  //    + 2) SIDEWALK ZOMBIES ON BOTH SIDES VEERING INWARD TO CONTINUOUSLY FEED THE CHASING WAVE!
  let hordeInstMesh = null;
  let hordeCoreInstMesh = null;
  const hordeTransforms = [];
  const rearDummy = new THREE.Object3D();
  const rearCoreDummy = new THREE.Object3D();
  if (cityAssets && cityAssets.hordeZombieGeo) {
    const hMat = matZombieBody || new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.28, metalness: 0.55, flatShading: true });
    // 116 Center WWZ Towering Wave Zombies (pyramid crest rising up to 3.6m behind the open rear deck!)
    for (let i = 0; i < 116; i++) {
      const row = Math.floor(i / 8); // ~14 deep rows
      const col = i % 8;
      const latFrac = (col / 7) - 0.5;
      const hx = latFrac * 6.4 + (srnd() - 0.5) * 0.9;
      const hz = 9.2 + row * 1.55 + (srnd() - 0.5) * 0.9;
      // Pyramid height envelope: tallest near front-center crest (Z = 10..20, |X| < 2.2), tapering to edges!
      const centerFactor = Math.max(0, 1.0 - Math.abs(hx) / 3.8);
      const crestFactor = Math.max(0, 1.0 - Math.abs(hz - 14.5) / 11.0);
      const pileRank = srnd();
      const targetH = -0.44 + (centerFactor * crestFactor * 3.8) * (pileRank * pileRank);
      hordeTransforms.push({
        kind: 'wave',
        x: hx, y: targetH, z: hz,
        homeX: hx, homeY: targetH, homeZ: hz,
        sc: 0.94 + srnd() * 0.24,
        yaw: Math.PI + (srnd() - 0.5) * 0.35,
        phase: srnd() * Math.PI * 2,
        pileRank,
        alive: true, hp: 3, respawnTimer: 0
      });
    }
    // 48 Sidewalk Joiners on BOTH sides (X = ±5.8..±9.0) who spot the train & sprint diagonally inward to join the horde!
    for (let i = 0; i < 48; i++) {
      const side = (i % 2 === 0) ? -1 : 1;
      const sx = side * (5.6 + srnd() * 3.4);
      const sz = 10.0 + srnd() * 44.0;
      hordeTransforms.push({
        kind: 'joiner',
        side,
        x: sx, y: -0.42, z: sz,
        homeX: sx, homeY: -0.42, homeZ: sz,
        sc: 0.94 + srnd() * 0.22,
        yaw: Math.PI - side * 0.55,
        phase: srnd() * Math.PI * 2,
        joinSpeed: 1.8 + srnd() * 2.2,
        alive: true, hp: 2, respawnTimer: 0
      });
    }
    hordeInstMesh = new THREE.InstancedMesh(cityAssets.hordeZombieGeo, hMat, hordeTransforms.length);
    hordeInstMesh.castShadow = false;
    hordeInstMesh.receiveShadow = true;
    hordeInstMesh.frustumCulled = false; // CRITICAL: never cull the chasing rear horde when (0,0,0) is behind camera!
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xff1022, transparent: true, opacity: 0.94, depthTest: true });
    hordeCoreInstMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.072, 0), coreMat, hordeTransforms.length);
    hordeCoreInstMesh.frustumCulled = false;
    hordeCoreInstMesh.visible = false;
    // Immediately populate all instance matrices on build so Frame 1 on the train has ZERO missing zombies!
    hordeTransforms.forEach((ht, i) => {
      rearDummy.position.set(ht.x, ht.y, ht.z);
      rearDummy.rotation.set(0.24, ht.yaw, 0);
      rearDummy.scale.setScalar(ht.sc);
      rearDummy.updateMatrix();
      hordeInstMesh.setMatrixAt(i, rearDummy.matrix);
      rearCoreDummy.position.set(ht.x, ht.y + 1.56 * ht.sc, ht.z);
      rearCoreDummy.scale.set(0.88, 1.12, 0.88);
      rearCoreDummy.updateMatrix();
      hordeCoreInstMesh.setMatrixAt(i, rearCoreDummy.matrix);
    });
    hordeInstMesh.instanceMatrix.needsUpdate = true;
    hordeCoreInstMesh.instanceMatrix.needsUpdate = true;
    g.add(hordeInstMesh, hordeCoreInstMesh);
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

  let trainRunTime = 0;
  return {
    id: 'act3_train',
    actNumber: 3,
    name: '第三幕 · 10节单层夜行圣殿列车',
    nextActId: null,
    isFinalAct: true,
    hospitalWordTheme: false,
    atmosphere: {
      // Exact Act 2 Overcast Dusk-Street mist & lighting so the rushing town outside is 100% continuous!
      bg: 0xbcc7d6, fog: 0xbcc7d6, fogDensity: 0.021,
      hemiSky: 0xdbe6f5, hemiGround: 0x8b98ab, hemiInt: 1.20,
      sunInt: 1.10, bounceInt: 0.52, backInt: 0.82, isDim: false
    },
    group: g,
    doors,
    destructibles,
    colliders,
    encounters,
    hordeInstMesh,
    hordeCoreInstMesh,
    extraCoreMeshes: watchCoreMeshes,
    hordeTransforms,
    maxTrainClimbers: 20,
    // Spawn on Car 1 facing the WIDE-OPEN REAR DECK where zombies hoist themselves up onto the moving train (starts 3, +1/50 kills up to 20)!
    playerSpawn: { x: 0, z: 2.2, yaw: Math.PI },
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
      // Complete freeze during Right-Click Truth-Glasses / Upgrade / Settings (rawDt === 0 && dt === 0 -> ZERO lag!)
      if (rawDt <= 0.0001 && dt <= 0.0001) return { swayRoll: 0, swayBob: 0 };
      // During PLAY, train ALWAYS keeps moving forward continuously (even while standing at the rear door aiming!),
      // accelerating even faster when the player moves!
      const trainDt = Math.max(dt, rawDt * 0.48);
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
      // Every sidewalk "Gaze / Salute" prop zombie smoothly swivels to keep staring at the player as the train pulls away!
      for (let wg = 0; wg < watchGroups.length; wg++) {
        const { inst, coreInst, chunk, items } = watchGroups[wg];
        const baseZ = exteriorGroup.position.z + chunk.position.z;
        for (let k = 0; k < items.length; k++) {
          const it = items[k];
          const wz = baseZ + it.pz;
          const cdx = playerX - it.px, cdz = playerZ - wz;
          const cDist = Math.hypot(cdx, cdz);
          const gazeYaw = Math.atan2(cdx, cdz) + it.jitter;
          watchDummy.position.set(it.px, -0.36, it.pz);
          watchDummy.rotation.set(0.05, gazeYaw, 0);
          watchDummy.scale.setScalar(it.sc);
          watchDummy.updateMatrix();
          inst.setMatrixAt(k, watchDummy.matrix);
          if (coreInst) {
            if (cDist > 0.2 && cDist < 36.0) {
              const inv = 0.15 / cDist;
              watchCoreDummy.position.set(it.px + cdx * inv, -0.36 + 1.56 * it.sc, it.pz + cdz * inv);
              watchCoreDummy.rotation.set(0, gazeYaw, 0);
              watchCoreDummy.scale.set(0.88, 1.12, 0.88);
            } else {
              watchCoreDummy.position.set(0, -100, 0);
              watchCoreDummy.scale.setScalar(0.0001);
            }
            watchCoreDummy.updateMatrix();
            coreInst.setMatrixAt(k, watchCoreDummy.matrix);
          }
        }
        inst.instanceMatrix.needsUpdate = true;
        if (coreInst) coreInst.instanceMatrix.needsUpdate = true;
      }
      // Rush railway sleepers backward continuously under the moving train!
      for (const sl of rushingSleepers) {
        sl.position.z += 28.0 * trainDt;
        if (sl.position.z > 49.0) sl.position.z -= 43.2;
      }
      // Animate Towering WWZ Chasing Wave + Sidewalk Zombies continuously veering inward to join the horde!
      if (hordeInstMesh) {
        for (let i = 0; i < hordeTransforms.length; i++) {
          const ht = hordeTransforms[i];
          if (!ht.alive) {
            ht.respawnTimer += trainDt;
            if (ht.respawnTimer >= 2.6) {
              ht.alive = true;
              ht.hp = ht.kind === 'wave' ? 3 : 2;
              ht.x = ht.homeX; ht.y = ht.homeY; ht.z = ht.homeZ;
              ht.respawnTimer = 0;
            } else {
              rearDummy.position.set(0, -100, 0);
              rearDummy.scale.setScalar(0.0001);
              rearDummy.updateMatrix();
              hordeInstMesh.setMatrixAt(i, rearDummy.matrix);
              if (hordeCoreInstMesh) hordeCoreInstMesh.setMatrixAt(i, rearDummy.matrix);
              continue;
            }
          }
          if (ht.kind === 'joiner') {
            // Sidewalk zombies spot the moving train & veer diagonally inward to continuously feed the center wave!
            ht.x -= ht.side * ht.joinSpeed * trainDt;
            ht.z -= (ht.joinSpeed * 0.85) * trainDt;
            if (Math.abs(ht.x) < 1.6 || ht.z < 10.5) {
              // Seamlessly recycle onto the outer sidewalk ahead so a fresh stream keeps joining!
              ht.x = ht.side * (6.2 + (i % 4) * 0.75);
              ht.z = 34.0 + (i % 7) * 3.4;
            }
            const gait = trainRunTime * 8.5 + ht.phase;
            const bob = Math.abs(Math.sin(gait)) * 0.11;
            rearDummy.position.set(ht.x, ht.y + bob, ht.z);
            rearDummy.rotation.set(0.26 + Math.sin(gait) * 0.08, Math.PI - ht.side * 0.62, Math.cos(gait) * 0.09);
          } else {
            // Center WWZ towering climbing tsunami surging relentlessly behind the open rear deck!
            const sprint = trainRunTime * 7.8 + ht.phase;
            const surgeZ = Math.sin(trainRunTime * 1.4 + ht.phase) * 0.65;
            const bob = Math.abs(Math.sin(sprint)) * 0.12;
            const latSway = Math.sin(sprint) * 0.10;
            rearDummy.position.set(ht.x + latSway, ht.y + bob, ht.z + surgeZ);
            rearDummy.rotation.set(0.24 + Math.min(0.42, (ht.y + 0.44) * 0.14) + Math.sin(sprint) * 0.07, ht.yaw, Math.cos(sprint) * 0.11);
          }
          rearDummy.scale.setScalar(ht.sc);
          rearDummy.updateMatrix();
          hordeInstMesh.setMatrixAt(i, rearDummy.matrix);
          if (hordeCoreInstMesh) {
            const cdx = playerX - rearDummy.position.x, cdz = playerZ - rearDummy.position.z;
            const cDist = Math.hypot(cdx, cdz);
            if (cDist > 0.2 && cDist < 38.0) {
              const inv = 0.15 / cDist;
              rearCoreDummy.position.set(rearDummy.position.x + cdx * inv, rearDummy.position.y + 1.56 * ht.sc, rearDummy.position.z + cdz * inv);
              rearCoreDummy.scale.set(0.88, 1.12, 0.88);
            } else {
              rearCoreDummy.position.set(0, -100, 0);
              rearCoreDummy.scale.setScalar(0.0001);
            }
            rearCoreDummy.updateMatrix();
            hordeCoreInstMesh.setMatrixAt(i, rearCoreDummy.matrix);
          }
        }
        hordeInstMesh.instanceMatrix.needsUpdate = true;
        if (hordeCoreInstMesh) hordeCoreInstMesh.instanceMatrix.needsUpdate = true;
      }
      return { swayRoll, swayBob: Math.sin(trainRunTime * 3.1) * 0.007 };
    }
  };
}
