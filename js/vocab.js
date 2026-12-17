import * as THREE from 'three';

// ==============================================================================
// STRICT 1:1 VISUALLY-MODELED VOCABULARY REGISTRY (所见即所背 · 零乱配 · 零假音标)
// - Every single word has a dedicated, unmistakable 3D crystal mesh attached to
//   its exact anatomical bone, real IPA phonetic, and accurate Chinese meaning.
// - Per-Act pacing:
//     Act 1 (Hospital): 8 core body/ward words (1 word/zombie)
//     Act 2 (Street):   Full 24-word urban mix (1-2 words/zombie)
//     Act 3 (10-Car):   Full 24-word stacked exam (1->4 words/zombie)
// ==============================================================================

export const CAT_BODY = { color: 0xff1022, hex: '#ff1022', tag: '人体/生命' };
export const CAT_WEAR = { color: 0xffb000, hex: '#ffb000', tag: '服饰/饮食' };
export const CAT_ITEM = { color: 0x00b8ff, hex: '#00b8ff', tag: '手持器物' };

// Iconic Opening Awakening Word ("SELF · 自我")
export const SELF_WORD = {
  id: 'self', word: 'self', phonetic: '/self/', cn: '[自我觉醒] 自我',
  color: 0xffe066, hex: '#ffe066', tag: '自我觉醒',
  slot: 'CHEST', bone: 'Chest', aimY: 1.36, act1: true
};

// 4-Core Single-Zombie Difficulty Selector Words for Act 1 Hospital Opening!
// Right-click Truth-Glasses -> type ZERO / TWO / THREE / FOUR to instantly lock difficulty & launch!
export const DIFF_SELECTOR_WORDS = [
  { id: 'diff_zero',  word: 'zero',  phonetic: '/ˈzɪərəʊ/', cn: '难度：0 · 纯枪战无核心',     color: 0x00d8ff, hex: '#00d8ff', slot: 'HEAD',  bone: 'Head',     aimY: 1.84, diffChoice: 'diff0' },
  { id: 'diff_two',   word: 'two',   phonetic: '/tuː/',      cn: '难度：小学 · 全词显示/单核',    color: 0x00d66b, hex: '#00d66b', slot: 'CHEST', bone: 'Chest',    aimY: 1.36, diffChoice: 'primary' },
  { id: 'diff_three', word: 'three', phonetic: '/θriː/',     cn: '难度：高中 · 半词提示/双核',    color: 0xffb000, hex: '#ffb000', slot: 'LARM',  bone: 'ForearmL', aimY: 1.28, diffChoice: 'highschool' },
  { id: 'diff_four',  word: 'four',  phonetic: '/fɔː/',      cn: '难度：大学 · 无词盲拼/三核',    color: 0xff1022, hex: '#ff1022', slot: 'RARM',  bone: 'ForearmR', aimY: 0.96, diffChoice: 'college' }
];

// Standalone Horde Mode ("尸海模式") Selector Zombie beside the Difficulty Selector in Room 204!
export const HORDE_SELECTOR_WORDS = [
  { id: 'horde_ocean', word: 'ocean', phonetic: '/ˈəʊʃn/', cn: '海洋 · 直接进入尸海模式', color: 0xff1022, hex: '#ff1022', slot: 'CHEST', bone: 'Chest', aimY: 1.44, hordeChoice: true }
];

// 7 Non-Overlapping Anatomical Slots (supports up to 7 simultaneous words on 1 zombie)
export const SLOT_GROUPS = [
  [
    { id: 'heart',    word: 'heart',    phonetic: '/hɑːt/',       cn: '[人体/生命] 心脏',   ...CAT_BODY, slot: 'CHEST', bone: 'Chest',    aimY: 1.36, act1: true },
    { id: 'tie',      word: 'tie',      phonetic: '/taɪ/',        cn: '[服饰/饮食] 领带',   ...CAT_WEAR, slot: 'CHEST', bone: 'Chest',    aimY: 1.32, act1: false },
    { id: 'bone',     word: 'bone',     phonetic: '/bəʊn/',       cn: '[人体/生命] 骨头',   ...CAT_BODY, slot: 'CHEST', bone: 'Chest',    aimY: 1.34, act1: true }
  ],
  [
    { id: 'crown',    word: 'crown',    phonetic: '/kraʊn/',      cn: '[服饰/饮食] 王冠',   ...CAT_WEAR, slot: 'HEAD',  bone: 'Head',     aimY: 1.82, act1: false },
    { id: 'hat',      word: 'hat',      phonetic: '/hæt/',        cn: '[服饰/饮食] 帽子',   ...CAT_WEAR, slot: 'HEAD',  bone: 'Head',     aimY: 1.86, act1: false }
  ],
  [
    { id: 'eye',      word: 'eye',      phonetic: '/aɪ/',         cn: '[人体/生命] 眼睛',   ...CAT_BODY, slot: 'FACE',  bone: 'Head',     aimY: 1.66, act1: true },
    { id: 'glasses',  word: 'glasses',  phonetic: '/ˈɡlɑːsɪz/',   cn: '[服饰/饮食] 眼镜',   ...CAT_WEAR, slot: 'FACE',  bone: 'Head',     aimY: 1.66, act1: true }
  ],
  [
    { id: 'watch',    word: 'watch',    phonetic: '/wɒtʃ/',       cn: '[手持器物] 手表',   ...CAT_ITEM, slot: 'LARM',  bone: 'ForearmL', aimY: 1.32, act1: true },
    { id: 'book',     word: 'book',     phonetic: '/bʊk/',        cn: '[手持器物] 书',     ...CAT_ITEM, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34, act1: false },
    { id: 'phone',    word: 'phone',    phonetic: '/fəʊn/',       cn: '[手持器物] 手机',   ...CAT_ITEM, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34, act1: false },
    { id: 'cup',      word: 'cup',      phonetic: '/kʌp/',        cn: '[服饰/饮食] 杯子',   ...CAT_WEAR, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34, act1: true },
    { id: 'apple',    word: 'apple',    phonetic: '/ˈæpl/',       cn: '[服饰/饮食] 苹果',   ...CAT_WEAR, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34, act1: false },
    { id: 'ball',     word: 'ball',     phonetic: '/bɔːl/',       cn: '[手持器物] 球',     ...CAT_ITEM, slot: 'LARM',  bone: 'ForearmL', aimY: 1.34, act1: false }
  ],
  [
    { id: 'hand',     word: 'hand',     phonetic: '/hænd/',       cn: '[人体/生命] 手',     ...CAT_BODY, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90, act1: true },
    { id: 'bag',      word: 'bag',      phonetic: '/bæɡ/',        cn: '[手持器物] 公文包', ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.85, act1: false },
    { id: 'key',      word: 'key',      phonetic: '/kiː/',        cn: '[手持器物] 钥匙',   ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.86, act1: false },
    { id: 'banana',   word: 'banana',   phonetic: '/bəˈnɑːnə/',   cn: '[服饰/饮食] 香蕉',   ...CAT_WEAR, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90, act1: false },
    { id: 'bottle',   word: 'bottle',   phonetic: '/ˈbɒtl/',      cn: '[服饰/饮食] 瓶子',   ...CAT_WEAR, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90, act1: true },
    { id: 'sword',    word: 'sword',    phonetic: '/sɔːd/',       cn: '[手持器物] 剑',     ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.92, act1: false },
    { id: 'umbrella', word: 'umbrella', phonetic: '/ʌmˈbrelə/',   cn: '[手持器物] 雨伞',   ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.95, act1: false },
    { id: 'ring',     word: 'ring',     phonetic: '/rɪŋ/',        cn: '[服饰/饮食] 戒指',   ...CAT_WEAR, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90, act1: false },
    { id: 'clock',    word: 'clock',    phonetic: '/klɒk/',       cn: '[手持器物] 时钟',   ...CAT_ITEM, slot: 'RARM',  bone: 'ForearmR', aimY: 0.90, act1: false }
  ],
  [
    { id: 'belt',     word: 'belt',     phonetic: '/belt/',       cn: '[服饰/饮食] 腰带',   ...CAT_WEAR, slot: 'WAIST', bone: 'Hips',     aimY: 0.95, act1: false }
  ],
  [
    { id: 'shoe',     word: 'shoe',     phonetic: '/ʃuː/',        cn: '[服饰/饮食] 鞋',     ...CAT_WEAR, slot: 'FOOT',  bone: 'FootR',    aimY: 0.14, act1: false }
  ]
];

export const ALL_WORDS = SLOT_GROUPS.flat();

// Pick N non-overlapping visually-modeled words for a zombie (respecting Act 1 hospital theme if requested)
export function pickWeakpointsForZombie(count, usedFirstWords, hospitalOnly = false) {
  const n = Math.min(7, Math.max(1, count));
  const groups = SLOT_GROUPS
    .map((grp) => hospitalOnly ? grp.filter((w) => w.act1) : grp)
    .filter((grp) => grp.length > 0)
    .sort(() => Math.random() - 0.5);

  const chosen = [];
  for (const grp of groups) {
    if (chosen.length >= n) break;
    const fresh = grp.filter((w) => !usedFirstWords.has(w.word));
    const pool = (fresh.length > 0) ? fresh : grp;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    chosen.push(pick);
    if (chosen.length === 1) usedFirstWords.add(pick.word);
  }
  return chosen;
}

// Track player performance & missed words for End-of-Demo Settlement Screen
export class VocabTracker {
  constructor() {
    this.reset();
  }
  reset() {
    this.startTime = performance.now();
    this.totalAttempts = 0;
    this.correctHits = 0;
    this.bestVolley = 0;
    this.missedMap = new Map(); // word -> { def, count }
    this.masteredSet = new Set();
  }
  recordHit(def) {
    this.totalAttempts++;
    this.correctHits++;
    if (def && def.word) this.masteredSet.add(def.word);
  }
  recordMiss(def) {
    this.totalAttempts++;
    if (!def || !def.word) return;
    const prev = this.missedMap.get(def.word);
    this.missedMap.set(def.word, { def, count: prev ? prev.count + 1 : 1 });
  }
  recordVolley(hitsInVolley) {
    if (hitsInVolley > this.bestVolley) this.bestVolley = hitsInVolley;
  }
  getSummary(kills) {
    const elapsedSec = Math.max(1, Math.round((performance.now() - this.startTime) / 1000));
    const acc = this.totalAttempts > 0 ? Math.round((this.correctHits / this.totalAttempts) * 100) : 100;
    const missedList = Array.from(this.missedMap.values()).sort((a, b) => b.count - a.count);
    return {
      kills,
      elapsedSec,
      accuracy: acc,
      bestVolley: this.bestVolley,
      masteredCount: this.masteredSet.size,
      missedList
    };
  }
}

export function findBone(root, key) {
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

export function buildCrystalWeakpointProp(wave, zombieRoot, makeCrystalMat) {
  const mat = makeCrystalMat(wave.color);
  const g = new THREE.Group();
  const id = wave.id;

  if (id === 'diff_zero') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 6, 12), mat);
    g.add(ring);
    g.position.set(0, 0.14, 0.02);
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }
  if (id === 'diff_two') {
    const chest = findBone(zombieRoot, 'Chest') || zombieRoot;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), mat);
    core.scale.set(0.9, 1.35, 0.45);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 5, 8), mat);
    g.add(core, halo);
    g.position.set(0, 0.05, 0.14);
    chest.add(g);
    return { prop: g, mat, targets: [g] };
  }
  if (id === 'diff_three') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), mat);
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.014, 5, 8), mat);
    orbit.rotation.x = Math.PI * 0.45;
    g.add(gem, orbit);
    g.position.set(0, 0.24, 0.04);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }
  if (id === 'diff_four') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), mat);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), mat);
    spike.position.y = 0.08;
    g.add(gem, spike);
    g.position.set(0, 0.24, 0.04);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }
  if (id === 'horde_ocean') {
    const chest = findBone(zombieRoot, 'Chest') || zombieRoot;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), mat);
    core.scale.set(1.0, 1.45, 0.55);
    const waveRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 6, 12), mat);
    const waveRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 6, 12), mat);
    waveRing2.rotation.x = Math.PI * 0.35;
    g.add(core, waveRing1, waveRing2);
    g.position.set(0, 0.06, 0.16);
    chest.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'self') {
    // Radiant Sanctum-Gold Faceted Mirror-Diamond Crest on Chest (Opening Word: SELF)
    const chest = findBone(zombieRoot, 'Chest') || zombieRoot;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat);
    core.scale.set(0.85, 1.35, 0.45);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 5, 8), mat);
    g.add(core, halo);
    g.position.set(0, 0.05, 0.14);
    chest.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'tie') {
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


  if (id === 'shield') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.045, 6), mat);
    plate.rotation.x = Math.PI * 0.5;
    const boss = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), mat);
    boss.position.z = 0.04;
    g.add(plate, boss);
    g.position.set(0.06, 0.18, 0.08);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'axe') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.54, 6), mat);
    handle.position.y = 0.22;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.032), mat);
    blade.position.set(0.08, 0.42, 0);
    g.add(handle, blade);
    g.position.set(0, 0.22, 0.04);
    g.rotation.set(0.45, 0, -0.2);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'guitar') {
    const chest = findBone(zombieRoot, 'Chest') || zombieRoot;
    const body1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.055, 8), mat);
    body1.rotation.x = Math.PI * 0.5;
    body1.position.set(-0.08, -0.06, 0);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.38, 0.028), mat);
    neck.position.set(0.09, 0.14, 0);
    neck.rotation.z = -0.55;
    g.add(body1, neck);
    g.position.set(0, 0.06, 0.19);
    chest.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'camera') {
    const chest = findBone(zombieRoot, 'Chest') || zombieRoot;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.09), mat);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.09, 10), mat);
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(0, 0, 0.075);
    const flash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.05), mat);
    flash.position.set(0.05, 0.09, 0);
    g.add(body, lens, flash);
    g.position.set(0, 0.08, 0.19);
    chest.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'laptop') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.18), mat);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.17, 0.02), mat);
    screen.position.set(0, 0.085, -0.09);
    screen.rotation.x = -0.22;
    g.add(baseDeck, screen);
    g.position.set(0, 0.24, 0.08);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'lamp') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.16, 6), mat);
    stem.position.y = 0.08;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.15, 8), mat);
    shade.position.y = 0.21;
    g.add(stem, shade);
    g.position.set(0, 0.18, 0);
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'bread') {
    const arm = findBone(zombieRoot, 'ForearmL') || zombieRoot;
    const loaf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.13), mat);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.24, 8), mat);
    top.rotation.z = Math.PI * 0.5;
    top.position.y = 0.055;
    g.add(loaf, top);
    g.position.set(0, 0.24, 0.05);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'cake') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    const layer1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.10, 10), mat);
    const layer2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.08, 10), mat);
    layer2.position.y = 0.09;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6), mat);
    candle.position.y = 0.17;
    g.add(layer1, layer2, candle);
    g.position.set(0, 0.20, 0);
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'star') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    const p1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), mat);
    const p2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), mat);
    p2.rotation.y = Math.PI * 0.25;
    p2.rotation.z = Math.PI * 0.25;
    g.add(p1, p2);
    g.position.set(0, 0.28, 0);
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'moon') {
    const head = findBone(zombieRoot, 'Head') || zombieRoot;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.036, 6, 12, Math.PI * 1.25), mat);
    arc.rotation.z = 0.6;
    g.add(arc);
    g.position.set(0, 0.28, 0);
    head.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'tree') {
    const arm = findBone(zombieRoot, 'ForearmR') || zombieRoot;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.20, 6), mat);
    trunk.position.y = 0.10;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.22, 6), mat);
    c1.position.y = 0.26;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 6), mat);
    c2.position.y = 0.39;
    g.add(trunk, c1, c2);
    g.position.set(0, 0.22, 0.04);
    arm.add(g);
    return { prop: g, mat, targets: [g] };
  }

  if (id === 'car') {
    const hips = findBone(zombieRoot, 'Hips') || zombieRoot;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.15), mat);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.13), mat);
    cabin.position.set(0, 0.075, 0);
    g.add(chassis, cabin);
    g.position.set(0, 0.04, 0.20);
    hips.add(g);
    return { prop: g, mat, targets: [g] };
  }

  return { prop: g, mat, targets: [g] };
}

export let FULL_WORDS_1000 = [];

export async function loadWordBank1000() {
  if (FULL_WORDS_1000.length > 0) return FULL_WORDS_1000;
  try {
    const res = await fetch("./assets/words_1000.json?v=1");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) FULL_WORDS_1000 = data;
    }
  } catch (e) {
    console.warn("Failed to load words_1000.json", e);
  }
  return FULL_WORDS_1000;
}

export function pickWeakpointsByTopics(count, usedFirstWords, topics = null) {
  const n = Math.min(7, Math.max(1, count));
  const src = FULL_WORDS_1000.length > 0 ? FULL_WORDS_1000 : ALL_WORDS;
  let pool = (Array.isArray(topics) && topics.length > 0)
    ? src.filter((w) => topics.includes(w.topic))
    : src;
  if (pool.length < n) pool = src;
  const chosen = [];
  const usedSlots = new Set();
  const usedWords = new Set();
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  for (const item of shuffled) {
    if (chosen.length >= n) break;
    if (usedWords.has(item.word)) continue;
    if (usedSlots.has(item.slot) && chosen.length < 7) continue;
    if (chosen.length === 0 && usedFirstWords && usedFirstWords.has(item.word) && shuffled.length > 20) continue;
    chosen.push(item);
    usedSlots.add(item.slot);
    usedWords.add(item.word);
    if (chosen.length === 1 && usedFirstWords) usedFirstWords.add(item.word);
  }
  while (chosen.length < n && shuffled.length > 0) {
    const pick = shuffled[Math.floor(Math.random() * shuffled.length)];
    if (!usedWords.has(pick.word)) {
      chosen.push(pick);
      usedWords.add(pick.word);
    } else break;
  }
  return chosen.length > 0 ? chosen : pickWeakpointsForZombie(n, usedFirstWords || new Set(), false);
}


export const EXTRA_CRAFTED_WORDS = [
  { id: 'shield', word: 'shield', cn: '盾牌', phonetic: '/ʃiːld/', color: 0x00d8ff, hex: '#00d8ff', slot: 'ARM_L', bone: 'ForearmL', aimY: 1.20, topic: '工具与交通' },
  { id: 'axe',    word: 'axe',    cn: '斧头', phonetic: '/æks/',   color: 0xff1022, hex: '#ff1022', slot: 'ARM_R', bone: 'ForearmR', aimY: 1.22, topic: '工具与交通' },
  { id: 'guitar', word: 'guitar', cn: '吉他', phonetic: '/ɡɪˈtɑːr/', color: 0xffb800, hex: '#ffb800', slot: 'CHEST', bone: 'Chest',    aimY: 1.32, topic: '语言与学习' },
  { id: 'camera', word: 'camera', cn: '相机', phonetic: '/ˈkæmrə/',  color: 0x00d8ff, hex: '#00d8ff', slot: 'CHEST', bone: 'Chest',    aimY: 1.38, topic: '工具与交通' },
  { id: 'laptop', word: 'laptop', cn: '电脑', phonetic: '/ˈlæptɒp/', color: 0x00d8ff, hex: '#00d8ff', slot: 'ARM_L', bone: 'ForearmL', aimY: 1.20, topic: '语言与学习' },
  { id: 'lamp',   word: 'lamp',   cn: '台灯', phonetic: '/læmp/',    color: 0xffb800, hex: '#ffb800', slot: 'HEAD',  bone: 'Head',     aimY: 1.84, topic: '家具与家居' },
  { id: 'bread',  word: 'bread',  cn: '面包', phonetic: '/bred/',    color: 0xffb800, hex: '#ffb800', slot: 'ARM_L', bone: 'ForearmL', aimY: 1.20, topic: '食物与饮料' },
  { id: 'cake',   word: 'cake',   cn: '蛋糕', phonetic: '/keɪk/',    color: 0xff4fa3, hex: '#ff4fa3', slot: 'HEAD',  bone: 'Head',     aimY: 1.82, topic: '食物与饮料' },
  { id: 'star',   word: 'star',   cn: '星星', phonetic: '/stɑːr/',   color: 0xffb800, hex: '#ffb800', slot: 'HEAD',  bone: 'Head',     aimY: 1.84, topic: '植物与自然' },
  { id: 'moon',   word: 'moon',   cn: '月亮', phonetic: '/muːn/',    color: 0x00d8ff, hex: '#00d8ff', slot: 'HEAD',  bone: 'Head',     aimY: 1.84, topic: '植物与自然' },
  { id: 'tree',   word: 'tree',   cn: '大树', phonetic: '/triː/',    color: 0x00d66b, hex: '#00d66b', slot: 'ARM_R', bone: 'ForearmR', aimY: 1.25, topic: '植物与自然' },
  { id: 'car',    word: 'car',    cn: '汽车', phonetic: '/kɑːr/',    color: 0xff1022, hex: '#ff1022', slot: 'WAIST', bone: 'Hips',     aimY: 0.96, topic: '工具与交通' }
];

export function pickCraftedWeakpoints(count, globalUsedWords, preferredIds = null) {
  const n = Math.min(4, Math.max(1, count));
  const allCrafted = [...ALL_WORDS, ...EXTRA_CRAFTED_WORDS];
  const byId = new Map(allCrafted.map((w) => [w.id, w]));
  let pool = [];
  if (Array.isArray(preferredIds) && preferredIds.length > 0) {
    for (const pid of preferredIds) {
      const w = byId.get(pid);
      if (w && (!globalUsedWords || !globalUsedWords.has(w.word))) pool.push(w);
    }
  }
  const rest = allCrafted.filter((w) => (!globalUsedWords || !globalUsedWords.has(w.word)) && !pool.includes(w));
  const shuffledPool = [...pool].sort(() => Math.random() - 0.5);
  const shuffledRest = [...rest].sort(() => Math.random() - 0.5);
  const candidates = [...shuffledPool, ...shuffledRest];
  const chosen = [];
  const usedSlots = new Set();
  for (const item of candidates) {
    if (chosen.length >= n) break;
    if (usedSlots.has(item.slot)) continue;
    chosen.push(item);
    usedSlots.add(item.slot);
    if (globalUsedWords) globalUsedWords.add(item.word);
  }
  if (chosen.length < n) {
    const fallback = [...allCrafted].sort(() => Math.random() - 0.5);
    for (const item of fallback) {
      if (chosen.length >= n) break;
      if (usedSlots.has(item.slot) || chosen.some((c) => c.word === item.word)) continue;
      chosen.push(item);
      usedSlots.add(item.slot);
    }
  }
  return chosen;
}

const TOPIC_TO_MODEL_IDS = {
  '动物与生物': ['heart', 'eye', 'bone', 'hand', 'star'],
  '食物与饮料': ['apple', 'banana', 'cup', 'bottle', 'bread', 'cake'],
  '植物与自然': ['tree', 'star', 'moon', 'umbrella', 'apple'],
  '家具与家居': ['lamp', 'clock', 'book', 'cup', 'key'],
  '建筑与地点': ['key', 'lamp', 'clock', 'car', 'shield'],
  '工具与交通': ['car', 'key', 'camera', 'axe', 'sword', 'shield', 'phone', 'laptop'],
  '服饰与身体': ['hat', 'crown', 'glasses', 'tie', 'belt', 'shoe', 'watch', 'ring', 'bag', 'heart', 'eye', 'bone', 'hand'],
  '人物与角色': ['crown', 'hat', 'glasses', 'tie', 'self', 'guitar', 'camera'],
  '颜色与形状': ['star', 'moon', 'ball', 'ring', 'crown'],
  '尺寸与属性': ['ball', 'shield', 'sword', 'axe', 'bone'],
  '数量与度量': ['clock', 'watch', 'book', 'ball', 'ring'],
  '位置与关系': ['key', 'umbrella', 'bag', 'car', 'tree'],
  '动作与行为': ['sword', 'axe', 'shield', 'ball', 'shoe', 'hand', 'guitar'],
  '语言与学习': ['book', 'laptop', 'phone', 'glasses', 'guitar', 'lamp'],
  '时间与频率': ['clock', 'watch', 'moon', 'star', 'lamp'],
  '语法与表达': ['book', 'phone', 'laptop', 'self', 'eye'],
  '抽象概念与知识': ['star', 'moon', 'heart', 'crown', 'book', 'eye', 'key']
};

export function pickTowerUniqueWeakpoints(count, globalUsedWords, topics = null) {
  const n = Math.min(4, Math.max(1, count));
  const allCrafted = [...ALL_WORDS, ...EXTRA_CRAFTED_WORDS];
  const craftedByWord = new Map(allCrafted.map((w) => [w.word.toLowerCase(), w]));
  const fullPool = FULL_WORDS_1000.length > 0 ? FULL_WORDS_1000 : allCrafted;

  // 1) 优先从本层主题的精做词 + 1000词库中抽取全局未用过的词
  let primary = [];
  if (Array.isArray(topics) && topics.length > 0) {
    const tSet = new Set(topics);
    primary = fullPool.filter((w) => tSet.has(w.topic) && (!globalUsedWords || !globalUsedWords.has(w.word.toLowerCase())));
  }
  const secondary = fullPool.filter((w) => (!globalUsedWords || !globalUsedWords.has(w.word.toLowerCase())) && !primary.includes(w));
  const candidates = [
    ...primary.sort(() => Math.random() - 0.5),
    ...secondary.sort(() => Math.random() - 0.5)
  ];

  const chosen = [];
  const usedSlots = new Set();
  for (const raw of candidates) {
    if (chosen.length >= n) break;
    const lw = raw.word.toLowerCase();
    if (globalUsedWords && globalUsedWords.has(lw)) continue;
    // 如果该词本身就是 37 个精做词之一，直接用精做词定义；否则按主题映射到一个高辨识度 3D 模型 id
    let item = craftedByWord.get(lw);
    if (!item) {
      const modelIds = TOPIC_TO_MODEL_IDS[raw.topic] || ['heart', 'crown', 'eye', 'watch', 'key', 'star', 'book'];
      let h = 0;
      for (let i = 0; i < lw.length; i++) h = (h * 31 + lw.charCodeAt(i)) >>> 0;
      const mappedId = modelIds[h % modelIds.length];
      const refCrafted = allCrafted.find((c) => c.id === mappedId);
      item = {
        ...raw,
        id: mappedId,
        slot: refCrafted ? refCrafted.slot : raw.slot,
        bone: refCrafted ? refCrafted.bone : raw.bone,
        aimY: refCrafted ? refCrafted.aimY : raw.aimY
      };
    }
    if (usedSlots.has(item.slot) && chosen.length < 4) continue;
    chosen.push(item);
    usedSlots.add(item.slot);
    if (globalUsedWords) globalUsedWords.add(lw);
  }
  return chosen.length > 0 ? chosen : pickCraftedWeakpoints(n, globalUsedWords, null);
}
