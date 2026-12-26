// Things to run into on a long drive: lonely roadside oddities, and hoop runs.
import { THREE, Kit, U, rnd, clamp, yawTo } from './kit.js';
import { ODD } from './content.js';
import { solid } from './world.js';

function model(kind, c) {
  const k = new Kit();
  if (kind === 'phone') { for (const x of [-.7, .7]) for (const z of [-.7, .7]) k.box(.14, 3.2, .14, c, { x, y: 1.6, z }); k.box(1.6, .5, 1.6, c, { y: 3.3 }).box(1.65, .3, 1.65, '#fff4d0', { y: 3.3, glow: 1 }).box(.5, .8, .2, '#222', { y: 1.7, z: .5 }).box(.14, .5, .14, '#eee', { x: -.35, y: 1.7, z: .35 }).ball(.12, '#fff4d0', { y: 2.8, glow: 1 }, 6); }
  if (kind === 'light') { k.cyl(.12, 5, '#3a3a44', { y: 2.5 }).box(.9, 2.4, .7, '#22222a', { y: 5.6 }); ['#ff3b3b', '#ffcf3a', '#3bff7a'].forEach((q, i) => k.ball(.3, q, { y: 6.35 - i * .75, z: -.32, glow: i ? .15 : 1.2 }, 10)); k.box(12, .05, .5, '#ffffff', { y: .03, z: -4 }); }
  if (kind === 'rope') { for (const x of [-3, -1.2, 1.2, 3]) k.cyl(.07, 1.3, '#e0b040', { x, y: .65, z: 0 }).ball(.15, '#e0b040', { x, y: 1.35 }, 8).cyl(.35, .08, '#e0b040', { x, y: .05 }); for (const x of [-2.1, 2.1]) for (let i = 0; i < 6; i++) k.rod([x - .9 + i * .3, 1.2 - Math.sin(i / 6 * Math.PI) * .4, 0], [x - .6 + i * .3, 1.2 - Math.sin((i + 1) / 6 * Math.PI) * .4, 0], .06, '#c0203a', { glow: .2 }); k.box(2, .04, 7, '#c0203a', { y: .03, z: 3.5, glow: .12 }).box(.8, 1.1, .5, '#22202c', { x: 1.9, y: .55, z: -1 }); }
  if (kind === 'couch') { k.box(14, .7, 2, c, { y: .7 }).box(14, 1.3, .6, c, { y: 1.5, z: .9 }).box(.7, 1.2, 2.2, c, { x: -7, y: .9 }).box(.7, 1.2, 2.2, c, { x: 7, y: .9 }); for (let i = 0; i < 7; i++) k.box(1.8, .3, 1.6, i % 2 ? '#a58bff' : '#7a55f0', { x: -6 + i * 2, y: 1.15, z: -.15 }); k.cyl(.06, 3.4, '#ddd', { x: 8.2, y: 1.7 }).cone(.7, .8, '#ffe9b0', { x: 8.2, y: 3.5, glow: 1 }, 12); }
  if (kind === 'stand') { k.box(3, 1.2, .9, '#fff', { y: .7 }).box(3.1, .12, 1, c, { y: 1.35, glow: .4 }); for (const x of [-1.4, 1.4]) k.cyl(.06, 3, '#eee', { x, y: 1.5 }); k.box(3.4, .8, .1, c, { y: 3, z: -.1, glow: .6 }).cyl(.25, .6, '#fff3a0', { x: .7, y: 1.7, glow: .4 }, .3, 10); }
  if (kind === 'desk') { k.box(3, .12, 1.4, '#8a5f40', { y: 1.2 }); for (const x of [-1.3, 1.3]) k.box(.4, 1.2, 1.2, '#7a5236', { x, y: .6 }); k.box(.8, .5, .6, '#ddd', { x: .8, y: 1.5 }).cone(.35, .3, '#3bff9a', { x: -.9, y: 2, glow: 1 }, 10).cyl(.04, .6, '#e0b040', { x: -.9, y: 1.6 }); for (let i = 0; i < 5; i++) k.box(.7, .5, .7, '#d8d2c0', { x: 3 + (i % 2) * .8, y: .25 + (i >> 1) * .5, z: 0 }); k.box(2.2, .5, .06, c, { y: 2.9, glow: .8 }); for (const x of [-1, 1]) k.cyl(.04, 2.8, '#999', { x, y: 1.4 }); }
  if (kind === 'mail') { k.box(.18, 1.6, .18, '#7a5236', { y: .8 }).box(.8, .7, 1.4, c, { y: 1.9, glow: .3 }).cyl(.4, 1.4, c, { y: 2.2, rx: Math.PI / 2, glow: .3 }, .4, 14).box(.08, .7, .3, '#ff3b3b', { x: .48, y: 2.4, z: .3, glow: .8 }); }
  return k;
}
export class Odd {
  constructor(scene) {
    for (const o of ODD) { const m = model(o.kind, o.color).mesh(); m.position.set(o.x, 0, o.z); m.rotation.y = yawTo(-o.x, -o.z); m.scale.setScalar(1.3); scene.add(m); solid(o.x, o.z, o.kind === 'couch' ? 2.2 : 1.6, o.name.replace(/^A/, 'a')); o.dx = o.x; o.dz = o.z; o.reach = 14; }
    const cols = ['#ff4f8a', '#ff8a3a', '#ffd52e', '#7dff8a', '#38e1ff', '#7a8bff', '#c97bff', '#ffffff'];
    this.hoops = cols.map(c => { const m = new Kit().torus(4.6, .24, c, { glow: 1 }, 6.283, 30).torus(4.6, .09, '#ffffff', { z: .3, glow: 1 }, 6.283, 30).mesh(); m.visible = false; m.castShadow = false; scene.add(m); return { m, c, on: false }; }); this.t = 8; this.got = 0; this.live = false;
  }
  // Lay a run of hoops ahead of the car, bending towards wherever it's going.
  lay(car, goal, ok) {
    let a = car.yaw, x = car.x, z = car.z; const P = []; x -= Math.sin(a) * 45; z -= Math.cos(a) * 45; const w = rnd(.12, .3) * (Math.random() < .5 ? -1 : 1);
    for (let i = 0; i < 8; i++) { const g = goal ? yawTo(goal.x - x, goal.z - z) : a; let d = g - a; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; a += clamp(d, -.22, .22) + Math.sin(i * 1.1) * w; x -= Math.sin(a) * 24; z -= Math.cos(a) * 24; if (!ok(x, z) || goal && Math.hypot(goal.x - x, goal.z - z) < 22) break; P.push([x, z, a]); }
    if (P.length < 5) return false; this.hoops.forEach((h, i) => { h.on = i < P.length; h.m.visible = h.on; if (h.on) { [h.x, h.z, h.a] = P[i]; h.m.position.set(h.x, 3.6, h.z); h.m.rotation.set(0, h.a, 0); h.m.scale.setScalar(1); } }); this.n = P.length; this.got = 0; this.live = true; this.life = 45; return true;
  }
  update(dt, t, car, G) {
    this.hoops.forEach((h, i) => { if (!h.m.visible) return; if (!h.on) { h.pop -= dt * 2.5; h.m.scale.setScalar(1 + (1 - h.pop) * 1.2); if (h.pop <= 0) h.m.visible = false; return; } h.m.rotation.z = t * .6 + i; G.fx.glow(h.x, 3.6, h.z, h.c, 7, .35); const dx = car.x - h.x, dz = car.z - h.z; if (dx * dx + dz * dz < 24 && car.y < 7) { h.on = false; h.pop = 1; this.got++; G.hoop(this.got, this.n, h); } });
    if (this.live) { this.life -= dt; const left = this.hoops.some(h => h.on); if (!left || this.life < 0 || this.hoops.every(h => !h.on || Math.hypot(h.x - car.x, h.z - car.z) > 260)) { this.live = false; this.t = rnd(14, 26); for (const h of this.hoops) if (h.on) { h.on = false; h.m.visible = false; } } }
    else if (Math.abs(car.v) > 11) this.t -= dt;
  }
}
