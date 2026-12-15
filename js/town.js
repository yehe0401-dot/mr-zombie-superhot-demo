import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createArchMaterials, resolveBoxCollisions } from './levels.js';

// ==============================================================================
// STAGE 1: HIGH-DETAIL SUPERHOT 3D AMERICAN DOWNTOWN (KENNEY CC0 3D ARCHITECTURAL PACK)
// - Real authored 3D commercial buildings, skyscrapers, suburban houses, roads,
//   crosswalks, streetlights, traffic lights, overpass bridge, trees & barricades
// - Unified SUPERHOT White-Gallery architectural material harmonization (preserves
//   window/trim/asphalt luminance contrast so ONLY zombie crystal weakpoints pop!)
// - Real 3D InstancedMesh Obsidian Crystal Zombie Hordes physically sealing all
//   out-of-bounds street exits behind real 3D road barriers (ZERO 2D billboards!)
// - 9 Named Stage-1 Landmarks along a clear walking route ending in the unescapable
//   ⑨ Sanctum Express Train (default 100-word final exam)
// ==============================================================================

const CITY_GLB_FILES = [
  'building-a.glb', 'building-b.glb', 'building-c.glb', 'building-d.glb',
  'building-e.glb', 'building-f.glb', 'building-g.glb', 'building-h.glb',
  'building-k.glb', 'building-m.glb',
  'building-skyscraper-a.glb', 'building-skyscraper-b.glb', 'building-skyscraper-d.glb',
  'building-type-a.glb', 'building-type-c.glb', 'building-type-f.glb',
  'tree-large.glb', 'tree-small.glb', 'planter.glb',
  'road-straight.glb', 'road-crossing.glb', 'road-crossroad.glb',
  'road-intersection.glb', 'road-bend.glb', 'road-bridge.glb',
  'light-curved.glb', 'traffic-light.glb',
  'construction-barrier.glb', 'construction-cone.glb', 'construction-fence.glb',
  'dumpster.glb', 'road-sign-stop.glb', 'sign-highway.glb'
];

// Shared SUPERHOT White-Gallery Architectural Palette for Kenney 3D Models
function createGalleryPalette() {
  return {
    pureWhite:  new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.88, metalness: 0.02 }),
    warmWhite:  new THREE.MeshStandardMaterial({ color: 0xe9eef5, roughness: 0.86, metalness: 0.03 }),
    lightGrey:  new THREE.MeshStandardMaterial({ color: 0xd4dce8, roughness: 0.84, metalness: 0.04 }),
    midGrey:    new THREE.MeshStandardMaterial({ color: 0xb2bece, roughness: 0.82, metalness: 0.06 }),
    slateWindow:new THREE.MeshStandardMaterial({ color: 0x5c687c, roughness: 0.35, metalness: 0.25 }),
    darkAsphalt:new THREE.MeshStandardMaterial({ color: 0xc2cbd8, roughness: 0.92, metalness: 0.02 }),
    ironDark:   new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.55, metalness: 0.32 }),
    hazardRed:  new THREE.MeshStandardMaterial({ color: 0xd6202e, roughness: 0.65, metalness: 0.08 }),
    glassPav:   new THREE.MeshStandardMaterial({ color: 0xdcf2ff, transparent: true, opacity: 0.44, roughness: 0.14, metalness: 0.18 })
  };
}

// Convert a Kenney colorful sub-mesh material into crisp SUPERHOT white-gallery contrast
function harmonizeMaterial(origMat, pal, isRoad = false, isBarrier = false) {
  const name = (origMat && origMat.name ? origMat.name : '').toLowerCase();
  const c = (origMat && origMat.color) ? origMat.color : new THREE.Color(0xcccccc);
  const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;

  if (isBarrier) {
    // Keep subtle red/white hazard contrast on road quarantine barriers
    if (c.r > 0.55 && c.g < 0.42 && c.b < 0.35) return pal.hazardRed;
    if (lum < 0.28) return pal.ironDark;
    return lum > 0.62 ? pal.pureWhite : pal.midGrey;
  }

  if (isRoad) {
    if (name.includes('line') || name.includes('white') || lum > 0.72) return pal.pureWhite;
    if (name.includes('sidewalk') || name.includes('pave') || name.includes('curb') || lum > 0.46) return pal.warmWhite;
    if (lum < 0.22) return pal.ironDark;
    return pal.darkAsphalt;
  }

  // Buildings, trees, streetlights, props: preserve window & roof trim contrast in pure white-gallery monochrome!
  if (name.includes('window') || name.includes('glass') || (c.b > 0.48 && c.r < 0.42)) return pal.slateWindow;
  if (name.includes('metal') || name.includes('dark') || name.includes('iron') || lum < 0.22) return pal.ironDark;
  if (lum < 0.40) return pal.midGrey;
  if (lum < 0.62) return pal.lightGrey;
  if (lum < 0.78) return pal.warmWhite;
  return pal.pureWhite;
}

function addBox(parent, w, h, d, x, y, z, mat, cast = true, recv = true, colliders = null, owner = null) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  if (colliders) {
    colliders.push({
      minX: x - w * 0.5, maxX: x + w * 0.5,
      minY: y - h * 0.5, maxY: y + h * 0.5,
      minZ: z - d * 0.5, maxZ: z + d * 0.5,
      owner
    });
  }
  return m;
}

function addHingedDoor(parent, x, y, z, width, height, rotY, openSign, matDoor, matFrame, doors, destructibles) {
  const frame = new THREE.Group();
  frame.position.set(x, y, z);
  frame.rotation.y = rotY;
  addBox(frame, 0.14, height, 0.22, -width * 0.5 - 0.07, height * 0.5, 0, matFrame, true, true);
  addBox(frame, 0.14, height, 0.22,  width * 0.5 + 0.07, height * 0.5, 0, matFrame, true, true);
  addBox(frame, width + 0.28, 0.16, 0.24, 0, height + 0.08, 0, matFrame, true, true);

  const pivot = new THREE.Group();
  pivot.position.set(-width * 0.5, 0, 0);
  const leaf = addBox(pivot, width - 0.04, height - 0.04, 0.08, width * 0.5, height * 0.5, 0, matDoor, true, true);
  frame.add(pivot);
  parent.add(frame);

  const worldPos = new THREE.Vector3(x, y + height * 0.5, z);
  const dObj = {
    id: 'door', word: 'door', phonetic: '/dɔː/', cn: '[场景器物] 门',
    color: 0x00b8ff, hex: '#00b8ff',
    mesh: pivot, meshes: [leaf], worldPos, broken: false
  };
  doors.push({ pivot, leaf, worldPos, angle: 0, targetAngle: 0, openSign, dObj });
  destructibles.push(dObj);
  return dObj;
}

// Cache loaded Kenney templates + static crystal zombie geometry for instant level switching
let cachedCityAssets = null;

export async function preloadCityAssets() {
  if (cachedCityAssets) return cachedCityAssets;
  const loader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const loadOne = (url) => new Promise((res) => loader.load(url, res, undefined, () => res(null)));
  const loadTex = (url) => {
    const t = texLoader.load(url);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const pal = createGalleryPalette();
  const kitMats = {
    commercial: new THREE.MeshStandardMaterial({ map: loadTex('./assets/city/Textures/colormap_commercial.png?v=51'), roughness: 0.86, metalness: 0.03 }),
    suburban:   new THREE.MeshStandardMaterial({ map: loadTex('./assets/city/Textures/colormap_suburban.png?v=51'),   roughness: 0.88, metalness: 0.02 }),
    roads:      new THREE.MeshStandardMaterial({ map: loadTex('./assets/city/Textures/colormap_roads.png?v=51'),      roughness: 0.90, metalness: 0.02 })
  };
  const models = {};

  await Promise.all(CITY_GLB_FILES.map(async (fn) => {
    const gltf = await loadOne(`./assets/city/${fn}?v=51`);
    if (!gltf) return;
    const root = gltf.scene;
    const isRoad = fn.startsWith('road-');
    const isSuburban = fn.startsWith('building-type-') || fn.startsWith('tree-') || fn === 'planter.glb';
    const isRoadKit = isRoad || fn.startsWith('light-') || fn.startsWith('traffic-') || fn.startsWith('construction-') || fn === 'dumpster.glb' || fn.startsWith('sign-');
    const chosenMat = isRoadKit ? kitMats.roads : (isSuburban ? kitMats.suburban : kitMats.commercial);
    root.traverse((o) => {
      if (o.isMesh) {
        o.material = chosenMat;
        o.castShadow = !isRoad;
        o.receiveShadow = true;
      }
    });
    // Measure exact native bounding box so we can ground and scale every model cleanly
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    models[fn] = { root, box, size, center };
  }));

  // Also load watertight static obsidian crystal zombie for 3D InstancedMesh hordes!
  let hordeZombieGeo = null;
  const hzGltf = await loadOne('./assets/zombie_crystal.glb?v=5');
  if (hzGltf) {
    hzGltf.scene.traverse((o) => {
      if (!hordeZombieGeo && o.isMesh && o.geometry) {
        const geo = o.geometry.clone();
        geo.computeBoundingBox();
        const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
        geo.translate(0, -minY, 0); // ground feet at y = 0
        hordeZombieGeo = geo;
      }
    });
  }

  cachedCityAssets = { models, pal, hordeZombieGeo };
  return cachedCityAssets;
}

export function buildStage1OpenTown(assets = null, matZombieBody = null) {
  const M = createArchMaterials();
  const pal = assets ? assets.pal : createGalleryPalette();
  const models = assets ? assets.models : {};
  const g = new THREE.Group();
  const colliders = [];
  const doors = [];
  const destructibles = [];
  const passingPillars = [];
  const zones = [];
  const mapBuildings = [];
  const mapRoads = [];

  // Playable downtown bounds: X [-44..+44], Z [-58..+58]
  const bounds = { minX: -44, maxX: 44, minZ: -58, maxZ: 58 };

  // Helper to place a real 3D Kenney GLB scaled cleanly in meters & grounded at y = yBase
  function placeModel(fn, x, z, targetW, targetD, rotY = 0, yBase = 0, addCollider = false, scaleYMul = 1.0) {
    const entry = models[fn];
    if (!entry) {
      // Fallback only if pre-init before async load completes
      if (addCollider) addBox(g, targetW, 6.0, targetD, x, yBase + 3.0, z, pal.pureWhite, true, true, colliders);
      return null;
    }
    const clone = entry.root.clone(true);
    const sx = targetW / Math.max(0.05, entry.size.x);
    const sz = targetD / Math.max(0.05, entry.size.z);
    const sy = ((sx + sz) * 0.5) * scaleYMul;
    clone.scale.set(sx, sy, sz);
    clone.rotation.y = rotY;
    // Offset so centered XZ and grounded at y = yBase
    clone.position.set(
      x - (entry.center.x * sx * Math.cos(rotY) + entry.center.z * sz * Math.sin(rotY)),
      yBase - entry.box.min.y * sy,
      z - (-entry.center.x * sx * Math.sin(rotY) + entry.center.z * sz * Math.cos(rotY))
    );
    g.add(clone);

    const finalH = entry.size.y * sy;
    if (addCollider) {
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

  // Uniform height-based placement for slender street props (lampposts, traffic lights, trees, cones, barriers)
  function placeByHeight(fn, x, z, targetH, rotY = 0, yBase = 0, addCollider = false) {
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
    if (addCollider) {
      const cw = entry.size.x * s;
      const cd = entry.size.z * s;
      colliders.push({
        minX: x - cw * 0.45, maxX: x + cw * 0.45,
        minY: yBase, maxY: yBase + targetH,
        minZ: z - cd * 0.45, maxZ: z + cd * 0.45
      });
    }
    return { mesh: clone, h: targetH };
  }

  // 1. Clean Sunlit White-Gallery Ground Foundation (240m x 240m)
  addBox(g, 240, 0.24, 240, 0, -0.12, 0, pal.pureWhite, false, true);

  // 2. REAL 3D AMERICAN ROAD NETWORK (12m modular city tiles!)
  //    Main Avenue: Broad Street (X = 0, Z = +54 down to -42)
  //    Cross Streets: Canal St (Z = +36), White St (Z = +12), Monmouth St (Z = -12)
  const TILE = 12.0;
  const crossZs = [36, 12, -12];
  const mainZs = [48, 36, 24, 12, 0, -12, -24, -36];

  // Broad Street (North-South)
  for (const rz of mainZs) {
    const isCross = crossZs.includes(rz);
    const fn = isCross ? 'road-crossroad.glb' : (rz === 24 || rz === 0 || rz === -24) ? 'road-crossing.glb' : 'road-straight.glb';
    placeModel(fn, 0, rz, TILE, TILE, 0, 0.01, false, 0.55);
  }
  mapRoads.push({ name: 'Broad St', type: 'primary', pts: [[0, 56], [0, -44]] });

  // 3 Cross Streets (East-West)
  const crossNames = { 36: 'Canal St', 12: 'White St', '-12': 'Monmouth St' };
  for (const cz of crossZs) {
    for (const rx of [-36, -24, -12, 12, 24, 36]) {
      const fn = (Math.abs(rx) === 12) ? 'road-crossing.glb' : 'road-straight.glb';
      placeModel(fn, rx, cz, TILE, TILE, Math.PI * 0.5, 0.01, false, 0.55);
    }
    mapRoads.push({ name: crossNames[String(cz)], type: 'secondary', pts: [[-44, cz], [44, cz]] });
  }

  // Raised concrete sidewalks flanking Broad Street & Cross Streets
  for (const sx of [-7.8, 7.8]) {
    for (const seg of [[48, 12], [24, 12], [0, 12], [-24, 12]]) {
      addBox(g, 3.6, 0.14, seg[1], sx, 0.07, seg[0], pal.warmWhite, false, true);
    }
  }

  // 3. REAL 3D AMERICAN DOWNTOWN BUILDINGS — 8 NAMED STAGE-1 LANDMARKS + SURROUNDING SKYLINE!
  //    Each landmark faces Broad Street with a shootable blue-crystal DOOR & solid AABB collider.
  const landmarkDefs = [
    { id: 'hospital',    order: 1, name: '① 圣犹大医院',   fn: 'building-skyscraper-a.glb', x: -15.5, z:  48, w: 11.5, d: 10.5, rotY:  Math.PI * 0.5, doorSide:  1, sy: 1.05 },
    { id: 'diner',       order: 2, name: '② 医院餐厅',     fn: 'building-c.glb',            x:  15.5, z:  48, w: 10.5, d: 10.0, rotY: -Math.PI * 0.5, doorSide: -1, sy: 1.00 },
    { id: 'apartment',   order: 3, name: '③ 公寓大楼',     fn: 'building-m.glb',            x: -15.5, z:  24, w: 11.0, d: 10.5, rotY:  Math.PI * 0.5, doorSide:  1, sy: 1.05 },
    { id: 'supermarket', order: 4, name: '④ 街区超市',     fn: 'building-f.glb',            x:  15.5, z:  24, w: 11.0, d: 10.5, rotY: -Math.PI * 0.5, doorSide: -1, sy: 1.00 },
    { id: 'commercial',  order: 5, name: '⑤ 商业街区',     fn: 'building-k.glb',            x: -15.5, z:   0, w: 11.0, d: 10.5, rotY:  Math.PI * 0.5, doorSide:  1, sy: 1.05 },
    { id: 'school',      order: 6, name: '⑥ 镇立中学',     fn: 'building-g.glb',            x:  15.5, z:   0, w: 11.5, d: 10.5, rotY: -Math.PI * 0.5, doorSide: -1, sy: 1.15 },
    { id: 'greenhouse',  order: 7, name: '⑦ 玻璃植物园',   fn: null,                        x: -15.5, z: -24, w: 11.0, d: 10.5, rotY:  Math.PI * 0.5, doorSide:  1, sy: 1.00 },
    { id: 'overpass',    order: 8, name: '⑧ 天桥枢纽',     fn: null,                        x:   0.0, z: -28, w: 14.0, d:  7.0, rotY:  0,              doorSide:  0, sy: 1.00 }
  ];

  for (const lm of landmarkDefs) {
    zones.push({ id: lm.id, order: lm.order, name: lm.name, cx: lm.x, cz: lm.z, w: lm.w, d: lm.d, main: true });
    if (lm.id === 'greenhouse') {
      // Iconic Crystalline Glass Botanical Conservatory surrounded by real 3D trees!
      addBox(g, lm.w, 0.3, lm.d, lm.x, 0.15, lm.z, pal.warmWhite, false, true);
      addBox(g, lm.w - 0.6, 5.2, lm.d - 0.6, lm.x, 2.75, lm.z, pal.glassPav, false, false, colliders);
      // Crisp white architectural steel ribs & peaked glass roof
      for (const rz of [-4.5, -1.5, 1.5, 4.5]) {
        addBox(g, lm.w, 0.22, 0.22, lm.x, 5.35, lm.z + rz, pal.pureWhite, true, true);
        addBox(g, 0.24, 5.3, 0.24, lm.x - lm.w * 0.48, 2.65, lm.z + rz, pal.pureWhite, true, true);
        addBox(g, 0.24, 5.3, 0.24, lm.x + lm.w * 0.48, 2.65, lm.z + rz, pal.pureWhite, true, true);
      }
      placeModel('tree-large.glb', lm.x - 1.8, lm.z - 1.5, 3.8, 3.8, 0.4, 0.3, false, 1.15);
      placeModel('tree-small.glb', lm.x + 2.0, lm.z + 1.8, 3.0, 3.0, 1.2, 0.3, false, 1.1);
      addHingedDoor(g, lm.x + lm.w * 0.5 + 0.18, 0.1, lm.z, 2.1, 2.5, Math.PI * 0.5, 1, M.door, M.midGrey, doors, destructibles);
      mapBuildings.push({ x: lm.x, z: lm.z, w: lm.w, d: lm.d, order: lm.order });
    } else if (lm.id === 'overpass') {
      // ⑧ Real 3D Pedestrian & Highway Overpass spanning Broad Street!
      addBox(g, 20.0, 0.55, 4.6, 0, 4.85, lm.z, pal.warmWhite, true, true);
      addBox(g, 20.0, 1.05, 0.22, 0, 5.65, lm.z - 2.2, pal.pureWhite, true, true);
      addBox(g, 20.0, 1.05, 0.22, 0, 5.65, lm.z + 2.2, pal.pureWhite, true, true);
      // Heavy architectural piers on both sidewalks (leaving wide Broad St roadway clear underneath!)
      addBox(g, 1.4, 4.8, 3.8, -8.8, 2.4, lm.z, pal.lightGrey, true, true, colliders);
      addBox(g, 1.4, 4.8, 3.8,  8.8, 2.4, lm.z, pal.lightGrey, true, true, colliders);
      placeModel('sign-highway.glb', 0, lm.z + 2.5, 12.0, 2.4, 0, 4.8, false, 0.9);
    } else {
      placeModel(lm.fn, lm.x, lm.z, lm.w, lm.d, lm.rotY, 0, true, lm.sy);
      // Street-facing shootable blue-crystal DOOR right on the Broad St sidewalk!
      const doorX = lm.x + lm.doorSide * (lm.w * 0.5 + 0.25);
      addHingedDoor(g, doorX, 0.14, lm.z, 2.0, 2.45, Math.PI * 0.5, lm.doorSide, M.door, M.midGrey, doors, destructibles);
      mapBuildings.push({ x: lm.x, z: lm.z, w: lm.w, d: lm.d, order: lm.order });
    }
  }

  // 4. DENSE SURROUNDING REAL 3D AMERICAN CITY BLOCKS & SKYLINE (fills every side street & vista!)
  const fillerBlocks = [
    // East & West blocks along Canal St (Z = 48 & 24)
    { fn: 'building-b.glb',            x: -29, z:  48, w: 11, d: 10.5, rot: 0, sy: 1.0 },
    { fn: 'building-d.glb',            x:  29, z:  48, w: 11, d: 10.5, rot: Math.PI, sy: 1.0 },
    { fn: 'building-skyscraper-b.glb', x: -42, z:  48, w: 12, d: 12,   rot: 0, sy: 1.15 },
    { fn: 'building-skyscraper-d.glb', x:  42, z:  48, w: 12, d: 12,   rot: Math.PI, sy: 1.1 },

    // Mid blocks between Canal St & White St (Z = 24)
    { fn: 'building-e.glb',            x: -29, z:  24, w: 11, d: 10.5, rot: Math.PI * 0.5, sy: 1.05 },
    { fn: 'building-a.glb',            x:  29, z:  24, w: 11, d: 10.5, rot: -Math.PI * 0.5, sy: 1.05 },
    { fn: 'building-type-a.glb',       x: -42, z:  24, w: 10, d: 10,   rot: 0, sy: 1.1 },
    { fn: 'building-type-f.glb',       x:  42, z:  24, w: 10, d: 10,   rot: Math.PI, sy: 1.1 },

    // Downtown core blocks between White St & Monmouth St (Z = 0)
    { fn: 'building-h.glb',            x: -29, z:   0, w: 11, d: 10.5, rot: 0, sy: 1.1 },
    { fn: 'building-skyscraper-b.glb', x:  29, z:   0, w: 11, d: 10.5, rot: Math.PI, sy: 1.05 },
    { fn: 'building-skyscraper-d.glb', x: -42, z:   0, w: 12, d: 12,   rot: 0, sy: 1.2 },
    { fn: 'building-m.glb',            x:  42, z:   0, w: 11, d: 11,   rot: Math.PI, sy: 1.1 },

    // North blocks approaching Union Station (Z = -24)
    { fn: 'building-d.glb',            x:  15.5, z: -24, w: 11, d: 10.5, rot: -Math.PI * 0.5, sy: 1.05 },
    { fn: 'building-skyscraper-a.glb', x: -29,   z: -24, w: 11, d: 11,   rot: 0, sy: 1.1 },
    { fn: 'building-type-c.glb',       x:  29,   z: -24, w: 10, d: 10,   rot: Math.PI, sy: 1.1 },
    { fn: 'building-skyscraper-b.glb', x: -42,   z: -24, w: 12, d: 12,   rot: 0, sy: 1.15 },
    { fn: 'building-skyscraper-d.glb', x:  42,   z: -24, w: 12, d: 12,   rot: Math.PI, sy: 1.15 },

    // Flanking Union Station plaza (Z = -42)
    { fn: 'building-skyscraper-a.glb', x: -18,   z: -44, w: 12, d: 12,   rot: Math.PI * 0.5, sy: 1.15 },
    { fn: 'building-skyscraper-b.glb', x:  18,   z: -44, w: 12, d: 12,   rot: -Math.PI * 0.5, sy: 1.15 },

    // Distant perimeter skyline backdrop (outside playable bounds so horizon is pure urban skyline!)
    { fn: 'building-skyscraper-d.glb', x: -26,   z: -62, w: 14, d: 14,   rot: 0, sy: 1.3 },
    { fn: 'building-skyscraper-b.glb', x:  26,   z: -62, w: 14, d: 14,   rot: 0, sy: 1.25 },
    { fn: 'building-skyscraper-a.glb', x: -18,   z:  66, w: 13, d: 13,   rot: 0, sy: 1.15 },
    { fn: 'building-skyscraper-d.glb', x:  18,   z:  66, w: 13, d: 13,   rot: 0, sy: 1.2 }
  ];

  for (const fb of fillerBlocks) {
    const insidePlayable = Math.abs(fb.x) < 46 && Math.abs(fb.z) < 56;
    placeModel(fb.fn, fb.x, fb.z, fb.w, fb.d, fb.rot, 0, insidePlayable, fb.sy);
    if (insidePlayable) mapBuildings.push({ x: fb.x, z: fb.z, w: fb.w, d: fb.d, order: 0 });
  }

  // 5. REAL 3D AMERICAN STREET FURNITURE (True-to-life human-scale lampposts, traffic lights, trees, planters, stop signs!)
  for (const lz of [46, 30, 18, 6, -6, -18, -32]) {
    placeByHeight('light-curved.glb', -6.8, lz, 5.8,  Math.PI * 0.5, 0.14);
    placeByHeight('light-curved.glb',  6.8, lz, 5.8, -Math.PI * 0.5, 0.14);
  }
  for (const cz of crossZs) {
    placeByHeight('traffic-light.glb', -6.4, cz + 6.4, 5.4,  Math.PI * 0.5, 0.14);
    placeByHeight('traffic-light.glb',  6.4, cz - 6.4, 5.4, -Math.PI * 0.5, 0.14);
    placeByHeight('road-sign-stop.glb', 6.8, cz + 6.8, 2.5, Math.PI, 0.14);
  }
  // Street trees & planters along sidewalks (natural 3.8m..5.0m urban scale)
  const treeSpots = [
    [-8.6, 42], [8.6, 42], [-8.6, 29], [8.6, 29],
    [-8.6, 19], [8.6, 19], [-8.6,  5], [8.6,  5],
    [-8.6, -5], [8.6, -5], [-8.6, -19], [8.6, -19]
  ];
  treeSpots.forEach(([tx, tz], idx) => {
    placeByHeight(idx % 2 === 0 ? 'tree-large.glb' : 'tree-small.glb', tx, tz, idx % 2 === 0 ? 4.8 : 3.6, idx * 1.1, 0.14);
    placeByHeight('planter.glb', tx, tz + 3.2, 1.05, 0, 0.14);
  });
  // Side-alley dumpsters for authentic US downtown atmosphere
  placeByHeight('dumpster.glb', -11.5, 31.0, 1.35, 0, 0.05, true);
  placeByHeight('dumpster.glb',  11.5,  7.0, 1.35, Math.PI, 0.05, true);

  // 6. REAL 3D INSTANCEDMESH OBSIDIAN CRYSTAL ZOMBIE HORDES SEALING ALL 7 OUT-OF-BOUNDS STREET EXITS!
  //    (ZERO 2D billboards! Real 3D road barriers + 240 packed 3D obsidian crystal zombies in 1 draw call!)
  const exitGates = [
    // South end of Broad Street
    { x:   0, z:  54.5, rotY: 0,              dirX:  0, dirZ:  1 },
    // West & East ends of Canal St, White St, Monmouth St
    { x: -38, z:  36.0, rotY: Math.PI * 0.5,  dirX: -1, dirZ:  0 },
    { x:  38, z:  36.0, rotY: -Math.PI * 0.5, dirX:  1, dirZ:  0 },
    { x: -38, z:  12.0, rotY: Math.PI * 0.5,  dirX: -1, dirZ:  0 },
    { x:  38, z:  12.0, rotY: -Math.PI * 0.5, dirX:  1, dirZ:  0 },
    { x: -38, z: -12.0, rotY: Math.PI * 0.5,  dirX: -1, dirZ:  0 },
    { x:  38, z: -12.0, rotY: -Math.PI * 0.5, dirX:  1, dirZ:  0 }
  ];

  // Deterministic RNG for consistent packed zombie horde layout
  let hSeed = 4209;
  const hrnd = () => { hSeed = (hSeed * 16807) % 2147483647; return (hSeed - 1) / 2147483646; };

  const hordeTransforms = [];
  for (const gate of exitGates) {
    const perpX = -gate.dirZ;
    const perpZ =  gate.dirX;

    // Place real 3D road barriers, fences & traffic cones across the street exit (true human scale!)
    for (const off of [-3.6, -1.2, 1.2, 3.6]) {
      const bx = gate.x + perpX * off;
      const bz = gate.z + perpZ * off;
      placeByHeight(Math.abs(off) > 2.0 ? 'construction-fence.glb' : 'construction-barrier.glb', bx, bz, Math.abs(off) > 2.0 ? 2.0 : 1.15, gate.rotY, 0.02);
    }
    placeByHeight('construction-cone.glb', gate.x + perpX * -4.6 - gate.dirX * 1.1, gate.z + perpZ * -4.6 - gate.dirZ * 1.1, 0.72, 0, 0.02);
    placeByHeight('construction-cone.glb', gate.x + perpX *  4.6 - gate.dirX * 1.1, gate.z + perpZ *  4.6 - gate.dirZ * 1.1, 0.72, 0, 0.02);

    // Solid collider across the barricade so player cannot walk through the horde
    if (gate.dirZ !== 0) {
      colliders.push({ minX: gate.x - 6.5, maxX: gate.x + 6.5, minY: 0, maxY: 3.5, minZ: gate.z - 0.8, maxZ: gate.z + 2.0 });
    } else {
      colliders.push({ minX: gate.x - 1.5, maxX: gate.x + 1.5, minY: 0, maxY: 3.5, minZ: gate.z - 6.5, maxZ: gate.z + 6.5 });
    }

    // Pack 34 REAL 3D obsidian crystal zombies behind each street barricade (4 staggered rows deep!)
    const facePlayerYaw = Math.atan2(-gate.dirX, -gate.dirZ);
    for (let row = 0; row < 4; row++) {
      const cols = 8 + (row % 2);
      for (let col = 0; col < cols; col++) {
        const lateral = ((col / (cols - 1)) - 0.5) * 10.6 + (hrnd() - 0.5) * 0.7;
        const depth = 1.65 + row * 1.25 + (hrnd() - 0.5) * 0.55;
        const zx = gate.x + perpX * lateral + gate.dirX * depth;
        const zz = gate.z + perpZ * lateral + gate.dirZ * depth;
        const sc = 0.92 + hrnd() * 0.20;
        const yaw = facePlayerYaw + (hrnd() - 0.5) * 0.65;
        const phase = hrnd() * Math.PI * 2;
        hordeTransforms.push({ x: zx, z: zz, sc, yaw, phase });
      }
    }
  }

  // Build single-draw-call 3D InstancedMesh of Obsidian Crystal Zombies!
  let hordeInstMesh = null;
  const dummy = new THREE.Object3D();
  if (assets && assets.hordeZombieGeo && hordeTransforms.length > 0) {
    const hordeMat = matZombieBody || new THREE.MeshStandardMaterial({
      color: 0x0b0e16, roughness: 0.28, metalness: 0.55, flatShading: true
    });
    hordeInstMesh = new THREE.InstancedMesh(assets.hordeZombieGeo, hordeMat, hordeTransforms.length);
    hordeInstMesh.castShadow = true;
    hordeInstMesh.receiveShadow = true;
    hordeTransforms.forEach((ht, i) => {
      dummy.position.set(ht.x, 0.02, ht.z);
      dummy.rotation.set(0.06, ht.yaw, 0);
      dummy.scale.setScalar(ht.sc);
      dummy.updateMatrix();
      hordeInstMesh.setMatrixAt(i, dummy.matrix);
    });
    hordeInstMesh.instanceMatrix.needsUpdate = true;
    g.add(hordeInstMesh);
  }

  // 7. ⑨ FINAL UNION STATION & UNESCAPABLE SANCTUM EXPRESS TRAIN (North End of Broad Street: X = 0, Z = -46)
  const trainX = 0, trainZ = -48;
  zones.push({
    id: 'train', order: 9, name: '⑨ 圣殿列车车站',
    cx: trainX, cz: trainZ, w: 7, d: 20, main: true, isTrain: true
  });

  const trainGroup = new THREE.Group();
  // Grand White-Gallery Station Canopy
  addBox(trainGroup, 20, 0.32, 22, trainX, 6.4, trainZ, M.ceil, false, false);
  for (const px of [-9.2, 9.2]) {
    for (const pz of [trainZ - 9, trainZ, trainZ + 9]) {
      addBox(trainGroup, 0.55, 6.4, 0.55, px, 3.2, pz, pal.lightGrey, true, true, colliders);
    }
  }
  // Sanctum Express Train Car
  addBox(trainGroup, 4.8, 0.16, 20, trainX, 0.08, trainZ, M.floor, false, true);
  addBox(trainGroup, 5.0, 0.18, 20, trainX, 3.2, trainZ, M.ceil, false, false);
  for (const s of [-1, 1]) {
    addBox(trainGroup, 0.22, 1.0, 20, trainX + s * 2.45, 0.5, trainZ, M.white, true, true, colliders);
    addBox(trainGroup, 0.22, 0.7, 20, trainX + s * 2.45, 2.85, trainZ, M.white, false, false);
    const wGlow = new THREE.Mesh(new THREE.PlaneGeometry(19, 1.4), M.glowWin);
    wGlow.position.set(trainX + s * 2.75, 1.75, trainZ);
    wGlow.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    trainGroup.add(wGlow);
  }
  addBox(trainGroup, 4.8, 3.2, 0.24, trainX, 1.6, trainZ - 10, M.white, true, true, colliders);

  // Train entrance locking bulkhead at Z = trainZ + 10 (-38)
  const trainLockDoor = addBox(trainGroup, 4.8, 3.2, 0.28, trainX, 1.6, trainZ + 10, M.midGrey, true, true);
  trainLockDoor.visible = false;
  const trainLockCollider = { minX: trainX - 2.5, maxX: trainX + 2.5, minY: 0, maxY: 3.4, minZ: trainZ + 9.7, maxZ: trainZ + 10.3, owner: { broken: true } };
  colliders.push(trainLockCollider);

  for (let i = 0; i < 6; i++) {
    const z0 = (trainZ - 10) + i * 3.8;
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.55), M.pillarSh);
      p.position.set(trainX + s * 2.62, 1.75, z0);
      p.visible = false;
      trainGroup.add(p);
      passingPillars.push(p);
    }
  }
  g.add(trainGroup);

  // Subtle crimson sky beacon above ⑨ Union Station so the player always sees the final extraction direction
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 36, 6),
    new THREE.MeshBasicMaterial({ color: 0xff1022, transparent: true, opacity: 0.28 })
  );
  beacon.position.set(trainX, 18, trainZ + 6);
  g.add(beacon);

  let trainDeparted = false;
  function lockAndDepartTrain() {
    if (trainDeparted) return;
    trainDeparted = true;
    trainLockDoor.visible = true;
    trainLockCollider.owner.broken = false;
    for (const p of passingPillars) p.visible = true;
    beacon.visible = false;
  }

  function getFloorHeight() { return 0.10; }

  function clampPosition(pos, radius = 0.34, bodyBottomY = 0) {
    pos.x = Math.max(bounds.minX + 1.5, Math.min(bounds.maxX - 1.5, pos.x));
    pos.z = Math.max(bounds.minZ + 1.5, Math.min(bounds.maxZ - 1.5, pos.z));
    if (trainDeparted) {
      pos.x = Math.max(trainX - 2.05, Math.min(trainX + 2.05, pos.x));
      pos.z = Math.max(trainZ - 9.0, Math.min(trainZ + 9.3, pos.z));
    }
    resolveBoxCollisions(pos, radius, bodyBottomY, 1.65, colliders);
  }

  function getZoneAt(x, z) {
    let closest = null, bestD = 22;
    for (const zn of zones) {
      const d = Math.hypot(x - zn.cx, z - zn.cz);
      if (d < bestD) { bestD = d; closest = zn; }
    }
    return closest;
  }

  return {
    id: 'town',
    name: '第一阶段 · 纯白美式城镇 (Red Bank)',
    isOpenTown: true,
    mapData: { bounds, roads: mapRoads, buildings: mapBuildings },
    group: g,
    zones,
    doors,
    destructibles,
    colliders,
    trainBounds: { cx: trainX, zEntry: trainZ + 9.0, zBack: trainZ - 8.0 },
    // Spawn right on Broad Street outside ① St. Jude Hospital, facing North straight up the 3D downtown avenue!
    playerSpawn: { x: -3.6, z: 48.0, yaw: 0.0 },
    zombieSpawns: [
      { x:  1.5, z:  34 }, { x: -2.2, z:  22 }, { x:  2.4, z:  10 },
      { x: -1.8, z:  -4 }, { x:  2.0, z: -16 }, { x: -1.5, z: -32 },
      { x: -16,  z:  36 }, { x:  16,  z:  36 }, { x: -16,  z:  12 }, { x: 16, z: 12 }
    ],
    getFloorHeight,
    clampPosition,
    getZoneAt,
    lockAndDepartTrain,
    isTrainDeparted: () => trainDeparted,
    update(dt, simTime) {
      // Subtle living sway on the 3D obsidian crystal zombie hordes pressing behind the barricades!
      if (hordeInstMesh && !trainDeparted) {
        for (let i = 0; i < hordeTransforms.length; i++) {
          const ht = hordeTransforms[i];
          dummy.position.set(ht.x, 0.02 + Math.abs(Math.sin(simTime * 1.4 + ht.phase)) * 0.035, ht.z);
          dummy.rotation.set(0.06 + Math.sin(simTime * 1.1 + ht.phase) * 0.04, ht.yaw, Math.cos(simTime * 0.9 + ht.phase) * 0.04);
          dummy.scale.setScalar(ht.sc);
          dummy.updateMatrix();
          hordeInstMesh.setMatrixAt(i, dummy.matrix);
        }
        hordeInstMesh.instanceMatrix.needsUpdate = true;
      }

      if (trainDeparted) {
        const swayRoll = Math.sin(simTime * 1.6) * 0.007;
        trainGroup.rotation.z = swayRoll;
        for (const p of passingPillars) {
          p.position.z += 22.0 * dt;
          if (p.position.z > trainZ + 11) p.position.z -= 22.8;
        }
        return { swayRoll, swayBob: Math.sin(simTime * 3.0) * 0.007 };
      }
      return { swayRoll: 0, swayBob: 0 };
    }
  };
}
