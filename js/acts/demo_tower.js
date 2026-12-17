import * as THREE from 'three';
import { createArchMaterials, addBox, addStairFlightZ, addHingedDoor, resolveBoxCollisions, makeDiegeticTextTexture } from '../arch_utils.js?v=77';
import { DIFF_SELECTOR_WORDS, HORDE_SELECTOR_WORDS } from '../vocab.js?v=136';

const FLOOR_H = 3.6;
const FLOOR_Y = [0, 3.6, 7.2, 10.8, 14.4]; // 1F..5F

export function buildDemoTower(cityAssets, matZombieBody) {
  const M = createArchMaterials();
  const g = new THREE.Group();
  const doors = [];
  const destructibles = [];
  const colliders = [];

  const trimDark   = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.14 });
  const floorLab   = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.32, metalness: 0.08 });
  const floorHome  = new THREE.MeshStandardMaterial({ color: 0xe7dfd5, roughness: 0.78, metalness: 0.02 });
  const floorOff   = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.65, metalness: 0.05 });
  const floorCafe  = new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.45, metalness: 0.05 });
  const floorRoof  = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, metalness: 0.04 });
  const woodMat    = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.75, metalness: 0.03 });
  const darkWood   = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.72, metalness: 0.04 });
  const labPodMat  = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.48 });
  const sofaMat    = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.02 });
  const accentRed  = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.1 });
  const accentTeal = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.15 });
  const steelMat   = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.38, metalness: 0.55 });

  // 1. 城市全景外围场景（Kenney Commercial + Roads + 街道/楼顶游荡丧尸）
  const cityGroup = new THREE.Group();
  g.add(cityGroup);
  const groundBase = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0x525b68, roughness: 0.94, metalness: 0.02 })
  );
  groundBase.rotation.x = -Math.PI * 0.5;
  groundBase.position.set(-20, -0.18, -10);
  groundBase.receiveShadow = true;
  cityGroup.add(groundBase);

  const models = (cityAssets && cityAssets.models) ? cityAssets.models : {};
  const placeCityModel = (fn, x, y, z, scale = 8.0, rotY = 0) => {
    const m = models[fn];
    if (!m) return null;
    const clone = m.root.clone();
    clone.scale.setScalar(scale);
    clone.rotation.y = rotY;
    clone.position.set(x, y - m.box.min.y * scale, z);
    cityGroup.add(clone);
    return { obj: clone, topY: y + (m.box.max.y - m.box.min.y) * scale };
  };

  const roadScale = 12.0;
  const roadXs = [-50, -38, -26, -14, -2, 10, 22];
  const roadZs = [-42, -30, -18, -6, 6, 18, 30];
  const streetZombiesSpots = [];
  for (const rx of roadXs) {
    for (const rz of roadZs) {
      const isV = (rx === -14 || rx === -38 || rx === 22);
      const isH = (rz === -18 || rz === 18 || rz === -42);
      if (isV && isH) {
        placeCityModel('road-crossroad.glb', rx, -0.12, rz, roadScale, 0);
        streetZombiesSpots.push({ x: rx, z: rz, radius: 4.2 });
      } else if (isV) {
        placeCityModel('road-straight.glb', rx, -0.12, rz, roadScale, 0);
        streetZombiesSpots.push({ x: rx, z: rz, radius: 3.6 });
      } else if (isH) {
        placeCityModel('road-straight.glb', rx, -0.12, rz, roadScale, Math.PI * 0.5);
        streetZombiesSpots.push({ x: rx, z: rz, radius: 3.6 });
      }
    }
  }
  for (let i = -3; i <= 2; i++) {
    placeCityModel('road-bridge.glb', -26 + i * 12, 4.2, -52, 12.0, Math.PI * 0.5);
  }
  placeCityModel('sign-highway.glb', -24, 4.3, -49, 8.0, 0);

  const roofSpots = [];
  const surroundingBuildings = [
    { fn: 'building-skyscraper-a.glb', x: -26, z: -6, s: 9.5, r: 0 },
    { fn: 'building-skyscraper-b.glb', x: -26, z: 6, s: 9.5, r: Math.PI * 0.5 },
    { fn: 'building-skyscraper-d.glb', x: -50, z: -6, s: 10.5, r: 0 },
    { fn: 'building-a.glb', x: -26, z: -30, s: 9.0, r: 0 },
    { fn: 'building-b.glb', x: -50, z: -30, s: 9.5, r: Math.PI },
    { fn: 'building-c.glb', x: -50, z: 6, s: 9.0, r: Math.PI * 0.5 },
    { fn: 'building-d.glb', x: -50, z: 30, s: 9.5, r: 0 },
    { fn: 'building-e.glb', x: -26, z: 30, s: 9.0, r: -Math.PI * 0.5 },
    { fn: 'building-f.glb', x: -2, z: -30, s: 9.0, r: 0 },
    { fn: 'building-g.glb', x: 10, z: -30, s: 9.5, r: Math.PI },
    { fn: 'building-h.glb', x: -2, z: 30, s: 8.8, r: Math.PI },
    { fn: 'building-k.glb', x: 10, z: 30, s: 9.2, r: 0 },
    { fn: 'building-m.glb', x: 34, z: -6, s: 9.5, r: -Math.PI * 0.5 },
    { fn: 'building-type-a.glb', x: 34, z: 10, s: 8.5, r: 0 },
    { fn: 'building-type-c.glb', x: -62, z: -18, s: 9.0, r: Math.PI * 0.5 },
    { fn: 'building-type-f.glb', x: -62, z: 6, s: 9.0, r: 0 }
  ];
  for (const b of surroundingBuildings) {
    const placed = placeCityModel(b.fn, b.x, -0.1, b.z, b.s, b.r);
    if (placed) roofSpots.push({ x: b.x, y: placed.topY, z: b.z });
  }
  for (const rz of [-18, 18]) {
    placeCityModel('traffic-light.glb', -19, -0.1, rz - 5, 7.0, 0);
    placeCityModel('light-curved.glb', -19, -0.1, rz + 5, 7.0, Math.PI * 0.5);
    placeCityModel('construction-barrier.glb', -14, -0.1, rz + 2, 6.0, 0.3);
  }
  for (const rx of [-38, -14]) {
    placeCityModel('dumpster.glb', rx + 5.2, -0.1, -6, 6.0, 0);
    placeCityModel('tree-large.glb', rx - 6.0, -0.1, 6, 7.0, 0);
    placeCityModel('tree-small.glb', rx - 6.0, -0.1, -28, 7.0, 0);
  }

  const crowdZombies = [];
  const crowdGeo = (cityAssets && cityAssets.hordeZombieGeo) ? cityAssets.hordeZombieGeo : new THREE.CapsuleGeometry(0.28, 1.15, 4, 8);
  const crowdMat = matZombieBody || new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.35, metalness: 0.25 });
  for (const sp of streetZombiesSpots) {
    for (let k = 0; k < 5; k++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * sp.radius;
      crowdZombies.push({
        baseX: sp.x + Math.cos(ang) * rad, baseZ: sp.z + Math.sin(ang) * rad, y: -0.08,
        phase: Math.random() * Math.PI * 2, speed: 0.35 + Math.random() * 0.45,
        radius: 0.9 + Math.random() * 1.6, rotY: Math.random() * Math.PI * 2
      });
    }
  }
  for (const rf of roofSpots) {
    const cnt = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < cnt; k++) {
      crowdZombies.push({
        baseX: rf.x + (Math.random() - 0.5) * 4.5, baseZ: rf.z + (Math.random() - 0.5) * 4.5, y: rf.y,
        phase: Math.random() * Math.PI * 2, speed: 0.22 + Math.random() * 0.3,
        radius: 0.6 + Math.random() * 1.0, rotY: Math.random() * Math.PI * 2
      });
    }
  }
  const dummy = new THREE.Object3D();
  const crowdInstanced = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdZombies.length);
  crowdInstanced.castShadow = true;
  crowdInstanced.receiveShadow = true;
  for (let i = 0; i < crowdZombies.length; i++) {
    const cz = crowdZombies[i];
    dummy.position.set(cz.baseX, cz.y, cz.baseZ);
    dummy.rotation.set(0, cz.rotY, 0);
    dummy.updateMatrix();
    crowdInstanced.setMatrixAt(i, dummy.matrix);
  }
  crowdInstanced.instanceMatrix.needsUpdate = true;
  cityGroup.add(crowdInstanced);

  // 2. DEMO 主楼（5层可游玩大楼）
  const towerExteriorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68, metalness: 0.08 });
  const towerFrameMat    = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.25 });
  for (const sx of [-7.35, 7.35]) {
    addBox(g, 0.26, FLOOR_H * 5 + 1.2, 0.45, sx, FLOOR_H * 2.5, -10.1, towerFrameMat, true, true);
    addBox(g, 0.26, FLOOR_H * 5 + 1.2, 0.45, sx, FLOOR_H * 2.5,  10.1, towerFrameMat, true, true);
  }
  const roofTopY = FLOOR_Y[4] + FLOOR_H;
  addBox(g, 15.2, 0.6, 0.3, 0, roofTopY + 0.3, -10.0, towerFrameMat, true, true);
  addBox(g, 15.2, 0.6, 0.3, 0, roofTopY + 0.3,  10.0, towerFrameMat, true, true);
  addBox(g, 0.3, 0.6, 20.0, -7.4, roofTopY + 0.3, 0, towerFrameMat, true, true);
  addBox(g, 0.3, 0.6, 20.0,  7.4, roofTopY + 0.3, 0, towerFrameMat, true, true);

  function buildFloorShell(floorIdx, floorMat, titleText, subText, accentHex) {
    const y = FLOOR_Y[floorIdx];
    const ceilY = y + FLOOR_H;
    addBox(g, 11.4, 0.20, 20.0, -1.5, y - 0.10, 0, floorMat, true, true);
    addBox(g, 3.0, 0.20, 5.8, 5.7, y - 0.10,  7.1, floorMat, true, true);
    addBox(g, 3.0, 0.20, 5.8, 5.7, y - 0.10, -7.1, floorMat, true, true);
    if (floorIdx === 0) addBox(g, 3.0, 0.20, 8.4, 5.7, y - 0.10, 0, floorMat, true, true);
    if (floorIdx === 4) addBox(g, 14.8, 0.22, 20.4, 0, ceilY + 0.10, 0, M.ceil, false, false);

    addBox(g, 0.26, FLOOR_H, 20.2, -7.2, y + FLOOR_H * 0.5, 0, towerExteriorMat, true, true, colliders);
    addBox(g, 0.26, FLOOR_H, 20.2,  7.2, y + FLOOR_H * 0.5, 0, towerExteriorMat, true, true, colliders);
    addBox(g, 14.6, FLOOR_H, 0.26,  0.0, y + FLOOR_H * 0.5, -10.0, towerExteriorMat, true, true, colliders);
    if (floorIdx > 0) {
      addBox(g, 14.6, FLOOR_H, 0.26, 0.0, y + FLOOR_H * 0.5, 10.0, towerExteriorMat, true, true, colliders);
    } else {
      addBox(g, 5.9, FLOOR_H, 0.26, -4.25, y + FLOOR_H * 0.5, 10.0, towerExteriorMat, true, true, colliders);
      addBox(g, 5.9, FLOOR_H, 0.26,  4.25, y + FLOOR_H * 0.5, 10.0, towerExteriorMat, true, true, colliders);
      addBox(g, 2.8, 0.9,     0.26,  0.0,  y + FLOOR_H - 0.45, 10.0, towerExteriorMat, true, true);
    }

    const win = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 1.8), M.glowWin);
    win.position.set(-7.04, y + 1.9, 0);
    win.rotation.y = Math.PI * 0.5;
    g.add(win);
    for (const lx of [-3.6, 1.0]) {
      for (const lz of [-5.2, 0.0, 5.2]) {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.5), M.glowWin);
        l.position.set(lx, ceilY - 0.14, lz);
        l.rotation.x = Math.PI * 0.5;
        g.add(l);
      }
    }
    addBox(g, 0.24, FLOOR_H, 8.8, 4.2, y + FLOOR_H * 0.5, 0, M.white, true, true, colliders);
    const signTex = makeDiegeticTextTexture(titleText, subText, '#111216', 'rgba(255,255,255,0.92)', accentHex);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.92),
      new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
    );
    signMesh.position.set(-1.5, y + 2.55, 1.38);
    g.add(signMesh);
  }

  addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[3], FLOOR_Y[4], -4.2, 4.2, 18, M.stair);
  addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[2], FLOOR_Y[3],  4.2, -4.2, 18, M.stair);
  addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[1], FLOOR_Y[2], -4.2, 4.2, 18, M.stair);
  addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[0], FLOOR_Y[1],  4.2, -4.2, 18, M.stair);

  const breachPayloads = [];
  function addPartitionWithBreachDoor(floorIdx, roomTitle, roomSub, accentHex, breachId, zombieCount, themeWords) {
    const y = FLOOR_Y[floorIdx];
    addBox(g, 4.95, FLOOR_H, 0.24, -4.725, y + FLOOR_H * 0.5, 1.2, M.white, true, true, colliders);
    addBox(g, 4.95, 1.05, 0.24, 1.725, y + 0.525, 1.2, M.white, true, true, colliders);
    addBox(g, 4.95, 0.95, 0.24, 1.725, y + FLOOR_H - 0.475, 1.2, M.white, true, true, colliders);
    const glassObj = { id: 'glass_' + breachId, broken: false, hp: 2, mesh: null, meshes: [], worldPos: new THREE.Vector3(1.725, y + 1.85, 1.2) };
    const obsGlass = addBox(g, 4.95, 1.60, 0.06, 1.725, y + 1.85, 1.2, M.glass, false, false, colliders, glassObj);
    glassObj.mesh = obsGlass;
    glassObj.meshes = [obsGlass];
    destructibles.push(glassObj);
    addBox(g, 1.70, FLOOR_H - 2.35, 0.24, -1.5, y + 2.35 + (FLOOR_H - 2.35) * 0.5, 1.2, M.white, true, true);

    const door = addHingedDoor(g, -1.5, y, 1.2, 1.50, 2.35, 0, 1, M.door, trimDark, doors, destructibles, colliders);
    const bp = {
      id: breachId, floorIdx, floorY: y, x: -1.5, z: -4.2, doorX: -1.5, doorZ: 1.2,
      dirX: 0, dirZ: 1, count: zombieCount, themeWords, released: false,
      interiorBounds: { minX: -6.6, maxX: 3.6, minZ: -9.2, maxZ: 0.7 }
    };
    door.dObj.breachPayload = bp;
    breachPayloads.push(bp);

    const dTex = makeDiegeticTextTexture('破门进入 · ' + roomTitle, roomSub + ' · 2枪破门', '#111216', 'rgba(255,255,255,0.90)', accentHex);
    const dMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.54),
      new THREE.MeshBasicMaterial({ map: dTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    dMesh.position.set(0.75, 1.48, 0.042);
    door.dObj.mesh.add(dMesh);
    return bp;
  }

  // 5F 顶楼准备区
  buildFloorShell(4, floorRoof, '5F · 顶楼准备区', '选择模式后下楼突围', '#00d8ff');
  addBox(g, 3.2, 0.9, 0.6, -4.6, FLOOR_Y[4] + 0.45, -7.8, steelMat, true, true, colliders);
  addBox(g, 2.2, 1.4, 0.8,  1.8, FLOOR_Y[4] + 0.70, -8.2, steelMat, true, true, colliders);
  const roofLockOwner = { broken: false };
  colliders.push({ minX: 4.0, maxX: 7.2, minY: FLOOR_Y[4], maxY: FLOOR_Y[4] + 3.2, minZ: 4.1, maxZ: 4.6, owner: roofLockOwner });
  const roofLockBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.18), M.lockRed);
  roofLockBar.position.set(5.7, FLOOR_Y[4] + 2.6, 4.35);
  g.add(roofLockBar);
  const roofGuideTex = makeDiegeticTextTexture('先在顶楼选择模式', '右键瞄准丧尸输入核心词', '#ffffff', 'rgba(17,18,22,0.88)', '#00d8ff');
  const roofGuideSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: roofGuideTex, transparent: true }));
  roofGuideSpr.scale.set(2.8, 0.95, 1);
  roofGuideSpr.position.set(5.7, FLOOR_Y[4] + 1.8, 4.6);
  roofGuideSpr.raycast = () => {};
  g.add(roofGuideSpr);

  // 4F 人体研究区域
  buildFloorShell(3, floorLab, '4F · 人体研究区域', 'BIO-HUMAN RESEARCH LAB', '#ff1022');
  const bpLab = addPartitionWithBreachDoor(3, '人体研究实验室', 'BIO-HUMAN LAB', '#ff1022', 'floor4_lab', 8, ['heart', 'bone', 'eye', 'hand']);
  for (const px of [-5.2, -2.0, 1.4]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.4, 14), labPodMat);
    pod.position.set(px, FLOOR_Y[3] + 1.35, -7.8);
    g.add(pod);
    addBox(g, 1.5, 0.3, 1.5, px, FLOOR_Y[3] + 0.15, -7.8, steelMat, true, true, colliders);
    addBox(g, 1.5, 0.25, 1.5, px, FLOOR_Y[3] + 2.65, -7.8, steelMat, true, true);
  }
  addBox(g, 2.2, 0.92, 1.0, -4.4, FLOOR_Y[3] + 0.46, -3.5, steelMat, true, true, colliders);
  addBox(g, 2.2, 0.92, 1.0,  1.2, FLOOR_Y[3] + 0.46, -3.5, steelMat, true, true, colliders);

  // 3F 家居/宿舍区域
  buildFloorShell(2, floorHome, '3F · 家居宿舍区域', 'LIVING QUARTERS', '#f59e0b');
  const bpHome = addPartitionWithBreachDoor(2, '员工家居宿舍', 'LIVING AREA', '#f59e0b', 'floor3_home', 9, ['bed', 'lamp', 'cup', 'shoe']);
  addBox(g, 2.0, 0.55, 2.4, -5.2, FLOOR_Y[2] + 0.275, -7.4, woodMat, true, true, colliders);
  addBox(g, 1.85, 0.22, 2.25, -5.2, FLOOR_Y[2] + 0.66, -7.4, M.white, true, true);
  addBox(g, 2.8, 0.78, 0.95, 1.4, FLOOR_Y[2] + 0.39, -7.6, sofaMat, true, true, colliders);
  addBox(g, 1.6, 0.48, 0.9,  1.4, FLOOR_Y[2] + 0.24, -5.6, darkWood, true, true, colliders);
  addBox(g, 1.2, 2.2,  0.7, -5.6, FLOOR_Y[2] + 1.10, -2.5, darkWood, true, true, colliders);

  // 2F 办公区域
  buildFloorShell(1, floorOff, '2F · 办公区域', 'OFFICE WORKSPACE', '#0ea5e9');
  const bpOffice = addPartitionWithBreachDoor(1, '核心办公大厅', 'OFFICE ZONE', '#0ea5e9', 'floor2_office', 10, ['book', 'phone', 'bag', 'watch']);
  for (const ox of [-4.8, -1.6]) {
    for (const oz of [-6.8, -3.4]) {
      addBox(g, 2.0, 0.76, 1.0, ox, FLOOR_Y[1] + 0.38, oz, woodMat, true, true, colliders);
      addBox(g, 2.0, 0.55, 0.08, ox, FLOOR_Y[1] + 1.04, oz - 0.46, accentTeal, false, false);
    }
  }
  addBox(g, 1.8, 0.78, 4.4, 2.0, FLOOR_Y[1] + 0.39, -5.2, darkWood, true, true, colliders);

  // 1F 食堂区域 + 逃生大堂
  buildFloorShell(0, floorCafe, '1F · 食堂与逃生大堂', 'CAFETERIA & MAIN EXIT', '#10b981');
  const bpCafe = addPartitionWithBreachDoor(0, '员工食堂区', 'CAFETERIA', '#10b981', 'floor1_cafe', 10, ['apple', 'banana', 'bottle', 'cup']);
  for (const cx of [-4.6, 1.2]) {
    for (const cz of [-6.6, -3.2]) {
      addBox(g, 2.4, 0.76, 1.05, cx, 0.38, cz, woodMat, true, true, colliders);
    }
  }
  addBox(g, 6.2, 1.08, 0.9, -1.5, 0.54, -8.8, accentRed, true, true, colliders);

  const exitOwner = { broken: false };
  colliders.push({ minX: -1.4, maxX: 1.4, minY: 0, maxY: 3.0, minZ: 9.8, maxZ: 10.3, owner: exitOwner });
  const exitBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), M.openGrn);
  exitBar.position.set(0, 2.85, 9.85);
  g.add(exitBar);
  const mainExitDoor = addHingedDoor(g, 0, 0, 9.95, 2.2, 2.75, 0, -1, M.door, trimDark, doors, destructibles, colliders);
  mainExitDoor.dObj.onBreak = () => { exitOwner.broken = true; };
  const exitSignTex = makeDiegeticTextTexture('逃离大楼 · 冲向街道', 'ESCAPE DEMO EXIT', '#ffffff', 'rgba(0,168,85,0.92)', '#00d66b');
  const exitSignSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: exitSignTex, transparent: true }));
  exitSignSpr.scale.set(2.6, 0.95, 1);
  exitSignSpr.position.set(0, 3.1, 8.6);
  exitSignSpr.raycast = () => {};
  g.add(exitSignSpr);

  const encounters = [
    {
      id: 0, name: '5F 顶楼 · 模式抉择', wordsPerZ: 4, triggered: false, cleared: false,
      isDifficultySelector: true,
      spawns: [
        {
          x: -2.2, z: 3.4, y: FLOOR_Y[4], isCore: true, isSelector: true,
          forcedWords: DIFF_SELECTOR_WORDS,
          headTag: '打核心 · 选难度', headSub: 'ZERO / TWO / THREE / FOUR', headColor: '#00d8ff'
        },
        {
          x: 0.8, z: 3.4, y: FLOOR_Y[4], isCore: true, isSelector: true,
          forcedWords: HORDE_SELECTOR_WORDS,
          headTag: '血海模式', headSub: '右键输入 OCEAN 开启血海', headColor: '#ff1022'
        }
      ]
    },
    {
      id: 1, name: '4F 人体研究区', wordsPerZ: 1, triggered: false, cleared: false, floorIdx: 3,
      spawns: [
        { x: -3.2, z: -2.0, y: FLOOR_Y[3], isCore: true, lockedBuilding: bpLab },
        { x: -0.2, z: -4.2, y: FLOOR_Y[3], isCore: true, lockedBuilding: bpLab },
        { x:  1.8, z: -2.4, y: FLOOR_Y[3], isCore: true, lockedBuilding: bpLab }
      ]
    },
    {
      id: 2, name: '3F 家居宿舍区', wordsPerZ: 1, triggered: false, cleared: false, floorIdx: 2,
      spawns: [
        { x: -3.0, z: -2.2, y: FLOOR_Y[2], isCore: true, lockedBuilding: bpHome },
        { x: -0.4, z: -4.5, y: FLOOR_Y[2], isCore: true, lockedBuilding: bpHome },
        { x:  1.6, z: -2.6, y: FLOOR_Y[2], isCore: true, lockedBuilding: bpHome }
      ]
    },
    {
      id: 3, name: '2F 办公区域', wordsPerZ: 1, triggered: false, cleared: false, floorIdx: 1,
      spawns: [
        { x: -3.2, z: -1.8, y: FLOOR_Y[1], isCore: true, lockedBuilding: bpOffice },
        { x: -0.2, z: -4.0, y: FLOOR_Y[1], isCore: true, lockedBuilding: bpOffice },
        { x:  1.5, z: -2.2, y: FLOOR_Y[1], isCore: true, lockedBuilding: bpOffice }
      ]
    },
    {
      id: 4, name: '1F 食堂区域', wordsPerZ: 1, triggered: false, cleared: false, floorIdx: 0,
      spawns: [
        { x: -3.2, z: -2.0, y: FLOOR_Y[0], isCore: true, lockedBuilding: bpCafe },
        { x: -0.2, z: -4.4, y: FLOOR_Y[0], isCore: true, lockedBuilding: bpCafe },
        { x:  1.6, z: -2.4, y: FLOOR_Y[0], isCore: true, lockedBuilding: bpCafe }
      ]
    }
  ];

  let modeChosen = false;
  function onModeSelected(isHorde = false) {
    modeChosen = true;
    roofLockOwner.broken = true;
    roofLockBar.material = M.openGrn;
    roofGuideSpr.visible = false;
    if (isHorde) {
      for (const bp of breachPayloads) bp.count = Math.max(bp.count, 18);
    }
  }

  function resetAct() {
    modeChosen = false;
    roofLockOwner.broken = false;
    roofLockBar.material = M.lockRed;
    roofGuideSpr.visible = true;
    exitOwner.broken = false;
    for (const bp of breachPayloads) bp.released = false;
    for (const enc of encounters) { enc.triggered = false; enc.cleared = false; }
  }

  function getFloorHeight(x, z, curY = FLOOR_Y[4]) {
    const inStairX = (x >= 4.25 && x <= 7.15);
    const inStairZ = (z >= -4.2 && z <= 4.2);
    if (inStairX && inStairZ) {
      if (curY >= FLOOR_Y[3] - 0.6) return FLOOR_Y[3] + Math.max(0, Math.min(1, (z + 4.2) / 8.4)) * FLOOR_H;
      if (curY >= FLOOR_Y[2] - 0.6) return FLOOR_Y[2] + Math.max(0, Math.min(1, (4.2 - z) / 8.4)) * FLOOR_H;
      if (curY >= FLOOR_Y[1] - 0.6) return FLOOR_Y[1] + Math.max(0, Math.min(1, (z + 4.2) / 8.4)) * FLOOR_H;
      return FLOOR_Y[0] + Math.max(0, Math.min(1, (4.2 - z) / 8.4)) * FLOOR_H;
    }
    let bestY = FLOOR_Y[0], bestDiff = 999;
    for (const fy of FLOOR_Y) {
      const d = Math.abs(curY - fy);
      if (d < bestDiff) { bestDiff = d; bestY = fy; }
    }
    return bestY;
  }

  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(-6.85, Math.min(6.85, pos.x));
    pos.z = Math.max(-9.65, Math.min(11.5, pos.z));
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  return {
    id: 'demo_tower',
    actNumber: 1,
    name: '正式 Demo · 绝境大楼突围',
    nextActId: null,
    isDemoTower: true,
    atmosphere: {
      bg: 0xdbe4f0, fog: 0xdbe4f0, fogDensity: 0.008,
      hemiSky: 0xffffff, hemiGround: 0xcbd5e1, hemiInt: 1.55,
      sunInt: 1.50, bounceInt: 0.85, backInt: 1.0, isDim: false
    },
    introCinematic: {
      duration: 5.8,
      startPos: new THREE.Vector3(-42, 34, 46),
      startLook: new THREE.Vector3(-14, 4, -6),
      midPos: new THREE.Vector3(-18, 28, 30),
      midLook: new THREE.Vector3(-4, 12, 2),
      endPos: new THREE.Vector3(-0.6, FLOOR_Y[4] + 1.48, 7.6),
      endLook: new THREE.Vector3(-0.6, FLOOR_Y[4] + 1.4, 3.4),
      subtitle: '逃离这里',
      subHint: '从顶楼逐层向下突围 · 逃出沦陷街区'
    },
    group: g, doors, destructibles, colliders, encounters,
    playerSpawn: { x: -0.6, z: 7.6, y: FLOOR_Y[4], yaw: 0.0 },
    getFloorHeight, clampPosition, resetAct, onModeSelected,
    isExitUnlocked: () => true,
    checkEncounterTrigger(pos) {
      if (!encounters[0].triggered) return encounters[0];
      const curY = pos ? pos.y - 1.48 : FLOOR_Y[4];
      for (let i = 1; i < encounters.length; i++) {
        const enc = encounters[i];
        if (!enc.triggered && Math.abs(curY - FLOOR_Y[enc.floorIdx]) < 1.8) return enc;
      }
      return null;
    },
    checkExitReached(pos) {
      return pos.y < 3.0 && Math.abs(pos.x) < 2.0 && pos.z > 10.3;
    },
    getObjectivePos(pos) {
      const curY = pos ? pos.y - 1.48 : FLOOR_Y[4];
      if (!modeChosen) return { x: -0.7, z: 3.4, label: '5F 顶楼 · 右键选难度或血海模式' };
      if (curY > FLOOR_Y[3] + 1.8) return { x: 5.7, z: 4.0, label: '东侧楼梯 · 下往 4F 人体研究区' };
      if (curY > FLOOR_Y[2] + 1.8) return { x: -1.5, z: 1.2, label: '4F 人体研究区 · 破门或下往 3F' };
      if (curY > FLOOR_Y[1] + 1.8) return { x: -1.5, z: 1.2, label: '3F 家居宿舍区 · 破门或下往 2F' };
      if (curY > FLOOR_Y[0] + 1.8) return { x: -1.5, z: 1.2, label: '2F 办公区域 · 破门或下往 1F' };
      return { x: 0.0, z: 10.2, label: '1F 逃生大门 · 冲出大楼逃离这里' };
    },
    update(dt, simTime) {
      const t = simTime || 0;
      for (let i = 0; i < crowdZombies.length; i++) {
        const cz = crowdZombies[i];
        const a = t * cz.speed + cz.phase;
        dummy.position.set(cz.baseX + Math.cos(a) * cz.radius, cz.y, cz.baseZ + Math.sin(a * 0.85) * cz.radius);
        dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
        dummy.updateMatrix();
        crowdInstanced.setMatrixAt(i, dummy.matrix);
      }
      crowdInstanced.instanceMatrix.needsUpdate = true;
      exitSignSpr.position.y = 3.1 + Math.sin(t * 3.2) * 0.12;
      return { swayRoll: 0, swayBob: 0 };
    }
  };
}
