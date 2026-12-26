// Shared building blocks: a vertex-coloured model builder, glow points and particles.
import * as THREE from '../vendor/three.module.min.js';
export { THREE };

// Uniforms every material shares.
export const U = {
  time: { value: 0 }, beat: { value: 0 }, night: { value: 1 }, px: { value: 800 },
  pools: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 1, 0)) },
  poolCol: { value: Array.from({ length: 14 }, () => new THREE.Color(0, 0, 0)) },
};

export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
// Picks without repeating until everything in the list has had a turn.
const bags = new Map();
export const pick = a => {
  if (a.length < 3 || typeof (a[0]?.[1] ?? a[0]) !== 'string') return a[Math.floor(Math.random() * a.length)];
  const k = a.length + String(a[0]); let b = bags.get(k); if (!b?.left.length) { const last = b?.last; b = { left: a.map((_, i) => i).filter(i => i !== last) }; bags.set(k, b); }
  const i = b.left.splice(Math.floor(Math.random() * b.left.length), 1)[0]; b.last = i; return a[i];
};
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// City addresses: clock position (12 = towards the Temple) and distance from the Man.
export const at = (clock, r) => { const a = clock / 12 * Math.PI * 2; return { x: Math.sin(a) * r, z: -Math.cos(a) * r }; };
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Matrix3(), _c = new THREE.Color(), _v = new THREE.Vector3();
const cache = {};
const geo = (key, f) => cache[key] || (cache[key] = f().toNonIndexed());

// glow: 0..1 steady, 10+x pulses with the beat, 20+x is a rainbow chase.
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.e = []; }
  add(g, color, o = {}) {
    if (g.index) g = g.toNonIndexed();
    const s = o.s ?? 1;
    _m.compose(_p.set(o.x || 0, o.y || 0, o.z || 0), o.q || _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set((o.sx ?? 1) * s, (o.sy ?? 1) * s, (o.sz ?? 1) * s));
    if (o.m) _m.premultiply(o.m);
    _n.getNormalMatrix(_m); _c.set(color);
    const P = g.attributes.position, N = g.attributes.normal, e = o.e || [0, 0, 0], gl = o.glow || 0;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b); this.g.push(gl); this.e.push(e[0], e[1], e[2]);
    }
    return this;
  }
  box(w, h, d, c, o = {}) { return this.add(geo('box', () => new THREE.BoxGeometry(1, 1, 1)), c, { ...o, sx: w, sy: h, sz: d }); }
  cyl(r, h, c, o = {}, r2 = r, n = 12) { const k = r2 / (r || 1e-3); return this.add(geo(`cyl${k.toFixed(3)}_${n}`, () => new THREE.CylinderGeometry(k, 1, 1, n)), c, { ...o, sx: r * (o.sx ?? 1), sy: h, sz: r * (o.sz ?? 1) }); }
  cone(r, h, c, o = {}, n = 12) { return this.add(geo('cone' + n, () => new THREE.ConeGeometry(1, 1, n)), c, { ...o, sx: r, sy: h, sz: r }); }
  ball(r, c, o = {}, n = 12) { return this.add(geo('ball' + n, () => new THREE.SphereGeometry(1, n, Math.max(6, n * .7 | 0))), c, { ...o, sx: r * (o.sx ?? 1), sy: r * (o.sy ?? 1), sz: r * (o.sz ?? 1) }); }
  dome(r, c, o = {}, n = 12) { return this.add(geo('dome' + n, () => new THREE.SphereGeometry(1, n, 5, 0, Math.PI * 2, 0, Math.PI / 2)), c, { ...o, sx: r * (o.sx ?? 1), sy: r * (o.sy ?? 1), sz: r * (o.sz ?? 1) }); }
  torus(r, t, c, o = {}, arc = Math.PI * 2, n = 24) { return this.add(new THREE.TorusGeometry(r, t, o.rs || 6, n, arc), c, o); }
  rod(a, b, r, c, o = {}) {
    const d = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return this.cyl(r, L, c, { ...o, q, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2 }, o.r2 ?? r, o.n ?? 6);
  }
  geometry(extra) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    if (extra) g.setAttribute('ext', new THREE.Float32BufferAttribute(this.e, 3));
    return g;
  }
  mesh(mat = kitMat) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = true; return m; }
}

const glowVert = 'attribute float glow; varying float vGlow; varying vec3 vKP;\n';
const glowFrag = `uniform float uTime,uBeat; varying float vGlow; varying vec3 vKP;
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}\n`;
export function patchKit(mat) {
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = U.time; s.uniforms.uBeat = U.beat;
    s.vertexShader = glowVert + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=glow; vKP=position;');
    s.fragmentShader = glowFrag + s.fragmentShader.replace('#include <emissivemap_fragment>', `
      vec3 gc=vColor.rgb; float gl=vGlow;
      if(gl>19.){gl-=20.; gc=hue(vKP.x*.03+vKP.y*.08+vKP.z*.03-uTime*.35);}
      else if(gl>9.){gl=(gl-10.)*(.35+1.1*uBeat);}
      totalEmissiveRadiance+=gc*gl*1.3;`);
  };
  return mat;
}
export const kitMat = patchKit(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const kitMat2 = patchKit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));

// Soft round points, used for every light in the city.
const ptVert = `attribute vec3 aCol; attribute float aSize; uniform float uPx,uTime,uAmt; varying vec3 vC;
void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); float d=-mv.z;
 float tw=.82+.18*sin(uTime*3.+position.x*7.+position.z*3.);
 float keep=smoothstep(.0,3.,d); vC=aCol*uAmt*tw*keep*exp(-uFog*uFog*d*d*.35);
 gl_PointSize=clamp(aSize*uPx/max(d,.1),1.5,420.); gl_Position=projectionMatrix*mv; }`;
const ptFrag = `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard;
 float a=pow(1.-r,3.)*.55+smoothstep(.1,.0,r)*.9; gl_FragColor=vec4(vC*a,1.); #include <colorspace_fragment>
}`;
export const fogU = { value: .002 };
export class Glows {
  constructor(n) {
    this.n = n; this.i = 0;
    const g = this.g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.amt = { value: 1 };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uPx: U.px, uTime: U.time, uAmt: this.amt, uFog: fogU }, vertexShader: 'uniform float uFog;\n' + ptVert, fragmentShader: ptFrag.replace('; #include', ';\n#include'),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 5;
  }
  begin() { this.i = 0; }
  put(x, y, z, r, g, b, s) {
    const i = this.i; if (i >= this.n) return; this.i++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b; this.size[i] = s;
  }
  hex(x, y, z, c, s, k = 1) { _c.set(c); this.put(x, y, z, _c.r * k, _c.g * k, _c.b * k, s); }
  end() { this.g.setDrawRange(0, this.i); for (const k of ['position', 'aCol', 'aSize']) this.g.attributes[k].needsUpdate = true; }
}

// Particles. kind 'add' for fire and sparks, 'dust' for normal blending.
const paVert = `attribute vec4 aC; attribute float aSize; uniform float uPx; varying vec4 vC;
void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vC=aC; vC.a*=smoothstep(1.,7.,-mv.z); gl_PointSize=clamp(aSize*uPx/max(-mv.z,.1),1.,480.); gl_Position=projectionMatrix*mv; }`;
export class Particles {
  constructor(n, add) {
    this.n = n; this.k = 0; this.live = 0;
    const g = this.g = new THREE.BufferGeometry();
    this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 4); this.S = new Float32Array(n);
    this.d = Array.from({ length: n }, () => ({ life: 0 }));
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.C, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(this.S, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uPx: U.px }, vertexShader: paVert, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      fragmentShader: `varying vec4 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard; float a=(1.-r)*(1.-r);
        gl_FragColor=${add ? 'vec4(vC.rgb*vC.a*a*1.6,1.)' : 'vec4(vC.rgb,vC.a*a)'};
        #include <colorspace_fragment>
      }`,
    }));
    this.points.frustumCulled = false; this.points.renderOrder = add ? 6 : 4;
  }
  // o: vx vy vz life s0 s1 color c1 a g(ravity) drag
  emit(x, y, z, o) {
    const d = this.d[this.k]; this.k = (this.k + 1) % this.n;
    d.x = x; d.y = y; d.z = z; d.vx = o.vx || 0; d.vy = o.vy || 0; d.vz = o.vz || 0; d.life = d.max = o.life || 1; d.s0 = o.s0 ?? 1; d.s1 = o.s1 ?? d.s0;
    _c.set(o.color ?? '#fff'); d.r = _c.r; d.gr = _c.g; d.b = _c.b; if (o.c1) _c.set(o.c1); d.r1 = _c.r; d.g1 = _c.g; d.b1 = _c.b;
    d.a = o.a ?? 1; d.g = o.g || 0; d.drag = o.drag || 0; d.floor = o.floor;
  }
  update(dt) {
    let j = 0;
    for (const d of this.d) {
      if (d.life <= 0) continue; d.life -= dt; if (d.life <= 0) continue;
      const k = Math.exp(-d.drag * dt); d.vx *= k; d.vy = d.vy * k - d.g * dt; d.vz *= k; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.floor && d.y < .1) { d.y = .1; d.vy *= -.3; }
      const t = 1 - d.life / d.max;
      this.P[j * 3] = d.x; this.P[j * 3 + 1] = d.y; this.P[j * 3 + 2] = d.z;
      this.C[j * 4] = lerp(d.r, d.r1, t); this.C[j * 4 + 1] = lerp(d.gr, d.g1, t); this.C[j * 4 + 2] = lerp(d.b, d.b1, t); this.C[j * 4 + 3] = d.a * Math.min(1, t * 8) * (1 - t);
      this.S[j] = lerp(d.s0, d.s1, t); j++;
    }
    this.live = j; this.g.setDrawRange(0, j);
    for (const k of ['position', 'aC', 'aSize']) this.g.attributes[k].needsUpdate = true;
  }
}
