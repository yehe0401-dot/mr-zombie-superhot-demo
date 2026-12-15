// Web Audio API Synthesizer for《丧尸先生 · 罪恶之城》
// Rain, rhythmic rail clack, blackout relay snap, thunder, .357 metallic reverb,
// glass shatter, fluttering Bible pages, and distant church silver bell chime.

export class NoirAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientBus = null;
    this.ambientFilter = null;
    this.rainGain = null;
    this.noiseBuffer = null;
    this.reverbBuffer = null;
    this.started = false;
    this.muted = false;
    this.railTimer = 0;
    this.heartbeatTimer = 0;
  }

  init() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.started = true;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);

    // Ambient bus with low-pass filter (muffles smoothly during Bullet Time!)
    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = 18000;
    this.ambientFilter.connect(this.master);

    this.ambientBus = this.ctx.createGain();
    this.ambientBus.gain.value = 1.0;
    this.ambientBus.connect(this.ambientFilter);

    // Shared 2s white noise buffer
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Metallic enclosed-carriage impulse response for reverb
    this.reverbBuffer = this.ctx.createBuffer(2, Math.floor(sr * 1.8), sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = this.reverbBuffer.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 2.8) * (0.6 + 0.4 * Math.sin(t * 220 + ch));
      }
    }

    // Continuous storm rain loop
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    const rainBand = this.ctx.createBiquadFilter();
    rainBand.type = 'bandpass';
    rainBand.frequency.value = 1150;
    rainBand.Q.value = 0.65;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.14;
    rainSrc.connect(rainBand);
    rainBand.connect(this.rainGain);
    this.rainGain.connect(this.ambientBus);
    rainSrc.start();

    // Subtle train carriage rumble
    const rumbleOsc = this.ctx.createOscillator();
    rumbleOsc.type = 'triangle';
    rumbleOsc.frequency.value = 44;
    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.value = 0.055;
    rumbleOsc.connect(rumbleGain);
    rumbleGain.connect(this.ambientBus);
    rumbleOsc.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0.0 : 0.85, this.ctx.currentTime, 0.04);
  }

  setBulletTime(active) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.ambientFilter.frequency.setTargetAtTime(active ? 380 : 18000, now, 0.08);
  }

  update(dt, inBulletTime) {
    if (!this.ctx || this.muted) return;
    // Rhythmic iron rail clack-clack every ~1.35s
    this.railTimer += dt * (inBulletTime ? 0.2 : 1.0);
    if (this.railTimer >= 1.35) {
      this.railTimer = 0;
      this.playRailClack(0);
      this.playRailClack(0.18);
    }
    if (inBulletTime) {
      this.heartbeatTimer += dt;
      if (this.heartbeatTimer >= 0.72) {
        this.heartbeatTimer = 0;
        this.playHeartbeat();
      }
    } else {
      this.heartbeatTimer = 0.5;
    }
  }

  playRailClack(delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.09);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.ambientBus);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playHeartbeat() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [off, freq, vol] of [[0, 62, 0.22], [0.16, 48, 0.16]]) {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.11);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  playThunder() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, t);
    lp.frequency.exponentialRampToValueAtTime(55, t + 1.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.75);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.ambientBus);
    src.start(t);
    src.stop(t + 1.8);
  }

  playBlackoutSnap(lightsOff) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = lightsOff ? 2200 : 3100;
    bp.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.07);
  }

  playCylinderClick(step = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450 + step * 110, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.032);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  playWrongKey() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.linearRampToValueAtTime(110, t + 0.09);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playTomeBash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  // ===========================================================================
  // 5-BEAT HOLY PURIFICATION SOUND:
  // Violent .357 Boom + Reverb -> Stained Glass Shatter -> Rain Ducking
  // -> Distant Church Silver Bell + Choir Shimmer + Bible Pages Fluttering!
  // ===========================================================================
  playPurificationShot(isBoss = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // 1. Duck rain for 0.28s for dramatic cinema vacuum
    if (this.rainGain) {
      this.rainGain.gain.cancelScheduledValues(t);
      this.rainGain.gain.setValueAtTime(0.02, t);
      this.rainGain.gain.linearRampToValueAtTime(0.14, t + 0.45);
    }

    // 2. Heavy .357 Revolver Crack + Carriage Metallic Reverb
    const gunSrc = this.ctx.createBufferSource();
    gunSrc.buffer = this.noiseBuffer;
    const gunLP = this.ctx.createBiquadFilter();
    gunLP.type = 'lowpass';
    gunLP.frequency.setValueAtTime(4200, t);
    gunLP.frequency.exponentialRampToValueAtTime(220, t + 0.26);
    const gunG = this.ctx.createGain();
    gunG.gain.setValueAtTime(0.75, t);
    gunG.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    const conv = this.ctx.createConvolver();
    conv.buffer = this.reverbBuffer;
    const revG = this.ctx.createGain();
    revG.gain.value = 0.42;

    gunSrc.connect(gunLP);
    gunLP.connect(gunG);
    gunG.connect(this.master);
    gunG.connect(conv);
    conv.connect(revG);
    revG.connect(this.master);
    gunSrc.start(t);
    gunSrc.stop(t + 0.3);

    // Sub punch
    const punch = this.ctx.createOscillator();
    const punchG = this.ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(140, t);
    punch.frequency.exponentialRampToValueAtTime(32, t + 0.18);
    punchG.gain.setValueAtTime(0.65, t);
    punchG.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    punch.connect(punchG);
    punchG.connect(this.master);
    punch.start(t);
    punch.stop(t + 0.21);

    // 3. Beat 2 (0.05s): Stained-Glass / Crystal Shatter
    const shatterT = t + 0.05;
    for (let i = 0; i < 6; i++) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      const f = 2400 + Math.random() * 3400;
      o.frequency.setValueAtTime(f, shatterT + i * 0.012);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, shatterT + 0.16 + i * 0.012);
      g.gain.setValueAtTime(0.075, shatterT + i * 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, shatterT + 0.18 + i * 0.012);
      o.connect(g);
      g.connect(this.master);
      o.start(shatterT + i * 0.012);
      o.stop(shatterT + 0.22 + i * 0.012);
    }

    // 4. Beat 4-5 (0.09s): Distant Reverberant Church Silver Bell + Airy Choir Chord
    const bellT = t + 0.09;
    const bellFreqs = isBoss ? [523.25, 659.25, 1046.5, 1567.98, 2093.0] : [659.25, 987.77, 1318.5, 1975.5];
    bellFreqs.forEach((freq, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, bellT);
      const decay = isBoss ? 2.6 : 1.7;
      const amp = (idx === 0 ? 0.16 : 0.08 / (idx + 0.5));
      g.gain.setValueAtTime(0.001, bellT);
      g.gain.linearRampToValueAtTime(amp, bellT + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, bellT + decay);
      o.connect(g);
      g.connect(conv);
      g.connect(this.master);
      o.start(bellT);
      o.stop(bellT + decay + 0.05);
    });

    // 5. Bible/Dictionary Paper Pages Fluttering (0.16s)
    const paperT = t + 0.16;
    for (let i = 0; i < 4; i++) {
      const ps = this.ctx.createBufferSource();
      ps.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600 + i * 420;
      bp.Q.value = 2.2;
      const pg = this.ctx.createGain();
      const st = paperT + i * 0.065;
      pg.gain.setValueAtTime(0.001, st);
      pg.gain.linearRampToValueAtTime(0.09, st + 0.02);
      pg.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
      ps.connect(bp);
      bp.connect(pg);
      pg.connect(this.master);
      ps.start(st);
      ps.stop(st + 0.16);
    }
  }

  // Crisp dry .357 magnum lead gunshot (for real-time suppression/knockback & 2-shot prop breaking!)
  playMundaneShot() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + 0.19);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.12);
    og.gain.setValueAtTime(0.45, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(og); og.connect(this.master);
    osc.start(t); osc.stop(t + 0.15);
  }

  // Deep bass whoosh when entering 5s Core-Shatter Bullet Time
  playBulletTimeEnter() {
    if (!this.ctx) return;
    this.setBulletTime(true);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.24);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.27);
  }

  // Crisp mechanical typewriter / cylinder click on each typed letter
  playTypeTick() {
    this.playCylinderClick(1);
  }

  // Juicy AAA FPS headshot crystal "DING / CRACK" chime (clean high-frequency metallic ping!)
  playHeadshotDing() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1480, t);
    osc.frequency.exponentialRampToValueAtTime(2200, t + 0.045);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.15);

    const osc2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2960, t);
    g2.gain.setValueAtTime(0.16, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc2.connect(g2); g2.connect(this.master);
    osc2.start(t); osc2.stop(t + 0.12);
  }
}
