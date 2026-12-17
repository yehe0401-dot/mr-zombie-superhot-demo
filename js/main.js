import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { NoirAudio } from './audio.js?v=80';
import { CAT_WEAR, CAT_ITEM, ALL_WORDS, findBone, pickWeakpointsForZombie, buildCrystalWeakpointProp, VocabTracker, loadWordBank1000, pickWeakpointsByTopics, pickCraftedWeakpoints, pickTowerUniqueWeakpoints } from './vocab.js?v=173';
import { preloadCityAssets, makeDiegeticTextTexture } from './arch_utils.js?v=77';
import { buildAct1Hospital } from './acts/act1_hospital.js?v=94';
import { buildAct2Street } from './acts/act2_street.js?v=150';
import { buildAct3Train } from './acts/act3_train.js?v=151';
import { buildBonusCathedral } from './acts/bonus_cathedral.js?v=65';
import { buildDemoTower } from './acts/demo_tower.js?v=176';

// ==============================================================================
// MR. ZOMBIE — VERTICAL SLICE ENGINE (MODULAR 3-ACT CAMPAIGN ORCHESTRATOR)
// Act 1: St. Jude Hospital -> Act 2: Dusk American Street -> Act 3: 10-Car Night Train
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
scene.fog = new THREE.FogExp2(0xedf0f4, 0.022);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.05, 190);
const baseCamPos = new THREE.Vector3(0, 1.48, 4);
camera.position.copy(baseCamPos);
scene.add(camera);

// Exclusive 360 Crystal Studio PMREM EnvMap for Obsidian Revolver & Zombies
function buildSuperhotEnvMap() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x283244);
  const brightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0xc8e4ff });
  const darkStrip = new THREE.MeshBasicMaterial({ color: 0x06080d });

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 22), brightMat);
  ceil.position.set(0, 5.5, 0); ceil.rotation.x = Math.PI * 0.5; env.add(ceil);
  const flr = new THREE.Mesh(new THREE.PlaneGeometry(14, 22), cyanMat);
  flr.position.set(0, -5.5, 0); flr.rotation.x = -Math.PI * 0.5; env.add(flr);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), cyanMat);
  front.position.set(0, 1.0, 9); front.rotation.y = Math.PI; env.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), brightMat);
  back.position.set(0, 1.0, -9); env.add(back);
  for (const s of [-1, 1]) {
    for (let z = -8; z <= 8; z += 3.2) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 7), (Math.round(z) % 2 === 0) ? brightMat : cyanMat);
      strip.position.set(s * 6.5, 1.0, z); strip.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5; env.add(strip);
      const gap = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 7), darkStrip);
      gap.position.set(s * 6.4, 1.0, z + 1.6); gap.rotation.y = s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5; env.add(gap);
    }
  }
  const rt = pmrem.fromScene(env, 0.015);
  pmrem.dispose();
  return rt.texture;
}
const crystalEnvMap = buildSuperhotEnvMap();

// Post-Processing: Soft Bloom + Vignette + Right-Click Truth-Glasses Pitch-Black Color Isolation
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
  uBT: { value: 0 }, uFlash: { value: 0 }, uSlow: { value: 0 }, uVision: { value: 0 }
};
const postMat = new THREE.ShaderMaterial({
  uniforms: postUniforms,
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uRes;
    uniform float uBT; uniform float uFlash; uniform float uSlow; uniform float uVision;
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
      if (uVision > 0.001) {
        float maxC = max(c.r, max(c.g, c.b));
        float minC = min(c.r, min(c.g, c.b));
        float sat = (maxC - minC) / max(maxC, 0.001);
        float colorMask = smoothstep(0.30, 0.56, sat) * smoothstep(0.08, 0.22, maxC);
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

// Lights
const hemi = new THREE.HemisphereLight(0xffffff, 0xe8edf4, 1.65);
scene.add(hemi);
const sunKey = new THREE.DirectionalLight(0xffffff, 1.55);
sunKey.position.set(8.5, 16.0, 6.5);
sunKey.castShadow = true;
sunKey.shadow.mapSize.set(2048, 2048);
sunKey.shadow.camera.near = 1; sunKey.shadow.camera.far = 65;
sunKey.shadow.camera.left = -22; sunKey.shadow.camera.right = 22;
sunKey.shadow.camera.top = 28; sunKey.shadow.camera.bottom = -22;
sunKey.shadow.bias = -0.0005;
scene.add(sunKey);
const bounceUp = new THREE.DirectionalLight(0xf4f7fb, 0.95);
bounceUp.position.set(-2, -6, 4); scene.add(bounceUp);
const backLight = new THREE.DirectionalLight(0xffffff, 1.15);
backLight.position.set(-4, 4.5, -16); scene.add(backLight);
const muzzleLight = new THREE.PointLight(0x88f4ff, 0, 5.5);
camera.add(muzzleLight);

// Shared Obsidian & Crystal Materials
function makeCrystalMat(hexColor) {
  return new THREE.MeshStandardMaterial({
    color: hexColor, emissive: hexColor, emissiveIntensity: 0.78,
    roughness: 0.12, metalness: 0.22, flatShading: true,
    envMap: crystalEnvMap, envMapIntensity: 1.75
  });
}
const matObsidian = new THREE.MeshStandardMaterial({
  color: 0x1b2432, roughness: 0.22, metalness: 0.82, flatShading: true,
  side: THREE.DoubleSide,
  envMap: crystalEnvMap, envMapIntensity: 2.25
});
const matZombieBody = new THREE.MeshStandardMaterial({
  color: 0x1c2432, roughness: 0.26, metalness: 0.68, flatShading: true,
  envMap: crystalEnvMap, envMapIntensity: 2.0
});
const matZombieTie = makeCrystalMat(CAT_WEAR.color);
const matDestructGlow = makeCrystalMat(CAT_ITEM.color);

// ==============================================================================
// ACTS REGISTRY & STATE MACHINE
// ==============================================================================
const ACTS = {};
let currentAct = null;
let currentEncounter = null;
const towerUsedWords = new Set();

const audio = new NoirAudio();
const tracker = new VocabTracker();

let started = false;
let mode = 'PLAY';
let introCinematicActive = false;
let introCinematicT = 0;
const introCinematicEl = document.getElementById('intro-cinematic');
const introSubEl = document.getElementById('intro-sub');
const introHintEl = document.getElementById('intro-hint'); // PLAY | BULLET | DICT | SETTINGS | UPGRADE | TRANSITION | VICTORY | GAMEOVER
let kills = 0, hp = 20, maxHp = 20;
// 100-Kill Roguelite Skill Upgrades (HP +5, Multi-Shot, Horde RMB Bullet-Time 1s->10s, Truth-Glasses Vision Smite!) + 50-Kill Auto-Heal (+1 HP)
let hpUpgradeLevel = 0; // each upgrade adds +5 maxHp & heals +5!
let multiShotLevel = 0; // 0..5 -> fires (1 + multiShotLevel) bullets per left-click!
let dictTimeLevel = 0;  // 0..9 -> Horde Mode RMB bullet-time 1.0s .. 10.0s!
let dictSmiteLevel = 0; // 0..30 -> RMB randomly smites 1%..30% (+1% per level) of visible zombies in front!
let skillPoints = 0;    // Earned +1 every 50 kills, spent in the interactive Branching Skill Tree!
let nextHealKills = 50;
let nextUpgradeKills = 50;
let upgradeOpenTime = 0;
let trainClimbTimer = 0;
const HORDE_DICT_CHARGE_MAX = 50;
let hordeDictCharge = 0; // Horde Mode RMB charge: fills 0 -> 50 ONLY via normal gun kills (RMB kills do NOT charge!)

function addHordeCharge(amount = 1) {
  if (!isHordeModeActive() || mode !== 'PLAY') return;
  hordeDictCharge = Math.min(HORDE_DICT_CHARGE_MAX, hordeDictCharge + amount);
}

function isHordeModeActive() {
  return !!(currentAct && (currentAct.id === 'act3_train' || (currentAct.isHordeUnsealed && currentAct.isHordeUnsealed())));
}
function getDictBulletTimeDuration() {
  return isHordeModeActive() ? Math.min(10.0, 1.0 + dictTimeLevel * 1.0) : 5.0;
}
const upgradeModal = document.getElementById('upgrade-modal');
let activeZombies = [];
let deadEyeItems = [];
let dictFromBullet = false;
let btRem = 5.0, btDur = 5.0, postBtRamp = 1.0, hitstop = 0, flashAmt = 0, muzzleFlashRem = 0;
let yaw = 0, pitch = 0, recoil = 0, pointerLocked = false;
let mouseEnergy = 0, actionEnergy = 0, timeScale = 0.08, simTime = 0;
const mouseNdc = new THREE.Vector2();
const smoothAim = new THREE.Vector3(0, 1.3, -4);
const keys = {};

// Locomotion & Physics
let playerGroundY = 0, playerVelY = 0, playerAirY = 0, isGrounded = true;
let isCrouching = false, eyeHeight = 1.48, rollTimer = 0, iFrameTimer = 0, dashCooldown = 0;
let trainCountdownRem = 0, trainCountdownActive = false;
const countdownHud = document.getElementById('train-countdown-hud');
const countdownBannerEl = document.getElementById('train-countdown-banner');
const countdownClockEl = document.getElementById('train-countdown-clock');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapLabel = document.getElementById('minimap-label');
const rollDir = new THREE.Vector3();

// DOM Refs
const reticle = document.getElementById('reticle');
const reticleRing = document.getElementById('reticle-ring');
const hitmarker = document.getElementById('hitmarker');
let hitmarkerTimer = null;
function triggerHitmarker(isHeadshot = false) {
  if (!hitmarker) return;
  hitmarker.classList.remove('show', 'crit');
  void hitmarker.offsetWidth;
  hitmarker.classList.add('show');
  if (isHeadshot) hitmarker.classList.add('crit');
  clearTimeout(hitmarkerTimer);
  hitmarkerTimer = setTimeout(() => hitmarker.classList.remove('show', 'crit'), 170);
}
const pinLayer = document.getElementById('pin-layer');
const pinSvg = document.getElementById('pin-svg');
const pinCards = document.getElementById('pin-cards');
const btTimerStrip = document.getElementById('bt-timer-strip');
const btBar = document.getElementById('bt-bar');
const btSec = document.getElementById('bt-sec');
const superFlash = document.getElementById('super-flash');
const calloutLayer = document.getElementById('callout-layer');
const calloutSvg = document.getElementById('callout-svg');
const calloutCards = document.getElementById('callout-cards');
const statCycleK = document.getElementById('stat-cycle-k');
const statWave = document.getElementById('stat-wave');
const statKills = document.getElementById('stat-kills');
const statHp = document.getElementById('stat-hp');
const statSp = document.getElementById('stat-sp');
const timeFill = document.getElementById('time-fill');
const settingsModal = document.getElementById('settings-modal');
const transitionCurtain = document.getElementById('act-transition');
const transitionTitle = document.getElementById('act-trans-title');
const transitionSub = document.getElementById('act-trans-sub');
const settlementModal = document.getElementById('settlement-modal');

let pinShots = [];
let activePinIdx = -1;
let lastHoveredKey = '';
const bulletHoles = [];
const holeGeo = new THREE.CircleGeometry(0.055, 8);
const holeRingGeo = new THREE.RingGeometry(0.055, 0.088, 8);
const holeCoreMat = new THREE.MeshBasicMaterial({ color: 0x090b10, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
const holeRingMat = new THREE.MeshBasicMaterial({ color: 0x4a5568, transparent: true, opacity: 0.72, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });

// Weapon Rig + Muzzle Flash
const weaponRig = new THREE.Group();
weaponRig.position.set(0.24, -0.17, -0.44);
camera.add(weaponRig);
const muzzleFlashGroup = new THREE.Group();
muzzleFlashGroup.position.set(0, 0.068, 0.24);
muzzleFlashGroup.visible = false;
const muzzleMat = new THREE.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.95 });
const muzzleCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
muzzleFlashGroup.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), muzzleCoreMat));
for (let i = 0; i < 6; i++) {
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 4), muzzleMat);
  const ang = (i / 6) * Math.PI * 2;
  spike.rotation.z = ang; spike.rotation.x = Math.PI * 0.42;
  spike.position.set(Math.cos(ang) * 0.05, Math.sin(ang) * 0.05, 0.04);
  muzzleFlashGroup.add(spike);
}
weaponRig.add(muzzleFlashGroup);

// Diegetic Revolver Barrel Bloodline Charge Gauge (fills 0 -> 50 kills along the top & inner-left barrel!)
// When the glowing crimson bloodline reaches the muzzle tip (50/50), Right-Click Truth-Glasses is ready!
const BARREL_GAUGE_LEN = 0.175;
const barrelGaugeGroup = new THREE.Group();
const barrelSlotMat = new THREE.MeshBasicMaterial({ color: 0x0b0f17 });
const barrelBloodMat = new THREE.MeshBasicMaterial({ color: 0xff1022 });
const barrelGlowMat = new THREE.MeshBasicMaterial({ color: 0xff3048, transparent: true, opacity: 0.45 });
const barrelFillBars = [];
const barrelGlowBars = [];
for (const [bx, by, bw, bh] of [
  [0.0, 0.090, 0.0045, 0.0035],    // Top barrel rib bloodline
  [-0.018, 0.072, 0.0035, 0.0048]  // Inner-left barrel flank bloodline (directly facing player camera!)
]) {
  const slot = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, BARREL_GAUGE_LEN), barrelSlotMat);
  slot.position.set(bx, by, 0.045 + BARREL_GAUGE_LEN * 0.5);
  barrelGaugeGroup.add(slot);

  const fillPivot = new THREE.Group();
  fillPivot.position.set(bx, by, 0.045);
  const fillMesh = new THREE.Mesh(new THREE.BoxGeometry(bw * 1.15, bh * 1.15, BARREL_GAUGE_LEN), barrelBloodMat);
  fillMesh.position.z = BARREL_GAUGE_LEN * 0.5;
  const glowMesh = new THREE.Mesh(new THREE.BoxGeometry(bw * 2.4, bh * 2.4, BARREL_GAUGE_LEN), barrelGlowMat);
  glowMesh.position.z = BARREL_GAUGE_LEN * 0.5;
  fillPivot.add(fillMesh, glowMesh);
  barrelGaugeGroup.add(fillPivot);
  barrelFillBars.push(fillPivot);
  barrelGlowBars.push(glowMesh);
}
weaponRig.add(barrelGaugeGroup);

// ==============================================================================
// FIRST-PERSON SCULPTED OBSIDIAN CRYSTAL LEFT HAND + FLOATING OBSIDIAN CORE!
// ==============================================================================
const leftHandRig = new THREE.Group();
const LEFT_HAND_REST = new THREE.Vector3(-0.26, -0.20, -0.44);
leftHandRig.position.copy(LEFT_HAND_REST);
camera.add(leftHandRig);

// Sleek floating faceted obsidian crystal core hovering ABOVE the left hand:
// Acts as a live 3D diegetic HP gauge — full HP = 100% glowing crimson red; taking damage drains
// from top down revealing dark reflective obsidian; critical 1 HP leaves only a pulsing red tip at the bottom!
const floatingCoreUniforms = {
  uHpRatio: { value: 1.0 },
  uTime: { value: 0.0 },
  uExtractColor: { value: new THREE.Color(0xff1022) },
  uExtractMix: { value: 0.0 }
};
const matFloatingCore = new THREE.ShaderMaterial({
  uniforms: floatingCoreUniforms,
  side: THREE.DoubleSide,
  vertexShader: `
    varying float vLocalY;
    varying vec3 vViewNormal;
    varying vec3 vViewPos;
    void main() {
      vLocalY = position.y;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vViewPos = -mvPos.xyz;
      vViewNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform float uHpRatio;
    uniform float uTime;
    uniform vec3 uExtractColor;
    uniform float uExtractMix;
    varying float vLocalY;
    varying vec3 vViewNormal;
    varying vec3 vViewPos;
    void main() {
      // Faceted crystal normal from screen-space derivatives
      vec3 fNorm = normalize(cross(dFdx(vViewPos), dFdy(vViewPos)));
      vec3 vDir = normalize(vViewPos);
      vec3 lDir = normalize(vec3(0.45, 0.80, 0.55));
      float diff = max(dot(fNorm, lDir), 0.0);
      float spec = pow(max(dot(reflect(-lDir, fNorm), vDir), 0.0), 22.0);
      float fres = pow(1.0 - max(dot(fNorm, vDir), 0.0), 2.4);

      // Normalized vertical height from bottom tip (0.0) to top tip (1.0)
      float h = clamp((vLocalY + 0.024) / 0.048, 0.0, 1.0);
      float fill = clamp(uHpRatio, 0.0, 1.0);
      float isRed = 1.0 - smoothstep(fill - 0.022, fill + 0.022, h);

      // Dark metallic obsidian (depleted upper half)
      vec3 obsCol = vec3(0.055, 0.075, 0.115) * (0.45 + 0.75 * diff) + vec3(0.32, 0.42, 0.58) * (spec * 0.75 + fres * 0.42);
      // Vivid crimson blood-crystal (remaining HP lower half)
      float pulse = (fill <= 0.18 && fill > 0.0) ? (0.82 + 0.35 * sin(uTime * 8.5)) : (0.94 + 0.08 * sin(uTime * 3.0));
      vec3 redCol = vec3(0.95, 0.06, 0.14) * (0.55 + 0.65 * diff) * pulse + vec3(1.0, 0.45, 0.50) * (spec * 0.85 + fres * 0.55);

      vec3 col = mix(obsCol, redCol, isRed);
      // Glowing meniscus waterline when partially damaged
      if (fill > 0.02 && fill < 0.98) {
        float rim = 1.0 - smoothstep(0.0, 0.055, abs(h - fill));
        col += vec3(1.0, 0.35, 0.38) * rim * 0.65;
      }
      // Momentary soul-extraction color flash when absorbing a word core
      vec3 extCol = uExtractColor * (0.75 + 0.55 * diff) + vec3(1.0) * spec * 0.75;
      col = mix(col, extCol, clamp(uExtractMix, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `
});
const floatingCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), matFloatingCore);
floatingCoreMesh.scale.set(0.95, 1.42, 0.95);
floatingCoreMesh.position.set(0.018, 0.074, -0.055);
leftHandRig.add(floatingCoreMesh);

const leftPalmAnchor = new THREE.Object3D();
leftPalmAnchor.position.set(0.018, 0.072, -0.055);
leftHandRig.add(leftPalmAnchor);

const leftFingers = [];
let leftThumbPivot = null;

// Left Hand Stab+Clench State, Revolver Inspect State & Word Extraction Soul-Tethers
let handExtractTimer = 0;
const HAND_EXTRACT_DUR = 0.82;
let revolverInspectTimer = 0;
const REVOLVER_INSPECT_DUR = 3.0;
let revolverInspectClickStep = 0;
let revolverCylinderPart = null;
const wordTethers = [];
const capturedWordsMap = new Map(); // word -> { def, count }

function recordCapturedWord(def) {
  if (!def || !def.word) return;
  const key = def.word.toLowerCase();
  const prev = capturedWordsMap.get(key);
  capturedWordsMap.set(key, { def, count: prev ? prev.count + 1 : 1 });
}

function renderCapturedWordsUI() {
  const listEl = document.getElementById('captured-words-list');
  const countEl = document.getElementById('captured-words-count');
  const entries = Array.from(capturedWordsMap.values());
  if (countEl) countEl.textContent = `${entries.length} / ${ALL_WORDS.length} 词`;
  if (!listEl) return;
  if (entries.length === 0) {
    listEl.innerHTML = '<div style="font-size:11px;color:#7a8599;padding:6px 0;">暂未抽离单词（爆头击碎或右键破核即可从丧尸身上抽离单词）</div>';
    return;
  }
  listEl.innerHTML = entries.map(({ def, count }) => `
    <div class="cap-chip" style="border-left-color:${def.hex || '#00b8ff'}">
      <div class="cap-top">
        <span class="cap-w" style="color:${def.hex || '#111216'}">${def.word.toUpperCase()}</span>
        <span class="cap-cnt">×${count}</span>
      </div>
      <div class="cap-meta">${def.phonetic || ''} ${def.cn || ''}</div>
    </div>
  `).join('');
}

function triggerHandExtract(originWorld, hexColor = 0xff1022, wordDef = null, skipRecord = false) {
  const isDiff0 = (difficulty === 'diff0');
  let col = hexColor || 0xff1022;
  if (!skipRecord && !isDiff0) {
    const def = wordDef || ALL_WORDS[Math.floor(Math.random() * ALL_WORDS.length)];
    if (def) recordCapturedWord(def);
    col = (def && def.color) ? def.color : col;
  } else if (isDiff0 && !skipRecord) {
    col = 0xff1022;
  }

  // Trigger Left Obsidian Hand Stab -> Clench & flash floating HP crystal with extracted word color!
  handExtractTimer = HAND_EXTRACT_DUR;
  floatingCoreUniforms.uExtractColor.value.setHex(col);
  floatingCoreUniforms.uExtractMix.value = 1.0;

  // Spawn glowing extraction tether line + zipping crystal word-orb from zombie -> player's clenching left hand!
  const linePts = [originWorld.clone(), originWorld.clone(), originWorld.clone()];
  const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
  const lineMat = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.96 });
  const lineMesh = new THREE.Line(lineGeo, lineMat);
  lineMesh.frustumCulled = false;
  scene.add(lineMesh);

  const orbMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1.0 });
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), orbMat);
  orb.position.copy(originWorld);
  scene.add(orb);

  wordTethers.push({
    start: originWorld.clone(),
    lineMesh, lineGeo, lineMat,
    orb, orbMat,
    age: 0, life: 0.56
  });
}

const loader = new GLTFLoader();
let zombieCrystalTemplate = null;
let zombieClips = [];
const loadGLB = (url) => new Promise((res, rej) => loader.load(url, res, undefined, rej));

// Settings Persistence + 4-Tier Difficulty System:
// - diff0      (难度：0)   : 0 cores all run, pure FPS shooting, CANNOT enter Train Station
// - primary    (难度：小学) : 1 core/z, full word shown (street & train), can enter Train
// - highschool (难度：高中) : 2 cores/z, half word shown (street & train), can enter Train
// - college    (难度：大学) : 3 cores/z, blind spelling / no word shown (street & train), can enter Train
const DIFF_CONFIGS = {
  diff0:      { id: 'diff0',      label: '难度：0',   coresPerZ: 0, wordDisplay: 'full', canEnterStation: true },
  primary:    { id: 'primary',    label: '难度：小学', coresPerZ: 1, wordDisplay: 'full', canEnterStation: true },
  highschool: { id: 'highschool', label: '难度：高中', coresPerZ: 2, wordDisplay: 'half', canEnterStation: true },
  college:    { id: 'college',    label: '难度：大学', coresPerZ: 3, wordDisplay: 'none', canEnterStation: true }
};
let difficulty = localStorage.getItem('mrz_diff') || 'primary';
if (!DIFF_CONFIGS[difficulty]) difficulty = 'primary';
function getDiffCfg() { return DIFF_CONFIGS[difficulty] || DIFF_CONFIGS.primary; }
function setDifficulty(newDiff) {
  if (!DIFF_CONFIGS[newDiff]) return;
  difficulty = newDiff;
  localStorage.setItem('mrz_diff', difficulty);
  document.querySelectorAll('.lvl-btn[data-diff]').forEach((b) => b.classList.toggle('active', b.dataset.diff === difficulty));
  updateHud();
}
let mouseSens = Number(localStorage.getItem('mrz_mouse_sens')) || 0.6;
const chCfg = {
  len:   Number(localStorage.getItem('mrz_ch_len'))   || 6,
  thick: Number(localStorage.getItem('mrz_ch_thick')) || 1.5,
  gap:   Number(localStorage.getItem('mrz_ch_gap'))   || 3,
  col:   localStorage.getItem('mrz_ch_col')           || '#111216'
};
function applyCrosshairSettings() {
  if (!reticle) return;
  reticle.style.setProperty('--ch-len', `${chCfg.len}px`);
  reticle.style.setProperty('--ch-thick', `${chCfg.thick}px`);
  reticle.style.setProperty('--ch-gap', `${chCfg.gap}px`);
  reticle.style.setProperty('--ch-col', chCfg.col);
}
applyCrosshairSettings();

function initSettingsUI() {
  const bindSlider = (id, valId, fmt, initial, cb) => {
    const el = document.getElementById(id), vEl = document.getElementById(valId);
    if (!el) return;
    el.value = String(initial);
    if (vEl) vEl.textContent = fmt(initial);
    el.addEventListener('input', () => {
      const v = Number(el.value);
      if (vEl) vEl.textContent = fmt(v);
      cb(v);
    });
  };
  bindSlider('set-sens', 'val-sens', (v) => `${v.toFixed(1)}x`, mouseSens, (v) => { mouseSens = v; localStorage.setItem('mrz_mouse_sens', String(v)); });
  bindSlider('set-ch-len', 'val-ch-len', (v) => `${v}px`, chCfg.len, (v) => { chCfg.len = v; localStorage.setItem('mrz_ch_len', String(v)); applyCrosshairSettings(); });
  bindSlider('set-ch-thick', 'val-ch-thick', (v) => `${v}px`, chCfg.thick, (v) => { chCfg.thick = v; localStorage.setItem('mrz_ch_thick', String(v)); applyCrosshairSettings(); });
  bindSlider('set-ch-gap', 'val-ch-gap', (v) => `${v}px`, chCfg.gap, (v) => { chCfg.gap = v; localStorage.setItem('mrz_ch_gap', String(v)); applyCrosshairSettings(); });

  document.querySelectorAll('#ch-swatches .swatch').forEach((sw) => {
    sw.classList.toggle('active', sw.dataset.col === chCfg.col);
    sw.addEventListener('click', () => {
      chCfg.col = sw.dataset.col;
      localStorage.setItem('mrz_ch_col', chCfg.col);
      document.querySelectorAll('#ch-swatches .swatch').forEach((s) => s.classList.toggle('active', s === sw));
      applyCrosshairSettings();
    });
  });

  document.querySelectorAll('.lvl-btn[data-diff]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.diff === difficulty);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setDifficulty(btn.dataset.diff);
    });
  });

  document.querySelectorAll('.lvl-btn[data-act]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode === 'SETTINGS') toggleSettings(false);
      loadAct(btn.dataset.act, false);
    });
  });
  document.getElementById('btn-unseal-horde')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = e.currentTarget;
    if (!currentAct || currentAct.id !== 'act2_street') {
      if (mode === 'SETTINGS') toggleSettings(false);
      loadAct('act2_street', false);
      const firstEnc = currentAct && currentAct.checkEncounterTrigger(baseCamPos);
      if (firstEnc) spawnEncounter(firstEnc);
    } else if (mode === 'SETTINGS') {
      toggleSettings(false);
    }
    if (currentAct && currentAct.unsealHorde) {
      const nowUnsealed = currentAct.isHordeUnsealed && currentAct.isHordeUnsealed();
      if (nowUnsealed && currentAct.sealHorde) {
        currentAct.sealHorde();
        btn.classList.remove('active');
        btn.textContent = '开启尸海模式';
        flashWord('尸海模式已关闭', '#00b8ff');
      } else {
        currentAct.unsealHorde();
        btn.classList.add('active');
        btn.textContent = '尸海模式进行中（点击关闭）';
        flashWord('尸海模式 · 开启！', '#ff1022');
      }
    }
  });

  document.getElementById('settings-close')?.addEventListener('click', () => toggleSettings(false));

  // Staged Point-Allocation Panel: use − / + to preview adjustments across branches, then click 「确认分配」 to commit!
  const stagedPts = { hp: 0, multi: 0, bt: 0, smite: 0 };
  const getStagedTotal = () => stagedPts.hp + stagedPts.multi + stagedPts.bt + stagedPts.smite;
  const resetStaged = () => { stagedPts.hp = 0; stagedPts.multi = 0; stagedPts.bt = 0; stagedPts.smite = 0; };
  window._resetStagedPts = resetStaged;

  const adjustStaged = (key, delta) => {
    if (mode !== 'UPGRADE') return;
    const avail = skillPoints - getStagedTotal();
    if (delta > 0) {
      if (avail <= 0) return;
      if (key === 'multi' && multiShotLevel + stagedPts.multi >= 5) return;
      if (key === 'bt' && dictTimeLevel + stagedPts.bt >= 9) return;
      if (key === 'smite' && dictSmiteLevel + stagedPts.smite >= 30) return;
      stagedPts[key]++;
    } else if (delta < 0) {
      if (stagedPts[key] <= 0) return;
      stagedPts[key]--;
    }
    audio.playTypeTick();
    renderSkillTreeUI();
  };

  const commitStaged = () => {
    const total = getStagedTotal();
    if (mode !== 'UPGRADE' || total <= 0 || total > skillPoints) return;
    if (stagedPts.hp > 0) {
      hpUpgradeLevel += stagedPts.hp;
      maxHp += stagedPts.hp * 5;
      hp = Math.min(maxHp, hp + stagedPts.hp * 5);
      if (statHp) statHp.textContent = `${hp}/${maxHp}`;
    }
    multiShotLevel = Math.min(5, multiShotLevel + stagedPts.multi);
    dictTimeLevel = Math.min(9, dictTimeLevel + stagedPts.bt);
    dictSmiteLevel = Math.min(30, dictSmiteLevel + stagedPts.smite);
    skillPoints -= total;
    resetStaged();
    audio.playPurificationShot(true);
    renderSkillTreeUI();
  };

  window._stagedPts = stagedPts;
  window._getStagedTotal = getStagedTotal;
  window._pickUpgradeChoice = (idx) => {
    const keysMap = { 1: 'hp', 2: 'multi', 3: 'bt', 4: 'smite' };
    if (keysMap[idx]) adjustStaged(keysMap[idx], +1);
  };

  document.getElementById('upg-hp-minus')?.addEventListener('click', (e) => { e.stopPropagation(); adjustStaged('hp', -1); });
  document.getElementById('upg-hp-plus')?.addEventListener('click',  (e) => { e.stopPropagation(); adjustStaged('hp', +1); });
  document.getElementById('upg-ms-minus')?.addEventListener('click', (e) => { e.stopPropagation(); adjustStaged('multi', -1); });
  document.getElementById('upg-ms-plus')?.addEventListener('click',  (e) => { e.stopPropagation(); adjustStaged('multi', +1); });
  document.getElementById('upg-dt-minus')?.addEventListener('click', (e) => { e.stopPropagation(); adjustStaged('bt', -1); });
  document.getElementById('upg-dt-plus')?.addEventListener('click',  (e) => { e.stopPropagation(); adjustStaged('bt', +1); });
  document.getElementById('upg-ds-minus')?.addEventListener('click', (e) => { e.stopPropagation(); adjustStaged('smite', -1); });
  document.getElementById('upg-ds-plus')?.addEventListener('click',  (e) => { e.stopPropagation(); adjustStaged('smite', +1); });
  document.getElementById('upg-reset')?.addEventListener('click',    (e) => { e.stopPropagation(); resetStaged(); renderSkillTreeUI(); });
  document.getElementById('upg-confirm')?.addEventListener('click',  (e) => { e.stopPropagation(); commitStaged(); });
  document.getElementById('upg-continue')?.addEventListener('click', (e) => {
    e.stopPropagation();
    resetStaged();
    closeUpgradeModal();
  });
}

function renderSkillTreeUI() {
  const st = window._stagedPts || { hp: 0, multi: 0, bt: 0, smite: 0 };
  const totalStaged = (window._getStagedTotal ? window._getStagedTotal() : 0);
  const avail = Math.max(0, skillPoints - totalStaged);

  if (statSp) statSp.textContent = String(skillPoints);
  const spK = document.getElementById('stat-sp-k');
  if (spK) {
    spK.textContent = skillPoints > 0 ? `可加点 (+${skillPoints}) · 按 K` : '技能点 · 按 K';
    spK.style.color = skillPoints > 0 ? '#ff1022' : '';
  }
  const spVal = document.getElementById('upg-sp-val');
  if (spVal) spVal.textContent = String(avail);

  const hpNextLv = hpUpgradeLevel + st.hp;
  const msNextLv = multiShotLevel + st.multi;
  const dtNextLv = dictTimeLevel + st.bt;
  const dsNextLv = dictSmiteLevel + st.smite;

  const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  const setDis = (id, d) => { const el = document.getElementById(id); if (el) el.disabled = d; };

  setTxt('upg-hp-lv', st.hp > 0 ? `Lv.${hpUpgradeLevel}→${hpNextLv} · ${maxHp}→${maxHp + st.hp * 5} HP` : `Lv.${hpUpgradeLevel} · ${maxHp} HP`);
  setTxt('upg-ms-lv', st.multi > 0 ? `Lv.${multiShotLevel}→${msNextLv} / 5 · ${1 + msNextLv}连发` : (multiShotLevel >= 5 ? 'Lv.5 / 5 · 已满级 (6连发)' : `Lv.${multiShotLevel} / 5 · ${1 + multiShotLevel}连发`));
  setTxt('upg-dt-lv', st.bt > 0 ? `Lv.${dictTimeLevel}→${dtNextLv} / 9 · ${1 + dtNextLv}s` : (dictTimeLevel >= 9 ? 'Lv.9 / 9 · 已满级 (10s)' : `Lv.${dictTimeLevel} / 9 · ${1 + dictTimeLevel}s`));
  setTxt('upg-ds-lv', st.smite > 0 ? `Lv.${dictSmiteLevel}→${dsNextLv} / 30 · ${dsNextLv}%` : (dictSmiteLevel >= 30 ? 'Lv.30 / 30 · 已满级 (30%)' : `Lv.${dictSmiteLevel} / 30 · ${dictSmiteLevel}%`));

  setTxt('upg-hp-stage', st.hp > 0 ? `+${st.hp}` : '0');
  setTxt('upg-ms-stage', st.multi > 0 ? `+${st.multi}` : '0');
  setTxt('upg-dt-stage', st.bt > 0 ? `+${st.bt}` : '0');
  setTxt('upg-ds-stage', st.smite > 0 ? `+${st.smite}` : '0');

  setDis('upg-hp-minus', st.hp <= 0);
  setDis('upg-hp-plus',  avail <= 0);
  setDis('upg-ms-minus', st.multi <= 0);
  setDis('upg-ms-plus',  avail <= 0 || msNextLv >= 5);
  setDis('upg-dt-minus', st.bt <= 0);
  setDis('upg-dt-plus',  avail <= 0 || dtNextLv >= 9);
  setDis('upg-ds-minus', st.smite <= 0);
  setDis('upg-ds-plus',  avail <= 0 || dsNextLv >= 30);

  const hpBar = document.getElementById('upg-hp-bar');
  const msBar = document.getElementById('upg-ms-bar');
  const dtBar = document.getElementById('upg-dt-bar');
  const dsBar = document.getElementById('upg-ds-bar');
  if (hpBar) hpBar.style.width = `${Math.min(100, hpNextLv * 10)}%`;
  if (msBar) msBar.style.width = `${(msNextLv / 5) * 100}%`;
  if (dtBar) dtBar.style.width = `${(dtNextLv / 9) * 100}%`;
  if (dsBar) dsBar.style.width = `${(dsNextLv / 30) * 100}%`;

  const setCard = (id, hasLv, isStaged) => {
    const el = document.getElementById(id);
    el?.classList.toggle('has-lv', hasLv);
    el?.classList.toggle('staged', isStaged);
  };
  setCard('upg-maxhp', hpUpgradeLevel > 0, st.hp > 0);
  setCard('upg-multishot', multiShotLevel > 0, st.multi > 0);
  setCard('upg-dicttime', dictTimeLevel > 0, st.bt > 0);
  setCard('upg-dictsmite', dictSmiteLevel > 0, st.smite > 0);

  document.getElementById('tl-l1')?.classList.toggle('lit', hpNextLv > 0);
  document.getElementById('tl-l2')?.classList.toggle('lit', msNextLv > 0);
  document.getElementById('tl-r1')?.classList.toggle('lit', dtNextLv > 0);
  document.getElementById('tl-r2')?.classList.toggle('lit', dsNextLv > 0);
  document.getElementById('trunk-left')?.classList.toggle('lit', hpNextLv > 0 || msNextLv > 0);
  document.getElementById('trunk-right')?.classList.toggle('lit', dtNextLv > 0 || dsNextLv > 0);

  setDis('upg-reset', totalStaged <= 0);
  setDis('upg-confirm', totalStaged <= 0);
  setTxt('upg-confirm', totalStaged > 0 ? `确认分配 (+${totalStaged})` : '确认分配 (+0)');
}

function openSkillTreeModal() {
  if (mode === 'UPGRADE' || mode === 'VICTORY' || mode === 'GAMEOVER') return;
  if (window._resetStagedPts) window._resetStagedPts();
  restoreDestructibleMaterials();
  calloutLayer?.classList.remove('show');
  btTimerStrip?.classList.remove('show');
  dictTypedStr = '';
  dictFromBullet = false;
  mode = 'UPGRADE';
  upgradeOpenTime = performance.now();
  if (document.pointerLockElement) document.exitPointerLock();
  renderSkillTreeUI();
  upgradeModal?.classList.add('show');
}

function checkSkillUpgradeMilestone() {
  // Every 50 kills -> automatically heal +1 HP (up to maxHp)!
  let healed = 0;
  while (kills >= nextHealKills) {
    nextHealKills += 50;
    if (hp < maxHp) {
      hp = Math.min(maxHp, hp + 1);
      healed++;
    }
  }
  if (healed > 0) {
    if (statHp) statHp.textContent = `${hp}/${maxHp}`;
  }

  let gainedSp = 0;
  while (kills >= nextUpgradeKills) {
    nextUpgradeKills += 50;
    skillPoints++;
    gainedSp++;
  }
  if (gainedSp > 0 || healed > 0) {
    renderSkillTreeUI();
  }
}

function closeUpgradeModal() {
  if (window._resetStagedPts) window._resetStagedPts();
  upgradeModal?.classList.remove('show');
  mode = 'PLAY';
  if (started) requestLockSafe();
}
initSettingsUI();

function requestLockSafe() {
  if (!pointerLocked && document.pointerLockElement !== canvas) {
    try {
      const p = canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }
}

let prevModeBeforeSettings = 'PLAY';
function toggleSettings(force = null) {
  const open = (force !== null) ? force : (mode !== 'SETTINGS');
  if (open) {
    if (mode === 'SETTINGS') return;
    prevModeBeforeSettings = (mode === 'PLAY' || mode === 'BULLET' || mode === 'DICT') ? mode : 'PLAY';
    mode = 'SETTINGS';
    if (document.pointerLockElement) document.exitPointerLock();
    renderCapturedWordsUI();
    settingsModal?.classList.add('show');
  } else {
    if (mode !== 'SETTINGS') return;
    mode = prevModeBeforeSettings;
    settingsModal?.classList.remove('show');
    if (mode === 'PLAY' || mode === 'BULLET') requestLockSafe();
  }
}

function flashWord(txt, hex) {
  superFlash.textContent = txt;
  superFlash.style.color = hex || '#111216';
  superFlash.classList.add('show');
  setTimeout(() => superFlash.classList.remove('show'), 420);
}

// ==============================================================================
// ACT LOADING & ATMOSPHERE TRANSITIONS
// ==============================================================================
function applyActAtmosphere(atmo) {
  document.body.classList.toggle('dim-scene', !!atmo.isDim);
  scene.background.setHex(atmo.bg);
  scene.fog.color.setHex(atmo.fog);
  scene.fog.density = atmo.fogDensity;
  hemi.color.setHex(atmo.hemiSky);
  hemi.groundColor.setHex(atmo.hemiGround);
  hemi.intensity = atmo.hemiInt;
  sunKey.intensity = atmo.sunInt;
  bounceUp.intensity = atmo.bounceInt;
  backLight.intensity = atmo.backInt;
}

function loadAct(actId, withCurtain = false) {
  const target = ACTS[actId];
  if (!target) return;

  const commit = () => {
    if (currentAct) scene.remove(currentAct.group);
    currentAct = target;
    currentEncounter = null;
    currentAct.resetAct();
    // Restore any broken doors/props (with 2-shot HP) on act reload
    for (const d of (currentAct.destructibles || [])) {
      d.broken = false;
      d.hp = 2;
      if (d.mesh) d.mesh.visible = true;
    }
    scene.add(currentAct.group);
    applyActAtmosphere(currentAct.atmosphere);

    for (const z of activeZombies) scene.remove(z.root);
    activeZombies = [];
    breachQueue.length = 0;
  towerUsedWords.clear();
    breachSpawnTimer = 0;
    if (actId === 'act3_train') trainWordsCleared = 0;
    for (const h of bulletHoles) scene.remove(h.grp);
    bulletHoles.length = 0;
    // Clear previous Act's flying shards, tracers & bullets so Act transition is 100% crisp & stutter-free!
    for (const s of shards) scene.remove(s.mesh);
    shards.length = 0;
    for (const tr of tracers) scene.remove(tr.grp);
    tracers.length = 0;
    for (const b of activeBullets) { scene.remove(b.slugGrp); scene.remove(b.beamGrp); }
    activeBullets.length = 0;
    exitBulletTime();
    settlementModal?.classList.remove('show');

    const sp = currentAct.playerSpawn;
    playerGroundY = currentAct.getFloorHeight(sp.x, sp.z, sp.y !== undefined ? sp.y : 0);
    playerVelY = 0; playerAirY = 0; isGrounded = true;
    isCrouching = false; eyeHeight = 1.48; rollTimer = 0; iFrameTimer = 0;
    baseCamPos.set(sp.x, playerGroundY + 1.48, sp.z);
    yaw = sp.yaw || 0; pitch = 0;

    document.querySelectorAll('.lvl-btn[data-act]').forEach((b) => b.classList.toggle('active', b.dataset.act === actId));
    // Activate 30:00 train departure countdown banner if defined for this Act!
    if (currentAct.trainCountdownSec && currentAct.trainCountdownSec > 0) {
      trainCountdownRem = currentAct.trainCountdownSec;
      trainCountdownActive = true;
      if (countdownBannerEl) countdownBannerEl.textContent = currentAct.trainCountdownBanner || '赶紧登上列车';
      countdownHud?.classList.add('show');
    } else {
      trainCountdownActive = false;
      trainCountdownRem = 0;
      countdownHud?.classList.remove('show');
    }
    mode = 'PLAY';
    updateHud();
    if (started) requestLockSafe();
  };

  if (withCurtain && transitionCurtain) {
    mode = 'TRANSITION';
    if (transitionTitle) transitionTitle.textContent = target.name;
    if (transitionSub) transitionSub.textContent = target.actNumber === 2 ? '突破医院大门 · 穿越暮色街区前往车站' : '登上圣殿夜行车 · 逐节杀穿 10 节车厢';
    transitionCurtain.classList.add('show');
    setTimeout(() => {
      commit();
      setTimeout(() => transitionCurtain.classList.remove('show'), 750);
    }, 450);
  } else {
    commit();
  }
}

function updateHud() {
  if (!currentAct) return;
  const alive = activeZombies.filter((z) => !z.dying).length;
  const diffLabel = getDiffCfg().label;
  if (currentEncounter && currentEncounter.isBlackTide) {
    const goal = currentEncounter.targetKills || 300;
    if (statCycleK) {
      if (!getDiffCfg().canEnterStation) {
        statCycleK.textContent = `${diffLabel} · 不可进车站 · 场上 ${alive} 只`;
      } else {
        statCycleK.textContent = currentEncounter.cleared ? `${diffLabel} · 尸群清空 · 前往车站 →` : `${diffLabel} · 街头尸群 · 场上 ${alive} 只`;
      }
    }
    if (statWave) statWave.textContent = `${Math.min(goal, tideKills)} / ${goal}`;
    if (statKills) statKills.textContent = String(kills);
    if (statHp) statHp.textContent = `${hp}/${maxHp}`;
    checkSkillUpgradeMilestone();
    return;
  }
  const totalEnc = currentAct.encounters.length;
  const clearedCount = currentAct.encounters.filter((e) => e.cleared).length;
  let subTxt = '';
  if (currentAct.id === 'act3_train') {
    subTxt = `${diffLabel} · 列车抽检 ${trainWordsCleared}/100 词 · 第 ${Math.min(totalEnc, clearedCount + (alive > 0 ? 1 : 0))}/${totalEnc} 节`;
    if (statCycleK) statCycleK.textContent = subTxt;
    if (statWave) statWave.textContent = `${Math.min(100, trainWordsCleared)} / 100`;
    if (statKills) statKills.textContent = String(kills);
    if (statHp) statHp.textContent = `${hp}/${maxHp}`;
    checkSkillUpgradeMilestone();
    return;
  }
  if (alive > 0 && currentEncounter) {
    subTxt = currentEncounter.isDifficultySelector ? '击碎任一丧尸 · 直接切入对应难度关卡' : `${diffLabel} · ${currentEncounter.name} · 剩 ${alive} 只`;
  } else if (currentAct.isExitUnlocked && currentAct.isExitUnlocked() && currentAct.nextActId) {
    subTxt = `${diffLabel} · 出口绿灯解锁 · 向前推进 →`;
  } else {
    subTxt = `${diffLabel} · ${currentAct.name} · 向前推进`;
  }
  if (statCycleK) statCycleK.textContent = subTxt;
  if (statWave) statWave.textContent = `${Math.min(totalEnc, clearedCount + (alive > 0 ? 1 : 0))} / ${totalEnc}`;
  if (statKills) statKills.textContent = String(kills);
  if (statHp) statHp.textContent = `${hp}/${maxHp}`;
  checkSkillUpgradeMilestone();
}

// ==============================================================================
// ENCOUNTER SPAWNING & PROGRESSION (ZERO ENDLESS RESPAWNING!)
// ==============================================================================
let tideKills = 0, tideSpawnedTotal = 0, trainWordsCleared = 0;
const breachQueue = [];
let breachSpawnTimer = 0;

function selectDifficultyAndLaunch(diffId, launchDelayMs = 340) {
  if (!DIFF_CONFIGS[diffId]) return;
  setDifficulty(diffId);
  if (currentEncounter) currentEncounter.cleared = true;
  // Remove ALL selector zombies (including the one just killed!) cleanly from scene
  for (const other of activeZombies) {
    other.dying = true;
    scene.remove(other.root);
  }
  activeZombies = [];
  exitDictOnly();
  flashWord(`${DIFF_CONFIGS[diffId].label}`, '#00d66b');
  if (currentAct && currentAct.isDemoTower) {
    if (currentAct.onModeSelected) currentAct.onModeSelected(false);
    flashWord(DIFF_CONFIGS[diffId].label + ' · 开枪打碎楼顶门下楼！', '#00d66b');
    updateHud();
    return;
  }
  setTimeout(() => {
    loadAct('act2_street', false);
    const firstEnc = currentAct && currentAct.checkEncounterTrigger(baseCamPos);
    if (firstEnc) spawnEncounter(firstEnc);
  }, launchDelayMs);
}

function returnToRoom204OnDeath() {
  kills = 0; maxHp = 20; hp = 20;
  hpUpgradeLevel = 0; multiShotLevel = 0; dictTimeLevel = 0; dictSmiteLevel = 0;
  skillPoints = 0; nextHealKills = 50; nextUpgradeKills = 50; hordeDictCharge = 0;
  if (window._resetStagedPts) window._resetStagedPts();
  upgradeModal?.classList.remove('show');
  exitDictOnly();
  renderSkillTreeUI();
  const retryAct = (currentAct && currentAct.isDemoTower) ? 'demo_tower' : 'act1_hospital';
  loadAct(retryAct, false);
  const firstEnc = currentAct && currentAct.checkEncounterTrigger(baseCamPos);
  if (firstEnc) spawnEncounter(firstEnc);
  updateHud();
  flashWord(retryAct === 'demo_tower' ? '信仰归零 · 返回露天楼顶' : '信仰归零 · 返回 204 病房', '#ff1022');
}

function launchHordeModeDirectly(launchDelayMs = 720) {
  setDifficulty('diff0');
  hordeDictCharge = 0;
  if (currentEncounter) currentEncounter.cleared = true;
  for (const other of activeZombies) {
    other.dying = true;
    scene.remove(other.root);
  }
  activeZombies = [];
  exitDictOnly();
  flashWord('尸海模式 · 全面爆发！', '#ff1022');
  if (currentAct && currentAct.isDemoTower) {
    if (currentAct.onModeSelected) currentAct.onModeSelected(true);
    flashWord('血海模式 · 开枪打碎楼顶门下楼！', '#ff1022');
    updateHud();
    return;
  }
  setTimeout(() => {
    loadAct('act2_street', false);
    const firstEnc = currentAct && currentAct.checkEncounterTrigger(baseCamPos);
    if (firstEnc) spawnEncounter(firstEnc);
    if (currentAct && currentAct.unsealHorde) currentAct.unsealHorde();
    updateHud();
  }, launchDelayMs);
}

const matRedHeadCore = makeCrystalMat(0xff1022);
matRedHeadCore.depthTest = true;
matRedHeadCore.transparent = true;
matRedHeadCore.opacity = 0.94;
const headCoreGeo = new THREE.OctahedronGeometry(0.068, 0);
const redHeadCores = [];
function attachRedHeadCore(zMesh) {
  if (!zMesh || zMesh.userData.hasRedHeadCore) return;
  const head = findBone(zMesh, 'Head') || zMesh;
  const core = new THREE.Mesh(headCoreGeo, matRedHeadCore);
  core.scale.set(0.88, 1.08, 0.88);
  core.position.set(0, 0.02, 0.13); // Slightly forward on face so skull never hides it, while depthTest:true blocks ALL walls!
  core.visible = (mode === 'DICT');
  head.add(core);
  redHeadCores.push(core);
  zMesh.userData.hasRedHeadCore = true;
}

function spawnSingleUnit(xPos, zPos, isGrunt, wordsPerZ, usedFirstWords, forcedWord = null, headTagCfg = null) {
  if (!zombieCrystalTemplate) return;
  let defs = [];
  if (!isGrunt) {
    if (Array.isArray(forcedWord)) {
      defs = forcedWord.slice();
    } else if (forcedWord) {
      defs = [forcedWord];
      if (wordsPerZ > 1) {
        const extra = ((currentAct && currentAct.isDemoTower) ? pickTowerUniqueWeakpoints(wordsPerZ, towerUsedWords, (headTagCfg && headTagCfg.topics) || null) : pickWeakpointsForZombie(wordsPerZ - 1, usedFirstWords, !!currentAct.hospitalWordTheme))
          .filter((w) => w.slot !== forcedWord.slot && w.id !== forcedWord.id);
        defs = defs.concat(extra.slice(0, wordsPerZ - 1));
      }
    } else {
      defs = (currentAct && currentAct.isDemoTower) ? pickTowerUniqueWeakpoints(wordsPerZ, towerUsedWords, (headTagCfg && headTagCfg.topics) || null) : pickWeakpointsForZombie(wordsPerZ, usedFirstWords, !!currentAct.hospitalWordTheme);
    }
  }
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

  // Optional diegetic 3D floating tutorial tag directly above zombie's head ("左键开枪" / "右键开枪")!
  if (headTagCfg && headTagCfg.headTag) {
    const tTex = makeDiegeticTextTexture(headTagCfg.headTag, headTagCfg.headSub || '', '#ffffff', 'rgba(17,18,22,0.88)', headTagCfg.headColor || '#ff1022');
    const spMat = new THREE.SpriteMaterial({ map: tTex, transparent: true, depthTest: true });
    const spr = new THREE.Sprite(spMat);
    spr.scale.set(1.22, 0.50, 1);
    spr.position.set(0, 2.28, 0);
    spr.raycast = () => {}; // Floating overhead tags never block bullets or LOS!
    root.add(spr);
  }

  const weakpoints = defs.map((def) => {
    const info = buildCrystalWeakpointProp(def, mesh, makeCrystalMat);
    return { def, prop: info.prop, targets: info.targets, shattered: false };
  });
  // Non-word grunt zombies display a glowing crimson crystal core right on their Head (1-shot headshot target!)
  if (isGrunt) attachRedHeadCore(mesh);

  const refY = (headTagCfg && headTagCfg.y !== undefined) ? headTagCfg.y : ((headTagCfg && headTagCfg.lockedBuilding && headTagCfg.lockedBuilding.floorY !== undefined) ? headTagCfg.lockedBuilding.floorY : 0);
  const yPos = currentAct.getFloorHeight(xPos, zPos, refY);
  root.position.set(xPos, yPos, zPos);
  if (headTagCfg && headTagCfg.isBoss) root.scale.setScalar(1.18);
  else if (!isGrunt && wordsPerZ >= 2) root.scale.setScalar(1.06);
  scene.add(root);

  const mixer = new THREE.AnimationMixer(mesh);
  const walkClip = THREE.AnimationClip.findByName(zombieClips, 'ZombieWalk') || zombieClips[0];
  const stagClip = THREE.AnimationClip.findByName(zombieClips, 'ZombieStagger');
  const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
  const stagAction = stagClip ? mixer.clipAction(stagClip) : null;
  if (walkAction) {
    walkAction.timeScale = 2.6 + Math.random() * 0.6;
    walkAction.time = Math.random() * 1.6;
    walkAction.play();
  }
  if (stagAction) {
    stagAction.setLoop(THREE.LoopOnce, 1);
    stagAction.clampWhenFinished = false;
  }

  activeZombies.push({
    root, mesh, mixer, walkAction, stagAction, weakpoints,
    isGrunt,
    isStationBoss: !!(headTagCfg && headTagCfg.isBoss),
    isSelector: !!(headTagCfg && headTagCfg.isSelector),
    diffChoice: (headTagCfg && headTagCfg.diffChoice) || null,
    lockedBuilding: (headTagCfg && headTagCfg.lockedBuilding) || null,
    alerted: false,
    chaseTime: 0,
    losCheckCd: Math.random() * 0.25,
    bodyHp: isGrunt ? ((headTagCfg && headTagCfg.isSelector) ? 2 : 5) : 999,
    dying: false, phase: Math.random() * Math.PI * 2,
    // Base top speed; ramps smoothly from 0.5x -> 1.0x as zombie accelerates during pursuit!
    speed: ((isGrunt ? 0.92 : 0.74) + Math.random() * 0.18 + (currentAct.actNumber - 1) * 0.08) * 4.0
  });
}

function releaseBuildingSwarm(bp) {
  if (!bp || bp.released) return;
  bp.released = true;
  const dz = bp.doorZ !== undefined ? bp.doorZ : bp.z;
  // Sort this building's evenly-distributed 1F zombies by distance to the doorway -> wake them up gradually front-to-back!
  const insiders = activeZombies.filter((z) => !z.dying && z.lockedBuilding === bp);
  insiders.sort((a, b) => Math.hypot(a.root.position.x - bp.doorX, a.root.position.z - dz) - Math.hypot(b.root.position.x - bp.doorX, b.root.position.z - dz));
  insiders.forEach((z, idx) => {
    z.lockedBuilding = null;
    z.alerted = true;
    z.wakeDelay = idx * 0.45; // Gradual staggered emergence instead of all lunging at once!
    z.exitWaypoint = { x: bp.doorX + (bp.dirX || 0) * 1.1, z: dz + (bp.dirZ || 0) * 1.1 };
  });
  const dCfg = getDiffCfg();
  const cores = dCfg.coresPerZ;
  const isGrunt = (cores === 0);
  for (let k = 0; k < bp.count; k++) {
    const depthOff = 3.2 + Math.random() * 4.2;
    const latOff = (Math.random() - 0.5) * 6.0;
    breachQueue.push({
      buildingId: bp.id,
      x: bp.dirZ ? (bp.doorX + latOff * 0.55) : (bp.doorX - (bp.dirX || 0) * depthOff),
      z: bp.dirZ ? (dz - bp.dirZ * depthOff) : (bp.z + latOff),
      y: bp.floorY,
      topics: bp.topics,
      exitWaypoint: { x: bp.doorX + (bp.dirX || 0) * 1.1, z: dz + (bp.dirZ || 0) * 1.1 },
      isGrunt,
      cores,
      forcedWord: null
    });
  }
}

function spawnEncounter(enc) {
  if (!zombieCrystalTemplate || !enc || enc.triggered) return;
  enc.triggered = true;
  if (!enc.isStationBoss) {
    currentEncounter = enc;
    tideKills = 0;
    tideSpawnedTotal = 0;
  }
  const usedFirstWords = new Set();
  const dCfg = getDiffCfg();

  for (let i = 0; i < enc.spawns.length; i++) {
    const sp = enc.spawns[i];
    let isGrunt = (sp.isCore === false);
    let cores = enc.wordsPerZ || 1;
    // Apply 4-tier difficulty rules dynamically for Act 2 Street & Act 3 Train:
    if (currentAct && (currentAct.id === 'act2_street' || (currentAct.isDemoTower && !enc.isDifficultySelector && !enc.isOutdoorHorde))) {
      if (enc.isStationBoss) {
        isGrunt = (dCfg.coresPerZ === 0);
        cores = isGrunt ? 0 : Math.max(2, dCfg.coresPerZ);
      } else {
        isGrunt = (dCfg.coresPerZ === 0);
        cores = dCfg.coresPerZ;
      }
    } else if (currentAct && currentAct.id === 'act3_train' && dCfg.coresPerZ === 0) {
      isGrunt = true;
      cores = 0;
    }
    const xPos = sp.isSelector ? sp.x : (sp.x + (Math.random() - 0.5) * 0.35);
    const zPos = sp.isSelector ? sp.z : (sp.z + (Math.random() - 0.5) * 0.35);
    const forcedSpec = isGrunt ? null : (sp.forcedWords || sp.forcedWord || null);
    spawnSingleUnit(xPos, zPos, isGrunt, cores, usedFirstWords, forcedSpec, (sp.headTag || sp.isBoss || sp.isSelector || sp.lockedBuilding) ? sp : null);
    if (!enc.isStationBoss) tideSpawnedTotal++;
  }
  updateHud();
}

function triggerZombieStagger(z) {
  if (!z) return;
  z.chaseTime = 0; // Staggering / knockback breaks sprint momentum so it must accelerate again!
  if (!z.stagAction || !z.walkAction) return;
  z.stagAction.reset().setEffectiveWeight(1).play();
  z.walkAction.crossFadeTo(z.stagAction, 0.06, false);
  setTimeout(() => {
    if (activeZombies.includes(z) && !z.dying && z.walkAction && z.stagAction) {
      z.walkAction.reset().setEffectiveWeight(1).play();
      z.stagAction.crossFadeTo(z.walkAction, 0.22, false);
    }
  }, 460);
}

function checkEncounterCleared(killedZombie = null) {
  // Hospital Difficulty Selector: killing ANY of the 4 difficulty zombies immediately locks in that difficulty & switches stage!
  if (killedZombie && killedZombie.isSelector && killedZombie.diffChoice) {
    selectDifficultyAndLaunch(killedZombie.diffChoice);
    return;
  }

  // If the Station Dual-Core Boss ("真相是痛苦的") was just purified -> unlock Union Station Gate (only if difficulty allows station!)
  if (killedZombie && killedZombie.isStationBoss && currentAct) {
    const bossEnc = currentAct.encounters.find((e) => e.isStationBoss);
    if (bossEnc) bossEnc.cleared = true;
    if (getDiffCfg().canEnterStation) currentAct.unlockExit();
    updateHud();
    return;
  }

  const remaining = activeZombies.filter((z) => !z.dying).length;
  if (currentEncounter && currentEncounter.isBlackTide && !currentEncounter.cleared) {
    if (killedZombie) tideKills++;
    const goal = currentEncounter.targetKills || 300;
    // Reinforce pure no-core grunts ONLY if not a building-sealed breach horde!
    if (!currentEncounter.buildingSealedHorde) {
      while (tideSpawnedTotal < goal && activeZombies.filter((z) => !z.dying && z.isGrunt).length < (currentEncounter.maxConcurrent || 28)) {
        const pool = currentEncounter.reserveSpawns || [{ x: 0, z: -12 }];
        const ahead = pool.filter((p) => p.z < baseCamPos.z - 6.0);
        const pick = (ahead.length > 0 ? ahead : pool)[Math.floor(Math.random() * (ahead.length > 0 ? ahead.length : pool.length))];
        const isGrunt = currentEncounter.pureGruntsOnly ? true : (tideSpawnedTotal % 3 !== 1);
        spawnSingleUnit(pick.x + (Math.random() - 0.5) * 2.2, pick.z + (Math.random() - 0.5) * 2.2, isGrunt, 2, new Set());
        tideSpawnedTotal++;
      }
    }
    updateHud();
    if (tideKills < goal) return;
  } else {
    updateHud();
    if (remaining > 0 || !currentEncounter || currentEncounter.cleared) return;
  }
  if (!currentEncounter || currentEncounter.cleared) return;

  currentEncounter.cleared = true;
  if (currentAct.onEncounterCleared) currentAct.onEncounterCleared(currentEncounter);
  hp = Math.min(maxHp, hp + 1);
  if (statHp) statHp.textContent = `${hp}/${maxHp}`;

  const allCleared = currentAct.encounters.every((e) => e.cleared);
  if (allCleared) {
    if (currentAct.isFinalAct) {
      openSettlementScreen();
    } else {
      currentAct.unlockExit();
    }
  }
  updateHud();
}

function openSettlementScreen() {
  mode = 'VICTORY';
  if (document.pointerLockElement) document.exitPointerLock();
  const s = tracker.getSummary(kills);
  const mins = Math.floor(s.elapsedSec / 60), secs = s.elapsedSec % 60;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('settle-kills', String(s.kills));
  setTxt('settle-acc', `${s.accuracy}%`);
  setTxt('settle-volley', `${s.bestVolley} 连击`);
  setTxt('settle-time', `${mins}:${secs < 10 ? '0' : ''}${secs}`);
  setTxt('settle-mastered', `${s.masteredCount} / 24 词`);

  const listEl = document.getElementById('settle-missed-list');
  if (listEl) {
    if (s.missedList.length === 0) {
      listEl.innerHTML = '<div style="color:#00a855;font-weight:700;padding:8px 0;">零失误！本局所有单词一次精准净化！</div>';
    } else {
      listEl.innerHTML = s.missedList.slice(0, 8).map(({ def, count }) => `
        <div class="miss-row">
          <span class="miss-w" style="color:${def.hex}">${def.word.toUpperCase()}</span>
          <span class="miss-ph">${def.phonetic}</span>
          <span class="miss-cn">${def.cn}</span>
          <span class="miss-cnt">失误 ${count} 次</span>
        </div>
      `).join('');
    }
  }
  settlementModal?.classList.add('show');
}

// ==============================================================================
// VFX: PHYSICAL HOLY BULLETS, TRAJECTORY RIBBONS, SHATTER & BULLET HOLES
// ==============================================================================
const shards = [], tracers = [], activeBullets = [];
const triGeo = new THREE.TetrahedronGeometry(0.072, 0);
const pageGeo = new THREE.PlaneGeometry(0.14, 0.19);
const pageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, side: THREE.DoubleSide });
const bulletHeadGeo = new THREE.ConeGeometry(0.022, 0.095, 5);
bulletHeadGeo.rotateX(Math.PI * 0.5);
const trailRingGeo = new THREE.RingGeometry(0.022, 0.042, 6);

function spawnTrailRing(pos, dir, hexCol, life = 0.72, expand = 1.6) {
  const mat = new THREE.MeshBasicMaterial({ color: hexCol, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const r = new THREE.Mesh(trailRingGeo, mat);
  r.position.copy(pos); r.lookAt(pos.clone().add(dir)); scene.add(r);
  tracers.push({ grp: r, mats: [mat], baseOpacities: [0.78], age: 0, life, expandRate: expand, timeDilated: true });
}

function spawnHolyBullet(fromWorld, toWorld, accentHex, onImpact) {
  const dir = toWorld.clone().sub(fromWorld);
  const totalLen = Math.max(0.2, dir.length());
  dir.normalize();

  const slugGrp = new THREE.Group();
  slugGrp.add(new THREE.Mesh(bulletHeadGeo, new THREE.MeshBasicMaterial({ color: 0xffffff })));
  const halo = new THREE.Mesh(bulletHeadGeo, new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.85 }));
  halo.scale.set(1.55, 1.55, 1.35); slugGrp.add(halo);
  slugGrp.position.copy(fromWorld); slugGrp.lookAt(toWorld); scene.add(slugGrp);

  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96 });
  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.58 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x121824, transparent: true, opacity: 0.34 });
  const beamGrp = new THREE.Group();
  beamGrp.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.018, 1, 6), darkMat),
    new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.012, 1, 6), glowMat),
    new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 1, 6), coreMat)
  );
  beamGrp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  beamGrp.position.copy(fromWorld); beamGrp.scale.set(1, 0.001, 1); scene.add(beamGrp);

  activeBullets.push({
    from: fromWorld.clone(), to: toWorld.clone(), dir, totalLen, dist: 0,
    speed: Math.max(26, totalLen / 0.14), nextRingDist: 0.38,
    slugGrp, beamGrp, coreMat, glowMat, darkMat, accentHex, onImpact
  });
}

// Cracked Concrete Crater Texture for Building Surface Chipping (建筑可打破留裂纹崩碎屑，但不可完全摧毁!)
function makeCrackedImpactTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  // Radial fracture crack lines radiating from center
  ctx.strokeStyle = 'rgba(20, 25, 36, 0.82)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.25;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(a) * 28, 64 + Math.sin(a) * 28);
    ctx.lineTo(64 + Math.cos(a + 0.22) * 56, 64 + Math.sin(a + 0.22) * 56);
    ctx.stroke();
  }
  // Chipped concrete outer rim + dark crater hole
  ctx.fillStyle = 'rgba(92, 104, 124, 0.72)';
  ctx.beginPath(); ctx.arc(64, 64, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#090b10';
  ctx.beginPath(); ctx.arc(64, 64, 13, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const crackImpactTex = makeCrackedImpactTex();
const crackDecalGeo = new THREE.PlaneGeometry(0.28, 0.28);

function triggerWallChipBurst(origin, normal) {
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b8, roughness: 0.85, metalness: 0.05 });
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(triGeo, chipMat);
    m.scale.setScalar(0.32 + Math.random() * 0.55);
    m.position.copy(origin).addScaledVector(normal, 0.03);
    scene.add(m);
    const vel = normal.clone().multiplyScalar(1.6 + Math.random() * 2.4);
    vel.x += (Math.random() - 0.5) * 2.4;
    vel.y += 0.6 + Math.random() * 2.0;
    vel.z += (Math.random() - 0.5) * 2.4;
    shards.push({
      mesh: m, vel,
      rot: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, 0),
      age: 0, life: 1.1 + Math.random() * 0.5, isPage: false
    });
  }
}

function spawnBulletHole(point, normal, ownerProp = null) {
  const cMat = new THREE.MeshBasicMaterial({ map: crackImpactTex, transparent: true, opacity: 0.96, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const grp = new THREE.Group();
  const mesh = new THREE.Mesh(crackDecalGeo, cMat);
  mesh.rotation.z = Math.random() * Math.PI * 2;
  grp.add(mesh);
  grp.position.copy(point).addScaledVector(normal, 0.0025);
  grp.lookAt(point.clone().add(normal));
  scene.add(grp);
  bulletHoles.push({ grp, cMat, rMat: cMat, age: 0, life: 10.0, ownerProp });
  if (bulletHoles.length > 64) {
    const old = bulletHoles.shift();
    scene.remove(old.grp);
  }
}

const shardSlabGeo = new THREE.BoxGeometry(0.24, 0.14, 0.08);
const shardBarGeo  = new THREE.BoxGeometry(0.10, 0.42, 0.10);
const shardMatCache = new Map();
function getCachedShardMat(hexColor) {
  let m = shardMatCache.get(hexColor);
  if (!m) { m = makeCrystalMat(hexColor); shardMatCache.set(hexColor, m); }
  return m;
}
function trimShards(maxCount = 72) {
  while (shards.length > maxCount) {
    const old = shards.shift();
    if (old && old.mesh) scene.remove(old.mesh);
  }
}

// Full-volume physical shatter for doors, glass, furniture & street props!
// Samples the prop's real 3D bounding box BEFORE hiding it and bursts the entire volume into tumbling debris chunks.
function triggerPropVolumeShatter(dRef, impactPt) {
  const box = new THREE.Box3();
  if (dRef && dRef.mesh) {
    dRef.mesh.updateMatrixWorld(true);
    box.setFromObject(dRef.mesh);
  }
  const hasBox = !box.isEmpty();
  const size = hasBox ? box.getSize(new THREE.Vector3()) : new THREE.Vector3(1.2, 1.5, 0.6);
  const center = hasBox ? box.getCenter(new THREE.Vector3()) : impactPt.clone();
  const vol = Math.min(24, Math.max(0.4, size.x * size.y * size.z));
  const count = Math.min(18, Math.max(10, Math.round(10 + vol * 0.8)));

  // Pick realistic debris material matching the shattered object (glass vs dark metal vs concrete/wood)
  const isGlass = dRef && (dRef.id === 'glass' || (dRef.id && dRef.id.includes('glass')));
  let baseCol = 0x8b96a8;
  if (dRef && dRef.meshes && dRef.meshes[0] && dRef.meshes[0].material && dRef.meshes[0].material.color) {
    baseCol = dRef.meshes[0].material.color.getHex();
  }
  const mainMat = isGlass
    ? new THREE.MeshStandardMaterial({ color: 0xdaf2ff, emissive: 0x88d4ff, emissiveIntensity: 0.35, transparent: true, opacity: 0.72, roughness: 0.12, metalness: 0.3, flatShading: true })
    : new THREE.MeshStandardMaterial({ color: baseCol, roughness: 0.68, metalness: 0.24, flatShading: true });
  const darkMat = isGlass
    ? mainMat
    : new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.82, metalness: 0.18, flatShading: true });

  const isTall = size.y > Math.max(size.x, size.z) * 1.8;
  for (let i = 0; i < count; i++) {
    const geo = (i % 3 === 0) ? triGeo : (isTall && i % 2 === 1 ? shardBarGeo : shardSlabGeo);
    const m = new THREE.Mesh(geo, (i % 3 === 0) ? darkMat : mainMat);
    // Distribute chunks across the prop's ENTIRE 3D volume (bottom to top, left to right)
    const px = hasBox ? (box.min.x + Math.random() * size.x) : (center.x + (Math.random() - 0.5) * 1.0);
    const py = hasBox ? (box.min.y + Math.random() * size.y) : (center.y + (Math.random() - 0.5) * 1.2);
    const pz = hasBox ? (box.min.z + Math.random() * size.z) : (center.z + (Math.random() - 0.5) * 1.0);
    m.position.set(px, py, pz);
    m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    const sc = (geo === triGeo) ? (1.1 + Math.random() * 1.8) : (0.65 + Math.random() * 1.15);
    m.scale.set(sc * (0.7 + Math.random() * 0.7), sc * (0.6 + Math.random() * 0.9), sc * (0.6 + Math.random() * 0.7));
    scene.add(m);

    // Outward radial blast away from bullet impact + upward pop
    const blast = m.position.clone().sub(impactPt);
    if (blast.lengthSq() < 0.01) blast.set(Math.random() - 0.5, 0.5, Math.random() - 0.5);
    blast.normalize();
    const spd = 2.6 + Math.random() * 5.2;
    shards.push({
      mesh: m,
      vel: new THREE.Vector3(
        blast.x * spd + (Math.random() - 0.5) * 2.4,
        1.4 + Math.random() * 3.8,
        blast.z * spd + (Math.random() - 0.5) * 2.4
      ),
      rot: new THREE.Vector3((Math.random() - 0.5) * 13, (Math.random() - 0.5) * 13, (Math.random() - 0.5) * 13),
      age: 0,
      life: 3.4 + Math.random() * 2.0,
      isPage: false
    });
  }
}

function triggerWeakpointShatter(origin, hexColor) {
  const mat = getCachedShardMat(hexColor);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(triGeo, mat);
    m.scale.setScalar(0.55 + Math.random() * 0.85);
    m.position.copy(origin);
    scene.add(m);
    shards.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 4.6, 1.0 + Math.random() * 2.8, (Math.random() - 0.5) * 4.6),
      rot: new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, 0),
      age: 0, life: 0.95 + Math.random() * 0.45, isPage: false
    });
  }
  trimShards(72);
}

function triggerFullShatter(origin, hexColor) {
  const accentMat = getCachedShardMat(hexColor);
  // Crisp, lightweight shatter (6 crystal shards + 2 floating pages, capped at 72 global shards for locked 60 FPS in Horde Mode!)
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(triGeo, i < 3 ? accentMat : matObsidian);
    m.scale.setScalar(0.85 + Math.random() * 1.25);
    m.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 1.05, (Math.random() - 0.5) * 0.4));
    scene.add(m);
    shards.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 5.4, 1.3 + Math.random() * 3.8, (Math.random() - 0.5) * 5.4),
      rot: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, 0),
      age: 0, life: 1.15 + Math.random() * 0.55, isPage: false
    });
  }
  for (let i = 0; i < 2; i++) {
    const p = new THREE.Mesh(pageGeo, pageMat);
    p.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.85 + Math.random() * 0.8, (Math.random() - 0.5) * 0.5));
    scene.add(p);
    shards.push({
      mesh: p,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.35 + Math.random() * 1.1, (Math.random() - 0.5) * 1.6),
      rot: new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 0),
      age: 0, life: 1.45 + Math.random() * 0.6, isPage: true
    });
  }
  trimShards(72);
}

// ==============================================================================
// 3D RAYCASTING, LINE-OF-SIGHT OCCLUSION, MULTI-PIN TYPING & TRUTH-GLASSES
// ==============================================================================
const raycaster = new THREE.Raycaster();
const losRay = new THREE.Raycaster();

function getWeakpointWorldPos(z, wp) {
  const v = new THREE.Vector3();
  if (wp.prop) wp.prop.getWorldPosition(v);
  else v.copy(z.root.position).setY(z.root.position.y + (wp.def.aimY || 1.32));
  return v;
}

function isObjectVisibleInHierarchy(obj) {
  let cur = obj;
  while (cur) {
    if (cur.visible === false) return false;
    cur = cur.parent;
  }
  return true;
}

function hasLineOfSight(worldPos, ignoreMeshes = null) {
  if (!currentAct || !currentAct.group) return true;
  const origin = camera.position;
  const dir = worldPos.clone().sub(origin);
  const dist = dir.length();
  if (dist < 0.25) return true;
  dir.divideScalar(dist);
  losRay.camera = camera;
  losRay.set(origin, dir);
  losRay.near = 0.08; losRay.far = dist - 0.16;
  const hits = losRay.intersectObject(currentAct.group, true);
  for (const h of hits) {
    if (h.object.isSprite || !isObjectVisibleInHierarchy(h.object)) continue;
    if (ignoreMeshes && ignoreMeshes.includes(h.object)) continue;
    const mat = h.object.material;
    if (mat && mat.transparent && mat.opacity < 0.55) continue;
    return false;
  }
  return true;
}

function projectToScreen(worldPos) {
  const p = worldPos.clone().project(camera);
  return {
    x: (p.x * 0.5 + 0.5) * window.innerWidth,
    y: (-p.y * 0.5 + 0.5) * window.innerHeight,
    inFront: p.z >= -1 && p.z <= 1
  };
}

// Zero-raycast ultra-fast camera cone check (for 1,200+ instanced horde & per-frame core visibility -> 60 FPS!)
const _coneFwd = new THREE.Vector3();
const _coneTo = new THREE.Vector3();
function isInCameraConeFast(worldPos, maxDist = 36.0) {
  _coneTo.copy(worldPos).sub(camera.position);
  const distSq = _coneTo.lengthSq();
  if (distSq > maxDist * maxDist || distSq < 0.04) return false;
  camera.getWorldDirection(_coneFwd);
  return _coneFwd.dot(_coneTo) > Math.sqrt(distSq) * 0.42;
}

function isInFrontOfCamera(worldPos, maxDist = 28.0, ignoreMeshes = null) {
  const toTarget = worldPos.clone().sub(camera.position);
  const dist = toTarget.length();
  if (dist > maxDist || dist < 0.15) return false;
  const camFwd = new THREE.Vector3();
  camera.getWorldDirection(camFwd);
  if (camFwd.dot(toTarget.divideScalar(dist)) < 0.42) return false;
  const sp = projectToScreen(worldPos);
  if (!sp.inFront || sp.x < 18 || sp.x > window.innerWidth - 18 || sp.y < 18 || sp.y > window.innerHeight - 18) return false;
  return hasLineOfSight(worldPos, ignoreMeshes);
}

function raycastColoredTarget(ndc, includeProps = false) {
  raycaster.setFromCamera(ndc, camera);
  let bestHit = null;

  for (const z of activeZombies) {
    if (z.dying) continue;
    for (const wp of z.weakpoints) {
      if (wp.shattered) continue;
      let meshes = [];
      if (wp.def.id === 'tie') {
        z.mesh.traverse((o) => { if (o.isMesh && o.userData.isTieMesh) meshes.push(o); });
      } else {
        meshes = wp.targets || [];
      }
      const hits = raycaster.intersectObjects(meshes, true);
      if (hits.length > 0 && (!bestHit || hits[0].distance < bestHit.dist)) {
        const pt = hits[0].point.clone();
        if (hasLineOfSight(pt, meshes)) {
          bestHit = { kind: 'zombie', z, wp, def: wp.def, worldPos: pt, dist: hits[0].distance };
        }
      }
    }
  }
  if (includeProps && currentAct && currentAct.destructibles) {
    for (const d of currentAct.destructibles) {
      if (d.broken || d.lockedUntilBossDead) continue;
      const hits = raycaster.intersectObjects(d.meshes || [], true);
      if (hits.length > 0 && hits[0].distance < 22 && (!bestHit || hits[0].distance < bestHit.dist)) {
        const pt = hits[0].point.clone();
        if (hasLineOfSight(pt, d.meshes)) {
          bestHit = { kind: 'prop', propObj: d, def: d, worldPos: pt, dist: hits[0].distance };
        }
      }
    }
  }
  if (bestHit) return bestHit;

  // Tight 18px micro-tolerance for thin zombie weakpoints (eyes/watch/glasses/ring)
  const sx = (ndc.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-ndc.y * 0.5 + 0.5) * window.innerHeight;
  let bestMicro = null, bestPx = 18;
  for (const z of activeZombies) {
    if (z.dying) continue;
    for (const wp of z.weakpoints) {
      if (wp.shattered) continue;
      const wpPos = getWeakpointWorldPos(z, wp);
      if (!isInFrontOfCamera(wpPos, 28)) continue;
      const sp = projectToScreen(wpPos);
      const px = Math.hypot(sp.x - sx, sp.y - sy);
      if (px < bestPx) { bestPx = px; bestMicro = { kind: 'zombie', z, wp, def: wp.def, worldPos: wpPos }; }
    }
  }
  return bestMicro;
}

function raycastWorldSurface(ndc) {
  raycaster.setFromCamera(ndc, camera);
  if (!currentAct || !currentAct.group) return null;
  const hits = raycaster.intersectObject(currentAct.group, true);
  for (const h of hits) {
    if (h.object.isSprite || !isObjectVisibleInHierarchy(h.object)) continue;
    const mat = h.object.material;
    if (mat && mat.transparent && mat.opacity < 0.35) continue;
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize() : new THREE.Vector3(0, 1, 0);
    return { point: h.point.clone(), normal: n };
  }
  return null;
}

// ==============================================================================
// LEFT-CLICK MULTI-PIN BULLET TIME (SHARED 5.0s, FREE TYPING, ENTER CYCLES 1->N)
// ==============================================================================
function clearPinUI() {
  pinShots = []; activePinIdx = -1;
  if (pinSvg) pinSvg.innerHTML = '';
  if (pinCards) pinCards.innerHTML = '';
  pinLayer?.classList.remove('show');
  btTimerStrip?.classList.remove('show');
}

function exitBulletTime() {
  clearPinUI();
  dictFromBullet = false;
  if (mode === 'BULLET' || mode === 'DICT') {
    restoreDestructibleMaterials();
    calloutLayer?.classList.remove('show');
    mode = 'PLAY';
    postBtRamp = 0.14;
    if (started) requestLockSafe();
  }
}

function setActivePin(idx) {
  activePinIdx = idx;
  pinShots.forEach((p, i) => p.boxEl.classList.toggle('active', i === idx));
}

// Unified Left-Click FPS Fire:
// - Hits a colored crystal weakpoint / destructible core -> triggers/chains 5s Core-Shatter Bullet Time!
// - Hits zombie obsidian body -> instant real-time knockback + stagger shot (NO typing box)!
// - Hits wall / floor / air -> instant real-time gunshot + 3D bullet hole (NO typing box)!
function handleLeftClickShot(clientX, clientY) {
  const ndc = pointerLocked
    ? new THREE.Vector2(0, 0)
    : new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);

  const hitTarget = raycastColoredTarget(ndc);
  if (hitTarget) {
    // Hit a colored weakpoint / destructible core -> enter or chain Core-Shatter Bullet Time!
    if (mode !== 'BULLET') {
      clearPinUI();
      mode = 'BULLET';
      btDur = 5.0; btRem = 5.0;
      pinLayer?.classList.add('show');
      btTimerStrip?.classList.add('show');
      audio.playBulletTimeEnter();
    }
    if (pinShots.length >= 7) return;
    // Prevent duplicate pin on the exact same weakpoint
    const dupIdx = pinShots.findIndex((p) => p.target && (
      (hitTarget.kind === 'zombie' && p.target.kind === 'zombie' && p.target.z === hitTarget.z && p.target.wp === hitTarget.wp) ||
      (hitTarget.kind === 'prop' && p.target.kind === 'prop' && p.target.propObj === hitTarget.propObj)
    ));
    if (dupIdx !== -1) { setActivePin(dupIdx); return; }

    const worldPos = hitTarget.worldPos.clone();
    const hex = hitTarget.def.hex || '#00b8ff';
    const idx = pinShots.length;
    const svgNS = 'http://www.w3.org/2000/svg';
    const ringEl = document.createElementNS(svgNS, 'circle');
    ringEl.setAttribute('r', '13'); ringEl.setAttribute('fill', 'none');
    ringEl.setAttribute('stroke', hex); ringEl.setAttribute('stroke-width', '1.8');
    ringEl.setAttribute('stroke-dasharray', '4 3');
    const lineEl = document.createElementNS(svgNS, 'polyline');
    lineEl.setAttribute('fill', 'none'); lineEl.setAttribute('stroke', hex); lineEl.setAttribute('stroke-width', '1.2');
    pinSvg.appendChild(ringEl); pinSvg.appendChild(lineEl);

    const boxEl = document.createElement('div');
    boxEl.className = 'pin-box';
    boxEl.style.borderColor = hex;
    boxEl.innerHTML = `<span class="pin-idx">${idx + 1}</span><span class="pin-text empty"></span>`;
    boxEl.addEventListener('mousedown', (ev) => { ev.stopPropagation(); setActivePin(pinShots.indexOf(pin)); });
    pinCards.appendChild(boxEl);

    const pin = { target: hitTarget, worldPos, normal: null, hex, typed: '', confirmed: false, boxEl, txtEl: boxEl.querySelector('.pin-text'), ringEl, lineEl };
    pinShots.push(pin);
    if (activePinIdx === -1) setActivePin(0);
    audio.playCylinderClick(idx);
    updatePinGeometries();
    return;
  }

  // Did NOT hit a colored core:
  // If in PLAY mode, fire an immediate real-time FPS gunshot (staggers zombie body or leaves wall bullet hole)!
  if (mode === 'PLAY') {
    fireTacticalSuppressionShot(ndc);
  }
}

function updatePinGeometries() {
  if (mode !== 'BULLET' || pinShots.length === 0) return;
  for (let i = 0; i < pinShots.length; i++) {
    const p = pinShots[i];
    let wp = p.worldPos;
    if (p.target && p.target.kind === 'zombie' && !p.target.z.dying) wp = getWeakpointWorldPos(p.target.z, p.target.wp);
    const sp = projectToScreen(wp);
    if (!sp.inFront) { p.boxEl.style.display = 'none'; p.ringEl.style.display = 'none'; p.lineEl.style.display = 'none'; continue; }
    p.boxEl.style.display = 'flex'; p.ringEl.style.display = ''; p.lineEl.style.display = '';
    const side = (sp.x < window.innerWidth * 0.5) ? -1 : 1;
    const bx = Math.max(18, Math.min(window.innerWidth - 148, sp.x + side * 66 - (side < 0 ? 110 : 0)));
    const by = Math.max(46, Math.min(window.innerHeight - 46, sp.y - 16 + ((i % 3) - 1) * 28));
    p.boxEl.style.left = `${bx}px`; p.boxEl.style.top = `${by}px`;
    p.ringEl.setAttribute('cx', sp.x); p.ringEl.setAttribute('cy', sp.y);
    const edgeX = side > 0 ? bx : bx + 112;
    const dx = edgeX - sp.x, dy = (by + 14) - sp.y, dist = Math.hypot(dx, dy) || 1;
    const rimX = sp.x + (dx / dist) * 14, rimY = sp.y + (dy / dist) * 14;
    p.lineEl.setAttribute('points', `${rimX},${rimY} ${edgeX},${by + 14}`);
  }
}

function resolveAndFireAllPins() {
  const shots = pinShots.slice();
  clearPinUI();
  mode = 'PLAY'; postBtRamp = 0.16;
  if (started) requestLockSafe();

  let hitsInVolley = 0;
  shots.forEach((p, idx) => {
    setTimeout(() => {
      const target = p.target;
      const word = p.typed.trim().toLowerCase();
      const matched = !!(target && target.def && word === target.def.word.toLowerCase());
      const aimWorld = (target && target.kind === 'zombie' && !target.z.dying) ? getWeakpointWorldPos(target.z, target.wp) : p.worldPos.clone();

      smoothAim.copy(aimWorld); weaponRig.lookAt(smoothAim);
      recoil = 0.34; flashAmt = matched ? 0.65 : 0.25; actionEnergy = 1.0;
      muzzleFlashRem = 0.085; muzzleFlashGroup.visible = true;
      muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
      muzzleLight.intensity = matched ? 6.0 : 3.4;

      const muzzleWorld = new THREE.Vector3();
      muzzleFlashGroup.getWorldPosition(muzzleWorld);

      if (matched) {
        hitsInVolley++;
        tracker.recordHit(target.def);
        if (target.kind === 'prop') {
          const d = target.propObj;
          audio.playPurificationShot(false);
          flashWord(d.word.toUpperCase(), d.hex);
          spawnHolyBullet(muzzleWorld, aimWorld, d.color, () => {
            if (d.broken) return;
            d.broken = true; d.mesh.visible = false;
            triggerWeakpointShatter(aimWorld, d.color);
          });
        } else {
          const z = target.z, wp = target.wp;
          if (!z || z.dying || wp.shattered) return;
          wp.shattered = true;
          const isFinal = z.weakpoints.every((w) => w.shattered);
          if (isFinal) z.dying = true;
          audio.playPurificationShot(isFinal);
          flashWord(wp.def.word.toUpperCase(), wp.def.hex);
          spawnHolyBullet(muzzleWorld, aimWorld, wp.def.color, () => {
            hitstop = isFinal ? 0.055 : 0.032;
            flashAmt = isFinal ? 0.88 : 0.55;
            if (wp.def.id === 'tie') z.mesh.traverse((o) => { if (o.isMesh && o.userData.isTieMesh) o.material = matZombieBody; });
            else wp.targets.forEach((t) => { t.visible = false; });
            triggerWeakpointShatter(aimWorld, wp.def.color);
            if (isFinal) {
              kills++;
              const zPos = z.root.position.clone();
              setTimeout(() => {
                if (activeZombies.includes(z)) {
                  scene.remove(z.root);
                  activeZombies = activeZombies.filter((item) => item !== z);
                  triggerFullShatter(zPos, wp.def.color);
                  checkEncounterCleared();
                }
              }, 95);
            } else {
              triggerZombieStagger(z);
              updateHud();
            }
          });
        }
      } else {
        if (target && target.def) tracker.recordMiss(target.def);
        audio.playMundaneShot();
        spawnHolyBullet(muzzleWorld, aimWorld, 0x6b778a, () => {
          if (p.normal) spawnBulletHole(aimWorld, p.normal);
        });
      }
      if (idx === shots.length - 1 && hitsInVolley > 0) tracker.recordVolley(hitsInVolley);
    }, idx * 95);
  });
}

// ==============================================================================
// MIDDLE-CLICK (点按滚轮): REAL-TIME TACTICAL SUPPRESSION SHOT (KNOCKBACK + STAGGER, NEVER BYPASSES TYPING!)
// ==============================================================================
// Anti-wall-tunneling sub-stepped knockback: moves zombie in tiny 0.15m steps so it can NEVER be blasted into a wall!
function applyKnockbackSafe(z, pushDir, totalDist) {
  if (!z || !currentAct) return;
  const steps = Math.max(1, Math.ceil(totalDist / 0.15));
  const stepDist = totalDist / steps;
  for (let s = 0; s < steps; s++) {
    z.root.position.addScaledVector(pushDir, stepDist);
    currentAct.clampPosition(z.root.position, 0.36, z.root.position.y);
    z.root.position.y = currentAct.getFloorHeight(z.root.position.x, z.root.position.z, z.root.position.y);
  }
}

function fireTacticalSuppressionShot(overrideNdc = null, isExtraPellet = false) {
  const baseNdc = overrideNdc || (pointerLocked ? new THREE.Vector2(0, 0) : mouseNdc);
  // Multi-Shot Skill Upgrade: fan out extra simultaneous crystal pellets per left-click!
  if (!isExtraPellet && multiShotLevel > 0) {
    for (let p = 1; p <= multiShotLevel; p++) {
      const ang = (p / (multiShotLevel + 1)) * Math.PI * 2;
      const spread = 0.028 + (p % 2) * 0.018;
      const pelletNdc = new THREE.Vector2(baseNdc.x + Math.cos(ang) * spread, baseNdc.y + Math.sin(ang) * spread * 0.85);
      fireTacticalSuppressionShot(pelletNdc, true);
    }
  }
  const ndc = baseNdc;
  revolverInspectTimer = 0; // Firing immediately cancels weapon inspect!
  raycaster.setFromCamera(ndc, camera);
  if (!isExtraPellet) {
    recoil = 0.28; flashAmt = 0.34; actionEnergy = 0.92;
    muzzleFlashRem = 0.075; muzzleFlashGroup.visible = true;
    muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
    muzzleLight.intensity = 4.4;
    audio.playMundaneShot();
  }
  const muzzleWorld = new THREE.Vector3();
  muzzleFlashGroup.getWorldPosition(muzzleWorld);

  // 1. Check closest destructible environment prop (door/glass/bed/lamp) -> 2-shot physical destruction!
  if (currentAct && currentAct.destructibles) {
    let bestD = null, bestDH = null;
    for (const d of currentAct.destructibles) {
      if (d.broken || d.lockedUntilBossDead) continue;
      const hits = raycaster.intersectObjects(d.meshes || [], true);
      if (hits.length > 0 && hits[0].distance < 24 && (!bestDH || hits[0].distance < bestDH.distance)) {
        bestD = d; bestDH = hits[0];
      }
    }
    if (bestD && bestDH) {
      const pt = bestDH.point.clone();
      const n = bestDH.face ? bestDH.face.normal.clone().transformDirection(bestDH.object.matrixWorld).normalize() : new THREE.Vector3(0, 0, 1);
      smoothAim.copy(pt); weaponRig.lookAt(smoothAim);
      if (bestD.hp === undefined) bestD.hp = 2;
      bestD.hp--;
      const willBreak = bestD.hp <= 0;
      const dRef = bestD;
      spawnHolyBullet(muzzleWorld, pt, willBreak ? 0xdce6f5 : 0x6b778a, () => {
        if (dRef.broken) return;
        if (willBreak) {
          triggerPropVolumeShatter(dRef, pt);
          dRef.broken = true;
          if (dRef.mesh) dRef.mesh.visible = false;
          if (typeof dRef.onBreak === 'function') dRef.onBreak();
          // Building door breached! Queue its sealed zombie swarm (48 per building -> 300 street total!)
          // Streams out smoothly up to maxConcurrent=28 while applying 4-tier difficulty rules:
          // - 难度：0   : 0 cores (pure grunts)
          // - 难度：小学 : 1 core/z (led by building's theme word)
          // - 难度：高中 : 2 cores/z (dual-core, half-word display)
          // - 难度：大学 : 3 cores/z (triple-core, blind spelling)
          if (dRef.breachPayload && !dRef.breachPayload.released) {
            releaseBuildingSwarm(dRef.breachPayload);
          }
          audio.playPurificationShot(false);
        } else {
          triggerWallChipBurst(pt, n);
          spawnBulletHole(pt, n, dRef);
        }
      });
      return;
    }
  }

  // 2. Check zombie hit -> heavy physical knockback (1.2m) + stagger (interrupts lunge, keeps learning core intact!)
  let bestZ = null, bestDist = 80, bestPt = null;
  for (const z of activeZombies) {
    if (z.dying) continue;
    const hits = raycaster.intersectObject(z.mesh, true);
    if (hits.length > 0 && hits[0].distance < bestDist) {
      bestDist = hits[0].distance; bestZ = z; bestPt = hits[0].point.clone();
    }
  }
  const worldHit = raycastWorldSurface(ndc);
  if (bestZ && (!worldHit || bestDist < worldHit.point.distanceTo(camera.position))) {
    smoothAim.copy(bestPt); weaponRig.lookAt(smoothAim);
    const hitHeadCore = (bestPt.y >= bestZ.root.position.y + 1.32);
    const isHeadshot = bestZ.isGrunt && (bestPt.y >= bestZ.root.position.y + 1.40);
    if (!bestZ.isGrunt && !bestZ.isSelector && hitHeadCore && bestZ.weakpoints && bestZ.weakpoints.some((w) => !w.shattered)) {
      triggerHitmarker(true);
      openDict(false, bestZ);
    }
    spawnHolyBullet(muzzleWorld, bestPt, (isHeadshot || hitHeadCore) ? 0xff1022 : 0x9aa6b8, () => {
      if (!bestZ || bestZ.dying) return;
      if (bestZ.isGrunt) {
        // Non-word obsidian grunt zombie: 1-shot headshot OR 5-shot body shatter!
        bestZ.bodyHp = isHeadshot ? 0 : (bestZ.bodyHp - 1);
        if (bestZ.bodyHp <= 0) {
          bestZ.dying = true;
          kills++;
          addHordeCharge(1);
          hitstop = isHeadshot ? 0.032 : 0.020;
          flashAmt = isHeadshot ? 0.42 : 0.25;
          triggerHitmarker(isHeadshot);
          if (isHeadshot) {
            audio.playHeadshotDing();
            triggerHandExtract(bestPt, 0xff1022, null);
          }
          else audio.playPurificationShot(false);
          const zPos = bestZ.root.position.clone();
          scene.remove(bestZ.root);
          activeZombies = activeZombies.filter((item) => item !== bestZ);
          triggerFullShatter(zPos, isHeadshot ? 0xff1022 : 0x2a3345);
          checkEncounterCleared(bestZ);
          return;
        }
      }
      bestZ.alerted = true;
      triggerHitmarker(false);
      triggerWeakpointShatter(bestPt, 0x2a3345);
      triggerZombieStagger(bestZ);
      const push = bestZ.root.position.clone().sub(camera.position).setY(0).normalize();
      const kb = Math.max(0.45, Math.min(3.4, 3.6 - bestDist * 0.24));
      applyKnockbackSafe(bestZ, push, kb);
    });
    return;
  }

  // 2B. Check shootable 2F/3F upper-floor pure-grunt window zombies (1-shot HEADSHOT / 5-shot body shatter!)
  if (currentAct && currentAct.winInstMesh && currentAct.windowActors) {
    const wHits = raycaster.intersectObject(currentAct.winInstMesh, false);
    if (wHits.length > 0 && wHits[0].instanceId !== undefined && wHits[0].distance < 65) {
      const wa = currentAct.windowActors[wHits[0].instanceId];
      if (wa && wa.alive && (!worldHit || wHits[0].distance <= worldHit.point.distanceTo(camera.position) + 0.35)) {
        const pt = wHits[0].point.clone();
        const isHead = pt.y >= wa.y + 1.38;
        smoothAim.copy(pt); weaponRig.lookAt(smoothAim);
        spawnHolyBullet(muzzleWorld, pt, isHead ? 0xff1022 : 0x9aa6b8, () => {
          if (!wa.alive) return;
          wa.hp = isHead ? 0 : (wa.hp - 1);
          if (wa.hp <= 0) {
            wa.alive = false;
            kills++;
            addHordeCharge(1);
            triggerHitmarker(isHead);
            if (isHead) {
              audio.playHeadshotDing();
              triggerHandExtract(pt, 0xff1022, null);
            }
            else audio.playPurificationShot(false);
            triggerFullShatter(pt, isHead ? 0xff1022 : 0x2a3345);
            updateHud();
            checkSkillUpgradeMilestone();
          } else {
            triggerHitmarker(false);
            triggerWeakpointShatter(pt, 0x2a3345);
          }
        });
        return;
      }
    }
  }

  // 2C. Check shootable endless side-street mist horde zombies (1-shot HEADSHOT / 3-shot body shatter!)
  if (currentAct && currentAct.hordeInstMesh && currentAct.hordeTransforms) {
    const hHits = raycaster.intersectObject(currentAct.hordeInstMesh, false);
    if (hHits.length > 0 && hHits[0].instanceId !== undefined && hHits[0].distance < 70) {
      const ht = currentAct.hordeTransforms[hHits[0].instanceId];
      if (ht && ht.alive && (!worldHit || hHits[0].distance <= worldHit.point.distanceTo(camera.position) + 0.45)) {
        const pt = hHits[0].point.clone();
        const isHead = pt.y >= ht.y + 1.38;
        smoothAim.copy(pt); weaponRig.lookAt(smoothAim);
        spawnHolyBullet(muzzleWorld, pt, isHead ? 0xff1022 : 0x9aa6b8, () => {
          if (!ht.alive) return;
          ht.hp = isHead ? 0 : (ht.hp - 1);
          if (ht.hp <= 0) {
            ht.alive = false;
            ht.respawnTimer = 0;
            kills++;
            addHordeCharge(1);
            triggerHitmarker(isHead);
            if (isHead) {
              audio.playHeadshotDing();
              triggerHandExtract(pt, 0xff1022, null, difficulty === 'diff0');
            } else {
              audio.playPurificationShot(false);
            }
            triggerFullShatter(pt, isHead ? 0xff1022 : 0x2a3345);
            updateHud();
            checkSkillUpgradeMilestone();
          } else {
            triggerHitmarker(false);
            triggerWeakpointShatter(pt, 0x2a3345);
          }
        });
        return;
      }
    }
  }

  // 3. Building / Concrete Surface hit -> chips concrete masonry chunks + stamps radial fracture crack (cannot demolish whole building!)
  const impactPt = worldHit ? worldHit.point : raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 45);
  smoothAim.copy(impactPt); weaponRig.lookAt(smoothAim);
  spawnHolyBullet(muzzleWorld, impactPt, 0x6b778a, () => {
    if (worldHit) {
      triggerWallChipBurst(worldHit.point, worldHit.normal);
      spawnBulletHole(worldHit.point, worldHit.normal);
    }
  });
}

// ==============================================================================
// RIGHT-CLICK: TRUTH-GLASSES (PITCH-BLACK COLOR ISOLATION + ARCHITECTURAL CALLOUTS)
// ==============================================================================
function restoreDestructibleMaterials() {
  if (!currentAct || !currentAct.destructibles) return;
  for (const d of currentAct.destructibles) {
    if (d._savedMats) {
      d.meshes.forEach((m, i) => { if (d._savedMats[i]) m.material = d._savedMats[i]; });
      d._savedMats = null;
    }
  }
}

let dictTypedStr = '';

// Difficulty-aware word display formatter for Truth-Glasses (Street & Train):
// - 'full' (难度：小学 / 医院选难度): full word visible
// - 'half' (难度：高中): first half of letters visible, second half masked as '_'
// - 'none' (难度：大学): all untyped letters masked as '_' (blind spelling by Chinese meaning!)
function formatDictWordHtml(word, typedLen, displayMode, hex) {
  const upper = word.toUpperCase();
  const revealCount = displayMode === 'full' ? upper.length : (displayMode === 'half' ? Math.ceil(upper.length / 2) : 0);
  let doneStr = '';
  let visStr = '';
  let maskStr = '';
  for (let i = 0; i < upper.length; i++) {
    if (i < typedLen) {
      doneStr += upper[i];
    } else if (i < revealCount) {
      visStr += upper[i];
    } else {
      maskStr += '_';
    }
  }
  let html = '';
  if (doneStr) html += `<span style="color:#ffffff;text-shadow:0 0 12px ${hex}">${doneStr}</span>`;
  if (visStr) html += `<span style="color:${hex};opacity:${typedLen > 0 ? '0.62' : '1'}">${visStr}</span>`;
  if (maskStr) html += `<span style="color:${hex};opacity:0.42;letter-spacing:0.18em">${maskStr}</span>`;
  return html;
}

function openDict(fromBullet = false, targetZombie = null) {
  // In Horde Mode, Right-Click requires a full 50-kill barrel bloodline charge (RMB kills do NOT refill charge!)
  if (!fromBullet && isHordeModeActive()) {
    if (hordeDictCharge < HORDE_DICT_CHARGE_MAX) {
      audio.playMissBuzz();
      return;
    }
    hordeDictCharge = 0;
  }
  dictFromBullet = fromBullet;
  dictTypedStr = '';
  mode = 'DICT';
  // Frozen Truth-Glasses Bullet-Time window: Horde Mode starts at 1.0s (upgradeable to 10.0s), normal mode 5.0s!
  if (!fromBullet) {
    const dur = getDictBulletTimeDuration();
    btDur = dur;
    btRem = dur;
    if (btBar) btBar.style.width = '100%';
    if (btSec) btSec.textContent = `${dur.toFixed(1)}s`;
    btTimerStrip?.classList.add('show');
    audio.playBulletTimeEnter();
  }
  calloutSvg.innerHTML = ''; calloutCards.innerHTML = ''; deadEyeItems = [];
  const svgNS = 'http://www.w3.org/2000/svg';
  const list = [];
  // 必须打中脑袋核心才出单词，且每次只在屏幕右边出 1 个单词（楼顶难度选择器除外）
  const sourceZombies = targetZombie ? [targetZombie] : activeZombies;
  for (const z of sourceZombies) {
    if (z.dying) continue;
    if (!targetZombie && !z.isSelector) continue; // 右键仅允许楼顶选难度；战斗中必须左键打脑袋核心！
    for (const wp of z.weakpoints) {
      if (wp.shattered) continue;
      const pos = getWeakpointWorldPos(z, wp);
      if (targetZombie || isInFrontOfCamera(pos, 26)) {
        list.push({ kind: 'zombie', z, wp, def: wp.def, worldPos: pos, dist: pos.distanceTo(camera.position) });
      }
    }
  }
  if (list.length === 0) {
    mode = 'PLAY';
    btTimerStrip?.classList.remove('show');
    if (!targetZombie) flashWord('请开枪打丧尸脑袋核心出单词！', '#ff1022');
    return;
  }
  list.sort((a, b) => a.dist - b.dist);
  const maxDictSlots = list.some((e) => e.z && e.z.isSelector) ? 5 : 1;
  const nearest4 = list.slice(0, maxDictSlots);
  const dCfg = getDiffCfg();

  for (const entry of nearest4) {
    const hex = entry.def.hex || '#00b8ff';
    const displayMode = (entry.z && entry.z.isSelector) ? 'full' : dCfg.wordDisplay;
    const ringEl = document.createElementNS(svgNS, 'circle');
    ringEl.setAttribute('r', '16'); ringEl.setAttribute('fill', 'none');
    ringEl.setAttribute('stroke', hex); ringEl.setAttribute('stroke-width', '1.8');
    ringEl.setAttribute('stroke-dasharray', '4 3');
    const lineEl = document.createElementNS(svgNS, 'polyline');
    lineEl.setAttribute('fill', 'none'); lineEl.setAttribute('stroke', hex); lineEl.setAttribute('stroke-opacity', '0.72'); lineEl.setAttribute('stroke-width', '1.4');
    calloutSvg.appendChild(ringEl); calloutSvg.appendChild(lineEl);

    const cardEl = document.createElement('div');
    cardEl.className = 'co-card';
    const wordHtml = formatDictWordHtml(entry.def.word, 0, displayMode, hex);
    cardEl.innerHTML = `<div class="co-word" style="color:${hex}">${wordHtml}</div><div class="co-meta">${entry.def.phonetic} &nbsp; ${entry.def.cn}</div>`;
    calloutCards.appendChild(cardEl);
    deadEyeItems.push({ ...entry, displayMode, cardEl, wordEl: cardEl.querySelector('.co-word'), ringEl, lineEl });
  }
  calloutLayer?.classList.add('show');
  updateCalloutGeometry();

  // Truth-Glasses Vision Smite Skill (Lv.1=1% .. Lv.30=30% max visible obliteration on Right-Click!)
  if (dictSmiteLevel > 0) {
    const smiteRatio = Math.min(0.30, dictSmiteLevel * 0.01);
    let smoteCount = 0;
    // 1) Smite visible active rigged zombies in front of camera (fast cone check -> ZERO raycast lag!)
    const visActive = activeZombies.filter((z) => !z.dying && !z.isSelector && (!z.lockedBuilding || z.lockedBuilding.released) && isInCameraConeFast(z.root.position.clone().setY(z.root.position.y + 1.35), 34));
    visActive.sort(() => Math.random() - 0.5);
    const activeCut = Math.ceil(visActive.length * smiteRatio);
    for (let i = 0; i < activeCut; i++) {
      const z = visActive[i];
      z.dying = true;
      kills++;
      smoteCount++;
      const zp = z.root.position.clone();
      scene.remove(z.root);
      activeZombies = activeZombies.filter((item) => item !== z);
      if (i < 10) triggerFullShatter(zp, 0xff1022);
      checkEncounterCleared(z);
    }
    // 2) Smite visible instanced street/train horde zombies in front of camera (ZERO raycasts for 1,200+ zombies!)
    if (currentAct && currentAct.hordeTransforms) {
      const visHorde = [];
      const _hp = new THREE.Vector3();
      for (const ht of currentAct.hordeTransforms) {
        if (!ht.alive) continue;
        _hp.set(ht.x, ht.y + 1.4, ht.z);
        if (isInCameraConeFast(_hp, 38)) visHorde.push({ ht, p: _hp.clone() });
      }
      visHorde.sort(() => Math.random() - 0.5);
      const hordeCut = Math.ceil(visHorde.length * smiteRatio);
      for (let i = 0; i < hordeCut; i++) {
        const { ht, p } = visHorde[i];
        ht.alive = false;
        ht.respawnTimer = 0;
        kills++;
        smoteCount++;
        if (i < 16) triggerFullShatter(p, 0xff1022); // cap shard bursts for 60fps when wiping 100+ at once!
      }
    }
    if (smoteCount > 0) {
      flashAmt = 0.85;
      audio.playPurificationShot(true);
      updateHud();
      checkSkillUpgradeMilestone();
    }
  }
}

function updateDictTypingVisuals() {
  for (const it of deadEyeItems) {
    const w = it.def.word.toLowerCase();
    const hex = it.def.hex || '#00b8ff';
    const matched = dictTypedStr.length > 0 && w.startsWith(dictTypedStr);
    it.wordEl.innerHTML = formatDictWordHtml(w, matched ? dictTypedStr.length : 0, it.displayMode || 'full', hex);
    it.cardEl.style.opacity = (dictTypedStr.length > 0 && !matched) ? '0.35' : '1';
  }
}

function fireInstantDictSnipe(entry) {
  dictTypedStr = '';
  // Remove completed item from the active 4-word Truth-Glasses list so remaining words stay typeable!
  if (entry.cardEl) entry.cardEl.remove();
  if (entry.ringEl) entry.ringEl.remove();
  if (entry.lineEl) entry.lineEl.remove();
  deadEyeItems = deadEyeItems.filter((it) => it !== entry);

  const aimWorld = (entry.kind === 'zombie' && !entry.z.dying) ? getWeakpointWorldPos(entry.z, entry.wp) : entry.worldPos.clone();
  smoothAim.copy(aimWorld); weaponRig.lookAt(smoothAim);
  recoil = 0.36; flashAmt = 0.72; actionEnergy = 1.0;
  muzzleFlashRem = 0.085; muzzleFlashGroup.visible = true;
  muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
  muzzleLight.intensity = 6.2;

  const muzzleWorld = new THREE.Vector3();
  muzzleFlashGroup.getWorldPosition(muzzleWorld);
  tracker.recordHit(entry.def);

  const z = entry.z, wp = entry.wp;
  if (!z || z.dying || wp.shattered) {
    if (deadEyeItems.length === 0) exitDictOnly();
    return;
  }
  wp.shattered = true;
  if (currentAct && currentAct.id === 'act3_train') trainWordsCleared++;

  // Act 1 Hospital Standalone Horde Mode Selector ("OCEAN · 海洋"):
  if (z.isSelector && wp.def && wp.def.hordeChoice) {
    z.dying = true;
    kills++;
    exitDictOnly();
    audio.playPurificationShot(true);
    spawnHolyBullet(muzzleWorld, aimWorld, wp.def.color, () => {
      triggerFullShatter(z.root.position.clone(), wp.def.color);
      triggerHandExtract(aimWorld, wp.def.color, null, true);
      launchHordeModeDirectly(720);
    });
    return;
  }

  // Act 1 Hospital 4-Core Difficulty Selector: typing ZERO / TWO / THREE / FOUR executes the full
  // obsidian-hand stab + clench + soul-tether extraction ritual, then smoothly launches that difficulty's stage!
  const chosenDiff = (wp.def && wp.def.diffChoice) || z.diffChoice;
  if (z.isSelector && chosenDiff) {
    z.dying = true;
    kills++;
    exitDictOnly();
    audio.playPurificationShot(true);
    spawnHolyBullet(muzzleWorld, aimWorld, wp.def.color, () => {
      triggerFullShatter(z.root.position.clone(), wp.def.color);
      triggerHandExtract(aimWorld, wp.def.color, null, true);
      selectDifficultyAndLaunch(chosenDiff, 720);
    });
    return;
  }

  const allCoresBroken = z.weakpoints.every((w) => w.shattered);
  audio.playPurificationShot(allCoresBroken);
  flashWord(wp.def.word.toUpperCase(), wp.def.hex);
  spawnHolyBullet(muzzleWorld, aimWorld, wp.def.color, () => {
    hitstop = allCoresBroken ? 0.042 : 0.024;
    flashAmt = allCoresBroken ? 0.65 : 0.45;
    if (wp.def.id === 'tie') z.mesh.traverse((o) => { if (o.isMesh && o.userData.isTieMesh) o.material = matZombieBody; });
    else wp.targets.forEach((t) => { t.visible = false; });
    triggerWeakpointShatter(aimWorld, wp.def.color);
    triggerHandExtract(aimWorld, wp.def.color, wp.def);
    triggerZombieStagger(z);
    if (allCoresBroken && !z.dying) {
      // 单词输入完毕直接爆头击杀！
      z.dying = true;
      kills++;
      const headPos = z.root.position.clone().add(new THREE.Vector3(0, 1.65, 0));
      triggerFullShatter(headPos, wp.def.color || 0xff1022);
      z.root.visible = false;
      checkSkillUpgradeMilestone();
    }
    updateHud();
  });

  // Stay inside this 3.0s Truth-Glasses window with the remaining (3 -> 2 -> 1) cards frozen in their exact slots!
  // NEVER refill new words during the same window; press Right-Click again after exiting for the next batch!
  if (deadEyeItems.length > 0 && btRem > 0.05) {
    updateDictTypingVisuals();
    updateCalloutGeometry();
  } else {
    exitDictOnly();
  }
}

function exitDictOnly() {
  if (mode === 'UPGRADE') return; // Never dismiss mandatory upgrade selection!
  restoreDestructibleMaterials();
  calloutLayer?.classList.remove('show');
  dictTypedStr = '';
  if (dictFromBullet && pinShots.length > 0 && btRem > 0.05) {
    mode = 'BULLET'; dictFromBullet = false;
  } else {
    btTimerStrip?.classList.remove('show');
    mode = 'PLAY'; dictFromBullet = false;
    postBtRamp = 0.18;
    if (started) requestLockSafe();
  }
}

function updateCalloutGeometry() {
  if (mode !== 'DICT') return;
  const W = window.innerWidth, H = window.innerHeight;
  const cardW = 220;

  const visible = [];
  for (const it of deadEyeItems) {
    const wp = (it.kind === 'zombie' && !it.z.dying) ? getWeakpointWorldPos(it.z, it.wp) : it.worldPos;
    const sp = projectToScreen(wp);
    if (!sp.inFront) {
      it.cardEl.style.display = 'none'; it.ringEl.style.display = 'none'; it.lineEl.style.display = 'none';
      continue;
    }
    it.cardEl.style.display = 'block'; it.ringEl.style.display = ''; it.lineEl.style.display = '';
    visible.push({ it, sp });
  }
  if (visible.length === 0) return;

  // Assign fixed screen slots ONCE when Truth-Glasses opens, so shattering 1 of 4 leaves the remaining 3
  // rock-steady in their exact original slots (ZERO jumping or reshuffling)!
  const needsInit = visible.some(({ it }) => it.lockedSlot === undefined);
  if (needsInit) {
    const isSelectorBatch = visible.some(({ it }) => it.z && it.z.isSelector);
    visible.sort((a, b) => a.sp.x - b.sp.x);
    const split = isSelectorBatch ? Math.ceil(visible.length / 2) : 0; // 普通战斗全部固定在右侧！
    const leftCol = visible.slice(0, split).sort((a, b) => a.sp.y - b.sp.y);
    const rightCol = visible.slice(split).sort((a, b) => a.sp.y - b.sp.y);
    const assignCol = (col, isLeft) => {
      const slotsY = col.length === 1 ? [H * 0.42] : (col.length === 2 ? [H * 0.25, H * 0.62] : [H * 0.18, H * 0.45, H * 0.72]);
      const cardX = isLeft ? Math.max(28, W * 0.055) : Math.min(W - cardW - 28, W * 0.945 - cardW);
      col.forEach(({ it }, idx) => {
        it.lockedSlot = { cardX, cy: slotsY[idx] || (H * 0.18 + idx * 140), isLeft };
      });
    };
    assignCol(leftCol, true);
    assignCol(rightCol, false);
  }

  for (const { it, sp } of visible) {
    const { cardX, cy, isLeft } = it.lockedSlot;
    it.cardEl.style.left = `${cardX}px`;
    it.cardEl.style.top = `${cy}px`;
    it.cardEl.style.textAlign = isLeft ? 'left' : 'right';
    it.ringEl.setAttribute('cx', sp.x);
    it.ringEl.setAttribute('cy', sp.y);

    const lineY = cy + 54;
    const nearCardX = isLeft ? cardX + cardW : cardX;
    const farCardX  = isLeft ? cardX : cardX + cardW;
    const elbowX = isLeft ? Math.min(sp.x - 24, nearCardX + 26) : Math.max(sp.x + 24, nearCardX - 26);
    const dx = elbowX - sp.x, dy = lineY - sp.y, dist = Math.hypot(dx, dy) || 1;
    const rx = sp.x + (dx / dist) * 16, ry = sp.y + (dy / dist) * 16;
    it.lineEl.setAttribute('points', `${rx},${ry} ${elbowX},${lineY} ${farCardX},${lineY}`);
  }
}

// ==============================================================================
// INPUT LISTENERS
// ==============================================================================
document.addEventListener('pointerlockchange', () => { pointerLocked = (document.pointerLockElement === canvas); });
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });

window.addEventListener('mousemove', (e) => {
  if (!started || mode === 'SETTINGS' || mode === 'VICTORY' || mode === 'GAMEOVER') return;
  let mag = 0;
  if (pointerLocked) {
    yaw -= e.movementX * 0.0020 * mouseSens;
    pitch = Math.max(-1.15, Math.min(1.15, pitch - e.movementY * 0.0020 * mouseSens));
    mag = Math.hypot(e.movementX, e.movementY);
  } else {
    mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    mag = Math.hypot(e.movementX, e.movementY);
  }
  mouseEnergy = Math.min(1.0, mouseEnergy + mag * 0.025);
});

window.addEventListener('mousedown', (e) => {
  if (e.button === 1) e.preventDefault();
  if (!started || mode === 'SETTINGS' || mode === 'TRANSITION' || mode === 'UPGRADE') return;
  if (e.target && e.target.closest && (e.target.closest('#settings-modal') || e.target.closest('#settlement-modal') || e.target.closest('#upgrade-modal'))) return;
  audio.init();
  if (mode === 'GAMEOVER') { returnToRoom204OnDeath(); return; }
  if (mode === 'VICTORY') return;
  if (mode === 'DICT') {
    if (e.button === 2) { exitDictOnly(); return; }
    if (e.button === 0 || e.button === 1) {
      exitDictOnly();
      fireTacticalSuppressionShot();
      return;
    }
    return;
  }
  if (introCinematicActive) { introCinematicT = 999; requestLockSafe(); return; }
  if (mode !== 'PLAY') return;
  if (!pointerLocked) requestLockSafe();
  // Pure FPS Left-Click: ALWAYS fires real-time gunshots (ZERO typing box popups!)
  // - Grunts: 1-shot HEADSHOT / 5-shot body shatter
  // - Core Word Zombies: knockback + stagger ONLY (can ONLY be killed via Right-Click Truth-Glasses!)
  // - Doors / Glass / Beds / Lamps: 2-shot shatter
  if (e.button === 0 || e.button === 1) fireTacticalSuppressionShot();
  else if (e.button === 2) openDict(false);
});

window.addEventListener('keydown', (e) => {
  if (mode === 'UPGRADE') {
    if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
      e.preventDefault();
      if (window._pickUpgradeChoice) window._pickUpgradeChoice(Number(e.key));
    } else if (e.code === 'KeyK' || e.code === 'Escape') {
      e.preventDefault();
      closeUpgradeModal('技能分叉树已关闭');
    }
    return;
  }
  if (e.code === 'KeyK' && started && mode === 'PLAY') {
    e.preventDefault();
    openSkillTreeModal();
    return;
  }
  if (introCinematicActive && e.code === 'Space') {
    e.preventDefault();
    introCinematicT = 999;
    return;
  }
  if (e.code === 'Tab') { e.preventDefault(); if (started && mode !== 'TRANSITION') toggleSettings(); return; }
  if (e.code === 'Escape') {
    if (mode === 'DICT') { exitDictOnly(); return; }
    if (mode === 'BULLET') { exitBulletTime(); return; }
    if (mode === 'SETTINGS') { toggleSettings(false); return; }
  }
  if (mode === 'DICT') {
    e.preventDefault();
    if (e.key === 'Backspace') {
      dictTypedStr = dictTypedStr.slice(0, -1);
      updateDictTypingVisuals();
      return;
    }
    if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
      const next = dictTypedStr + e.key.toLowerCase();
      const matches = deadEyeItems.filter((it) => it.def.word.toLowerCase().startsWith(next));
      if (matches.length > 0) {
        dictTypedStr = next;
        audio.playTypeTick();
        updateDictTypingVisuals();
        const exact = matches.find((it) => it.def.word.toLowerCase() === dictTypedStr);
        if (exact) fireInstantDictSnipe(exact);
      } else {
        // Try starting fresh with this letter if it matches another visible word
        const fresh = deadEyeItems.filter((it) => it.def.word.toLowerCase().startsWith(e.key.toLowerCase()));
        dictTypedStr = fresh.length > 0 ? e.key.toLowerCase() : '';
        if (fresh.length > 0) audio.playTypeTick();
        updateDictTypingVisuals();
      }
    }
    return;
  }
  if (mode === 'BULLET') {
    e.preventDefault();
    if (activePinIdx < 0 || activePinIdx >= pinShots.length) return;
    const p = pinShots[activePinIdx];
    if (e.key === 'Backspace') {
      p.typed = p.typed.slice(0, -1); p.confirmed = false; p.boxEl.classList.remove('confirmed');
      p.txtEl.textContent = p.typed.toUpperCase();
      p.txtEl.classList.toggle('empty', p.typed.length === 0);
    } else if (e.key === 'Enter') {
      p.confirmed = true; p.boxEl.classList.add('confirmed'); audio.playCylinderClick(activePinIdx);
      const nextUnconf = pinShots.findIndex((s, i) => i > activePinIdx && !s.confirmed);
      const wrapUnconf = pinShots.findIndex((s) => !s.confirmed);
      if (nextUnconf !== -1) setActivePin(nextUnconf);
      else if (wrapUnconf !== -1) setActivePin(wrapUnconf);
      else resolveAndFireAllPins();
    } else if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key) && p.typed.length < 14) {
      p.typed += e.key.toLowerCase(); p.confirmed = false; p.boxEl.classList.remove('confirmed');
      p.txtEl.textContent = p.typed.toUpperCase();
      p.txtEl.classList.remove('empty');
      audio.playTypeTick();
    }
    return;
  }
  if (mode !== 'PLAY') return;
  keys[e.code] = true;

  if (e.code === 'Space' && isGrounded) { playerVelY = 4.9; isGrounded = false; isCrouching = false; }
  if (e.code === 'KeyC' || e.code === 'ControlLeft') isCrouching = !isCrouching;
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && rollTimer <= 0 && dashCooldown <= 0) {
    // High-speed Invincible Dash (加速无敌帧冲刺，不下蹲不翻滚!)
    rollTimer = 0.28;
    iFrameTimer = 0.38;
    dashCooldown = 0.55;
    actionEnergy = 1.0;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    rollDir.set(0, 0, 0);
    if (keys['KeyW']) rollDir.add(fwd);
    if (keys['KeyS']) rollDir.sub(fwd);
    if (keys['KeyD']) rollDir.add(right);
    if (keys['KeyA']) rollDir.sub(right);
    if (rollDir.lengthSq() < 0.01) rollDir.copy(fwd);
    rollDir.normalize();
  }
  if (e.code === 'KeyF' && revolverInspectTimer <= 0 && handExtractTimer <= 0) {
    // Revolver Inspect (F-key 3.0s front-facing obsidian crystal admire!)
    revolverInspectTimer = REVOLVER_INSPECT_DUR;
    revolverInspectClickStep = 0;
    actionEnergy = Math.max(actionEnergy, 0.35);
    audio.playCylinderClick(0);
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  rtMain.setSize(Math.floor(window.innerWidth * renderer.getPixelRatio()), Math.floor(window.innerHeight * renderer.getPixelRatio()));
  postUniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

// ==============================================================================
// INIT & MAIN LOOP
// ==============================================================================
async function init() {
  const startBtn = document.getElementById('start-btn');
  startBtn.disabled = true;
  startBtn.textContent = 'LOADING VERTICAL SLICE...';

  const revGltf = await loadGLB('./assets/revolver_crystal.glb?v=8');
  revGltf.scene.rotation.y = Math.PI * 0.5;
  revGltf.scene.traverse((o) => {
    if (o.isMesh) {
      o.geometry = o.geometry.toNonIndexed();
      o.geometry.computeVertexNormals();
      o.material = matObsidian;
      o.castShadow = false;
      const n = (o.name || '').toLowerCase();
      if (!revolverCylinderPart && (n.includes('cyl') || n.includes('drum') || n.includes('chamber'))) {
        revolverCylinderPart = o;
      }
    }
  });
  weaponRig.add(revGltf.scene);

  // Load Blender-sculpted Faceted Obsidian Crystal Left Hand (clean single-hand revolver on Right!)
  const lhGltf = await loadGLB('./assets/hand_crystal_left.glb?v=1');
  const applyObsidianCrystal = (rootObj, matOverride = matObsidian) => {
    rootObj.traverse((o) => {
      if (o.isMesh) {
        o.geometry = o.geometry.toNonIndexed();
        o.geometry.computeVertexNormals();
        o.material = matOverride;
        o.castShadow = false;
      }
    });
  };
  applyObsidianCrystal(lhGltf.scene, matObsidian);
  // Counteract Blender's Z-up -> glTF Y-up 90deg export rotation so forearm runs +Z (back) -> fingertips -Z (forward)!
  lhGltf.scene.rotation.x = Math.PI * 0.5;
  lhGltf.scene.scale.setScalar(1.08);
  leftHandRig.add(lhGltf.scene);
  for (let i = 0; i < 4; i++) {
    const bp = lhGltf.scene.getObjectByName(`FingerBase_${i}`);
    const tp = lhGltf.scene.getObjectByName(`FingerTip_${i}`);
    if (bp && tp) {
      leftFingers.push({
        basePivot: bp, tipPivot: tp,
        baseRotX: bp.rotation.x, baseRotY: bp.rotation.y, tipRotX: tp.rotation.x
      });
    }
  }
  leftThumbPivot = lhGltf.scene.getObjectByName('ThumbBase') || null;
  if (leftThumbPivot) {
    leftThumbPivot.userData.baseRotY = leftThumbPivot.rotation.y;
    leftThumbPivot.userData.baseRotZ = leftThumbPivot.rotation.z;
  }

  const zGltf = await loadGLB('./assets/zombie_crystal_rigged.glb?v=9');
  zombieCrystalTemplate = zGltf.scene;
  zombieClips = zGltf.animations || [];
  zombieCrystalTemplate.traverse((o) => {
    if (o.isMesh) {
      const mName = (o.material && o.material.name) ? o.material.name : '';
      o.userData.isTieMesh = mName.includes('Ruby');
      o.material = o.userData.isTieMesh ? matZombieTie : matZombieBody;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    }
  });

  const cityAssets = await preloadCityAssets();
  ACTS.demo_tower      = buildDemoTower(cityAssets, matZombieBody);
  ACTS.act1_hospital   = buildAct1Hospital();
  ACTS.act2_street     = buildAct2Street(cityAssets, matZombieBody);
  ACTS.act3_train      = buildAct3Train(cityAssets, matZombieBody);
  ACTS.bonus_cathedral = buildBonusCathedral();

  // Start cleanly at Formal Demo Tower!
  loadAct('demo_tower', false);
  startBtn.disabled = false;
  startBtn.textContent = 'START · 开启正式 Demo（逃离这里）';

  startBtn.addEventListener('click', () => {
    audio.init();
    document.getElementById('start-screen').classList.add('hidden');
    started = true;
    tracker.reset();
    requestLockSafe();
    if (currentAct && currentAct.introCinematic) {
      introCinematicActive = true;
      introCinematicT = 0;
      mode = 'INTRO';
      if (introSubEl) introSubEl.textContent = currentAct.introCinematic.subtitle || '逃离这里';
      if (introHintEl) introHintEl.textContent = currentAct.introCinematic.subHint || '';
      if (introCinematicEl) introCinematicEl.classList.add('show');
      weaponRig.visible = false;
      leftHandRig.visible = false;
      const firstEnc = currentAct.checkEncounterTrigger(baseCamPos);
      if (firstEnc) spawnEncounter(firstEnc);
    } else {
      requestLockSafe();
      const firstEnc = currentAct.checkEncounterTrigger(baseCamPos);
      if (firstEnc) spawnEncounter(firstEnc);
    }
  });

  document.getElementById('settle-replay')?.addEventListener('click', () => {
    kills = 0; maxHp = 20; hp = 20; hpUpgradeLevel = 0; multiShotLevel = 0; dictTimeLevel = 0; dictSmiteLevel = 0; skillPoints = 0; nextHealKills = 50; nextUpgradeKills = 50; hordeDictCharge = 0; if (statSp) statSp.textContent = '0'; tracker.reset();
    loadAct('act1_hospital', false);
    const firstEnc = currentAct.checkEncounterTrigger(baseCamPos);
    if (firstEnc) spawnEncounter(firstEnc);
  });
}

// Top-Left Circular Guiding Radar Minimap (rotates with player yaw so UP = Forward!)
function drawCircularMinimap() {
  if (!minimapCanvas || !currentAct) return;
  const ctx = minimapCanvas.getContext('2d');
  const W = minimapCanvas.width, H = minimapCanvas.height;
  const cx = W * 0.5, cy = H * 0.5, R = W * 0.46;
  const isDim = !!(currentAct.atmosphere && currentAct.atmosphere.isDim);
  const range = (currentAct.id === 'act2_street') ? 32.0 : 18.0; // world meters mapped to radar radius
  const scale = R / range;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();

  // Radar background
  ctx.fillStyle = isDim ? 'rgba(14, 18, 28, 0.86)' : 'rgba(244, 247, 251, 0.88)';
  ctx.fillRect(0, 0, W, H);

  // Concentric range rings & crosshairs
  ctx.strokeStyle = isDim ? 'rgba(160, 185, 220, 0.16)' : 'rgba(17, 18, 22, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();

  // Helper: convert world (wx, wz) -> radar (rx, ry) rotated by player yaw (UP = player forward)
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  const toRadar = (wx, wz) => {
    const dx = wx - baseCamPos.x;
    const dz = wz - baseCamPos.z;
    // Player forward is (-sinY, -cosY), right is (cosY, -sinY)
    const rightProj = dx * cosY - dz * sinY;
    const fwdProj   = -dx * sinY - dz * cosY;
    return { x: cx + rightProj * scale, y: cy - fwdProj * scale };
  };

  // Draw nearby solid walls / cover blocks on radar
  ctx.fillStyle = isDim ? 'rgba(110, 130, 160, 0.34)' : 'rgba(17, 18, 22, 0.18)';
  for (const c of (currentAct.colliders || [])) {
    if (c.owner && c.owner.broken) continue;
    const midX = (c.minX + c.maxX) * 0.5, midZ = (c.minZ + c.maxZ) * 0.5;
    if (Math.hypot(midX - baseCamPos.x, midZ - baseCamPos.z) > range + 10) continue;
    const p1 = toRadar(c.minX, c.minZ), p2 = toRadar(c.maxX, c.minZ);
    const p3 = toRadar(c.maxX, c.maxZ), p4 = toRadar(c.minX, c.maxZ);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
    ctx.closePath(); ctx.fill();
  }

  // Draw nearby zombies (dark dots = grunts, bright pulsing crimson/gold dots = Core Zombies!)
  for (const z of activeZombies) {
    if (z.dying) continue;
    const rp = toRadar(z.root.position.x, z.root.position.z);
    if (Math.hypot(rp.x - cx, rp.y - cy) > R - 3) continue;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, z.isGrunt ? 2.6 : 4.6, 0, Math.PI * 2);
    ctx.fillStyle = z.isGrunt ? (isDim ? '#8a98b0' : '#2c3342') : '#ff1022';
    ctx.fill();
    if (!z.isGrunt) {
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  // Draw Guiding Objective Waypoint (clamped to radar edge with directional pointer if farther than range!)
  if (currentAct.getObjectivePos) {
    const obj = currentAct.getObjectivePos(baseCamPos);
    if (obj) {
      if (minimapLabel) minimapLabel.textContent = obj.label;
      const op = toRadar(obj.x, obj.z);
      const vx = op.x - cx, vy = op.y - cy;
      const d = Math.hypot(vx, vy);
      const isTrainGoal = !!obj.isTrainTarget;
      const clampedD = Math.min(d, R - (isTrainGoal ? 13 : 8));
      const tx = d > 1 ? cx + (vx / d) * clampedD : cx;
      const ty = d > 1 ? cy + (vy / d) * clampedD : cy;

      // Dashed guide line from player center -> objective beacon (bold neon-green for Train target!)
      ctx.save();
      ctx.strokeStyle = isTrainGoal ? 'rgba(0, 238, 118, 0.92)' : 'rgba(0, 214, 107, 0.62)';
      ctx.lineWidth = isTrainGoal ? 3.2 : 1.8;
      ctx.setLineDash(isTrainGoal ? [5, 4] : [3, 3]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.restore();

      if (isTrainGoal) {
        // Heavy pulsing neon-green radar ping ring + large bright emerald Train Beacon + "列车" label!
        const ping = ((performance.now() * 0.0016) % 1.0);
        ctx.beginPath(); ctx.arc(tx, ty, 7 + ping * 14, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 238, 118, ${(1 - ping) * 0.92})`;
        ctx.lineWidth = 2.6; ctx.stroke();

        ctx.beginPath(); ctx.arc(tx, ty, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = '#00e676'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();

        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#051a0e';
        ctx.fillText('车', tx, ty + 0.5);
      } else {
        // Bright Emerald Objective Beacon
        ctx.beginPath(); ctx.arc(tx, ty, 6.2, 0, Math.PI * 2);
        ctx.fillStyle = '#00d66b'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
      }
    }
  }

  // Player center directional chevron (always pointing UP = Forward)
  ctx.fillStyle = isDim ? '#ffffff' : '#111216';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4.5, cy + 5); ctx.lineTo(cx, cy + 2.5); ctx.lineTo(cx - 4.5, cy + 5);
  ctx.closePath(); ctx.fill();

  ctx.restore();
  // Crisp outer radar ring
  ctx.strokeStyle = isDim ? 'rgba(200, 220, 250, 0.45)' : 'rgba(17, 18, 22, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
}

let lastT = performance.now();
function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const rawDt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;

  if (hitstop > 0) { hitstop = Math.max(0, hitstop - rawDt); return; }
  if (muzzleFlashRem > 0) {
    muzzleFlashRem -= rawDt;
    if (muzzleFlashRem <= 0) { muzzleFlashGroup.visible = false; muzzleLight.intensity = 0; }
  }

  // SUPERHOT Time Dilation
  const inDict = (mode === 'DICT'), inBullet = (mode === 'BULLET');
  let moving = false;
  if (started && mode === 'PLAY') {
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();
    if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - rawDt);
    if (rollTimer > 0) {
      rollTimer -= rawDt;
      baseCamPos.addScaledVector(rollDir, 11.5 * rawDt);
      moving = true;
    } else {
      if (keys['KeyW']) move.add(fwd);
      if (keys['KeyS']) move.sub(fwd);
      if (keys['KeyD']) move.add(right);
      if (keys['KeyA']) move.sub(right);
      if (move.lengthSq() > 0) {
        move.normalize();
        baseCamPos.addScaledVector(move, (isCrouching ? 2.6 : 4.6) * rawDt);
        moving = true;
      }
    }
    if (iFrameTimer > 0) iFrameTimer -= rawDt;
    if (currentAct) {
      currentAct.clampPosition(baseCamPos, 0.34, playerGroundY + playerAirY);
      const targetGround = currentAct.getFloorHeight(baseCamPos.x, baseCamPos.z, playerGroundY + playerAirY);
      if (isGrounded && playerAirY <= 0.01) {
        playerGroundY += (targetGround - playerGroundY) * Math.min(1, rawDt * 18);
      } else {
        playerVelY -= 14.5 * rawDt;
        playerAirY += playerVelY * rawDt;
        if (playerGroundY + playerAirY <= targetGround) {
          playerGroundY = targetGround; playerAirY = 0; playerVelY = 0; isGrounded = true;
        }
      }
    }
  }

  mouseEnergy = Math.max(0, mouseEnergy - rawDt * 2.8);
  actionEnergy = Math.max(0, actionEnergy - rawDt * 2.2);
  postBtRamp = Math.min(1.0, postBtRamp + rawDt * 2.6);

  if (inDict) timeScale = 0.0;
  else if (inBullet) timeScale = 0.035;
  else if (!started || mode !== 'PLAY') timeScale = 0.0;
  else {
    // 静止时丧尸以正常速度的 0.2 倍持续逼近，玩家移动/操作时立刻加速至正常流速(1.0)
    const baseCreep = 0.20;
    const rawScale = (moving ? 1.0 : baseCreep) + mouseEnergy * 0.45 + actionEnergy * 0.55;
    timeScale = Math.max(baseCreep, Math.min(1.0, rawScale) * postBtRamp);
  }

  const dt = rawDt * timeScale;
  simTime += dt;
  if (timeFill) timeFill.style.width = `${Math.round(timeScale * 100)}%`;

  // Act 2 Train Departure 30:00 Countdown
  if (started && trainCountdownActive && (mode === 'PLAY' || mode === 'BULLET' || mode === 'DICT')) {
    trainCountdownRem = Math.max(0, trainCountdownRem - rawDt);
    if (countdownClockEl) {
      const m = Math.floor(trainCountdownRem / 60);
      const s = Math.floor(trainCountdownRem % 60);
      countdownClockEl.textContent = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    if (trainCountdownRem <= 0) {
      trainCountdownActive = false;
      if (currentAct && currentAct.unsealHorde) {
        currentAct.unsealHorde();
        flashWord('30分钟已到 · 尸潮解封！', '#ff1022');
      } else {
        mode = 'GAMEOVER';
        flashWord('列车已发车 · 突围失败', '#ff1022');
      }
    }
  }

  // Act 3 Train: Real-time rear-deck climbing zombies (bypass SUPERHOT bullet-time! Starts at 3 max, +1 every 50 kills up to 10)
  if (started && mode === 'PLAY' && currentAct && currentAct.id === 'act3_train' && currentAct.maxTrainClimbers) {
    trainClimbTimer -= rawDt;
    const maxAllowedClimbers = Math.min(currentAct.maxTrainClimbers, 3 + Math.floor(kills / 50));
    const activeClimbers = activeZombies.filter((z) => !z.dying && z.isTrainClimber).length;
    if (trainClimbTimer <= 0 && activeClimbers < maxAllowedClimbers) {
      const cx = (Math.random() - 0.5) * 3.2;
      const cz = 5.35;
      const dCfg = getDiffCfg();
      const isGrunt = (dCfg.coresPerZ === 0);
      spawnSingleUnit(cx, cz, isGrunt, isGrunt ? 0 : Math.min(2, dCfg.coresPerZ), new Set());
      const czObj = activeZombies[activeZombies.length - 1];
      if (czObj) {
        czObj.isTrainClimber = true;
        czObj.alerted = true;
        czObj.climbProgress = 0.0; // leaps DOWN from the towering WWZ wave crest (y=+2.6, z=+7.8) straight into the open rear deck!
        czObj.dropStartX = cx;
        czObj.root.position.set(cx, 2.6, 7.8);
      }
      trainClimbTimer = 1.15;
      updateHud();
    }
  }

  // Paced wave streaming from inside breached 1F building rooms (max 14 active outdoor/released zombies, 0.65s stagger!)
  if (started && mode === 'PLAY' && currentAct && (currentAct.id === 'act2_street' || currentAct.isDemoTower) && breachQueue.length > 0) {
    breachSpawnTimer -= rawDt;
    const freeAliveNow = activeZombies.filter((z) => !z.dying && !z.lockedBuilding).length;
    if (breachSpawnTimer <= 0 && freeAliveNow < 14) {
      const item = breachQueue[0];
      // Ensure interior spawn point is not overlapping an existing zombie
      const blocked = activeZombies.some((z) => !z.dying && Math.hypot(z.root.position.x - item.x, z.root.position.z - item.z) < 1.05);
      if (!blocked) {
        breachQueue.shift();
        spawnSingleUnit(item.x, item.z, item.isGrunt, item.cores, new Set(), item.forcedWord, { y: item.y, topics: item.topics });
        const spawnedZ = activeZombies[activeZombies.length - 1];
        if (spawnedZ && item.exitWaypoint) {
          spawnedZ.exitWaypoint = item.exitWaypoint;
          spawnedZ.alerted = true;
        }
        // Gradually descend 2F/3F upper-floor zombies from this building as follow-up waves emerge downstairs!
        if (item.buildingId && currentAct.windowActors && (tideSpawnedTotal % 2 === 0)) {
          const upper = currentAct.windowActors.find((wa) => wa.alive && wa.buildingId === item.buildingId);
          if (upper) upper.alive = false;
        }
        tideSpawnedTotal++;
        breachSpawnTimer = (currentAct && currentAct.isDemoTower) ? 0.32 : 0.65;
        updateHud();
      } else {
        breachSpawnTimer = 0.25;
      }
    }
  }

  // 10.0s Truth-Glasses (DICT) & Shared Bullet Time Countdown
  if (inDict && !dictFromBullet) {
    btRem -= rawDt;
    if (btBar) btBar.style.width = `${Math.max(0, (btRem / btDur) * 100)}%`;
    if (btSec) btSec.textContent = `${Math.max(0, btRem).toFixed(1)}s`;
    if (btRem <= 0) exitDictOnly();
  } else if (inBullet) {
    btRem -= rawDt;
    if (btBar) btBar.style.width = `${Math.max(0, (btRem / btDur) * 100)}%`;
    if (btSec) btSec.textContent = `${Math.max(0, btRem).toFixed(1)}s`;
    if (btRem <= 0) resolveAndFireAllPins();
  }

  // Smooth Eye Height + Subtle Dash FOV Punch + Act Update
  const targetFov = rollTimer > 0 ? 64 : 56;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, rawDt * 18);
    camera.updateProjectionMatrix();
  }
  const targetEye = isCrouching ? 0.88 : 1.48;
  eyeHeight += (targetEye - eyeHeight) * Math.min(1, rawDt * 14);
  const lvlMotion = currentAct ? (currentAct.update(dt, simTime, baseCamPos.z, baseCamPos.x, (started && mode === 'PLAY') ? rawDt : 0) || { swayRoll: 0, swayBob: 0 }) : { swayRoll: 0, swayBob: 0 };
  if (introCinematicActive && currentAct && currentAct.introCinematic) {
    const ic = currentAct.introCinematic;
    introCinematicT += rawDt;
    const p = Math.min(1, introCinematicT / ic.duration);
    const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const camP = new THREE.Vector3();
    const lookP = new THREE.Vector3();
    if (ease < 0.55) {
      const k = ease / 0.55;
      camP.lerpVectors(ic.startPos, ic.midPos, k);
      lookP.lerpVectors(ic.startLook, ic.midLook, k);
    } else {
      const k = (ease - 0.55) / 0.45;
      camP.lerpVectors(ic.midPos, ic.endPos, k);
      lookP.lerpVectors(ic.midLook, ic.endLook, k);
    }
    camera.position.copy(camP);
    camera.lookAt(lookP);
    camera.updateMatrixWorld();
    if (p >= 1) {
      introCinematicActive = false;
      mode = 'PLAY';
      weaponRig.visible = true;
      leftHandRig.visible = true;
      if (introCinematicEl) introCinematicEl.classList.remove('show');
      requestLockSafe();
      flashWord('露天楼顶 · 选择模式后打碎楼顶门下楼', '#00d8ff');
    }
  } else {
    baseCamPos.y = playerGroundY + playerAirY + eyeHeight;
    camera.position.set(baseCamPos.x, playerGroundY + playerAirY + eyeHeight + lvlMotion.swayBob, baseCamPos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitch, yaw, lvlMotion.swayRoll * 0.7);
    camera.updateMatrixWorld();
  }

  if (currentAct && currentAct.doors) {
    for (const d of currentAct.doors) {
      if (d.dObj && d.dObj.broken) {
        if (d.doorColOwner) d.doorColOwner.broken = true;
        continue;
      }
      // Building breach doors stay 100% SEALED SHUT until shot/broken (zombies inside NEVER leak out!)
      if (d.dObj && d.dObj.breachPayload) {
        if (d.doorColOwner) d.doorColOwner.broken = false;
        continue;
      }
      const near = baseCamPos.distanceTo(d.worldPos) < 2.1;
      d.targetAngle = near ? (d.openSign || 1) * 1.38 : 0;
      d.angle += (d.targetAngle - d.angle) * Math.min(1, rawDt * 8);
      d.pivot.rotation.y = d.angle;
      if (d.doorColOwner) d.doorColOwner.broken = (Math.abs(d.angle) > 0.72);
    }
  }

  // When the endless street horde is unsealed, living horde zombies physically block/push the player
  // so you must genuinely blast a path through the crowd to reach Union Station & board the train!
  if (started && mode === 'PLAY' && currentAct && currentAct.id === 'act2_street' && currentAct.isHordeUnsealed && currentAct.isHordeUnsealed() && currentAct.hordeTransforms) {
    for (let i = 0; i < currentAct.hordeTransforms.length; i++) {
      const ht = currentAct.hordeTransforms[i];
      if (!ht.alive) continue;
      const dx = baseCamPos.x - ht.x;
      const dz = baseCamPos.z - ht.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < 0.92) {
        const push = (0.92 - d);
        baseCamPos.x += (dx / d) * push;
        baseCamPos.z += (dz / d) * push;
        if (iFrameTimer <= 0 && d < 0.72) {
          hp--; if (statHp) statHp.textContent = `${hp}/${maxHp}`;
          iFrameTimer = 0.75;
          flashAmt = 0.75;
          audio.playMundaneShot();
          if (hp <= 0) { returnToRoom204OnDeath(); break; }
        }
      }
    }
  }

  // Structured Encounter Trigger & Act Exit Portal Check!
  if (started && mode === 'PLAY' && currentAct) {
    if (currentAct.checkFloorClears) currentAct.checkFloorClears(activeZombies, breachQueue, flashWord);
    const nextEnc = currentAct.checkEncounterTrigger(baseCamPos);
    if (nextEnc) spawnEncounter(nextEnc);
    if (currentAct.checkExitReached(baseCamPos) && currentAct.isDemoTower) {
      flashWord('成功逃离大楼 · DEMO 通关！', '#00d66b');
      openSettlementScreen();
    } else if (currentAct.checkExitReached(baseCamPos) && currentAct.nextActId) {
      if (currentAct.nextActId === 'act3_train' && !getDiffCfg().canEnterStation) {
        flashWord('难度：0 无法进入车站', '#ff1022');
      } else {
        // Skipping the Act 1 Hospital difficulty selector zombie and breaching straight out -> auto-lock highest difficulty (难度：大学)!
        if (currentAct.id === 'act1_hospital' && currentAct.encounters[0] && !currentAct.encounters[0].cleared) {
          setDifficulty('college');
          flashWord('难度：大学', '#ff1022');
        }
        // Seamless instant door-breach transition (ZERO black-screen curtain!)
        loadAct(currentAct.nextActId, false);
      }
    }
  }

  // Update Active Zombies (Vision+LOS Activation -> Skeletal Walk + 3D Floor Following + Melee Attack)
  const camFwdVec = new THREE.Vector3();
  camera.getWorldDirection(camFwdVec);
  for (let i = 0; i < activeZombies.length; i++) {
    const z = activeZombies[i];
    if (z.dying) continue;
    const toP = new THREE.Vector3(baseCamPos.x - z.root.position.x, 0, baseCamPos.z - z.root.position.z);
    const dist = toP.length();
    if (z.isSelector) {
      z.mixer.update(dt);
      if (dist > 0.05) z.root.rotation.y = Math.atan2(toP.x, toP.z);
      continue;
    }
    // Zombie Camera + Line-of-Sight Awareness Rule:
    // Distant zombies (>15.5m) or occluded zombies stay COMPLETELY STILL (even walk anim frozen!)
    // until both within zombie sight range (15.5m), visible to player camera, AND unobstructed LOS!
    if (!z.alerted && !z.exitWaypoint) {
      z.losCheckCd = (z.losCheckCd || 0) - rawDt;
      if (dist < 15.5 && z.losCheckCd <= 0) {
        z.losCheckCd = 0.22;
        const eyePos = new THREE.Vector3(z.root.position.x, z.root.position.y + 1.52, z.root.position.z);
        const toZDir = eyePos.clone().sub(camera.position).normalize();
        const inCamView = camFwdVec.dot(toZDir) > 0.35;
        if (inCamView && hasLineOfSight(eyePos)) {
          z.alerted = true;
        }
      }
      if (!z.alerted) continue; // Completely frozen until spotted within sight range + LOS!
    }
    // Unbreached building zombies stay evenly distributed inside the room (NOT clumped on the glass!):
    // Only gently turn toward player once alerted within sight range; remain frozen when far away!
    if (z.lockedBuilding && !z.lockedBuilding.released) {
      if (dist < 15.5 && dist > 0.05) {
        z.mixer.update(dt * 0.35);
        z.root.rotation.y = Math.atan2(toP.x, toP.z);
      }
      continue;
    }
    // Act 3 train climbers bypass SUPERHOT bullet-time during PLAY (climb & rush in real time!)
    const zDt = (z.isTrainClimber && mode === 'PLAY') ? rawDt : dt;
    z.mixer.update(zDt);
    // Gradual staggered wake-up after door breaks so zombies emerge smoothly front-to-back!
    if (z.wakeDelay && z.wakeDelay > 0) {
      z.wakeDelay -= zDt;
      if (dist > 0.05) z.root.rotation.y = Math.atan2(toP.x, toP.z);
      continue;
    }
    // If spawned inside a hollow building room, first run toward the open doorway so they genuinely pour out!
    let targetX = baseCamPos.x, targetZ = baseCamPos.z;
    if (z.exitWaypoint) {
      const wd = Math.hypot(z.exitWaypoint.x - z.root.position.x, z.exitWaypoint.z - z.root.position.z);
      if (wd < 1.35) {
        z.exitWaypoint = null;
      } else {
        targetX = z.exitWaypoint.x;
        targetZ = z.exitWaypoint.z;
      }
    }
    const toTarget = new THREE.Vector3(targetX - z.root.position.x, 0, targetZ - z.root.position.z);
    const tDist = toTarget.length();
    if (z.isTrainClimber && z.climbProgress < 1.0) {
      // Parabolic leap tumbling DOWN from the towering WWZ wave crest straight onto the rear train deck!
      z.climbProgress = Math.min(1.0, z.climbProgress + zDt * 1.45);
      const t = z.climbProgress;
      const arcY = (1 - t) * (1 - t) * 2.5 + 2 * (1 - t) * t * 3.1; // drops smoothly from wave crest -> 0.0 floor!
      z.root.position.y = Math.max(0.0, arcY);
      z.root.position.z = 7.8 - t * 3.2; // arcs from z=7.8 -> z=4.6 inside the rear deck!
      z.root.rotation.y = Math.atan2(toP.x, toP.z);
      continue;
    }
    if (tDist > 0.05) {
      z.root.rotation.y = Math.atan2(toTarget.x, toTarget.z);
      if (z.exitWaypoint || dist > 1.15) {
        // Smooth pursuit acceleration: starts at 0.5x speed and accelerates to 1.0x over 3.2s of active chase!
        z.chaseTime = (z.chaseTime || 0) + zDt;
        const accelFactor = 0.5 + 0.5 * Math.min(1.0, z.chaseTime / 3.2);
        if (z.walkAction) z.walkAction.timeScale = 2.6 * accelFactor;
        toTarget.divideScalar(tDist);
        z.root.position.addScaledVector(toTarget, z.speed * accelFactor * zDt);
      } else if (iFrameTimer <= 0 && mode === 'PLAY') {
        hp--; if (statHp) statHp.textContent = `${hp}/${maxHp}`;
        flashAmt = 0.85; audio.playMundaneShot();
        z.root.position.addScaledVector(toP.divideScalar(dist), -1.8);
        triggerZombieStagger(z);
        if (hp <= 0) { returnToRoom204OnDeath(); break; }
      }
    }
  }

  // Rigid 3-Pass Zombie-to-Zombie Volume Collision Solver (0.92m shoulder volume -> zombies queue through doorways & NEVER overlap!)
  const ZOMBIE_MIN_SEP = 0.92;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < activeZombies.length; i++) {
      const z = activeZombies[i];
      if (z.dying || z.isSelector || (z.isTrainClimber && z.climbProgress < 1.0)) continue;
      for (let j = i + 1; j < activeZombies.length; j++) {
        const o = activeZombies[j];
        if (o.dying || o.isSelector || (o.isTrainClimber && o.climbProgress < 1.0)) continue;
        const dx = z.root.position.x - o.root.position.x;
        const dz = z.root.position.z - o.root.position.z;
        const d = Math.hypot(dx, dz);
        if (d < ZOMBIE_MIN_SEP) {
          const nx = d > 0.001 ? (dx / d) : Math.cos(i * 1.7 + j);
          const nz = d > 0.001 ? (dz / d) : Math.sin(i * 1.7 + j);
          const push = (ZOMBIE_MIN_SEP - d) * 0.52;
          z.root.position.x += nx * push; z.root.position.z += nz * push;
          o.root.position.x -= nx * push; o.root.position.z -= nz * push;
        }
      }
    }
    if (currentAct) {
      for (let i = 0; i < activeZombies.length; i++) {
        const z = activeZombies[i];
        if (z.dying || z.isSelector || (z.isTrainClimber && z.climbProgress < 1.0)) continue;
        currentAct.clampPosition(z.root.position, 0.36, z.root.position.y);
        // Strictly keep zombies inside unopened panoramic-glass storefronts until the door opens/breaks!
        if (z.lockedBuilding && !z.lockedBuilding.released && z.lockedBuilding.interiorBounds) {
          const b = z.lockedBuilding.interiorBounds;
          z.root.position.x = Math.max(b.minX, Math.min(b.maxX, z.root.position.x));
          z.root.position.z = Math.max(b.minZ, Math.min(b.maxZ, z.root.position.z));
        }
        z.root.position.y = currentAct.getFloorHeight(z.root.position.x, z.root.position.z, z.root.position.y);
      }
    }
  }

  // Fade out & remove 3D bullet holes smoothly after 10s (or immediately if their door/glass shattered!)
  for (let i = bulletHoles.length - 1; i >= 0; i--) {
    const h = bulletHoles[i];
    h.age += rawDt;
    if ((h.ownerProp && h.ownerProp.broken) || h.age >= h.life) {
      scene.remove(h.grp);
      bulletHoles.splice(i, 1);
      continue;
    }
    if (h.age > h.life - 2.0) {
      const f = Math.max(0, (h.life - h.age) / 2.0);
      h.cMat.opacity = 0.94 * f;
      h.rMat.opacity = 0.65 * f;
    }
  }

  // Update Flying Bullets, Tracers & Shards
  for (let i = activeBullets.length - 1; i >= 0; i--) {
    const b = activeBullets[i];
    b.dist = Math.min(b.totalLen, b.dist + b.speed * rawDt);
    b.slugGrp.position.copy(b.from).addScaledVector(b.dir, b.dist);
    b.beamGrp.position.copy(b.from).addScaledVector(b.dir, b.dist * 0.5);
    b.beamGrp.scale.set(1, Math.max(0.01, b.dist), 1);
    while (b.nextRingDist < b.dist) {
      spawnTrailRing(b.from.clone().addScaledVector(b.dir, b.nextRingDist), b.dir, b.accentHex, 0.78, 1.35);
      b.nextRingDist += 0.55;
    }
    if (b.dist >= b.totalLen) {
      scene.remove(b.slugGrp);
      tracers.push({ grp: b.beamGrp, mats: [b.coreMat, b.glowMat, b.darkMat], baseOpacities: [0.96, 0.58, 0.34], age: 0, life: 1.4, thinOut: true, timeDilated: true });
      if (b.onImpact) b.onImpact();
      activeBullets.splice(i, 1);
    }
  }
  const trailDt = rawDt * Math.max(0.22, timeScale);
  for (let i = tracers.length - 1; i >= 0; i--) {
    const tr = tracers[i];
    tr.age += tr.timeDilated ? trailDt : rawDt;
    const f = 1.0 - tr.age / tr.life;
    if (f <= 0) { scene.remove(tr.grp); tracers.splice(i, 1); continue; }
    tr.mats.forEach((m, idx) => { m.opacity = (tr.baseOpacities ? tr.baseOpacities[idx] : 0.85) * f; });
    if (tr.thinOut) tr.grp.scale.x = tr.grp.scale.z = 0.25 + 0.75 * f;
    if (tr.expandRate) tr.grp.scale.setScalar(1.0 + (1.0 - f) * tr.expandRate);
  }
  const vfxDt = rawDt * Math.max(0.18, timeScale);
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i]; s.age += vfxDt;
    const slow = s.age < 0.22 ? 0.28 : 1.0;
    if (s.isPage) { s.mesh.position.addScaledVector(s.vel, vfxDt * slow); s.vel.y *= 0.985; }
    else {
      s.vel.y -= 7.5 * vfxDt * slow; s.mesh.position.addScaledVector(s.vel, vfxDt * slow);
      if (s.mesh.position.y < 0.04) { s.mesh.position.y = 0.04; s.vel.y *= -0.35; s.vel.x *= 0.7; s.vel.z *= 0.7; }
    }
    s.mesh.rotation.x += s.rot.x * vfxDt * slow; s.mesh.rotation.y += s.rot.y * vfxDt * slow;
    if (s.age > s.life - 0.6) s.mesh.scale.multiplyScalar(0.92);
    if (s.age >= s.life) { scene.remove(s.mesh); shards.splice(i, 1); }
  }

  // Reticle Hover Feedback + Weapon Aim
  const aimNdc = pointerLocked ? new THREE.Vector2(0, 0) : mouseNdc;
  raycaster.setFromCamera(aimNdc, camera);
  let aimPt = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 7.0);
  const hovered = (mode === 'PLAY' || mode === 'BULLET') ? raycastColoredTarget(aimNdc) : null;
  if (hovered) {
    const hKey = hovered.kind === 'prop' ? `p_${hovered.propObj.id}` : `z_${activeZombies.indexOf(hovered.z)}_${hovered.wp.def.id}`;
    if (hKey !== lastHoveredKey) { lastHoveredKey = hKey; audio.playCylinderClick(0); }
    const col = hovered.def.hex || '#e60c20';
    reticle.style.setProperty('--lock-col', col);
    reticleRing?.style.setProperty('--lock-col', col);
    reticleRing?.classList.add('show');
    aimPt.copy(hovered.worldPos);
  } else {
    lastHoveredKey = '';
    reticleRing?.classList.remove('show');
  }
  reticle.classList.toggle('locked', !!hovered || inBullet || inDict);
  if (inDict) updateCalloutGeometry();
  if (inBullet) updatePinGeometries();

  smoothAim.lerp(aimPt, Math.min(1, rawDt * 16));
  recoil *= Math.pow(0.04, rawDt);
  weaponRig.position.set(0.24, -0.17, -0.44);
  weaponRig.lookAt(smoothAim);
  weaponRig.rotateX(recoil);

  // Update Diegetic Revolver Barrel Bloodline Charge Gauge (real-time 0..50 kills fill in Horde Mode!)
  const inHordeGauge = isHordeModeActive();
  barrelGaugeGroup.visible = inHordeGauge;
  if (inHordeGauge) {
    const ratio = Math.max(0.001, Math.min(1.0, hordeDictCharge / HORDE_DICT_CHARGE_MAX));
    const isFull = hordeDictCharge >= HORDE_DICT_CHARGE_MAX;
    const pulse = isFull ? (0.55 + 0.45 * Math.sin(now * 0.011)) : 0.0;
    barrelBloodMat.color.setHex(isFull ? (pulse > 0.65 ? 0xff4458 : 0xff1022) : 0xb80d1e);
    barrelGlowMat.opacity = isFull ? (0.35 + pulse * 0.45) : 0.14;
    for (let i = 0; i < barrelFillBars.length; i++) {
      barrelFillBars[i].scale.z = ratio;
      barrelGlowBars[i].visible = ratio > 0.02;
    }
  }

  // E-Key Pure 3.0s Front-Facing Revolver Admire / Inspect!
  let inspectLeftHandBlend = 0;
  if (revolverInspectTimer > 0) {
    revolverInspectTimer = Math.max(0, revolverInspectTimer - rawDt);
    const p = 1.0 - (revolverInspectTimer / REVOLVER_INSPECT_DUR); // 0 -> 1 over 3.0s
    const smooth = (t) => t * t * (3 - 2 * t);
    let blend = 1.0;
    if (p < 0.16) blend = smooth(p / 0.16);
    else if (p > 0.84) blend = 1.0 - smooth((p - 0.84) / 0.16);
    const sway = Math.sin(p * Math.PI * 2.0) * 0.06;
    weaponRig.position.set(
      0.24 - blend * 0.15,
      -0.17 + blend * (0.068 + Math.sin(p * Math.PI * 3.0) * 0.006),
      -0.44 + blend * 0.06
    );
    weaponRig.rotateY(blend * (0.82 + sway));
    weaponRig.rotateZ(blend * (0.18 + sway * 0.4));
    weaponRig.rotateX(blend * (-0.08 + Math.cos(p * Math.PI * 2.0) * 0.04));
  }

  // Animate Faceted Obsidian Left Hand (Pierce/Stab -> Clench Fist -> Pull Back) & Word Extraction Tethers!
  let clenchAmt = 0.14;
  if (handExtractTimer > 0) {
    handExtractTimer = Math.max(0, handExtractTimer - rawDt);
    const p = 1.0 - (handExtractTimer / HAND_EXTRACT_DUR); // 0 -> 1
    if (p < 0.18) {
      // Phase 1: Sharp forward STAB / PIERCE thrust (刺进!)
      const t = p / 0.18;
      leftHandRig.position.set(
        LEFT_HAND_REST.x + t * 0.14,
        LEFT_HAND_REST.y + t * 0.12,
        LEFT_HAND_REST.z - t * 0.22
      );
      leftHandRig.rotation.set(t * 0.28, -t * 0.22, -t * 0.18);
      clenchAmt = 0.05;
    } else if (p < 0.56) {
      // Phase 2: Violent CLENCH + PULL BACK ripping the word tether into palm (捏紧回拉!)
      const t = (p - 0.18) / 0.38;
      const ease = 1 - Math.pow(1 - t, 3);
      leftHandRig.position.set(
        LEFT_HAND_REST.x + 0.14 - ease * 0.10,
        LEFT_HAND_REST.y + 0.12 - ease * 0.05,
        LEFT_HAND_REST.z - 0.22 + ease * 0.28
      );
      leftHandRig.rotation.set(0.28 - ease * 0.52, -0.22 + ease * 0.32, -0.18 + ease * 0.48);
      clenchAmt = Math.min(1.0, 0.15 + ease * 0.95);
    } else {
      // Phase 3: Smooth relax back to ready crystal stance
      const t = (p - 0.56) / 0.44;
      leftHandRig.position.set(
        LEFT_HAND_REST.x + (1 - t) * 0.04,
        LEFT_HAND_REST.y + (1 - t) * 0.07,
        LEFT_HAND_REST.z + (1 - t) * 0.06
      );
      leftHandRig.rotation.set((1 - t) * -0.24, (1 - t) * 0.10, (1 - t) * 0.30);
      clenchAmt = 0.14 + (1 - t) * 0.86;
      floatingCoreUniforms.uExtractMix.value = Math.max(0, 1 - t);
    }
  } else if (inspectLeftHandBlend > 0.001) {
    // Left obsidian crystal hand sweeps across during inspect
    leftHandRig.position.set(
      LEFT_HAND_REST.x + inspectLeftHandBlend * 0.22,
      LEFT_HAND_REST.y + inspectLeftHandBlend * 0.08,
      LEFT_HAND_REST.z + inspectLeftHandBlend * 0.02
    );
    leftHandRig.rotation.set(0.06 + inspectLeftHandBlend * 0.22, 0.12 - inspectLeftHandBlend * 0.48, 0.08 - inspectLeftHandBlend * 0.25);
    clenchAmt = 0.14 + inspectLeftHandBlend * 0.35;
    floatingCoreUniforms.uExtractMix.value = 0;
  } else {
    const idleBob = Math.sin(now * 0.0022) * 0.008;
    leftHandRig.position.set(LEFT_HAND_REST.x, LEFT_HAND_REST.y + idleBob, LEFT_HAND_REST.z);
    leftHandRig.rotation.set(0.06, 0.12, 0.08);
    floatingCoreUniforms.uExtractMix.value = 0;
  }
  // Update Left-Hand Obsidian Crystal Live HP Gauge (full HP = 100% crimson, 1 HP = tiny crimson bottom tip, 0 = black!)
  const hpFrac = hp <= 0 ? 0.0 : Math.max(0.11, Math.min(1.0, hp / Math.max(1, maxHp)));
  floatingCoreUniforms.uHpRatio.value += (hpFrac - floatingCoreUniforms.uHpRatio.value) * Math.min(1, rawDt * 8.0);
  floatingCoreUniforms.uTime.value = now * 0.001;
  // Gentle levitation & slow spin of the floating obsidian crystal core above left hand!
  floatingCoreMesh.rotation.y += rawDt * (handExtractTimer > 0 ? 7.5 : 1.4);
  floatingCoreMesh.rotation.x = Math.sin(now * 0.002) * 0.22;
  floatingCoreMesh.position.y = 0.072 + Math.sin(now * 0.0035) * 0.006;
  for (let i = 0; i < leftFingers.length; i++) {
    const f = leftFingers[i];
    f.basePivot.rotation.x = (f.baseRotX || 0) - clenchAmt * 1.25;
    f.basePivot.rotation.y = (f.baseRotY || 0) * (1 - clenchAmt * 0.75);
    f.tipPivot.rotation.x = (f.tipRotX || 0) - clenchAmt * 1.40;
  }
  if (leftThumbPivot) {
    leftThumbPivot.rotation.y = (leftThumbPivot.userData.baseRotY || 0) + clenchAmt * 0.72;
    leftThumbPivot.rotation.z = (leftThumbPivot.userData.baseRotZ || 0) + clenchAmt * 0.42;
  }

  if (wordTethers.length > 0) {
    const palmWorld = new THREE.Vector3();
    leftPalmAnchor.getWorldPosition(palmWorld);
    for (let i = wordTethers.length - 1; i >= 0; i--) {
      const wt = wordTethers[i];
      wt.age += rawDt;
      const t = Math.min(1, wt.age / wt.life);
      if (t >= 1) {
        scene.remove(wt.lineMesh);
        scene.remove(wt.orb);
        wt.lineGeo.dispose();
        wt.lineMat.dispose();
        wt.orbMat.dispose();
        wordTethers.splice(i, 1);
        continue;
      }
      // Curved energetic word-soul tether from zombie -> player's clenching palm
      const mid = wt.start.clone().lerp(palmWorld, 0.5);
      mid.y += 0.32 * (1 - t);
      const posAttr = wt.lineGeo.attributes.position;
      posAttr.setXYZ(0, wt.start.x, wt.start.y, wt.start.z);
      posAttr.setXYZ(1, mid.x, mid.y, mid.z);
      posAttr.setXYZ(2, palmWorld.x, palmWorld.y, palmWorld.z);
      posAttr.needsUpdate = true;
      wt.lineMat.opacity = (1 - t) * 0.95;

      // Quadratic Bezier zipping crystal word-orb straight into left palm!
      const u = 1 - t;
      wt.orb.position.set(
        u * u * wt.start.x + 2 * u * t * mid.x + t * t * palmWorld.x,
        u * u * wt.start.y + 2 * u * t * mid.y + t * t * palmWorld.y,
        u * u * wt.start.z + 2 * u * t * mid.z + t * t * palmWorld.z
      );
      wt.orb.rotation.x += rawDt * 14;
      wt.orb.rotation.y += rawDt * 16;
      wt.orb.scale.setScalar(1.1 - t * 0.55);
      wt.orbMat.opacity = Math.min(1, (1 - t) * 1.4);
    }
  }

  // Reveal hidden brain-cores ONLY inside Truth-Glasses AND strictly inside camera cone (ZERO raycasts -> 60 FPS; depthTest:true blocks all walls!)
  const _coreWorldPos = new THREE.Vector3();
  for (let i = redHeadCores.length - 1; i >= 0; i--) {
    const c = redHeadCores[i];
    if (!c.parent) { redHeadCores.splice(i, 1); continue; }
    if (!inDict) {
      c.visible = false;
    } else {
      c.getWorldPosition(_coreWorldPos);
      c.visible = isInCameraConeFast(_coreWorldPos, 34);
    }
  }
  if (currentAct && currentAct.hordeCoreInstMesh) {
    currentAct.hordeCoreInstMesh.visible = inDict;
  }
  if (currentAct && currentAct.extraCoreMeshes) {
    for (let i = 0; i < currentAct.extraCoreMeshes.length; i++) {
      currentAct.extraCoreMeshes[i].visible = inDict;
    }
  }

  flashAmt *= 0.80;
  postUniforms.uBT.value += (((inDict || inBullet) ? 1 : 0) - postUniforms.uBT.value) * Math.min(1, rawDt * 10);
  postUniforms.uVision.value += ((inDict ? 1 : 0) - postUniforms.uVision.value) * Math.min(1, rawDt * 16);
  postUniforms.uFlash.value = flashAmt;

  renderer.setRenderTarget(rtMain);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
  if (started && mode !== 'DICT') drawCircularMinimap();
}

init();
animate();
