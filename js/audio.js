// All sound is synthesised here. No samples. Each DJ is a small recipe the sequencer improvises on.
import { seeded, clamp, lerp } from './kit.js';

const MIN = [0, 2, 3, 5, 7, 8, 10], PHR = [0, 1, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], PHD = [0, 1, 4, 5, 7, 8, 10];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const FORM = [['intro', 4], ['groove', 8], ['break', 4], ['build', 4], ['drop', 16], ['groove', 8], ['break', 8], ['build', 4], ['drop', 16]];

export const SETS = {
  carl: { vol: 1.2, bpm: 121, root: 45, sc: DOR, prog: [0, 0, 3, 4], k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: 'x.xxx.xxx.xxx.xx', bass: 'x..x..x...x.x...', bs: 'round', stab: '..x....x..x.....', st: 'organ', lead: 'ep', dens: .3, swing: .12, kick: [115, 46, .3, .8] },
  grandma: { vol: .82, bpm: 142, root: 41, sc: PHR, prog: [0, 0, 0, 1], k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: 'xxxxxxxxxxxxxxxx', bass: '.xxx.xxx.xxx.xxx', bs: 'rumble', stab: '...x..x....x..x.', st: 'metal', lead: 'acid', dens: .45, kick: [190, 47, .34, 1.15], drive: 7 },
  moth: { vol: 1.6, bpm: 84, root: 50, sc: MAJ, prog: [0, 5, 3, 4], k: 'x.........x.....', c: '................', o: '................', h: '....x.......x...', bass: 'x...............', bs: 'sub', pad: 1, lead: 'bell', dens: .34, kick: [80, 45, .4, .45], wet: 1 },
  porta: { vol: 1.25, bpm: 132, root: 43, sc: MIN, prog: [0, 5, 2, 6], k: 'x.....x...x.....', c: '....x..x.x..x..x', o: '......x.......x.', h: 'x.x.x.x.x.x.x.x.', bass: 'x..x.x....x.x...', bs: 'saw', stab: 'x..x..x...x..x..', st: 'piano', lead: 'square', dens: .3, swing: .1, kick: [140, 50, .2, 1], snare: 1 },
  lasagna: { bpm: 140, root: 41, sc: MIN, prog: [0, 0, 5, 6], k: 'x.........x.....', c: '........x.......', o: '..............x.', h: 'x.xxx.x.x.xxx.xx', bass: 'x.......x.......', bs: 'wobble', stab: '................', lead: 'square', dens: .22, kick: [150, 45, .3, 1.15], snare: 1, big: 1 },
  baroness: { bpm: 145, root: 40, sc: PHD, prog: [0, 0, 1, 0], k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: '..x...x...x...x.', bass: '.xxx.xxx.xxx.xxx', bs: 'psy', stab: '................', lead: 'psy', dens: .62, kick: [230, 50, .16, 1.05] },
  kevin: { bpm: 122, root: 41, sc: MAJ, prog: [5, 3, 0, 4], k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: '..xx..xx..xx..xx', bass: 'x.xxx.xxx.xxx.xx', bs: 'round', pad: 1, arp: 1, stab: '................', lead: 'pluck', dens: .42, kick: [115, 47, .28, .9], wet: .7 },
  bike: { bpm: 174, root: 41, sc: MIN, prog: [0, 5, 3, 6], k: 'x.........x.....', c: '....x.......x...', o: '................', h: 'x.x.x.xxx.x.x.x.', bass: 'x.....x...x.....', bs: 'reese', pad: 1, stab: '................', lead: 'pluck', dens: .26, kick: [150, 52, .17, 1.05], snare: 1, ghost: '.......x.x.....x', wet: .5 },
  goose: { vol: 1.3, bpm: 128, root: 45, sc: PHR, prog: [0, 0, 0, 0], k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: 'xxxxxxxxxxxxxxxx', bass: 'x...x...x...x...', bs: 'sub', stab: '................', lead: 'acid', dens: .72, honk: 1, kick: [160, 48, .25, 1] },
  neighbors: { bpm: 126, root: 41, sc: MIN, prog: [0, 0, 5, 6], k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: '................', bass: '..x...x...x..x..', bs: 'saw', stab: '................', lead: 'none', dens: 0, kick: [140, 48, .28, 1] },
};

export class AudioEngine {
  constructor() { this.on = false; this.set = null; this.beat = 0; this.section = ''; this.marks = []; this.hold = 0; this.vol = 1; this.stepN = 0; this.track = 0; }
  start() {
    if (this.on) { this.ctx.resume?.(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' }); this.on = true;
    const G = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; comp.connect(C.destination); this.master = G(.78, comp);
    this.music = G(0, this.master); this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.connect(this.music); this.hp = C.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 10; this.hp.connect(this.lp);
    this.drum = G(1, this.hp); this.duck = G(1, this.hp); this.sfx = G(.8, this.master);
    // noise, reverb, delay
    const L = C.sampleRate * 2, nb = this.noise = C.createBuffer(1, L, C.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < L; i++) nd[i] = Math.random() * 2 - 1;
    const rl = C.sampleRate * 2.4 | 0, rb = C.createBuffer(2, rl, C.sampleRate); for (let c = 0; c < 2; c++) { const d = rb.getChannelData(c); for (let i = 0; i < rl; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.6); }
    const cv = C.createConvolver(); cv.buffer = rb; this.verb = G(.5, cv); cv.connect(this.duck); this.sverb = G(.3); { const c2 = C.createConvolver(); c2.buffer = rb; this.sverb.connect(c2); c2.connect(this.sfx); }
    this.del = C.createDelay(1); this.fb = G(.42, this.del); this.del.connect(this.fb); this.echo = G(.35, this.del); this.del.connect(this.duck); this.del.connect(this.verb);
    // wind and motor
    const loop = (type, f, q, v) => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = G(v, this.master); s.connect(b); b.connect(g); s.start(); return { b, g }; };
    this.wind = loop('bandpass', 380, .7, .03); this.roll = loop('lowpass', 160, .5, 0); this.fireL = loop('bandpass', 700, .4, 0);
    const o = C.createOscillator(), o2 = C.createOscillator(); o.type = 'triangle'; o2.type = 'sawtooth'; this.eng = [o, o2]; this.engG = G(0, this.master); const ef = C.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 420; o.connect(ef); o2.connect(ef); ef.connect(this.engG); o.start(); o2.start();
    this.play('neighbors'); this.timer = setInterval(() => this.tick(), 40);
    document.addEventListener('visibilitychange', () => document.hidden ? C.suspend() : C.resume());
  }
  get now() { return this.on ? this.ctx.currentTime : 0; }

  // ---- sequencer
  play(id) {
    this.id = id; if (!this.on) return; this.set = SETS[id]; this.form = 0; this.formLeft = FORM[0][1]; this.section = id === 'neighbors' ? 'groove' : 'intro'; this.stepN = 0; this.bar = 0; this.track = 0; this.next = this.ctx.currentTime + .12; this.marks = []; this.hold = 0; this.holding = false; this.reseed();
    this.del.delayTime.setTargetAtTime(60 / this.set.bpm * .75, this.now, .02); this.verb.gain.value = this.set.wet ? .9 : .45; this.hp.frequency.cancelScheduledValues(0); this.hp.frequency.value = 10;
  }
  reseed() {
    const r = this.r = seeded((Math.random() * 1e9) | 0), S = this.set; this.shift = this.track ? [0, 0, 2, -2, 3][Math.floor(r() * 5)] : 0; this.motif = []; let d = Math.floor(r() * 5);
    for (let i = 0; i < 16; i++) { const strong = i % 4 === 0 || i % 4 === 3; if (r() < S.dens * (strong ? 1.35 : .8)) { d = clamp(d + Math.floor(r() * 5) - 2, -2, 9); this.motif.push({ d, a: r() < .3, s: r() < .25 }); } else this.motif.push(null); }
    if (S.dens && !this.motif[0]) this.motif[0] = { d: 0, a: true }; this.wob = Array.from({ length: 8 }, () => [2, 4, 3, 6, 8, 1][Math.floor(r() * 6)]);
  }
  buildStart() { if (!this.on || this.holding) return; this.holding = true; this.hold = 0; }
  // Release: the drop lands on the next beat. Returns how long the build was, in beats.
  buildEnd() { if (!this.holding) return 0; this.holding = false; const b = this.hold; this.hold = 0; if (!this.on) return b; if (b < 1.5) { this.hp.frequency.setTargetAtTime(10, this.now, .05); this.section = 'groove'; return 0; } this.pendingDrop = true; return b; }
  tick() {
    const C = this.ctx, S = this.set; if (!S) return; if (this.next < C.currentTime - .3) this.next = C.currentTime + .05;
    while (this.next < C.currentTime + .16) {
      const s16 = 60 / S.bpm / 4; let i = this.stepN % 16;
      if (this.pendingDrop && i % 4 === 0) { this.pendingDrop = false; this.stepN = 0; i = 0; this.section = 'drop'; this.form = 4; this.formLeft = 16; this.bar = 0; this.crash(this.next); this.boom(this.next); this.hp.frequency.cancelScheduledValues(this.next); this.hp.frequency.setValueAtTime(10, this.next); this.marks.push({ t: this.next, drop: 1 }); }
      const sw = S.swing && i % 2 ? s16 * S.swing : 0; this.step(i, this.next + sw, s16); if (i % 4 === 0) this.marks.push({ t: this.next, beat: 1, kick: S.k[i] === 'x' });
      else if (S.k[i] === 'x' && !['break'].includes(this.section)) this.marks.push({ t: this.next, kick: 1 });
      this.next += s16; this.stepN++; if (this.holding) this.hold += .25;
      if (this.stepN % 16 === 0) { this.bar++; if (!this.holding && this.id !== 'neighbors' && --this.formLeft <= 0) { this.form++; if (this.form >= FORM.length) { this.form = 1; this.track++; this.reseed(); this.marks.push({ t: this.next, track: 1 }); } this.section = FORM[this.form][0]; this.formLeft = FORM[this.form][1]; if (this.section === 'drop') { this.crash(this.next); this.hp.frequency.setValueAtTime(10, this.next); this.marks.push({ t: this.next, auto: 1 }); } } }
    }
  }
  // Called each frame. Returns events that have become audible.
  poll(dt) {
    this.beat *= Math.exp(-dt * 6.5); if (!this.on) return []; const n = this.ctx.currentTime + (this.ctx.outputLatency || 0) * -1, out = []; while (this.marks.length && this.marks[0].t <= n) { const m = this.marks.shift(); if (m.kick || m.beat) this.beat = Math.max(this.beat, m.kick ? 1 : .55); out.push(m); } return out;
  }

  note(d, oct = 0) { const S = this.set, n = S.sc.length, o = Math.floor(d / n); return S.root + this.shift + S.sc[((d % n) + n) % n] + 12 * (o + oct); }
  step(i, t, s) {
    const S = this.set, b = this.bar, chord = S.prog[b % S.prog.length], hold = this.holding, sec = hold ? 'hold' : this.section, last = this.formLeft === 1;
    const full = sec === 'drop', on = c => c && c[i] === 'x', kick = sec === 'intro' || sec === 'groove' || full || (sec === 'build' && !last && !S.big);
    if (kick && on(S.k)) this.kick(t);
    if (hold) { const h = this.hold, every = h < 4 ? 4 : h < 8 ? 2 : 1; if (i % every === 0) { this.snare(t, .25 + Math.min(.45, h * .035), 1 + h * .04); if (every > 1 && i % 4 === 0) this.kick(t, .6); } this.hp.frequency.setTargetAtTime(Math.min(1400, 20 + h * h * 9), t, .1); if (i % 4 === 0) this.riser(t, s * 4, h); }
    if (sec === 'build') { const q = (4 - this.formLeft) + i / 16, every = q < 2 ? 4 : q < 3 ? 2 : 1; if (i % every === 0) this.snare(t, .14 + q * .08, 1 + q * .15); if (i === 0) this.riser(t, s * 16, q * 3); }
    if ((sec === 'groove' || full) && on(S.c)) S.snare ? this.snare(t, .75) : this.clap(t, .5); if ((sec === 'groove' || full) && S.ghost && S.ghost[i] === 'x') this.snare(t, .16, 1.3);
    if (sec !== 'break' && sec !== 'hold' && on(S.h)) this.hat(t, (i % 4 === 2 ? .17 : .1) * (sec === 'intro' ? .7 : 1), .035); if ((full || sec === 'groove') && on(S.o)) this.hat(t, .2, .16);
    if (full && b % 8 === 0 && i === 0) this.crash(t, .5);
    if ((full || sec === 'groove') && on(S.bass)) this.bass(t, s, chord, i, full);
    if (on(S.stab) && (full || sec === 'groove' || sec === 'break')) this.stab(t, s, chord, sec === 'break' ? .5 : 1);
    if (S.pad && i === 0 && sec !== 'intro') this.pad(t, s * 16, chord, sec === 'break' || sec === 'build' || S.wet === 1 ? 1 : .6);
    if (sec === 'break' && !S.pad && i === 0 && S.dens) this.pad(t, s * 16, chord, .7);
    if (S.arp && sec !== 'intro') this.pluck(t, this.note(chord + [0, 2, 4, 7, 4, 2, 9, 4][i % 8], 2), .055, .2);
    const m = this.motif[i], v = b % 4 === 3 && i > 11 ? 2 : 0; if (m && S.dens && (full || sec === 'break' || sec === 'build' || S.wet === 1 || hold)) this.lead(t, s, (S.lead === 'acid' || S.lead === 'psy' ? 0 : chord) + m.d + v, m, sec);
    if (S.honk && ((full && (i === 6 || i === 14) && b % 2) || (full && b % 4 === 3 && i > 11))) this.goose(t, .3, this.duck, 1 + (i % 4) * .12);
  }

  // ---- voices
  env(g, t, a, v, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  osc(type, f, t, end, to, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  amp(to) { const g = this.ctx.createGain(); g.gain.value = 0; g.connect(to); return g; }
  filt(type, f, q, to) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  nz(t, d, to) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.connect(to); s.start(t, Math.random() * 1.5, d); return s; }
  shape(k) { this.shapes ||= {}; if (!this.shapes[k]) { const c = new Float32Array(512); for (let i = 0; i < 512; i++) c[i] = Math.tanh((i / 255.5 - 1) * k); this.shapes[k] = c; } const w = this.ctx.createWaveShaper(); w.curve = this.shapes[k]; return w; }
  kick(t, v = 1) { const [f0, f1, d, amp] = this.set.kick, g = this.amp(this.drum); let to = g; if (this.set.drive) { const w = this.shape(this.set.drive); w.connect(g); to = w; } const o = this.osc('sine', f0, t, t + d + .1, to); o.frequency.exponentialRampToValueAtTime(f1, t + .07); g.gain.setValueAtTime(amp * v * .95, t); g.gain.exponentialRampToValueAtTime(.001, t + d); const c = this.amp(this.drum); this.env(c, t, .001, .2 * v, .012); this.nz(t, .02, c); const k = this.duck.gain; k.cancelScheduledValues(t); k.setValueAtTime(.22, t); k.linearRampToValueAtTime(1, t + Math.min(.24, 60 / this.set.bpm * .6)); }
  snare(t, v, p = 1) { const g = this.amp(this.drum); this.env(g, t, .001, v * .55, .17); this.nz(t, .2, this.filt('highpass', 1300 * p, .5, g)); const h = this.amp(this.drum); this.env(h, t, .001, v * .5, .1); const o = this.osc('triangle', 260 * p, t, t + .15, h); o.frequency.exponentialRampToValueAtTime(150 * p, t + .08); if (this.set.big && v > .6) g.connect(this.verb); }
  clap(t, v) { const f = this.filt('bandpass', 1500, 1.1, this.drum); for (const d of [0, .011, .023]) { const g = this.amp(f); this.env(g, t + d, .001, v, d > .02 ? .16 : .02); this.nz(t + d, .2, g); if (d > .02) g.connect(this.verb); } }
  hat(t, v, d) { const g = this.amp(this.drum); this.env(g, t, .001, v, d); this.nz(t, d + .02, this.filt('highpass', 7600, .8, g)); }
  crash(t, v = 1) { const g = this.amp(this.drum); this.env(g, t, .002, .3 * v, 1.7); this.nz(t, 1.9, this.filt('highpass', 4200, .4, g)); g.connect(this.verb); }
  boom(t) { const g = this.amp(this.drum); this.env(g, t, .004, .8, 1.3); const o = this.osc('sine', 88, t, t + 1.5, g); o.frequency.exponentialRampToValueAtTime(28, t + 1.2); }
  riser(t, d, h) { const g = this.amp(this.duck), f = this.filt('bandpass', 500 + h * 220, 1.6, g); f.frequency.setValueAtTime(500 + h * 240, t); f.frequency.linearRampToValueAtTime(700 + (h + 1) * 260, t + d); g.gain.setValueAtTime(.05 + h * .006, t); g.gain.linearRampToValueAtTime(.06 + h * .009, t + d); g.gain.linearRampToValueAtTime(0, t + d + .02); this.nz(t, Math.min(d + .03, .45), f); const o = this.amp(this.duck); o.gain.setValueAtTime(.03, t); o.gain.linearRampToValueAtTime(0, t + d); const q = this.osc('sawtooth', hz(this.set.root + 24 + h), t, t + d, o); q.frequency.linearRampToValueAtTime(hz(this.set.root + 25 + h), t + d); }
  bass(t, s, ch, i, full) {
    const S = this.set, f = hz(this.note(ch, S.bs === 'sub' ? -1 : (S.root > 44 ? -1 : 0))); const g = this.amp(this.duck);
    if (S.bs === 'round') { const l = this.filt('lowpass', 420, 4, g); l.frequency.setValueAtTime(900, t); l.frequency.exponentialRampToValueAtTime(180, t + .18); this.env(g, t, .006, .42, s * 2.1); this.osc('sawtooth', f, t, t + s * 2.4, l); this.osc('sine', f, t, t + s * 2.4, g); }
    else if (S.bs === 'rumble') { this.env(g, t, .01, .4, s * 1.1); const w = this.shape(4), l = this.filt('lowpass', 210, 1, g); w.connect(l); this.osc('sawtooth', f, t, t + s * 1.4, w); g.connect(this.verb); }
    else if (S.bs === 'psy') { const l = this.filt('lowpass', 900, 6, g); l.frequency.setValueAtTime(full ? 1700 : 800, t); l.frequency.exponentialRampToValueAtTime(150, t + s * .8); this.env(g, t, .003, .46, s * .85); this.osc('sawtooth', f, t, t + s, l); this.osc('sine', f, t, t + s, g); }
    else if (S.bs === 'sub') { this.env(g, t, .02, .5, s * (S.bpm < 100 ? 14 : 3)); this.osc('sine', f * (S.bpm < 100 ? 1 : 2), t, t + s * 15, g); }
    else if (S.bs === 'saw') { const l = this.filt('lowpass', 700, 5, g); l.frequency.setValueAtTime(full ? 1500 : 700, t); l.frequency.exponentialRampToValueAtTime(220, t + .2); this.env(g, t, .004, .36, s * 1.9); this.osc('sawtooth', f, t, t + s * 2.2, l, -7); this.osc('square', f, t, t + s * 2.2, l, 7); }
    else if (S.bs === 'reese') { const d = s * 5, l = this.filt('lowpass', full ? 900 : 380, 2, g); l.frequency.setValueAtTime(300, t); l.frequency.linearRampToValueAtTime(full ? 1300 : 500, t + d * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.27, t + .015); g.gain.setValueAtTime(.27, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d); for (const x of [-16, 0, 17]) this.osc('sawtooth', f, t, t + d, l, x); this.osc('sine', f, t, t + d, g); }
    else if (S.bs === 'wobble') {
      const d = s * 7.8, rate = this.wob[(this.bar * 2 + (i ? 1 : 0)) % 8] * S.bpm / 60 / 2, w = this.shape(3.5), l = this.filt('lowpass', 700, 9, w); w.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(full ? .26 : .17, t + .01); g.gain.setValueAtTime(full ? .26 : .17, t + d * .93); g.gain.linearRampToValueAtTime(0, t + d);
      l.frequency.setValueAtTime(full ? 1250 : 520, t); const m = this.ctx.createGain(); m.gain.value = full ? 1130 : 420; m.connect(l.frequency); this.osc('sine', rate, t, t + d, m); this.osc('sawtooth', f, t, t + d, l, -11); this.osc('square', f * 1.005, t, t + d, l, 9); const q = this.amp(this.duck); q.gain.setValueAtTime(.36, t); q.gain.setValueAtTime(.36, t + d * .9); q.gain.linearRampToValueAtTime(0, t + d); this.osc('sine', f, t, t + d, q);
    }
  }
  stab(t, s, ch, v) {
    const S = this.set, ns = [0, 2, 4, 6].map(d => this.note(ch + d, 1)); const g = this.amp(this.duck);
    if (S.st === 'organ') { const l = this.filt('lowpass', 1500, 1, g); this.env(g, t, .004, .11 * v, .3); for (const n of ns) { this.osc('triangle', hz(n), t, t + .4, l); this.osc('sine', hz(n + 12), t, t + .4, l); } g.connect(this.echo); g.connect(this.verb); }
    else if (S.st === 'piano') { this.env(g, t, .002, .1 * v, .28); const l = this.filt('lowpass', 3600, 1, g); for (const n of ns.slice(0, 3)) { this.osc('sawtooth', hz(n + 12), t, t + .35, l); this.osc('triangle', hz(n), t, t + .35, l); } g.connect(this.verb); }
    else if (S.st === 'metal') { this.env(g, t, .001, .1 * v, .16); const l = this.filt('bandpass', 1700, 3, g); for (const r of [1, 1.41, 2.63]) this.osc('square', hz(ns[0] + 12) * r, t, t + .2, l); g.connect(this.verb); g.connect(this.echo); }
  }
  pad(t, d, ch, v) { const g = this.amp(this.duck), l = this.filt('lowpass', 900, .6, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 * v, t + d * .25); g.gain.setValueAtTime(.05 * v, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d * 1.12); l.frequency.setValueAtTime(600, t); l.frequency.linearRampToValueAtTime(this.section === 'break' ? 2600 : 1500, t + d); g.connect(this.verb); for (const k of [0, 2, 4, 8]) { const f = hz(this.note(ch + k, 1)); this.osc('sawtooth', f, t, t + d * 1.13, l, -9); this.osc('sawtooth', f, t, t + d * 1.13, l, 8); } }
  pluck(t, n, v, d) { const g = this.amp(this.duck), l = this.filt('lowpass', 3000, 2, g); l.frequency.setValueAtTime(4200, t); l.frequency.exponentialRampToValueAtTime(500, t + d); this.env(g, t, .003, v, d); this.osc('sawtooth', hz(n), t, t + d + .05, l); this.osc('square', hz(n), t, t + d + .05, l, 6); g.connect(this.echo); g.connect(this.verb); }
  lead(t, s, d, m, sec) {
    const S = this.set, v = sec === 'drop' ? 1 : .7;
    if (S.lead === 'pluck') return this.pluck(t, this.note(d, 2), .13 * v, .32);
    const g = this.amp(this.duck);
    if (S.lead === 'bell') { this.env(g, t, .01, .1, 1.9); const f = hz(this.note(d, 2)); this.osc('sine', f, t, t + 2, g); const h = this.amp(g); this.env(h, t, .002, .4, .5); this.osc('sine', f * 2.76, t, t + .7, h); g.connect(this.echo); g.connect(this.verb); }
    else if (S.lead === 'ep') { this.env(g, t, .004, .13 * v, .5); const f = hz(this.note(d, 2)); this.osc('sine', f, t, t + .6, g); this.osc('triangle', f * 2, t, t + .6, this.filt('lowpass', 1800, 1, g)); g.connect(this.echo); }
    else if (S.lead === 'square') { const l = this.filt('lowpass', 2600, 2, g); this.env(g, t, .004, .075 * v, .2); const o = this.osc('square', hz(this.note(d, 2)), t, t + .3, l); if (m.s) o.frequency.exponentialRampToValueAtTime(hz(this.note(d + 2, 2)), t + .12); g.connect(this.echo); }
    else if (S.lead === 'acid' || S.lead === 'psy') { // a resonant, sliding little monster
      const q = S.lead === 'psy' ? 14 : 17, sweep = .5 + .5 * Math.sin((this.bar + this.stepN / 16) * .39), top = (S.lead === 'psy' ? 900 : 450) + sweep * 2600 * (m.a ? 1.3 : .8), w = this.shape(2.5), l = this.filt('lowpass', top, q, w); w.connect(g); l.frequency.setValueAtTime(top, t); l.frequency.exponentialRampToValueAtTime(top * .16 + 90, t + (m.a ? .2 : .13)); this.env(g, t, .003, (m.a ? .12 : .085) * v, s * (m.s ? 1.9 : 1.1)); const o = this.osc(S.lead === 'psy' ? 'square' : 'sawtooth', hz(this.note(d, S.lead === 'psy' ? 2 : 1)), t, t + s * 2.4, l); if (m.s) o.frequency.exponentialRampToValueAtTime(hz(this.note(d + 3, S.lead === 'psy' ? 2 : 1)), t + s); g.connect(this.echo);
    }
  }
  goose(t, v, to = this.sfx, p = 1) { for (const [f, k] of [[310, 1], [325, .7]]) { const g = this.amp(to), l = this.filt('bandpass', 1050 * p, 2.4, g); this.env(g, t, .012, v * k * 1.6, .2); const o = this.osc('sawtooth', f * p, t, t + .28, l); o.frequency.setValueAtTime(f * p * .8, t); o.frequency.linearRampToValueAtTime(f * p * 1.25, t + .05); o.frequency.linearRampToValueAtTime(f * p * .85, t + .24); } }

  // ---- one-shots
  tone(type, f0, f1, d, v, o = {}) { if (!this.on) return; const t = this.now + (o.at || 0), g = this.amp(this.sfx); this.env(g, t, o.a || .005, v, d); const l = o.lp ? this.filt('lowpass', o.lp, o.q || 1, g) : g, q = this.osc(type, f0, t, t + d + .1, l); q.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); if (o.wet) g.connect(this.sverb); }
  puff(f, d, v, o = {}) { if (!this.on) return; const t = this.now + (o.at || 0), g = this.amp(this.sfx); this.env(g, t, o.a || .01, v, d); const b = this.filt(o.type || 'bandpass', f, o.q || .8, g); b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(o.f1 || f * .4, t + d); this.nz(t, Math.min(d + .1, 1.9), b); if (o.wet) g.connect(this.sverb); }
  horn(id) { if (!this.on) return; const t = this.now; if (id === 'goose') { this.goose(t, .5); this.goose(t + .24, .4, this.sfx, .92); } else if (id === 'ship') for (const f of [87, 110, 131]) this.tone('sawtooth', f, f * .97, 1.3, .22, { a: .06, lp: 900, wet: 1 }); else if (id === 'slide') { this.tone('sine', 420, 1500, .35, .3); this.tone('sine', 1500, 380, .5, .3, { at: .36 }); } else if (id === 'kazoo') [0, 4, 7, 12].forEach((n, i) => { this.tone('sawtooth', hz(57 + n), hz(57 + n) * 1.02, i > 2 ? .4 : .13, .24, { at: i * .13, lp: 2200, q: 7 }); }); else for (const [a, f] of [[0, 392], [.17, 311]]) { this.tone('square', f, f * .96, .15, .26, { at: a, lp: 1900, q: 5 }); this.tone('sawtooth', f * 1.01, f * .95, .15, .2, { at: a, lp: 1500 }); } }
  squelch() { this.puff(500, .4, .5, { f1: 160, q: 3 }); this.tone('sawtooth', 130 + Math.random() * 60, 55, .38, .3, { lp: 520, q: 9 }); }
  blorp() { this.tone('sine', 190 + Math.random() * 80, 520, .1, .4); this.tone('sine', 520, 130, .13, .3, { at: .09 }); }
  splat() { this.puff(900, .16, .4, { f1: 200 }); this.tone('sine', 230, 70, .13, .3); }
  poof() { this.puff(260, .75, 1.1, { f1: 90, type: 'lowpass', a: .03 }); this.puff(1800, .45, .22, { f1: 400 }); }
  bonk() { this.tone('triangle', 210, 90, .22, .5); this.puff(700, .08, .3); }
  boing() { this.tone('sine', 150, 460, .32, .4); }
  ding(n = 0) { for (const [k, v] of [[1, .2], [2.01, .08]]) this.tone('sine', hz(79 + n) * k, hz(79 + n) * k, .6, v, { wet: 1 }); }
  jingle() { [0, 4, 7, 12, 16].forEach((n, i) => { this.tone('triangle', hz(67 + n), hz(67 + n), .4, .24, { at: i * .09, wet: 1 }); }); }
  cheer(v = 1) { for (let i = 0; i < 9; i++) { const f = 330 + Math.random() * 420, a = Math.random() * .25; this.tone('sawtooth', f, f * (1.2 + Math.random() * .5), .35 + Math.random() * .4, .035 * v, { at: a, a: .08, lp: 1700, q: 4, wet: 1 }); } this.puff(1500, .9, .1 * v, { a: .12, f1: 1100 }); }
  boomFar() { this.puff(150, 1.3, .7, { type: 'lowpass', f1: 50, wet: 1 }); this.puff(2600, .5, .08, { at: .2 }); }
  // continuous: speed, storm, big fire, music volume, city closeness
  mix(dt, o) {
    if (!this.on) return; const t = this.now, S = (p, v, k = .12) => p.setTargetAtTime(v, t, k), a = Math.abs(o.v); S(this.wind.g.gain, .025 + o.storm * .3 + a * .0012); S(this.wind.b.frequency, 320 + o.storm * 420 + Math.sin(t * .7) * 130); S(this.roll.g.gain, Math.min(.16, a * .008)); S(this.eng[0].frequency, 42 + a * 5.2 + (o.boost ? 34 : 0)); S(this.eng[1].frequency, 42.7 + a * 5.2 + (o.boost ? 34 : 0)); S(this.engG.gain, .035 + a * .0022); S(this.fireL.g.gain, o.fire * .4);
    S(this.music.gain, o.music * (this.set?.vol || 1), .25); S(this.lp.frequency, o.lp, .2);
  }
}
