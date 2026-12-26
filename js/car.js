// The glue bottle. Everything is built from a config object, so any part can be swapped.
import { BODIES } from './bodies.js';
import { THREE, U, Kit, kitMat, kitMat2, fogU, clamp, lerp, rnd } from './kit.js';

export const DEFAULTS = { body: 'bottle', name: 'STICKLER\'S', bottle: '#fbf8ef', cap: '#ff7a1a', label: '#2f43d8', fur: '#ff4fa3', glow: '#38e1ff', bubbles: 'off', hop: 'off', confetti: 'off', leds: 'chase', wrap: 'plain', topper: 'none', horn: 'clown', nozzle: 'back', eyes: 'google', streamers: 'off' };
export const PARTS = [
  { key: 'body', label: 'What is it?', type: 'opt', opts: Object.entries(BODIES).map(([k, b]) => [k, b.name]) },
  { key: 'bottle', label: 'Main color', type: 'color', opts: ['#fbf8ef', '#ffd6e4', '#c9f0ff', '#d9ffc9', '#ffe58a', '#c7b5ff', '#2b2735', '#ff6f59', '#ffd84a', '#d99a52', '#7fc241', '#e0457b', '#4f8fff', '#8a5bff', '#19c7b1', '#8f8a9c'] },
  { key: 'cap', label: 'Second color', type: 'color', opts: ['#ff7a1a', '#ff3f8f', '#19c7b1', '#ffd21f', '#7a4dff', '#f04438', '#ffffff', '#23202b', '#fff4cf', '#38a8ff', '#7fc241', '#8a5a30', '#ff9fd0', '#c9d6e0', '#a8293a', '#e0b040'] },
  { key: 'label', label: 'Label', type: 'color', opts: ['#2f43d8', '#d8322f', '#0f8f7a', '#7a2fd0', '#e0457b', '#20202a', '#e08a00', '#1f6f3a'] },
  { key: 'fur', label: 'Puddle fur', type: 'color', opts: ['#ff4fa3', '#8a5bff', '#2fd3c0', '#ff9a3d', '#fff2dc', '#3b3350', '#b6e84a', '#ff4b4b'] },
  { key: 'glow', label: 'Underglow', type: 'color', opts: ['#38e1ff', '#ff3dbb', '#7dff6a', '#ffb52e', '#8f6bff', '#ff4040', '#ffffff', '#fff04a'] },
  { key: 'leds', label: 'LEDs', type: 'opt', opts: [['chase', 'Chase'], ['rainbow', 'Rainbow'], ['beat', 'Thump'], ['sparkle', 'Sparkle'], ['steady', 'Steady']] },
  { key: 'nozzle', label: 'Nozzle points', type: 'opt', only: ['bottle', 'tin'], opts: [['back', 'Backward'], ['front', 'Forward']] },
  { key: 'eyes', label: 'Headlights', type: 'opt', opts: [['google', 'Googly'], ['sleepy', 'Sleepy'], ['alarmed', 'Alarmed']] },
  { key: 'wrap', label: 'Wrap', type: 'opt', only: ['bottle', 'tin'], opts: [['plain', 'Plain'], ['cow', 'Cow'], ['zebra', 'Zebra', 'porta'], ['flames', 'Hot rod', 'lasagna'], ['sunrise', 'Sunrise', 'kevin']] },
  { key: 'topper', label: 'Topper', type: 'opt', opts: [['none', 'Parasol'], ['snail', 'Snail'], ['disco', 'Disco ball', 'carl'], ['moon', 'Small moon', 'moth'], ['crown', 'Crown', 'baroness'], ['umbrella', 'The Man’s umbrella', 'umbrella'], ['lantern', 'Temple lantern', 'lantern']] },
  { key: 'bubbles', label: 'Bubble machine', type: 'opt', opts: [['off', 'Off'], ['on', 'On', 'vibes:100']] },
  { key: 'hop', label: 'Hydraulics (honk to hop)', type: 'opt', opts: [['off', 'Off'], ['on', 'On', 'vibes:250']] },
  { key: 'confetti', label: 'Confetti on every drop', type: 'opt', opts: [['off', 'Off'], ['on', 'On', 'vibes:500']] },
  { key: 'horn', label: 'Horn', type: 'opt', opts: [['clown', 'Clown'], ['ship', 'Ferry'], ['slide', 'Slide whistle'], ['kazoo', 'Kazoo', 'kazoo'], ['goose', 'Goose', 'goose']] },
  { key: 'streamers', label: 'Tassels', type: 'opt', opts: [['off', 'Off'], ['on', 'On', 'bike']] },
];

const RX = 2.05, RY = 1.62, CY = 2.85, N = 40;
const box = { on: false };
const prof = z => { if (box.on) return z < -4.8 ? .93 : z > 4 ? .93 : 1; // width scale and squareness along the bottle, front of the shell at -5
  if (z < -4.9) return .82; if (z < -4.4) return lerp(.82, 1, Math.sin((z + 4.9) / .5 * Math.PI / 2));
  if (z < 3) return 1 - .03 * Math.sin((z + 4.4) / 7.4 * Math.PI); if (z < 4.3) { const t = (z - 3) / 1.3; return lerp(1, .5, t * t * (3 - 2 * t)); } return .5;
};
const superPt = (a, rx, ry, e = .72) => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), e) * rx, Math.sign(s) * Math.pow(Math.abs(s), e) * ry]; };
function loft(zs, a0, a1, n, out, uv) {
  const P = [], I = [], UV = [];
  zs.forEach((z, i) => { const w = prof(z); for (let j = 0; j <= n; j++) { const a = lerp(a0, a1, j / n), [x, y] = superPt(a, RX * w + out, RY * Math.pow(w, .9) + out, box.on ? .38 : lerp(.72, 1, clamp((z - 3) / 1.3))); P.push(x, y, z); UV.push(...(uv ? uv(i / (zs.length - 1), j / n) : [j / n, (z + 5) / 9.5])); } });
  const m = n + 1; for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < n; j++) { const k = i * m + j; I.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

function wrapTexture(cfg) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = cfg.bottle; g.fillRect(0, 0, 1024, 512);
  const blob = (x, y, r) => { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, q = r * (.7 + .5 * Math.abs(Math.sin(i * 2.3 + x))); g.lineTo(x + Math.cos(a) * q * .8, y + Math.sin(a) * q); } g.fill(); };
  if (cfg.wrap === 'cow') { g.fillStyle = '#26202a'; for (let i = 0; i < 40; i++) blob((i * 197) % 1024, (i * 131) % 512, 28 + (i * 37) % 38); }
  if (cfg.wrap === 'zebra') { g.fillStyle = '#1d1824'; for (let i = 0; i < 26; i++) { g.beginPath(); const y = i * 21; g.moveTo(0, y); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * .0184 + i) * 16); for (let x = 1024; x >= 0; x -= 32) g.lineTo(x, y + 9 + Math.sin(x * .0184 + i * 1.1) * 17); g.fill(); } }
  if (cfg.wrap === 'flames') for (const [col, h] of [['#ff3b1f', 330], ['#ff8a1f', 250], ['#ffd52e', 165]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= 1024; x += 64) { g.quadraticCurveTo(x + 10, h * .35, x + 32, h * (x % 128 ? .75 : 1.05)); g.quadraticCurveTo(x + 44, h * .4, x + 64, h * .3); } g.lineTo(1024, 0); g.fill(); }
  if (cfg.wrap === 'sunrise') { const q = g.createLinearGradient(0, 0, 0, 512); ['#2b2f83', '#a13f9a', '#ff5f7a', '#ff9f4a', '#ffe08a'].forEach((k, i) => q.addColorStop(i / 4, k)); g.fillStyle = q; g.fillRect(0, 0, 1024, 512); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; return t;
}

export function drawLabel(g, W, H, cfg) {
  g.clearRect(0, 0, W, H); const r = 56; g.fillStyle = cfg.label; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, r); g.fill(); g.lineWidth = 12; g.strokeStyle = '#ffd52e'; g.beginPath(); g.roundRect(24, 24, W - 48, H - 48, r - 14); g.stroke();
  // sunburst and snail
  const x = 210, y = H / 2 + 16; g.fillStyle = '#ffd52e'; g.beginPath(); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283, q = i % 2 ? 128 : 160; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill();
  g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = '#fff6e0'; g.strokeStyle = '#3a1f1a'; g.lineWidth = 9;
  g.beginPath(); g.moveTo(x - 112, y + 76); g.quadraticCurveTo(x - 20, y + 40, x + 40, y + 30); g.quadraticCurveTo(x + 58, y - 38, x + 92, y - 40); g.quadraticCurveTo(x + 124, y - 34, x + 106, y + 10); g.quadraticCurveTo(x + 96, y + 78, x + 30, y + 80); g.closePath(); g.fill(); g.stroke();
  for (const d of [0, 26]) { g.beginPath(); g.moveTo(x + 84 + d * .7, y - 36); g.lineTo(x + 86 + d, y - 82); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 86 + d, y - 88, 13, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#3a1f1a'; g.beginPath(); g.arc(x + 90 + d, y - 86, 5, 0, 7); g.fill(); }
  g.fillStyle = cfg.cap === '#ffffff' ? '#ff7a1a' : cfg.cap; g.beginPath(); g.arc(x - 24, y - 6, 66, 0, 7); g.fill(); g.stroke(); g.beginPath(); for (let a = 0; a < 14; a += .2) { const q = 56 - a * 3.9; g.lineTo(x - 24 + Math.cos(a) * q, y - 6 + Math.sin(a) * q); } g.stroke();
  g.beginPath(); g.arc(x + 88, y + 16, 15, .2, 2); g.stroke();
  const tx = 400, tw = W - tx - 60; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let fs = 190; const nm = (cfg.name || 'GLUE').toUpperCase(); do { g.font = `${fs}px "Lilita One", sans-serif`; fs -= 4; } while (g.measureText(nm).width > tw && fs > 40);
  const by = H * .4 + fs * .32; g.lineWidth = 16; g.strokeStyle = '#1a1240'; g.strokeText(nm, tx, by); g.fillStyle = '#fff'; g.fillText(nm, tx, by);
  g.fillStyle = '#ffd52e'; g.font = '74px "Lilita One", sans-serif'; g.fillText('SOFT-SERVE GLUE', tx, H * .4 + 158, tw); g.fillStyle = '#fff'; g.font = '40px "Lilita One", sans-serif'; g.fillText('DRIES CLEAR. STAYS WEIRD.', tx, H * .4 + 218, tw);
}

// Lights that run along a path, animated in the shader.
class Leds {
  constructor(pts, cfg) {
    const n = pts.length, P = new Float32Array(n * 3), u = new Float32Array(n), k = new Float32Array(n); pts.forEach((p, i) => { P.set(p.slice(0, 3), i * 3); u[i] = p[3]; k[i] = p[4] || 0; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('u', new THREE.BufferAttribute(u, 1)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    const mode = ['chase', 'rainbow', 'beat', 'sparkle', 'steady'].indexOf(cfg.leds);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uPx: U.px, uTime: U.time, uBeat: U.beat, uNight: U.night, A: { value: new THREE.Color(cfg.glow) }, B: { value: new THREE.Color(cfg.fur) }, uFog: fogU },
      vertexShader: `attribute float u,k; uniform float uPx,uTime,uBeat,uNight,uFog; uniform vec3 A,B; varying vec3 vC;
        vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
        void main(){ vec3 c; float b=1.; int m=${mode};
          if(k>.5){ c=mix(vec3(1.,.72,.32),A,step(.5,fract(u*13.))); b=.7+.3*sin(uTime*2.+u*60.); }
          else if(m==0){ float w=fract(u*4.-uTime*.7); c=mix(B,A,w); b=.12+pow(w,5.)*1.6; }
          else if(m==1){ c=hue(u*2.-uTime*.35); }
          else if(m==2){ c=mix(A,B,step(.5,fract(u*8.))); b=.15+uBeat*1.6; }
          else if(m==3){ float q=fract(sin(floor(uTime*7.)+u*913.)*4375.5); c=mix(A,vec3(1.),q); b=step(.72,q)*1.7+.08; }
          else c=A;
          vec4 mv=modelViewMatrix*vec4(position,1.); float d=-mv.z; vC=c*b*(.2+.6*uNight)*exp(-uFog*uFog*d*d*.35); gl_PointSize=clamp(.44*uPx/d,1.5,70.); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard; gl_FragColor=vec4(vC*(pow(1.-r,3.)*.6+smoothstep(.12,.0,r)),1.);
        #include <colorspace_fragment>
      }` }));
    this.points.renderOrder = 5;
  }
}

export class Car {
  constructor(scene) { this.root = new THREE.Group(); scene.add(this.root); this.tip = new THREE.Vector3(); this.squish = 0; this.sv = 0; this.jig = [0, 0, 0, 0]; this.stuck = []; this.wob = { r: 0, rv: 0, p: 0, pv: 0 }; }

  build(cfg) {
    this.cfg = cfg; const def = BODIES[cfg.body] || BODIES.bottle, isBottle = def === BODIES.bottle, front = this.front = cfg.nozzle === 'front' && (isBottle || !!def.shell); box.on = !!def.shell; this.root.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); this.root.clear();
    const body = this.body = new THREE.Group(); this.root.add(body); // body sways, wheels don't
    const k = new Kit(), F = cfg.fur, D = '#2a2430';
    // chassis, furry skirt, wheels
    k.box(4.6, .35, 10.6, D, { y: 1.02 }).box(4.9, .12, 10.9, F, { y: 1.24 });
    const skirt = (x, z, ry, L) => { const n = Math.round(L / .16); for (let i = 0; i < n; i++) { const t = (i / (n - 1) - .5) * L, c = new THREE.Color(F).multiplyScalar(.72 + Math.random() * .4); k.cone(.12, .62 + Math.random() * .16, '#' + c.getHexString(), { x: x + Math.cos(ry) * t, z: z - Math.sin(ry) * t, y: .92, rx: Math.PI, ry: Math.random() }, 4); } };
    skirt(2.45, 0, Math.PI / 2, 10.8); skirt(-2.45, 0, Math.PI / 2, 10.8); skirt(0, 5.4, 0, 4.8); skirt(0, -5.4, 0, 4.8);
    // cradle ribs
    for (const z of [-3.9, -1.2, 1.5]) for (const s of [-1, 1]) k.rod([s * 2.2, 1.2, z], [s * 2.02, 2.1, z], .13, D);
    // deck with fur, cushions, rail
    const DY = this.deckY = CY + RY + .02;
    k.box(3.5, .16, 7.3, '#5b4030', { y: DY, z: -.75 }).box(3.3, .2, 7.1, F, { y: DY + .14, z: -.75 });
    const cush = ['#ffd23a', '#ff6f59', '#43d6c0', '#8f6bff', '#ff9fd0', '#fff0d0', '#4f8fff'];
    for (let i = 0; i < 17; i++) { const a = i * 2.4, rr = .4 + (i % 5) * .28; k.ball(.44, cush[i % 7], { x: Math.sin(a) * rr * 1.1, y: DY + .34, z: .55 + Math.cos(a * 1.3) * (1 + (i % 3) * .55), sx: 1.15, sy: .42, ry: a, rz: Math.sin(a) * .25 }, 9); }
    for (let z = -4.2; z <= 2.8; z += 1.4) for (const s of [-1, 1]) k.cyl(.05, .75, '#e8d7b0', { x: s * 1.72, y: DY + .45, z }, .05, 5);
    for (const s of [-1, 1]) k.rod([s * 1.72, DY + .82, -4.2], [s * 1.72, DY + .82, 2.8], .05, '#e8d7b0'); k.rod([-1.72, DY + .82, 2.8], [1.72, DY + .82, 2.8], .05, '#e8d7b0');
    // ladder
    for (const z of [-3.9, -3.3]) k.rod([2.6, 1.1, z], [1.75, DY + .9, z], .05, '#e8d7b0'); for (let i = 0; i < 7; i++) { const t = i / 6; k.rod([lerp(2.6, 1.8, t), lerp(1.3, DY + .5, t), -3.9], [lerp(2.6, 1.8, t), lerp(1.3, DY + .5, t), -3.3], .04, '#e8d7b0'); }
    // booth
    k.box(2.5, .85, .7, '#241d30', { y: DY + .66, z: -2.75 }).box(2.55, .07, .8, '#0f0c14', { y: DY + 1.12, z: -2.75 }).box(2.3, .1, .05, cfg.glow, { y: DY + .9, z: -2.37, glow: 11 }).box(2.3, .1, .05, cfg.fur, { y: DY + .6, z: -2.37, glow: 11 });
    for (const x of [-.75, .75]) k.cyl(.3, .06, '#111', { x, y: DY + 1.18, z: -2.75 }, .3, 16).cyl(.07, .07, cfg.glow, { x, y: DY + 1.2, z: -2.75, glow: 1 }, .07, 8); k.box(.4, .08, .5, '#3a3148', { y: DY + 1.18, z: -2.75 });
    // speakers, rear corners by the neck
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const y = 1.75 + i * .92; k.box(.9, .88, 1, '#2b2438', { x: s * 1.98, y, z: 4.6 }).cyl(.34, .06, '#51486a', { x: s * 1.98, y, z: 5.12, rx: Math.PI / 2 }, .42, 14).cyl(.17, .1, cfg.glow, { x: s * 1.98, y, z: 5.13, rx: Math.PI / 2, glow: 11 }, .17, 10); }
    // front bench, driver's wheel, poofers
    k.box(2.4, .3, .8, '#8a5f40', { y: 1.5, z: -5.3 }).torus(.36, .05, '#f2e6c8', { y: 2.35, z: -5.85, rx: .5 }).rod([0, 1.4, -6.05], [0, 2.3, -5.85], .05, D);
    for (const s of [-1, 1]) k.cyl(.09, 5, '#8b8794', { x: s * 2.35, y: 3.6, z: -4.95 }, .09, 7).cyl(.2, .55, '#c2542c', { x: s * 2.35, y: 6.2, z: -4.95 }, .3, 9).cyl(.24, .7, '#d9362b', { x: s * 2.35, y: 1.8, z: -4.95 }, .24, 9);
    this.poofs = [[-2.35, 6.5, -4.95], [2.35, 6.5, -4.95]]; if (this.extraPoof) { this.poofs.push([-1.98, 4.6, 4.7], [1.98, 4.6, 4.7]); for (const s of [-1, 1]) k.cyl(.16, .5, '#c2542c', { x: s * 1.98, y: 4.05, z: 4.7 }, .24, 9); }
    // topper
    const TX = -1.72, TZ = 2.8, TY = DY + 3.2; k.cyl(.06, 3.4, '#ddd', { x: TX, y: DY + 1.7, z: TZ }, .06, 6); this.spin = null;
    if (cfg.topper === 'none') for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.add(new THREE.ConeGeometry(1.7, .75, 1, 1, true, 0, 0.6283), i % 2 ? '#fff3d8' : cfg.cap, { x: TX, y: TY, z: TZ, ry: a }); }
    else {
      const t = new Kit(), tp = cfg.topper;
      if (tp === 'disco') { t.add(new THREE.IcosahedronGeometry(.85, 3), '#dfe8f2', {}); const p = t.p.length / 3; for (let i = 0; i < p; i += 3) { const v = Math.random() < .35 ? .9 : .05; t.g[i] = t.g[i + 1] = t.g[i + 2] = v; } t.n = t.n.map(v => v + rnd(-.25, .25)); }
      if (tp === 'moon') t.ball(.95, '#fff4c8', { glow: .75 }, 18).ball(.2, '#d8c890', { x: .5, y: .5, z: .62, glow: .5 }).ball(.27, '#d8c890', { x: -.4, y: -.1, z: .78, glow: .5 }).ball(.16, '#d8c890', { x: .1, y: -.6, z: -.7, glow: .5 });
      if (tp === 'umbrella') { t.cone(1.9, .9, '#7a2f8f', { y: .3 }, 10); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; t.rod([0, .77, 0], [Math.cos(a) * 1.9, -.13, Math.sin(a) * 1.9], .05, '#ff5fb0', { glow: 20.9 }); } }
      if (tp === 'lantern') { t.box(1.1, 1.5, 1.1, '#ffd08a', { glow: .95 }).cone(1.1, .7, '#9a6d40', { y: 1.1, ry: Math.PI / 4 }, 4); for (const x of [-.58, .58]) for (const z of [-.58, .58]) t.box(.12, 1.7, .12, '#9a6d40', { x, z }); for (const y of [-.8, 0, .8]) t.box(1.25, .1, 1.25, '#9a6d40', { y }); }
      if (tp === 'crown') { t.cyl(.85, .5, '#ffcf3a', {}, .95, 10); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; t.cone(.22, .75, '#ffcf3a', { x: Math.cos(a) * .85, y: .55, z: Math.sin(a) * .85 }, 4).ball(.13, ['#ff3f6f', '#3fd8ff', '#7dff6a'][i % 3], { x: Math.cos(a) * .85, y: 1, z: Math.sin(a) * .85, glow: .9 }, 7); } }
      if (tp === 'snail') t.ball(.75, cfg.cap, { sx: .6 }).torus(.45, .1, '#3a1f1a', { x: .42, ry: Math.PI / 2 }).torus(.2, .08, '#3a1f1a', { x: .46, ry: Math.PI / 2 }).ball(.4, '#fff0d0', { y: -.6, sy: .5, sz: 3, sx: .9 }).ball(.35, '#fff0d0', { y: -.15, z: -1.05 }).rod([-.12, 0, -1.1], [-.2, .6, -1.25], .05, '#fff0d0').rod([.12, 0, -1.1], [.2, .6, -1.25], .05, '#fff0d0').ball(.12, '#222', { x: -.2, y: .65, z: -1.27 }, 7).ball(.12, '#222', { x: .2, y: .65, z: -1.27 }, 7);
      this.spin = t.mesh(); this.spin.position.set(TX, TY + .7, TZ); body.add(this.spin);
    }
    if (cfg.streamers === 'on') for (const s of [-1, 1]) for (let i = 0; i < 14; i++) k.rod([s * 2.5, 2.3, -5.2], [s * (2.9 + (i % 4) * .3), 1 + (i % 5) * .32, -4.4 + (i % 3) * .5], .035, cush[i % 7], { glow: .45 });
    body.add(k.mesh());

    // bottle shell, separate so it can be squeezed
    const sh = this.shell = new THREE.Group(); sh.position.y = CY; body.add(sh); if (front) { sh.rotation.y = Math.PI; }
    const zs = []; for (let z = -5; z <= 4.31; z += (z < -4.3 ? .1 : z < 2.9 ? .7 : .13)) zs.push(z);
    const bm = new THREE.MeshPhongMaterial({ map: wrapTexture(cfg), shininess: 55, specular: '#777777', emissive: cfg.bottle, emissiveIntensity: .07 }); this.bottleMat = bm;
    const kitB = new Kit(); if (def.build) def.build(kitB, cfg);
    if (isBottle || def.shell) {
      const bottle = new THREE.Mesh(loft(zs, 0, Math.PI * 2, N, 0), bm); bottle.material.side = THREE.DoubleSide; bottle.castShadow = bottle.receiveShadow = true; sh.add(bottle);
    }
    if (def.shell) for (const [z, r] of [[-5, Math.PI], [4.28, 0]]) { const pts = []; for (let i = 0; i < 40; i++) pts.push(new THREE.Vector2(...superPt(i / 40 * 6.283, RX * .93, RY * .93, .38))); kitB.add(new THREE.ShapeGeometry(new THREE.Shape(pts)), cfg.bottle, { z, ry: r }); }
    if (!isBottle) sh.add(kitB.mesh()); else {
    const cap = new Kit(), C = cfg.cap, C2 = '#' + new THREE.Color(C).multiplyScalar(.75).getHexString();
    { const pts = []; for (let i = 0; i < 40; i++) pts.push(new THREE.Vector2(...superPt(i / 40 * 6.283, RX * .82, RY * .84))); cap.add(new THREE.ShapeGeometry(new THREE.Shape(pts)), cfg.bottle, { z: -4.99, ry: Math.PI }); }
    cap.cyl(1.08, 1.15, C, { glow: .2, z: 4.75, rx: Math.PI / 2 }, 1.05, 28); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; cap.box(.09, .09, 1.05, C2, { x: Math.cos(a) * 1.09, y: Math.sin(a) * 1.09, z: 4.75, rz: a }); }
    cap.cyl(.86, 1.9, C, { glow: .2, z: 6.25, rx: Math.PI / 2 }, .3, 24).cyl(.31, .1, C2, { z: 7.22, rx: Math.PI / 2 }, .31, 18).cyl(.2, .12, '#fffaf0', { z: 7.24, rx: Math.PI / 2 }, .2, 14); sh.add(cap.mesh());
    }
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 512; drawLabel(cv.getContext('2d'), 1280, 512, cfg); const lt = new THREE.CanvasTexture(cv); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
    const lm = new THREE.MeshLambertMaterial({ map: lt, transparent: true, emissive: '#ffffff', emissiveMap: lt, emissiveIntensity: .22, side: THREE.DoubleSide }); this.labelMat = lm;
    const small = cfg.wrap !== 'plain', la = small ? .62 : .95, lz = []; for (let i = 0; i < 12; i++) lz.push(small ? lerp(-3.1, 1.9, i / 11) : lerp(-4, 2.8, i / 11));
    if (def.label) { const q = def.label, h = q.w * .4; for (const e of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(q.w, h), lm); m.position.set(e * (q.x + .06), q.y, q.z); m.rotation.y = e * Math.PI / 2; sh.add(m); } } else sh.add(new THREE.Mesh(loft(lz, -la, la, 16, .025, (i, j) => [1 - i, j]), lm), new THREE.Mesh(loft(lz, Math.PI - la, Math.PI + la, 16, .025, (i, j) => [i, 1 - j]), lm));
    this.tipL = new THREE.Vector3(0, CY, front ? -7.35 : 7.35);

    // googly eyes on snail stalks
    this.eyes = []; const st = new Kit(), R = cfg.eyes === 'alarmed' ? .74 : .6; for (const s of [-1, 1]) st.rod([s * .7, DY - .3, -4.7], [s * .95, DY + 1.3, -5.6], .13, cfg.bottle, { n: 8 }).ball(R, '#ffffff', { x: s * .95, y: DY + 1.6, z: -5.7, glow: .55 }, 18).dome(R + .04, cfg.bottle, { x: s * .95, y: DY + 1.6, z: -5.7, rx: Math.PI / 2 - .25 }, 18).torus(R + .02, .05, cfg.fur, { x: s * .95, y: DY + 1.6, z: -5.7, rx: -.25 }, 6.283, 20); body.add(st.mesh());
    for (const s of [-1, 1]) { const p = new Kit().ball(cfg.eyes === 'alarmed' ? .17 : .28, '#120d18', { sz: .4 }, 12).mesh(); p.userData.c = new THREE.Vector3(s * .95, DY + 1.6, -5.7); p.userData.R = R; body.add(p); this.eyes.push({ p, x: 0, y: -.1, vx: 0, vy: 0 }); if (cfg.eyes === 'sleepy') { const l = new Kit().dome(R + .03, cfg.fur, {}, 16).mesh(); l.position.copy(p.userData.c); l.rotation.x = -.5; body.add(l); } }

    // wheels
    this.wheels = []; for (const x of [-1.95, 1.95]) for (const z of [-3.5, 3.4]) { const w = new Kit().cyl(.82, .6, '#1c1922', { rz: Math.PI / 2 }, .82, 18).cyl(.45, .64, '#ffd23a', { rz: Math.PI / 2 }, .45, 6).mesh(); w.position.set(x, .82, z); this.root.add(w); this.wheels.push(w); }

    // LED runs: skirt line, bottle hoops, rail
    const L = []; const run = (a, b, n, k, u0 = 0, u1 = 1) => { for (let i = 0; i < n; i++) { const t = i / n; L.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(u0, u1, t), k]); } };
    run([-2.5, 1.32, 5.45], [-2.5, 1.32, -5.45], 34, 0, 0, .35); run([-2.5, 1.32, -5.45], [2.5, 1.32, -5.45], 15, 0, .35, .5); run([2.5, 1.32, -5.45], [2.5, 1.32, 5.45], 34, 0, .5, .85); run([2.5, 1.32, 5.45], [-2.5, 1.32, 5.45], 15, 0, .85, 1);
    if (isBottle || def.shell) for (const z of [-4.4, 3.05]) for (let i = 0; i < 38; i++) { const a = i / 38 * 6.283, [x, y] = superPt(a, RX + .08, RY + .08, def.shell ? .38 : .72); if (y > RY * .92) continue; const zz = front ? -z : z; L.push([x, y + CY, zz, i / 38, 0]); }
    for (const s of [-1, 1]) for (let i = 0; i <= 20; i++) { const t = i / 20; L.push([s * 1.74, DY + 1.02 - Math.abs(Math.sin(t * 5 * Math.PI)) * .28, -4.2 + 7 * t, t, 1]); } for (let i = 0; i < 9; i++) L.push([-1.7 + i * .42, DY + 1 - Math.abs(Math.sin(i / 8 * 6.28)) * .2, 2.82, i / 9, 1]);
    body.add(new Leds(L, cfg).points);

    // stuck things
    this.stuckG = new THREE.Group(); body.add(this.stuckG); const s = this.stuck; this.stuck = []; s.forEach(m => this.stick(m));
    // seats in the puddle: x, z, yaw, lie(1)/sit(0)
    this.seats = [[-.9, .1, .4, 1], [.8, .5, 2.7, 1], [0, 1.4, 1.4, 1], [-1.1, 1.9, -1.2, 0], [1.1, 1.9, 1.3, 0], [.1, -.5, 3.1, 0], [-.5, .9, 2.1, 1], [.9, -.9, 1.2, 0], [-1.15, -.9, -1.2, 0], [.3, 2.2, 3.1, 0], [-.3, .4, -2, 1], [1.2, 1.1, 1.5, 0], [-1.2, 1, -1.5, 0], [.5, 1.6, -1.9, 1]];
  }

  stick(m) {
    if (this.stuck.length >= 26) this.stuck.shift(); this.stuck.push(m);
    this.stuckG.clear(); this.stuck.forEach((q, i) => { const o = moopMesh(q); const s = i % 2 ? 1 : -1, z = -4.6 + (i * 1.73) % 9; if (i % 5 === 4) o.position.set(-1.6 + (i * .7) % 3.2, 1.5, -5.75); else o.position.set(s * 2.6, 1.25 + (i * .37) % .5, z); o.rotation.set(i, i * 2.1, i * .7); o.scale.multiplyScalar(q.big ? .9 : .8); this.stuckG.add(o); });
  }
  clearStuck() { const n = this.stuck.length; this.stuck = []; this.stuckG.clear(); return n; }

  // s: v, steer, acc, beat, time
  update(dt, s) {
    const w = this.wob; w.rv += (-w.r * 60 - w.rv * 5 + s.lat * .55) * dt; w.r += w.rv * dt; w.pv += (-w.p * 60 - w.pv * 5 + s.acc * .16) * dt; w.p += w.pv * dt;
    this.body.rotation.set(clamp(w.p, -.2, .2), 0, clamp(w.r, -.22, .22)); this.body.position.y = Math.abs(Math.sin(s.time * 9)) * .03 * Math.min(1, Math.abs(s.v) / 8) + s.beat * .07 * (s.playing ? 1 : 0);
    this.sv += (-this.squish * 130 - this.sv * 9) * dt; this.squish += this.sv * dt; const q = clamp(this.squish + s.beat * .03 * (s.playing ? 1 : 0), -.35, .35); this.shell.scale.set(1 - q * .75, 1 - q * .15, 1 + q * .32);
    for (const e of this.wheels) e.rotation.x -= s.v * dt / .82; for (const i of [0, 2]) this.wheels[i].rotation.y = 0;
    for (const [i, e] of this.eyes.entries()) { e.vx += (-s.lat * .1 + (Math.random() - .5) * Math.abs(s.v) * .25 - e.x * 9) * dt * 6; e.vy += (-9 + s.acc * .5 + (Math.random() - .5) * Math.abs(s.v) * 1.1) * dt * 1.5; e.vx *= .97; e.vy *= .97; e.x += e.vx * dt * 3; e.y += e.vy * dt * 3; const m = .27, l = Math.hypot(e.x, e.y); if (l > m) { e.x *= m / l; e.y *= m / l; e.vx *= -.4; e.vy *= -.4; } const R = e.p.userData.R, c = e.p.userData.c, zz = Math.sqrt(R * R - e.x * e.x - e.y * e.y); e.p.position.set(c.x + e.x, c.y + e.y, c.z - zz); }
    if (this.spin) this.spin.rotation.y += dt * .8; const n = U.night.value; this.labelMat.emissiveIntensity = .05 + n * .42; this.bottleMat.emissiveIntensity = .02 + n * .16;
    this.root.updateMatrixWorld(true); this.tip.copy(this.tipL).applyMatrix4(this.body.matrixWorld);
  }
  world(x, y, z, out = new THREE.Vector3()) { return out.set(x, y, z).applyMatrix4(this.body.matrixWorld); }
}

export function moopMesh(m) {
  const k = new Kit(), c = m.color, g = .18, n = m.name;
  if (n.includes('bike')) { for (const z of [-.75, .75]) k.torus(.5, .06, '#e8ff4a', { y: .5, z, ry: Math.PI / 2, glow: .7 }, 6.283, 16); k.rod([0, .5, .75], [0, 1.1, .3], .05, '#ff5f8f').rod([0, 1.1, .3], [0, 1, -.45], .05, '#ff5f8f').rod([0, 1, -.45], [0, .5, -.75], .05, '#ff5f8f').rod([0, .5, .1], [0, 1, -.45], .05, '#ff5f8f').rod([-.35, 1.35, -.45], [.35, 1.35, -.45], .04, '#ddd').box(.5, .35, .4, '#c99a5a', { y: 1.15, z: -.85 }); }
  else if (n.includes('hat')) k.cone(.55, .6, c, { y: .3 }, 3).ball(.13, '#fff', { y: .28, z: -.3 }, 6);
  else if (n.includes('flip')) k.box(.32, .1, .8, c, { y: .08 }).torus(.17, .04, '#fff', { y: .12, z: -.1 }, 3.14, 8);
  else if (n.includes('boa')) for (let i = 0; i < 9; i++) k.ball(.2, c, { x: Math.sin(i) * .3, y: .2, z: (i - 4) * .2, glow: g }, 6);
  else if (n.includes('flamingo')) k.ball(.32, c, { y: .9, sz: 1.5 }, 8).rod([0, .1, 0], [0, .8, 0], .03, '#333').rod([0, 1, -.35], [0, 1.6, -.4], .07, c).ball(.12, c, { y: 1.65, z: -.45 }, 6).cone(.06, .2, '#222', { y: 1.6, z: -.62, rx: -1.6 }, 5);
  else if (n.includes('cone')) k.cone(.35, .9, c, { y: .5 }, 10).box(.8, .08, .8, c, { y: .04 }).cyl(.22, .14, '#fff', { y: .5 }, .19, 10);
  else if (n.includes('boot')) k.cyl(.2, .8, c, { y: .5, glow: .4 }, .24, 8).box(.3, .22, .65, c, { y: .12, z: -.18, glow: .4 });
  else if (n.includes('wig')) for (let i = 0; i < 10; i++) k.ball(.22, c, { x: Math.cos(i * 2) * .25, y: .25 + (i % 3) * .12, z: Math.sin(i * 2) * .25 }, 6);
  else if (n.includes('lobster')) k.ball(.25, c, { y: .25, sz: 2 }, 8).ball(.2, c, { x: -.4, y: .25, z: -.6, sz: 1.5 }, 6).ball(.2, c, { x: .4, y: .25, z: -.6, sz: 1.5 }, 6);
  else if (n.includes('pickle')) k.ball(.28, c, { y: .4, sy: 2, rz: .3 }, 10);
  else if (n.includes('tutu')) for (let i = 0; i < 3; i++) k.cone(.6 - i * .1, .15, c, { y: .1 + i * .12 }, 12);
  else if (n.includes('sax')) k.rod([0, .1, 0], [0, 1, 0], .09, c).cone(.25, .5, c, { y: .35, z: -.35, rx: 2.8 }, 9);
  else k.box(.7, .55, .08, '#5b3a22', { y: .35 }).box(.55, .4, .1, c, { y: .35 });
  return k.mesh();
}
