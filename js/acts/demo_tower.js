import * as THREE from 'three';
import { createArchMaterials, addBox, addStairFlightZ, addHingedDoor, resolveBoxCollisions, makeDiegeticTextTexture } from '../arch_utils.js?v=77';
import { DIFF_SELECTOR_WORDS, HORDE_SELECTOR_WORDS } from '../vocab.js?v=173';

// ==============================================================================
// DEMO TOWER: 7层 Kenney 标志写字楼 + 露天楼顶天台 + 全1000词库按楼层主题分发
// 开场城市全景 -> 浮出「逃离这里」-> 镜头推入 7层大楼露天楼顶
// 流程：楼顶选模式 -> 开枪打碎楼顶楼梯间门 -> 7F->6F->5F->4F->3F->2F->1F 逐层破门清场下楼 -> 1F大门逃离
// ==============================================================================

const FLOOR_H = 3.6;
// 0:1F, 1:2F, 2:3F, 3:4F, 4:5F, 5:6F, 6:7F, 7:露天楼顶(Roof)
const FLOOR_Y = [0, 3.6, 7.2, 10.8, 14.4, 18.0, 21.6, 25.2];

export function buildDemoTower(cityAssets, matZombieBody) {
  const M = createArchMaterials();
  const g = new THREE.Group();
  const doors = [];
  const destructibles = [];
  const colliders = [];

  // Kenney Skyscraper 外立面材质：米白角柱 + 深灰窗间墙 + 蓝灰反光玻璃幕墙 + 1F 暖黄雨棚
  const facadeWhite  = new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.55, metalness: 0.08 });
  const facadeDark   = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.18 });
  const facadeGlass  = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.16, metalness: 0.35, transparent: true, opacity: 0.52 });
  const awningYellow = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.50, metalness: 0.05 });
  const trimDark     = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.14 });
  const floorRoof    = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.90, metalness: 0.04 });
  const woodMat      = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.75, metalness: 0.03 });
  const darkWood     = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.72, metalness: 0.04 });
  const labPodMat    = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.48 });
  const sofaMat      = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.02 });
  const accentRed    = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.1 });
  const accentGreen  = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65, metalness: 0.04 });
  const accentTeal   = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.15 });
  const steelMat     = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.38, metalness: 0.55 });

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
    return {
      obj: clone,
      topY: y + (m.box.max.y - m.box.min.y) * scale,
      w: (m.box.max.x - m.box.min.x) * scale,
      d: (m.box.max.z - m.box.min.z) * scale
    };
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
    { fn: 'building-skyscraper-b.glb', x: -26, z: -6, s: 9.0, r: 0 },
    { fn: 'building-a.glb', x: -26, z: 8, s: 8.8, r: Math.PI * 0.5 },
    { fn: 'building-skyscraper-d.glb', x: -50, z: -6, s: 10.0, r: 0 },
    { fn: 'building-b.glb', x: -26, z: -30, s: 9.0, r: 0 },
    { fn: 'building-c.glb', x: -50, z: -30, s: 9.5, r: Math.PI },
    { fn: 'building-d.glb', x: -50, z: 6, s: 9.0, r: Math.PI * 0.5 },
    { fn: 'building-e.glb', x: -50, z: 30, s: 9.5, r: 0 },
    { fn: 'building-f.glb', x: -26, z: 30, s: 9.0, r: -Math.PI * 0.5 },
    { fn: 'building-g.glb', x: -2, z: -30, s: 9.0, r: 0 },
    { fn: 'building-h.glb', x: 10, z: -30, s: 9.5, r: Math.PI },
    { fn: 'building-k.glb', x: -2, z: 30, s: 8.8, r: Math.PI },
    { fn: 'building-m.glb', x: 10, z: 30, s: 9.2, r: 0 },
    { fn: 'building-type-a.glb', x: 34, z: -6, s: 9.5, r: -Math.PI * 0.5 },
    { fn: 'building-type-c.glb', x: 34, z: 10, s: 8.5, r: 0 },
    { fn: 'building-type-f.glb', x: -62, z: -18, s: 9.0, r: Math.PI * 0.5 },
    { fn: 'building-a.glb', x: -62, z: 6, s: 9.0, r: 0 }
  ];
  const FLAT_ROOF_WHITELIST = new Set(['building-a.glb', 'building-b.glb', 'building-c.glb', 'building-d.glb', 'building-e.glb', 'building-f.glb', 'building-g.glb', 'building-h.glb']);
  for (const b of surroundingBuildings) {
    const placed = placeCityModel(b.fn, b.x, -0.1, b.z, b.s, b.r);
    if (placed && FLAT_ROOF_WHITELIST.has(b.fn) && placed.w >= 6.0 && placed.d >= 6.0) {
      // Kenney flat roofs have a small parapet/AC lip at box.max.y; lower slightly (-0.35) so feet plant solidly on the roof deck
      const safeRx = Math.max(0.5, placed.w * 0.5 - 2.2);
      const safeRz = Math.max(0.5, placed.d * 0.5 - 2.2);
      roofSpots.push({ x: b.x, y: placed.topY - 0.35, z: b.z, safeRx, safeRz });
    }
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

  // 街道 + 周围楼顶游荡的无核心丧尸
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
    const cnt = 1 + Math.floor(Math.random() * 2);
    for (let k = 0; k < cnt; k++) {
      const walkR = Math.min(0.65, rf.safeRx * 0.4, rf.safeRz * 0.4);
      const ox = (Math.random() - 0.5) * Math.max(0.2, (rf.safeRx - walkR) * 1.4);
      const oz = (Math.random() - 0.5) * Math.max(0.2, (rf.safeRz - walkR) * 1.4);
      crowdZombies.push({
        baseX: rf.x + ox, baseZ: rf.z + oz, y: rf.y,
        phase: Math.random() * Math.PI * 2, speed: 0.18 + Math.random() * 0.22,
        radius: walkR, rotY: Math.random() * Math.PI * 2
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

  // 2. DEMO 7层写字楼外立面框架（还原 Kenney Skyscraper 标志性白角柱 + 7层蓝灰横窗带 + 1F暖黄雨棚）
  const totalH = FLOOR_H * 7;
  for (const sx of [-7.35, 7.35]) {
    for (const sz of [-10.15, 10.15]) {
      addBox(g, 0.72, totalH + 1.4, 0.72, sx, totalH * 0.5 + 0.5, sz, facadeWhite, true, true);
    }
  }
  // 1F 南侧入口暖黄雨棚
  addBox(g, 4.2, 0.28, 1.8, 0, 3.15, 10.9, awningYellow, true, true);

  // 露天楼顶天台 (Y = 25.2m)
  const roofY = FLOOR_Y[7];
  addBox(g, 11.4, 0.24, 20.0, -1.5, roofY - 0.12, 0, floorRoof, true, true);
  addBox(g, 3.0,  0.24, 5.8,   5.7, roofY - 0.12,  7.1, floorRoof, true, true);
  addBox(g, 3.0,  0.24, 5.8,   5.7, roofY - 0.12, -7.1, floorRoof, true, true);
  // 白色女儿墙（还原 Kenney 楼顶白边）
  addBox(g, 15.2, 1.15, 0.36,  0.0, roofY + 0.575, -10.05, facadeWhite, true, true, colliders);
  addBox(g, 15.2, 1.15, 0.36,  0.0, roofY + 0.575,  10.05, facadeWhite, true, true, colliders);
  addBox(g, 0.36, 1.15, 20.3, -7.25, roofY + 0.575,   0.0, facadeWhite, true, true, colliders);
  addBox(g, 0.36, 1.15, 20.3,  7.25, roofY + 0.575,   0.0, facadeWhite, true, true, colliders);
  // 天台设备
  addBox(g, 3.2, 1.0, 1.1, -4.6, roofY + 0.50, -7.8, steelMat, true, true, colliders);
  addBox(g, 2.0, 1.5, 1.0,  1.2, roofY + 0.75, -8.2, steelMat, true, true, colliders);
  addBox(g, 1.2, 0.9, 2.6, -5.6, roofY + 0.45,  2.5, steelMat, true, true, colliders);

  // 楼顶楼梯间出口小屋（还原 Kenney 屋顶方亭）
  addBox(g, 3.2, 3.0, 0.24, 5.7, roofY + 1.5, -4.4, facadeWhite, true, true, colliders);
  addBox(g, 0.24, 3.0, 9.0, 4.2, roofY + 1.5,  0.0, facadeWhite, true, true, colliders);
  addBox(g, 0.24, 3.0, 9.0, 7.2, roofY + 1.5,  0.0, facadeWhite, true, true, colliders);
  addBox(g, 3.4, 0.28, 9.3, 5.7, roofY + 3.05, 0.0, facadeDark, true, true);
  addBox(g, 0.75, 3.0, 0.24, 4.575, roofY + 1.5, 4.4, facadeWhite, true, true, colliders);
  addBox(g, 0.75, 3.0, 0.24, 6.825, roofY + 1.5, 4.4, facadeWhite, true, true, colliders);
  addBox(g, 1.70, 0.65, 0.24, 5.7,  roofY + 2.68, 4.4, facadeWhite, true, true);

  // 楼顶楼梯间门（必须先选模式，再开枪打碎这扇楼顶门下楼）
  const roofDoor = addHingedDoor(g, 5.7, roofY, 4.4, 1.50, 2.35, 0, 1, M.door, trimDark, doors, destructibles, colliders);
  roofDoor.dObj.lockedUntilBossDead = true;
  roofDoor.dObj.breachPayload = { id: 'roof_entry', released: true, count: 0 };
  const roofDoorTex = makeDiegeticTextTexture('楼顶楼梯门 · 开枪打碎下楼', '选完模式后 2 枪破门进入 7F', '#ffffff', 'rgba(17,18,22,0.92)', '#00d8ff');
  const roofDoorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.56),
    new THREE.MeshBasicMaterial({ map: roofDoorTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  roofDoorMesh.position.set(0.75, 1.48, 0.042);
  roofDoor.dObj.mesh.add(roofDoorMesh);
  const roofLockBar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.16), M.lockRed);
  roofLockBar.position.set(5.7, roofY + 2.65, 4.56);
  g.add(roofLockBar);

  // 7 层配置表（全部映射 1000 词库真实主题！）
  // 整栋大楼共 300 只丧尸：7F~2F 每层 45 只(3室内+42破门)，1F 30 只(3室内+27破门)，单词全局绝不重复
  const FLOOR_DEFS = [
    { idx: 6, label: '7F · 第1关 人体生物区 (45只)', sub: '人体/动物/角色词库 · 45只不重复单词', color: 0xdbeafe, hex: '#ff1022', topics: ['服饰与身体', '动物与生物', '人物与角色'], count: 42 },
    { idx: 5, label: '6F · 第2关 家居宿舍区 (45只)', sub: '家居/颜色形状词库 · 45只不重复单词', color: 0xe7dfd5, hex: '#f59e0b', topics: ['家具与家居', '颜色与形状'], count: 42 },
    { idx: 4, label: '5F · 第3关 办公学习区 (45只)', sub: '学习/抽象/时间词库 · 45只不重复单词', color: 0xd8dee6, hex: '#0ea5e9', topics: ['语言与学习', '抽象概念与知识', '时间与频率'], count: 42 },
    { idx: 3, label: '4F · 第4关 植物生态区 (45只)', sub: '植物/自然/属性方位 · 45只不重复单词', color: 0xdcfce7, hex: '#10b981', topics: ['植物与自然', '尺寸与属性', '位置与关系'], count: 42 },
    { idx: 2, label: '3F · 第5关 工程交通区 (45只)', sub: '工具/交通/建筑度量 · 45只不重复单词', color: 0xe2e8f0, hex: '#6366f1', topics: ['工具与交通', '建筑与地点', '数量与度量'], count: 42 },
    { idx: 1, label: '2F · 第6关 战术行动区 (45只)', sub: '动作动词/语法表达 · 45只不重复单词', color: 0xf3e8ff, hex: '#a032ff', topics: ['动作与行为', '语法与表达'], count: 42 },
    { idx: 0, label: '1F · 第7关 食堂逃生厅 (30只)', sub: '食物饮料词库 · 清场冲出大门扫射逃向高架桥', color: 0xfef3c7, hex: '#f59e0b', topics: ['食物与饮料'], count: 27 }
  ];

  // 构建单层 Kenney 玻璃幕墙外壳（四面横条蓝灰窗带 + 窗台白墙 + 室内照明）
  function buildFloorShell(fd) {
    const floorIdx = fd.idx;
    const y = FLOOR_Y[floorIdx];
    const ceilY = y + FLOOR_H;
    const fMat = new THREE.MeshStandardMaterial({ color: fd.color, roughness: 0.65, metalness: 0.04 });

    addBox(g, 11.4, 0.20, 20.0, -1.5, y - 0.10, 0, fMat, true, true);
    addBox(g, 3.0,  0.20, 5.8,   5.7, y - 0.10,  7.1, fMat, true, true);
    addBox(g, 3.0,  0.20, 5.8,   5.7, y - 0.10, -7.1, fMat, true, true);
    if (floorIdx === 0) addBox(g, 3.0, 0.20, 8.4, 5.7, y - 0.10, 0, fMat, true, true);

    // 西墙 & 东墙：下1.0m窗台墙 + 中1.9m蓝灰玻璃幕墙 + 上0.7m窗楣（透明可看室外城市，带隐形防跌落碰撞）
    for (const wx of [-7.2, 7.2]) {
      addBox(g, 0.26, 1.0, 20.2, wx, y + 0.50, 0, facadeWhite, true, true, colliders);
      addBox(g, 0.26, 0.7, 20.2, wx, y + 3.25, 0, facadeDark,  true, true);
      addBox(g, 0.12, 1.9, 19.2, wx, y + 1.95, 0, facadeGlass, false, false);
      colliders.push({ minX: wx - 0.18, maxX: wx + 0.18, minY: y, maxY: ceilY, minZ: -10.1, maxZ: 10.1 });
    }
    // 北墙：同样蓝灰横窗带
    addBox(g, 14.6, 1.0, 0.26, 0, y + 0.50, -10.0, facadeWhite, true, true, colliders);
    addBox(g, 14.6, 0.7, 0.26, 0, y + 3.25, -10.0, facadeDark,  true, true);
    addBox(g, 13.4, 1.9, 0.12, 0, y + 1.95, -10.0, facadeGlass, false, false);
    colliders.push({ minX: -7.3, maxX: 7.3, minY: y, maxY: ceilY, minZ: -10.2, maxZ: -9.85 });

    // 南墙：2F-7F 蓝灰横窗带，1F 留 2.8m 逃生大门洞
    if (floorIdx > 0) {
      addBox(g, 14.6, 1.0, 0.26, 0, y + 0.50, 10.0, facadeWhite, true, true, colliders);
      addBox(g, 14.6, 0.7, 0.26, 0, y + 3.25, 10.0, facadeDark,  true, true);
      addBox(g, 13.4, 1.9, 0.12, 0, y + 1.95, 10.0, facadeGlass, false, false);
      colliders.push({ minX: -7.3, maxX: 7.3, minY: y, maxY: ceilY, minZ: 9.85, maxZ: 10.2 });
    } else {
      addBox(g, 5.9, FLOOR_H, 0.26, -4.25, y + FLOOR_H * 0.5, 10.0, facadeWhite, true, true, colliders);
      addBox(g, 5.9, FLOOR_H, 0.26,  4.25, y + FLOOR_H * 0.5, 10.0, facadeWhite, true, true, colliders);
      addBox(g, 2.8, 0.9,     0.26,  0.0,  y + FLOOR_H - 0.45, 10.0, facadeDark, true, true);
    }

    // 室内吸顶灯 + 楼梯间隔墙 + 楼层指引牌
    for (const lx of [-3.6, 1.0]) {
      for (const lz of [-5.2, 0.0, 5.2]) {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.5), M.glowWin);
        l.position.set(lx, ceilY - 0.14, lz);
        l.rotation.x = Math.PI * 0.5;
        g.add(l);
      }
    }
    addBox(g, 0.24, FLOOR_H, 8.8, 4.2, y + FLOOR_H * 0.5, 0, M.white, true, true, colliders);
    const signTex = makeDiegeticTextTexture(fd.label, fd.sub, '#111216', 'rgba(255,255,255,0.92)', fd.hex);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.92),
      new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
    );
    signMesh.position.set(-1.5, y + 2.55, 1.38);
    g.add(signMesh);
  }

  // 7 段折返楼梯（Roof->7F->6F->5F->4F->3F->2F->1F）
  for (let i = 0; i < 7; i++) {
    // i=6 (7F->Roof): zHigh=+4.2 (right inside roofDoor at Z=+4.4), zLow=-4.2 (7F)
    // i=5 (6F->7F):   zHigh=-4.2 (7F down entry), zLow=+4.2 (6F)
    const zLow  = (i % 2 === 0) ? -4.2 :  4.2;
    const zHigh = (i % 2 === 0) ?  4.2 : -4.2;
    addStairFlightZ(g, 5.7, 2.6, FLOOR_Y[i], FLOOR_Y[i + 1], zLow, zHigh, 18, M.stair);
  }

  // 每层清场下楼锁栏
  const floorLocks = {};
  function addFloorClearLock(floorIdx, lockZ, label) {
    const y = FLOOR_Y[floorIdx];
    const owner = { broken: false };
    // 不放物理墙堵死楼梯落地口，改为在 getFloorHeight 中锁定禁止下降到下一层，确保玩家能顺畅走出楼梯进入本层大厅！
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.14), M.lockRed);
    bar.position.set(5.7, y + 3.10, lockZ);
    g.add(bar);
    const tex = makeDiegeticTextTexture(label, '左转进大厅清场后解锁下楼', '#ffffff', 'rgba(17,18,22,0.88)', '#ff1022');
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    spr.scale.set(2.2, 0.72, 1);
    spr.position.set(5.7, y + 2.65, lockZ);
    spr.raycast = () => {};
    g.add(spr);
    floorLocks[floorIdx] = { owner, bar, spr, unlocked: false };
  }
  for (let f = 6; f >= 1; f--) {
    // 下楼入口在 zHigh(f-1) 处：f=6->5 在 Z=-4.3, f=5->4 在 Z=+4.3 ...
    const lockZ = ((f - 1) % 2 === 0) ? 4.3 : -4.3;
    addFloorClearLock(f, lockZ, (f + 1) + 'F 清场锁');
  }

  const breachPayloads = [];
  function addPartitionWithBreachDoor(fd) {
    const floorIdx = fd.idx;
    const y = FLOOR_Y[floorIdx];
    const breachId = 'floor_' + (floorIdx + 1) + 'f';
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
      dirX: 0, dirZ: 1, count: fd.count, topics: fd.topics, released: false,
      interiorBounds: { minX: -6.6, maxX: 3.6, minZ: -9.2, maxZ: 0.7 }
    };
    door.dObj.breachPayload = bp;
    breachPayloads.push(bp);

    const dTex = makeDiegeticTextTexture('破门清场 · ' + (floorIdx + 1) + 'F', '2枪破门 · 1000词库主题波次', '#111216', 'rgba(255,255,255,0.90)', fd.hex);
    const dMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.54),
      new THREE.MeshBasicMaterial({ map: dTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    dMesh.position.set(0.75, 1.48, 0.042);
    door.dObj.mesh.add(dMesh);
    return bp;
  }

  // 构建 7F..1F 室内与家具陈设
  const floorBps = {};
  for (const fd of FLOOR_DEFS) {
    buildFloorShell(fd);
    floorBps[fd.idx] = addPartitionWithBreachDoor(fd);
    const y = FLOOR_Y[fd.idx];
    const addSpecimenPod = (px, py, pz) => {
      // 底座
      addBox(g, 1.5, 0.3, 1.5, px, py + 0.15, pz, steelMat, true, true, colliders);
      // 培养皿内悬浮丧尸标本（头+发光红眼+躯干+四肢）
      const spec = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.15 });
      const headCoreMat = new THREE.MeshBasicMaterial({ color: 0xff1022 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.24), bodyMat);
      torso.position.y = 1.25;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.28), bodyMat);
      head.position.y = 1.76;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), headCoreMat);
      core.position.set(0, 1.78, 0.16);
      const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.12), bodyMat);
      lArm.position.set(-0.30, 1.22, 0.08); lArm.rotation.x = -0.35;
      const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.12), bodyMat);
      rArm.position.set( 0.30, 1.22, 0.08); rArm.rotation.x = -0.35;
      const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), bodyMat);
      lLeg.position.set(-0.12, 0.64, 0); lLeg.rotation.x = 0.12;
      const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), bodyMat);
      rLeg.position.set( 0.12, 0.64, 0); rLeg.rotation.x = -0.10;
      spec.add(torso, head, core, lArm, rArm, lLeg, rLeg);
      spec.position.set(px, py + 0.18, pz);
      g.add(spec);
      // 透明蓝色培养皿玻璃罩
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.4, 14), labPodMat);
      pod.position.set(px, py + 1.35, pz);
      g.add(pod);
    };
    if (fd.idx === 6) { // 7F 人体研究（3个培养皿 + 3个丧尸标本）
      for (const px of [-5.2, -2.0, 1.4]) addSpecimenPod(px, y, -7.8);
      addBox(g, 2.2, 0.92, 1.0, -4.4, y + 0.46, -3.5, steelMat, true, true, colliders);
      addBox(g, 2.2, 0.92, 1.0,  1.2, y + 0.46, -3.5, steelMat, true, true, colliders);
    } else if (fd.idx === 5) { // 6F 家居（同样放置3个装有丧尸的培养皿）
      for (const px of [-5.2, -2.0, 1.4]) addSpecimenPod(px, y, -7.8);
      addBox(g, 2.8, 0.78, 0.95, 1.4, y + 0.39, -4.6, sofaMat, true, true, colliders);
      addBox(g, 1.6, 0.48, 0.9, -2.2, y + 0.24, -4.6, darkWood, true, true, colliders);
    } else if (fd.idx === 4) { // 5F 办公学习
      for (const ox of [-4.8, -1.6]) {
        for (const oz of [-6.8, -3.4]) {
          addBox(g, 2.0, 0.76, 1.0, ox, y + 0.38, oz, woodMat, true, true, colliders);
          addBox(g, 2.0, 0.55, 0.08, ox, y + 1.04, oz - 0.46, accentTeal, false, false);
        }
      }
      addBox(g, 1.8, 0.78, 4.4, 2.0, y + 0.39, -5.2, darkWood, true, true, colliders);
    } else if (fd.idx === 3) { // 4F 植物生态
      for (const px of [-4.6, 0.8]) {
        addBox(g, 2.6, 0.6, 2.6, px, y + 0.3, -6.2, darkWood, true, true, colliders);
        addBox(g, 2.2, 0.9, 2.2, px, y + 0.95, -6.2, accentGreen, true, true);
      }
    } else if (fd.idx === 2) { // 3F 工程交通
      addBox(g, 3.0, 1.1, 1.2, -4.6, y + 0.55, -7.2, steelMat, true, true, colliders);
      addBox(g, 2.4, 1.4, 1.4,  1.2, y + 0.70, -6.8, awningYellow, true, true, colliders);
    } else if (fd.idx === 1) { // 2F 战术行动
      addBox(g, 2.6, 1.1, 0.6, -4.2, y + 0.55, -5.5, facadeDark, true, true, colliders);
      addBox(g, 2.6, 1.1, 0.6,  1.0, y + 0.55, -3.5, facadeDark, true, true, colliders);
    } else if (fd.idx === 0) { // 1F 食堂
      for (const cx of [-4.6, 1.2]) {
        for (const cz of [-6.6, -3.2]) addBox(g, 2.4, 0.76, 1.05, cx, 0.38, cz, woodMat, true, true, colliders);
      }
      addBox(g, 6.2, 1.08, 0.9, -1.5, 0.54, -8.8, accentRed, true, true, colliders);
    }
  }


  // === 室外南侧逃生大街 + 地面红色发光引导条 + 南侧高架桥撤离点 ===
  const redGuideMat = new THREE.MeshBasicMaterial({ color: 0xff1022, transparent: true, opacity: 0.92 });
  const redStripMain = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 46.0), redGuideMat);
  redStripMain.rotation.x = -Math.PI * 0.5;
  redStripMain.position.set(0, 0.045, 33.5);
  g.add(redStripMain);

  // 地面动态红色引导箭头（每隔 4m 一个，指引玩家一路冲向高架桥）
  const guideArrows = [];
  for (let az = 12.5; az <= 52.5; az += 4.0) {
    const arrowGrp = new THREE.Group();
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.22), redGuideMat);
    leftWing.position.set(-0.32, 0.06, -0.22);
    leftWing.rotation.y = Math.PI * 0.25;
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.22), redGuideMat);
    rightWing.position.set(0.32, 0.06, -0.22);
    rightWing.rotation.y = -Math.PI * 0.25;
    arrowGrp.add(leftWing, rightWing);
    arrowGrp.position.set(0, 0, az);
    g.add(arrowGrp);
    guideArrows.push(arrowGrp);
  }

  // 南侧高架桥撤离点（Z = 56）
  for (let i = 0; i < 6; i++) {
    placeCityModel('road-bridge.glb', -26 + i * 12, 4.2, 58, 12.0, Math.PI * 0.5);
  }
  const bridgeDeck = addBox(g, 38, 0.6, 8.0, 0, 4.3, 58, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }), true, true);
  // 上桥斜坡（Z=46 -> Z=56 缓坡直通高架桥）
  const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 11.2), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }));
  rampMesh.position.set(0, 2.05, 51.0);
  rampMesh.rotation.x = -Math.atan2(4.2, 10.5);
  g.add(rampMesh);
  const bridgeGoalBeacon = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 14, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff1022, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
  bridgeGoalBeacon.position.set(0, 11.2, 57.0);
  g.add(bridgeGoalBeacon);
  const bridgeSignTex = makeDiegeticTextTexture('高架桥撤离点 · 冲上去逃离！', 'OVERPASS EXTRACTION', '#ffffff', 'rgba(17,18,22,0.92)', '#ff1022');
  const bridgeSignSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: bridgeSignTex, transparent: true }));
  bridgeSignSpr.scale.set(5.2, 1.65, 1);
  bridgeSignSpr.position.set(0, 7.6, 56.0);
  bridgeSignSpr.raycast = () => {};
  g.add(bridgeSignSpr);

  // 1F 逃生大门（清场后解锁）
  const exitOwner = { broken: false };
  colliders.push({ minX: -1.4, maxX: 1.4, minY: 0, maxY: 3.0, minZ: 9.8, maxZ: 10.3, owner: exitOwner });
  const exitBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), M.lockRed);
  exitBar.position.set(0, 2.85, 9.85);
  g.add(exitBar);
  const mainExitDoor = addHingedDoor(g, 0, 0, 9.95, 2.2, 2.75, 0, -1, M.door, trimDark, doors, destructibles, colliders);
  mainExitDoor.dObj.lockedUntilBossDead = true;
  mainExitDoor.dObj.onBreak = () => { exitOwner.broken = true; };
  const exitSignTex = makeDiegeticTextTexture('1F 清场后解锁逃生大门', 'CLEAR 1F TO ESCAPE', '#ffffff', 'rgba(17,18,22,0.90)', '#ff1022');
  const exitSignSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: exitSignTex, transparent: true }));
  exitSignSpr.scale.set(2.8, 0.95, 1);
  exitSignSpr.position.set(0, 3.1, 8.6);
  exitSignSpr.raycast = () => {};
  g.add(exitSignSpr);
  floorLocks[0] = { owner: exitOwner, bar: exitBar, spr: exitSignSpr, unlocked: false, isFinalExit: true };

  // Encounters: 0=楼顶模式选择, 1..7 = 7F..1F
  const encounters = [
    {
      id: 0, name: '露天楼顶 · 模式抉择', wordsPerZ: 4, triggered: false, cleared: false,
      isDifficultySelector: true,
      spawns: [
        {
          x: -2.2, z: 3.4, y: roofY, isCore: true, isSelector: true,
          forcedWords: DIFF_SELECTOR_WORDS,
          headTag: '打核心 · 选难度', headSub: 'ZERO / TWO / THREE / FOUR', headColor: '#00d8ff'
        },
        {
          x: 0.8, z: 3.4, y: roofY, isCore: true, isSelector: true,
          forcedWords: HORDE_SELECTOR_WORDS,
          headTag: '血海模式', headSub: '右键输入 OCEAN 开启血海', headColor: '#ff1022'
        }
      ]
    }
  ];
  FLOOR_DEFS.forEach((fd, idx) => {
    const bp = floorBps[fd.idx];
    const fy = FLOOR_Y[fd.idx];
    encounters.push({
      id: idx + 1, name: fd.label, wordsPerZ: 1, triggered: false, cleared: false,
      floorIdx: fd.idx, bp, topics: fd.topics,
      spawns: [
        { x: -3.2, z: -2.0, y: fy, isCore: true, lockedBuilding: bp, topics: fd.topics },
        { x: -0.2, z: -4.2, y: fy, isCore: true, lockedBuilding: bp, topics: fd.topics },
        { x:  1.8, z: -2.4, y: fy, isCore: true, lockedBuilding: bp, topics: fd.topics }
      ]
    });
  });

  // 室外街道左键扫射丧尸群（出门即可直接左键狂扫，沿红色引导条冲向高架桥！）
  const outdoorSpawns = [];
  for (let oz = 15.5; oz <= 44.5; oz += 2.6) {
    outdoorSpawns.push({ x: -2.4 + (Math.random() - 0.5) * 1.4, z: oz, y: 0, isCore: false });
    outdoorSpawns.push({ x:  2.4 + (Math.random() - 0.5) * 1.4, z: oz + 1.1, y: 0, isCore: false });
  }
  encounters.push({
    id: 8, name: '室外突围 · 左键扫射冲向高架桥', wordsPerZ: 0, triggered: false, cleared: false,
    isOutdoorHorde: true, floorIdx: 0,
    spawns: outdoorSpawns
  });

  let modeChosen = false;
  function onModeSelected(isHorde = false) {
    modeChosen = true;
    roofDoor.dObj.lockedUntilBossDead = false;
    roofLockBar.material = M.openGrn;
    if (isHorde) {
      for (const bp of breachPayloads) bp.count = Math.max(bp.count, 14);
    }
  }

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

  function getFloorHeight(x, z, curY = roofY) {
    // 室外高架桥斜坡与桥面高度 (Z: 45.5 -> 56.0 缓坡上升至 4.6m)
    if (z > 10.2 && curY < 6.0) {
      if (z >= 55.5) return 4.6;
      if (z >= 45.5 && Math.abs(x) <= 4.2) return ((z - 45.5) / 10.0) * 4.6;
      return 0;
    }
    // 计算当前允许到达的最低楼层索引 minFloorIdx（未清场的楼层禁止再往下走）
    let minFloorIdx = 0;
    for (let f = 6; f >= 1; f--) {
      if (floorLocks[f] && !floorLocks[f].unlocked) {
        minFloorIdx = f;
        break;
      }
    }
    const minAllowedY = FLOOR_Y[minFloorIdx];
    const inStairX = (x >= 4.25 && x <= 7.15);
    const inStairZ = (z >= -4.2 && z <= 4.2);
    if (inStairX && inStairZ) {
      // 关键修复：转角处(z=±4.2)上下两段楼梯高度重合，优先选择通往更低一层的楼梯段，确保清场解锁后顺畅下楼
      let bestY = curY, bestScore = 999;
      for (let i = minFloorIdx; i < 7; i++) {
        const t = (i % 2 === 0) ? ((z + 4.2) / 8.4) : ((4.2 - z) / 8.4);
        const sy = FLOOR_Y[i] + Math.max(0, Math.min(1, t)) * FLOOR_H;
        const d = Math.abs(sy - curY);
        const score = d + (sy > curY + 0.05 ? 0.45 : 0);
        if (score < bestScore) { bestScore = score; bestY = sy; }
      }
      return Math.max(minAllowedY, bestY);
    }
    let bestY = minAllowedY, bestDiff = 999;
    for (const fy of FLOOR_Y) {
      if (fy < minAllowedY - 0.05) continue;
      const d = Math.abs(curY - fy);
      if (d < bestDiff) { bestDiff = d; bestY = fy; }
    }
    return bestY;
  }

  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    if (pos.z > 9.6 && bodyBottomY < 5.0) {
      pos.x = Math.max(-14.0, Math.min(14.0, pos.x));
      pos.z = Math.max(-9.65, Math.min(59.5, pos.z));
    } else {
      pos.x = Math.max(-6.85, Math.min(6.85, pos.x));
      pos.z = Math.max(-9.65, Math.min(floorLocks[0] && floorLocks[0].unlocked ? 59.5 : 10.2, pos.z));
    }
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  return {
    id: 'demo_tower',
    actNumber: 1,
    name: '正式 Demo · 7层绝境大楼',
    nextActId: null,
    isDemoTower: true,
    atmosphere: {
      bg: 0xdbe4f0, fog: 0xdbe4f0, fogDensity: 0.007,
      hemiSky: 0xffffff, hemiGround: 0xcbd5e1, hemiInt: 1.55,
      sunInt: 1.50, bounceInt: 0.85, backInt: 1.0, isDim: false
    },
    introCinematic: {
      duration: 5.8,
      startPos: new THREE.Vector3(-44, 42, 48),
      startLook: new THREE.Vector3(-12, 10, -4),
      midPos: new THREE.Vector3(-18, 36, 30),
      midLook: new THREE.Vector3(-1, 24, 2),
      endPos: new THREE.Vector3(-0.6, roofY + 1.48, 7.6),
      endLook: new THREE.Vector3(-0.6, roofY + 1.4, 3.4),
      subtitle: '逃离这里',
      subHint: '7层大楼 · 楼顶选模式 → 打碎楼顶门 → 逐层清场逃离'
    },
    group: g, doors, destructibles, colliders, encounters,
    playerSpawn: { x: -0.6, z: 7.6, y: roofY, yaw: 0.0 },
    getFloorHeight, clampPosition, resetAct, onModeSelected, checkFloorClears,
    isExitUnlocked: () => floorLocks[0] && floorLocks[0].unlocked,
    checkEncounterTrigger(pos) {
      if (!encounters[0].triggered) return encounters[0];
      const curY = pos ? pos.y - 1.48 : roofY;
      for (let i = 1; i < encounters.length; i++) {
        const enc = encounters[i];
        if (enc.triggered) continue;
        if (enc.isOutdoorHorde) {
          if (floorLocks[0] && floorLocks[0].unlocked && pos && pos.z > 8.8 && curY < 2.5) return enc;
          continue;
        }
        if (Math.abs(curY - FLOOR_Y[enc.floorIdx]) < 1.8) return enc;
      }
      return null;
    },
    checkExitReached(pos) {
      return floorLocks[0] && floorLocks[0].unlocked && pos.z > 54.5;
    },
    getObjectivePos(pos) {
      const curY = pos ? pos.y - 1.48 : roofY;
      if (!modeChosen) return { x: -0.7, z: 3.4, label: '露天楼顶 · 右键选难度或血海模式' };
      if (curY > FLOOR_Y[6] + 1.8) return { x: 5.7, z: 4.4, label: '开枪打碎楼顶楼梯门 · 进入 7F' };
      for (let f = 6; f >= 1; f--) {
        if (curY > FLOOR_Y[f - 1] + 1.8) {
          const lockZ = ((f - 1) % 2 === 0) ? 4.2 : -4.2;
          return floorLocks[f].unlocked
            ? { x: 5.7, z: lockZ, label: (f + 1) + 'F 已清场 · 下楼前往 ' + f + 'F' }
            : { x: -1.5, z: 1.2, label: (f + 1) + 'F · 破门清场（1000词库）' };
        }
      }
      return floorLocks[0].unlocked
        ? (pos && pos.z > 10.2 ? { x: 0.0, z: 56.0, label: '沿地面红线左键扫射 · 冲上高架桥！' } : { x: 0.0, z: 10.5, label: '1F 已清场 · 冲出大门沿红线去高架桥' })
        : { x: -1.5, z: 1.2, label: '1F 食堂 · 破门清场' };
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
      for (let i = 0; i < guideArrows.length; i++) {
        const pulse = 0.85 + 0.35 * Math.sin(t * 6.0 - i * 0.7);
        guideArrows[i].scale.setScalar(pulse);
      }
      return { swayRoll: 0, swayBob: 0 };
    }
  };
}
