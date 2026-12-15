import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { NoirAudio } from './audio.js';
import { buildAllLevels } from './levels.js?v=57';
import { buildStage1OpenTown, preloadCityAssets } from './town.js?v=56';

// ==============================================================================
// 1. 24-WORD 100% 1:1 VISUALLY-MODELED SEMANTIC COLOR TAXONOMY (所见即所背!)
//    鲜红 #FF1022 = 人体/生命 | 琥珀金 #FFB000 = 服饰/饮食 | 冰蓝 #00B8FF = 手持器物
//    铁律：每一个单词都有专属 3D 水晶模型 + 精准中文释义 + 标准 IPA 音标，绝不乱配！
// ==============================================================================
const CAT_BODY = { color: 0xff1022, hex: '#ff1022', tag: '人体/生命' };
const CAT_WEAR = { color: 0xffb000, hex: '#ffb000', tag: '服饰/饮食' };
const CAT_ITEM = { color: 0x00b8ff, hex: '#00b8ff', tag: '手持器物' };

// 7 Non-Overlapping Anatomical Slots (24 exact 1:1 3D modeled words, supports up to 7 words on 1 zombie!)
const SLOT_GROUPS = [
  [
    { id: 'heart',    word: 'heart',    phonetic: '/hɑːt/',       cn: '[人体/生命] 心脏',   ...CAT_BODY, slot: 'CHEST', bone: 'Chest',    aimY: 1.36 },
    { id: 'tie',      word: 'tie',      phonetic: '/taɪ/',        cn: '[服饰/饮食] 领带',   ...CAT_WEAR, slot: 'CHEST', bone: 'Chest',    aimY: 1.32 },
    { id: 'bone',     word: 'bone',     phonetic: '/bəʊn/',       cn: '[人体/生命] 骨头',   ...CAT_BODY, slot: 'CHEST', bone: 'Chest',    aimY: 1.34 }
  ],
  [
    { id: 'crown',    word: 'crown',    phonetic: '/kraʊn/',      cn: '[服饰/饮食] 王冠',   ...CAT_WEAR, slot: 'HEAD',  bone: 'Head',     aimY: 1.82 },
    { id: 'hat',      word: 'hat',      phonetic: '/hæt/',        cn: '[服饰/饮食] 帽子',   ...CAT_WEAR, slot: 'HEAD',  bone: 'Head',     aimY: 1.86 }
  ],
  [
    { id: 'eye',      word: 'eye',      phonetic: '/aɪ/',         cn: '[人体/生命] 眼睛',   ...CAT_BODY, slot: 'FACE',  bone: 'Head',     aimY: 1.66 },
    { id: 'glasses',  word: 'glasses',  phonetic: '/ˈɡlɑːsɪz/',   cn: '[服饰/饮食] 眼镜',   ...CAT_WEAR, slot: 'FACE',  bone: 'Head',     aimY: 1.66 }
  ],
  [
    { id: 'watch',    word: 'watch',    phonetic: '/wɒtʃ/',       cn: '[手持器物] 手表',   ...CAT_ITEM, slot: 'LARM',  bone: 'ForearmL', aimY: 1.32 },
    { id: 'book',     word: 'book',     phonetic: '/bʊk/',        cn: '[手持器物] 书',     ...CAT_ITEM, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34 },
    { id: 'phone',    word: 'phone',    phonetic: '/fəʊn/',       cn: '[手持器物] 手机',   ...CAT_ITEM, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34 },
    { id: 'cup',      word: 'cup',      phonetic: '/kʌp/',        cn: '[服饰/饮食] 杯子',   ...CAT_WEAR, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34 },
    { id: 'apple',    word: 'apple',    phonetic: '/ˈæpl/',       cn: '[服饰/饮食] 苹果',   ...CAT_WEAR, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34 },
    { id: 'ball',     word: 'ball',     phonetic: '/bɔːl/',       cn: '[手持器物] 球',     ...CAT_ITEM, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34 }
  ],
  [
    { id: 'hand',     word: 'hand',     phonetic: '/hænd/',       cn: '[人体/生命] 手',     ...CAT_BODY, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90 },
    { id: 'bag',      word: 'bag',      phonetic: '/bæɡ/',        cn: '[手持器物] 公文包', ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.85 },
    { id: 'key',      word: 'key',      phonetic: '/kiː/',        cn: '[手持器物] 钥匙',   ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.86 },
    { id: 'banana',   word: 'banana',   phonetic: '/bəˈnɑːnə/',   cn: '[服饰/饮食] 香蕉',   ...CAT_WEAR, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90 },
    { id: 'bottle',   word: 'bottle',   phonetic: '/ˈbɒtl/',      cn: '[服饰/饮食] 瓶子',   ...CAT_WEAR, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90 },
    { id: 'sword',    word: 'sword',    phonetic: '/sɔːd/',       cn: '[手持器物] 剑',     ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.92 },
    { id: 'umbrella', word: 'umbrella', phonetic: '/ʌmˈbrelə/',   cn: '[手持器物] 雨伞',   ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.95 },
    { id: 'ring',     word: 'ring',     phonetic: '/rɪŋ/',        cn: '[服饰/饮食] 戒指',   ...CAT_WEAR, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90 },
    { id: 'clock',    word: 'clock',    phonetic: '/klɒk/',       cn: '[手持器物] 时钟',   ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90 }
  ],
  [
    { id: 'belt',     word: 'belt',     phonetic: '/belt/',       cn: '[服饰/饮食] 腰带',   ...CAT_WEAR, slot: 'WAIST', bone: 'Hips',     aimY: 0.95 }
  ],
  [
    { id: 'shoe',     word: 'shoe',     phonetic: '/ʃuː/',        cn: '[服饰/饮食] 鞋',     ...CAT_WEAR, slot: 'FOOT',  bone: 'FootR',    aimY: 0.14 }
  ]
];
const ALL_WORDS = SLOT_GROUPS.flat();

// ==============================================================================
// 2. RENDERER + DREAMY GALLERY-WHITE POST BLOOM + EXCLUSIVE CRYSTAL STUDIO PMREM
// ==============================================================================
const canvas = document.getElementById('gl-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xedf0f4);
scene.fog = new THREE.FogExp2(0xedf0f4, 0.015);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.05, 190);
const baseCamPos = new THREE.Vector3(0, 1.32, 1.15);
camera.position.copy(baseCamPos);
scene.add(camera);

function buildSuperhotEnvMap() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x283244);

  const brightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0xc8e4ff });
  const darkStrip = new THREE.MeshBasicMaterial({ color: 0x06080d });

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 22), brightMat);
  ceil.position.set(0, 5.5, 0); ceil.rotation.x = Math.PI * 0.5;
  env.add(ceil);

  const flr = new THREE.Mesh(new THREE.PlaneGeometry(14, 22), cyanMat);
  flr.position.set(0, -5.5, 0); flr.rotation.x = -Math.PI * 0.5;
  env.add(flr);

  const front = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), cyanMat);
  front.position.set(0, 1.0, 9); front.rotation.y = Math.PI;
  env.add(front);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), brightMat);
  back.position.set(0, 1.0, -9);
  env.add(back);

  for (const s of [-1, 1]) {
    for (let z = -8; z <= 8; z += 3.2) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 7), (Math.round(z) % 2 === 0) ? brightMat : cyanMat);
      strip.position.set(s * 6.5, 1.0, z);
      strip.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      env.add(strip);

      const gap = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 7), darkStrip);
      gap.position.set(s * 6.4, 1.0, z + 1.6);
      gap.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      env.add(gap);
    }
  }
  const rt = pmrem.fromScene(env, 0.015);
  pmrem.dispose();
  return rt.texture;
}
const crystalEnvMap = buildSuperhotEnvMap();

// Soft White Sunlit Bloom + Subtle SUPERHOT Vignette & Slow-Mo Tint
let rtMain = new THREE.WebGLRenderTarget(
  Math.floor(window.innerWidth * renderer.getPixelRatio()),
  Math.floor(window.innerHeight * renderer.getPixelRatio()),
  { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
);
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postUniforms = {
  tDiffuse: { value: rtMain.texture },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uBT: { value: 0 },
  uFlash: { value: 0 },
  uSlow: { value: 0 },
  uVision: { value: 0 }
};
const postMat = new THREE.ShaderMaterial({
  uniforms: postUniforms,
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uBT;
    uniform float uFlash;
    uniform float uSlow;
    uniform float uVision;
    varying vec2 vUv;
    void main() {
      vec2 px = 2.6 / uRes;
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec3 b = vec3(0.0);
      b += max(texture2D(tDiffuse, vUv + vec2( px.x,  px.y)).rgb - 0.90, 0.0);
      b += max(texture2D(tDiffuse, vUv + vec2(-px.x,  px.y)).rgb - 0.90, 0.0);
      b += max(texture2D(tDiffuse, vUv + vec2( px.x, -px.y)).rgb - 0.90, 0.0);
      b += max(texture2D(tDiffuse, vUv + vec2(-px.x, -px.y)).rgb - 0.90, 0.0);
      c += b * 0.16;

      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * (0.26 + uSlow * 0.14 + uBT * 0.36);
      c *= clamp(vig, 0.62, 1.0);

      // Truth-Glasses Mode (RMB): Black out entire white gallery & obsidian body, keeping ONLY vivid colored crystal weakpoint!
      if (uVision > 0.001) {
        float maxC = max(c.r, max(c.g, c.b));
        float minC = min(c.r, min(c.g, c.b));
        float sat = (maxC - minC) / max(maxC, 0.001);
        float colorMask = smoothstep(0.30, 0.56, sat) * smoothstep(0.08, 0.22, maxC);
        // Subtle glow halo around the isolated colored crystal in pure pitch black
        vec3 halo = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          vec2 off = (i == 0) ? vec2(px.x*2.0, 0.0) : (i == 1) ? vec2(-px.x*2.0, 0.0) : (i == 2) ? vec2(0.0, px.y*2.0) : vec2(0.0, -px.y*2.0);
          vec3 s = texture2D(tDiffuse, vUv + off).rgb;
          float sm = max(s.r, max(s.g, s.b));
          float sn = min(s.r, min(s.g, s.b));
          float ss = (sm - sn) / max(sm, 0.001);
          halo += s * smoothstep(0.35, 0.60, ss) * 0.25;
        }
        vec3 visionCol = mix(vec3(0.012, 0.014, 0.020), c * 1.38, colorMask) + halo * 0.45;
        c = mix(c, visionCol, uVision);
      }

      c += vec3(uFlash * 0.28, uFlash * 0.36, uFlash * 0.42);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }
  `
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// ==============================================================================
// 3. GALLERY-WHITE SUPERHOT ARCHITECTURE + SPEEDING TRAIN PASSING LIGHTS
// ==============================================================================
const hemi = new THREE.HemisphereLight(0xffffff, 0xe8edf4, 1.65);
scene.add(hemi);

const sunKey = new THREE.DirectionalLight(0xffffff, 1.55);
sunKey.position.set(8.5, 16.0, 6.5);
sunKey.castShadow = true;
sunKey.shadow.mapSize.set(2048, 2048);
sunKey.shadow.camera.near = 1; sunKey.shadow.camera.far = 48;
sunKey.shadow.camera.left = -16; sunKey.shadow.camera.right = 16;
sunKey.shadow.camera.top = 24; sunKey.shadow.camera.bottom = -16;
sunKey.shadow.bias = -0.0005;
scene.add(sunKey);

const bounceUp = new THREE.DirectionalLight(0xf4f7fb, 0.95);
bounceUp.position.set(-2, -6, 4);
scene.add(bounceUp);

const backLight = new THREE.DirectionalLight(0xffffff, 1.15);
backLight.position.set(-4, 4.5, -16);
scene.add(backLight);

// Passing speeding train light sweeps (driven by SUPERHOT timeScale!)
const passLightA = new THREE.PointLight(0xdaf0ff, 3.2, 9.0);
passLightA.position.set(2.4, 1.8, -14);
scene.add(passLightA);
const passLightB = new THREE.PointLight(0xffffff, 2.6, 8.5);
passLightB.position.set(-2.4, 1.8, -4);
scene.add(passLightB);

const matWhite = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.90, metalness: 0.0 });
const matCeil = new THREE.MeshStandardMaterial({ color: 0xf0f3f7, emissive: 0xd8dfe8, emissiveIntensity: 0.22, roughness: 0.92, metalness: 0.0 });
const matSoftGrey = new THREE.MeshStandardMaterial({ color: 0xdfe5ee, roughness: 0.85, metalness: 0.0 });
const matFloor = new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.42, metalness: 0.04 });
const matGlowWin = new THREE.MeshBasicMaterial({ color: 0xffffff });
const matPassPillar = new THREE.MeshBasicMaterial({ color: 0xcbd5e2, transparent: true, opacity: 0.42 });

const matObsidian = new THREE.MeshStandardMaterial({
  color: 0x1b2432,
  roughness: 0.22,
  metalness: 0.82,
  flatShading: true,
  envMap: crystalEnvMap,
  envMapIntensity: 2.25
});
const matZombieBody = new THREE.MeshStandardMaterial({
  color: 0x1c2432,
  roughness: 0.26,
  metalness: 0.68,
  flatShading: true,
  envMap: crystalEnvMap,
  envMapIntensity: 2.0
});
const matZombieTie = makeCrystalMat(CAT_WEAR.color);
const matDestructGlow = makeCrystalMat(CAT_ITEM.color);

function makeCrystalMat(hexColor) {
  return new THREE.MeshStandardMaterial({
    color: hexColor,
    emissive: hexColor,
    emissiveIntensity: 0.78,
    roughness: 0.12,
    metalness: 0.22,
    flatShading: true,
    envMap: crystalEnvMap,
    envMapIntensity: 1.75
  });
}

// Short-range rim light for the .357 gun facets
const gunFacetLight = new THREE.PointLight(0xd8eeff, 2.0, 1.2);
gunFacetLight.position.set(-0.25, 0.35, -0.25);
camera.add(gunFacetLight);

// Muzzle flash light (ice-cyan holy blast!)
const muzzleLight = new THREE.PointLight(0x45d9ff, 0, 10.0);
muzzleLight.position.set(0.18, -0.05, -0.9);
camera.add(muzzleLight);

// ==============================================================================
// 3B. STAGE 1 OPEN WHITE-GALLERY TOWN + CLASSIC MULTI-STORY LEVELS
// ==============================================================================
const LEVELS = {
  town: buildStage1OpenTown(),
  ...buildAllLevels()
};
let currentLevel = LEVELS.town;
let stage1Words = [];
let trainExamActive = false;
let trainExamKills = 0;
const TRAIN_EXAM_GOAL = 100;
let townSpawnTimer = 0.6;
let playerGroundY = 0;
let playerVelY = 0, playerAirY = 0, isGrounded = true;
let isCrouching = false, eyeHeight = 1.48;
let rollTimer = 0, rollCooldown = 0, iFrameTimer = 0;
const rollDir = new THREE.Vector3();
const losRaycaster = new THREE.Raycaster();
scene.add(currentLevel.group);

const levelTitleEl = document.getElementById('level-title');
function switchLevel(lvlId) {
  if (!LEVELS[lvlId]) return;
  if (currentLevel) scene.remove(currentLevel.group);
  currentLevel = LEVELS[lvlId];
  scene.add(currentLevel.group);

  // Clear existing zombies & bullet holes when switching levels
  for (const z of activeZombies) scene.remove(z.root);
  activeZombies = [];
  for (const h of bulletHoles) scene.remove(h);
  bulletHoles.length = 0;
  exitBulletTime();

  // Reset Stage 1 open-town exam state & 10-car train gauntlet state when switching levels
  trainExamActive = false;
  trainExamKills = 0;
  townSpawnTimer = 0.5;
  trainCarIdx = 0;
  trainCarSpawned.clear();
  if (currentLevel.resetAllCars) currentLevel.resetAllCars();

  // Apply Dim Nocturnal Atmosphere for the 2-Story Sanctum Express Train vs Bright White-Gallery Daylight!
  const isDim = !!currentLevel.isDimScene;
  document.body.classList.toggle('dim-scene', isDim);
  if (isDim) {
    // Moody moonlit-dusk steel-blue horizon so rushing dark 3D building/tree/gantry silhouettes pop crisply outside windows!
    scene.background.setHex(0x47566e);
    scene.fog.color.setHex(0x47566e);
    scene.fog.density = 0.017;
    hemi.color.setHex(0xa8c0e4);
    hemi.groundColor.setHex(0x283244);
    hemi.intensity = 0.72;
    sunKey.intensity = 0.45;
    bounceUp.intensity = 0.25;
    backLight.intensity = 0.58;
  } else {
    scene.background.setHex(0xedf0f4);
    scene.fog.color.setHex(0xedf0f4);
    scene.fog.density = currentLevel.isOpenTown ? 0.014 : 0.048;
    hemi.color.setHex(0xffffff);
    hemi.groundColor.setHex(0xe8edf4);
    hemi.intensity = 1.65;
    sunKey.intensity = 1.55;
    bounceUp.intensity = 0.95;
    backLight.intensity = 1.15;
  }

  const sp = currentLevel.playerSpawn;
  playerGroundY = currentLevel.getFloorHeight(sp.x, sp.z, 0);
  playerVelY = 0; playerAirY = 0; isGrounded = true;
  isCrouching = false; eyeHeight = 1.48; rollTimer = 0; iFrameTimer = 0;
  baseCamPos.set(sp.x, playerGroundY + 1.48, sp.z);
  yaw = sp.yaw || 0;
  pitch = 0;

  if (levelTitleEl) levelTitleEl.textContent = currentLevel.name;
  document.querySelectorAll('.lvl-btn').forEach((b) => b.classList.toggle('active', b.dataset.lvl === lvlId));

  if (started) {
    spawnDelay = 0.2;
    spawnWave();
  }
}

// Persistent Pro-FPS Settings (Mouse Sensitivity + Crosshair Customization via Tab!)
let mouseSens = Number(localStorage.getItem('mrz_mouse_sens')) || 0.6;
const chCfg = {
  len:   Number(localStorage.getItem('mrz_ch_len'))   || 6,
  thick: Number(localStorage.getItem('mrz_ch_thick')) || 1.5,
  gap:   Number(localStorage.getItem('mrz_ch_gap'))   || 3,
  col:   localStorage.getItem('mrz_ch_col')           || '#111216'
};

const settingsModal = document.getElementById('settings-modal');
const setSens = document.getElementById('set-sens');
const valSens = document.getElementById('val-sens');
const setChLen = document.getElementById('set-ch-len');
const valChLen = document.getElementById('val-ch-len');
const setChThick = document.getElementById('set-ch-thick');
const valChThick = document.getElementById('val-ch-thick');
const setChGap = document.getElementById('set-ch-gap');
const valChGap = document.getElementById('val-ch-gap');

function applyCrosshairSettings() {
  const r = document.getElementById('reticle');
  if (r) {
    r.style.setProperty('--ch-len', `${chCfg.len}px`);
    r.style.setProperty('--ch-thick', `${chCfg.thick}px`);
    r.style.setProperty('--ch-gap', `${chCfg.gap}px`);
    r.style.setProperty('--ch-col', chCfg.col);
  }
  if (setSens) { setSens.value = String(mouseSens); valSens.textContent = `${mouseSens.toFixed(1)}x`; }
  if (setChLen) { setChLen.value = String(chCfg.len); valChLen.textContent = `${chCfg.len}px`; }
  if (setChThick) { setChThick.value = String(chCfg.thick); valChThick.textContent = `${chCfg.thick}px`; }
  if (setChGap) { setChGap.value = String(chCfg.gap); valChGap.textContent = `${chCfg.gap}px`; }
  document.querySelectorAll('#ch-swatches .swatch').forEach((s) => s.classList.toggle('active', s.dataset.col === chCfg.col));
}
applyCrosshairSettings();

if (setSens) setSens.addEventListener('input', () => {
  mouseSens = Number(setSens.value); localStorage.setItem('mrz_mouse_sens', String(mouseSens)); applyCrosshairSettings();
});
if (setChLen) setChLen.addEventListener('input', () => {
  chCfg.len = Number(setChLen.value); localStorage.setItem('mrz_ch_len', String(chCfg.len)); applyCrosshairSettings();
});
if (setChThick) setChThick.addEventListener('input', () => {
  chCfg.thick = Number(setChThick.value); localStorage.setItem('mrz_ch_thick', String(chCfg.thick)); applyCrosshairSettings();
});
if (setChGap) setChGap.addEventListener('input', () => {
  chCfg.gap = Number(setChGap.value); localStorage.setItem('mrz_ch_gap', String(chCfg.gap)); applyCrosshairSettings();
});
document.querySelectorAll('#ch-swatches .swatch').forEach((s) => {
  s.addEventListener('click', () => {
    chCfg.col = s.dataset.col; localStorage.setItem('mrz_ch_col', chCfg.col); applyCrosshairSettings();
  });
});

let prevModeBeforeSettings = 'PLAY';
function toggleSettings(forceState = null) {
  const open = (forceState !== null) ? forceState : (mode !== 'SETTINGS');
  if (open) {
    if (mode === 'SETTINGS') return;
    prevModeBeforeSettings = (mode === 'PLAY' || mode === 'BULLET' || mode === 'DICT') ? mode : 'PLAY';
    mode = 'SETTINGS';
    if (document.pointerLockElement) document.exitPointerLock();
    if (settingsModal) settingsModal.classList.add('show');
  } else {
    if (mode !== 'SETTINGS') return;
    mode = prevModeBeforeSettings;
    if (settingsModal) settingsModal.classList.remove('show');
    if (mode === 'PLAY' || mode === 'BULLET') requestLockSafe();
  }
}
document.getElementById('open-settings-btn')?.addEventListener('click', (e) => { e.stopPropagation(); toggleSettings(true); });
document.getElementById('settings-close')?.addEventListener('click', () => toggleSettings(false));

document.querySelectorAll('.lvl-btn[data-lvl]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (mode === 'SETTINGS') toggleSettings(false);
    switchLevel(btn.dataset.lvl);
  });
});

// ==============================================================================
// 4. LOAD RIGGED CRYSTAL ZOMBIE + OBSIDIAN .357 REVOLVER + HOLY MUZZLE FLASH
// ==============================================================================
const loader = new GLTFLoader();
let zombieCrystalTemplate = null;
let zombieClips = [];

const weaponRig = new THREE.Group();
weaponRig.position.set(0.24, -0.17, -0.44);
camera.add(weaponRig);

// Faceted Ice-Cyan Holy Muzzle Flash Star at barrel tip (+Z = +0.23 in weaponRig space)
const muzzleFlashGroup = new THREE.Group();
muzzleFlashGroup.position.set(0, 0.068, 0.24);
muzzleFlashGroup.visible = false;
const muzzleMat = new THREE.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.95 });
const muzzleCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
muzzleFlashGroup.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), muzzleCoreMat));
for (let i = 0; i < 6; i++) {
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 4), muzzleMat);
  const ang = (i / 6) * Math.PI * 2;
  spike.rotation.z = ang;
  spike.rotation.x = Math.PI * 0.42;
  spike.position.set(Math.cos(ang) * 0.05, Math.sin(ang) * 0.05, 0.04);
  muzzleFlashGroup.add(spike);
}
weaponRig.add(muzzleFlashGroup);

function loadGLB(url) {
  return new Promise((res, rej) => loader.load(url, res, undefined, rej));
}

async function initModels() {
  const startBtn = document.getElementById('start-btn');
  startBtn.disabled = true;
  startBtn.textContent = 'LOADING CRYSTAL MODELS...';

  const revGltf = await loadGLB('./assets/revolver_crystal.glb?v=5');
  revGltf.scene.rotation.y = Math.PI * 0.5;
  revGltf.scene.traverse((o) => {
    if (o.isMesh) {
      o.geometry = o.geometry.toNonIndexed();
      o.geometry.computeVertexNormals();
      o.material = matObsidian;
      o.castShadow = false;
    }
  });
  weaponRig.add(revGltf.scene);

  const zGltf = await loadGLB('./assets/zombie_crystal_rigged.glb?v=9');
  zombieCrystalTemplate = zGltf.scene;
  zombieClips = zGltf.animations || [];
  zombieCrystalTemplate.traverse((o) => {
    if (o.isMesh) {
      const mName = (o.material && o.material.name) ? o.material.name : '';
      o.userData.isTieMesh = mName.includes('Ruby');
      o.material = o.userData.isTieMesh ? matZombieTie : matZombieBody;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });

  // Load Stage 1 300-word vocabulary JSON + Kenney CC0 3D American City GLBs!
  try {
    const resp = await fetch('./assets/stage1_words.json?v=50');
    if (resp.ok) stage1Words = await resp.json();
  } catch (_) {}
  try {
    startBtn.textContent = 'LOADING 3D AMERICAN TOWN...';
    const cityAssets = await preloadCityAssets();
    if (currentLevel === LEVELS.town) scene.remove(LEVELS.town.group);
    LEVELS.town = buildStage1OpenTown(cityAssets, matZombieBody);
  } catch (e) { console.error('City assets load error:', e); }

  // Default into Real 3D American Downtown!
  switchLevel('town');
  startBtn.disabled = false;
  startBtn.textContent = 'START · 进入3D美式城镇';
}

// ==============================================================================
// 5. MODULAR BONE-ATTACHED CRYSTAL WEAKPOINT PROPS (12 HIGH-CONTRAST ARCHETYPES)
// ==============================================================================
function findBone(root, key) {
  let found = null;
  const k = key.toLowerCase();
  root.traverse((o) => {
    if (!found && o.isBone) {
      const n = o.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (n === k || n.includes(k)) found = o;
    }
  });
  return found;
}

function buildCrystalWeakpointProp(wave, zombieRoot) {
  const mat = makeCrystalMat(wave.color);
  const g = new THREE.Group();
  const id = wave.id;

  if (id === 'tie') {
    // Built-in RubyCrystalTie mesh already lights up! Return anchor on Chest for shatter origin.
    const chest = findBone(zombieRoot, 'Chest') || zombieRoot;
    g.position.set(0, 0.06, 0.14);
    chest.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'crown') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.096, 0.048, 7), mat);
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.095, 4), mat);
      sp.position.set(Math.cos(a) * 0.088, 0.056, Math.sin(a) * 0.088);
      g.add(sp);
    }
    g.position.set(0, 0.105, -0.005);
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'hat') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.022, 8), mat);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.098, 0.18, 8), mat);
    top.position.y = 0.095;
    g.add(brim, top);
    g.position.set(0, 0.095, -0.005);
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'eye') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), mat);
      e.scale.set(1.25, 0.72, 0.55);
      e.position.set(s * 0.036, 0.005, 0.082);
      g.add(e);
    }
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'watch') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.018, 5, 8), mat);
    strap.rotation.x = Math.PI * 0.5;
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.022, 6), mat);
    dial.position.set(0, 0, 0.045);
    dial.rotation.x = Math.PI * 0.5;
    g.add(strap, dial);
    g.position.set(0, 0.19, 0);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'bag') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.21, 0.085), mat);
    body.position.set(0, -0.11, 0);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 4, 6, Math.PI), mat);
    handle.position.set(0, 0.0, 0);
    g.add(body, handle);
    g.position.set(0, 0.24, 0);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'heart') {
    const chest = findBone(zombieRoot, 'Chest') || zombieRoot;
    const h1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), mat);
    h1.scale.set(1.05, 1.2, 0.65);
    const h2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), mat);
    h2.position.set(-0.034, 0.036, 0);
    const h3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), mat);
    h3.position.set(0.034, 0.036, 0);
    g.add(h1, h2, h3);
    g.position.set(0.052, 0.02, 0.115);
    chest.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'hand') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const palm = new THREE.Mesh(new THREE.OctahedronGeometry(0.066, 0), mat);
    palm.scale.set(1.0, 1.25, 0.68);
    g.add(palm);
    for (let i = -1; i <= 1; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.085, 4), mat);
      f.position.set(i * 0.028, 0.078, 0.008);
      g.add(f);
    }
    g.position.set(0, 0.22, 0);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'belt') {
    const hips = findBone(zombieRoot, 'Hips') || zombieRoot;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.024, 5, 10), mat);
    ring.rotation.x = Math.PI * 0.5;
    ring.scale.set(1.12, 0.78, 1.0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.068, 0.036), mat);
    buckle.position.set(0, 0, 0.135);
    g.add(ring, buckle);
    g.position.set(0, 0.04, 0.0);
    hips.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'book') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.055), mat);
    g.add(cover);
    g.position.set(0, 0.26, 0.04);
    g.rotation.set(0.3, 0.4, 0.2);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'key') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 5, 8), mat);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.24, 0.028), mat);
    shaft.position.y = -0.17;
    const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.028, 0.028), mat);
    tooth1.position.set(0.04, -0.22, 0);
    const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 0.028), mat);
    tooth2.position.set(0.035, -0.27, 0);
    g.add(bow, shaft, tooth1, tooth2);
    g.position.set(0, 0.27, 0.03);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'shoe') {
    const fR = findBone(zombieRoot, 'FootR') || zombieRoot;
    const fL = findBone(zombieRoot, 'FootL') || zombieRoot;
    const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.28), mat);
    bootR.position.set(0, 0.06, 0.05);
    fR.add(bootR);
    const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.28), mat);
    bootL.position.set(0, 0.06, 0.05);
    fL.add(bootL);
    return { prop: bootR, mat, targets: [bootR, bootL] };
  }

  if (id === 'bone') {
    const chest = findBone(zombieRoot, 'Chest') || zombieRoot;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 6), mat);
    shaft.rotation.z = Math.PI * 0.5;
    g.add(shaft);
    for (const sx of [-0.12, 0.12]) {
      for (const sy of [-0.024, 0.024]) {
        const knob = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), mat);
        knob.position.set(sx, sy, 0);
        g.add(knob);
      }
    }
    g.position.set(0, 0.04, 0.135);
    g.rotation.z = 0.28;
    chest.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'glasses') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 5, 8), mat);
      lens.position.set(s * 0.042, 0.008, 0.095);
      g.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.010, 0.010), mat);
    bridge.position.set(0, 0.012, 0.095);
    g.add(bridge);
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'banana') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.030, 5, 10, Math.PI * 0.85), mat);
    const tip1 = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 5), mat);
    tip1.position.set(0.11, -0.025, 0);
    tip1.rotation.z = Math.PI;
    g.add(arc, tip1);
    g.position.set(0, 0.25, 0.05);
    g.rotation.set(0.3, 0.2, -0.4);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'apple') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const fruit = new THREE.Mesh(new THREE.IcosahedronGeometry(0.088, 1), mat);
    fruit.scale.set(1.05, 0.92, 1.05);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.065, 5), mat);
    stem.position.set(0, 0.095, 0);
    stem.rotation.z = 0.22;
    const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), mat);
    leaf.scale.set(1.5, 0.4, 0.7);
    leaf.position.set(0.035, 0.105, 0);
    g.add(fruit, stem, leaf);
    g.position.set(0, 0.25, 0.04);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'cup') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.145, 8), mat);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.012, 4, 8, Math.PI), mat);
    handle.position.set(0.066, 0, 0);
    handle.rotation.z = -Math.PI * 0.5;
    g.add(mug, handle);
    g.position.set(0, 0.25, 0.04);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'bottle') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.17, 8), mat);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.052, 0.10, 8), mat);
    neck.position.y = 0.13;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 8), mat);
    cap.position.y = 0.19;
    g.add(base, neck, cap);
    g.position.set(0, 0.26, 0.04);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'phone') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.20, 0.024), mat);
    const camDot = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.032, 6), mat);
    camDot.rotation.x = Math.PI * 0.5;
    camDot.position.set(-0.025, 0.065, 0);
    g.add(body, camDot);
    g.position.set(0, 0.25, 0.05);
    g.rotation.set(0.25, 0.3, 0.15);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'ball') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const sph = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), mat);
    g.add(sph);
    g.position.set(0, 0.27, 0.05);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'sword') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6), mat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.028, 0.034), mat);
    guard.position.y = 0.075;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.52, 0.016), mat);
    blade.position.y = 0.34;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 4), mat);
    tip.position.y = 0.65;
    g.add(grip, guard, blade, tip);
    g.position.set(0, 0.24, 0.04);
    g.rotation.set(0.55, 0, -0.2);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'umbrella') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.54, 6), mat);
    shaft.position.y = 0.20;
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.16, 8), mat);
    canopy.position.y = 0.44;
    g.add(shaft, canopy);
    g.position.set(0, 0.22, 0.04);
    g.rotation.set(0.25, 0, -0.15);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'ring') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 10), mat);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), mat);
    gem.position.set(0, 0.088, 0);
    g.add(band, gem);
    g.position.set(0, 0.25, 0.04);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'clock') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.042, 10), mat);
    face.rotation.x = Math.PI * 0.5;
    const bellL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), mat);
    bellL.position.set(-0.08, 0.11, 0);
    const bellR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), mat);
    bellR.position.set(0.08, 0.11, 0);
    g.add(face, bellL, bellR);
    g.position.set(0, 0.26, 0.05);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  return { prop: g, mat, targets: [g] };
}

// ==============================================================================
// 6. HOLY TRACER BEAM + 2-STAGE CRYSTAL SHATTER + BIBLE PAPER SNOW VFX
// ==============================================================================
const shards = [];
const tracers = [];
const activeBullets = [];
const triGeo = new THREE.TetrahedronGeometry(0.072, 0);
const pageGeo = new THREE.PlaneGeometry(0.14, 0.19);
const pageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, side: THREE.DoubleSide });
const bulletHeadGeo = new THREE.ConeGeometry(0.022, 0.095, 5);
bulletHeadGeo.rotateX(Math.PI * 0.5); // tip points +Z
const trailRingGeo = new THREE.RingGeometry(0.022, 0.042, 6);

// Authentic SUPERHOT physical bullet + lingering ribbon/ring trajectory trail!
function spawnHolyBullet(fromWorld, toWorld, accentHex, onImpact) {
  const dir = toWorld.clone().sub(fromWorld);
  const totalLen = Math.max(0.2, dir.length());
  dir.normalize();

  // Physical faceted crystal slug
  const slugGrp = new THREE.Group();
  const slugMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0x26d8ff, transparent: true, opacity: 0.85 });
  const slug = new THREE.Mesh(bulletHeadGeo, slugMat);
  const halo = new THREE.Mesh(bulletHeadGeo, haloMat);
  halo.scale.set(1.55, 1.55, 1.35);
  slugGrp.add(slug, halo);
  slugGrp.position.copy(fromWorld);
  slugGrp.lookAt(toWorld);
  scene.add(slugGrp);

  // Continuous growing trajectory beam (pure white core + vibrant cyan/obsidian outer trail)
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x00c8ff, transparent: true, opacity: 0.58 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x121824, transparent: true, opacity: 0.34 });
  const coreCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 1, 6), coreMat);
  const glowCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.012, 1, 6), glowMat);
  const darkCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.018, 1, 6), darkMat);
  const beamGrp = new THREE.Group();
  beamGrp.add(darkCyl, glowCyl, coreCyl);
  beamGrp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  beamGrp.position.copy(fromWorld);
  beamGrp.scale.set(1, 0.001, 1);
  scene.add(beamGrp);

  activeBullets.push({
    from: fromWorld.clone(),
    to: toWorld.clone(),
    dir,
    totalLen,
    dist: 0,
    speed: Math.max(26, totalLen / 0.115), // zips across the carriage in ~0.115s so trajectory is vividly readable!
    slugGrp,
    beamGrp,
    coreMat,
    glowMat,
    darkMat,
    accentHex,
    nextRingDist: 0.35,
    onImpact
  });
}

function spawnTrailRing(pos, dir, colorHex, scale = 1.0, life = 1.25) {
  const rMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const r = new THREE.Mesh(trailRingGeo, rMat);
  r.position.copy(pos);
  r.lookAt(pos.clone().add(dir));
  r.scale.setScalar(scale);
  scene.add(r);
  tracers.push({ grp: r, mats: [rMat], age: 0, life, expandRate: 1.4, timeDilated: true });
}

function triggerWeakpointShatter(worldPos, colorHex) {
  const cMat = makeCrystalMat(colorHex);
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(triGeo, cMat);
    m.position.set(
      worldPos.x + (Math.random() - 0.5) * 0.22,
      worldPos.y + (Math.random() - 0.5) * 0.22,
      worldPos.z + (Math.random() - 0.5) * 0.22
    );
    m.scale.setScalar(0.35 + Math.random() * 0.85);
    m.castShadow = true;
    scene.add(m);
    shards.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 5.8, 1.2 + Math.random() * 3.4, 0.6 + (Math.random() - 0.5) * 5.2),
      rot: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14),
      isPage: false, age: 0, life: 2.2
    });
  }
}

function triggerBodyShatter(worldPos, colorHex) {
  const cMat = makeCrystalMat(colorHex);
  for (let i = 0; i < 64; i++) {
    const m = new THREE.Mesh(triGeo, i < 18 ? cMat : matObsidian);
    m.position.set(
      worldPos.x + (Math.random() - 0.5) * 0.55,
      worldPos.y + 0.25 + Math.random() * 1.48,
      worldPos.z + (Math.random() - 0.5) * 0.45
    );
    m.scale.setScalar(0.45 + Math.random() * 1.35);
    m.castShadow = true;
    scene.add(m);
    shards.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 4.8, 0.9 + Math.random() * 3.2, (Math.random() - 0.5) * 4.4),
      rot: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10),
      isPage: false, age: 0, life: 2.7
    });
  }
  for (let i = 0; i < 30; i++) {
    const p = new THREE.Mesh(pageGeo, pageMat);
    p.position.set(
      worldPos.x + (Math.random() - 0.5) * 0.65,
      worldPos.y + 0.4 + Math.random() * 1.35,
      worldPos.z + (Math.random() - 0.5) * 0.55
    );
    p.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    scene.add(p);
    shards.push({
      mesh: p,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.55 + Math.random() * 1.3, (Math.random() - 0.5) * 1.5),
      rot: new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5),
      isPage: true, age: 0, life: 3.0
    });
  }
}

// ==============================================================================
// 7. ENDLESS 1->7 HORDE x 1->7 MULTI-WORD GAUNTLET LOOP
// ==============================================================================
const audio = new NoirAudio();
let started = false, mode = 'PLAY';
let cycleNum = 1, hordeCount = 1, kills = 0, hp = 5;
let trainCarIdx = 0;
const trainCarSpawned = new Set();
let activeZombies = [];
let spawnDelay = 0.25;
let deadEyeItems = []; // [{ z, wp, locked, cardEl, wordEl, lineEl, nodeEl, ringEl }]
let deadEyeQueue = []; // ordered list of locked { z, wp } to fan-fire!
let btTarget = null;   // { kind, z, wp, propObj, def, worldPos }
let dictFromBullet = false;
let typedStr = '';
let btRem = 5.0, btDur = 5.0, postBtRamp = 1.0, hitstop = 0, flashAmt = 0;
let muzzleFlashRem = 0;
let yaw = 0, pitch = 0, recoil = 0, pointerLocked = false;
let mouseEnergy = 0, actionEnergy = 0, timeScale = 0.08, simTime = 0;
const mouseNdc = new THREE.Vector2();
const smoothAim = new THREE.Vector3(0, 1.3, -4);
const keys = {};

const reticle = document.getElementById('reticle');
const reticleRing = document.getElementById('reticle-ring');
const lockPrompt = document.getElementById('lock-prompt');
const pinLayer = document.getElementById('pin-layer');
const pinSvg = document.getElementById('pin-svg');
const pinCards = document.getElementById('pin-cards');
const btTimerStrip = document.getElementById('bt-timer-strip');
const btBar = document.getElementById('bt-bar');
const btSec = document.getElementById('bt-sec');
const btInput = document.getElementById('bt-input');
let lastHoveredKey = '';
let pinShots = [];
let activePinIdx = -1;
const bulletHoles = [];
const holeGeo = new THREE.CircleGeometry(0.055, 8);
const holeRingGeo = new THREE.RingGeometry(0.055, 0.088, 8);
const holeCoreMat = new THREE.MeshBasicMaterial({ color: 0x090b10, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
const holeRingMat = new THREE.MeshBasicMaterial({ color: 0x4a5568, transparent: true, opacity: 0.72, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
const superFlash = document.getElementById('super-flash');
const calloutLayer = document.getElementById('callout-layer');
const calloutSvg = document.getElementById('callout-svg');
const calloutCards = document.getElementById('callout-cards');
const armedLayer = document.getElementById('armed-layer');
const statCycleK = document.getElementById('stat-cycle-k');
const statWave = document.getElementById('stat-wave');
const statKills = document.getElementById('stat-kills');
const statHp = document.getElementById('stat-hp');
const waveSub = document.getElementById('wave-sub');
const timeFill = document.getElementById('time-fill');
const timeLabel = document.getElementById('time-label');

function flashWord(txt, hex) {
  superFlash.textContent = txt;
  superFlash.style.color = hex || '#111216';
  superFlash.classList.add('show');
  setTimeout(() => superFlash.classList.remove('show'), 360);
}

function renderSlots(word, typed) {
  let html = '';
  for (let i = 0; i < word.length; i++) {
    html += (i < typed.length) ? `<span class="typed">${typed[i]}</span>` : '_';
  }
  btSlots.innerHTML = html;
}

function triggerZombieStagger(z) {
  if (!z || !z.stagAction || !z.walkAction) return;
  z.stagAction.reset().setEffectiveWeight(1).play();
  z.walkAction.crossFadeTo(z.stagAction, 0.06, false);
  setTimeout(() => {
    if (activeZombies.includes(z) && !z.dying && z.walkAction && z.stagAction) {
      z.walkAction.reset().setEffectiveWeight(1).play();
      z.stagAction.crossFadeTo(z.walkAction, 0.22, false);
    }
  }, 460);
}

function pickWeakpointsForZombie(count, usedFirstWords) {
  const n = Math.min(7, Math.max(1, count));
  // STRICT 1:1 VISUAL-WORD RULE: Only spawn words that have an exact 3D modeled prop + real Chinese meaning + IPA!
  const groups = SLOT_GROUPS.slice().sort(() => Math.random() - 0.5);
  const chosen = [];
  for (const grp of groups) {
    if (chosen.length >= n) break;
    const fresh = grp.filter((w) => !usedFirstWords.has(w.word));
    const pool = (fresh.length > 0) ? fresh : grp;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    chosen.push(pick);
    usedFirstWords.add(pick.word);
  }
  return chosen;
}

function getAllAliveWeakpoints() {
  const list = [];
  for (const z of activeZombies) {
    if (z.dying) continue;
    for (const wp of z.weakpoints) {
      if (!wp.shattered) list.push({ z, wp });
    }
  }
  // Sort by closest zombie Z first (highest threat first)
  list.sort((a, b) => b.z.root.position.z - a.z.root.position.z);
  return list;
}

function getWeakpointWorldPos(z, wp) {
  const v = new THREE.Vector3();
  if (wp.prop) wp.prop.getWorldPosition(v);
  else v.copy(z.root.position).add(new THREE.Vector3(0, wp.def.aimY, 0.14));
  return v;
}

function getBestAimedTarget() {
  const all = getAllAliveWeakpoints();
  if (all.length === 0) return null;
  raycaster.setFromCamera(pointerLocked ? new THREE.Vector2(0, 0) : mouseNdc, camera);
  let best = all[0];
  let bestScore = -999;
  for (const item of all) {
    const pos = getWeakpointWorldPos(item.z, item.wp);
    const dir = pos.clone().sub(camera.position).normalize();
    const dot = dir.dot(raycaster.ray.direction);
    // Prioritize crosshair alignment, with slight closeness tie-breaker
    const score = dot * 10 + item.z.root.position.z * 0.04;
    if (score > bestScore) { bestScore = score; best = item; }
  }
  return best;
}

function updateGauntletHud() {
  if (currentLevel && currentLevel.isOpenTown) {
    if (trainExamActive) {
      if (statCycleK) statCycleK.textContent = '终章列车 · 100词大考';
      if (statWave) statWave.textContent = `${trainExamKills} / ${TRAIN_EXAM_GOAL}`;
    } else {
      const zn = currentLevel.getZoneAt ? currentLevel.getZoneAt(baseCamPos.x, baseCamPos.z) : null;
      if (statCycleK) statCycleK.textContent = zn ? zn.name : '纯白城镇 · 街道';
      if (statWave) statWave.textContent = 'M 地图';
    }
    statKills.textContent = String(kills);
    return;
  }
  if (currentLevel && currentLevel.isTenCarTrain) {
    const alive = activeZombies.filter((z) => !z.dying).length;
    const carNum = trainCarIdx + 1;
    const statusTxt = alive > 0 ? `剩 ${alive} 只` : (carNum < currentLevel.numCars ? '前门已解锁 →' : '全部清空!');
    if (statCycleK) statCycleK.textContent = `第 ${carNum}/${currentLevel.numCars} 节 · ${statusTxt}`;
    if (statWave) statWave.textContent = `${carNum} / ${currentLevel.numCars}`;
    statKills.textContent = String(kills);
    return;
  }
  const wordsPerZ = Math.min(7, cycleNum);
  const alive = activeZombies.filter((z) => !z.dying).length;
  if (statCycleK) statCycleK.textContent = `CYCLE ${cycleNum} · ${wordsPerZ}词/只`;
  if (statWave) statWave.textContent = `${hordeCount} / 7`;
  statKills.textContent = String(kills);
  if (waveSub) waveSub.textContent = `第 ${cycleNum} 轮（每只 ${wordsPerZ} 词）· 本波 ${hordeCount} 只（剩 ${alive} 只）｜ 红=人体 · 金=服饰 · 蓝=器物`;
}

function spawnSingleZombieAt(xPos, zPos, wordsPerZ = 1, usedWords = new Set()) {
  if (!zombieCrystalTemplate) return null;
  const defs = pickWeakpointsForZombie(wordsPerZ, usedWords);
  const hasTie = defs.some((d) => d.id === 'tie');

  const root = new THREE.Group();
  const mesh = SkeletonUtils.clone(zombieCrystalTemplate);
  mesh.traverse((o) => {
    if (o.isMesh) {
      const mName = (o.material && o.material.name) ? o.material.name : '';
      const isTie = o.userData.isTieMesh || mName.includes('Ruby');
      o.userData.isTieMesh = isTie;
      o.material = (isTie && hasTie) ? matZombieTie : matZombieBody;
      o.frustumCulled = false;
    }
  });
  root.add(mesh);

  const weakpoints = defs.map((def) => {
    const info = buildCrystalWeakpointProp(def, mesh);
    return { def, prop: info.prop, targets: info.targets, shattered: false, armed: false };
  });

  const yPos = currentLevel.getFloorHeight(xPos, zPos, 0);
  root.position.set(xPos, yPos, zPos);
  scene.add(root);

  const mixer = new THREE.AnimationMixer(mesh);
  const walkClip = THREE.AnimationClip.findByName(zombieClips, 'ZombieWalk') || zombieClips[0];
  const stagClip = THREE.AnimationClip.findByName(zombieClips, 'ZombieStagger');
  const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
  const stagAction = stagClip ? mixer.clipAction(stagClip) : null;
  if (walkAction) {
    walkAction.timeScale = 0.96 + Math.random() * 0.24;
    walkAction.time = Math.random() * 1.6;
    walkAction.play();
  }
  if (stagAction) {
    stagAction.setLoop(THREE.LoopOnce, 1);
    stagAction.clampWhenFinished = false;
  }

  const zObj = {
    root, mesh, mixer, walkAction, stagAction,
    weakpoints,
    dying: false,
    phase: Math.random() * Math.PI * 2,
    speed: 0.78 + Math.random() * 0.24
  };
  activeZombies.push(zObj);
  return zObj;
}

// ==============================================================================
// M-KEY SWISS MINIMALIST TOWN MAP RENDERER
// ==============================================================================
const mapModal = document.getElementById('map-modal');
const mapCanvas = document.getElementById('town-map-canvas');
const mapZoneLbl = document.getElementById('map-zone-lbl');
let prevModeBeforeMap = 'PLAY';

function drawTownMap() {
  if (!mapCanvas || !currentLevel || !currentLevel.zones) return;
  const ctx = mapCanvas.getContext('2d');
  const W = mapCanvas.width, H = mapCanvas.height;
  ctx.clearRect(0, 0, W, H);

  const md = currentLevel.mapData;
  const bnd = (md && md.bounds) ? md.bounds : { minX: -48, maxX: 48, minZ: -60, maxZ: 60 };
  const padX = 6, padZ = 6;
  const minX = bnd.minX - padX, spanX = (bnd.maxX - bnd.minX) + padX * 2;
  const minZ = bnd.minZ - padZ, spanZ = (bnd.maxZ - bnd.minZ) + padZ * 2;
  const toX = (wx) => 22 + ((wx - minX) / spanX) * (W - 44);
  const toY = (wz) => 22 + ((wz - minZ) / spanZ) * (H - 44);

  ctx.fillStyle = '#f3f5f9';
  ctx.fillRect(0, 0, W, H);

  // Draw crimson "3D尸潮封锁边界" outer quarantine border
  ctx.strokeStyle = 'rgba(255,16,34,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(toX(bnd.minX), toY(bnd.minZ), toX(bnd.maxX) - toX(bnd.minX), toY(bnd.maxZ) - toY(bnd.minZ));

  // 1. Draw American Downtown Road Grid!
  if (md && md.roads) {
    for (const r of md.roads) {
      if (!r.pts || r.pts.length < 2) continue;
      ctx.strokeStyle = (r.type === 'primary') ? '#c4cfe0' : '#d6dfec';
      ctx.lineWidth = (r.type === 'primary') ? 16 : 11;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      r.pts.forEach(([x, z], i) => {
        if (i === 0) ctx.moveTo(toX(x), toY(z));
        else ctx.lineTo(toX(x), toY(z));
      });
      ctx.stroke();

      if (r.name) {
        const mid = r.pts[0];
        const end = r.pts[r.pts.length - 1];
        ctx.fillStyle = '#5c687c';
        ctx.font = 'bold 10px "Arial", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(r.name, toX((mid[0] + end[0]) * 0.5), toY((mid[1] + end[1]) * 0.5) - 6);
      }
    }
  }

  // 2. Draw 3D Architectural Building Footprints!
  if (md && md.buildings) {
    for (const b of md.buildings) {
      const bx = toX(b.x - b.w * 0.5), by = toY(b.z - b.d * 0.5);
      const bw = toX(b.x + b.w * 0.5) - bx, bh = toY(b.z + b.d * 0.5) - by;
      ctx.fillStyle = b.order ? '#ffffff' : '#e2e8f2';
      ctx.strokeStyle = b.order ? '#111216' : '#9aa6b8';
      ctx.lineWidth = b.order ? 2 : 1;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
    }
  }

  // 3. Draw ⑨ Final Sanctum Express Train block in solid crimson
  const trainZ = currentLevel.zones.find((z) => z.isTrain);
  if (trainZ) {
    const tx = toX(trainZ.cx), ty = toY(trainZ.cz);
    ctx.fillStyle = '#ff1022';
    ctx.fillRect(tx - 10, ty - 24, 20, 48);
  }

  // 4. Draw crisp RED GPS Walking Route (① -> ② -> ③ -> ④ -> ⑤ -> ⑥ -> ⑦ -> ⑧ -> ⑨)
  const mainZones = currentLevel.zones.filter((z) => z.main).sort((a, b) => a.order - b.order);
  ctx.save();
  ctx.strokeStyle = '#ff1022';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  mainZones.forEach((z, idx) => {
    const px = toX(z.cx), py = toY(z.cz);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();

  // 5. Draw crisp landmark labels
  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const z of mainZones) {
    const lx = toX(z.cx), ly = toY(z.cz);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(lx - 34, ly - 8, 68, 16);
    ctx.fillStyle = z.isTrain ? '#ff1022' : '#111216';
    ctx.fillText(z.name, lx, ly);
  }

  // 6. Draw live player position & facing arrow
  const px = toX(baseCamPos.x), py = toY(baseCamPos.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-yaw);
  ctx.fillStyle = '#00b8ff';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#111216'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();

  const curZn = currentLevel.getZoneAt ? currentLevel.getZoneAt(baseCamPos.x, baseCamPos.z) : null;
  if (mapZoneLbl) {
    mapZoneLbl.textContent = `新泽西 Red Bank 实测街区 · ${curZn ? curZn.name : 'Broad St.'} · 按 M 关闭`;
  }
}

function toggleMap(forceState = null) {
  if (!currentLevel || !currentLevel.isOpenTown) return;
  const open = (forceState !== null) ? forceState : (mode !== 'MAP');
  if (open) {
    if (mode === 'MAP') return;
    prevModeBeforeMap = (mode === 'PLAY' || mode === 'BULLET' || mode === 'DICT') ? mode : 'PLAY';
    mode = 'MAP';
    if (document.pointerLockElement) document.exitPointerLock();
    drawTownMap();
    if (mapModal) mapModal.classList.add('show');
  } else {
    if (mode !== 'MAP') return;
    mode = prevModeBeforeMap;
    if (mapModal) mapModal.classList.remove('show');
    if (mode === 'PLAY') requestLockSafe();
  }
}

function spawnWave() {
  if (!zombieCrystalTemplate) return;
  let spawnCount = hordeCount;
  let wordsPerZ = Math.min(7, cycleNum);
  let spawns = currentLevel.zombieSpawns || [{ x: 0, z: -8 }];

  if (currentLevel && currentLevel.isTenCarTrain) {
    // 10-Car Escalating Night Train: each carriage spawns ONCE when entered, never endlessly!
    if (trainCarSpawned.has(trainCarIdx)) return;
    spawnCount = trainCarIdx + 1;
    wordsPerZ = trainCarIdx < 3 ? 1 : (trainCarIdx < 6 ? 2 : (trainCarIdx < 9 ? 3 : 4));
    spawns = currentLevel.getSpawnsForCar(trainCarIdx);
    trainCarSpawned.add(trainCarIdx);
  }

  const usedFirstWords = new Set();
  for (let i = 0; i < spawnCount; i++) {
    const defs = pickWeakpointsForZombie(wordsPerZ, usedFirstWords);
    const hasTie = defs.some((d) => d.id === 'tie');

    const root = new THREE.Group();
    const mesh = SkeletonUtils.clone(zombieCrystalTemplate);
    mesh.traverse((o) => {
      if (o.isMesh) {
        const mName = (o.material && o.material.name) ? o.material.name : '';
        const isTie = o.userData.isTieMesh || mName.includes('Ruby');
        o.userData.isTieMesh = isTie;
        o.material = (isTie && hasTie) ? matZombieTie : matZombieBody;
        o.frustumCulled = false;
      }
    });
    root.add(mesh);

    const weakpoints = defs.map((def) => {
      const info = buildCrystalWeakpointProp(def, mesh);
      return { def, prop: info.prop, targets: info.targets, shattered: false, armed: false };
    });

    const sp = spawns[i % spawns.length];
    const xPos = sp.x + (Math.random() - 0.5) * 0.45;
    const zPos = sp.z + (Math.random() - 0.5) * 0.65;
    const yPos = currentLevel.getFloorHeight(xPos, zPos, 0);
    root.position.set(xPos, yPos, zPos);
    if (wordsPerZ >= 3 && i === hordeCount - 1) root.scale.setScalar(1.09);
    scene.add(root);

    const mixer = new THREE.AnimationMixer(mesh);
    const walkClip = THREE.AnimationClip.findByName(zombieClips, 'ZombieWalk') || zombieClips[0];
    const stagClip = THREE.AnimationClip.findByName(zombieClips, 'ZombieStagger');
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const stagAction = stagClip ? mixer.clipAction(stagClip) : null;
    if (walkAction) {
      walkAction.timeScale = 0.95 + Math.random() * 0.25 + (cycleNum - 1) * 0.05;
      walkAction.time = Math.random() * 1.6;
      walkAction.play();
    }
    if (stagAction) {
      stagAction.setLoop(THREE.LoopOnce, 1);
      stagAction.clampWhenFinished = false;
    }

    activeZombies.push({
      root, mesh, mixer, walkAction, stagAction,
      weakpoints,
      dying: false,
      phase: Math.random() * Math.PI * 2,
      speed: 0.72 + Math.random() * 0.18 + Math.min(0.45, (cycleNum - 1) * 0.08)
    });
  }

  updateGauntletHud();
}

function advanceWaveIfCleared() {
  if (currentLevel && currentLevel.isOpenTown) {
    if (trainExamActive) {
      trainExamKills++;
      updateGauntletHud();
      if (trainExamKills >= TRAIN_EXAM_GOAL) {
        mode = 'VICTORY';
        if (document.pointerLockElement) document.exitPointerLock();
        flashWord('STAGE 1 CLEARED · 100/100', '#00b8ff');
      }
      return;
    }
    updateGauntletHud();
    return;
  }

  const remaining = activeZombies.filter((z) => !z.dying).length;
  updateGauntletHud();
  if (remaining > 0) return;

  if (currentLevel && currentLevel.isTenCarTrain) {
    if (trainCarIdx >= currentLevel.numCars - 1) {
      mode = 'VICTORY';
      if (document.pointerLockElement) document.exitPointerLock();
      flashWord('10 节列车全部净化 · 通关!', '#00d66b');
    } else {
      currentLevel.unlockCarGate(trainCarIdx);
      hp = Math.min(5, hp + 1);
      statHp.textContent = String(hp);
      flashWord(`第 ${trainCarIdx + 1} 节清空 · 前门解锁 →`, '#00d66b');
    }
    updateGauntletHud();
    return;
  }

  if (hordeCount < 7) {
    hordeCount++;
    spawnDelay = 0.95;
  } else {
    cycleNum++;
    hordeCount = 1;
    hp = Math.min(5, hp + 1);
    statHp.textContent = String(hp);
    const nextWords = Math.min(7, cycleNum);
    flashWord(`CYCLE ${cycleNum} · ${nextWords}词/只`, '#00b8ff');
    spawnDelay = 1.45;
  }
}

// Exact 3D Raycast against ONLY actual colored weakpoint meshes & destructible props (ZERO auto-aim magnet!)
function raycastColoredTarget(ndc) {
  raycaster.setFromCamera(ndc, camera);
  let bestHit = null;

  // 1. Exact 3D mesh raycast against all alive zombie colored weakpoint meshes
  for (const z of activeZombies) {
    if (z.dying) continue;
    for (const wp of z.weakpoints) {
      if (wp.shattered) continue;
      let meshesToTest = [];
      if (wp.def.id === 'tie') {
        z.mesh.traverse((o) => { if (o.isMesh && o.userData.isTieMesh) meshesToTest.push(o); });
      } else if (wp.targets) {
        meshesToTest = wp.targets;
      }
      if (meshesToTest.length === 0) continue;
      const hits = raycaster.intersectObjects(meshesToTest, true);
      if (hits.length > 0) {
        const h = hits[0];
        if ((!bestHit || h.distance < bestHit.distance) && hasLineOfSight(h.point)) {
          bestHit = {
            kind: 'zombie', z, wp, def: wp.def,
            worldPos: h.point.clone(),
            normal: camera.position.clone().sub(h.point).normalize(),
            distance: h.distance
          };
        }
      }
    }
  }

  // 1B. Razor-tight 18px micro-tolerance ONLY for tiny/skinned colored parts (eye/watch/tie/key) — NEVER steals head->waist!
  if (!bestHit) {
    const w = window.innerWidth, h = window.innerHeight;
    const cx = (ndc.x * 0.5 + 0.5) * w;
    const cy = (-ndc.y * 0.5 + 0.5) * h;
    let bestPx = 18;
    for (const z of activeZombies) {
      if (z.dying) continue;
      for (const wp of z.weakpoints) {
        if (wp.shattered) continue;
        const pos = getWeakpointWorldPos(z, wp);
        const p = pos.clone().project(camera);
        if (p.z >= 1.0) continue;
        const sx = (p.x * 0.5 + 0.5) * w;
        const sy = (-p.y * 0.5 + 0.5) * h;
        const d = Math.hypot(sx - cx, sy - cy);
        if (d < bestPx && hasLineOfSight(pos)) {
          bestPx = d;
          bestHit = {
            kind: 'zombie', z, wp, def: wp.def,
            worldPos: pos,
            normal: camera.position.clone().sub(pos).normalize(),
            distance: pos.distanceTo(camera.position)
          };
        }
      }
    }
  }

  // 2. Check intact destructible scene props (doors / beds / lamps) — exact 3D mesh intersection!
  if (currentLevel && currentLevel.destructibles) {
    for (const d of currentLevel.destructibles) {
      if (d.broken) continue;
      const hits = raycaster.intersectObjects(d.meshes, true);
      if (hits.length > 0) {
        const h = hits[0];
        if (h.distance <= 16.0 && (!bestHit || h.distance < bestHit.distance) && hasLineOfSight(h.point, d.meshes)) {
          bestHit = {
            kind: 'prop', propObj: d, def: d,
            worldPos: h.point.clone(),
            normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize() : camera.position.clone().sub(h.point).normalize(),
            distance: h.distance
          };
        }
      }
    }
  }

  return bestHit;
}

function getAimedVisibleTarget() {
  const ndc = pointerLocked ? new THREE.Vector2(0, 0) : mouseNdc;
  return raycastColoredTarget(ndc);
}

function spawnBulletHole(worldPos, normal) {
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(holeGeo, holeCoreMat), new THREE.Mesh(holeRingGeo, holeRingMat));
  const n = (normal && normal.lengthSq() > 0.01) ? normal.clone().normalize() : camera.position.clone().sub(worldPos).normalize();
  grp.position.copy(worldPos).addScaledVector(n, 0.015);
  grp.lookAt(grp.position.clone().add(n));
  scene.add(grp);
  bulletHoles.push(grp);
  if (bulletHoles.length > 48) {
    const old = bulletHoles.shift();
    scene.remove(old);
  }
}

function fireMundaneBullet(targetPos, normal) {
  recoil = 0.24;
  actionEnergy = 0.85;
  muzzleFlashRem = 0.055;
  muzzleFlashGroup.visible = true;
  muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
  muzzleLight.intensity = 3.2;

  const muzzleWorld = new THREE.Vector3();
  muzzleFlashGroup.getWorldPosition(muzzleWorld);
  audio.playWrongKey();

  // Thin dark lead bullet leaving a persistent black bullet hole + sparks!
  spawnHolyBullet(muzzleWorld, targetPos, 0x222834, () => {
    spawnBulletHole(targetPos, normal);
    // Tiny dark spark chips on impact
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(triGeo, matObsidian);
      m.position.copy(targetPos);
      m.scale.setScalar(0.22 + Math.random() * 0.25);
      scene.add(m);
      shards.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 3.2, 0.8 + Math.random() * 2.0, (Math.random() - 0.5) * 3.2),
        rot: new THREE.Vector3(8, 8, 8),
        isPage: false, age: 0, life: 0.75
      });
    }
  });
}

function setActivePin(idx) {
  activePinIdx = idx;
  pinShots.forEach((p, i) => {
    p.boxEl.classList.toggle('active', i === activePinIdx);
  });
}

function updatePinTextDisplay(pin) {
  pin.textEl.textContent = pin.text;
  pin.textEl.classList.toggle('empty', pin.text.length === 0);
}

function updatePinGeometries() {
  if (mode !== 'BULLET' || pinShots.length === 0) return;
  const w = window.innerWidth, h = window.innerHeight;
  for (const pin of pinShots) {
    const wp = (pin.kind === 'zombie' && pin.z && !pin.z.dying)
      ? getWeakpointWorldPos(pin.z, pin.wp)
      : pin.worldPos;
    const p = wp.clone().project(camera);
    if (p.z > 1) {
      pin.boxEl.style.display = 'none';
      pin.lineEl.style.display = 'none';
      pin.ringEl.style.display = 'none';
      continue;
    }
    pin.boxEl.style.display = 'flex';
    pin.lineEl.style.display = '';
    pin.ringEl.style.display = '';
    const x0 = Math.max(40, Math.min(w - 40, (p.x * 0.5 + 0.5) * w));
    const y0 = Math.max(60, Math.min(h - 70, (-p.y * 0.5 + 0.5) * h));

    const goRight = (x0 < w * 0.68);
    const bx = goRight ? Math.min(w - 170, x0 + 48) : Math.max(24, x0 - 180);
    const by = Math.max(55, Math.min(h - 85, y0 - 26 + pin.offsetY));

    const vx = bx - x0, vy = by - y0;
    const vl = Math.max(1, Math.hypot(vx, vy));
    const sx = x0 + (vx / vl) * 11;
    const sy = y0 + (vy / vl) * 11;

    pin.ringEl.setAttribute('cx', String(x0));
    pin.ringEl.setAttribute('cy', String(y0));
    pin.lineEl.setAttribute('points', `${sx},${sy} ${goRight ? bx : bx + 130},${by}`);
    pin.boxEl.style.left = `${bx}px`;
    pin.boxEl.style.top = `${by}px`;
  }
}

function clearAllPins() {
  pinShots = [];
  activePinIdx = -1;
  if (pinSvg) pinSvg.innerHTML = '';
  if (pinCards) pinCards.innerHTML = '';
  if (pinLayer) pinLayer.classList.remove('show');
  if (btTimerStrip) btTimerStrip.classList.remove('show');
}

function addPinAtScreenPoint(clientX, clientY) {
  const w = window.innerWidth, h = window.innerHeight;
  const sx = pointerLocked ? w * 0.5 : clientX;
  const sy = pointerLocked ? h * 0.5 : clientY;
  const ndc = new THREE.Vector2((sx / w) * 2 - 1, -(sy / h) * 2 + 1);

  // 1. Exact 3D mesh raycast: ONLY locks onto a colored weakpoint if the pointer ACTUALLY touches its colored mesh!
  let hitKind = 'wall', hitZ = null, hitWp = null, hitProp = null;
  let hitWorld = null, hitNormal = null;

  const exactColorHit = raycastColoredTarget(ndc);
  if (exactColorHit) {
    hitKind = exactColorHit.kind;
    hitZ = exactColorHit.z || null;
    hitWp = exactColorHit.wp || null;
    hitProp = exactColorHit.propObj || null;
    hitWorld = exactColorHit.worldPos.clone();
    hitNormal = exactColorHit.normal.clone();
  } else {
    // 2. Raycast against obsidian zombie bodies + level geometry so clicking a black head/wall pins THAT EXACT 3D point!
    raycaster.setFromCamera(ndc, camera);
    const bodyRoots = activeZombies.filter((z) => !z.dying).map((z) => z.root);
    const allSolids = [currentLevel.group, ...bodyRoots];
    const hits = raycaster.intersectObjects(allSolids, true);
    const solid = hits.find((hit) => hit.object.visible && (!hit.object.material || !hit.object.material.transparent));
    if (solid) {
      hitWorld = solid.point.clone();
      hitNormal = solid.face ? solid.face.normal.clone().transformDirection(solid.object.matrixWorld).normalize() : camera.position.clone().sub(hitWorld).normalize();
    } else {
      hitWorld = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 12.0);
      hitNormal = raycaster.ray.direction.clone().negate();
    }
  }

  // Enter shared 5.0s Bullet Time on the VERY FIRST pin!
  if (mode === 'PLAY') {
    mode = 'BULLET';
    btDur = 5.0;
    btRem = btDur;
    audio.setBulletTime(true);
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.add('in-bt');
    if (pinLayer) pinLayer.classList.add('show');
    if (btTimerStrip) btTimerStrip.classList.add('show');
  }

  audio.playCylinderClick(pinShots.length);
  const svgNS = 'http://www.w3.org/2000/svg';
  const pinCol = (hitKind === 'zombie' && hitWp) ? hitWp.def.hex : (hitKind === 'prop' && hitProp) ? hitProp.hex : '#3a4150';
  const ringEl = document.createElementNS(svgNS, 'circle');
  ringEl.setAttribute('r', '11');
  ringEl.setAttribute('fill', 'none');
  ringEl.setAttribute('stroke', pinCol);
  ringEl.setAttribute('stroke-width', (hitKind === 'wall') ? '1.6' : '2.4');

  const lineEl = document.createElementNS(svgNS, 'polyline');
  lineEl.setAttribute('fill', 'none');
  lineEl.setAttribute('stroke', (hitKind === 'wall') ? 'rgba(58,65,80,0.45)' : pinCol);
  lineEl.setAttribute('stroke-width', '1.6');
  pinSvg.appendChild(ringEl);
  pinSvg.appendChild(lineEl);

  const idx = pinShots.length;
  const boxEl = document.createElement('div');
  boxEl.className = 'pin-box';
  boxEl.innerHTML = `<span class="pin-idx">${idx + 1}</span><span class="pin-text empty"></span>`;
  boxEl.addEventListener('mousedown', (ev) => {
    if (ev.button === 0) {
      ev.stopPropagation();
      setActivePin(idx);
    }
  });
  pinCards.appendChild(boxEl);

  const pin = {
    kind: hitKind, z: hitZ, wp: hitWp, propObj: hitProp,
    worldPos: hitWorld, normal: hitNormal,
    text: '', confirmed: false,
    offsetY: ((idx % 3) - 1) * 34,
    boxEl, textEl: boxEl.querySelector('.pin-text'),
    lineEl, ringEl
  };
  pinShots.push(pin);
  // Keep focus on the FIRST box (#1) while rapidly clicking #2, #3..#7! Only auto-select on the very first pin.
  if (activePinIdx < 0) setActivePin(0);
  else setActivePin(activePinIdx);
  updatePinGeometries();
}

function resolveAllPinnedShots() {
  const queue = pinShots.slice();
  exitBulletTime();
  if (queue.length === 0) return;

  // Rapid-fire every pinned bullet in order: matching word = Holy Crystal Kill; wrong/empty/wall = Lead Bullet Hole!
  queue.forEach((pin, i) => {
    setTimeout(() => {
      const typed = pin.text.trim().toLowerCase();
      if (pin.kind === 'zombie' && pin.z && !pin.z.dying && pin.wp && !pin.wp.shattered) {
        if (typed === pin.wp.def.word.toLowerCase()) {
          shootWeakpoint(pin.z, pin.wp, true);
        } else {
          fireMundaneBullet(getWeakpointWorldPos(pin.z, pin.wp), pin.normal);
        }
      } else if (pin.kind === 'prop' && pin.propObj && !pin.propObj.broken) {
        if (typed === pin.propObj.word.toLowerCase()) {
          shootDestructibleProp(pin.propObj, true);
        } else {
          fireMundaneBullet(pin.worldPos, pin.normal);
        }
      } else {
        fireMundaneBullet(pin.worldPos, pin.normal);
      }
    }, i * 115);
  });
}

function renderWordHtml(word, typedLen) {
  let html = '';
  for (let i = 0; i < word.length; i++) {
    html += (i < typedLen) ? `<span class="c-typed">${word[i]}</span>` : word[i];
  }
  return html;
}

function hasLineOfSight(worldPos, ignoreMeshes = null) {
  const origin = camera.position;
  const dir = worldPos.clone().sub(origin);
  const dist = dir.length();
  if (dist < 0.25) return true;
  losRaycaster.set(origin, dir.normalize());
  losRaycaster.near = 0.15;
  losRaycaster.far = dist - 0.28;
  const hits = losRaycaster.intersectObject(currentLevel.group, true);
  for (const h of hits) {
    if (!h.object.visible) continue;
    // Ignore translucent glass railings/windows & the target prop's own meshes
    if (h.object.material && h.object.material.transparent) continue;
    if (ignoreMeshes && ignoreMeshes.includes(h.object)) continue;
    return false; // Blocked by solid wall, floor, stair, pillar, or pew!
  }
  return true;
}

function isInFrontOfCamera(worldPos, maxDist = 28, ignoreMeshes = null) {
  const camFwd = new THREE.Vector3();
  camera.getWorldDirection(camFwd);
  const toPos = worldPos.clone().sub(camera.position);
  const dist = toPos.length();
  if (dist < 0.25 || dist > maxDist) return false;
  if (camFwd.dot(toPos.normalize()) < 0.34) return false;
  const p = worldPos.clone().project(camera);
  if (!(p.z < 1.0 && Math.abs(p.x) <= 0.96 && Math.abs(p.y) <= 0.96)) return false;
  // Real 3D Line-of-Sight occlusion check!
  return hasLineOfSight(worldPos, ignoreMeshes);
}

function getVisibleFrontTargets() {
  const list = [];
  // 1. Only alive zombie weakpoints with UNOBSTRUCTED 3D line-of-sight!
  for (const item of getAllAliveWeakpoints()) {
    const pos = getWeakpointWorldPos(item.z, item.wp);
    if (isInFrontOfCamera(pos, 26)) {
      list.push({ kind: 'zombie', z: item.z, wp: item.wp, def: item.wp.def, worldPos: pos });
    }
  }
  // 2. Up to 3 closest intact destructible scene props with UNOBSTRUCTED 3D line-of-sight!
  if (currentLevel && currentLevel.destructibles) {
    const props = [];
    for (const d of currentLevel.destructibles) {
      if (d.broken) continue;
      if (isInFrontOfCamera(d.worldPos, 15.5, d.meshes)) {
        props.push({ dist: d.worldPos.distanceTo(camera.position), d });
      }
    }
    props.sort((a, b) => a.dist - b.dist);
    for (const { d } of props.slice(0, 3)) {
      list.push({ kind: 'prop', propObj: d, def: d, worldPos: d.worldPos.clone() });
    }
  }
  return list;
}

function restoreDestructibleMaterials() {
  if (!currentLevel || !currentLevel.destructibles) return;
  for (const d of currentLevel.destructibles) {
    if (d._savedMats) {
      d.meshes.forEach((m, i) => { if (d._savedMats[i]) m.material = d._savedMats[i]; });
      d._savedMats = null;
    }
  }
}

function shootDestructibleProp(d, keepBulletTime = false) {
  if (!d || d.broken) return;
  d.broken = true;
  if (keepBulletTime && mode === 'BULLET') {
    typedStr = '';
    const nextVis = getVisibleFrontTargets()[0];
    if (nextVis) { btTarget = nextVis; renderSlots(nextVis.def.word, ''); }
    else exitBulletTime();
  } else {
    exitBulletTime();
  }

  const wpWorld = d.worldPos.clone();
  smoothAim.copy(wpWorld);
  weaponRig.lookAt(smoothAim);

  recoil = 0.38;
  flashAmt = 0.72;
  actionEnergy = 1.0;
  muzzleFlashRem = 0.085;
  muzzleFlashGroup.visible = true;
  muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
  muzzleLight.intensity = 6.0;

  const muzzleWorld = new THREE.Vector3();
  muzzleFlashGroup.getWorldPosition(muzzleWorld);

  audio.playPurificationShot(false);
  flashWord(d.word.toUpperCase(), d.hex);

  spawnHolyBullet(muzzleWorld, wpWorld, d.color, () => {
    hitstop = 0.045;
    flashAmt = 0.85;
    d.mesh.visible = false;
    triggerWeakpointShatter(wpWorld, d.color);
    // Shockwave from shattering door/lamp/bed staggers any nearby zombies!
    for (const z of activeZombies) {
      if (!z.dying && z.root.position.distanceTo(wpWorld) < 5.0) {
        triggerZombieStagger(z);
      }
    }
  });
}

function buildDeadEyeCallouts() {
  calloutSvg.innerHTML = '';
  calloutCards.innerHTML = '';
  deadEyeItems = [];
  deadEyeQueue = [];

  const all = getVisibleFrontTargets();
  const svgNS = 'http://www.w3.org/2000/svg';

  for (const entry of all) {
    const def = entry.def;
    const hex = def.hex || '#00b8ff';

    // Temporarily light up in-front destructible scene props (door/bed/lamp) in vivid ice-blue!
    if (entry.kind === 'prop' && entry.propObj && !entry.propObj._savedMats) {
      entry.propObj._savedMats = entry.propObj.meshes.map((m) => m.material);
      entry.propObj.meshes.forEach((m) => { m.material = matDestructGlow; });
    }

    const lineEl = document.createElementNS(svgNS, 'polyline');
    lineEl.setAttribute('fill', 'none');
    lineEl.setAttribute('stroke', 'rgba(255,255,255,0.58)');
    lineEl.setAttribute('stroke-width', '1.8');

    const nodeEl = document.createElementNS(svgNS, 'polygon');
    nodeEl.setAttribute('fill', hex);

    const ringEl = document.createElementNS(svgNS, 'circle');
    ringEl.setAttribute('r', '16');
    ringEl.setAttribute('fill', 'none');
    ringEl.setAttribute('stroke', hex);
    ringEl.setAttribute('stroke-width', '1.6');
    ringEl.setAttribute('stroke-dasharray', '4 3');

    calloutSvg.appendChild(lineEl);
    calloutSvg.appendChild(ringEl);
    calloutSvg.appendChild(nodeEl);

    const cardEl = document.createElement('div');
    cardEl.className = 'co-card';
    cardEl.style.setProperty('--accent', hex);
    cardEl.innerHTML = `
      <div class="co-word">${def.word}<span class="co-badge">✓ ARMED</span></div>
      <div class="co-meta">
        <span class="co-ph">${def.phonetic}</span>
        <span>${def.cn}</span>
      </div>
    `;
    calloutCards.appendChild(cardEl);

    deadEyeItems.push({
      kind: entry.kind,
      z: entry.z || null,
      wp: entry.wp || null,
      propObj: entry.propObj || null,
      def,
      locked: false,
      cardEl,
      wordEl: cardEl.querySelector('.co-word'),
      lineEl, nodeEl, ringEl
    });
  }
  updateCalloutGeometry();
  updateDeadEyeHighlights();
}

function updateDeadEyeHighlights() {
  for (const item of deadEyeItems) {
    const w = item.def.word.toLowerCase();
    if (item.locked) {
      item.cardEl.classList.add('locked');
      item.cardEl.classList.remove('active');
      item.wordEl.innerHTML = `${renderWordHtml(w, w.length)}<span class="co-badge">✓ ARMED</span>`;
      item.lineEl.setAttribute('stroke', item.def.hex);
      item.lineEl.setAttribute('stroke-width', '2.5');
      item.ringEl.setAttribute('stroke-dasharray', 'none');
    } else if (typedStr.length > 0 && w.startsWith(typedStr)) {
      item.cardEl.classList.add('active');
      item.wordEl.innerHTML = `${renderWordHtml(w, typedStr.length)}<span class="co-badge">✓ ARMED</span>`;
      item.lineEl.setAttribute('stroke', item.def.hex);
      item.lineEl.setAttribute('stroke-width', '2.2');
    } else {
      item.cardEl.classList.remove('active');
      item.wordEl.innerHTML = `${w}<span class="co-badge">✓ ARMED</span>`;
      item.lineEl.setAttribute('stroke', 'rgba(255,255,255,0.48)');
      item.lineEl.setAttribute('stroke-width', '1.6');
    }
  }
}

function updateCalloutGeometry() {
  if (mode !== 'DICT' || deadEyeItems.length === 0) return;
  const w = window.innerWidth, h = window.innerHeight;

  const projected = deadEyeItems.map((item, idx) => {
    const pos = (item.kind === 'prop') ? item.propObj.worldPos : getWeakpointWorldPos(item.z, item.wp);
    const p = pos.clone().project(camera);
    const x0 = Math.max(70, Math.min(w - 70, (p.x * 0.5 + 0.5) * w));
    const y0 = Math.max(95, Math.min(h - 110, (-p.y * 0.5 + 0.5) * h));
    return { item, idx, x0, y0 };
  });

  // Sort by x0 then alternate / split left & right evenly when clustered in center
  projected.sort((a, b) => a.x0 - b.x0);
  const leftSide = [], rightSide = [];
  projected.forEach((pt, i) => {
    if (projected.length === 1) { rightSide.push(pt); return; }
    if (i < Math.floor(projected.length / 2)) leftSide.push(pt);
    else rightSide.push(pt);
  });

  function layoutSide(list, goRight) {
    list.sort((a, b) => a.y0 - b.y0);
    const gap = Math.min(104, Math.max(74, (h - 220) / Math.max(1, list.length)));
    let prevY = 120 - gap;
    const anchorX = goRight ? Math.min(w - 290, w * 0.64) : Math.max(290, w * 0.36);
    const lineEnd = goRight ? Math.min(w - 34, anchorX + 240) : Math.max(34, anchorX - 240);

    for (const pt of list) {
      const idealY = Math.max(135, Math.min(h - 120, pt.y0 - 26));
      const y1 = Math.min(h - 110, Math.max(prevY + gap, idealY));
      prevY = y1;

      const { item, x0, y0 } = pt;
      // Start leader line cleanly on the OUTER RIM of the dashed ring (r=16), never piercing the glowing weakpoint!
      const vx = anchorX - x0, vy = y1 - y0;
      const vLen = Math.max(1, Math.hypot(vx, vy));
      const sx = x0 + (vx / vLen) * 16;
      const sy = y0 + (vy / vLen) * 16;

      item.lineEl.setAttribute('points', `${sx},${sy} ${anchorX},${y1} ${lineEnd},${y1}`);

      const r = 3.5;
      item.nodeEl.setAttribute('points', `${sx},${sy - r} ${sx + r},${sy} ${sx},${sy + r} ${sx - r},${sy}`);
      item.ringEl.setAttribute('cx', String(x0));
      item.ringEl.setAttribute('cy', String(y0));

      item.cardEl.style.left = `${goRight ? anchorX + 6 : lineEnd}px`;
      item.cardEl.style.top = `${y1 - 2}px`;
      item.cardEl.style.textAlign = goRight ? 'left' : 'right';
    }
  }

  layoutSide(leftSide, false);
  layoutSide(rightSide, true);
}

const armedPool = [];
function updateArmedMarkers() {
  if (!armedLayer) return;
  const armedList = (mode === 'PLAY')
    ? getAllAliveWeakpoints().filter((it) => it.wp.armed).sort((a, b) => (a.wp.armOrder || 0) - (b.wp.armOrder || 0))
    : [];

  const w = window.innerWidth, h = window.innerHeight;
  for (let i = 0; i < Math.max(armedPool.length, armedList.length); i++) {
    if (i >= armedList.length) {
      if (armedPool[i]) armedPool[i].style.display = 'none';
      continue;
    }
    let el = armedPool[i];
    if (!el) {
      el = document.createElement('div');
      el.className = 'armed-marker';
      el.innerHTML = '<span>1</span>';
      armedLayer.appendChild(el);
      armedPool.push(el);
    }
    const { z, wp } = armedList[i];
    const pos = getWeakpointWorldPos(z, wp);
    const p = pos.clone().project(camera);
    if (p.z > 1) { el.style.display = 'none'; continue; }
    const x = (p.x * 0.5 + 0.5) * w;
    const y = (-p.y * 0.5 + 0.5) * h;
    el.style.display = 'flex';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--accent', wp.def.hex);
    el.firstChild.textContent = String(i + 1);
  }
}

function fireMissShot() {
  recoil = 0.28;
  actionEnergy = 0.85;
  muzzleFlashRem = 0.065;
  muzzleFlashGroup.visible = true;
  muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
  muzzleLight.intensity = 4.5;
  audio.playWrongKey();
  const muzzleWorld = new THREE.Vector3();
  muzzleFlashGroup.getWorldPosition(muzzleWorld);
  raycaster.setFromCamera(pointerLocked ? new THREE.Vector2(0, 0) : mouseNdc, camera);
  const missPt = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 14.0);
  spawnHolyBullet(muzzleWorld, missPt, 0x00c8ff, null);
}

function tryShootArmedAtCursor(clickX, clickY) {
  const armedList = getAllAliveWeakpoints().filter((it) => it.wp.armed);
  if (armedList.length === 0) return false; // No armed targets -> let normal LMB Bullet Time run

  const w = window.innerWidth, h = window.innerHeight;
  const cx = pointerLocked ? w * 0.5 : clickX;
  const cy = pointerLocked ? h * 0.5 : clickY;

  let best = null, bestDist = 130; // generous, crisp FPS hitbox aligned with visible reticle!
  for (const item of armedList) {
    const pos = getWeakpointWorldPos(item.z, item.wp);
    const p = pos.clone().project(camera);
    if (p.z > 1) continue;
    const sx = (p.x * 0.5 + 0.5) * w;
    const sy = (-p.y * 0.5 + 0.5) * h;
    const d = Math.hypot(sx - cx, sy - cy);
    if (d < bestDist) { bestDist = d; best = item; }
  }

  if (best) {
    shootWeakpoint(best.z, best.wp, true);
  } else {
    fireMissShot();
  }
  return true;
}

function finishArmingAndLightsOn() {
  const armedCount = getAllAliveWeakpoints().filter((it) => it.wp.armed).length;
  exitBulletTime();
  if (armedCount > 0) flashWord(`ARMED ×${armedCount}`, '#00b8ff');
}

function requestLockSafe() {
  try {
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock?.()?.catch?.(() => {});
    }
  } catch (_) {}
}

function exitBulletTime() {
  mode = 'PLAY';
  btTarget = null;
  dictFromBullet = false;
  typedStr = '';
  clearAllPins();
  deadEyeItems = [];
  deadEyeQueue = [];
  restoreDestructibleMaterials();
  postBtRamp = 0.12;
  audio.setBulletTime(false);
  document.body.classList.remove('in-bt');
  document.body.classList.remove('in-vision');
  calloutLayer.classList.remove('show');
  btInput.blur();
  requestLockSafe();
}

function exitDictOnly() {
  // If we entered Truth-Glasses from Left-Click multi-pin Bullet Time and 5s time remains, return to BULLET pins!
  if (dictFromBullet && btRem > 0 && pinShots.length > 0) {
    dictFromBullet = false;
    mode = 'BULLET';
    typedStr = '';
    deadEyeItems = [];
    deadEyeQueue = [];
    restoreDestructibleMaterials();
    document.body.classList.remove('in-vision');
    calloutLayer.classList.remove('show');
    if (pinLayer) pinLayer.classList.add('show');
    if (btTimerStrip) btTimerStrip.classList.add('show');
    updatePinGeometries();
    return;
  }
  exitBulletTime();
}

function openDict(fromBullet = false) {
  dictFromBullet = !!fromBullet;
  mode = 'DICT';
  typedStr = '';
  audio.setBulletTime(true);
  audio.playCylinderClick(0);
  if (document.pointerLockElement) document.exitPointerLock();
  if (pinLayer) pinLayer.classList.remove('show');
  if (btTimerStrip) btTimerStrip.classList.remove('show');
  document.body.classList.add('in-bt');
  document.body.classList.add('in-vision');

  btInput.value = '';
  calloutLayer.classList.add('show');
  buildDeadEyeCallouts();
}

function shootWeakpoint(z, wp, keepBulletTime = false) {
  if (!z || z.dying || !wp || wp.shattered) return;
  wp.shattered = true;
  const remainingWps = z.weakpoints.filter((w) => !w.shattered).length;
  const isFinalKill = (remainingWps === 0);
  if (isFinalKill) z.dying = true;

  if (keepBulletTime && mode === 'BULLET') {
    // Stay in the SAME shared 5-second Bullet Time (never reset btRem!) and auto-pick next visible target!
    typedStr = '';
    const nextVisible = getVisibleFrontTargets()[0];
    if (nextVisible) {
      btTarget = nextVisible;
      renderSlots(nextVisible.def.word, '');
    } else {
      exitBulletTime();
    }
  } else if (!keepBulletTime) {
    exitBulletTime();
  }

  // Snap weapon toward the exact weakpoint being shot
  const wpWorld = getWeakpointWorldPos(z, wp);
  smoothAim.copy(wpWorld);
  weaponRig.lookAt(smoothAim);

  recoil = 0.42;
  flashAmt = 0.78;
  actionEnergy = 1.0;
  muzzleFlashRem = 0.095;
  muzzleFlashGroup.visible = true;
  muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
  muzzleLight.intensity = 6.5;

  const muzzleWorld = new THREE.Vector3();
  muzzleFlashGroup.getWorldPosition(muzzleWorld);

  audio.playPurificationShot(isFinalKill && z.weakpoints.length >= 2);
  flashWord(wp.def.word.toUpperCase(), wp.def.hex);

  spawnHolyBullet(muzzleWorld, wpWorld, wp.def.color, () => {
    hitstop = 0.05;
    flashAmt = 0.92;
    for (const t of wp.targets) t.visible = false;
    if (wp.def.id === 'tie') {
      z.mesh.traverse((o) => { if (o.isMesh && o.userData.isTieMesh) o.material = matZombieBody; });
    }
    triggerWeakpointShatter(wpWorld, wp.def.color);
    triggerZombieStagger(z);

    if (isFinalKill) {
      setTimeout(() => {
        const bodyPos = z.root.position.clone();
        triggerBodyShatter(bodyPos, wp.def.color);
        scene.remove(z.root);
        const idx = activeZombies.indexOf(z);
        if (idx !== -1) activeZombies.splice(idx, 1);
        kills++;
        advanceWaveIfCleared();
      }, 175);
    } else {
      // Multi-word zombie still has remaining colored weakpoints! Push back slightly on part shatter!
      z.root.position.z = Math.max(-14, z.root.position.z - 0.85);
    }
  });
}

function handleTypedChar(ch) {
  const next = typedStr + ch;
  if (mode === 'DICT') {
    const unlocked = deadEyeItems.filter((it) => !it.locked && ((it.kind === 'prop' && !it.propObj.broken) || (it.kind === 'zombie' && !it.z.dying && !it.wp.shattered)));
    const matches = unlocked.filter((it) => it.def.word.toLowerCase().startsWith(next));
    if (matches.length > 0) {
      typedStr = next;
      audio.playCylinderClick(typedStr.length);
      const exact = matches.find((it) => it.def.word.toLowerCase() === typedStr);
      if (exact) {
        const returnToBt = (dictFromBullet && btRem > 0);
        if (exact.kind === 'prop') shootDestructibleProp(exact.propObj, returnToBt);
        else shootWeakpoint(exact.z, exact.wp, returnToBt);
        if (returnToBt) exitDictOnly();
      } else {
        updateDeadEyeHighlights();
      }
    } else {
      audio.playWrongKey();
    }
    return;
  }

  if (mode === 'BULLET') {
    // Free typing into whichever pin box is currently active — ZERO letter blocking!
    if (activePinIdx >= 0 && pinShots[activePinIdx]) {
      const pin = pinShots[activePinIdx];
      if (pin.text.length < 14) {
        pin.text += ch;
        audio.playCylinderClick(pin.text.length);
        updatePinTextDisplay(pin);
      }
    }
    return true;
  }
  return false;
}

document.getElementById('start-btn').addEventListener('click', () => {
  audio.init();
  document.getElementById('start-screen').classList.add('hidden');
  started = true;
  actionEnergy = 0.65;
  try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch (_) {}
  if (currentLevel && currentLevel.isOpenTown) {
    updateGauntletHud();
    spawnSingleZombieAt(baseCamPos.x - 4, baseCamPos.z - 12, 1, new Set());
  } else {
    spawnWave();
  }
});

document.addEventListener('pointerlockchange', () => { pointerLocked = (document.pointerLockElement === canvas); });
window.addEventListener('contextmenu', (e) => e.preventDefault());

let lastClientX = null, lastClientY = null;
window.addEventListener('mousemove', (e) => {
  if (!started || (mode !== 'PLAY' && mode !== 'BULLET')) return;
  if (mode === 'BULLET') {
    // Pinpoint cursor crosshair in multi-pin Bullet Time (camera holds steady while you click 5 spots & edit boxes!)
    reticle.style.left = `${e.clientX}px`;
    reticle.style.top = `${e.clientY}px`;
    mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    return;
  }
  let mag = 0;
  if (pointerLocked) {
    yaw -= e.movementX * 0.0022 * mouseSens;
    pitch = Math.max(-0.85, Math.min(0.85, pitch - e.movementY * 0.0018 * mouseSens));
    mouseNdc.set(0, 0);
    reticle.style.left = '50%';
    reticle.style.top = '50%';
    mag = Math.hypot(e.movementX, e.movementY);
  } else {
    // True 360-degree relative delta turning even when Pointer Lock is not active!
    if (lastClientX !== null) {
      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      yaw -= dx * 0.0032 * mouseSens;
      pitch = Math.max(-0.85, Math.min(0.85, pitch - dy * 0.0024 * mouseSens));
      mag = Math.hypot(dx, dy);
    }
    mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    reticle.style.left = '50%';
    reticle.style.top = '50%';
    lastClientX = e.clientX; lastClientY = e.clientY;
  }
  mouseEnergy = Math.min(1.0, mouseEnergy + mag * 0.025);
});

// Direct real-time FPS gunshot via Middle Mouse Button (点按滚轮直接开枪射击!)
function fireDirectMiddleClickShot() {
  const ndc = pointerLocked ? new THREE.Vector2(0, 0) : mouseNdc;
  raycaster.setFromCamera(ndc, camera);

  // 1. Check colored weakpoint / destructible door hit first
  const hitTarget = raycastColoredTarget(ndc);
  if (hitTarget) {
    recoil = 0.34;
    flashAmt = 0.58;
    actionEnergy = 1.0;
    muzzleFlashRem = 0.085;
    muzzleFlashGroup.visible = true;
    muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
    muzzleLight.intensity = 5.8;
    const muzzleWorld = new THREE.Vector3();
    muzzleFlashGroup.getWorldPosition(muzzleWorld);
    const hitPt = hitTarget.worldPos.clone();
    smoothAim.copy(hitPt);
    weaponRig.lookAt(smoothAim);

    if (hitTarget.kind === 'prop') {
      const d = hitTarget.propObj;
      audio.playPurificationShot(false);
      flashWord(d.word.toUpperCase(), d.hex);
      spawnHolyBullet(muzzleWorld, hitPt, d.color, () => {
        if (d.broken) return;
        d.broken = true;
        d.mesh.visible = false;
        triggerWeakpointShatter(hitPt, d.color);
      });
      return;
    }

    const z = hitTarget.z;
    const wp = hitTarget.wp;
    if (z && !z.dying && wp && !wp.shattered) {
      wp.shattered = true;
      const isFinal = z.weakpoints.every((w) => w.shattered);
      if (isFinal) z.dying = true;
      audio.playPurificationShot(isFinal);
      flashWord(wp.def.word.toUpperCase(), wp.def.hex);
      spawnHolyBullet(muzzleWorld, hitPt, wp.def.color, () => {
        hitstop = isFinal ? 0.055 : 0.032;
        flashAmt = isFinal ? 0.88 : 0.55;
        if (wp.def.id === 'tie') {
          z.mesh.traverse((o) => { if (o.isMesh && o.userData.isTieMesh) o.material = matZombieBody; });
        } else {
          wp.targets.forEach((t) => { t.visible = false; });
        }
        triggerWeakpointShatter(hitPt, wp.def.color);
        if (isFinal) {
          kills++;
          const zPos = z.root.position.clone();
          setTimeout(() => {
            if (activeZombies.includes(z)) {
              scene.remove(z.root);
              activeZombies = activeZombies.filter((item) => item !== z);
              triggerFullShatter(zPos, wp.def.color);
              advanceWaveIfCleared();
            }
          }, 95);
        } else {
          triggerZombieStagger(z);
          updateGauntletHud();
        }
      });
      return;
    }
  }

  // 2. Check obsidian zombie body hit (knockback + stagger!) or world surface hit (bullet hole!)
  recoil = 0.28;
  flashAmt = 0.35;
  actionEnergy = 0.9;
  muzzleFlashRem = 0.075;
  muzzleFlashGroup.visible = true;
  muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
  muzzleLight.intensity = 4.5;
  const muzzleWorld = new THREE.Vector3();
  muzzleFlashGroup.getWorldPosition(muzzleWorld);
  audio.playMundaneShot();

  let bestZombie = null, bestZDist = 90, bestZPt = null;
  for (const z of activeZombies) {
    if (z.dying) continue;
    const hits = raycaster.intersectObject(z.mesh, true);
    if (hits.length > 0 && hits[0].distance < bestZDist) {
      bestZDist = hits[0].distance;
      bestZombie = z;
      bestZPt = hits[0].point.clone();
    }
  }

  const worldHit = raycastWorldSurface(ndc);
  if (bestZombie && (!worldHit || bestZDist < worldHit.point.distanceTo(camera.position))) {
    smoothAim.copy(bestZPt);
    weaponRig.lookAt(smoothAim);
    spawnHolyBullet(muzzleWorld, bestZPt, 0x9aa6b8, () => {
      if (bestZombie && !bestZombie.dying) {
        triggerWeakpointShatter(bestZPt, 0x2a3345);
        triggerZombieStagger(bestZombie);
        const pushDir = bestZombie.root.position.clone().sub(camera.position).setY(0).normalize();
        bestZombie.root.position.addScaledVector(pushDir, 0.85);
        currentLevel.clampPosition(bestZombie.root.position, 0.34, bestZombie.root.position.y);
      }
    });
    return;
  }

  const impactPt = worldHit ? worldHit.point : raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 45);
  smoothAim.copy(impactPt);
  weaponRig.lookAt(smoothAim);
  spawnHolyBullet(muzzleWorld, impactPt, 0x6b778a, () => {
    if (worldHit) spawnBulletHole(worldHit.point, worldHit.normal);
  });
}

window.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });

window.addEventListener('mousedown', (e) => {
  if (e.button === 1) e.preventDefault();
  if (!started || mode === 'SETTINGS') return;
  if (e.target && e.target.closest && e.target.closest('#settings-modal')) return;
  audio.init();
  if (mode === 'VICTORY' || mode === 'GAMEOVER') { location.reload(); return; }
  if (mode === 'DICT') {
    if (e.button === 2 || e.button === 0) { exitDictOnly(); return; }
    return;
  }
  if (mode === 'BULLET') {
    if (e.button === 2) { openDict(true); return; }
    if (e.button === 0) {
      addPinAtScreenPoint(e.clientX, e.clientY);
    }
    return;
  }
  if (mode !== 'PLAY') return;
  if (e.button === 0) {
    addPinAtScreenPoint(e.clientX, e.clientY);
  } else if (e.button === 1) {
    fireDirectMiddleClickShot();
  } else if (e.button === 2) {
    openDict(false);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab') {
    e.preventDefault();
    if (started) toggleSettings();
    return;
  }
  if (e.code === 'KeyM' && started && (mode === 'PLAY' || mode === 'MAP')) {
    e.preventDefault();
    toggleMap();
    return;
  }
  keys[e.code] = true;
  if (!started) return;
  if (mode === 'MAP') {
    if (e.code === 'Escape') { e.preventDefault(); toggleMap(false); }
    return;
  }
  if (mode === 'SETTINGS') {
    if (e.code === 'Escape') { e.preventDefault(); toggleSettings(false); }
    return;
  }
  if (e.code === 'Escape' && (mode === 'BULLET' || mode === 'DICT')) {
    e.preventDefault();
    if (mode === 'DICT') exitDictOnly();
    else exitBulletTime();
    return;
  }
  if (mode === 'BULLET' && e.code === 'Enter') {
    e.preventDefault();
    if (activePinIdx >= 0 && pinShots[activePinIdx]) {
      pinShots[activePinIdx].confirmed = true;
      pinShots[activePinIdx].boxEl.classList.add('confirmed');
    }
    // Find next unconfirmed box (wrap around); fire ONLY when ALL boxes have been confirmed with Enter!
    let nextUnconfirmed = -1;
    for (let step = 1; step <= pinShots.length; step++) {
      const idx = (activePinIdx + step) % pinShots.length;
      if (!pinShots[idx].confirmed) { nextUnconfirmed = idx; break; }
    }
    if (nextUnconfirmed !== -1) {
      setActivePin(nextUnconfirmed);
      audio.playCylinderClick(nextUnconfirmed);
    } else {
      resolveAllPinnedShots();
    }
    return;
  }
  if (mode === 'BULLET' || mode === 'DICT') {
    const m = /^Key([A-Z])$/.exec(e.code);
    if (m) { e.preventDefault(); handleTypedChar(m[1].toLowerCase()); return; }
    if (e.code === 'Backspace') {
      e.preventDefault();
      if (mode === 'BULLET' && activePinIdx >= 0 && pinShots[activePinIdx]) {
        const pin = pinShots[activePinIdx];
        pin.text = pin.text.slice(0, -1);
        updatePinTextDisplay(pin);
      } else if (mode === 'DICT' && typedStr.length > 0) {
        typedStr = typedStr.slice(0, -1);
        updateDeadEyeHighlights();
      }
    }
    return;
  }
  // Pure FPS Movement Actions in PLAY mode (100% zero typing conflict!)
  if (mode === 'PLAY') {
    if (e.code === 'Space' && isGrounded && rollTimer <= 0) {
      e.preventDefault();
      isCrouching = false;
      playerVelY = 6.2;
      isGrounded = false;
      actionEnergy = Math.max(actionEnergy, 0.85);
      return;
    }
    if ((e.code === 'KeyC' || e.code === 'ControlLeft') && !e.repeat) {
      e.preventDefault();
      isCrouching = !isCrouching;
      return;
    }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat && rollTimer <= 0 && rollCooldown <= 0) {
      e.preventDefault();
      const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const rgt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      rollDir.set(0, 0, 0);
      if (keys['KeyW']) rollDir.add(fwd);
      if (keys['KeyS']) rollDir.sub(fwd);
      if (keys['KeyD']) rollDir.add(rgt);
      if (keys['KeyA']) rollDir.sub(rgt);
      if (rollDir.lengthSq() < 0.01) rollDir.copy(fwd);
      rollDir.normalize();
      rollTimer = 0.38;
      iFrameTimer = 0.48; // Full invincibility frames during dodge roll!
      rollCooldown = 0.72;
      isCrouching = true; // Auto-crouch right after roll!
      actionEnergy = 1.0;
      audio.playTomeBash();
      flashWord('DODGE · I-FRAME', '#00b8ff');
      return;
    }
    if (e.code === 'KeyE' && activeZombies.length > 0) {
      e.preventDefault();
      actionEnergy = 1.0;
      audio.playTomeBash();
      for (const z of activeZombies) {
        if (z.dying) continue;
        const dx = z.root.position.x - baseCamPos.x;
        const dz = z.root.position.z - baseCamPos.z;
        const d = Math.hypot(dx, dz);
        if (d < 6.5 && d > 0.01) {
          z.root.position.x += (dx / d) * 3.0;
          z.root.position.z += (dz / d) * 3.0;
          currentLevel.clampPosition(z.root.position, 0.34, z.root.position.y);
          triggerZombieStagger(z);
        }
      }
    }
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  rtMain.setSize(Math.floor(w * renderer.getPixelRatio()), Math.floor(h * renderer.getPixelRatio()));
  postUniforms.uRes.value.set(w, h);
});

const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, clock.getDelta());

  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - rawDt);
    renderer.setRenderTarget(rtMain); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    return;
  }

  // Muzzle flash decay
  if (muzzleFlashRem > 0) {
    muzzleFlashRem = Math.max(0, muzzleFlashRem - rawDt);
    muzzleLight.intensity = (muzzleFlashRem / 0.085) * 6.5;
    if (muzzleFlashRem <= 0) { muzzleFlashGroup.visible = false; muzzleLight.intensity = 0; }
  }

  // SUPERHOT "TIME MOVES ONLY WHEN YOU MOVE" + Ultra-Slow 4% Bullet Time (paused in Tab Settings / M Map)
  const inSettings = (mode === 'SETTINGS' || mode === 'MAP');
  const inDict = (mode === 'DICT');
  const inBullet = (mode === 'BULLET');
  const moving = !!(keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD']);
  mouseEnergy = Math.max(0, mouseEnergy - rawDt * 3.8);
  actionEnergy = Math.max(0, actionEnergy - rawDt * 2.4);

  let targetTS = 0.06;
  if (inSettings) targetTS = 0.0;
  else if (inDict) targetTS = 0.015;
  else if (inBullet) targetTS = 0.045;
  else if (!started) targetTS = 0.25;
  else if (moving) targetTS = 1.0;
  else targetTS = Math.min(1.0, 0.06 + Math.max(mouseEnergy * 0.85, actionEnergy));

  timeScale += (targetTS - timeScale) * Math.min(1, rawDt * 12);
  if (!inDict && !inBullet && !inSettings) postBtRamp = Math.min(1, postBtRamp + rawDt * 1.5);
  const dt = rawDt * (inSettings ? 0.0 : (inDict ? 0.015 : (inBullet ? 0.045 : timeScale * postBtRamp)));
  simTime += dt;

  // Update TIME FLOW indicator
  if (timeFill && timeLabel) {
    const pct = Math.round(timeScale * 100);
    timeFill.style.width = `${Math.max(4, pct)}%`;
    timeFill.style.background = (inDict || inBullet) ? '#e60c20' : (timeScale > 0.35 ? '#111216' : '#00b8ff');
    timeLabel.textContent = inDict ? 'TRUTH VISION' : (inBullet ? 'BULLET TIME' : (timeScale > 0.35 ? 'TIME FLOW' : 'TIME SLOW'));
  }
  postUniforms.uSlow.value += (((!inDict && !inBullet && timeScale < 0.25) ? 1.0 : 0.0) - postUniforms.uSlow.value) * Math.min(1, rawDt * 8);

  audio.update(rawDt, inDict || inBullet || timeScale < 0.18);

  if (mode === 'BULLET' || (mode === 'DICT' && dictFromBullet)) {
    btRem -= rawDt;
    if (btSec) btSec.textContent = btRem > 0 ? `${btRem.toFixed(1)}s` : '0.0s';
    if (btBar) btBar.style.width = `${Math.max(0, (btRem / btDur) * 100)}%`;
    // When shared 5.0s (+ 0.35s coyote) runs out in BULLET mode -> AUTO-SETTLE & FIRE ALL PINNED SHOTS!
    if (mode === 'BULLET' && btRem <= -0.35) { resolveAllPinnedShots(); }
  }

  // Player can ALWAYS move, jump, crouch, roll, and aim 360° in BOTH PLAY & BULLET modes!
  if (started && (mode === 'PLAY' || mode === 'BULLET')) {
    if (rollCooldown > 0) rollCooldown = Math.max(0, rollCooldown - rawDt);
    if (iFrameTimer > 0) iFrameTimer = Math.max(0, iFrameTimer - rawDt);

    if (!pointerLocked && Math.abs(mouseNdc.x) > 0.72) {
      const edgeSpeed = (Math.abs(mouseNdc.x) - 0.72) / 0.28;
      yaw -= Math.sign(mouseNdc.x) * edgeSpeed * 2.4 * rawDt;
      mouseEnergy = Math.min(1.0, mouseEnergy + edgeSpeed * 0.15);
    }
    if (keys['ArrowLeft'])  { yaw += 2.2 * rawDt; mouseEnergy = Math.min(1.0, mouseEnergy + 0.15); }
    if (keys['ArrowRight']) { yaw -= 2.2 * rawDt; mouseEnergy = Math.min(1.0, mouseEnergy + 0.15); }

    if (rollTimer > 0) {
      rollTimer = Math.max(0, rollTimer - rawDt);
      baseCamPos.addScaledVector(rollDir, 9.2 * rawDt);
      actionEnergy = 1.0;
    } else if (mode === 'PLAY') {
      const baseSpeed = isCrouching ? 2.55 : 4.35;
      const ms = baseSpeed * rawDt;
      const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const rgt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      if (keys['KeyW']) baseCamPos.addScaledVector(fwd, ms);
      if (keys['KeyS']) baseCamPos.addScaledVector(fwd, -ms);
      if (keys['KeyA']) baseCamPos.addScaledVector(rgt, -ms);
      if (keys['KeyD']) baseCamPos.addScaledVector(rgt, ms);
    } else if (mode === 'BULLET') {
      // Allow subtle tactical drift with ArrowUp/Down during Bullet Time typing!
      const ms = 2.4 * rawDt;
      const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      if (keys['ArrowUp']) baseCamPos.addScaledVector(fwd, ms);
      if (keys['ArrowDown']) baseCamPos.addScaledVector(fwd, -ms);
    }

    currentLevel.clampPosition(baseCamPos, 0.34, playerGroundY + playerAirY);
    const targetGround = currentLevel.getFloorHeight(baseCamPos.x, baseCamPos.z, playerGroundY);
    playerGroundY += (targetGround - playerGroundY) * Math.min(1, rawDt * 12);

    // Jump & gravity physics
    if (!isGrounded || playerVelY !== 0) {
      playerAirY += playerVelY * rawDt;
      playerVelY -= 16.5 * rawDt;
      if (playerAirY <= 0) {
        playerAirY = 0;
        playerVelY = 0;
        isGrounded = true;
      }
    }

    const targetEye = (rollTimer > 0) ? 0.68 : (isCrouching ? 0.88 : 1.48);
    eyeHeight += (targetEye - eyeHeight) * Math.min(1, rawDt * 14);
    baseCamPos.y = playerGroundY + playerAirY + eyeHeight;
  }

  // Per-level ambience + REAL Hinged Doors swinging open when player or zombie approaches!
  const lvlMotion = currentLevel.update(dt, simTime, baseCamPos.z) || { swayRoll: 0, swayBob: 0 };

  // 10-Car Continuous Night Train: advancing through an unlocked gangway into Car (n+1) triggers the next escalating horde!
  if (started && currentLevel && currentLevel.isTenCarTrain && mode !== 'VICTORY' && mode !== 'GAMEOVER') {
    const curC = currentLevel.getCarIndexAtZ(baseCamPos.z);
    if (curC > trainCarIdx && !trainCarSpawned.has(curC)) {
      trainCarIdx = curC;
      flashWord(`第 ${curC + 1} / ${currentLevel.numCars} 节 · ${curC + 1} 只丧尸`, '#ff1022');
      spawnWave();
    }
  }
  passLightA.position.z += 18.0 * dt; if (passLightA.position.z > 6) passLightA.position.z = -18;
  passLightB.position.z += 18.0 * dt; if (passLightB.position.z > 6) passLightB.position.z = -18;

  if (currentLevel.doors) {
    for (const d of currentLevel.doors) {
      let near = baseCamPos.distanceTo(d.worldPos) < 2.75;
      if (!near) {
        for (const z of activeZombies) {
          if (!z.dying && z.root.position.distanceTo(d.worldPos) < 2.6) { near = true; break; }
        }
      }
      d.targetAngle = near ? (d.openSign * Math.PI * 0.52) : 0;
      d.angle += (d.targetAngle - d.angle) * Math.min(1, rawDt * 6.5);
      d.pivot.rotation.y = d.angle;
    }
  }

  const rollTilt = (rollTimer > 0) ? Math.sin((rollTimer / 0.38) * Math.PI) * 0.32 : 0;
  const walkBob = (moving && isGrounded && rollTimer <= 0) ? Math.sin(clock.elapsedTime * (isCrouching ? 7.5 : 11.0)) * (isCrouching ? 0.015 : 0.025) : 0;
  camera.position.set(baseCamPos.x, baseCamPos.y + lvlMotion.swayBob + walkBob, baseCamPos.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(pitch, yaw, lvlMotion.swayRoll * 0.7 + rollTilt);
  camera.updateMatrixWorld();

  // Open-Town Endless Building Spawner + Unescapable Final Train 100-Word Exam!
  if (started && currentLevel && currentLevel.isOpenTown && mode !== 'VICTORY' && mode !== 'GAMEOVER') {
    // Walking through a blasted building door in the town enters its handcrafted indoor level!
    if (!trainExamActive && currentLevel.doors && currentLevel.doors.length > 0) {
      const hospDoor = currentLevel.doors[0]; // ① 圣犹大医院 street door
      if (hospDoor && hospDoor.dObj && hospDoor.dObj.broken && baseCamPos.distanceTo(hospDoor.worldPos) < 2.2) {
        switchLevel('hospital');
        flashWord('进入 ① 圣犹大医院', '#00b8ff');
        return;
      }
    }

    // Check if player just boarded the final Sanctum Express Train!
    const tb = currentLevel.trainBounds || { cx: -12, zEntry: -19, zBack: -36 };
    if (!trainExamActive && Math.abs(baseCamPos.x - tb.cx) < 2.3 && baseCamPos.z < tb.zEntry) {
      // Seamlessly board the Dim Nocturnal 2-Story Sanctum Express Train for the 100-Word Final Exam!
      switchLevel('train');
      trainExamActive = true;
      trainExamKills = 0;
      flashWord('圣殿夜行车 · 终章 100 词', '#ff1022');
      updateGauntletHud();
      return;
    }

    if (mode === 'PLAY') {
      townSpawnTimer -= dt;
      // Despawn town zombies left far behind (> 38m) so you can freely explore or flee through blasted doors!
      if (!trainExamActive) {
        for (let i = activeZombies.length - 1; i >= 0; i--) {
          const z = activeZombies[i];
          if (!z.dying && z.root.position.distanceTo(baseCamPos) > 38) {
            scene.remove(z.root);
            activeZombies.splice(i, 1);
          }
        }
      }

      const maxAlive = trainExamActive ? 4 : 5;
      if (townSpawnTimer <= 0 && activeZombies.length < maxAlive) {
        townSpawnTimer = trainExamActive ? 1.15 : 2.1;
        const used = new Set();
        if (trainExamActive) {
          const tb2 = currentLevel.trainBounds || { cx: -12, zBack: -36 };
          const sx = tb2.cx + (Math.random() - 0.5) * 2.4;
          const sz = tb2.zBack + Math.random() * 2.5;
          spawnSingleZombieAt(sx, sz, 1, used);
        } else {
          // Spawn inside player's current building or ahead in the street!
          const curZn = currentLevel.getZoneAt ? currentLevel.getZoneAt(baseCamPos.x, baseCamPos.z) : null;
          let sx, sz;
          if (curZn && !curZn.isTrain && !curZn.isOverpass) {
            sx = curZn.cx + (Math.random() - 0.5) * (curZn.w - 2.6);
            sz = curZn.cz + (Math.random() - 0.5) * (curZn.d - 2.6);
            if (Math.hypot(sx - baseCamPos.x, sz - baseCamPos.z) < 4.5) sz -= 5.0;
          } else {
            const ang = Math.random() * Math.PI * 2;
            const dist = 10 + Math.random() * 8;
            sx = baseCamPos.x + Math.cos(ang) * dist;
            sz = baseCamPos.z + Math.sin(ang) * dist;
          }
          spawnSingleZombieAt(sx, sz, 1, used);
          updateGauntletHud();
        }
      }
    }
  }

  // Update ALL active skeletal crystal zombies (3D pursuit + real stair climbing!)
  let locked = false;
  if (activeZombies.length > 0) {
    for (const z of activeZombies) {
      if (z.mixer) z.mixer.update(z.dying ? rawDt * 1.25 : dt);
      if (!z.dying) {
        z.phase += dt * 3.92;
        const stride = 0.62 + 0.52 * Math.max(0, Math.sin(z.phase));
        const dx = baseCamPos.x - z.root.position.x;
        const dz = baseCamPos.z - z.root.position.z;
        const dist2D = Math.hypot(dx, dz);
        if (dist2D > 0.05) {
          const step = z.speed * stride * dt;
          z.root.position.x += (dx / dist2D) * step;
          z.root.position.z += (dz / dist2D) * step;
          const targetRot = Math.atan2(dx, dz);
          let diff = targetRot - z.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          z.root.rotation.y += diff * Math.min(1, dt * 5.0);
        }
        currentLevel.clampPosition(z.root.position, 0.34, z.root.position.y);
        // Soft zombie-to-zombie body separation so 7 zombies never overlap into one blob!
        for (const other of activeZombies) {
          if (other === z || other.dying) continue;
          const sx = z.root.position.x - other.root.position.x;
          const sz = z.root.position.z - other.root.position.z;
          const sd = Math.hypot(sx, sz);
          if (sd > 0.001 && sd < 0.72) {
            const push = (0.72 - sd) * 0.5;
            z.root.position.x += (sx / sd) * push;
            z.root.position.z += (sz / sd) * push;
          }
        }
        const zGround = currentLevel.getFloorHeight(z.root.position.x, z.root.position.z, z.root.position.y);
        z.root.position.y += (zGround - z.root.position.y) * Math.min(1, rawDt * 10);

        const dist3D = Math.hypot(dx, dz, (baseCamPos.y - eyeHeight) - z.root.position.y);
        if (dist3D < 1.25 && iFrameTimer <= 0) {
          hp--; statHp.textContent = String(hp);
          audio.playWrongKey();
          const pushX = dist2D > 0.05 ? -(dx / dist2D) * 3.0 : 0;
          const pushZ = dist2D > 0.05 ? -(dz / dist2D) * 3.0 : -3.0;
          z.root.position.x += pushX;
          z.root.position.z += pushZ;
          currentLevel.clampPosition(z.root.position, 0.34, z.root.position.y);
          triggerZombieStagger(z);
          if (hp <= 0) { mode = 'GAMEOVER'; flashWord(`LIMIT: ${kills} 词`, '#e60c20'); }
        }
      }
    }
  } else if (started && mode === 'PLAY' && (!currentLevel || (!currentLevel.isOpenTown && !currentLevel.isTenCarTrain))) {
    spawnDelay -= rawDt;
    if (spawnDelay <= 0) spawnWave();
  }

  // Update flying physical holy bullets & growing SUPERHOT trajectory ribbons
  for (let i = activeBullets.length - 1; i >= 0; i--) {
    const b = activeBullets[i];
    b.dist = Math.min(b.totalLen, b.dist + b.speed * rawDt);
    const curPos = b.from.clone().addScaledVector(b.dir, b.dist);
    b.slugGrp.position.copy(curPos);

    // Stretch trajectory beam from muzzle -> current bullet position
    const mid = b.from.clone().add(curPos).multiplyScalar(0.5);
    b.beamGrp.position.copy(mid);
    b.beamGrp.scale.set(1, Math.max(0.01, b.dist), 1);

    // Drop crisp geometric sonic rings along the bullet's path!
    while (b.nextRingDist < b.dist) {
      const rp = b.from.clone().addScaledVector(b.dir, b.nextRingDist);
      spawnTrailRing(rp, b.dir, 0x00c8ff, 0.85, 1.35);
      b.nextRingDist += 0.55;
    }

    if (b.dist >= b.totalLen) {
      scene.remove(b.slugGrp);
      // Hand off the full-length trajectory ribbon to lingering slow-mo fadeout (1.6s in TIME SLOW!)
      tracers.push({
        grp: b.beamGrp,
        mats: [b.coreMat, b.glowMat, b.darkMat],
        baseOpacities: [0.96, 0.58, 0.34],
        age: 0,
        life: 1.55,
        thinOut: true,
        timeDilated: true
      });
      // Expanding colored crystal shockwave ring at exact impact point
      const ringMat = new THREE.MeshBasicMaterial({ color: b.accentHex, transparent: true, opacity: 0.96, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.14, 6), ringMat);
      ring.position.copy(b.to);
      ring.lookAt(camera.position);
      scene.add(ring);
      tracers.push({ grp: ring, mats: [ringMat], age: 0, life: 0.42, expandRate: 5.2, timeDilated: false });

      if (b.onImpact) b.onImpact();
      activeBullets.splice(i, 1);
    }
  }

  // Update lingering bullet trajectories & shockwave rings (time-dilated in TIME SLOW so you can admire your shot!)
  const trailDt = rawDt * Math.max(0.22, timeScale);
  for (let i = tracers.length - 1; i >= 0; i--) {
    const tr = tracers[i];
    tr.age += tr.timeDilated ? trailDt : rawDt;
    const f = 1.0 - tr.age / tr.life;
    if (f <= 0) { scene.remove(tr.grp); tracers.splice(i, 1); continue; }
    for (let m = 0; m < tr.mats.length; m++) {
      const baseOp = tr.baseOpacities ? tr.baseOpacities[m] : 0.85;
      tr.mats[m].opacity = baseOp * f;
    }
    if (tr.thinOut) tr.grp.scale.x = tr.grp.scale.z = 0.25 + 0.75 * f;
    if (tr.expandRate) tr.grp.scale.setScalar(1.0 + (1.0 - f) * tr.expandRate);
  }

  // Update crystal shards & Bible pages (slow-mo time-dilated!)
  const vfxDt = rawDt * Math.max(0.18, timeScale);
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.age += vfxDt;
    const slow = s.age < 0.22 ? 0.28 : 1.0;
    if (s.isPage) {
      s.mesh.position.addScaledVector(s.vel, vfxDt * slow);
      s.vel.y *= 0.985;
    } else {
      s.vel.y -= 7.5 * vfxDt * slow;
      s.mesh.position.addScaledVector(s.vel, vfxDt * slow);
      if (s.mesh.position.y < 0.04) { s.mesh.position.y = 0.04; s.vel.y *= -0.35; s.vel.x *= 0.7; s.vel.z *= 0.7; }
    }
    s.mesh.rotation.x += s.rot.x * vfxDt * slow;
    s.mesh.rotation.y += s.rot.y * vfxDt * slow;
    if (s.age > s.life - 0.6) s.mesh.scale.multiplyScalar(0.92);
    if (s.age >= s.life) { scene.remove(s.mesh); shards.splice(i, 1); }
  }

  // Smooth gun aim tracking + CRISP LOCK-ON FEEDBACK whenever crosshair touches ANY breakable point!
  raycaster.setFromCamera(pointerLocked ? new THREE.Vector2(0, 0) : mouseNdc, camera);
  const camFwd = new THREE.Vector3();
  camera.getWorldDirection(camFwd);
  let aimPt = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 7.0);

  const hovered = (mode === 'PLAY' || mode === 'BULLET') ? getAimedVisibleTarget() : null;
  if (hovered) {
    const hoverKey = (hovered.kind === 'prop') ? `p_${hovered.propObj.id}_${hovered.propObj.worldPos.z}` : `z_${activeZombies.indexOf(hovered.z)}_${hovered.wp.def.id}`;
    if (hoverKey !== lastHoveredKey) {
      lastHoveredKey = hoverKey;
      audio.playCylinderClick(0); // Crisp magnetic lock-on tick prompting LMB!
    }
    const col = hovered.def.hex || '#e60c20';
    reticle.style.setProperty('--lock-col', col);
    if (reticleRing) { reticleRing.style.setProperty('--lock-col', col); reticleRing.classList.add('show'); }
    if (lockPrompt) {
      lockPrompt.style.setProperty('--lock-col', col);
      lockPrompt.textContent = (mode === 'BULLET') ? 'LMB · 切换目标' : 'LMB · 开枪';
      lockPrompt.classList.add('show');
    }
    locked = true;
    aimPt.copy(hovered.worldPos);
  } else {
    lastHoveredKey = '';
    if (reticleRing) reticleRing.classList.remove('show');
    if (lockPrompt) lockPrompt.classList.remove('show');
    if (mode === 'BULLET' && btTarget) {
      const wpPos = (btTarget.kind === 'prop') ? btTarget.propObj.worldPos : getWeakpointWorldPos(btTarget.z, btTarget.wp);
      if (camFwd.dot(wpPos.clone().sub(camera.position).normalize()) > 0.55) {
        locked = true;
        aimPt.copy(wpPos);
      }
    }
  }
  reticle.classList.toggle('locked', locked || mode === 'BULLET' || mode === 'DICT');
  if (mode === 'DICT') updateCalloutGeometry();
  if (mode === 'BULLET') updatePinGeometries();
  updateArmedMarkers();
  smoothAim.lerp(aimPt, Math.min(1, rawDt * 16));
  recoil *= Math.pow(0.04, rawDt);
  weaponRig.lookAt(smoothAim);
  weaponRig.rotateX(recoil);

  flashAmt *= 0.80;
  postUniforms.uBT.value += (((inDict || inBullet) ? 1 : 0) - postUniforms.uBT.value) * Math.min(1, rawDt * 10);
  postUniforms.uVision.value += (((mode === 'DICT') ? 1 : 0) - postUniforms.uVision.value) * Math.min(1, rawDt * 16);
  postUniforms.uFlash.value = flashAmt;

  renderer.setRenderTarget(rtMain);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

initModels();
animate();
