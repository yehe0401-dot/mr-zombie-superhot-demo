import * as THREE from 'three';

// ==============================================================================
// SHARED MUSEUM-WHITE SUPERHOT ARCHITECTURAL MATERIALS (ZERO PLASTIC, ZERO BLUR!)
// ==============================================================================
export function createArchMaterials() {
  return {
    white:    new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.90, metalness: 0.0 }),
    ceil:     new THREE.MeshStandardMaterial({ color: 0xf0f3f7, emissive: 0xd8dfe8, emissiveIntensity: 0.22, roughness: 0.92, metalness: 0.0 }),
    softGrey: new THREE.MeshStandardMaterial({ color: 0xdfe5ee, roughness: 0.84, metalness: 0.02 }),
    midGrey:  new THREE.MeshStandardMaterial({ color: 0xc9d2df, roughness: 0.78, metalness: 0.04 }),
    floor:    new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.42, metalness: 0.05 }),
    stair:    new THREE.MeshStandardMaterial({ color: 0xd8e0ec, roughness: 0.55, metalness: 0.04 }),
    door:     new THREE.MeshStandardMaterial({ color: 0xcfd8e6, roughness: 0.60, metalness: 0.08 }),
    glass:    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.26, roughness: 0.15, metalness: 0.1 }),
    glowWin:  new THREE.MeshBasicMaterial({ color: 0xffffff }),
    pillarSh: new THREE.MeshBasicMaterial({ color: 0xcbd5e2, transparent: true, opacity: 0.42 })
  };
}

function addBox(parent, w, h, d, x, y, z, mat, cast = true, recv = true, collidersOut = null, ownerObj = null) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  if (collidersOut) {
    collidersOut.push({
      minX: x - w * 0.5, maxX: x + w * 0.5,
      minY: y - h * 0.5, maxY: y + h * 0.5,
      minZ: z - d * 0.5, maxZ: z + d * 0.5,
      owner: ownerObj // if destructible prop breaks (owner.broken === true), collider disables automatically!
    });
  }
  return m;
}

// Smooth cylinder-vs-3D-AABB sliding collision resolution (used by BOTH player and zombies!)
export function resolveBoxCollisions(pos, radius, bodyBottomY, bodyHeight, colliders) {
  if (!colliders || colliders.length === 0) return;
  const bodyTopY = bodyBottomY + bodyHeight;
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (c.owner && c.owner.broken) continue;
      // Ignore boxes strictly above head or below step-up height (0.38m)
      if (bodyTopY <= c.minY + 0.05 || bodyBottomY >= c.maxY - 0.36) continue;
      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          // Center is inside AABB -> push out along shallowest axis
          const penL = Math.abs(pos.x - c.minX);
          const penR = Math.abs(c.maxX - pos.x);
          const penF = Math.abs(pos.z - c.minZ);
          const penB = Math.abs(c.maxZ - pos.z);
          const m = Math.min(penL, penR, penF, penB);
          if (m === penL) pos.x = c.minX - radius;
          else if (m === penR) pos.x = c.maxX + radius;
          else if (m === penF) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
  }
}

// Build crisp architectural steps from (x, y0, z0) to (x, y1, z1) along Z
function addStairFlightZ(parent, x, width, y0, y1, z0, z1, steps, mat) {
  const dz = (z1 - z0) / steps;
  const dy = (y1 - y0) / steps;
  const depth = Math.abs(dz) + 0.04;
  for (let i = 0; i < steps; i++) {
    const sy = y0 + dy * (i + 1);
    const sz = z0 + dz * (i + 0.5);
    const stepH = sy - y0;
    addBox(parent, width, stepH, depth, x, y0 + stepH * 0.5, sz, mat, true, true);
  }
}

// Build a real hinged white architectural door that smoothly opens when approached!
function addHingedDoor(parent, x, y, z, width, height, rotY, openSign, matDoor, matFrame, doorsOut, destructiblesOut) {
  const frame = new THREE.Group();
  frame.position.set(x, y, z);
  frame.rotation.y = rotY;
  // Side posts & lintel
  addBox(frame, 0.12, height, 0.18, -width * 0.5 - 0.06, height * 0.5, 0, matFrame, true, true);
  addBox(frame, 0.12, height, 0.18,  width * 0.5 + 0.06, height * 0.5, 0, matFrame, true, true);
  addBox(frame, width + 0.24, 0.14, 0.20, 0, height + 0.07, 0, matFrame, true, true);

  const pivot = new THREE.Group();
  pivot.position.set(-width * 0.5, 0, 0);
  const leaf = addBox(pivot, width - 0.04, height - 0.04, 0.07, width * 0.5, height * 0.5, 0, matDoor, true, true);
  // Subtle geometric handle
  addBox(pivot, 0.04, 0.18, 0.13, width - 0.14, height * 0.48, 0, matFrame, false, false);
  frame.add(pivot);
  parent.add(frame);

  const worldPos = new THREE.Vector3(x, y + height * 0.5, z);
  doorsOut.push({ pivot, leaf, worldPos, angle: 0, targetAngle: 0, openSign });
  if (destructiblesOut) {
    destructiblesOut.push({
      id: 'door', word: 'door', phonetic: '/dɔː/', cn: '[场景器物] 门',
      color: 0x00b8ff, hex: '#00b8ff',
      mesh: pivot, meshes: [leaf], worldPos, broken: false
    });
  }
  return frame;
}

// ==============================================================================
// LEVEL 1: 10 节连续昏暗双层圣殿夜行车 (10-CAR CONTINUOUS NOCTURNAL EXPRESS)
// - 10 full 2-story carriages linked straight forward along -Z (276m walkable!)
// - Car 1..10 escalate 1 -> 2 -> 3 -> ... -> 10 zombies; clearing a car unlocks
//   the forward bulkhead door into the next carriage; clearing Car 10 wins!
// - 3-layer rushing 3D exterior city silhouettes & cabin light pools track player Z
// ==============================================================================
function buildTrainLevel(M) {
  const g = new THREE.Group();
  const doors = [];
  const destructibles = [];
  const colliders = [];
  const exteriorUnits = [];
  const NUM_CARS = 10;
  const CAR_LEN = 26.0;
  const GANGWAY = 1.6;
  const CAR_STEP = CAR_LEN + GANGWAY; // 27.6m per car

  // Dim moody dusk-train carriage palette
  const dimWall = new THREE.MeshStandardMaterial({ color: 0x5c687e, roughness: 0.84, metalness: 0.08 });
  const dimTrim = new THREE.MeshStandardMaterial({ color: 0x414c60, roughness: 0.78, metalness: 0.16 });
  const dimFloor = new THREE.MeshStandardMaterial({ color: 0x465266, roughness: 0.48, metalness: 0.12 });
  const dimCeil = new THREE.MeshStandardMaterial({ color: 0x394354, roughness: 0.88, metalness: 0.06 });
  const dimSeat = new THREE.MeshStandardMaterial({ color: 0x556278, roughness: 0.80, metalness: 0.06 });
  const dimLampMat = new THREE.MeshBasicMaterial({ color: 0xdceaff });
  const dimGlass = new THREE.MeshStandardMaterial({ color: 0x9ab8dc, transparent: true, opacity: 0.11, roughness: 0.12, metalness: 0.30 });
  const lockBarMat = new THREE.MeshBasicMaterial({ color: 0xff1022 });
  const unlockBarMat = new THREE.MeshBasicMaterial({ color: 0x00d66b });
  const silNear = new THREE.MeshBasicMaterial({ color: 0x0d111a });
  const silMid  = new THREE.MeshBasicMaterial({ color: 0x161d2b });
  const silFar  = new THREE.MeshBasicMaterial({ color: 0x252f42 });
  const winDimWarm = new THREE.MeshBasicMaterial({ color: 0xc2d8f5 });
  const winDimAmber = new THREE.MeshBasicMaterial({ color: 0xf0c278 });

  const carMeta = []; // per-car { index, zStart, zEnd, gateCollider, gateBar, frontDoor, cleared }

  // Build all 10 continuous 2-story carriages straight forward along -Z!
  for (let c = 0; c < NUM_CARS; c++) {
    const zOff = -c * CAR_STEP; // Car 0: zStart=+6, zEnd=-20; Car c: shifted by -c*27.6
    const zStart = 6 + zOff;
    const zEnd = -20 + zOff;
    const zMid = -7 + zOff;

    // Lower deck floor
    addBox(g, 4.8, 0.14, CAR_LEN, 0, -0.07, zMid, dimFloor, false, true);

    // Upper observation deck floor (rear balcony + side catwalks)
    addBox(g, 4.8, 0.16, 7.2, 0, 2.52, -16.4 + zOff, dimFloor, false, true);
    addBox(g, 1.4, 0.16, 6.2, -1.7, 2.52, -9.9 + zOff, dimFloor, false, true);
    addBox(g, 1.4, 0.16, 6.2,  1.7, 2.52, -9.9 + zOff, dimFloor, false, true);

    // Glass safety railings on upper balcony
    addBox(g, 1.6, 0.95, 0.06, -1.6, 3.07, -6.85 + zOff, dimGlass, false, false, colliders);
    addBox(g, 1.6, 0.95, 0.06,  1.6, 3.07, -6.85 + zOff, dimGlass, false, false, colliders);
    addBox(g, 0.06, 0.95, 6.1, -1.0, 3.07, -9.9 + zOff, dimGlass, false, false, colliders);
    addBox(g, 0.06, 0.95, 6.1,  1.0, 3.07, -9.9 + zOff, dimGlass, false, false, colliders);

    // Central climbable staircase from Lower Deck (z=-7.2+zOff) -> Upper Deck (z=-12.8+zOff)
    addStairFlightZ(g, 0, 1.85, 0, 2.6, -7.2 + zOff, -12.8 + zOff, 14, dimTrim);

    // Outer carriage walls + OPEN panoramic night windows
    for (const s of [-1, 1]) {
      addBox(g, 0.22, 0.95, CAR_LEN, s * 2.5, 0.475, zMid, dimWall, false, true);
      addBox(g, 0.22, 0.65, CAR_LEN, s * 2.5, 2.60, zMid, dimTrim, false, true);
      addBox(g, 0.22, 0.80, CAR_LEN, s * 2.5, 5.05, zMid, dimWall, false, false);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(25, 4.1), dimGlass);
      pane.position.set(s * 2.52, 2.75, zMid);
      pane.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      g.add(pane);
    }

    // Vaulted ceiling
    addBox(g, 5.2, 0.18, CAR_LEN, 0, 5.45, zMid, dimCeil, false, false);

    // Pillars, lower benches, ceiling ribs & dim strip lamps
    for (let z = 4.5; z >= -18.5; z -= 2.6) {
      const wz = z + zOff;
      for (const s of [-1, 1]) {
        addBox(g, 0.24, 5.4, 0.28, s * 2.38, 2.7, wz, dimTrim, false, true, colliders);
        if (z > -6.2) {
          addBox(g, 0.85, 0.42, 0.52, s * 1.82, 0.21, wz - 1.0, dimSeat, false, true, colliders);
          addBox(g, 0.85, 0.66, 0.14, s * 1.82, 0.68, wz - 1.21, dimTrim, false, true, colliders);
        }
      }
      addBox(g, 4.8, 0.14, 0.18, 0, 5.32, wz, dimCeil, false, false);
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.22), dimLampMat);
      lamp.position.set(0, 5.33, wz - 1.3);
      lamp.rotation.x = Math.PI * 0.5;
      g.add(lamp);
    }

    // End bulkheads (with central doorway on both lower & upper deck)
    for (const s of [-1, 1]) {
      addBox(g, 1.7, 5.4, 0.22, s * 1.6, 2.7, zEnd, dimWall, false, true, colliders);
      if (c === 0) addBox(g, 1.7, 5.4, 0.22, s * 1.6, 2.7, zStart, dimWall, false, true, colliders);
    }
    addBox(g, 1.5, 0.65, 0.22, 0, 2.35, zEnd, dimWall, false, true);
    addBox(g, 1.5, 0.75, 0.22, 0, 5.05, zEnd, dimWall, false, true);

    // Gangway connector to the next carriage (c < 9)
    let gateCollider = null;
    let gateBar = null;
    if (c < NUM_CARS - 1) {
      const gz = zEnd - GANGWAY * 0.5;
      // Lower & upper gangway floor + dark bellows walls + roof
      addBox(g, 1.9, 0.14, GANGWAY + 0.3, 0, -0.07, gz, dimTrim, false, true);
      addBox(g, 1.9, 0.14, GANGWAY + 0.3, 0, 2.52, gz, dimTrim, false, true);
      addBox(g, 2.0, 0.16, GANGWAY + 0.3, 0, 5.35, gz, dimCeil, false, false);
      for (const s of [-1, 1]) {
        addBox(g, 0.14, 5.4, GANGWAY + 0.2, s * 0.98, 2.7, gz, dimTrim, false, true, colliders);
      }
      // Lockable forward bulkhead gate (blocks advancing until current car is cleared!)
      const gateOwner = { broken: false };
      gateCollider = { minX: -1.1, maxX: 1.1, minY: 0, maxY: 5.2, minZ: zEnd - 0.35, maxZ: zEnd + 0.35, owner: gateOwner };
      colliders.push(gateCollider);

      // Glowing horizontal status bars above BOTH lower & upper forward bulkheads (RED = locked until cleared, GREEN = unlocked!)
      gateBar = new THREE.Group();
      const barLow = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.11, 0.11), lockBarMat);
      barLow.position.set(0, 2.22, zEnd + 0.18);
      const barHigh = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.11, 0.11), lockBarMat);
      barHigh.position.set(0, 4.82, zEnd + 0.18);
      gateBar.add(barLow, barHigh);
      g.add(gateBar);

      // Hinged door on lower & upper front bulkhead
      addHingedDoor(g, 0, 0, zEnd + 0.15, 1.35, 2.15, 0, 1, dimWall, dimTrim, doors, destructibles);
      addHingedDoor(g, 0, 2.6, zEnd + 0.15, 1.35, 2.15, 0, 1, dimWall, dimTrim, doors, destructibles);
    } else {
      // Car 10 (Final Locomotive Front): Solid sealed armored nose + bright ice-cyan extraction altar!
      addBox(g, 4.8, 5.4, 0.30, 0, 2.7, zEnd, dimTrim, false, true, colliders);
      const altar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.22), new THREE.MeshBasicMaterial({ color: 0x00d8ff }));
      altar.position.set(0, 3.6, zEnd + 0.24);
      g.add(altar);
    }

    if (c === 0) {
      addHingedDoor(g, 0, 0, zStart - 0.15, 1.35, 2.15, Math.PI, -1, dimWall, dimTrim, doors, destructibles);
    }

    carMeta.push({
      index: c,
      zStart,
      zEnd,
      zMid,
      zOff,
      gateCollider,
      gateBar,
      cleared: false
    });
  }

  // 3 Soft Dim Interior Cabin PointLights that dynamically follow the player's current carriage!
  const cabinLights = [];
  const cabinLightOffsets = [8.5, -0.5, -8.5];
  for (let i = 0; i < 3; i++) {
    const pt = new THREE.PointLight(0xcbe0ff, 4.4, 15.0, 1.45);
    pt.position.set(0, 4.5, -7 + cabinLightOffsets[i]);
    g.add(pt);
    cabinLights.push(pt);
  }

  // REAL 3D RUSHING EXTERIOR SILHOUETTE WORLD (anchored to exteriorGroup so it seamlessly tracks player across all 10 cars!)
  const exteriorGroup = new THREE.Group();
  g.add(exteriorGroup);
  let sSeed = 7719;
  const srnd = () => { sSeed = (sSeed * 16807) % 2147483647; return (sSeed - 1) / 2147483646; };

  // Layer 1 (Near trackside, X = ±4.4, speed 34 m/s): Railway Catenary Gantry Poles!
  const gantrySpan = 96;
  for (let i = 0; i < 8; i++) {
    const z0 = -56 + i * 12;
    for (const s of [-1, 1]) {
      const pole = new THREE.Group();
      addBox(pole, 0.24, 9.0, 0.24, 0, 3.2, 0, silNear, false, false);
      addBox(pole, 1.8, 0.14, 0.14, -s * 0.85, 6.4, 0, silNear, false, false);
      addBox(pole, 1.4, 0.08, 0.08, -s * 0.65, 5.5, 0, silNear, false, false);
      if (i % 3 === 0) {
        const sig = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 0.18), winDimAmber);
        sig.position.set(-s * 0.35, 3.8, 0);
        pole.add(sig);
      }
      pole.position.set(s * 4.4, -0.5, z0);
      exteriorGroup.add(pole);
      exteriorUnits.push({ obj: pole, speed: 34.0, maxZ: 40, spanZ: gantrySpan });
    }
  }

  // Layer 2 (Mid-ground silhouettes, X = ±11..±17, speed 23 m/s): City Buildings, Water Towers & Trees!
  const midSpan = 130;
  for (let i = 0; i < 14; i++) {
    const z0 = -75 + i * 9.3;
    for (const s of [-1, 1]) {
      const bGrp = new THREE.Group();
      const bw = 3.8 + srnd() * 4.5;
      const bd = 4.5 + srnd() * 4.5;
      const bh = 6.5 + srnd() * 11.5;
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
      exteriorUnits.push({ obj: bGrp, speed: 23.0, maxZ: 55, spanZ: midSpan });
    }
  }

  // Layer 3 (Far skyline silhouettes, X = ±28..±38, speed 11 m/s): Midnight Skyscrapers!
  const farSpan = 160;
  for (let i = 0; i < 10; i++) {
    const z0 = -90 + i * 16;
    for (const s of [-1, 1]) {
      const tw = 6.0 + srnd() * 6.0;
      const th = 18.0 + srnd() * 22.0;
      const td = 7.0 + srnd() * 6.0;
      const sky = new THREE.Group();
      addBox(sky, tw, th, td, 0, th * 0.5 - 3.0, 0, silFar, false, false);
      if (srnd() > 0.4) addBox(sky, 0.35, 6.5, 0.35, 0, th + 0.2, 0, silFar, false, false);
      sky.position.set(s * (27 + srnd() * 11), 0, z0);
      exteriorGroup.add(sky);
      exteriorUnits.push({ obj: sky, speed: 11.0, maxZ: 65, spanZ: farSpan });
    }
  }

  function getCarIndexAtZ(z) {
    const idx = Math.floor((6.0 - z) / CAR_STEP);
    return Math.max(0, Math.min(NUM_CARS - 1, idx));
  }

  function unlockCarGate(carIdx) {
    const cm = carMeta[carIdx];
    if (!cm || cm.cleared) return;
    cm.cleared = true;
    if (cm.gateCollider && cm.gateCollider.owner) cm.gateCollider.owner.broken = true;
    if (cm.gateBar) cm.gateBar.children.forEach((m) => { m.material = unlockBarMat; });
  }

  function resetAllCars() {
    for (const cm of carMeta) {
      cm.cleared = false;
      if (cm.gateCollider && cm.gateCollider.owner) cm.gateCollider.owner.broken = false;
      if (cm.gateBar) cm.gateBar.children.forEach((m) => { m.material = lockBarMat; });
    }
  }

  function getSpawnsForCar(carIdx) {
    const cm = carMeta[Math.max(0, Math.min(NUM_CARS - 1, carIdx))];
    const o = cm.zOff;
    return [
      { x:  0.0, z: -15.5 + o },
      { x: -1.4, z: -16.8 + o },
      { x:  1.4, z: -16.8 + o },
      { x: -1.3, z: -14.0 + o },
      { x:  1.3, z: -14.0 + o },
      { x:  0.0, z: -11.2 + o },
      { x: -1.2, z:  -5.5 + o },
      { x:  1.2, z:  -5.5 + o },
      { x: -1.1, z:  -2.2 + o },
      { x:  1.1, z:  -2.2 + o }
    ];
  }

  function getFloorHeight(x, z) {
    const c = getCarIndexAtZ(z);
    const o = -c * CAR_STEP;
    const lz = z - o; // local Z within car (+6 .. -20, gangway -20..-21.6)
    if (lz <= -12.8 && lz >= -20.2) return 2.6;
    if (lz < -7.2 && lz > -12.8 && Math.abs(x) <= 1.02) {
      const t = (-7.2 - lz) / (12.8 - 7.2);
      return t * 2.6;
    }
    return 0.0;
  }

  const minWorldZ = -20 - (NUM_CARS - 1) * CAR_STEP + 0.8;
  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(-2.12, Math.min(2.12, pos.x));
    pos.z = Math.max(minWorldZ, Math.min(5.2, pos.z));
    const c = getCarIndexAtZ(pos.z);
    const lz = pos.z - (-c * CAR_STEP);
    if (lz < -7.2 && lz > -12.8 && Math.abs(pos.x) > 0.96 && bodyBottomY < 1.8) {
      if (Math.abs(pos.x) < 1.15) pos.x = Math.sign(pos.x || 1) * 1.15;
    }
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  return {
    id: 'train',
    name: '圣殿列车 · 10节夜行突围',
    isDimScene: true,
    isTenCarTrain: true,
    numCars: NUM_CARS,
    carMeta,
    group: g,
    doors,
    destructibles,
    colliders,
    playerSpawn: { x: 0, z: 3.4, yaw: 0 },
    zombieSpawns: getSpawnsForCar(0),
    getCarIndexAtZ,
    getSpawnsForCar,
    unlockCarGate,
    resetAllCars,
    getFloorHeight,
    clampPosition,
    update(dt, simTime, playerZ = 0) {
      const swayRoll = Math.sin(simTime * 1.45) * 0.007 + Math.sin(simTime * 3.7) * 0.002;
      g.rotation.z = swayRoll;
      // Keep exterior silhouette world & cabin PointLights centered on the player's current carriage!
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

// ==============================================================================
// LEVEL 2: 纯白医院走廊 (WHITE WARD · 2-STORY ATRIUM HOSPITAL + WARD DOORS & BEDS)
// ==============================================================================
function buildHospitalLevel(M) {
  const g = new THREE.Group();
  const doors = [];
  const destructibles = [];
  const colliders = [];

  // Ground floor main atrium & wide corridor (X: -6.5..+6.5, Z: -18..+8)
  addBox(g, 13.0, 0.16, 26, 0, -0.08, -5, M.floor, false, true);

  // 2nd Floor Gallery Mezzanine (Y = 3.2m): Rear landing (Z: -18..-11) + Left & Right 2F walkways (X: ±3.2..±6.5)
  addBox(g, 13.0, 0.18, 7.2, 0, 3.11, -14.4, M.floor, true, true);
  addBox(g, 3.2, 0.18, 17.0, -4.9, 3.11, -2.5, M.floor, true, true);
  addBox(g, 3.2, 0.18, 17.0,  4.9, 3.11, -2.5, M.floor, true, true);

  // 2F Glass atrium balustrades
  addBox(g, 6.6, 1.0, 0.07, 0, 3.7, -10.82, M.glass, false, false);
  addBox(g, 0.07, 1.0, 17.0, -3.32, 3.7, -2.5, M.glass, false, false);
  addBox(g, 0.07, 1.0, 17.0,  3.32, 3.7, -2.5, M.glass, false, false);

  // Grand central hospital staircase: Z = -4.2 (Y=0) -> Z = -10.8 (Y=3.2)!
  addStairFlightZ(g, 0, 2.8, 0, 3.2, -4.2, -10.8, 16, M.stair);

  // Outer perimeter walls (height = 6.8m) + tall sunlit hospital skylight strips
  for (const s of [-1, 1]) {
    addBox(g, 0.25, 6.8, 26, s * 6.5, 3.4, -5, M.white, false, true);
    // Sunlit frosted window wall bands on 1F & 2F
    const w1 = new THREE.Mesh(new THREE.PlaneGeometry(22, 1.6), M.glowWin);
    w1.position.set(s * 6.34, 1.85, -5);
    w1.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    g.add(w1);
    const w2 = new THREE.Mesh(new THREE.PlaneGeometry(22, 1.8), M.glowWin);
    w2.position.set(s * 6.34, 4.95, -5);
    w2.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    g.add(w2);
  }
  addBox(g, 13.4, 0.25, 26, 0, 6.85, -5, M.ceil, false, false);
  addBox(g, 13.4, 6.8, 0.25, 0, 3.4, -18, M.white, true, true);
  addBox(g, 13.4, 6.8, 0.25, 0, 3.4, 8, M.white, true, true);

  // Ceiling skylight grid
  for (let z = 4; z >= -15; z -= 4.2) {
    const sk = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.4), M.glowWin);
    sk.position.set(0, 6.70, z);
    sk.rotation.x = Math.PI * 0.5;
    g.add(sk);
  }

  // Ward partitions + REAL Hinged Ward Doors + Minimalist White Hospital Beds (ALL WITH SOLID COLLIDERS!)
  for (const s of [-1, 1]) {
    for (const z of [2.5, -3.5]) {
      // Solid partition wall
      addBox(g, 0.18, 3.1, 2.6, s * 3.35, 1.55, z + 1.5, M.softGrey, true, true, colliders);
      addHingedDoor(g, s * 3.35, 0, z - 0.55, 1.25, 2.25, Math.PI * 0.5, s, M.door, M.midGrey, doors, destructibles);

      // Minimalist white hospital bed (destructible "bed" -> collider vanishes when blasted!)
      const bedGrp = new THREE.Group();
      const bedObj = {
        id: 'bed', word: 'bed', phonetic: '/bed/', cn: '[场景器物] 病床',
        color: 0x00b8ff, hex: '#00b8ff',
        mesh: bedGrp, meshes: [], worldPos: new THREE.Vector3(s * 4.95, 0.55, z + 0.6), broken: false
      };
      const b1 = addBox(bedGrp, 2.1, 0.42, 0.95, s * 4.95, 0.28, z + 0.6, M.white, true, true, colliders, bedObj);
      const b2 = addBox(bedGrp, 0.10, 0.85, 0.95, s * 5.95, 0.55, z + 0.6, M.softGrey, true, true, colliders, bedObj);
      const b3 = addBox(bedGrp, 0.42, 0.16, 0.68, s * 5.60, 0.56, z + 0.6, M.white, false, true);
      bedObj.meshes.push(b1, b2, b3);
      g.add(bedGrp);
      destructibles.push(bedObj);
    }
    // Reception / Nurse desk with solid collision box
    addBox(g, 1.6, 1.02, 0.65, s * 4.5, 0.51, 5.6, M.softGrey, true, true, colliders);
  }

  // 2F End Operating Theater Double Doors
  addHingedDoor(g, -0.75, 3.2, -17.8, 1.35, 2.35, 0, 1, M.door, M.midGrey, doors, destructibles);
  addHingedDoor(g,  0.75, 3.2, -17.8, 1.35, 2.35, 0, -1, M.door, M.midGrey, doors, destructibles);

  function getFloorHeight(x, z, curY = 0) {
    // Grand staircase (-4.2 -> -10.8, |x| <= 1.48)
    if (z <= -4.2 && z >= -10.8 && Math.abs(x) <= 1.50) {
      return ((-4.2 - z) / (10.8 - 4.2)) * 3.2;
    }
    // 2F rear mezzanine landing (z < -10.8)
    if (z < -10.8) {
      return (curY > 1.5 || Math.abs(x) <= 1.8) ? 3.2 : 0.0;
    }
    // 2F side walkways if already upstairs!
    if (curY > 2.0 && Math.abs(x) >= 3.35) return 3.2;
    return 0.0;
  }

  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(-5.9, Math.min(5.9, pos.x));
    pos.z = Math.max(-17.2, Math.min(7.2, pos.z));
    if (bodyBottomY > 2.0 && pos.z > -10.75 && Math.abs(pos.x) > 1.50 && Math.abs(pos.x) < 3.45) {
      pos.x = Math.sign(pos.x || 1) * 3.55;
    }
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  return {
    id: 'hospital',
    name: '纯白医院 · 双层中庭回廊',
    group: g,
    doors,
    destructibles,
    colliders,
    playerSpawn: { x: 0, z: 5.5, yaw: 0 },
    zombieSpawns: [
      { x: 0, z: -14.5 },
      { x: -4.6, z: 5.5 },   // Behind/flank left ward!
      { x: 4.6, z: 5.5 },    // Behind/flank right ward!
      { x: -4.2, z: -13.5 },
      { x: 4.2, z: -13.5 },
      { x: -2.2, z: -3.2 },
      { x: 2.2, z: -3.2 }
    ],
    getFloorHeight,
    clampPosition,
    update() { return { swayRoll: 0, swayBob: 0 }; }
  };
}

// ==============================================================================
// LEVEL 3: 哥特圣堂 (GOTHIC SANCTUM · 11m POINTED ARCHES + ROSE WINDOW + 2F CHOIR LOFT)
// ==============================================================================
function buildCathedralLevel(M) {
  const g = new THREE.Group();
  const doors = [];
  const destructibles = [];
  const colliders = [];

  // Main marble nave floor (X: -7.5..+7.5, Z: -22..+10)
  addBox(g, 15.0, 0.16, 32, 0, -0.08, -6, M.floor, false, true);

  // Elevated Altar Sanctuary Platform at far end (Z: -22..-15.5, Y = 1.2m) + wide marble altar steps!
  addBox(g, 11.0, 1.2, 6.5, 0, 0.6, -18.75, M.white, true, true);
  addStairFlightZ(g, 0, 5.2, 0, 1.2, -13.5, -15.5, 6, M.stair);

  // Towering Minimalist White Cross behind the Altar + Solid Altar Table
  addBox(g, 2.4, 1.05, 0.95, 0, 1.72, -17.6, M.softGrey, true, true, colliders);
  addBox(g, 0.42, 6.2, 0.36, 0, 4.3, -20.8, M.white, true, true, colliders);
  addBox(g, 3.2, 0.42, 0.36, 0, 5.9, -20.8, M.white, true, true);

  // Giant Sunlit Gothic Rose Window behind the Cross!
  const roseGlow = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), M.glowWin);
  roseGlow.position.set(0, 6.6, -21.75);
  g.add(roseGlow);
  // Geometric Gothic Rose Window tracery spokes
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.10, 6.4, 0.12), M.softGrey);
    spoke.position.set(0, 6.6, -21.62);
    spoke.rotation.z = (i / 8) * Math.PI;
    g.add(spoke);
  }
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.18, 6, 24), M.softGrey);
  roseRing.position.set(0, 6.6, -21.62);
  g.add(roseRing);

  // 2nd Floor Choir Loft Balcony over entrance (Z: +4.5..+10, Y = 3.8m) + Side Gallery Walkways (X: ±5.2..±7.5)
  addBox(g, 15.0, 0.22, 5.8, 0, 3.69, 7.1, M.floor, true, true);
  addBox(g, 2.4, 0.22, 20.0, -6.3, 3.69, -5.5, M.floor, true, true);
  addBox(g, 2.4, 0.22, 20.0,  6.3, 3.69, -5.5, M.floor, true, true);

  // Balcony stone balustrades
  addBox(g, 10.6, 0.95, 0.14, 0, 4.28, 4.25, M.softGrey, true, true);
  addBox(g, 0.14, 0.95, 19.6, -5.12, 4.28, -5.5, M.softGrey, true, true);
  addBox(g, 0.14, 0.95, 19.6,  5.12, 4.28, -5.5, M.softGrey, true, true);

  // Twin climbable Gothic staircases from Ground Floor (Z = -1.5, Y=0) UP to 2F Side Galleries (Z = +4.5, Y=3.8m)!
  addStairFlightZ(g, -6.2, 2.0, 0, 3.8, -1.5, 4.5, 18, M.stair);
  addStairFlightZ(g,  6.2, 2.0, 0, 3.8, -1.5, 4.5, 18, M.stair);

  // Soaring 11m Gothic Outer Walls, Tall Lancet Windows, Pointed Arches & Hanging Geometric Chandeliers!
  for (const s of [-1, 1]) {
    addBox(g, 0.35, 11.2, 32, s * 7.5, 5.6, -6, M.white, false, true);
  }
  addBox(g, 15.6, 0.30, 32, 0, 11.2, -6, M.ceil, false, false);
  addBox(g, 15.6, 11.2, 0.35, 0, 5.6, -22, M.white, true, true);
  addBox(g, 15.6, 11.2, 0.35, 0, 5.6, 10, M.white, true, true);

  for (let z = 3.0; z >= -16.0; z -= 3.8) {
    for (const s of [-1, 1]) {
      // Soaring Gothic nave columns with REAL collision boxes!
      addBox(g, 0.55, 11.0, 0.55, s * 4.85, 5.5, z, M.softGrey, true, true, colliders);

      // Pointed Gothic rib arch meeting at nave peak (Y = 10.6m)
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.36), M.softGrey);
      rib.position.set(s * 2.45, 9.2, z);
      rib.rotation.z = s * 0.72;
      rib.castShadow = true;
      g.add(rib);

      // Tall lancet glowing stained-light window on outer wall
      const lw = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 5.8), M.glowWin);
      lw.position.set(s * 7.28, 6.6, z - 1.9);
      lw.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      g.add(lw);

      // Minimalist white cathedral pews with REAL solid collision boxes!
      if (z < 1.5 && z > -12.5) {
        addBox(g, 2.4, 0.45, 0.48, s * 2.55, 0.225, z - 1.2, M.white, true, true, colliders);
        addBox(g, 2.4, 0.85, 0.12, s * 2.55, 0.65, z - 0.98, M.softGrey, true, true, colliders);
      }
    }

    // Hanging minimalist geometric chandelier down the center nave (destructible "lamp"!)
    if (z < 2.0 && z > -14.0) {
      const lampGrp = new THREE.Group();
      const rod = addBox(lampGrp, 0.04, 4.2, 0.04, 0, 9.0, z - 1.9, M.midGrey, false, false);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 5, 8), M.softGrey);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, 6.9, z - 1.9);
      lampGrp.add(ring);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), M.glowWin);
      bulb.position.set(0, 6.9, z - 1.9);
      lampGrp.add(bulb);
      g.add(lampGrp);
      destructibles.push({
        id: 'lamp', word: 'lamp', phonetic: '/læmp/', cn: '[场景器物] 吊灯',
        color: 0x00b8ff, hex: '#00b8ff',
        mesh: lampGrp, meshes: [ring, bulb, rod], worldPos: new THREE.Vector3(0, 6.9, z - 1.9), broken: false
      });
    }
  }

  // Massive Cathedral Entry Double Doors (Z = +9.8) + Side Sacristy Doors
  addHingedDoor(g, -0.9, 0, 9.75, 1.75, 3.2, Math.PI, -1, M.door, M.midGrey, doors, destructibles);
  addHingedDoor(g,  0.9, 0, 9.75, 1.75, 3.2, Math.PI,  1, M.door, M.midGrey, doors, destructibles);
  addHingedDoor(g, -4.6, 1.2, -21.75, 1.35, 2.35, 0, 1, M.door, M.midGrey, doors, destructibles);
  addHingedDoor(g,  4.6, 1.2, -21.75, 1.35, 2.35, 0, -1, M.door, M.midGrey, doors, destructibles);

  function getFloorHeight(x, z, curY = 0) {
    // Elevated Altar steps (-13.5 -> -15.5) & Sanctuary platform (z < -15.5)
    if (z <= -15.5 && Math.abs(x) <= 5.4 && curY < 2.4) return 1.2;
    if (z < -13.5 && z > -15.5 && Math.abs(x) <= 2.7 && curY < 2.4) {
      return ((-13.5 - z) / 2.0) * 1.2;
    }
    // Twin side staircases (-1.5 -> +4.5, |x| >= 5.15)
    if (z >= -1.5 && z <= 4.5 && Math.abs(x) >= 5.15) {
      return ((z + 1.5) / 6.0) * 3.8;
    }
    // 2F Choir Loft over entrance (z > 4.5)
    if (z > 4.5 && curY > 2.2) return 3.8;
    // 2F side galleries overlooking nave (|x| >= 5.15, z < -1.5)
    if (Math.abs(x) >= 5.15 && curY > 2.2) return 3.8;
    return 0.0;
  }

  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(-7.0, Math.min(7.0, pos.x));
    pos.z = Math.max(-21.0, Math.min(9.0, pos.z));
    if (bodyBottomY > 2.4 && pos.z < 4.35 && Math.abs(pos.x) < 5.25) {
      pos.x = Math.sign(pos.x || 1) * 5.25;
    }
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  return {
    id: 'cathedral',
    name: '哥特圣堂 · 双层穹顶教堂',
    group: g,
    doors,
    destructibles,
    colliders,
    playerSpawn: { x: 0, z: 2.2, yaw: 0 },
    zombieSpawns: [
      { x: 0, z: -17.5 },
      { x: 0, z: 8.6 },      // Behind player (Cathedral Entry Double Doors!)
      { x: -3.2, z: -16.8 },
      { x: 3.2, z: -16.8 },
      { x: -5.8, z: 6.2 },   // Behind-left Choir Loft / stairs!
      { x: 5.8, z: 6.2 },    // Behind-right Choir Loft / stairs!
      { x: -1.8, z: -10.5 }
    ],
    getFloorHeight,
    clampPosition,
    update() { return { swayRoll: 0, swayBob: 0 }; }
  };
}

export function buildAllLevels() {
  const M = createArchMaterials();
  return {
    train:     buildTrainLevel(M),
    hospital:  buildHospitalLevel(M),
    cathedral: buildCathedralLevel(M)
  };
}
