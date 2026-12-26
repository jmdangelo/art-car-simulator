// The playa: ground, sky, city, the Man, the Temple, the trash fence.
import { THREE, U, Kit, Glows, kitMat, kitMat2, fogU, at, rnd, pick, clamp, lerp, smooth, seeded, yawTo } from './kit.js';
import { CAMPS } from './content.js';

export const FENCE = 640;
export const TEMPLE = at(12, 285);
const rng = seeded(2026);
const R = (a = 1, b) => b === undefined ? rng() * a : a + rng() * (b - a);
const P = a => a[Math.floor(rng() * a.length)];

// ---- collisions: circles in a grid
const cells = new Map(), CS = 20, key = (x, z) => Math.floor(x / CS) * 1000 + Math.floor(z / CS);
export const colliders = [];
export function solid(x, z, r, name) {
  const c = { x, z, r, name }; colliders.push(c);
  for (let i = Math.floor((x - r) / CS); i <= Math.floor((x + r) / CS); i++) for (let j = Math.floor((z - r) / CS); j <= Math.floor((z + r) / CS); j++) {
    const k = i * 1000 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(c);
  }
  return c;
}
export function hits(x, z, r, out = []) {
  out.length = 0;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const c of cells.get(key(x + i * CS, z + j * CS)) || []) {
    if (!c.off && !out.includes(c) && Math.hypot(c.x - x, c.z - z) < c.r + r) out.push(c);
  }
  return out;
}

// ---- ground
function groundTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const img = g.createImageData(S, S), pts = [], N = 11;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) pts.push([(i + rng()) * S / N, (j + rng()) * S / N]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let a = 1e9, b = 1e9; const ci = Math.floor(x / S * N), cj = Math.floor(y / S * N);
    for (let di = -2; di < 3; di++) for (let dj = -2; dj < 3; dj++) {
      const p = pts[((ci + di + N) % N) * N + (cj + dj + N) % N];
      let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy);
      const d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    const e = clamp((b - a) / 5), v = 178 + 56 * Math.pow(e, .6) + rng() * 16, i = (y * S + x) * 4;
    img.data[i] = v; img.data[i + 1] = v * .985; img.data[i + 2] = v * .96; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(480, 480); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const SKY = [ // hour, zenith, horizon, sun/moon light, light strength, ambient strength, fog colour
  [0, '#050716', '#1b1a3a', '#8fa6ff', .85, .62, '#14142c'],
  [4.6, '#080a20', '#2a2148', '#8fa6ff', .8, .62, '#1c1a36'],
  [5.8, '#2b2f63', '#e0708a', '#ff9a86', .7, .95, '#8a5a78'],
  [6.6, '#5a78b8', '#ffb27a', '#ffc08a', 1.9, 1.25, '#e0a88a'],
  [8.5, '#4f8fd0', '#dfe2dc', '#fff0d8', 2.2, 1.2, '#d6cbb8'],
  [15.5, '#4a88cc', '#e2ddd0', '#fff0d8', 2.2, 1.2, '#d8ccb6'],
  [17.6, '#5d72b4', '#ffc47e', '#ffbf80', 2.1, 1.1, '#e3b48c'],
  [18.7, '#3a2f70', '#ff6d5a', '#ff8a5c', 1.4, 1, '#a8566a'],
  [19.7, '#141338', '#6a2f66', '#a99bff', .8, .75, '#3a2348'],
  [21, '#070920', '#221c44', '#8fa6ff', .85, .62, '#191734'],
  [24, '#050716', '#1b1a3a', '#8fa6ff', .85, .62, '#14142c'],
].map(k => [k[0], new THREE.Color(k[1]), new THREE.Color(k[2]), new THREE.Color(k[3]), k[4], k[5], new THREE.Color(k[6])]);

export class World {
  constructor(scene) {
    this.scene = scene; this.storm = 0; this.hour = 19;
    this.fog = scene.fog = new THREE.FogExp2(0x222222, .002);
    const S = 3600, gm = new THREE.MeshLambertMaterial({ map: groundTexture(), color: '#d6c0a0' });
    gm.onBeforeCompile = s => {
      s.uniforms.pools = U.pools; s.uniforms.poolCol = U.poolCol;
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'uniform vec4 pools[14]; uniform vec3 poolCol[14]; varying vec3 vW;\n' + s.fragmentShader
        .replace('#include <map_fragment>', `
          vec4 near=texture2D(map,vMapUv); float far=texture2D(map,vMapUv*.043).r; float dd=length(vW-cameraPosition);
          vec3 tx=mix(near.rgb,vec3(.66,.65,.62),smoothstep(25.,170.,dd)); tx*=.72+.5*far;
          float rr=length(vW.xz); float ang=atan(vW.x,-vW.z); float ring=smoothstep(4.5,3.,abs(rr-300.+0.*ang))+0.;
          diffuseColor.rgb*=tx;`)
        .replace('#include <emissivemap_fragment>', `
          vec3 pl=vec3(0.); for(int i=0;i<14;i++){ vec2 q=(vW.xz-pools[i].xy)/pools[i].z; float f=max(0.,1.-dot(q,q)); pl+=poolCol[i]*f*f*pools[i].w; }
          totalEmissiveRadiance+=pl*diffuseColor.rgb;`);
    };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(S, S), gm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    // sky
    this.skyU = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, moon: { value: new THREE.Vector3(.4, .5, -.6).normalize() }, night: U.night, storm: { value: 0 }, stormC: { value: new THREE.Color() } };
    const sky = this.sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 zen,hor,sunC,sun,moon,stormC; uniform float night,storm;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
        vec3 c=mix(hor,zen,pow(smoothstep(0.,.62,y),.62));
        float sd=max(dot(v,sun),0.); c+=sunC*(pow(sd,900.)*6.+pow(sd,14.)*.4)*step(-.12,sun.y)*(1.-night*.9);
        if(night>.05){ float b=dot(v,normalize(vec3(.55,.35,.75))); float w=n(v*5.)*.6+n(v*13.)*.3+n(v*31.)*.12;
          c+=vec3(.30,.27,.48)*exp(-b*b*16.)*w*w*1.05*night*smoothstep(.02,.35,y);
          float md=dot(v,moon); c+=vec3(.9,.92,1.)*(smoothstep(.99925,.9994,md)*(.75+.35*n(v*90.))+pow(max(md,0.),220.)*.22)*night; }
        c=mix(c,stormC,storm*(1.-smoothstep(.2,1.,y)*.35));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

    // stars
    const sg = this.stars = new Glows(1300); sg.points.material.uniforms.uFog = { value: 0 }; sg.points.renderOrder = -9; sg.points.material.depthTest = true;
    for (let i = 0; i < 1300; i++) { const a = R(6.283), y = Math.pow(rng(), .8), q = Math.sqrt(1 - y * y), b = Math.pow(rng(), 5) * 1.3 + .16, t = rng(); sg.put(Math.cos(a) * q * 1800, y * 1800 + 25, Math.sin(a) * q * 1800, b * (t > .7 ? 1 : .8), b * .9, b * (t < .5 ? 1 : .75), 3 + b * 7); }
    sg.end(); scene.add(sg.points);

    // mountains
    const seg = 180, mp = [], mi = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, hh = 45 + 60 * Math.abs(Math.sin(a * 2.5 + 1)) + 38 * Math.sin(a * 7 + 2) + 20 * Math.sin(a * 17) + 9 * Math.sin(a * 41); mp.push(Math.cos(a) * 1500, -5, Math.sin(a) * 1500, Math.cos(a) * 1560, Math.max(22, hh), Math.sin(a) * 1560); if (i < seg) { const k = i * 2; mi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setIndex(mi);
    this.mtn = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide })); scene.add(this.mtn);

    this.hemi = new THREE.HemisphereLight('#fff', '#b09a80', 1); scene.add(this.hemi);
    const sun = this.sunL = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 10, far: 180 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .05; scene.add(sun, sun.target);

    this.glows = new Glows(2600);
    this.city(); this.fence(); this.man(); this.temple();
    this.glows.end(); scene.add(this.glows.points);
    this.cTmp = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
  }

  city() {
    const G = this.glows, kits = {};
    const K = (n, f) => { const k = new Kit(); f(k); kits[n] = { geo: k.geometry(), items: [] }; };
    K('tent', k => { k.dome(1.7, '#ffffff', { sy: .75, sz: 1.15 }).box(.9, 1, .1, '#ffcf80', { y: .5, z: -1.93, glow: .8 }); });
    K('geo', k => { k.add(new THREE.IcosahedronGeometry(3.4, 1), '#ffffff', { sy: .9, y: .5 }).box(1.4, 2, .2, '#7be0ff', { y: 1, z: -3.2, glow: .8 }); });
    K('rv', k => { k.box(2.4, 2.3, 6.6, '#ffffff', { y: 1.6 }).box(2.42, .35, 6.62, '#c08a5a', { y: 1.4 }).box(2.5, .7, 1.4, '#ffd98a', { y: 2, z: .9, glow: .7 }); for (const x of [-1, 1]) for (const z of [-2, 2]) k.cyl(.45, .35, '#222', { x, y: .45, z, rz: Math.PI / 2 }); });
    K('port', k => { for (const x of [-2.4, 2.4]) for (const z of [-2.8, 0, 2.8]) k.cyl(.07, 2.6, '#ddd', { x, y: 1.3, z }, .07, 5); k.box(3.1, .08, 6.2, '#ffffff', { x: -1.25, y: 2.95, rz: .38 }).box(3.1, .08, 6.2, '#ffffff', { x: 1.25, y: 2.95, rz: -.38 }).box(2.2, .5, .9, '#a2453b', { y: .4, z: 1 }).box(.6, .7, .6, '#e6e2d0', { x: 1.5, y: .35, z: -1 }).ball(.16, '#ffb84a', { y: 2.6, glow: 1 }, 6); });
    K('yurt', k => { k.cyl(2.7, 1.9, '#ffffff', { y: .95 }, 2.7, 14).cone(2.95, 1.5, '#b5533c', { y: 2.6 }, 14).box(1, 1.6, .1, '#ff9f5a', { y: .8, z: -2.68, glow: .7 }); });
    K('bus', k => { k.box(2.5, 2.4, 9, '#ffffff', { y: 1.8 }).box(2.55, .8, 7.6, '#ffe39a', { y: 2.3, z: .3, glow: .55 }).box(2, .1, 6, '#6b4a35', { y: 3.1 }); for (const x of [-1, 1]) for (const z of [-3, 3]) k.cyl(.5, .35, '#222', { x, y: .5, z, rz: Math.PI / 2 }); });
    K('flag', k => { k.cyl(.06, 8, '#ccc', { y: 4 }, .04, 5).box(1.6, 1, .04, '#ffffff', { x: .8, y: 7.3 }).box(1.6, 1, .04, '#ffffff', { x: .8, y: 6, rz: .15 }); });
    const tint = { tent: ['#e4632f', '#3a8f8a', '#5b6bbf', '#d8b04a', '#8a4b7d', '#6f8f4a'], geo: ['#e8e0d0', '#c9d6e0', '#f0c9a0', '#d8a0c0'], rv: ['#e9e4d8', '#d9d3c2'], port: ['#d8d4c8', '#7f9fb5', '#d28c5a', '#b9c48a'], yurt: ['#efe6d2', '#e8d6b8'], bus: ['#e0a02a', '#d05a7a', '#5aa3a0', '#7a5ab0'], flag: ['#ff4f7a', '#ffd23a', '#43d6c0', '#7a6bff', '#ff8a3a'] };
    const rad = { tent: 1.9, geo: 3.4, rv: 2.7, port: 3, yurt: 2.8, bus: 3.4, flag: .3 };
    const put = (n, x, z, ry, s = 1) => { kits[n].items.push([x, z, ry, s, P(tint[n])]); if (n !== 'flag') solid(x, z, rad[n] * s, n); };
    const kinds = ['tent', 'tent', 'tent', 'geo', 'rv', 'rv', 'port', 'port', 'yurt', 'bus'];
    const LC = ['#ffb648', '#ff5f8f', '#4fe0ff', '#9d7bff', '#7dffb0', '#ffe08a'];
    for (let ring = 0; ring < 5; ring++) for (let s = 0; s < 16; s++) {
      if (s === 7 && ring < 2 || s === 8 && ring < 2) continue; // Centre Camp and the keyhole
      const c0 = 2 + s * .5;
      for (let row = 0; row < 2; row++) {
        const r = 272 + ring * 34 + row * 13, arc = r * Math.PI / 12 - 15, n = Math.floor(arc / 9.5);
        for (let i = 0; i < n; i++) {
          if (rng() < .1 + ring * .05) continue;
          const c = c0 + (.5 * (i + .5 + R(-.15, .15)) / n) * (arc / (arc + 15)) + .5 * 7.5 / (arc + 15);
          if (ring === 0 && row === 0 && CAMPS.some(k => Math.abs(k.clock - c) < .1)) continue;
          const p = at(c, r + R(-1.5, 1.5)); put(P(kinds), p.x, p.z, yawTo(-p.x, -p.z) + (row ? Math.PI : 0) + R(-.15, .15), R(.85, 1.15));
          if (rng() < .22) put('flag', p.x + R(-4, 4), p.z + R(-4, 4), R(6), R(.8, 1.3));
          const lc = P(LC); if (rng() < .8) for (let q = 0; q < 3; q++) G.hex(p.x + R(-4, 4), R(1.5, 4), p.z + R(-4, 4), lc, R(.5, 1.1), .8);
        }
      }
    }
    for (let c = 2; c <= 10.01; c += .045) { const p = at(c, 263); G.hex(p.x, 3.4, p.z, '#ffc27a', 1.5, .9); }
    for (let c = 2; c <= 10; c += .5) for (let r = 290; r < 440; r += 17) { const p = at(c, r); G.hex(p.x, 3.2, p.z, '#ffd9a0', 1.1, .7); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    for (const n in kits) { const { geo, items } = kits[n], im = new THREE.InstancedMesh(geo, kitMat, items.length); items.forEach((t, i) => { m.compose(v.set(t[0], 0, t[1]), q.setFromAxisAngle(up, t[2]), sc.setScalar(t[3])); im.setMatrixAt(i, m); im.setColorAt(i, col.set(t[4])); }); im.computeBoundingSphere(); this.scene.add(im); }

    // named camps on the Esplanade
    const k = new Kit();
    for (const c of CAMPS) {
      const p = at(c.clock, 274), ry = yawTo(-p.x, -p.z), M = new THREE.Matrix4().makeRotationY(ry).setPosition(p.x, 0, p.z); c.x = p.x; c.z = p.z;
      const f = at(c.clock, 262); c.dx = f.x; c.dz = f.z;
      k.box(9, .3, 6, '#6b4a35', { m: M, y: .15 }); for (const x of [-4.2, 4.2]) k.cyl(.12, 5.6, '#7a5a40', { m: M, x, y: 2.8, z: -2.7 }, .12, 6);
      k.box(8.6, .2, 5.6, c.color, { m: M, y: 4.2, z: .4, rx: .1 }).box(8.8, .14, .14, c.color, { m: M, y: 4.55, z: -2.8, glow: 1 }).box(8.8, .14, .14, c.color, { m: M, y: 6.35, z: -2.8, glow: 1 }).box(5, 1.1, .8, '#8a5f40', { m: M, y: .8, z: -1.6 }).box(3, .8, 1.2, '#a33e55', { m: M, x: -2, y: .7, z: 1.6 }).ball(.5, c.color, { m: M, x: 3, y: .8, z: 1 }, 8);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 104; const g = cv.getContext('2d'); g.fillStyle = '#1a1024'; g.fillRect(0, 0, 512, 104); g.fillStyle = c.color; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 62; do { g.font = `${fs}px "Lilita One", sans-serif`; fs -= 2; } while (g.measureText(c.name).width > 480); g.fillText(c.name, 256, 55);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.75), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); s.position.set(p.x, 0, p.z); s.rotation.y = ry + Math.PI; s.translateY(5.45); s.translateZ(2.82); this.scene.add(s);
      solid(p.x, p.z, 4.6, c.name); for (let i = 0; i < 6; i++) { const a = at(c.clock + R(-.06, .06), 270); G.hex(a.x, 4, a.z, c.color, 2.2, .8); }
    }
    // the two loud corners
    this.stages = [2, 10].map((clock, i) => {
      const p = at(clock === 2 ? 1.82 : 10.18, 292), ry = yawTo(-p.x, -p.z), M = new THREE.Matrix4().makeRotationY(ry).setPosition(p.x, 0, p.z), c = i ? '#ff3d8b' : '#38e1ff';
      k.box(22, 1.2, 8, '#1c1824', { m: M, y: .6 }); for (const x of [-12, 12]) k.box(4, 11, 4, '#16131d', { m: M, x, y: 5.5 }).box(3, 1, .2, c, { m: M, x, y: 9.6, z: -2.05, glow: 11 }).box(3, 1, .2, c, { m: M, x, y: 6.6, z: -2.05, glow: 11 }).box(3, 1, .2, c, { m: M, x, y: 3.6, z: -2.05, glow: 11 });
      k.box(26, .6, 1, c, { m: M, y: 12, glow: 11 }); for (let j = 0; j < 9; j++) k.box(1.6, 5.5 + (j % 2) * 2, .3, j % 2 ? c : '#ffd23a', { m: M, x: (j - 4) * 2.2, y: 5, z: 2, glow: 10.6 });
      k.box(4, 1.3, 1.2, '#332a44', { m: M, y: 1.8, z: -1.5 }); solid(p.x, p.z, 11, 'the speaker stack'); return { x: p.x, z: p.z, c };
    });
    // Centre Camp
    const cc = at(6, 312), M = new THREE.Matrix4().makeTranslation(cc.x, 0, cc.z);
    k.torus(17, 1.2, '#e9e0cc', { m: M, y: 5, rx: Math.PI / 2 }).torus(8, .8, '#e9e0cc', { m: M, y: 7.5, rx: Math.PI / 2 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = Math.cos(a), z = Math.sin(a); k.cyl(.16, 5, '#7a5a40', { m: M, x: x * 17, y: 2.5, z: z * 17 }, .16, 6).rod([cc.x + x * 17, 5, cc.z + z * 17], [cc.x + x * 8, 7.5, cc.z + z * 8], .12, '#c9bfa8').cyl(.05, 8, '#ddd', { m: M, x: x * 17, y: 8, z: z * 17 }, .05, 5).box(1.6, 2.6, .05, ['#e0457b', '#ffbe3d', '#3fb8af', '#6a5acd'][i % 4], { m: M, x: x * 17 + .8, y: 10.6, z: z * 17 }); G.hex(cc.x + x * 17, 5.5, cc.z + z * 17, '#ffb648', 2.4, .9); solid(cc.x + x * 17, cc.z + z * 17, .5, 'Center Camp'); }
    k.cyl(4, 1.2, '#8a5f40', { m: M, y: .6 }, 4, 16).cyl(.3, 3, '#c9a04a', { m: M, y: 2.6 }).ball(.8, '#ffcf6a', { m: M, y: 4.4, glow: 1 }); solid(cc.x, cc.z, 4, 'the coffee line');
    // portable toilets, with their little row of lights
    this.potties = [at(3.02, 300), at(8.97, 300), at(5.02, 368), at(7.0, 334), at(1.4, 420), at(10.6, 420)].map(p => {
      const ry = yawTo(-p.x, -p.z), M = new THREE.Matrix4().makeRotationY(ry).setPosition(p.x, 0, p.z);
      for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 1.5; k.box(1.3, 2.4, 1.3, i % 3 ? '#2f78b8' : '#3f9a78', { m: M, x, y: 1.2 }).box(1, 1.9, .08, '#dfe8ee', { m: M, x, y: 1.1, z: -.66 }).box(1.4, .15, 1.4, '#eee', { m: M, x, y: 2.45 }); const v = new THREE.Vector3(x, 2.9, 0).applyMatrix4(M); G.hex(v.x, v.y, v.z, '#7dffcf', 1.6, .8); const s = new THREE.Vector3(x, 0, 0).applyMatrix4(M); solid(s.x, s.z, .9, 'an occupied porta-potty'); } return p;
    });
    this.scene.add(k.mesh());
  }

  fence() {
    const k = new Kit(), n = 5; this.fencePts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, q = FENCE / Math.cos(Math.PI / n), A = [Math.sin(a) * q, -Math.cos(a) * q], B = [Math.sin(b) * q, -Math.cos(b) * q], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      k.box(L, 1.3, .06, '#e8763a', { x: (A[0] + B[0]) / 2, y: .75, z: (A[1] + B[1]) / 2, ry: -Math.atan2(B[1] - A[1], B[0] - A[0]) });
      for (let d = 0; d < L; d += 14) { const x = lerp(A[0], B[0], d / L), z = lerp(A[1], B[1], d / L); k.box(.1, 1.8, .1, '#6f6f6f', { x, y: .9, z }); if (d % 42 === 0) this.glows.hex(x, 2.1, z, '#ff9a4a', 1.4, .7); }
      const m = (a + b) / 2; this.fencePts.push([Math.sin(m), -Math.cos(m)]);
    }
    this.scene.add(k.mesh(kitMat));
  }

  man() {
    const g = this.manG = new THREE.Group(), b = new Kit(), k = new Kit(), W = '#c79a5e', N = '#39f0d0';
    // pavilion
    for (let i = 0; i < 4; i++) b.cyl(13 - i * 2.6, 2, i % 2 ? '#a87842' : '#bb8a50', { y: 1 + i * 2 }, 13 - i * 2.6 - .7, 8);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; b.box(1.6, 1.4, .3, '#ffb648', { x: Math.sin(a) * 12.2, y: 1, z: Math.cos(a) * 12.2, ry: a, glow: .9 }); b.box(.12, .12, 9, '#ff5f8f', { x: Math.sin(a) * 8, y: 8.4, z: Math.cos(a) * 8, ry: a, rx: .6, glow: 20.9 }); }
    this.scene.add(b.mesh()); solid(0, 0, 14.5, 'the Man’s ankles');
    // the figure. This year he has brought an umbrella.
    const rod = (a, c, r) => { k.rod(a, c, r, W, { n: 5 }); const o = r + .12; k.rod([a[0], a[1], a[2] - o], [c[0], c[1], c[2] - o], .08, N, { n: 5, glow: 1 }); k.rod([a[0], a[1], a[2] + o], [c[0], c[1], c[2] + o], .08, N, { n: 5, glow: 1 }); };
    rod([-2.2, 0, 0], [-.9, 7, 0], .42); rod([2.2, 0, 0], [.9, 7, 0], .42); rod([-.9, 7, 0], [-2.3, 12, 0], .4); rod([.9, 7, 0], [2.3, 12, 0], .4); rod([-.9, 7, 0], [.9, 7, 0], .3); rod([-2.3, 12, 0], [2.3, 12, 0], .4);
    rod([-2.3, 12, 0], [-4, 8, 0], .3); rod([-4, 8, 0], [-4.3, 5, 0], .25); rod([2.3, 12, 0], [4.6, 13.2, 0], .3); rod([4.6, 13.2, 0], [5.2, 16, 0], .25); rod([0, 12, 0], [0, 13, 0], .4);
    k.cyl(1, 2.2, W, { y: 14.1 }, 1.25, 6); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.rod([Math.cos(a) * 1.05, 13.1, Math.sin(a) * 1.05], [Math.cos(a) * 1.35, 15.2, Math.sin(a) * 1.35], .07, '#ffcf5a', { glow: 1 }); }
    k.rod([5.2, 14.5, 0], [5.2, 21, 0], .12, '#ddd').cone(5.4, 2.4, '#7a2f8f', { x: 5.2, y: 20.6 }, 10); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.rod([5.2, 21.8, 0], [5.2 + Math.cos(a) * 5.4, 19.4, Math.sin(a) * 5.4], .08, '#ff5fb0', { glow: 20.9 }); }
    const f = this.manFig = k.mesh(); g.add(f); g.position.y = 8; this.scene.add(g);
    const e = new Kit(); for (let i = 0; i < 30; i++) e.box(R(2, 6), .5, .5, P(['#241712', '#ff5a1a', '#3a2018']), { x: R(-7, 7), y: R(.3, 2), z: R(-7, 7), ry: R(6), rz: R(-.5, .5), glow: rng() < .4 ? 1 : 0 });
    this.embers = e.mesh(); this.embers.position.y = 7; this.embers.visible = false; this.scene.add(this.embers);
  }

  temple() {
    const k = new Kit(), W = '#b98a58', L = '#ffd08a', g = this.templeG = new THREE.Group();
    const tier = (y, w, h, n) => { for (let s = 0; s < 4; s++) for (let i = 0; i <= n; i++) { const t = (i / n - .5) * w, a = s * Math.PI / 2; const x = Math.cos(a) * t + Math.sin(a) * w / 2, z = -Math.sin(a) * t + Math.cos(a) * w / 2; if (y < 2 && Math.abs(i - n / 2) < 1.2) continue; k.box(.35, h, .35, W, { x, y: y + h / 2, z }); if (i < n) k.box(.12, h * .8, .12, L, { x: x + Math.cos(a) * w / n / 2, y: y + h / 2, z: z - Math.sin(a) * w / n / 2, glow: .75 }); } k.cone(w * .86, 3, '#9a6d40', { y: y + h + 1.2, ry: Math.PI / 4 }, 4).box(w * 1.12, .25, w * 1.12, L, { y: y + h, glow: .5 }); };
    k.box(34, .5, 34, '#a87c4c', { y: .25 }); tier(.5, 22, 7, 14); tier(9.5, 14, 5, 9); tier(16.5, 8, 4, 6); k.cone(1.2, 7, W, { y: 25.5 }, 4).ball(.7, L, { y: 29, glow: 1 });
    for (const x of [-15, 15]) for (const z of [-15, 15]) k.box(1.8, 4, 1.8, W, { x, y: 2.5, z }).box(1.3, 2.4, 1.3, L, { x, y: 3, z, glow: .9 }).cone(1.8, 1.6, '#9a6d40', { x, y: 5.2, z, ry: Math.PI / 4 }, 4);
    const m = k.mesh(); g.add(m); g.position.set(TEMPLE.x, 0, TEMPLE.z); this.scene.add(g); solid(TEMPLE.x, TEMPLE.z, 18.5, 'the Temple');
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; this.glows.hex(TEMPLE.x + Math.cos(a) * 34, .6, TEMPLE.z + Math.sin(a) * 34, '#ffb060', 1.6, .7); }
    const e = new Kit(); for (let i = 0; i < 26; i++) e.box(R(2, 7), .4, .4, P(['#241712', '#ff7a2a', '#3a2018']), { x: R(-10, 10), y: R(.2, 1.4), z: R(-10, 10), ry: R(6), glow: rng() < .4 ? 1 : 0 });
    this.tEmbers = e.mesh(); this.tEmbers.position.copy(g.position); this.tEmbers.visible = false; this.scene.add(this.tEmbers);
  }

  setHour(h, focus) {
    this.hour = h; let i = 0; while (SKY[i + 1][0] < h) i++; const A = SKY[i], B = SKY[i + 1], t = (h - A[0]) / (B[0] - A[0]), S = this.storm, T = this.cTmp, u = this.skyU;
    const night = U.night.value = h < 12 ? 1 - smooth(4.8, 6.3, h) : smooth(18.4, 19.8, h), day = 1 - night;
    u.zen.value.lerpColors(A[1], B[1], t); u.hor.value.lerpColors(A[2], B[2], t); T[0].lerpColors(A[3], B[3], t); u.sunC.value.copy(T[0]); T[1].lerpColors(A[6], B[6], t);
    const dust = T[2].set('#c9a47c').multiplyScalar(lerp(.13, .85, day)); u.stormC.value.copy(dust); u.storm.value = S;
    this.fog.color.copy(T[1]).lerp(dust, S); this.fog.density = lerp(lerp(.0021, .0012, night), .027, S * S); fogU.value = lerp(lerp(.0012, .0008, night), .022, S * S);
    const a = (h - 6) / 12 * Math.PI; u.sun.value.set(Math.cos(a) * .8, Math.sin(a), -.5).normalize();
    const L = night > .5 ? u.moon.value : u.sun.value, D = Math.max(.16, L.y);
    this.sunL.color.copy(T[0]); this.sunL.intensity = lerp(A[4], B[4], t) * (1 - S * .7); this.hemi.intensity = lerp(A[5], B[5], t); this.hemi.color.copy(u.hor.value).lerp(T[3].set('#ffffff'), lerp(.35, .7, day)); this.hemi.groundColor.set('#a08a72').multiplyScalar(lerp(.5, .8, day));
    this.sunL.target.position.set(focus.x, 0, focus.z); this.sunL.position.set(focus.x + L.x * 80, D * 90, focus.z + L.z * 80);
    this.mtn.material.color.copy(u.hor.value).lerp(u.zen.value, .55).multiplyScalar(lerp(.62, .28, night)).lerp(dust, S);
    this.stars.amt.value = night * (1 - S); this.glows.amt.value = .08 + night * .95; this.sky.position.set(focus.x, 0, focus.z); this.mtn.position.set(focus.x * .6, 0, focus.z * .6); this.stars.points.position.set(focus.x, 0, focus.z);
  }
}
