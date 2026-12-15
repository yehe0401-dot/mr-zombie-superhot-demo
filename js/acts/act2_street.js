import * as THREE from 'three';
import { createArchMaterials, addBox, addHingedDoor, resolveBoxCollisions, makeDiegeticTextTexture } from '../arch_utils.js?v=77';
import { ALL_WORDS } from '../vocab.js?v=76';

// ==============================================================================
// ACT 2: 暮色美式街区突围 (DUSK AMERICAN STREET — CURATED 110M FPS CORRIDOR)
// - Atmospheric overcast-dusk lighting bridging Act 1 (white) -> Act 3 (night)
// - Real Kenney CC0 3D American buildings, roads, crosswalks, streetlights, trees
// - Mid-street roadblock forces the player to blast open & ACTUALLY WALK INSIDE
//   a furnished Corner Pharmacy/Shop (front door -> counter cover -> north exit!)
// - Real 3D InstancedMesh Obsidian Zombie Hordes sealing all side streets
// - 3 structured encounters (3 -> 4 -> 5 zombies) unlocking Union Station Gate -> Act 3!
// ==============================================================================

export function buildAct2Street(cityAssets = null, matZombieBody = null) {
  const M = createArchMaterials();
  const models = cityAssets ? cityAssets.models : {};
  const g = new THREE.Group();
  const colliders = [];
  const doors = [];
  const destructibles = [];

  const bounds = { minX: -28, maxX: 28, minZ: -52, maxZ: 52 };

  const duskFloor = new THREE.MeshStandardMaterial({ color: 0xd8dfe9, roughness: 0.88, metalness: 0.02 });
  const duskWall  = new THREE.MeshStandardMaterial({ color: 0xe6ebf3, roughness: 0.86, metalness: 0.03 });
  const duskTrim  = new THREE.MeshStandardMaterial({ color: 0xbac4d4, roughness: 0.82, metalness: 0.05 });

  function placeModel(fn, x, z, targetW, targetD, rotY = 0, yBase = 0, addCol = false, scaleYMul = 1.0) {
    const entry = models[fn];
    if (!entry) {
      if (addCol) addBox(g, targetW, 7.0, targetD, x, yBase + 3.5, z, duskWall, true, true, colliders);
      return null;
    }
    const clone = entry.root.clone(true);
    const sx = targetW / Math.max(0.05, entry.size.x);
    const sz = targetD / Math.max(0.05, entry.size.z);
    const sy = ((sx + sz) * 0.5) * scaleYMul;
    clone.scale.set(sx, sy, sz);
    clone.rotation.y = rotY;
    clone.position.set(
      x - (entry.center.x * sx * Math.cos(rotY) + entry.center.z * sz * Math.sin(rotY)),
      yBase - entry.box.min.y * sy,
      z - (-entry.center.x * sx * Math.sin(rotY) + entry.center.z * sz * Math.cos(rotY))
    );
    g.add(clone);
    const finalH = entry.size.y * sy;
    if (addCol) {
      const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
      const cw = rot90 ? targetD : targetW;
      const cd = rot90 ? targetW : targetD;
      colliders.push({
        minX: x - cw * 0.46, maxX: x + cw * 0.46,
        minY: yBase, maxY: yBase + finalH,
        minZ: z - cd * 0.46, maxZ: z + cd * 0.46
      });
    }
    return { mesh: clone, h: finalH };
  }

  function placeByHeight(fn, x, z, targetH, rotY = 0, yBase = 0, addCol = false, destructible = false) {
    const entry = models[fn];
    if (!entry) return null;
    const clone = entry.root.clone(true);
    const s = targetH / Math.max(0.05, entry.size.y);
    clone.scale.setScalar(s);
    clone.rotation.y = rotY;
    clone.position.set(
      x - (entry.center.x * s * Math.cos(rotY) + entry.center.z * s * Math.sin(rotY)),
      yBase - entry.box.min.y * s,
      z - (-entry.center.x * s * Math.sin(rotY) + entry.center.z * s * Math.cos(rotY))
    );
    g.add(clone);
    let dObj = null;
    if (destructible) {
      const meshes = [];
      clone.traverse((o) => { if (o.isMesh) meshes.push(o); });
      dObj = { id: 'prop', broken: false, hp: 2, mesh: clone, meshes, worldPos: new THREE.Vector3(x, yBase + targetH * 0.5, z) };
      destructibles.push(dObj);
    }
    if (addCol) {
      const cw = entry.size.x * s;
      const cd = entry.size.z * s;
      colliders.push({
        minX: x - cw * 0.45, maxX: x + cw * 0.45,
        minY: yBase, maxY: yBase + targetH,
        minZ: z - cd * 0.45, maxZ: z + cd * 0.45,
        owner: dObj
      });
    }
    return { mesh: clone, h: targetH, dObj };
  }

  // 1. Ground Foundation
  addBox(g, 200, 0.24, 200, 0, -0.12, 0, duskFloor, false, true);

  // 2. Real 3D American Downtown Road Network (Broad Street + 2 Cross Streets)
  const TILE = 12.0;
  const crossZs = [24, -12];
  for (const rz of [48, 36, 24, 12, 0, -12, -24, -36]) {
    const isCross = crossZs.includes(rz);
    const fn = isCross ? 'road-crossroad.glb' : (rz === 36 || rz === 0 || rz === -24) ? 'road-crossing.glb' : 'road-straight.glb';
    placeModel(fn, 0, rz, TILE, TILE, 0, 0.01, false, 0.55);
  }
  for (const cz of crossZs) {
    for (const rx of [-24, -12, 12, 24]) {
      placeModel(Math.abs(rx) === 12 ? 'road-crossing.glb' : 'road-straight.glb', rx, cz, TILE, TILE, Math.PI * 0.5, 0.01, false, 0.55);
    }
  }

  // 3. St. Jude Hospital Exterior Facade right behind spawn (Z = +52) so Act 1 -> Act 2 feels 100% continuous!
  placeModel('building-skyscraper-a.glb', 0, 56.5, 16.0, 10.0, 0, 0, true, 0.95);
  addBox(g, 6.0, 0.22, 3.0, 0, 0.11, 49.5, M.white, false, true);

  // 4. REAL ENTERABLE MID-STREET CORNER PHARMACY / SHOP (X: -6.2 .. -16.2, Z: -3.0 .. +14.0)
  //    Main Broad Street at Z = +5 is physically sealed by a massive quarantine blockade,
  //    so you MUST shoot open the Shop Front Door (X=-6.2, Z=+11.0), walk INSIDE through
  //    real interior counters & shelving, and blast out the North Exit Door (X=-11.2, Z=-3.0)!
  const shopX0 = -16.2, shopX1 = -6.2, shopZ0 = -34.0, shopZ1 = -17.0;
  const shopW = shopX1 - shopX0;
  const shopD = shopZ1 - shopZ0;
  const shopCX = (shopX0 + shopX1) * 0.5;
  const shopCZ = (shopZ0 + shopZ1) * 0.5;
  const shopH = 4.4;

  addBox(g, shopW, 0.16, shopD, shopCX, 0.08, shopCZ, M.floor, false, true);
  addBox(g, shopW + 0.4, 0.35, shopD + 0.4, shopCX, shopH + 0.18, shopCZ, duskWall, true, true);
  addBox(g, shopW + 0.2, 3.2, shopD + 0.2, shopCX, shopH + 1.9, shopCZ, duskTrim, true, true);

  addBox(g, 0.28, shopH, shopD, shopX0, shopH * 0.5, shopCZ, duskWall, true, true, colliders);
  addBox(g, shopW, shopH, 0.28, shopCX, shopH * 0.5, shopZ1, duskWall, true, true, colliders);

  addBox(g, 0.28, shopH, 2.0, shopX1, shopH * 0.5, -18.0, duskWall, true, true, colliders);
  addBox(g, 0.28, 1.8, 2.4, shopX1, 3.5, -20.0, duskWall, true, true);
  addBox(g, 0.28, 0.95, 12.8, shopX1, 0.475, -27.6, duskWall, true, true, colliders);
  addBox(g, 0.28, 1.25, 12.8, shopX1, 3.775, -27.6, duskWall, true, true, colliders);
  const shopGlass = addBox(g, 0.08, 2.2, 12.6, shopX1, 2.05, -27.6, M.glass, false, false, colliders);
  const pharmDoor = addHingedDoor(g, shopX1, 0.14, -20.0, 2.1, 2.45, Math.PI * 0.5, 1, M.door, M.midGrey, doors, destructibles, colliders);
  const pharmPayload = {
    id: 'pharmacy',
    title: '街角药房',
    themeWord: ALL_WORDS.find((w) => w.id === 'bottle') || ALL_WORDS[0],
    interiorX: shopCX,
    doorX: shopX1 + 0.85,
    doorZ: -20.0,
    x: shopCX,
    z: shopCZ,
    dirX: 1,
    interiorBounds: { minX: shopX0 + 0.7, maxX: shopX1 - 0.7, minZ: shopZ0 + 0.7, maxZ: shopZ1 - 0.7 },
    count: 0,
    released: false
  };
  pharmDoor.dObj.breachPayload = pharmPayload;

  const pharmSignTex = makeDiegeticTextTexture('街角药房', 'PHARMACY · 破门放出', '#ffffff', 'rgba(22, 27, 38, 0.95)', '#ff1022');
  const pharmSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.82), new THREE.MeshBasicMaterial({ map: pharmSignTex }));
  pharmSignMesh.position.set(shopX1 + 0.28, 3.25, -20.0);
  pharmSignMesh.rotation.y = Math.PI * 0.5;
  g.add(pharmSignMesh);

  addBox(g, 3.8, shopH, 0.28, -14.3, shopH * 0.5, shopZ0, duskWall, true, true, colliders);
  addBox(g, 3.8, shopH, 0.28,  -8.1, shopH * 0.5, shopZ0, duskWall, true, true, colliders);
  addBox(g, 2.6, 1.8, 0.28,  -11.2, 3.5, shopZ0, duskWall, true, true);
  const pharmBackDoor = addHingedDoor(g, -11.2, 0.14, shopZ0, 2.1, 2.45, 0, 1, M.door, M.midGrey, doors, destructibles, colliders);
  pharmBackDoor.dObj.breachPayload = pharmPayload;

  addBox(g, 0.9, 1.05, 4.4, -8.8, 0.62, -24.2, M.white, true, true, colliders);
  addBox(g, 1.1, 1.25, 5.2, -13.2, 0.72, -23.4, duskTrim, true, true, colliders);
  addBox(g, 1.1, 1.25, 4.2, -13.2, 0.72, -29.8, duskTrim, true, true, colliders);
  addBox(g, 2.2, 0.95, 0.9, -8.4, 0.58, -29.8, M.softGrey, true, true, colliders);
  for (const lz of [-21.0, -25.5, -30.0]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.45), M.glowWin);
    strip.position.set(shopCX, shopH - 0.04, lz);
    strip.rotation.x = Math.PI * 0.5;
    g.add(strip);
  }

  // Mid-street waist-high road barriers (2-shot shatterable cover + wide center pass-through gap!)
  placeByHeight('construction-fence.glb',   -4.6, 5.0, 2.0, 0, 0.02, true, true);
  placeByHeight('construction-barrier.glb', -2.3, 5.0, 1.15, 0, 0.02, true, true);
  placeByHeight('construction-barrier.glb',  2.3, 5.0, 1.15, 0, 0.02, true, true);
  placeByHeight('construction-fence.glb',    4.6, 5.0, 2.0, 0, 0.02, true, true);

  // 5. 6 REAL HOLLOW 3-STORY OPEN-WINDOW BUILDINGS ALONG BROAD STREET (with REAL 2F/3F floors,
  //    open glass windows, architectural name signboards, and LIVE 3D zombies rushing to the windows!)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x738096, roughness: 0.85, metalness: 0.05 });
  const ledgeMat = new THREE.MeshStandardMaterial({ color: 0x556175, roughness: 0.80, metalness: 0.08 });
  const interiorFloorMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.90, metalness: 0.04 });
  const interiorBackMat = new THREE.MeshStandardMaterial({ color: 0x505d73, roughness: 0.92, metalness: 0.02 });
  const winGlassMat = new THREE.MeshStandardMaterial({ color: 0xaec2dc, transparent: true, opacity: 0.24, roughness: 0.15, metalness: 0.2 });
  const darkRecessMat = new THREE.MeshBasicMaterial({ color: 0x10141f });

  const findWord = (id) => ALL_WORDS.find((w) => w.id === id) || ALL_WORDS[0];
  // Swapped b5 (镇立中学) to Mid-West (Z = +6.0) where the glass shop used to be!
  // Each building has EXACTLY 1 theme-matched Core Word Zombie + remaining pure grunts!
  const buildingBreachDefs = [
    { id: 'b1', title: '医院餐厅', sub: 'DINER',      x: -14.5, z:  38.0, side:  1, count: 48, themeWord: findWord('cup') },
    { id: 'b2', title: '公寓大楼', sub: 'APARTMENT',  x:  14.5, z:  38.0, side: -1, count: 48, themeWord: findWord('key') },
    { id: 'b3', title: '中央厨房', sub: 'KITCHEN',    x:  14.5, z:   8.0, side: -1, count: 48, themeWord: findWord('apple') },
    { id: 'b4', title: '街区超市', sub: 'MARKET',     x:  14.5, z:  -4.0, side: -1, count: 48, themeWord: findWord('banana') },
    { id: 'b5', title: '镇立中学', sub: 'SCHOOL',     x: -14.5, z:   6.0, side:  1, count: 48, themeWord: findWord('book') },
    { id: 'b6', title: '植物园',   sub: 'BOTANICAL',  x:  14.5, z: -26.0, side: -1, count: 48, themeWord: findWord('umbrella') }
  ];

  const breachDoors = [];
  const windowActors = []; // { x, y, z, minX, maxX, minZ, maxZ, yaw, phase, sc, speed }
  const buildingPreSpawns = []; // Live zombies already visible inside EVERY building's 1F panoramic glass storefront!
  const hordeWallBoxes = [
    // Corner Pharmacy solid footprint
    { minX: shopX0 - 0.35, maxX: shopX1 + 0.35, minZ: shopZ0 - 0.35, maxZ: shopZ1 + 0.35 }
  ];
  for (const bd of buildingBreachDefs) {
    hordeWallBoxes.push({
      minX: bd.x - 5.5 - 0.35, maxX: bd.x + 5.5 + 0.35,
      minZ: bd.z - 5.3 - 0.35, maxZ: bd.z + 5.3 + 0.35
    });
  }
  function pushHordeOutOfWalls(ht) {
    for (let w = 0; w < hordeWallBoxes.length; w++) {
      const b = hordeWallBoxes[w];
      if (ht.x > b.minX && ht.x < b.maxX && ht.z > b.minZ && ht.z < b.maxZ) {
        const dL = ht.x - b.minX, dR = b.maxX - ht.x;
        const dN = ht.z - b.minZ, dS = b.maxZ - ht.z;
        const m = Math.min(dL, dR, dN, dS);
        if (m === dL) ht.x = b.minX;
        else if (m === dR) ht.x = b.maxX;
        else if (m === dN) ht.z = b.minZ;
        else ht.z = b.maxZ;
      }
    }
  }

  for (const bd of buildingBreachDefs) {
    const bw = 11.0, bDepth = 10.6;
    const floorH = 3.6;
    const totalH = floorH * 3; // 10.8m (real 3-story building!)
    const streetFaceX = bd.x + bd.side * (bw * 0.5); // ±9.0 right on Broad Street sidewalk!
    const rotY = bd.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

    // HOLLOW 1F PANORAMIC GLASS STOREFRONT (matching 街角药房!):
    // - Door bay at south end (z = bd.z + 3.4, width 2.2m)
    // - Wide 6.8m panoramic glass display window across the rest of the street facade (z = bd.z - 1.5)!
    addBox(g, 0.34, totalH, bDepth, bd.x - bd.side * (bw * 0.5 - 0.17), totalH * 0.5, bd.z, interiorBackMat, false, true, colliders);
    addBox(g, bw, totalH, 0.34, bd.x, totalH * 0.5, bd.z - bDepth * 0.5 + 0.17, wallMat, true, true, colliders);
    addBox(g, bw, totalH, 0.34, bd.x, totalH * 0.5, bd.z + bDepth * 0.5 - 0.17, wallMat, true, true, colliders);
    addBox(g, bw + 0.4, 0.36, bDepth + 0.4, bd.x, totalH + 0.18, bd.z, ledgeMat, true, true);
    for (let fl = 0; fl < 3; fl++) {
      const fy = fl * floorH;
      addBox(g, bw - 0.3, 0.18, bDepth - 0.3, bd.x, fy + 0.09, bd.z, fl === 0 ? M.floor : interiorFloorMat, false, true);
      addBox(g, 0.36, 0.28, bDepth + 0.2, streetFaceX + bd.side * 0.06, fy + floorH, bd.z, ledgeMat, true, true);
    }

    // 1F Street Facade: Corner piers + Doorway header + Wide 6.8m Waist-High Bulkhead & Solid Panoramic Storefront Glass!
    const doorZ = bd.z + 3.4;
    const winCenterZ = bd.z - 1.5;
    const winWidth = 6.8;
    // South corner pier (next to door) & North corner pier (next to glass)
    addBox(g, 0.32, floorH, 0.85, streetFaceX, floorH * 0.5, bd.z + 4.88, wallMat, true, true, colliders);
    addBox(g, 0.32, floorH, 0.55, streetFaceX, floorH * 0.5, bd.z - 5.02, wallMat, true, true, colliders);
    // Mullion pier separating door bay & panoramic glass bay
    addBox(g, 0.32, floorH, 0.42, streetFaceX, floorH * 0.5, bd.z + 2.10, wallMat, true, true, colliders);
    // Header above doorway
    addBox(g, 0.32, 1.05, 2.40, streetFaceX, floorH - 0.52, doorZ, wallMat, true, true);
    // Panoramic Glass Window Bay: waist-high concrete bulkhead + upper transom + SOLID crystal-clear glass pane!
    addBox(g, 0.32, 0.95, winWidth, streetFaceX, 0.475, winCenterZ, wallMat, true, true, colliders);
    addBox(g, 0.32, 0.72, winWidth, streetFaceX, floorH - 0.36, winCenterZ, wallMat, true, true, colliders);
    addBox(g, 0.10, 1.96, winWidth, streetFaceX, 1.93, winCenterZ, M.glass, false, false, colliders);

    // 1F Interior Architectural Details: counters, pillars & bright ceiling light strips so zombies behind glass read clearly!
    addBox(g, 0.90, 1.02, 4.8, bd.x - bd.side * 2.8, 0.58, winCenterZ, M.softGrey, false, true, colliders);
    for (const lz of [bd.z - 2.6, bd.z + 1.4]) {
      const dimStrip = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.45), M.glowWin);
      dimStrip.position.set(bd.x, floorH - 0.08, lz);
      dimStrip.rotation.x = Math.PI * 0.5;
      g.add(dimStrip);
    }

    // Bold Architectural Building Name Signboard cleanly mounted above the doorway (ZERO occlusion!)
    const signTex = makeDiegeticTextTexture(bd.title, `${bd.sub} · 破门放出`, '#ffffff', 'rgba(22, 27, 38, 0.95)', '#ff1022');
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.78), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(streetFaceX + bd.side * 0.34, 3.12, doorZ);
    signMesh.rotation.y = rotY;
    g.add(signMesh);

    // 2F & 3F Street Facades with REAL OPEN GLASS WINDOWS (2 large recessed windows per floor!)
    for (let fl = 1; fl <= 2; fl++) {
      const baseY = fl * floorH;
      // Lower spandrel wall below window sill (1.05m) & header beam above window (0.55m)
      addBox(g, 0.28, 1.05, bDepth, streetFaceX, baseY + 0.525, bd.z, wallMat, true, true);
      addBox(g, 0.28, 0.55, bDepth, streetFaceX, baseY + floorH - 0.275, bd.z, wallMat, true, true);
      // 3 vertical concrete piers leaving 2 wide 3.0m x 1.9m OPEN window bays at z = bd.z ± 2.4!
      addBox(g, 0.28, 1.90, 1.5, streetFaceX, baseY + 2.00, bd.z - 4.55, wallMat, true, true);
      addBox(g, 0.28, 1.90, 1.8, streetFaceX, baseY + 2.00, bd.z,        wallMat, true, true);
      addBox(g, 0.28, 1.90, 1.5, streetFaceX, baseY + 2.00, bd.z + 4.55, wallMat, true, true);

      for (const wzOff of [-2.4, 2.4]) {
        const wz = bd.z + wzOff;
        // Sculpted window sill + center mullion + translucent glass pane (see live 3D zombies inside!)
        addBox(g, 0.42, 0.16, 3.1, streetFaceX + bd.side * 0.08, baseY + 1.06, wz, ledgeMat, true, true);
        addBox(g, 0.12, 1.90, 0.12, streetFaceX + bd.side * 0.02, baseY + 2.00, wz, ledgeMat, false, false);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.90), winGlassMat);
        glass.position.set(streetFaceX - bd.side * 0.02, baseY + 2.00, wz);
        glass.rotation.y = rotY;
        glass.raycast = () => {}; // Let bullets cleanly snipe the live 2F/3F window zombies behind glass!
        g.add(glass);

        // Evenly distribute 4 shootable pure-grunt zombies across the depth of this 2F/3F room (NOT clumped on the window!)
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 2; col++) {
            const k = row * 2 + col;
            windowActors.push({
              buildingId: bd.id,
              floor: fl,
              x: streetFaceX - bd.side * (1.8 + row * 2.4),
              y: baseY + 0.18,
              z: wz + (col === 0 ? -0.9 : 0.9),
              minX: bd.x - bw * 0.5 + 0.75,
              maxX: bd.x + bw * 0.5 - 0.75,
              minZ: wz - 1.35,
              maxZ: wz + 1.35,
              yaw: rotY,
              phase: (fl * 4 + k) * 1.3 + bd.z * 0.1,
              sc: 0.98 + (col * 0.06),
              speed: 1.6,
              alive: true,
              hp: 5
            });
          }
        }
      }
    }

    // 2-Shot Breachable Building Door right on the street sidewalk (at doorZ = bd.z + 3.4)!
    const doorRes = addHingedDoor(g, streetFaceX + bd.side * 0.16, 0.12, doorZ, 2.2, 2.55, rotY, bd.side, M.door, M.midGrey, doors, destructibles, colliders);
    const bTex = makeDiegeticTextTexture(`${bd.title} · ${bd.count}只`, '破门后尸群冲出', '#111216', 'rgba(244,247,251,0.94)', '#ff1022');
    const bMat = new THREE.MeshBasicMaterial({ map: bTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    const bFront = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.78), bMat);
    bFront.position.set(1.10, 1.48, 0.048);
    const bBack = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.78), bMat);
    bBack.position.set(1.10, 1.48, -0.048);
    bBack.rotation.y = Math.PI;
    doorRes.dObj.mesh.add(bFront, bBack);

    const interiorBounds = {
      minX: bd.x - bw * 0.5 + 0.65,
      maxX: bd.x + bw * 0.5 - 0.65,
      minZ: bd.z - bDepth * 0.5 + 0.65,
      maxZ: bd.z + bDepth * 0.5 - 0.65
    };
    const payload = {
      id: bd.id,
      title: bd.title,
      themeWord: bd.themeWord,
      interiorX: bd.x - bd.side * 1.6,
      doorX: streetFaceX + bd.side * 0.85,
      doorZ,
      x: streetFaceX - bd.side * 2.6,
      z: bd.z,
      dirX: bd.side,
      interiorBounds,
      // 6 live zombies already standing visible behind the panoramic glass; remaining 42 pour out in paced waves after door breaks!
      count: Math.max(0, bd.count - 6),
      released: false
    };
    doorRes.dObj.breachPayload = payload;
    doorRes.dObj.onOpen = () => { payload.released = true; };
    breachDoors.push(doorRes.dObj);

    // Evenly distribute 6 LIVE zombies across the ENTIRE 1F room depth (2 rows x 3 cols — NOT pressed against the glass!)
    // They stay calmly distributed until you break/open the door, then gradually emerge from front-to-back!
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const px = streetFaceX - bd.side * (2.2 + r * 3.2);
        const pz = winCenterZ - 2.3 + c * 2.3;
        buildingPreSpawns.push({
          x: px,
          z: pz,
          isCore: true,
          forcedWord: idx === 0 ? bd.themeWord : null,
          lockedBuilding: payload
        });
      }
    }
  }

  // Surrounding distant background skyscrapers (behind the 6 real hollow buildings!)
  const bgSkyscrapers = [
    { fn: 'building-skyscraper-b.glb', x: -29, z:  38, w: 12, d: 12, rot: 0, sy: 1.15 },
    { fn: 'building-skyscraper-d.glb', x:  29, z:  38, w: 12, d: 12, rot: Math.PI, sy: 1.15 },
    { fn: 'building-skyscraper-a.glb', x: -29, z:   6, w: 12, d: 12, rot: 0, sy: 1.15 },
    { fn: 'building-skyscraper-b.glb', x:  29, z:   6, w: 12, d: 12, rot: Math.PI, sy: 1.15 },
    { fn: 'building-skyscraper-d.glb', x: -29, z: -26, w: 12, d: 12, rot: 0, sy: 1.20 },
    { fn: 'building-skyscraper-a.glb', x:  29, z: -26, w: 12, d: 12, rot: Math.PI, sy: 1.20 },
    { fn: 'building-skyscraper-b.glb', x: -20, z: -52, w: 14, d: 14, rot: 0, sy: 1.25 },
    { fn: 'building-skyscraper-d.glb', x:  20, z: -52, w: 14, d: 14, rot: 0, sy: 1.25 }
  ];
  for (const b of bgSkyscrapers) {
    placeModel(b.fn, b.x, b.z, b.w, b.d, b.rot, 0, false, b.sy);
  }

  // 6. Highway Overpass spanning Broad Street at Z = -28
  addBox(g, 20.0, 0.55, 4.6, 0, 4.85, -28, duskWall, true, true);
  addBox(g, 20.0, 1.0, 0.22, 0, 5.6, -30.2, M.white, true, true);
  addBox(g, 20.0, 1.0, 0.22, 0, 5.6, -25.8, M.white, true, true);
  addBox(g, 1.4, 4.8, 3.8, -8.8, 2.4, -28, duskTrim, true, true, colliders);
  addBox(g, 1.4, 4.8, 3.8,  8.8, 2.4, -28, duskTrim, true, true, colliders);
  placeModel('sign-highway.glb', 0, -25.5, 12.0, 2.4, 0, 4.8, false, 0.9);

  // 7. ALL Exterior Street Furniture is 2-Shot Physically Destructible & placed strictly in gaps BETWEEN doorways (ZERO door/sign occlusion!)
  for (const lz of [47, 29, 17, -14.5, -35]) {
    placeByHeight('light-curved.glb', -6.6, lz, 5.6,  Math.PI * 0.5, 0.06, false, true);
    placeByHeight('light-curved.glb',  6.6, lz, 5.6, -Math.PI * 0.5, 0.06, false, true);
  }
  for (const cz of crossZs) {
    placeByHeight('traffic-light.glb', -6.4, cz + 6.4, 5.2,  Math.PI * 0.5, 0.06, false, true);
    placeByHeight('traffic-light.glb',  6.4, cz - 6.4, 5.2, -Math.PI * 0.5, 0.06, false, true);
    placeByHeight('road-sign-stop.glb', 6.8, cz + 6.8, 2.4, Math.PI, 0.06, false, true);
  }
  placeByHeight('construction-barrier.glb', -2.6, 33.0, 1.1, 0.15, 0.02, true, true);
  placeByHeight('construction-barrier.glb',  2.8, 20.0, 1.1, -0.2, 0.02, true, true);
  placeByHeight('dumpster.glb',              4.8, 28.0, 1.35, 0.0, 0.02, true, true);
  placeByHeight('construction-barrier.glb', -2.2, -19.0, 1.1, 0.1, 0.02, true, true);
  placeByHeight('construction-barrier.glb',  2.5, -31.0, 1.1, -0.15, 0.02, true, true);
  // Trees & planters strictly placed in open sidewalk gaps away from all building doors & signs!
  for (const [tx, tz] of [[-8.4, 47.0], [8.4, 47.0], [-8.4, 29.0], [8.4, 29.0], [-8.4, 17.5], [8.4, 17.5], [8.4, -14.5], [-8.4, -36.5], [8.4, -36.5]]) {
    placeByHeight('tree-large.glb', tx, tz, 4.6, tx * 0.5, 0.06, false, true);
    placeByHeight('planter.glb', tx, tz + 2.2, 1.0, 0, 0.06, true, true);
  }

  // 7B. SOFT VOLUMETRIC MIST CURTAINS wrapping behind ALL buildings, side-street hordes & motionless interior zombies!
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256; mistCanvas.height = 256;
  const mctx = mistCanvas.getContext('2d');
  const mg = mctx.createRadialGradient(128, 128, 16, 128, 128, 126);
  mg.addColorStop(0, 'rgba(196, 208, 224, 0.76)');
  mg.addColorStop(0.52, 'rgba(188, 199, 214, 0.44)');
  mg.addColorStop(1, 'rgba(188, 199, 214, 0.0)');
  mctx.fillStyle = mg; mctx.fillRect(0, 0, 256, 256);
  const mistTex = new THREE.CanvasTexture(mistCanvas);
  const mistBackMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  const mistInnerMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide });
  const mistPlanes = [];
  const addMist = (w, h, x, y, z, rotY, isInner = false) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), isInner ? mistInnerMat : mistBackMat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.raycast = () => {}; // Never block gunshots or LOS raycasts!
    g.add(m);
    mistPlanes.push({ mesh: m, baseX: x, baseZ: z, phase: x * 0.13 + z * 0.17 });
  };
  // Wrap thick atmospheric mist behind all West & East buildings and behind Union Station
  for (let mz = -46; mz <= 48; mz += 13) {
    addMist(22, 16, -22.5, 6.2, mz, Math.PI * 0.5, false);
    addMist(22, 16,  22.5, 6.2, mz, -Math.PI * 0.5, false);
  }
  addMist(38, 18, 0, 7.0, -54.5, 0, false);
  // Wrap eerie mist directly around the motionless zombies inside EVERY building (1F/2F/3F) & Pharmacy!
  for (const bd of buildingBreachDefs) {
    const rotY = bd.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    addMist(10.5, 4.2, bd.x - bd.side * 1.4, 1.8, bd.z, rotY, true);
    addMist(10.5, 4.2, bd.x - bd.side * 1.6, 5.4, bd.z, rotY, true);
    addMist(10.5, 4.2, bd.x - bd.side * 1.6, 9.0, bd.z, rotY, true);
  }
  addMist(14.0, 4.2, -12.6, 1.9, -26.0, Math.PI * 0.5, true);
  // Mist shrouding all 4 side-street blocked zombie hordes
  for (const [gx, gz, gry] of [[-19.5, 24, Math.PI * 0.5], [19.5, 24, -Math.PI * 0.5], [-19.5, -12, Math.PI * 0.5], [19.5, -12, -Math.PI * 0.5]]) {
    addMist(16, 9.0, gx, 3.4, gz, gry, false);
  }

  // 8. 30-MINUTE ENCROACHING DOOMSDAY MIST HORDE (wall-to-wall across ALL side streets, alleys & south end!):
  //    Fills 100% of every gap between buildings with ZERO empty strips, creeping steadily inward so in exactly
  //    30:00 (1800s) the entire endless sea of zombies converges at the center of Broad Street (X = 0)!
  //    Every zombie in this horde slowly turns toward the player and is 100% shootable & shatterable!
  const exitGates = [
    { x: -16.0, z:  22.0, rotY:  Math.PI * 0.5, dirX: -1, dirZ: 0, latSpan: 22.0, cols: 17, rows: 15 }, // West gap (Diner <-> School)
    { x:  16.0, z:  23.0, rotY: -Math.PI * 0.5, dirX:  1, dirZ: 0, latSpan: 21.0, cols: 16, rows: 15 }, // East gap (Apartment <-> Kitchen)
    { x: -16.0, z:  -9.0, rotY:  Math.PI * 0.5, dirX: -1, dirZ: 0, latSpan: 19.0, cols: 15, rows: 15 }, // West gap (School <-> Pharmacy)
    { x:  16.0, z: -15.0, rotY: -Math.PI * 0.5, dirX:  1, dirZ: 0, latSpan: 19.0, cols: 15, rows: 15 }, // East gap (Market <-> Botanical)
    { x:  13.5, z:   2.0, rotY: -Math.PI * 0.5, dirX:  1, dirZ: 0, latSpan:  4.2, cols:  4, rows: 12 }, // Narrow East alley (Kitchen <-> Market)
    { x:   0.0, z:  51.5, rotY:  Math.PI,       dirX:  0, dirZ: 1, latSpan: 21.0, cols: 16, rows: 14 }  // South end behind spawn
  ];
  let hSeed = 5193;
  const hrnd = () => { hSeed = (hSeed * 16807) % 2147483647; return (hSeed - 1) / 2147483646; };
  const hordeTransforms = [];
  for (const gate of exitGates) {
    const perpX = -gate.dirZ, perpZ = gate.dirX;
    // ZERO invisible walls — player can freely walk into side streets & blast a path through the encroaching zombie sea!
    const faceYaw = Math.atan2(-gate.dirX, -gate.dirZ);
    // Noticeable slow ominous shamble speed (~0.055 m/s) so players clearly see the horde inching across the road!
    const creepSpeed = 0.055;
    // Organic dense apocalyptic crowd packing: tighter ~0.96m spacing, staggered odd/even rows,
    // large organic jitter to completely break grid aisles, plus ~12% natural breathing micro-gaps!
    const denseRows = Math.round(gate.rows * 1.35);
    const denseCols = Math.round(gate.cols * 1.35);
    for (let row = 0; row < denseRows; row++) {
      for (let col = 0; col < denseCols; col++) {
        // Skip ~12% randomly to form organic chaotic pockets & micro-gaps instead of a uniform party grid!
        if (hrnd() < 0.12) continue;
        const stagger = (row % 2 === 1) ? (0.5 / Math.max(1, denseCols)) : 0;
        const latFrac = denseCols > 1 ? ((col / (denseCols - 1)) - 0.5 + stagger) : 0;
        const lat = Math.max(-gate.latSpan * 0.52, Math.min(gate.latSpan * 0.52, latFrac * gate.latSpan + (hrnd() - 0.5) * 1.15));
        const dep = Math.max(0.85, 0.95 + row * 0.96 + (hrnd() - 0.5) * 0.95);
        const bx = gate.x + perpX * lat + gate.dirX * dep;
        const bz = gate.z + perpZ * lat + gate.dirZ * dep;
        // Teardrop wave profile: narrow fast spearhead near front-center, thick surging mid-body, slower tapering tail!
        const latNorm = Math.min(1, Math.abs(lat) / Math.max(1, gate.latSpan * 0.5));
        const rowNorm = row / Math.max(1, denseRows - 1);
        const teardropFactor = Math.max(0.32, (1.0 - rowNorm * 0.55) * (1.0 - latNorm * 0.38));
        hordeTransforms.push({
          x: bx, y: 0.02, z: bz,
          homeX: bx, homeZ: bz,
          gateX: gate.x, gateZ: gate.z, dirX: gate.dirX, dirZ: gate.dirZ,
          topSpeed: (1.5 + teardropFactor * 2.5) * (0.88 + hrnd() * 0.24),
          releaseDelay: rowNorm * 3.8 + latNorm * 1.4 + hrnd() * 0.6,
          chaseTime: 0,
          pileRank: hrnd(), // 0..1 determines whether this zombie forms the base or climbs to the crest of the WWZ wave!
          sc: 0.90 + hrnd() * 0.26,
          yaw: faceYaw + (hrnd() - 0.5) * 0.85,
          phase: hrnd() * Math.PI * 2,
          alive: true,
          hp: 3,
          respawnTimer: 0
        });
      }
    }
  }

  // Build combined single-draw-call InstancedMesh for side-street looming hordes + companion X-Ray Crimson Brain Cores + LIVE 2F/3F window zombies!
  let hordeInstMesh = null;
  let hordeCoreInstMesh = null;
  let winInstMesh = null;
  const dummy = new THREE.Object3D();
  const coreDummy = new THREE.Object3D();
  if (cityAssets && cityAssets.hordeZombieGeo) {
    const hMat = matZombieBody || new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.28, metalness: 0.55, flatShading: true });
    if (hordeTransforms.length > 0) {
      hordeInstMesh = new THREE.InstancedMesh(cityAssets.hordeZombieGeo, hMat, hordeTransforms.length);
      hordeInstMesh.castShadow = false;
      hordeInstMesh.receiveShadow = true;
      hordeInstMesh.frustumCulled = false; // Prevent Three.js from culling the entire horde when (0,0,0) is behind camera!
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xff1022, transparent: true, opacity: 0.94, depthTest: true });
      hordeCoreInstMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.072, 0), coreMat, hordeTransforms.length);
      hordeCoreInstMesh.frustumCulled = false;
      hordeCoreInstMesh.visible = false; // Revealed ONLY inside Right-Click Truth-Glasses (occluded properly by walls!)
      hordeTransforms.forEach((ht, i) => {
        dummy.position.set(ht.x, ht.y, ht.z);
        dummy.rotation.set(0.06, ht.yaw, 0);
        dummy.scale.setScalar(ht.sc);
        dummy.updateMatrix();
        hordeInstMesh.setMatrixAt(i, dummy.matrix);
        coreDummy.position.set(ht.x, ht.y + 1.56 * ht.sc, ht.z);
        coreDummy.scale.set(0.88, 1.12, 0.88);
        coreDummy.updateMatrix();
        hordeCoreInstMesh.setMatrixAt(i, coreDummy.matrix);
      });
      hordeInstMesh.instanceMatrix.needsUpdate = true;
      hordeCoreInstMesh.instanceMatrix.needsUpdate = true;
      g.add(hordeInstMesh, hordeCoreInstMesh);
    }
    if (windowActors.length > 0) {
      winInstMesh = new THREE.InstancedMesh(cityAssets.hordeZombieGeo, hMat, windowActors.length);
      winInstMesh.castShadow = false;
      winInstMesh.receiveShadow = true;
      winInstMesh.frustumCulled = false;
      windowActors.forEach((wa, i) => {
        dummy.position.set(wa.x, wa.y, wa.z);
        dummy.rotation.set(0.08, wa.yaw, 0);
        dummy.scale.setScalar(wa.sc);
        dummy.updateMatrix();
        winInstMesh.setMatrixAt(i, dummy.matrix);
      });
      winInstMesh.instanceMatrix.needsUpdate = true;
      g.add(winInstMesh);
    }
  }

  // 9. UNION STATION BOARDING GATE (Z = -46) -> Transitions seamlessly into Act 3 (10-Car Night Train)!
  addBox(g, 18.0, 0.35, 12.0, 0, 6.0, -47, M.ceil, false, false);
  for (const px of [-8.2, 8.2]) {
    addBox(g, 0.55, 6.0, 0.55, px, 3.0, -42, duskTrim, true, true, colliders);
    addBox(g, 0.55, 6.0, 0.55, px, 3.0, -51, duskTrim, true, true, colliders);
  }
  // Nocturnal Sanctum Express silhouette waiting at the platform (Z = -50)
  addBox(g, 5.2, 3.6, 8.0, 0, 1.8, -51.5, new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.65, metalness: 0.2 }), true, true);
  const exitOwner = { broken: false };
  const exitCollider = { minX: -5.0, maxX: 5.0, minY: 0, maxY: 4.0, minZ: -47.4, maxZ: -46.6, owner: exitOwner };
  colliders.push(exitCollider);
  const exitBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 0.22), M.lockRed);
  exitBar.position.set(0, 3.6, -46.8);
  g.add(exitBar);
  const stationGate = addHingedDoor(g, 0, 0.12, -46.8, 3.2, 2.9, 0, 1, M.door, M.midGrey, doors, destructibles, colliders);
  stationGate.dObj.lockedUntilBossDead = true;
  stationGate.dObj.onBreak = () => unlockExit();

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 36, 6),
    new THREE.MeshBasicMaterial({ color: 0xff1022, transparent: true, opacity: 0.26 })
  );
  beacon.position.set(0, 18, -47);
  g.add(beacon);

  // 12 LIVE evenly-distributed zombies inside the Panoramic Glass Pharmacy (stay calmly spread out until door opens/breaks!)
  const pharmacyInteriorSpawns = [
    { x: -14.6, z: -20.5, isCore: false, lockedBuilding: pharmPayload }, { x: -11.4, z: -21.2, isCore: false, lockedBuilding: pharmPayload },
    { x: -14.8, z: -23.8, isCore: false, lockedBuilding: pharmPayload }, { x: -10.8, z: -24.4, isCore: true, forcedWord: findWord('bottle'), lockedBuilding: pharmPayload },
    { x: -14.5, z: -27.0, isCore: false, lockedBuilding: pharmPayload }, { x: -11.4, z: -27.6, isCore: false, lockedBuilding: pharmPayload },
    { x: -14.6, z: -30.6, isCore: false, lockedBuilding: pharmPayload }, { x: -11.0, z: -31.8, isCore: false, lockedBuilding: pharmPayload },
    { x:  -8.4, z: -21.8, isCore: false, lockedBuilding: pharmPayload }, { x:  -8.4, z: -25.4, isCore: false, lockedBuilding: pharmPayload },
    { x:  -8.4, z: -29.0, isCore: false, lockedBuilding: pharmPayload }, { x:  -8.4, z: -32.2, isCore: false, lockedBuilding: pharmPayload }
  ];

  // 300 TOTAL ZOMBIES:
  // - 36 live zombies already standing visible behind the 6 panoramic glass storefronts (6 per building)
  // - 12 live zombies inside the Panoramic Glass Pharmacy
  // - 252 remaining reserves streaming out of the 6 buildings in paced waves once their doors open/break!
  const encounters = [
    {
      id: 0,
      name: '破门清扫 300 只街区尸群',
      wordsPerZ: 1,
      triggered: false,
      cleared: false,
      spawns: pharmacyInteriorSpawns.concat(buildingPreSpawns),
      isBlackTide: true,
      pureGruntsOnly: false,
      buildingSealedHorde: true,
      targetKills: 300,
      maxConcurrent: 24,
      reserveSpawns: []
    },
    {
      id: 1,
      name: '站前双核心守卫',
      wordsPerZ: 2,
      triggered: false,
      cleared: false,
      isStationBoss: true,
      spawns: [
        {
          x: 0.0, z: -39.5, isCore: true, isBoss: true,
          headTag: '真相是痛苦的', headSub: '右键真理眼镜 · 击碎双核心', headColor: '#ff1022'
        }
      ]
    }
  ];

  // Illuminated Neon-Green Ground Guiding Chevron Arrows down Broad Street -> Union Station ("登上列车"!)
  const groundArrowGroup = new THREE.Group();
  const arrowCanvas = document.createElement('canvas');
  arrowCanvas.width = 256; arrowCanvas.height = 256;
  const actx = arrowCanvas.getContext('2d');
  actx.clearRect(0, 0, 256, 256);
  actx.shadowColor = '#00ff7f';
  actx.shadowBlur = 22;
  actx.fillStyle = 'rgba(0, 255, 127, 0.90)';
  for (const dy of [0, 88]) {
    actx.beginPath();
    actx.moveTo(128, 22 + dy);
    actx.lineTo(222, 108 + dy);
    actx.lineTo(188, 108 + dy);
    actx.lineTo(128, 54 + dy);
    actx.lineTo(68, 108 + dy);
    actx.lineTo(34, 108 + dy);
    actx.closePath();
    actx.fill();
  }
  const groundArrowTex = new THREE.CanvasTexture(arrowCanvas);
  groundArrowTex.colorSpace = THREE.SRGBColorSpace;
  const groundArrowMats = [];
  const arrowGeo = new THREE.PlaneGeometry(3.0, 3.0);
  for (let az = 36; az >= -36; az -= 8) {
    const aMat = new THREE.MeshBasicMaterial({
      map: groundArrowTex, transparent: true, opacity: 0.92,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4
    });
    const am = new THREE.Mesh(arrowGeo, aMat);
    am.rotation.x = -Math.PI * 0.5; // Flat on asphalt, pointing straight toward -Z (Union Station!)
    am.position.set(0, 0.055, az);
    am.raycast = () => {};
    groundArrowGroup.add(am);
    groundArrowMats.push(aMat);
  }
  groundArrowGroup.visible = false;
  g.add(groundArrowGroup);

  let exitUnlocked = false;
  function unlockExit() {
    exitUnlocked = true;
    exitOwner.broken = true;
    stationGate.dObj.lockedUntilBossDead = false;
    exitBar.material = M.openGrn;
    beacon.material.color.setHex(0x00d66b);
    groundArrowGroup.visible = true;
  }

  function resetAct() {
    exitUnlocked = false;
    hordeUnsealed = false;
    hordeWallTime = 0;
    groundArrowGroup.visible = false;
    exitOwner.broken = false;
    stationGate.dObj.lockedUntilBossDead = true;
    exitBar.material = M.lockRed;
    beacon.material.color.setHex(0xff1022);
    pharmPayload.released = false;
    for (const bd of breachDoors) {
      if (bd.breachPayload) bd.breachPayload.released = false;
    }
    for (const wa of windowActors) {
      wa.alive = true;
      wa.hp = 5;
    }
    for (const ht of hordeTransforms) {
      ht.alive = true;
      ht.hp = 3;
      ht.x = ht.homeX;
      ht.y = 0.02;
      ht.z = ht.homeZ;
      ht.chaseTime = 0;
      ht.respawnTimer = 0;
    }
    for (const enc of encounters) {
      enc.triggered = false;
      enc.cleared = false;
    }
  }

  function getFloorHeight() { return 0.12; }

  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(bounds.minX + 1.5, Math.min(bounds.maxX - 1.5, pos.x));
    pos.z = Math.max(bounds.minZ + 1.5, Math.min(bounds.maxZ - 1.5, pos.z));
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  let hordeWallTime = 0;
  let hordeUnsealed = false;
  let hordeUnsealTime = 0;
  let hordeDrawnOnce = false;
  return {
    id: 'act2_street',
    actNumber: 2,
    name: '第二幕 · 暮色美式街区尸潮',
    nextActId: 'act3_train',
    hospitalWordTheme: false,
    trainCountdownSec: 1800, // 30:00 full 300-word street countdown ("在列车启动之前消灭他们")
    trainCountdownBanner: '在列车启动之前消灭他们',
    atmosphere: {
      bg: 0xbcc7d6, fog: 0xbcc7d6, fogDensity: 0.025,
      hemiSky: 0xdbe6f5, hemiGround: 0x8b98ab, hemiInt: 1.25,
      sunInt: 1.15, bounceInt: 0.55, backInt: 0.85, isDim: false
    },
    group: g,
    doors,
    destructibles,
    colliders,
    encounters,
    winInstMesh,
    windowActors,
    hordeInstMesh,
    hordeCoreInstMesh,
    hordeTransforms,
    playerSpawn: { x: 0.0, z: 46.5, yaw: 0.0 },
    getFloorHeight,
    clampPosition,
    resetAct,
    unlockExit,
    isExitUnlocked: () => exitUnlocked,
    checkEncounterTrigger(pos) {
      if (!encounters[0].triggered) return encounters[0];
      // As player approaches the overpass / Union Station (Z < -22), spawn the Dual-Core Boss ("真相是痛苦的")!
      if (!encounters[1].triggered && pos.z < -22.0) return encounters[1];
      return null;
    },
    getObjectivePos(pos) {
      // Once the endless street horde is unsealed, guide the player straight to Union Station to board the moving train!
      if (hordeUnsealed) return { x: 0.0, z: -46.8, label: '顺着绿色箭头 · 登上圣殿列车！', isTrainTarget: true };
      // Guide to nearest still-sealed building door, then Station Dual-Core Boss, then Station Gate!
      let nearest = null, bestD = 999;
      for (const bd of breachDoors) {
        if (bd.breachPayload && !bd.breachPayload.released) {
          const d = Math.hypot(pos.x - bd.worldPos.x, pos.z - bd.worldPos.z);
          if (d < bestD) { bestD = d; nearest = bd; }
        }
      }
      if (nearest) return { x: nearest.worldPos.x, z: nearest.worldPos.z, label: '破门放出建筑尸群' };
      if (!encounters[1].cleared) return { x: 0.0, z: -39.5, label: '击败站前双核心丧尸' };
      return { x: 0.0, z: -46.8, label: '顺着绿色箭头 · 登上圣殿列车！', isTrainTarget: true };
    },
    checkExitReached(pos) {
      return exitUnlocked && Math.abs(pos.x) < 4.5 && pos.z < -45.5;
    },
    unsealHorde() {
      hordeUnsealed = true;
      hordeUnsealTime = 0;
      for (const ht of hordeTransforms) ht.chaseTime = 0;
      unlockExit(); // Unsealing the horde unlocks Union Station so you can blast a path straight onto the moving train!
    },
    sealHorde() {
      hordeUnsealed = false;
      hordeUnsealTime = 0;
      for (const ht of hordeTransforms) {
        ht.x = ht.homeX;
        ht.y = 0.02;
        ht.z = ht.homeZ;
        ht.chaseTime = 0;
      }
    },
    isHordeUnsealed: () => hordeUnsealed,
    update(dt, simTime, playerZ = 0, playerX = 0) {
      // Flowing neon-green ground chevron pulse pointing toward Union Station!
      if (groundArrowGroup.visible) {
        const pulseT = performance.now() * 0.0055;
        for (let k = 0; k < groundArrowMats.length; k++) {
          groundArrowMats[k].opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(pulseT - k * 0.75));
        }
      }
      // Strictly obeys SUPERHOT timeScale (dt) & freezes 100% cleanly on Right-Click (ZERO CPU cost when paused!)
      const advDt = dt;
      if (advDt <= 0.0001 && hordeDrawnOnce) return;
      hordeDrawnOnce = true;
      hordeWallTime += advDt;
      if (hordeUnsealed) hordeUnsealTime += advDt;
      if (hordeInstMesh) {
        const activeGrid = hordeUnsealed ? new Map() : null;
        for (let i = 0; i < hordeTransforms.length; i++) {
          const ht = hordeTransforms[i];
          if (!ht.alive) {
            ht.respawnTimer += advDt;
            if (ht.respawnTimer >= 8.0) {
              ht.alive = true;
              ht.hp = 3;
              ht.x = ht.homeX;
              ht.z = ht.homeZ;
              ht.chaseTime = 0;
              ht.respawnTimer = 0;
            } else {
              dummy.position.set(0, -100, 0);
              dummy.scale.setScalar(0.0001);
              dummy.updateMatrix();
              hordeInstMesh.setMatrixAt(i, dummy.matrix);
              if (hordeCoreInstMesh) hordeCoreInstMesh.setMatrixAt(i, dummy.matrix);
              continue;
            }
          }
          const dx = playerX - ht.x;
          const dz = playerZ - ht.z;
          const dist = Math.hypot(dx, dz);
          if (hordeUnsealed && hordeUnsealTime >= ht.releaseDelay && dist > 0.72) {
            // Smooth acceleration curve (0.35x -> 1.0x over 3.8s) forming a dramatic teardrop wave!
            ht.chaseTime += advDt;
            const accel = 0.35 + 0.65 * Math.min(1.0, ht.chaseTime / 3.8);
            const spd = ht.topSpeed * accel;
            ht.x += (dx / dist) * spd * advDt;
            ht.z += (dz / dist) * spd * advDt;
          }
          if (activeGrid && dist < 56.0) {
            const gx = Math.floor(ht.x), gz = Math.floor(ht.z);
            const key = `${gx},${gz}`;
            let bucket = activeGrid.get(key);
            if (!bucket) { bucket = []; activeGrid.set(key, bucket); }
            bucket.push(ht);
          }
          if (dist < 48.0 && dist > 0.4) {
            const targetYaw = Math.atan2(dx, dz);
            let diff = targetYaw - ht.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            ht.yaw += diff * Math.min(1, advDt * 2.2);
          }
        }
        // O(N) Spatial-Hash World War Z 3D Climbing Wave + Rigid Volume Separation!
        // When zombies pack densely together, upper-rank zombies physically CLIMB UP onto the backs of the crowd
        // (forming a surging 2m-4.8m tall 3D pyramid wave!) while keeping 0.72m horizontal body separation!
        if (activeGrid) {
          const MIN_SEP = 0.72;
          for (const [key, bucket] of activeGrid) {
            const [gx, gz] = key.split(',').map(Number);
            // Compute local 3x3 crowd density to drive 3D vertical World War Z wave crest height!
            let localDensity = 0;
            for (let ox = -1; ox <= 1; ox++) {
              for (let oz = -1; oz <= 1; oz++) {
                const nb = activeGrid.get(`${gx + ox},${gz + oz}`);
                if (nb) localDensity += nb.length;
              }
            }
            for (let bIdx = 0; bIdx < bucket.length; bIdx++) {
              const a = bucket[bIdx];
              a._localDensity = localDensity;
              for (let ox = -1; ox <= 1; ox++) {
                for (let oz = -1; oz <= 1; oz++) {
                  const nb = activeGrid.get(`${gx + ox},${gz + oz}`);
                  if (!nb) continue;
                  for (let nIdx = 0; nIdx < nb.length; nIdx++) {
                    const b = nb[nIdx];
                    if (a === b) continue;
                    // Only push horizontally if they are on roughly the same vertical climbing layer!
                    if (Math.abs(a.y - b.y) > 0.95) continue;
                    const sdx = a.x - b.x, sdz = a.z - b.z;
                    const sd = Math.hypot(sdx, sdz);
                    if (sd < MIN_SEP) {
                      const nx = sd > 0.001 ? (sdx / sd) : Math.cos(a.phase);
                      const nz = sd > 0.001 ? (sdz / sd) : Math.sin(a.phase);
                      const push = (MIN_SEP - sd) * 0.44;
                      a.x += nx * push; a.z += nz * push;
                      b.x -= nx * push; b.z -= nz * push;
                    }
                  }
                }
              }
            }
          }
        }
        for (let i = 0; i < hordeTransforms.length; i++) {
          const ht = hordeTransforms[i];
          if (!ht.alive) continue;
          const movingNow = hordeUnsealed && hordeUnsealTime >= ht.releaseDelay;
          // Enforce solid building wall boundaries so surging horde flows around buildings and NEVER clips through walls!
          if (movingNow) pushHordeOutOfWalls(ht);
          // World War Z 3D vertical climbing pyramid height driven by real local crowd pile-up density!
          let targetY = 0.02;
          let climbLean = 0.09;
          if (movingNow && ht._localDensity > 6) {
            const pileHeight = Math.min(3.6, (ht._localDensity - 6) * 0.22);
            // Smooth pyramid curve: base zombies stay grounded, upper climbers scramble forward up the crest!
            targetY = 0.02 + pileHeight * (ht.pileRank * ht.pileRank);
            climbLean = 0.12 + Math.min(0.42, targetY * 0.14);
          }
          ht.y += (targetY - ht.y) * Math.min(1, advDt * 3.8);
          const gait = hordeWallTime * (movingNow ? (3.2 + Math.min(2.8, ht.chaseTime * 0.8)) : 2.2) + ht.phase;
          const swayLat = Math.sin(gait) * (movingNow ? 0.10 : 0.05);
          const bobY = Math.abs(Math.sin(gait)) * (movingNow ? 0.11 : 0.04);
          const px = ht.x + (-ht.dirZ) * swayLat;
          const py = ht.y + bobY;
          const pz = ht.z + ht.dirX * swayLat;
          dummy.position.set(px, py, pz);
          dummy.rotation.set(climbLean + Math.sin(gait) * 0.09, ht.yaw, Math.cos(gait) * (movingNow ? 0.14 : 0.07));
          dummy.scale.setScalar(ht.sc);
          dummy.updateMatrix();
          hordeInstMesh.setMatrixAt(i, dummy.matrix);
          if (hordeCoreInstMesh) {
            const cdx = playerX - px, cdz = playerZ - pz;
            const cDist = Math.hypot(cdx, cdz);
            if (cDist > 0.2 && cDist < 36.0) {
              const inv = 0.15 / cDist; // Offset 15cm toward camera so skull never blocks it, while depthTest:true blocks ALL walls!
              coreDummy.position.set(px + cdx * inv, py + 1.56 * ht.sc, pz + cdz * inv);
              coreDummy.rotation.set(0, ht.yaw, 0);
              coreDummy.scale.set(0.88, 1.12, 0.88);
            } else {
              coreDummy.position.set(0, -100, 0);
              coreDummy.scale.setScalar(0.0001);
            }
            coreDummy.updateMatrix();
            hordeCoreInstMesh.setMatrixAt(i, coreDummy.matrix);
          }
        }
        hordeInstMesh.instanceMatrix.needsUpdate = true;
        if (hordeCoreInstMesh) hordeCoreInstMesh.instanceMatrix.needsUpdate = true;
      }
      // 2F/3F upper-floor zombies stay evenly distributed across their floor interior (NOT clumped on glass!)
      // Frozen when player stands still (dt=0); gently turn & sway toward player when player moves!
      if (winInstMesh) {
        for (let i = 0; i < windowActors.length; i++) {
          const wa = windowActors[i];
          if (!wa.alive) {
            dummy.position.set(0, -100, 0);
            dummy.scale.setScalar(0.0001);
            dummy.updateMatrix();
            winInstMesh.setMatrixAt(i, dummy.matrix);
            continue;
          }
          const dx = playerX - wa.x;
          const dz = playerZ - wa.z;
          const dist = Math.hypot(dx, dz);
          // Vision-range rule: far away (>16m) = completely still; only turns/sways once player enters zombie sight range!
          if (dist < 16.0 && dist > 0.2) {
            wa.yaw = Math.atan2(dx, dz);
            const bob = Math.abs(Math.sin(simTime * 3.0 + wa.phase)) * 0.035;
            dummy.position.set(wa.x, wa.y + bob, wa.z);
            dummy.rotation.set(0.06, wa.yaw, Math.sin(simTime * 2.2 + wa.phase) * 0.04);
          } else {
            dummy.position.set(wa.x, wa.y, wa.z);
            dummy.rotation.set(0.04, wa.yaw, 0);
          }
          dummy.scale.setScalar(wa.sc);
          dummy.updateMatrix();
          winInstMesh.setMatrixAt(i, dummy.matrix);
        }
        winInstMesh.instanceMatrix.needsUpdate = true;
      }
      // Subtle organic drift on volumetric mist curtains
      for (let i = 0; i < mistPlanes.length; i++) {
        const mp = mistPlanes[i];
        mp.mesh.position.z = mp.baseZ + Math.sin(simTime * 0.35 + mp.phase) * 0.45;
      }
    return { swayRoll: 0, swayBob: 0 };
    }
  };
}
