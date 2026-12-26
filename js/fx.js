// Fire, dust, glue blobs, flying cones, beams of light.
import { THREE, U, Kit, kitMat, Glows, Particles, fogU, rnd, pick, clamp, lerp } from './kit.js';
import { FLAVORS } from './content.js';

export function swirlGeometry(a = '#fffaf0', b = '#efe6d6') {
  class Helix extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const r = .27 * Math.pow(1 - t, .75) + .015, an = t * Math.PI * 2 * 6.5; return o.set(Math.cos(an) * r, t * 1.45, Math.sin(an) * r); } }
  const n = 170, m = 8, g = new THREE.TubeGeometry(new Helix(), n, .125, m, false), P = g.attributes.position, C = [], A = new THREE.Color(a), B = new THREE.Color(b), c = new THREE.Color(), v = new THREE.Vector3(), h = new Helix();
  for (let i = 0; i <= n; i++) { const p = h.getPoint(i / n), k = lerp(1, .35, i / n); for (let j = 0; j <= m; j++) { const q = i * (m + 1) + j; v.fromBufferAttribute(P, q).sub(p).multiplyScalar(k).add(p); P.setXYZ(q, v.x, v.y, v.z); c.lerpColors(A, B, Math.pow(Math.sin(j / m * Math.PI), 2)); C.push(c.r, c.g, c.b); } }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(P.count).fill(.12), 1)); g.computeVertexNormals(); g.userData.seg = m * 6; g.userData.n = n; return g;
}
export const coneKit = () => new Kit().cone(.26, .75, '#d99a4e', { y: -.36, rx: Math.PI }, 12).cyl(.28, .13, '#e8b060', { y: .03 }, .3, 12);

export class FX {
  constructor(scene, low) {
    this.scene = scene; this.fire = new Particles(low ? 650 : 1000, true); this.dust = new Particles(low ? 300 : 460, false); this.g = new Glows(700); scene.add(this.fire.points, this.dust.points, this.g.points);
    // glue blobs on the ground
    this.blobs = []; this.bi = 0; this.bn = 220; const cg = new THREE.CircleGeometry(1, 12); cg.rotateX(-Math.PI / 2); this.bm = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: '#fffaf0', emissive: '#cfe8ff', emissiveIntensity: .25, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), this.bn); this.bm.frustumCulled = false; this.bm.count = 0; this.bm.receiveShadow = true; scene.add(this.bm); this.m = new THREE.Matrix4();
    // flying cones
    const kit = coneKit(); this.shots = Array.from({ length: 10 }, () => { const o = new THREE.Group(); o.add(kit.mesh()); const s = new THREE.Mesh(swirlGeometry(...(f => [f.a, f.b])(pick(FLAVORS))), kitMat); s.scale.y = .6; o.add(s); o.visible = false; o.scale.setScalar(1.7); scene.add(o); return { o, t: -1 }; });
    // beams
    this.beamMat = c => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, t: U.time, n: U.night, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float t,n,k; void main(){ float a=k*pow(1.-u.y,1.8)*(.13+.05*sin(u.y*60.-t*5.)); gl_FragColor=vec4(c*a*(.55+n*.45),1.);\n#include <colorspace_fragment>\n}' });
    const bg = new THREE.CylinderGeometry(1.5, 1.5, 60, 20, 1, true); this.beams = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(bg, this.beamMat('#fff')); m.position.y = 30; m.visible = false; m.renderOrder = 4; scene.add(m); this.beams.push(m); }
    // lasers
    this.ln = 28; const lg = new THREE.BufferGeometry(); this.lp = new Float32Array(this.ln * 6); this.lc = new Float32Array(this.ln * 6); lg.setAttribute('position', new THREE.BufferAttribute(this.lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(this.lc, 3)); this.lasers = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.lasers.frustumCulled = false; scene.add(this.lasers); this.li = 0; this.c = new THREE.Color();
    this.rockets = [];
  }
  begin() { this.g.begin(); this.li = 0; this.bi2 = 0; for (const b of this.beams) b.visible = false; }
  glow(x, y, z, c, s, k = 1) { this.g.hex(x, y, z, c, s, k * lerp(.35, 1, U.night.value)); }
  beam(x, z, c) { const b = this.beams[this.bi2++]; if (!b) return; b.visible = true; b.position.x = x; b.position.z = z; b.material.uniforms.c.value.set(c); const d = Math.hypot(this.eye.x - x, this.eye.z - z); b.material.uniforms.k.value = clamp((d - 9) / 18); }
  laser(x, y, z, dx, dy, dz, c, k = 1) { if (this.li >= this.ln) return; const i = this.li++ * 6; this.lp.set([x, y, z, x + dx, y + dy, z + dz], i); this.c.set(c).multiplyScalar(k); this.lc.set([this.c.r, this.c.g, this.c.b, 0, 0, 0], i); }
  blob(x, z, s) { const b = { x, z, s, t: 45 }; if (this.blobs.length < this.bn) this.blobs.push(b); else { this.blobs[this.bi] = b; this.bi = (this.bi + 1) % this.bn; } }
  poof(p, dir = 1, big = 1) { for (let i = 0; i < 16 * big; i++) { const u = rnd(); this.fire.emit(p.x + rnd(-.2, .2), p.y + u * 1.5, p.z + rnd(-.2, .2), { vx: rnd(-1.3, 1.3), vz: rnd(-1.3, 1.3), vy: rnd(7, 17), life: rnd(.35, .8), s0: 1, s1: rnd(3, 5), color: '#ffae3a', c1: '#ff1e04', a: .42, drag: 1.6 }); } }
  splat(x, y, z, c = '#fff8ea', n = 14) { for (let i = 0; i < n; i++) this.dust.emit(x, y, z, { vx: rnd(-4, 4), vy: rnd(1, 6), vz: rnd(-4, 4), life: rnd(.4, .8), s0: .35, s1: .15, color: c, a: 1, g: 14 }); }
  sparkle(x, y, z, c = '#ffe27a', n = 14) { for (let i = 0; i < n; i++) this.fire.emit(x, y, z, { vx: rnd(-3, 3), vy: rnd(0, 6), vz: rnd(-3, 3), life: rnd(.5, 1.1), s0: .5, s1: .1, color: c, g: 5 }); }
  shoot(from, to, done) { const s = this.shots.find(q => q.t < 0); if (!s) return false; const d = Math.hypot(to.x - from.x, to.z - from.z); Object.assign(s, { t: 0, T: d / 34 + .4, from: from.clone(), to, done }); s.o.visible = true; return true; }
  rocket(x, z) { this.rockets.push({ x, y: 14, z, vy: rnd(36, 50), t: rnd(.8, 1.15), c: pick(['#ff4fa3', '#ffd52e', '#38e1ff', '#7dff8a', '#b48cff', '#ff7a3a']) }); }
  update(dt, t) {
    for (const s of this.shots) { if (s.t < 0) continue; s.t += dt; const k = Math.min(1, s.t / s.T), H = 3.5 + s.T * 3.2; s.o.position.set(lerp(s.from.x, s.to.x, k), lerp(s.from.y, s.to.y || 0, k) + H * 4 * k * (1 - k), lerp(s.from.z, s.to.z, k)); s.o.rotation.set(t * 9, t * 6, 0); if (k < .95) this.dust.emit(s.o.position.x, s.o.position.y, s.o.position.z, { life: .4, s0: .3, s1: .05, color: '#fff8ea', a: .9, g: 3 }); if (k >= 1) { s.t = -1; s.o.visible = false; s.done(s.o.position); } }
    for (const r of this.rockets) { r.t -= dt; r.y += r.vy * dt; r.vy -= 14 * dt; this.fire.emit(r.x, r.y, r.z, { life: .5, s0: 1.6, s1: .3, color: '#ffd8a0' }); if (r.t <= 0) { r.dead = 1; for (let i = 0; i < 46; i++) { const a = rnd(6.283), u = rnd(-1, 1), q = Math.sqrt(1 - u * u), v = rnd(16, 21); this.fire.emit(r.x, r.y, r.z, { vx: Math.cos(a) * q * v, vy: u * v, vz: Math.sin(a) * q * v, life: rnd(1.1, 1.9), s0: 3.2, s1: .5, color: r.c, c1: '#ffffff', g: 5, drag: 1.1 }); } this.onBoom?.(); } } this.rockets = this.rockets.filter(r => !r.dead);
    let n = 0; for (const b of this.blobs) { b.t -= dt; if (b.t <= 0) continue; const s = b.s * Math.min(1, b.t / 6) * Math.min(1, (45 - b.t) * 5 + .3); this.m.makeScale(s, 1, s).setPosition(b.x, .035 + (n % 7) * .002, b.z); this.bm.setMatrixAt(n++, this.m); } this.bm.count = n; this.bm.instanceMatrix.needsUpdate = true;
    this.fire.update(dt); this.dust.update(dt); this.g.end(); this.lasers.geometry.setDrawRange(0, this.li * 2); this.lasers.geometry.attributes.position.needsUpdate = this.lasers.geometry.attributes.color.needsUpdate = true;
  }
}
