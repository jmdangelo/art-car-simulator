// Every burner is one instanced mesh. Limbs move in the shader.
import { THREE, U, Kit, pick, rnd } from './kit.js';

export const MODE = { idle: 0, walk: 1, dance: 2, wave: 3, sit: 4, lie: 5, bike: 6, dj: 7, cone: 8, flail: 9 };
const SKIN = ['#f0c8a4', '#d9a27a', '#b87a50', '#8a5636', '#5f3a26', '#e8b48c'], OUT = ['#ff4f8a', '#ffb52e', '#3fd0c0', '#8a5bff', '#f2efe4', '#2b2735', '#ff6b3a', '#5fa0ff', '#c8e04a', '#a8324a', '#d8b48a', '#3a5a4a'], GLO = ['#38e1ff', '#ff3dbb', '#7dff6a', '#ffb52e', '#9d7bff', '#ff5a4a', '#fff27a'];

function geometry() {
  const k = new Kit(), e = (part, limb = 0, acc = 0) => ({ e: [part, limb, acc], rs: 3 }); // part 0 skin 1 outfit A 2 outfit B(glow) 3 dark
  k.cyl(.19, .56, '#fff', { y: 1.18, sz: .68, ...e(1) }, .23, 8).ball(.15, '#fff', { y: 1.66, sy: 1.15, ...e(0, 5) }, 8).cyl(.18, .16, '#fff', { y: .92, sz: .75, ...e(1) }, .19, 8).torus(.21, .025, '#fff', { y: 1.02, rx: Math.PI / 2, ...e(2) }, 6.283, 8);
  k.box(.26, .08, .05, '#fff', { y: 1.69, z: -.13, ...e(3, 5) });
  for (const s of [-1, 1]) { const l = s < 0 ? 1 : 2, a = s < 0 ? 3 : 4; k.cyl(.075, .82, '#fff', { x: s * .1, y: .48, ...e(l === 1 ? 1 : 1, l) }, .1, 6).box(.14, .1, .26, '#fff', { x: s * .1, y: .05, z: -.05, ...e(3, l) }).cyl(.045, .58, '#fff', { x: s * .27, y: 1.13, ...e(0, a) }, .06, 6).cyl(.06, .05, '#fff', { x: s * .27, y: .92, ...e(2, a) }, .06, 6); }
  // accessories
  k.cyl(.16, .34, '#fff', { y: 1.97, ...e(1, 5, 1) }, .18, 9).cyl(.29, .03, '#fff', { y: 1.8, ...e(1, 5, 1) }, .29, 10).cyl(.175, .06, '#fff', { y: 1.86, ...e(2, 5, 1) }, .175, 9);
  for (const s of [-1, 1]) k.ball(.06, '#fff', { x: s * .08, y: 2, sy: 3.4, rz: -s * .15, ...e(1, 5, 2) }, 6).ball(.035, '#fff', { x: s * .08, y: 2, z: -.04, sy: 3.6, rz: -s * .15, ...e(2, 5, 2) }, 6);
  k.cyl(.42, .03, '#fff', { y: 1.8, ...e(1, 5, 3) }, .42, 12).cone(.17, .24, '#fff', { y: 1.92, ...e(1, 5, 3) }, 9);
  for (let i = -3; i < 4; i++) k.cone(.05, .24, '#fff', { y: 1.9 - Math.abs(i) * .025, z: i * .05, rx: i * .28, ...e(2, 5, 8) }, 5);
  k.cyl(.36, .95, '#fff', { y: 1.02, sz: .85, ...e(1, 0, 5) }, .25, 9).torus(.2, .1, '#fff', { y: 1.47, rx: Math.PI / 2, ...e(2, 0, 5) }, 6.283, 8);
  k.cyl(.5, .16, '#fff', { y: .92, ...e(2, 0, 6) }, .2, 12);
  for (const s of [-1, 1]) k.cone(.3, .8, '#fff', { x: s * .42, y: 1.45, z: .16, sx: 1, sz: .1, rz: s * 2.1, ...e(2, 0, 7) }, 5).cone(.2, .55, '#fff', { x: s * .34, y: 1.08, z: .16, sz: .1, rz: s * 1.1, ...e(2, 0, 7) }, 5);
  k.cone(.19, .55, '#fff', { y: 1.98, ...e(4, 5, 9) }, 9).cyl(.14, .08, '#fff', { y: 1.92, ...e(2, 5, 9) }, .115, 9);
  k.cyl(.02, .85, '#fff', { x: .27, y: .7, ...e(3, 4, 4) }, .02, 4).cone(.55, .22, '#fff', { x: .27, y: .3, rx: Math.PI, ...e(2, 4, 4) }, 9);
  // bicycle
  const b = e(3, 0, 20), g = e(2, 0, 20); for (const z of [-.6, .6]) k.torus(.36, .028, '#fff', { y: .36, z, ry: Math.PI / 2, ...g }, 6.283, 11); k.rod([0, .36, .6], [0, .85, .15], .03, '#fff', b).rod([0, .85, .15], [0, .85, -.4], .03, '#fff', b).rod([0, .36, -.6], [0, 1.02, -.45], .03, '#fff', b).rod([-.28, 1.05, -.42], [.28, 1.05, -.42], .025, '#fff', b).rod([0, .36, 0], [0, .85, .15], .03, '#fff', b);
  return k.geometry(true);
}

export class People {
  constructor(scene, n) {
    this.n = n; this.list = [];
    const g = geometry(); g.deleteAttribute('color'); g.deleteAttribute('glow');
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.S = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    for (const a of [this.A, this.B, this.S]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.setAttribute('iS', this.S);
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = s => {
      s.uniforms.uTime = U.time; s.uniforms.uBeat = U.beat; s.uniforms.uNight = U.night;
      s.vertexShader = `attribute vec3 ext; attribute vec4 iA,iB,iS; uniform float uTime,uBeat; varying vec3 vCol; varying float vG;
        void rx(inout vec3 p,float a,vec3 o){ p-=o; float c=cos(a),s=sin(a); p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); p+=o; }
        void rz(inout vec3 p,float a,vec3 o){ p-=o; float c=cos(a),s=sin(a); p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); p+=o; }\n` + s.vertexShader.replace('#include <begin_vertex>', `
        vec3 p=position; int part=int(ext.x+.5),limb=int(ext.y+.5),acc=int(ext.z+.5),ia=int(iA.w+.5),m=int(iB.w+.5); float ph=iS.w,t=uTime+ph*7.;
        vCol=part==0?iS.rgb:part==1?iA.rgb:part==2?iB.rgb:part==4?vec3(1.,.2,.02):vec3(.03,.025,.04); vG=part==2?1.:0.;
        bool show=acc==0||(acc==20?m==6:acc==ia);
        float sd=(limb==1||limb==3)?-1.:1.; vec3 hip=vec3(sd*.1,.9,0.),sh=vec3(sd*.25,1.42,0.);
        float leg=0.,arm=.12,side=.12,by=0.,tw=0.,hd=0.;
        if(m==1){ float w=sin(t*8.5); leg=w*sd*.65; arm=-w*sd*.6; by=abs(w)*.05; }
        else if(m==2){ float b=uBeat,w=sin(t*3.1+ph*20.); by=b*.16; leg=sd*w*.35*b+b*.2; arm=1.5+1.1*sin(t*4.+sd*1.3+ph*9.); side=.35+.3*b; tw=w*.5; hd=b*.35; }
        else if(m==3){ arm=2.75; side=.3+.35*sin(t*9.+sd); by=abs(sin(t*6.))*.12; }
        else if(m==4){ leg=1.45; arm=.5+.12*sin(t); hd=.12*sin(t*.7); }
        else if(m==5){ side=.5+.05*sin(t); arm=-.3+.2*sin(ph*30.); leg=.12*sd*sin(ph*50.); }
        else if(m==6){ leg=.75+.5*sin(t*7.)*sd; arm=1.15; by=.12; }
        else if(m==7){ by=uBeat*.1; hd=uBeat*.4; if(sd>0.){arm=2.5+.4*uBeat;side=.25;}else{arm=1.05+.1*sin(t*5.);} }
        else if(m==8){ if(sd>0.){arm=1.75;side=.05;} else arm=.2; hd=-.1; }
        else if(m==9){ arm=2.+sin(t*15.+sd*2.)*.8; side=.6; leg=sin(t*13.+sd)*.7; }
        else { arm=.1+.06*sin(t); hd=.1*sin(t*.6); tw=.15*sin(t*.5); }
        if(limb==1||limb==2) rx(p,leg,hip);
        else { if(limb==3||limb==4){ rx(p,arm,sh); rz(p,sd*side,sh); } if(limb==5) rx(p,-hd,vec3(0.,1.5,0.)); float c=cos(tw),s=sin(tw); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); }
        p.y+=by; if(!show)p=vec3(0.); vec3 transformed=p;`);
      s.fragmentShader = 'varying vec3 vCol; varying float vG; uniform float uNight;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vCol;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vCol*(vG*(.25+uNight*.95)+.05*uNight);');
    };
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.castShadow = false; scene.add(this.mesh); this.M = this.mesh.instanceMatrix.array; this.c = new THREE.Color();
  }
  make(o = {}) { const p = { x: 0, y: 0, z: 0, yaw: rnd(6.28), mode: 0, s: rnd(1.02, 1.22), ph: Math.random(), acc: Math.floor(rnd(10)), a: pick(OUT), b: pick(GLO), skin: pick(SKIN), ...o, i: this.list.length }; this.list.push(p); this.paint(p); return p; }
  paint(p) { const c = this.c, i = p.i * 4; c.set(p.a); this.A.array.set([c.r, c.g, c.b, p.acc], i); c.set(p.b); this.B.array.set([c.r, c.g, c.b, p.mode], i); p.rgb = [c.r, c.g, c.b]; c.set(p.skin); this.S.array.set([c.r, c.g, c.b, p.ph], i); this.A.needsUpdate = this.S.needsUpdate = true; }
  flush() {
    const M = this.M; for (const p of this.list) { const o = p.i * 16, s = p.hide ? 0 : p.s; this.B.array[p.i * 4 + 3] = p.mode; if (p.m) { for (let j = 0; j < 16; j++) M[o + j] = p.m.elements[j]; continue; } const c = Math.cos(p.yaw) * s, n = Math.sin(p.yaw) * s; M[o] = c; M[o + 1] = 0; M[o + 2] = -n; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = n; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0; M[o + 12] = p.x; M[o + 13] = p.y; M[o + 14] = p.z; M[o + 15] = 1; }
    this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true; this.B.needsUpdate = true;
  }
}
