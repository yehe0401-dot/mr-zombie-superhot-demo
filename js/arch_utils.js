import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ==============================================================================
// SHARED ARCHITECTURAL UTILITIES, AABB COLLISIONS, DOORS & KENNEY GLB LOADER
// ==============================================================================

export function createArchMaterials() {
  return {
    white:    new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.90, metalness: 0.0 }),
    ceil:     new THREE.MeshStandardMaterial({ color: 0xf0f3f7, emissive: 0xd8dfe8, emissiveIntensity: 0.22, roughness: 0.92, metalness: 0.0 }),
    softGrey: new THREE.MeshStandardMaterial({ color: 0xdfe5ee, roughness: 0.85, metalness: 0.0 }),
    midGrey:  new THREE.MeshStandardMaterial({ color: 0xcbd3df, roughness: 0.80, metalness: 0.04 }),
    floor:    new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.42, metalness: 0.04 }),
    stair:    new THREE.MeshStandardMaterial({ color: 0xd7dfe9, roughness: 0.72, metalness: 0.02 }),
    door:     new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, metalness: 0.06 }),
    glass:    new THREE.MeshStandardMaterial({ color: 0xdcebf7, transparent: true, opacity: 0.34, roughness: 0.15, metalness: 0.1 }),
    glowWin:  new THREE.MeshBasicMaterial({ color: 0xffffff }),
    pillarSh: new THREE.MeshBasicMaterial({ color: 0xcbd5e2, transparent: true, opacity: 0.42 }),
    lockRed:  new THREE.MeshBasicMaterial({ color: 0xff1022 }),
    openGrn:  new THREE.MeshBasicMaterial({ color: 0x00d66b })
  };
}

export function addBox(parent, w, h, d, x, y, z, mat, cast = true, recv = true, colliders = null, owner = null) {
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

// Push circle (pos.x, pos.z, radius) out of all solid AABBs overlapping body vertical span [bodyBottomY, bodyBottomY + bodyH]
export function resolveBoxCollisions(pos, radius, bodyBottomY, bodyH, colliders) {
  if (!colliders || colliders.length === 0) return;
  const topY = bodyBottomY + bodyH;
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (c.owner && c.owner.broken) continue;
      if (topY <= c.minY + 0.08 || bodyBottomY >= c.maxY - 0.12) continue;
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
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

export function addStairFlightZ(parent, x, width, y0, y1, z0, z1, steps, mat) {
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

// Create crisp high-DPI diegetic 3D text decal (for door stenciling & floating zombie tutorial tags!)
export function makeDiegeticTextTexture(title, sub = '', textColor = '#111216', bgColor = 'transparent', accentBar = null) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 320;
  const ctx = c.getContext('2d');
  if (bgColor !== 'transparent') {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  if (accentBar) {
    ctx.fillStyle = accentBar;
    ctx.fillRect(0, 0, 18, c.height);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.font = '900 58px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(title, c.width * 0.5, sub ? c.height * 0.40 : c.height * 0.52);
  if (sub) {
    ctx.font = '700 32px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillStyle = accentBar || '#555e6e';
    ctx.fillText(sub, c.width * 0.5, c.height * 0.72);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function addHingedDoor(parent, x, y, z, width, height, rotY, openSign, matDoor, matFrame, doorsOut, destructiblesOut, collidersOut = null) {
  const frame = new THREE.Group();
  frame.position.set(x, y, z);
  frame.rotation.y = rotY;
  addBox(frame, 0.12, height, 0.18, -width * 0.5 - 0.06, height * 0.5, 0, matFrame, true, true);
  addBox(frame, 0.12, height, 0.18,  width * 0.5 + 0.06, height * 0.5, 0, matFrame, true, true);
  addBox(frame, width + 0.24, 0.14, 0.20, 0, height + 0.07, 0, matFrame, true, true);

  const pivot = new THREE.Group();
  pivot.position.set(-width * 0.5, 0, 0);
  const leaf = addBox(pivot, width - 0.04, height - 0.04, 0.07, width * 0.5, height * 0.5, 0, matDoor, true, true);
  addBox(pivot, 0.04, 0.18, 0.13, width - 0.14, height * 0.48, 0, matFrame, false, false);
  frame.add(pivot);
  parent.add(frame);

  const worldPos = new THREE.Vector3(x, y + height * 0.5, z);
  const dObj = {
    id: 'door', word: 'door', phonetic: '/dɔː/', cn: '[场景器物] 门',
    color: 0x00b8ff, hex: '#00b8ff',
    mesh: pivot, meshes: [leaf], worldPos, broken: false
  };
  // Solid AABB collider when door is closed so zombies CANNOT walk through closed doors!
  const doorColOwner = { broken: false };
  if (collidersOut) {
    const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
    const hw = rot90 ? 0.14 : width * 0.5;
    const hd = rot90 ? width * 0.5 : 0.14;
    collidersOut.push({
      minX: x - hw, maxX: x + hw,
      minY: y, maxY: y + height,
      minZ: z - hd, maxZ: z + hd,
      owner: doorColOwner
    });
  }
  doorsOut.push({ pivot, leaf, worldPos, angle: 0, targetAngle: 0, openSign, dObj, doorColOwner });
  if (destructiblesOut) destructiblesOut.push(dObj);
  return { frame, dObj };
}

// ==============================================================================
// KENNEY CC0 3D CITY GLB LOADER + SUPERHOT MONOCHROME ATLAS CACHE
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

  const kitMats = {
    commercial: new THREE.MeshStandardMaterial({ map: loadTex('./assets/city/Textures/colormap_commercial.png?v=60'), roughness: 0.86, metalness: 0.03 }),
    suburban:   new THREE.MeshStandardMaterial({ map: loadTex('./assets/city/Textures/colormap_suburban.png?v=60'),   roughness: 0.88, metalness: 0.02 }),
    roads:      new THREE.MeshStandardMaterial({ map: loadTex('./assets/city/Textures/colormap_roads.png?v=60'),      roughness: 0.90, metalness: 0.02 })
  };

  const models = {};
  await Promise.all(CITY_GLB_FILES.map(async (fn) => {
    const gltf = await loadOne(`./assets/city/${fn}?v=60`);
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
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    models[fn] = { root, box, size, center };
  }));

  let hordeZombieGeo = null;
  const hzGltf = await loadOne('./assets/zombie_crystal.glb?v=5');
  if (hzGltf) {
    hzGltf.scene.traverse((o) => {
      if (!hordeZombieGeo && o.isMesh && o.geometry) {
        const geo = o.geometry.clone();
        geo.computeBoundingBox();
        const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
        geo.translate(0, -minY, 0);
        hordeZombieGeo = geo;
      }
    });
  }

  cachedCityAssets = { models, hordeZombieGeo };
  return cachedCityAssets;
}
