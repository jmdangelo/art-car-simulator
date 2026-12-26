// Things the art car can be. Each body fills the space under the puddle deck and pours soft
// serve from the same spot at the back (TIP), so driving, serving and DJs work with all of them.
// Units: the deck sits at y = +1.62, the chassis at y = -1.65, front is -z.
import { THREE, lerp } from './kit.js';

export const TIP = 7.35;
const dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
// A rounded slab lying flat: half width, half length, height, squareness.
const slab = (rx, rz, h, e = .45, wave = 0) => {
  const P = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = 1 + (wave ? Math.sin(i * 2.45) * wave : 0); P.push(new THREE.Vector2(Math.sign(c) * Math.pow(Math.abs(c), e) * rx * w, Math.sign(s) * Math.pow(Math.abs(s), e) * rz * w)); }
  const b = Math.min(.1, h * .3), g = new THREE.ExtrudeGeometry(new THREE.Shape(P), { depth: h - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return g;
};

export const BODIES = {
  bottle: { name: 'Glue bottle', colors: { bottle: '#fbf8ef', cap: '#ff7a1a', label: '#2f43d8' } },

  snail: {
    name: 'The mascot', colors: { bottle: '#ffe58a', cap: '#ff7a1a', label: '#7a2fd0' }, label: { x: 1.42, y: -.55, z: -2.85, w: 2.7 },
    build(k, c) {
      const S = c.bottle, C = c.cap, L = '#fff0cf';
      k.ball(1.35, S, { y: -.75, z: -.6, sy: .72, sz: 3.7 }, 22).ball(1.25, S, { y: .35, z: -4.7, sy: 1.25, sz: .95 }, 18); // foot and neck
      k.torus(.42, .07, '#3a1f1a', { y: .15, z: -5.82, rx: .15, rz: Math.PI + .4 }, 2.3, 14).ball(.22, '#ff8fa8', { x: -.75, y: .4, z: -5.55, sz: .4 }, 8).ball(.22, '#ff8fa8', { x: .75, y: .4, z: -5.55, sz: .4 }, 8);
      k.rod([0, -.7, 3.4], [0, -.05, 6.3], .8, S, { r2: .32, n: 14 }).rod([0, -.05, 6.2], [0, 0, 7.3], .34, S, { r2: .27, n: 14 }); // the tail pours
      k.ball(1.9, C, { y: 0, z: 1.1, sx: 1.05, sy: .84, sz: 1.35 }, 26);
      for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const a = i * .3, r = 1.62 * Math.pow(1 - i / 46, .85) + .05; k.ball(.2 - i * .0022, i % 6 < 3 ? dark(C, .6) : L, { x: s * (1.72 + (1 - r / 1.7) * .42), y: Math.sin(a) * r * .84, z: 1.1 + Math.cos(a) * r * 1.3, sx: .7, glow: i % 6 < 3 ? 0 : 10.35 }, 7); }
    },
  },

  tin: {
    name: 'Sardine tin', colors: { bottle: '#c9f0ff', cap: '#ffd21f', label: '#d8322f' }, shell: true,
    build(k, c) {
      const C = c.cap, F = '#8fa6bd', B = '#dfeaf2';
      const fish = (x, y, z, ry, s) => { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); k.ball(.34 * s, F, { m, sz: 1.9, sy: .95 }, 10).ball(.3 * s, B, { m, y: -.1 * s, z: -.05, sz: 1.9, sy: .8 }, 8); for (const e of [-1, 1]) k.ball(.1 * s, '#fff', { m, x: e * .25 * s, y: .1 * s, z: -.36 * s, glow: .5 }, 7).ball(.055 * s, '#111', { m, x: e * .32 * s, y: .1 * s, z: -.4 * s }, 6); };
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) fish(s * 1.95, 1.6, -3.6 + i * 1.45, -s * Math.PI / 2 + (i % 2 ? .25 : -.2), .95); // more passengers
      k.cyl(.5, 3.7, dark(c.bottle, .82), { y: 1.25, z: 4.45, rz: Math.PI / 2 }, .5, 18).cyl(.3, 3.75, dark(c.bottle, .55), { y: 1.25, z: 4.45, rz: Math.PI / 2 }, .3, 14).torus(.42, .1, C, { x: 2.5, y: 1.25, z: 4.45, ry: Math.PI / 2 }, 6.283, 16); // rolled lid and key
      // the head sardine
      k.ball(.98, F, { y: 0, z: 5.5, sz: 1.75, sy: 1.02 }, 20).ball(.9, B, { y: -.16, z: 5.55, sz: 1.72, sy: .95 }, 18).torus(.36, .11, '#ff9fa8', { z: 7.2 }, 6.283, 18).cyl(.3, .1, '#40202a', { z: 7.2, rx: Math.PI / 2 }, .3, 14);
      for (const s of [-1, 1]) k.ball(.27, '#fff', { x: s * .72, y: .35, z: 6.3, glow: .5 }, 10).ball(.14, '#111', { x: s * .9, y: .37, z: 6.4 }, 8).cone(.42, .9, C, { x: s * 1.15, y: -.2, z: 5.1, rz: s * 1.9, sz: .25 }, 5);
    },
  },

  sandwich: {
    name: 'A sandwich', colors: { bottle: '#d99a52', cap: '#ffd21f', label: '#0f8f7a' }, need: ['riders', 3, 'Give 3 people a ride'], label: { x: 2.3, y: -.05, z: -.6, w: 3.5 },
    build(k, c) {
      const B = c.bottle, crust = dark(B, .68), G = '#7fc241';
      k.add(slab(2.05, 4.55, .72), crust, { y: -1.62, z: -.4 }).add(slab(1.98, 4.45, .1), B, { y: -.95, z: -.4 }).add(slab(2.2, 4.7, .2, .5, .03), G, { y: -.88, z: -.4, glow: .06 });
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.cyl(.95, .3, '#e8432e', { x: s * 1.2, y: -.52, z: -4 + i * 1.8 }, .95, 18).cyl(.8, .31, '#ff7a5a', { x: s * 1.23, y: -.52, z: -4 + i * 1.8 }, .8, 18);
      k.add(slab(2.12, 4.6, .16, .35), '#ffc72e', { y: -.36, z: -.4, glow: .08 }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(.55, .5, 3), '#ffc72e', { x: s * 2.12, y: -.52, z: -4 + i * 1.45, rx: Math.PI, sx: .15, glow: .08 });
      k.add(slab(2.1, 4.6, .34, .5, .018), '#ff9fa8', { y: -.19, z: -.4 }).add(slab(2.22, 4.7, .18, .5, .035), dark(G, .85), { y: .16, z: -.4, glow: .06 });
      k.add(slab(1.98, 4.45, .1), B, { y: .33, z: -.4 }).add(slab(2.08, 4.6, 1.17), crust, { y: .42, z: -.4 });
      k.cyl(.06, 4.2, '#e8d0a0', { x: 1.62, y: 2.4, z: 3.5, rz: -.1 }, .06, 6).ball(.42, '#8a9a3a', { x: 1.8, y: 4.3, z: 3.5, sy: 1.25 }, 12).ball(.15, '#e0382a', { x: 1.85, y: 4.8, z: 3.5 }, 8);
      k.cyl(1.02, 1.5, c.cap, { z: 4.8, rx: Math.PI / 2 }, 1.02, 22).cyl(1.05, .2, '#d8322f', { z: 5.5, rx: Math.PI / 2 }, 1.05, 22).cyl(.8, 1.7, '#d8322f', { z: 6.4, rx: Math.PI / 2 }, .26, 18); // mustard, but soft serve
    },
  },

  banana: {
    name: 'A banana', colors: { bottle: '#ffd84a', cap: '#fff4cf', label: '#1f6f3a' }, need: ['art', 5, 'Find 5 pieces of art'], label: { x: 1.72, y: -.1, z: -.3, w: 3 },
    build(k, c) {
      const Y = c.bottle, I = c.cap, n = 16, C = i => { const t = i / n, z = lerp(3.9, -5.3, t); return [0, Math.pow(Math.max(0, t - .35) / .65, 2) * 1.0 - .02, z]; }, R = i => 1.62 * Math.min(1, Math.pow(Math.sin(lerp(.62, 1.0, 1 - i / n) * Math.PI / 2 * 1.02), 1.4));
      for (let i = 0; i < n; i++) k.rod(C(i), C(i + 1.05), R(i), i > 13 ? dark(Y, .8) : Y, { r2: R(i + 1), n: 10, glow: .05 });
      k.rod(C(n), [0, 1.5, -6.1], .62, '#7a5a2a', { r2: .4, n: 8 }); for (let i = 0; i < 9; i++) k.ball(.13, '#7a4a1a', { x: (i % 2 ? 1 : -1) * 1.5, y: .55 + (i % 3) * .2, z: -3 + i * .75, sx: .4, sz: 1.6 }, 6);
      k.cyl(1.32, 2.2, I, { z: 4.8, rx: Math.PI / 2, glow: .06 }, .95, 18).cyl(.95, 1.45, I, { z: 6.6, rx: Math.PI / 2, glow: .06 }, .32, 18); // the peeled end
      for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + Math.PI / 4, X = Math.cos(a), U = Math.sin(a); let p = [X * 1.45, U * 1.45, 3.7]; for (let i = 1; i < 7; i++) { const q = [X * (1.45 + Math.sin(i * .42) * 1.15), U * (1.45 + Math.sin(i * .42) * .8) - i * i * .015, 3.7 + Math.sin(i * .5) * 1.4]; k.rod(p, q, .52 - i * .06, i % 2 ? Y : dark(Y, .93), { r2: .46 - i * .06, n: 6, glow: .05 }); p = q; } }
    },
  },

  piano: {
    name: 'Grand piano', colors: { bottle: '#2b2735', cap: '#ffd21f', label: '#d8322f' }, need: ['cones', 25, 'Give away 25 cones'], label: { x: 2.13, y: .82, z: -.4, w: 2.9 },
    build(k, c) {
      const W = c.bottle, Q = dark(W, 1.6), hue = ['#ff4f8a', '#ffd52e', '#38e1ff', '#7dff8a', '#b48cff'];
      k.add(slab(2.05, 4.55, 1.35, .4), W, { y: .22, z: -.4, glow: .03 }).add(slab(2.12, 4.62, .14, .4), Q, { y: 1.42, z: -.4, glow: .1 }).add(slab(1.7, 4.1, 1.1, .4), dark(W, .7), { y: -1.62, z: -.4 }).add(slab(2.35, 4.4, .22, .25), Q, { y: -.62, z: -.4 });
      for (const s of [-1, 1]) { for (let i = 0; i < 28; i++) { const z = -4.35 + i * .29; k.box(.62, .16, .26, i % 7 === 3 ? hue[i / 7 | 0] : '#fffaf0', { x: s * 2.24, y: -.32, z, glow: i % 7 === 3 ? 11 : 10.18 }); if (![2, 6].includes(i % 7)) k.box(.4, .14, .13, '#16121c', { x: s * 2.12, y: -.2, z: z + .145 }); } k.box(.1, .3, 8.3, '#a8293a', { x: s * 1.96, y: -.08, z: -.4 }); }
      k.rod([0, 0, 4], [0, 0, 6.2], .3, c.cap, { n: 14, glow: .08 }).cyl(.3, 1.15, c.cap, { z: 6.75, rx: Math.PI / 2, glow: .08 }, .85, 24).cyl(.8, .04, '#5a3a10', { z: 7.31, rx: Math.PI / 2 }, .8, 20).torus(.85, .07, c.cap, { z: 7.32, glow: .1 }, 6.283, 24); // a trumpet got involved
      k.torus(.95, .13, c.cap, { y: -.5, z: 5, ry: Math.PI / 2, glow: .08 }, 6.283, 20); for (let i = 0; i < 3; i++) k.cyl(.12, .7, '#fff3d0', { y: .55, z: 4.7 + i * .38 }, .12, 8);
    },
  },
};
