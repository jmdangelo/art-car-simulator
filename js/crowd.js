// What the burners are up to: strolling, biking, dancing, queueing, sticking to the car.
import { THREE, at, rnd, pick, clamp, damp, wrap, yawTo, lerp, U } from './kit.js';
import { People, MODE } from './people.js';
import { NAMES, PUDDLE } from './content.js';
import { TEMPLE, hits } from './world.js';

const _m = new THREE.Matrix4(), _a = new THREE.Matrix4(), _b = new THREE.Matrix4();
const inCity = (x, z) => { const r = Math.hypot(x, z); if (r < 255 || r > 445) return false; const c = ((Math.atan2(x, -z) / 6.28318 * 12) + 12) % 12; return c > 1.7 && c < 10.3; };

export class Crowd {
  constructor(G, n) {
    this.G = G; this.p = new People(G.scene, n + 40); this.free = []; this.seats = Array(14).fill(null); this.queue = []; this.float = 0;
    for (let i = 0; i < n; i++) { const p = this.p.make(); p.name = NAMES[i % NAMES.length]; p.bike = Math.random() < .28; p.want = Math.random() < .22; this.free.push(p); this.place(p, 10, 190); }
    this.dj = this.p.make({ hide: true }); this.stage = []; for (const s of G.world.stages) for (let i = 0; i < 13; i++) { const d = Math.hypot(s.x, s.z), k = 1 - rnd(13, 34) / d, o = rnd(-17, 17), p = this.p.make({ x: s.x * k - s.z / d * o, z: s.z * k + s.x / d * o, mode: MODE.dance }); p.yaw = yawTo(s.x - p.x, s.z - p.z) + rnd(-.4, .4); this.stage.push(p); }
    this.driver = this.p.make({ acc: 3, a: '#2f43d8', b: '#ffd52e', mode: MODE.sit });
  }
  place(p, a, b) {
    const c = this.G.car; for (let i = 0; i < 14; i++) { const t = rnd(6.283), d = rnd(a, b), x = c.x + Math.sin(t) * d, z = c.z + Math.cos(t) * d, r = Math.hypot(x, z); if (r > 610 || r < 24 || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 24) continue; if (inCity(x, z)) { const rr = [296, 330, 364, 398][Math.floor(rnd(4))] + rnd(-2.5, 2.5); p.x = x / r * rr; p.z = z / r * rr; if (Math.hypot(p.x - c.x, p.z - c.z) < a * .6) continue; } else { p.x = x; p.z = z; } if (hits(p.x, p.z, .5).length) continue; break; }
    p.y = 0; p.state = 'walk'; p.t = rnd(4, 14); p.flash = 0; p.hide = false; p.m = null; this.aim(p);
  }
  aim(p) { if (inCity(p.x, p.z)) { const r = Math.hypot(p.x, p.z), a = Math.atan2(p.x, p.z) + rnd(.05, .13) * (Math.random() < .5 ? -1 : 1); p.tx = Math.sin(a) * r; p.tz = Math.cos(a) * r; } else { const a = rnd(6.283), d = p.bike ? rnd(60, 160) : rnd(10, 45); p.tx = p.x + Math.sin(a) * d; p.tz = p.z + Math.cos(a) * d; if (inCity(p.tx, p.tz)) { p.tx *= .8; p.tz *= .8; } } }
  get count() { return this.seats.filter(Boolean).length; }
  // Put someone in the puddle. Returns false when it's full.
  seat(p) { const i = this.seats.indexOf(null); if (i < 0) return false; this.seats[i] = p; p.seat = i; p.state = 'ride'; p.since = this.G.t; const k = this.free.indexOf(p); if (k >= 0) this.free.splice(k, 1); p.want = false; return true; }
  leave(p, x, z) { this.seats[p.seat] = null; p.m = null; p.state = 'walk'; p.x = x; p.z = z; p.y = 0; p.t = 3; p.yaw = rnd(6); p.cheer = 3; this.free.push(p); this.aim(p); }
  nearest(x, z, r, f) { let b = null, bd = r; for (const p of this.free) { const d = Math.hypot(p.x - x, p.z - z) - (p.want ? 14 : 0); if (d < bd && (!f || f(p))) { bd = d; b = p; } } return b; }

  update(dt) {
    const G = this.G, c = G.car, v = Math.abs(c.v), dance = !!G.dj && !G.quiet, B = G.burn, gather = G.gather; let near = 0; this.p.mesh.material.visible = true;
    const parked = v < .8 && !gather && !G.quiet; if (!parked && !G.serving) { for (const q of this.queue) { q.state = 'walk'; q.t = 0; } this.queue = []; }
    for (const p of this.free) {
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1; if (p.cheer > 0) { p.cheer -= dt; p.mode = MODE.wave; p.yaw = yawTo(dx, dz); continue; }
      if (p.state === 'fly') { p.y += p.vy * dt; p.vy -= 20 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.mode = MODE.flail; if (p.y <= 0) { p.y = 0; p.state = 'walk'; p.cheer = 1.5; } continue; }
      if (d < 3.6 && v > 3 && c.y < 1.5 && p.state !== 'queue') { G.bump(p); if (p.state === 'ride') continue; }
      let tx = p.tx, tz = p.tz, sp = p.bike ? 6.2 : 1.5, arrive = MODE.idle, stop = 1.2;
      if (gather) { if (p.ga === undefined) { p.ga = rnd(6.283); p.gr = rnd(gather.r0, gather.r1); } tx = gather.x + Math.sin(p.ga) * p.gr; tz = gather.z + Math.cos(p.ga) * p.gr; if (d > 170 && Math.hypot(tx - c.x, tz - c.z) < 200) { p.x = tx; p.z = tz; } sp = p.bike ? 7 : 3; arrive = gather.quiet ? MODE.sit : B && B.t > 4 ? (p.ph > .5 ? MODE.dance : MODE.wave) : MODE.idle; if (gather.quiet) p.y = Math.hypot(tx - p.x, tz - p.z) < 1.3 ? -.72 * p.s : 0; }
      else {
        p.ga = undefined; if (p.y < 0) p.y = 0; if (d > 235) { this.place(p, 110, 200); continue; }
        if (p.state === 'queue') { const i = this.queue.indexOf(p), o = G.out(); tx = o.x + o.dx * (.85 + i * 1.05) + (i ? Math.sin(i * 2) * .25 : 0); tz = o.z + o.dz * (.85 + i * 1.05); sp = 6.5; stop = .25; arrive = i ? MODE.idle : MODE.cone; if (Math.hypot(tx - p.x, tz - p.z) < .3) { p.x = tx; p.z = tz; p.yaw = yawTo(-o.dx, -o.dz); p.mode = arrive; p.there = true; continue; } p.there = false; }
        else if (dance && d < (G.fame > 0 ? 95 : 62)) { if (p.da === undefined) { p.da = rnd(6.283); p.dr = 6.5 + Math.pow(Math.random(), .7) * 13; } near++; tx = c.x + Math.sin(p.da) * p.dr; tz = c.z + Math.cos(p.da) * p.dr; sp = 5.5; stop = v > 1 ? 4 : 1.4; arrive = G.audio.section === 'break' && !G.audio.holding && p.ph > .3 ? MODE.idle : MODE.dance; if (G.dropT > 0) arrive = MODE.wave; }
        else p.da = undefined;
      }
      const ex = tx - p.x, ez = tz - p.z, e = Math.hypot(ex, ez); let mx = 0, mz = 0;
      if (e > stop) { mx = ex / e * sp; mz = ez / e * sp; } else if (p.state === 'walk' && p.da === undefined && !gather) { p.t -= dt; if (p.t < 0) { p.t = rnd(3, 12); this.aim(p); } }
      if (d < 7 && v > 1 && c.y < 1) { const k = (7 - d) * .9; mx -= dx / d * k; mz -= dz / d * k; }
      const m = Math.hypot(mx, mz); if (m > .3) { p.x += mx * dt; p.z += mz * dt; p.yaw += wrap(yawTo(mx, mz) - p.yaw) * Math.min(1, dt * 7); p.mode = p.bike && m > 3 && !dance ? MODE.bike : MODE.walk; } else { p.mode = p.want && d < 40 && arrive === MODE.idle ? MODE.wave : arrive; if (p.da !== undefined || d < 25) p.yaw += wrap(yawTo(gather ? gather.x - p.x : dx, gather ? gather.z - p.z : dz) - p.yaw) * Math.min(1, dt * 4); }
      if (d < 130) { G.fx.glow(p.x, p.y + 1.25, p.z, p.b, 1.5, .5); if (p.want && !gather) G.fx.glow(p.x, 2.75 + Math.sin(G.t * 5 + p.ph * 9) * .15, p.z, '#ff9a3a', 1.5, 1.5); }
    }
    this.near = near;
    // soft serve line
    if (parked && c.still > .8) { while (this.queue.length < 4) { const p = this.nearest(c.x, c.z, 75, q => q.state === 'walk' && !q.rider && !(q.cheer > 0)); if (!p) break; p.da = undefined; p.state = 'queue'; p.want = false; this.queue.push(p); } }
    // the puddle
    const M = G.rig.body.matrixWorld, up = G.rig.deckY, lively = G.dj && G.hype > 35 && !G.quiet; this.float = damp(this.float, c.y > .3 ? clamp(-c.vy * .1, 0, 1.3) : 0, c.y > .3 ? 6 : 12, dt);
    this.seats.forEach((p, i) => { if (!p) return; const s = G.rig.seats[i], lie = s[3] && !(lively && i % 2), stand = !lie && lively; const h = lie ? .5 : stand ? .28 : .28 - .72 * p.s; _m.makeTranslation(s[0], up + h + this.float * (1 + p.ph * .6), s[1]).multiply(_a.makeRotationY(s[2] + (lie ? 0 : Math.sin(G.t * .4 + i) * .3))); if (lie) _m.multiply(_a.makeRotationX(Math.PI / 2)).multiply(_b.makeTranslation(0, -.9, 0)); _m.multiply(_a.makeScale(p.s, p.s, p.s)); (p.m ||= new THREE.Matrix4()).multiplyMatrices(M, _m); if (G.camMode === 1 && s[1] > .3) p.m.elements.fill(0); p.mode = this.float > .25 ? MODE.flail : lie ? MODE.lie : stand ? MODE.dance : MODE.sit; });
    // DJ and driver
    const d = this.dj; d.hide = !G.dj || G.dj.id === 'goose'; if (!d.hide) { _m.makeTranslation(0, up + .26, -3.55).multiply(_a.makeRotationY(Math.PI)).multiply(_b.makeScale(1.2, 1.2, 1.2)); (d.m ||= new THREE.Matrix4()).multiplyMatrices(M, _m); d.mode = G.dropT > 0 ? MODE.wave : MODE.dj; } else d.m = new THREE.Matrix4().makeScale(0, 0, 0);
    _m.makeTranslation(0, .86, -5.35).multiply(_b.makeScale(1.1, 1.1, 1.1)); (this.driver.m ||= new THREE.Matrix4()).multiplyMatrices(M, _m);
    this.p.flush();
  }
  chatter() { const r = this.seats.filter(Boolean); if (!r.length) return; const p = pick(r); this.G.ui.toast(`${p.name}: “${pick(PUDDLE)}”`); }
}
