import * as THREE from 'three';
import { createArchMaterials, addBox, addStairFlightZ, addHingedDoor, resolveBoxCollisions, makeDiegeticTextTexture } from '../arch_utils.js?v=77';
import { DIFF_SELECTOR_WORDS, HORDE_SELECTOR_WORDS } from '../vocab.js?v=136';

// ==============================================================================
// DEMO TOWER: 正式 Demo 关卡
// 1. 开场城市全景 -> 浮出「逃离这里」-> 镜头推入 Demo 主楼露天楼顶
// 2. 露天楼顶(5F): 安全起步，选模式(打核心选难度 / 血海模式) -> 开枪打碎楼顶楼梯间门下楼
// 3. 逐层清场下楼: 4F人体研究区 -> 3F家居宿舍区 -> 2F办公区域 -> 1F食堂区 -> 清场冲出大门逃离
// ==============================================================================

const FLOOR_H = 3.6;
const FLOOR_Y = [0, 3.6, 7.2, 10.8, 14.4]; // 0:1F, 1:2F, 2:3F, 3:4F, 4:露天楼顶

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
  const floorRoof  = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.90, metalness: 0.04 });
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

  // 2. DEMO 主楼（1F-4F 室内 + 5F 露天楼顶天台）
  const towerExteriorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68, metalness: 0.08 });
  const towerFrameMat    = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.25 });
  for (const sx of [-7.35, 7.35]) {
    addBox(g, 0.26, FLOOR_H * 4 + 1.2, 0.45, sx, FLOOR_H * 2.0, -10.1, towerFrameMat, true, true);
    addBox(g, 0.26, FLOOR_H * 4 + 1.2, 0.45, sx, FLOOR_H * 2.0,  10.1, towerFrameMat, true, true);
  }

  // 露天楼顶（Y = 14.4m）：无天花板，四周 1.15m 女儿墙，可直接俯瞰周围城市和丧尸
  const roofY = FLOOR_Y[4];
  addBox(g, 11.4, 0.22, 20.0, -1.5, roofY - 0.11, 0, floorRoof, true, true);
  addBox(g, 3.0,  0.22, 5.8,   5.7, roofY - 0.11,  7.1, floorRoof, true, true);
  addBox(g, 3.0,  0.22, 5.8,   5.7, roofY - 0.11, -7.1, floorRoof, true, true);
  // 四周女儿墙（防掉落碰撞）
  addBox(g, 14.8, 1.15, 0.28,  0.0, roofY + 0.575, -10.0, towerFrameMat, true, true, colliders);
  addBox(g, 14.8, 1.15, 0.28,  0.0, roofY + 0.575,  10.0, towerFrameMat, true, true, colliders);
  addBox(g, 0.28, 1.15, 20.2, -7.2, roofY + 0.575,   0.0, towerFrameMat, true, true, colliders);
  addBox(g, 0.28, 1.15, 20.2,  7.2, roofY + 0.575,   0.0, towerFrameMat, true, true, colliders);
  // 天台设备：空调外机、配电箱、通风管道
  addBox(g, 3.2, 1.0, 1.1, -4.6, roofY + 0.50, -7.8, steelMat, true, true, colliders);
  addBox(g, 2.0, 1.5, 1.0,  1.2, roofY + 0.75, -8.2, steelMat, true, true, colliders);
  addBox(g, 1.2, 0.9, 2.6, -5.6, roofY + 0.45,  2.5, steelMat, true, true, colliders);

  // 楼顶楼梯间出口小屋（罩住东侧楼梯井 X: +4.2..+7.2, Z: -4.4..+4.4）
  addBox(g, 3.2, 3.0, 0.24, 5.7, roofY + 1.5, -4.4, towerExteriorMat, true, true, colliders); // 北墙
  addBox(g, 0.24, 3.0, 9.0, 4.2, roofY + 1.5,  0.0, towerExteriorMat, true, true, colliders); // 西墙
  addBox(g, 0.24, 3.0, 9.0, 7.2, roofY + 1.5,  0.0, towerExteriorMat, true, true, colliders); // 东墙
  addBox(g, 3.3, 0.24, 9.2, 5.7, roofY + 3.0,  0.0, towerFrameMat, true, true);               // 小屋顶盖
  // 小屋南墙（Z = +4.4）：中间留 1.5m 门洞 (X: 4.95..6.45)
  addBox(g, 0.75, 3.0, 0.24, 4.575, roofY + 1.5, 4.4, towerExteriorMat, true, true, colliders);
  addBox(g, 0.75, 3.0, 0.24, 6.825, roofY + 1.5, 4.4, towerExteriorMat, true, true, colliders);
  addBox(g, 1.70, 0.65, 0.24, 5.7,  roofY + 2.68, 4.4, towerExteriorMat, true, true);

  // 楼顶楼梯间门（必须先选模式，再开枪打碎这扇楼顶门才能下楼！）
  const roofDoor = addHingedDoor(g, 5.7, roofY, 4.4, 1.50, 2.35, 0, 1, M.door, trimDark, doors, destructibles, colliders);
  roofDoor.dObj.lockedUntilBossDead = true; // 未选模式前无法打碎，选完模式立即解锁可打碎
  roofDoor.dObj.breachPayload = { id: 'roof_entry', released: true, count: 0 }; // 防止靠近自动推开，必须开枪打碎！
  const roofDoorTex = makeDiegeticTextTexture('楼顶楼梯门 · 开枪打碎下楼', '选完模式后 2 枪破门', '#ffffff', 'rgba(17,18,22,0.92)', '#00d8ff');
  const roofDoorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.56),
    new THREE.MeshBasicMaterial({ map: roofDoorTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  roofDoorMesh.position.set(0.75, 1.48, 0.042);
  roofDoor.dObj.mesh.add(roofDoorMesh);

  const roofLockBar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.16), M.lockRed);
  roofLockBar.position.set(5.7, roofY + 2.65, 4.56);
  g.add(roofLockBar);

  // 构建 1F~4F 室内楼层外壳
  function buildFloorShell(floorIdx, floorMat, titleText, subText, accentHex) {
    const y = FLOOR_Y[floorIdx];
    const ceilY = y + FLOOR_H;
    addBox(g, 11.4, 0.20, 20.0, -1.5, y - 0.10, 0, floorMat, true, true);
    addBox(g, 3.0, 0.20, 5.8, 5.7, y - 0.10,  7.1, floorMat, true, true);
    addBox(g, 3.0, 0.20, 5.8, 5.7, y - 0.10, -7.1, floorMat, true, true);
    if (floorIdx === 0) addBox(g, 3.0, 0.20, 8.4, 5.7, y - 0.10, 0, floorMat, true, true);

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

  // 4 段楼梯（5F天台->4F->3F->2F->1F）
  addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[3], FLOOR_Y[4], -4.2, 4.2, 18, M.stair);
  addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[2], FLOOR_Y[3],  4.2, -4.2, 18, M.stair);
  addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[1], FLOOR_Y[2], -4.2, 4.2, 18, M.stair);
  addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[0], FLOOR_Y[1],  4.2, -4.2, 18, M.stair);

  // 每层清场下楼锁栏（清完该层全部丧尸后自动解锁！）
  const floorLocks = {};
  function addFloorClearLock(floorIdx, lockZ, label) {
    const y = FLOOR_Y[floorIdx];
    const owner = { broken: false };
    colliders.push({ minX: 4.1, maxX: 7.2, minY: y, maxY: y + 3.2, minZ: lockZ - 0.25, maxZ: lockZ + 0.25, owner });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 0.18), M.lockRed);
    bar.position.set(5.7, y + 2.55, lockZ);
    g.add(bar);
    const tex = makeDiegeticTextTexture(label, '清场后解锁下楼', '#ffffff', 'rgba(17,18,22,0.88)', '#ff1022');
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    spr.scale.set(2.4, 0.82, 1);
    spr.position.set(5.7, y + 1.85, lockZ);
    spr.raycast = () => {};
    g.add(spr);
    floorLocks[floorIdx] = { owner, bar, spr, unlocked: false };
  }
  addFloorClearLock(3, -4.3, '4F 清场锁'); // 4F->3F 在北侧 Z=-4.3
  addFloorClearLock(2,  4.3, '3F 清场锁'); // 3F->2F 在南侧 Z=+4.3
  addFloorClearLock(1, -4.3, '2F 清场锁'); // 2F->1F 在北侧 Z=-4.3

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

    const dTex = makeDiegeticTextTexture('破门清场 · ' + roomTitle, roomSub + ' · 2枪破门', '#111216', 'rgba(255,255,255,0.90)', accentHex);
    const dMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.54),
      new THREE.MeshBasicMaterial({ map: dTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    dMesh.position.set(0.75, 1.48, 0.042);
    door.dObj.mesh.add(dMesh);
    return bp;
  }

  // 4F 人体研究区域
  buildFloorShell(3, floorLab, '4F · 人体研究区域', '破门清场后解锁下往 3F', '#ff1022');
  const bpLab = addPartitionWithBreachDoor(3, '人体研究实验室', 'BIO-HUMAN LAB', '#ff1022', 'floor4_lab', 6, ['heart', 'bone', 'eye', 'hand']);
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
  buildFloorShell(2, floorHome, '3F · 家居宿舍区域', '破门清场后解锁下往 2F', '#f59e0b');
  const bpHome = addPartitionWithBreachDoor(2, '员工家居宿舍', 'LIVING AREA', '#f59e0b', 'floor3_home', 7, ['bed', 'lamp', 'cup', 'shoe']);
  addBox(g, 2.0, 0.55, 2.4, -5.2, FLOOR_Y[2] + 0.275, -7.4, woodMat, true, true, colliders);
  addBox(g, 1.85, 0.22, 2.25, -5.2, FLOOR_Y[2] + 0.66, -7.4, M.white, true, true);
  addBox(g, 2.8, 0.78, 0.95, 1.4, FLOOR_Y[2] + 0.39, -7.6, sofaMat, true, true, colliders);
  addBox(g, 1.6, 0.48, 0.9,  1.4, FLOOR_Y[2] + 0.24, -5.6, darkWood, true, true, colliders);
  addBox(g, 1.2, 2.2,  0.7, -5.6, FLOOR_Y[2] + 1.10, -2.5, darkWood, true, true, colliders);

  // 2F 办公区域
  buildFloorShell(1, floorOff, '2F · 办公区域', '破门清场后解锁下往 1F', '#0ea5e9');
  const bpOffice = addPartitionWithBreachDoor(1, '核心办公大厅', 'OFFICE ZONE', '#0ea5e9', 'floor2_office', 8, ['book', 'phone', 'bag', 'watch']);
  for (const ox of [-4.8, -1.6]) {
    for (const oz of [-6.8, -3.4]) {
      addBox(g, 2.0, 0.76, 1.0, ox, FLOOR_Y[1] + 0.38, oz, woodMat, true, true, colliders);
      addBox(g, 2.0, 0.55, 0.08, ox, FLOOR_Y[1] + 1.04, oz - 0.46, accentTeal, false, false);
    }
  }
  addBox(g, 1.8, 0.78, 4.4, 2.0, FLOOR_Y[1] + 0.39, -5.2, darkWood, true, true, colliders);

  // 1F 食堂区域 + 逃生大堂（清场后解锁逃生大门）
  buildFloorShell(0, floorCafe, '1F · 食堂与逃生大堂', '清场后冲出逃生大门', '#10b981');
  const bpCafe = addPartitionWithBreachDoor(0, '员工食堂区', 'CAFETERIA', '#10b981', 'floor1_cafe', 8, ['apple', 'banana', 'bottle', 'cup']);
  for (const cx of [-4.6, 1.2]) {
    for (const cz of [-6.6, -3.2]) {
      addBox(g, 2.4, 0.76, 1.05, cx, 0.38, cz, woodMat, true, true, colliders);
    }
  }
  addBox(g, 6.2, 1.08, 0.9, -1.5, 0.54, -8.8, accentRed, true, true, colliders);

  const exitOwner = { broken: false };
  colliders.push({ minX: -1.4, maxX: 1.4, minY: 0, maxY: 3.0, minZ: 9.8, maxZ: 10.3, owner: exitOwner });
  const exitBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), M.lockRed);
  exitBar.position.set(0, 2.85, 9.85);
  g.add(exitBar);
  const mainExitDoor = addHingedDoor(g, 0, 0, 9.95, 2.2, 2.75, 0, -1, M.door, trimDark, doors, destructibles, colliders);
  mainExitDoor.dObj.lockedUntilBossDead = true;
  mainExitDoor.dObj.onBreak = () => { exitOwner.broken = true; };
  const exitSignTex = makeDiegeticTextTexture('1F 清场后解锁逃生大门', 'CLEAR CAFETERIA TO ESCAPE', '#ffffff', 'rgba(17,18,22,0.90)', '#ff1022');
  const exitSignSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: exitSignTex, transparent: true }));
  exitSignSpr.scale.set(2.8, 0.95, 1);
  exitSignSpr.position.set(0, 3.1, 8.6);
  exitSignSpr.raycast = () => {};
  g.add(exitSignSpr);
  floorLocks[0] = { owner: exitOwner, bar: exitBar, spr: exitSignSpr, unlocked: false, isFinalExit: true };

  const encounters = [
    {
      id: 0, name: '露天楼顶 · 模式抉择', wordsPerZ: 4, triggered: false, cleared: false,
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
      id: 1, name: '4F 人体研究区', wordsPerZ: 1, triggered: false, cleared: false, floorIdx: 3, bp: bpLab,
      spawns: [
        { x: -3.2, z: -2.0, y: FLOOR_Y[3], isCore: true, lockedBuilding: bpLab },
        { x: -0.2, z: -4.2, y: FLOOR_Y[3], isCore: true, lockedBuilding: bpLab },
        { x:  1.8, z: -2.4, y: FLOOR_Y[3], isCore: true, lockedBuilding: bpLab }
      ]
    },
    {
      id: 2, name: '3F 家居宿舍区', wordsPerZ: 1, triggered: false, cleared: false, floorIdx: 2, bp: bpHome,
      spawns: [
        { x: -3.0, z: -2.2, y: FLOOR_Y[2], isCore: true, lockedBuilding: bpHome },
        { x: -0.4, z: -4.5, y: FLOOR_Y[2], isCore: true, lockedBuilding: bpHome },
        { x:  1.6, z: -2.6, y: FLOOR_Y[2], isCore: true, lockedBuilding: bpHome }
      ]
    },
    {
      id: 3, name: '2F 办公区域', wordsPerZ: 1, triggered: false, cleared: false, floorIdx: 1, bp: bpOffice,
      spawns: [
        { x: -3.2, z: -1.8, y: FLOOR_Y[1], isCore: true, lockedBuilding: bpOffice },
        { x: -0.2, z: -4.0, y: FLOOR_Y[1], isCore: true, lockedBuilding: bpOffice },
        { x:  1.5, z: -2.2, y: FLOOR_Y[1], isCore: true, lockedBuilding: bpOffice }
      ]
    },
    {
      id: 4, name: '1F 食堂区域', wordsPerZ: 1, triggered: false, cleared: false, floorIdx: 0, bp: bpCafe,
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
    roofDoor.dObj.lockedUntilBossDead = false; // 解锁楼顶门，让玩家开枪打碎！
    roofLockBar.material = M.openGrn;
    if (isHorde) {
      for (const bp of breachPayloads) bp.count = Math.max(bp.count, 14);
    }
  }

  // 每帧由 main.js 调用：检测当前楼层是否已经破门并全部清场
  function checkFloorClears(activeZombies, breachQueue, flashWord) {
    for (let i = 1; i < encounters.length; i++) {
      const enc = encounters[i];
      const fl = floorLocks[enc.floorIdx];
      if (!fl || fl.unlocked || !enc.triggered || !enc.bp || !enc.bp.released) continue;
      const fy = FLOOR_Y[enc.floorIdx];
      const aliveOnFloor = activeZombies.some((z) => !z.dying && Math.abs(z.root.position.y - fy) < 2.2);
      const queuedOnFloor = breachQueue.some((q) => q.buildingId === enc.bp.id);
      if (!aliveOnFloor && !queuedOnFloor) {
        fl.unlocked = true;
        enc.cleared = true;
        fl.owner.broken = true;
        fl.bar.material = M.openGrn;
        if (fl.isFinalExit) {
          mainExitDoor.dObj.lockedUntilBossDead = false;
          fl.spr.material.map = makeDiegeticTextTexture('逃生大门已解锁 · 冲出去！', 'ESCAPE NOW', '#ffffff', 'rgba(0,168,85,0.92)', '#00d66b');
          fl.spr.material.needsUpdate = true;
          if (flashWord) flashWord('1F 已清场 · 冲出逃生大门！', '#00d66b');
        } else {
          fl.spr.visible = false;
          if (flashWord) flashWord((enc.floorIdx + 1) + 'F 已清场 · 下楼前往 ' + enc.floorIdx + 'F！', '#00d66b');
        }
      }
    }
  }

  function resetAct() {
    modeChosen = false;
    roofDoor.dObj.lockedUntilBossDead = true;
    roofLockBar.material = M.lockRed;
    mainExitDoor.dObj.lockedUntilBossDead = true;
    for (const k of Object.keys(floorLocks)) {
      const fl = floorLocks[k];
      fl.unlocked = false;
      fl.owner.broken = false;
      fl.bar.material = M.lockRed;
      fl.spr.visible = true;
    }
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
      midLook: new THREE.Vector3(-2, 16, 2),
      endPos: new THREE.Vector3(-0.6, FLOOR_Y[4] + 1.48, 7.6),
      endLook: new THREE.Vector3(-0.6, FLOOR_Y[4] + 1.4, 3.4),
      subtitle: '逃离这里',
      subHint: '在楼顶选择模式 · 打碎楼顶门逐层清场下楼'
    },
    group: g, doors, destructibles, colliders, encounters,
    playerSpawn: { x: -0.6, z: 7.6, y: FLOOR_Y[4], yaw: 0.0 },
    getFloorHeight, clampPosition, resetAct, onModeSelected, checkFloorClears,
    isExitUnlocked: () => floorLocks[0] && floorLocks[0].unlocked,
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
      return floorLocks[0] && floorLocks[0].unlocked && pos.y < 3.0 && Math.abs(pos.x) < 2.0 && pos.z > 10.3;
    },
    getObjectivePos(pos) {
      const curY = pos ? pos.y - 1.48 : FLOOR_Y[4];
      if (!modeChosen) return { x: -0.7, z: 3.4, label: '露天楼顶 · 右键选难度或血海模式' };
      if (curY > FLOOR_Y[3] + 1.8) return { x: 5.7, z: 4.4, label: '开枪打碎楼顶楼梯门 · 下往 4F' };
      if (curY > FLOOR_Y[2] + 1.8) return floorLocks[3].unlocked ? { x: 5.7, z: -4.2, label: '4F 已清场 · 下楼前往 3F' } : { x: -1.5, z: 1.2, label: '4F 人体研究区 · 破门并清场' };
      if (curY > FLOOR_Y[1] + 1.8) return floorLocks[2].unlocked ? { x: 5.7, z:  4.2, label: '3F 已清场 · 下楼前往 2F' } : { x: -1.5, z: 1.2, label: '3F 家居宿舍区 · 破门并清场' };
      if (curY > FLOOR_Y[0] + 1.8) return floorLocks[1].unlocked ? { x: 5.7, z: -4.2, label: '2F 已清场 · 下楼前往 1F' } : { x: -1.5, z: 1.2, label: '2F 办公区域 · 破门并清场' };
      return floorLocks[0].unlocked ? { x: 0.0, z: 10.2, label: '1F 已清场 · 冲出逃生大门' } : { x: -1.5, z: 1.2, label: '1F 食堂区域 · 破门并清场' };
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
