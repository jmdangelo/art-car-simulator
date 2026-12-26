// Stuck Together: an art car simulator.
import { THREE, U, Kit, rnd, pick, clamp, lerp, damp, smooth, wrap, at, yawTo } from './kit.js';
import { World, hits, FENCE, TEMPLE } from './world.js';
import { BODIES } from './bodies.js';
import { Car, DEFAULTS, PARTS, moopMesh } from './car.js';
import { Art, Traffic } from './art.js';
import { FX, swirlGeometry, coneKit } from './fx.js';
import { Crowd } from './crowd.js';
import { MODE } from './people.js';
import { AudioEngine } from './audio.js';
import { UI, $ } from './ui.js';
import { CAMPS, RIDERS, THANKS, GIFTS, ORDERS, FLAVORS, DJS, ART, MOOP, TIPS } from './content.js';

const KEY = 'stuck-together-1', DAYS = ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday'];
const fresh = () => ({ cfg: { ...DEFAULTS }, djs: {}, art: [], gifts: [], kazoo: false, year: 1, vibes: 0, stats: { cones: 0, toppled: 0, riders: 0, stuck: 0, moop: 0, drops: 0 } });
let save = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) save = { ...save, ...s, cfg: { ...DEFAULTS, ...s.cfg }, stats: { ...save.stats, ...s.stats } }; } catch { }

const phone = matchMedia('(pointer:coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 4000);
let dpr = Math.min(devicePixelRatio || 1, phone ? 2 : 1.75);
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 70 : 54; camera.updateProjectionMatrix(); U.px.value = h * dpr / (2 * Math.tan(camera.fov * Math.PI / 360)); }
addEventListener('resize', resize); resize();

// ---- the game state everything else reads
const start = at(6, 205);
const G = window.__game = {
  THREE, scene, renderer, camera, save, t: 0, day: 0, hour: 18.75, playing: false,
  car: { x: start.x, z: start.z, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, v: 0, spin: 0, still: 0, acc: 0, lat: 0 },
  input: { x: 0, y: 0, go: false, cone: false, fire: false }, dj: null, hype: 0, dropT: 0, quiet: false, riders: [], burn: null, gather: null, serving: null, storm: 0, stormT: 95, track: null, muted: false, air: 0,
  persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } },
  has: k => k === 'kazoo' ? save.kazoo : !!save.djs[k]?.gift,
  bodyLock(k) { const n = BODIES[k]?.need; if (!n) return null; const have = n[0] === 'art' ? save.art.length : save.stats[n[0]]; return have >= n[1] ? null : `${n[2]} to unlock. You’re at ${have}.`; },
  pickBody(k) { save.cfg.body = k; Object.assign(save.cfg, BODIES[k].colors); if (k !== 'bottle' && save.cfg.name === DEFAULTS.name) save.cfg.name = { snail: 'STICKLER', tin: 'PACKED', sandwich: 'LUNCH', banana: 'RIPE', piano: 'FORTE' }[k]; else if (k === 'bottle' && ['STICKLER', 'PACKED', 'LUNCH', 'RIPE', 'FORTE'].includes(save.cfg.name)) save.cfg.name = DEFAULTS.name; else if (['STICKLER', 'PACKED', 'LUNCH', 'RIPE', 'FORTE'].includes(save.cfg.name)) save.cfg.name = { snail: 'STICKLER', tin: 'PACKED', sandwich: 'LUNCH', banana: 'RIPE', piano: 'FORTE' }[k]; G.rebuild(); fx.sparkle(car.x, 4, car.z, '#fff27a', 40); audio.squelch(); audio.jingle(); },
  shuffle() { for (const p of PARTS) { if (p.key === 'body') continue; const o = pick(p.opts.filter(q => p.type === 'color' || !q[2] || G.has(q[2]))); save.cfg[p.key] = p.type === 'color' ? o : o[0]; } G.rebuild(); audio.horn(save.cfg.horn); },
  addr(o) { let c = o.clock ?? ((Math.atan2(o.x, -o.z) / 6.28318 * 12) + 12) % 12; let h = Math.floor(c), m = Math.round((c - h) * 4) * 15; if (m === 60) { m = 0; h++; } h = ((h + 11) % 12) + 1; const r = o.r ?? Math.hypot(o.x, o.z); return `${h}:${String(m).padStart(2, '0')}, ${r > 430 ? 'deep playa' : r > 255 ? 'in the city' : 'open playa'}`; },
  clockText() { const h = G.hour, k = h < 4.8 ? 'late' : h < 7 ? 'sunrise' : h < 11 ? 'morning' : h < 15.5 ? 'too hot' : h < 18 ? 'golden hour' : h < 19.7 ? 'dusk' : h < 23 ? 'night' : 'late'; return `${DAYS[G.day]}, ${k}`; },
};
const { car, input } = G; const audio = G.audio = new AudioEngine();
const world = G.world = new World(scene), art = G.artw = new Art(scene), traffic = G.traffic = new Traffic(scene), fx = G.fx = new FX(scene, phone), rig = G.rig = new Car(scene);
const ui = G.ui = new UI(G), crowd = G.crowd = new Crowd(G, phone ? 120 : 160);
fx.onBoom = () => audio.boomFar();
G.rebuild = () => { rig.extraPoof = G.has('grandma'); rig.build(save.cfg); }; G.resetCar = () => { save.cfg = { ...DEFAULTS }; G.rebuild(); };
await Promise.race([Promise.all([document.fonts.load('60px "Lilita One"'), document.fonts.load('800 16px Nunito')]).catch(() => { }), new Promise(r => setTimeout(r, 2500))]);
G.rebuild();

const fireLight = new THREE.PointLight('#ff8a3a', 0, 260, 1.1), carLight = new THREE.PointLight('#ffffff', 0, 26, 1.6); scene.add(fireLight, carLight);
const vibe = (n, x) => { save.vibes += n; };
const gift = () => { const left = GIFTS.filter(g => !save.gifts.includes(g)), g = left.length ? pick(left) : pick(GIFTS); if (left.length) save.gifts.push(g); return g; };

// ---- the DJs, waiting around the playa
const goose = (() => { const k = new Kit().ball(.55, '#ffffff', { y: .75, sz: 1.5 }, 12).rod([0, .9, -.6], [0, 1.75, -.75], .14, '#ffffff', { n: 8 }).ball(.2, '#ffffff', { y: 1.8, z: -.8 }, 9).cone(.1, .34, '#ff8a1a', { y: 1.77, z: -1.05, rx: -1.57 }, 6).cone(.3, .6, '#ffffff', { y: .95, z: .85, rx: 2 }, 6).ball(.04, '#111', { x: .15, y: 1.86, z: -.9 }, 5).ball(.04, '#111', { x: -.15, y: 1.86, z: -.9 }, 5).torus(.17, .03, '#38e1ff', { y: 1.35, z: -.7, rx: 1.3, glow: 1 }, 6.283, 10); for (const s of [-1, 1]) k.rod([s * .2, 0, 0], [s * .2, .5, .05], .05, '#ff8a1a').box(.22, .05, .35, '#ff8a1a', { x: s * .2, y: .03, z: -.1 }); const m = k.mesh(); m.scale.setScalar(1.25); scene.add(m); return m; })();
const djs = G.djs = DJS.map(d => { const p = at(d.clock, d.r), o = Object.assign(d, { x: p.x, z: p.z }); if (d.id !== 'goose') { o.p = crowd.p.make({ x: p.x, z: p.z, acc: d.hat, a: d.a, b: d.b, s: 1.3 }); if (d.id === 'grandma') { o.p.skin = '#e8c0a0'; crowd.p.paint(o.p); } } return o; });
const need = { carl: () => true, grandma: () => G.run.cones >= 3, moth: () => U.night.value > .6, porta: () => crowd.count >= 4, lasagna: () => G.run.jumps > 0, baroness: () => traffic.convoy > 0, kevin: () => G.hour > 4.4 && G.hour < 8, bike: () => rig.stuck.some(m => m.name.includes('bike')) || G.run.bike, goose: () => G.run.honks >= 8 };
G.run = { cones: 0, jumps: 0, honks: 0, bike: false }; // what you've done this session, for the DJs' demands
if (save.djs.lasagna?.crew) G.run.jumps = 1;

function meet(d) {
  const s = save.djs[d.id] ||= {}, ok = need[d.id](), first = !s.met; s.met = true; audio.jingle();
  if (ok && d.ready && !first || ok && d.id === 'carl' || ok && d.ready) ui.talk(d.name, (first && d.id !== 'carl' ? d.hello[0] + ' ' : '') + (d.ready || d.hello.join(' ')), [['Climb aboard', () => { s.crew = true; G.board(d); }], ['Not now', () => { d.snooze = G.t + 12; }, 'no']]);
  else ui.talk(d.name, first ? d.hello.join(' ') : d.hello[d.hello.length - 1], [[d.need ? `Okay: ${d.need.toLowerCase()}` : 'Okay', () => { d.snooze = G.t + 14; }]]);
  G.persist();
}
G.board = d => {
  if (G.dj && G.dj !== d) ui.toast(`${G.dj.name} climbs down.`); G.dj = d; G.hype = 0; audio.buildEnd(); audio.play(d ? d.id : 'neighbors'); $('#hype').classList.toggle('on', !!d);
  if (d) { $('#djname').textContent = `${d.name}, ${d.genre}`; const p = crowd.dj; if (d.p) { Object.assign(p, { a: d.a, b: d.b, skin: d.p.skin, acc: d.hat }); crowd.p.paint(p); } ui.toast(`${d.name} is on the decks`, true); audio.cheer(); if (!G.taught) { G.taught = 1; setTimeout(() => ui.toast('Hold the pink button to build. Let go to drop it.'), 4500); } }
};
function hypeUp(n) { if (!G.dj) return; const was = G.hype; G.hype = clamp(G.hype + n, 0, 100); const d = G.dj, s = save.djs[d.id] ||= {}; if (G.hype >= 100 && was < 100 && !s.gift) { s.gift = true; s.crew = true; vibe(50); audio.cheer(1.5); audio.jingle(); for (let i = 0; i < 6; i++) setTimeout(() => fx.rocket(car.x + rnd(-30, 30), car.z + rnd(-30, 30)), i * 260); const map = { disco: ['topper', 'disco'], moon: ['topper', 'moon'], crown: ['topper', 'crown'], zebra: ['wrap', 'zebra'], flames: ['wrap', 'flames'], sunrise: ['wrap', 'sunrise'], streamers: ['streamers', 'on'], goosehorn: ['horn', 'goose'] }[d.gift]; ui.talk(d.name, `“I’ve never felt this way about a glue bottle.” They give you ${d.giftText}`, [['Bolt it on', () => { if (map) save.cfg[map[0]] = map[1]; G.rebuild(); }], ['Save it for later', () => G.rebuild(), 'no']]); G.persist(); } }
function drop() { const b = audio.buildEnd(); if (!b) return; }
function dropped(b) { G.dropT = 2.4; G.lastBuild = b; save.stats.drops++; vibe(5); $('#flash').style.opacity = .55; poofAll(1.6); audio.cheer(1.2); hypeUp(6 + Math.min(16, b * 1.1) + crowd.near * .12); rig.sv += 3.5; if (Math.random() < .5) ui.toast(pick(G.dj.drop), true); }

// ---- riders
function spawnRider() {
  if (G.riders.length >= 2 || G.gather) return; const seated = crowd.seats.filter(p => p?.rider).map(p => p.rider.to); const opts = RIDERS.filter(r => !seated.includes(r[0]) && !G.riders.some(q => q.rider.to === r[0])), r = pick(opts), p = crowd.free.find(q => q.state === 'walk' && !q.want && Math.hypot(q.x - car.x, q.z - car.z) > 45); if (!p) return;
  for (let i = 0; i < 20; i++) { const a = rnd(6.283), d = rnd(70, 170), x = car.x + Math.sin(a) * d, z = car.z + Math.cos(a) * d, q = Math.hypot(x, z); if (q < 45 || q > 250 && (z > 40 || q > 520) || hits(x, z, 4).length || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 60) continue; p.x = x; p.z = z; p.state = 'wait'; p.bike = false; p.rider = { to: r[0], say: r[1] }; crowd.free.splice(crowd.free.indexOf(p), 1); G.riders.push(p); return; }
}
function dest(id) { if (id === 'temple') return { x: TEMPLE.x, z: TEMPLE.z, r: 42, name: 'the Temple' }; if (id === 'man') return { x: 0, z: 0, r: 34, name: 'the Man' }; if (id === 'fence') return { x: 0, z: -FENCE + 12, r: 30, name: 'the trash fence' }; if (id.startsWith('camp:')) { const c = CAMPS.find(q => q.name === id.slice(5)); return { x: c.dx, z: c.dz, r: 17, name: c.name.toLowerCase().replace(/(^|\s)\S/g, m => m.toUpperCase()) }; } const a = art.items[id]; return { x: a.x, z: a.z, r: 24, name: a.name }; }
function pickUp(p) { ui.talk(p.name, p.rider.say, [['Hop in the puddle', () => { if (!crowd.seat(p)) { const q = crowd.seats.find(s => s && !s.rider); if (q) { crowd.leave(q, car.x + 6, car.z + 4); crowd.seat(p); } else return ui.toast('The puddle is entirely passengers with plans.'); } G.riders.splice(G.riders.indexOf(p), 1); G.track = null; audio.ding(5); ui.toast(`To ${dest(p.rider.to).name}`, true); }], ['Sorry, full of glue', () => { p.snooze = G.t + 15; }, 'no']]); }
function dropOff(p, d) { const s = Math.random() < .5 ? 1 : -1; const at = rig.world(s * 5, 0, 1); crowd.leave(p, at.x, at.z); p.rider = null; save.stats.riders++; vibe(20); audio.jingle(); fx.sparkle(at.x, 2, at.z, '#ffe27a', 24); const g = gift(); ui.talk(p.name, `“${pick(THANKS)}” They press something into your hand: ${g}.`, [['Treasure it', null]]); G.persist(); }

// ---- people stick to the car
G.bump = p => { const c = car, side = rnd() < .5; if (p.snoozeB > G.t) return; if (crowd.seat(p)) { save.stats.stuck++; vibe(3); audio.squelch(); audio.boing(); fx.splat(p.x, 1.4, p.z); if (save.stats.stuck <= 1 || Math.random() < .55) ui.toast(pick([`${p.name} is stuck to the car now. ${p.name} is fine with this.`, `${p.name} has joined the puddle, involuntarily, happily.`, `The glue got ${p.name}. The glue gets everyone.`])); } else { const a = Math.atan2(p.x - c.x, p.z - c.z); p.state = 'fly'; p.vy = 9; p.vx = Math.sin(a) * 9 + c.vx * .5; p.vz = Math.cos(a) * 9 + c.vz * .5; p.y = .1; p.snoozeB = G.t + 4; audio.boing(); ui.toast('The puddle’s full. They bounced.'); } };

// ---- sticky trash
const moops = Array.from({ length: 24 }, (_, i) => { const m = MOOP[i % MOOP.length], o = { name: m[0], color: m[1] }; o.mesh = moopMesh(o); o.mesh.scale.setScalar(1.25); scene.add(o.mesh); putMoop(o, true); return o; });
function putMoop(o, any) { for (let i = 0; i < 20; i++) { const p = at(rnd(12), rnd(40, 245)); if (Math.random() < .4) Object.assign(p, at(rnd(10.3, 13.7), rnd(240, 590))); if (hits(p.x, p.z, 3).length || !any && Math.hypot(p.x - car.x, p.z - car.z) < 120) continue; o.x = p.x; o.z = p.z; break; } o.mesh.position.set(o.x, 0, o.z); o.mesh.rotation.set(0, rnd(6), rnd(-.3, .3)); }
{ const p = at(.42, 545), b = { name: 'a bike with records in the basket', color: '#e8ff4a', big: true, bike: true, x: p.x, z: p.z }; b.mesh = moopMesh(b); b.mesh.position.set(p.x, .3, p.z); b.mesh.rotation.z = 1.3; b.mesh.scale.setScalar(1.4); scene.add(b.mesh); moops.push(b); G.bike = b; }

// ---- dust devils
const devils = [0, 1, 2].map(() => ({ x: rnd(-200, 200), z: rnd(-450, -60), a: rnd(6) }));

// ---- soft serve
const cone = new THREE.Group(); cone.add(coneKit().mesh()); cone.visible = false; scene.add(cone); const swirls = {}; for (const f of FLAVORS) { const m = new THREE.Mesh(swirlGeometry(f.a, f.b), new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, emissive: f.a, emissiveIntensity: .16 })); m.visible = false; cone.add(m); swirls[f.id] = m; }
const stream = new THREE.Mesh(new THREE.CylinderGeometry(.11, .13, 1, 10), new THREE.MeshPhongMaterial({ color: '#fffaf0', emissive: '#fffaf0', emissiveIntensity: .2 })); stream.visible = false; scene.add(stream);
const ZONE = { tiny: [.13, .3], normal: [.42, .62], tall: [.8, .98] };
G.out = () => { const d = rig.front ? -1 : 1, s = Math.sin(car.yaw) * d, c = Math.cos(car.yaw) * d; return { x: rig.tip.x, z: rig.tip.z, dx: s, dz: c }; };
function serve() { if (!crowd.queue.length) return ui.toast('Nobody wants a cone out here. Try nearer to people.'); G.serving = { h: 0, pour: false, streak: 0 }; ui.serveUI(true); nextOrder(); }
function nextOrder() { const s = G.serving; if (!s) return; Object.assign(s, { h: 0, pour: false, fall: 0, done: false, flav: s.flav || 'glue' }); s.who = null; s.order = pick(ORDERS); s.want = pick(FLAVORS); setFlavor(s.flav); $('#order').innerHTML = 'Next!'; $('#pour').textContent = 'Hold to pour'; const z = ZONE[s.order[0]]; $('#mzone').style.bottom = z[0] * 100 + '%'; $('#mzone').style.height = (z[1] - z[0]) * 100 + '%'; }
function setFlavor(id) { const s = G.serving; s.flav = id; for (const b of $('#flav').children) b.classList.toggle('on', b.dataset.f === id); for (const k in swirls) swirls[k].visible = k === id; const f = FLAVORS.find(q => q.id === id); stream.material.color.set(f.a); stream.material.emissive.set(f.a); }
function endServe() { G.serving = null; ui.serveUI(false); cone.visible = stream.visible = false; for (const q of crowd.queue) { q.state = 'walk'; q.t = 2; } crowd.queue = []; car.still = -6; G.persist(); }
function finishCone(res) {
  const s = G.serving, p = s.who; s.done = true; s.pour = false; const z = ZONE[s.order[0]]; let line; const right = s.flav === s.want.id;
  if (res === 'fall') { save.stats.toppled++; s.fall = .01; s.streak = 0; audio.splat(); line = pick(['It’s on the ground. They’re looking at it with real love.', 'Too tall. It has chosen the earth.', 'It fell on their shoes. They say the shoes are better now.']); }
  else { const over = s.h > z[1]; save.stats.cones++; G.run.cones++; s.streak = over || !right ? 0 : s.streak + 1; vibe(over || !right ? 4 : 10 + s.streak * 2); audio.ding(over ? 0 : Math.min(12, s.streak * 2)); fx.sparkle(cone.position.x, cone.position.y + .5, cone.position.z, over ? '#ffffff' : '#ffe27a', over ? 6 : 22); line = !right ? `“This isn’t ${s.want.name}. This is better. This is a mistake I’ll keep.”` : over ? '“That’s more than I asked for. I respect it.”' : s.streak > 2 ? `${s.streak} perfect in a row. Somebody is painting you.` : pick(['“Oh. Oh, that’s the one.”', '“I’m going to tell my therapist about this.”', '“It’s so smooth I forgot my address.”', '“No notes.”']); if (p) p.cheer = 2.2; }
  $('#order').innerHTML = `<b></b> <span></span>`; $('#order b').textContent = p ? p.name : ''; $('#order span').textContent = line;
  setTimeout(() => { if (!G.serving) return; if (p) { p.state = 'walk'; p.want = false; p.t = 0; crowd.aim(p); const i = crowd.queue.indexOf(p); if (i >= 0) crowd.queue.splice(i, 1); } nextOrder(); }, 1900);
}
function updateServe(dt) {
  const s = G.serving, o = G.out(), p = crowd.queue[0]; if (!s.who && p && p.there) { s.who = p; $('#order').innerHTML = '<b></b> <span></span><em></em>'; $('#order b').textContent = p.name + ':'; $('#order span').textContent = `“${s.order[1]}”`; $('#order em').textContent = `Flavor: ${s.want.name}`; audio.tone('triangle', 660, 880, .12, .2); } if (!crowd.queue.length && !s.who) { s.idle = (s.idle || 0) + dt; if (s.idle > 5) { ui.toast('That’s everyone. For now.'); endServe(); return; } } else s.idle = 0;
  if (s.pour && !s.done && s.who) { s.h += dt * (.2 + s.h * .3); if (Math.random() < dt * 9) audio.tone('sine', 90 + s.h * 160, 70 + s.h * 160, .1, .16); if (s.h > 1.04) finishCone('fall'); }
  const H = s.h * 1.45, tip = rig.tip, y = tip.y - .28 - H; if (s.done && s.fall) s.fall += dt; const f = s.fall ? Math.min(1.7, s.fall * s.fall * 5) : 0;
  cone.visible = !!s.who; cone.position.set(tip.x + o.dx * .12, Math.max(s.done && !s.fall ? 1.55 : .5, s.done && !s.fall ? 1.6 : y), tip.z + o.dz * .12); if (s.done && !s.fall) cone.position.x += o.dx * .5, cone.position.z += o.dz * .5;
  const m = swirls[s.flav], g = m.geometry, seg = g.userData.seg; g.setDrawRange(0, Math.floor(clamp(s.h) * g.userData.n) * seg); const w = Math.max(0, s.h - .6) * .22; m.rotation.set(Math.sin(G.t * 5) * w + f, G.t * (s.pour ? 0 : .4), Math.cos(G.t * 4.3) * w); m.position.y = -f * .5;
  stream.visible = s.pour && !s.done && !!s.who; if (stream.visible) { const b = cone.position.y + H, L = Math.max(.05, tip.y - b); stream.scale.set(1, L, 1); stream.position.set(tip.x + o.dx * .1, b + L / 2, tip.z + o.dz * .1); } $('#mfill').style.height = clamp(s.h) * 100 + '%';
}
$('#flav').onclick = e => { const b = e.target.closest('button'); if (b && G.serving && G.serving.h < .02) { setFlavor(b.dataset.f); audio.tone('sine', 500, 650, .07, .15); } };
$('#done').onclick = endServe;

// ---- actions
let poofCd = 0, coneCd = 0;
function poofAll(big = 1) { for (const [i, p] of rig.poofs.entries()) fx.poof(rig.world(...p), 1, big); G.flare = 1.1 * big; audio.poof(); }
function fire() { if (poofCd > 0) return; poofCd = .42; poofAll(); if (G.dj) hypeUp(audio.beat > .55 ? 1.6 : .25); }
function honk() {
  audio.horn(save.cfg.horn); rig.sv += 1.2; for (const p of crowd.free) if (Math.hypot(p.x - car.x, p.z - car.z) < 26 && Math.random() < .5 && p.state === 'walk') p.cheer = 1.2;
  for (const c of traffic.cars) if (Math.hypot(c.x - car.x, c.z - car.z) < 48 && !c.follow) { c.follow = true; c.hop = 1.6; setTimeout(() => audio.tone('sawtooth', 260 - traffic.cars.indexOf(c) * 32, 250, .4, .2, { lp: 1200 }), 420); ui.toast(`${c.name}, ${c.what}, is following you now`, true); }
  for (const id of ['hat', 'eye', 'hands', 'fork', 'sock']) { const a = art.items[id]; if (Math.hypot(a.x - car.x, a.z - car.z) < 62) { a.poke = 4; if (id === 'hat') { audio.boing(); ui.toast('The hat accepts your honk.'); } if (id === 'fork') audio.tone('sine', 220, 220, 3, .4, { wet: 1 }); } }
  const g = DJS.find(d => d.id === 'goose'); if (G.dj !== g && Math.hypot(g.x - car.x, g.z - car.z) < 45) { G.run.honks++; g.hop = .5; setTimeout(() => audio.goose(audio.now + .02, .4), 300); if (G.run.honks < 8 && G.run.honks % 2 === 0) ui.toast(['Honk.', 'HONK.', 'Honk honk honk.'][G.run.honks / 2 % 3]); }
}
function launch() {
  if (coneCd > 0 || G.serving) return; coneCd = .3; rig.sv += 1; const p = crowd.nearest(car.x, car.z, 60, q => q.state !== 'queue' && !(q.cheer > 0) && !q.inc), from = rig.tip.clone();
  if (p) { p.inc = true; const lead = { x: p.x, z: p.z, y: 1.6 }; if (fx.shoot(from, lead, pos => { p.inc = false; const hit = Math.hypot(p.x - pos.x, p.z - pos.z) < 4.5; if (!hit) { fx.splat(pos.x, .3, pos.z); fx.blob(pos.x, pos.z, .5); audio.splat(); return; } const w = p.want; p.want = false; p.cheer = 2.4; save.stats.cones++; G.run.cones++; vibe(w ? 5 : 2); audio.ding(w ? 7 : 2); fx.sparkle(p.x, 2, p.z); if (Math.random() < .12) ui.toast(pick([`${p.name} caught it with their mouth.`, `${p.name}: “It came from the SKY.”`, 'Direct hit. Everyone’s thrilled.', `${p.name} was not expecting dairy.`])); hypeUp(.6); setTimeout(() => { p.want = Math.random() < .15; }, 30000); })) audio.blorp(); else p.inc = false; }
  else { const a = rnd(6.283), to = { x: car.x + Math.sin(a) * 25, z: car.z + Math.cos(a) * 25 }; const e = art.items.eye; if (Math.hypot(e.x - car.x, e.z - car.z) < 70) Object.assign(to, { x: e.x, z: e.z, y: 7 }); if (fx.shoot(from, to, pos => { fx.splat(pos.x, pos.y + .3, pos.z, '#fff8ea', 22); audio.splat(); if (to.y) { e.poke = 2; ui.toast('Right in the Eye. It has made a note.'); } else fx.blob(pos.x, pos.z, .7); })) audio.blorp(); }
}
let camMode = 0; const CAMS = ['Chase', 'From the puddle', 'Bumper', 'Postcard'];
function nextCam() { camMode = (camMode + 1) % 4; orbit.y = orbit.p = 0; document.body.classList.toggle('photo', camMode === 3); ui.toast(CAMS[camMode]); }
G.mute = () => { G.muted = !G.muted; if (audio.on) audio.master.gain.value = G.muted ? 0 : .78; };
G.nap = to => { const f = $('#flash'); f.style.background = '#0a0716'; G.napT = 1.3; setTimeout(() => { if (to === 'burn') { G.day = 4; G.hour = 20.4; if (G.burned) { G.day = 5; G.hour = 19.6; } const p = at(6, 62); Object.assign(car, { x: p.x, z: p.z, vx: 0, vz: 0, v: 0, yaw: 0 }); } else { to = +to; if (to <= G.hour) nextDay(); G.hour = to; } camSnap = true; ui.toast(`${G.clockText()}. ${pick(['Somebody drew on you.', 'You slept on a tambourine.', 'You dreamed of taxes.', 'You wake up in a different hat.'])}`); }, 650); };

// ---- one button that means whatever's in front of you
let act = null;
function context() {
  act = null; if (!G.playing || ui.talking || G.serving || ui.open || G.napT > 0) return; const slow = Math.abs(car.v) < 5;
  if (slow) for (const d of djs) if (G.dj !== d && !save.djs[d.id]?.crew && !(d.snooze > G.t) && Math.hypot(d.x - car.x, d.z - car.z) < 13) return act = [`Talk to ${save.djs[d.id]?.met ? d.name : d.id === 'goose' ? 'the goose' : 'the DJ'}`, () => meet(d)];
  if (slow) for (const p of G.riders) if (!(p.snooze > G.t) && Math.hypot(p.x - car.x, p.z - car.z) < 13) return act = [`Pick up ${p.name}`, () => pickUp(p)];
  if (slow) for (const c of CAMPS) if (Math.hypot(c.dx - car.x, c.dz - car.z) < 15 && !(c.snooze > G.t)) return act = [c.verb, () => camp(c)];
  if (car.still > .9 && crowd.queue.length) return act = ['Serve soft serve', serve];
}
function camp(c) { c.snooze = G.t + 5; let s = pick(c.says); if (c.act === 'moop') { const n = rig.clearStuck(); if (n) { G.run.bike ||= false; vibe(n * 3); s = `They peel ${n} ${n === 1 ? 'thing' : 'things'} off the car. ` + s; } else s = 'You have nothing stuck to you. They look at you with pity.'; } if (c.act === 'dust') for (let i = 0; i < 60; i++) fx.dust.emit(car.x + rnd(-4, 4), rnd(1, 6), car.z + rnd(-4, 4), { life: rnd(1, 3), s0: 1, s1: 5, color: '#d9bd95', a: .6, vy: .5 }); if (c.act === 'kazoo' && !save.kazoo) { save.kazoo = true; save.cfg.horn = 'kazoo'; s = 'Forty kazoos turn to face you. One is offered. It’s your horn now.'; audio.horn('kazoo'); } if (c.act === 'horn') { const o = ['clown', 'ship', 'slide']; save.cfg.horn = o[(o.indexOf(save.cfg.horn) + 1) % 3]; audio.horn(save.cfg.horn); } vibe(2); if (c.act === 'nap') return ui.talk('Nap of the Dead', s, [['Wake at sunrise', () => G.nap(5.2)], ['Wake at sunset', () => G.nap(18.6)], ['Don’t nap', null, 'no']]); ui.talk(c.name[0] + c.name.slice(1).toLowerCase(), s, [['Back to the glue', null]]); }
const doAct = () => { if (act) { audio.tone('sine', 520, 800, .08, .2); act[1](); } };

// ---- goals
function goals() {
  const L = [], on = crowd.seats.filter(p => p?.rider); if (G.gather && !G.gather.quiet || G.burn) L.push({ x: G.burn?.temple ? TEMPLE.x : 0, z: G.burn?.temple ? TEMPLE.z : 0, text: G.burn ? 'It’s burning' : 'Get to the Man. It’s tonight', c: '#ff8a3a', id: 'burn', r: 60 });
  for (const p of on) { const d = dest(p.rider.to); L.push({ ...d, text: `Take ${p.name} to ${d.name}`, c: '#7dff8a', id: 'ride' + p.i, to: true }); }
  const open = djs.filter(d => !save.djs[d.id]?.crew).map(d => ({ d, k: Math.hypot(d.x - car.x, d.z - car.z) + (save.djs[d.id]?.met && !need[d.id]() ? 900 : 0) + (d.id === 'carl' ? -900 : 0) })).sort((a, b) => a.k - b.k);
  if (!save.djs.bike?.crew && save.djs.bike?.met && !G.run.bike) L.push({ x: G.bike.x, z: G.bike.z, text: 'Something bike-shaped was seen up north', c: '#e8ff4a', id: 'lostbike', r: 5 });
  for (const { d } of open.slice(0, 3)) L.push({ x: d.x, z: d.z, text: save.djs[d.id]?.met ? `${d.name}: ${need[d.id]() ? 'ready to play' : d.need.toLowerCase()}` : 'A DJ needs a ride', c: d.color, id: d.id, r: 10 });
  for (const p of G.riders) L.push({ x: p.x, z: p.z, text: `${p.name} wants a lift`, c: '#ffd52e', id: 'r' + p.i, r: 10 });
  const a = ART.map(q => art.items[q.id]).filter(q => !save.art.includes(q.id)).sort((p, q) => Math.hypot(p.x - car.x, p.z - car.z) - Math.hypot(q.x - car.x, q.z - car.z))[0]; if (a) L.push({ x: a.x, z: a.z, text: 'There’s something out there', c: a.color, id: 'art', r: 20 });
  if (G.track) { const d = DJS.find(q => q.id === G.track); const have = L.find(q => q.id === G.track); if (have) return [have, ...L.filter(q => q !== have)]; if (d && !save.djs[d.id]?.crew) return [{ x: d.x, z: d.z, text: save.djs[d.id]?.met ? `${d.name}: ${(d.need || '').toLowerCase()}` : 'A DJ needs a ride', c: d.color, id: d.id, r: 10 }, ...L]; G.track = null; } return L;
}
$('#goal').onclick = () => { const L = goals(); if (L.length > 1) { const i = L.findIndex(q => q.id === G.goalId); G.track = L[(Math.max(0, i) + 1) % L.length].id; G.order = (G.order || 0) + 1; const all = goals(); const base = G.cyc?.filter(id => all.some(q => q.id === id)) || []; for (const q of all) if (!base.includes(q.id)) base.push(q.id); const j = base.indexOf(G.goalId); G.track = base[(j + 1) % base.length]; G.cyc = base; audio.tone('sine', 480, 620, .07, .15); } };

// ---- input
const keys = {}, orbit = { y: 0, p: 0, t: 0 }; const typing = e => e.target.tagName === 'INPUT';
addEventListener('keydown', e => { if (typing(e) || e.repeat || e.metaKey || e.ctrlKey) return; keys[e.code] = 1; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!G.playing) { if (e.code === 'Enter' && document.activeElement !== $('#start')) begin(); return; } if (e.code === 'Escape') { if (G.serving) endServe(); else ui.sheet(); } if (e.code === 'KeyE' || e.code === 'Enter') { if (ui.talking) { e.preventDefault(); $('#talk button').click(); } else if (!ui.open) doAct(); } if (e.code === 'KeyH') honk(); if (e.code === 'KeyF') launch(); if (e.code === 'KeyR') fire(); if (e.code === 'KeyC') nextCam(); if (e.code === 'KeyG') ui.sheet(ui.open ? null : 'car'); if (e.code === 'KeyB') hold(true); if (e.code === 'Space') { if (G.serving) pour(true); else squeeze(); } });
addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'KeyB') hold(false); if (e.code === 'Space' && G.serving) pour(false); }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
const hold = on => { if (!G.dj) return; $('#drop').classList.toggle('dn', on); if (on) audio.buildStart(); else { G.pend = audio.buildEnd(); } };
const pour = on => { const s = G.serving; if (!s) return; $('#pour').classList.toggle('dn', on); if (s.done || !s.who) { s.pour = false; return; } if (on) s.pour = true; else if (s.pour) { s.pour = false; if (s.h >= ZONE[s.order[0]][0]) finishCone('ok'); else $('#pour').textContent = 'A bit more'; } };
const squeeze = () => { if (G.sqT > G.t) return; G.sqT = G.t + .35; rig.sv += 6; audio.squelch(); const f = 7; car.vx -= Math.sin(car.yaw) * f; car.vz -= Math.cos(car.yaw) * f; };
function press(sel, dn, up) { const b = $(sel); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { } b.classList.add('dn'); dn(); }); const f = () => { if (b.classList.contains('dn')) { b.classList.remove('dn'); up && up(); } }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, f); }
press('#bgo', () => { input.go = true; squeeze(); }, () => { input.go = false; }); press('#bhonk', honk); press('#bcone', () => { input.cone = true; launch(); }, () => { input.cone = false; }); press('#bfire', () => { input.fire = true; fire(); }, () => { input.fire = false; }); press('#drop', () => hold(true), () => hold(false)); press('#pour', () => pour(true), () => pour(false));
$('#act').onclick = doAct; $('#bcam').onclick = nextCam; $('#bmenu').onclick = () => ui.sheet(ui.open ? null : 'car');
const stick = { id: null, x: 0, y: 0 }, look = { id: null }, cv = $('#view'), knob = $('#stick'); const rest = () => { knob.style.left = knob.style.bottom = knob.style.top = ''; knob.style.opacity = .6; knob.firstElementChild.style.transform = ''; input.x = input.y = 0; }; rest();
cv.addEventListener('pointerdown', e => { if (!G.playing) return; if (ui.open) { ui.sheet(); return; } if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .5 && e.clientY > innerHeight * .35 && stick.id === null && !G.serving) { stick.id = e.pointerId; stick.x = e.clientX; stick.y = e.clientY; knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.style.bottom = 'auto'; knob.style.opacity = 1; } else if (look.id === null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; } try { cv.setPointerCapture(e.pointerId); } catch { } });
cv.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const m = Math.hypot(dx, dy), R = 52; if (m > R) { stick.x += dx * (1 - R / m) * .5; stick.y += dy * (1 - R / m) * .5; dx *= R / m; dy *= R / m; } knob.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; const q = Math.min(1, m / R), sx = dx / R; input.x = Math.sign(sx) * Math.pow(Math.min(1, Math.abs(sx)), 1.4); input.y = m < 8 ? 0 : dy < R * .55 ? Math.min(1, q * 1.1) : -Math.min(1, dy / R); }
  if (e.pointerId === look.id) { orbit.y -= (e.clientX - look.x) * .006; orbit.p = clamp(orbit.p + (e.clientY - look.y) * .004, -.35, .95); orbit.t = 2; look.x = e.clientX; look.y = e.clientY; }
});
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, e => { if (e.pointerId === stick.id) { stick.id = null; rest(); } if (e.pointerId === look.id) look.id = null; });
for (const k of ['touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(k, e => { if (!e.target.closest?.('#sheet')) e.preventDefault(); }, { passive: false });

// ---- time and the big nights
function nextDay() { G.day++; if (G.day > 6) { G.day = 6; exodus(); } }
function exodus() { save.year++; const s = save.stats; G.persist(); ui.talk('Exodus', `Eight hours in line to leave. ${s.cones} cones, ${s.riders} rides, ${s.stuck} people stuck to the bottle. You are mostly dust and glue now. Somebody ahead of you is already planning next year.`, [['Come back next year', () => { G.day = 0; G.hour = 18.75; G.burned = G.tburned = false; world.manG.visible = world.templeG.visible = true; world.embers.visible = world.tEmbers.visible = false; world.manFig.rotation.set(0, 0, 0); world.manFig.position.set(0, 0, 0); const p = at(6, 205); Object.assign(car, { x: p.x, z: p.z, vx: 0, vz: 0, yaw: 0 }); camSnap = true; ui.toast(`Year ${save.year}. The dust remembers you.`, true); G.persist(); }]]); }
function timeline(dt) {
  if (G.burn) return burning(dt); if (!ui.talking) { const day = G.hour > 7 && G.hour < 18; G.hour += dt * (day ? .15 : .078); } if (G.hour >= 24) { G.hour -= 24; nextDay(); }
  if (G.day === 4 && !G.burned && G.hour > 19.8) { if (!G.gather) { G.gather = { x: 0, z: 0, r0: 40, r1: 66 }; ui.toast('Everybody is walking the same way', true); } if (G.hour > 21.3) { G.burn = { t: 0 }; G.gather.r0 = 42; } }
  else if (G.day === 5 && !G.tburned && G.hour > 19.4) { if (!G.gather) { G.gather = { x: TEMPLE.x, z: TEMPLE.z, r0: 40, r1: 62, quiet: true }; ui.toast('It’s Temple night. No music for this one.', true); } if (G.hour > 20.3) G.burn = { t: 0, temple: true }; } else G.gather = null;
}
function burning(dt) {
  const b = G.burn, T = b.t += dt, far = Math.hypot(car.x, car.z);
  if (!b.temple) {
    if (T > 1 && !b.a) { b.a = 1; ui.toast('The Man has raised his umbrella', true); audio.cheer(2); } if (T < 17 && Math.random() < dt * 3.2) fx.rocket(rnd(-26, 26), rnd(-26, 26)); if (T > 33 && T < 42 && Math.random() < dt * 5) fx.rocket(rnd(-30, 30), rnd(-30, 30));
    const k = smooth(7, 26, T) * (1 - smooth(50, 74, T) * .8), n = Math.floor(k * 3 + Math.random()); G.fireK = k; const top = lerp(2, 20, smooth(7, 26, T)); for (let i = 0; i < n; i++) { const y = T > 50 ? rnd(6, 10) : 7 + rnd() * rnd() * top; fx.fire.emit(rnd(-5, 5), y, rnd(-5, 5), { vx: rnd(-1.5, 1.5), vz: rnd(-1.5, 1.5), vy: rnd(5, 13), life: rnd(.8, 1.9), s0: rnd(4, 7), s1: rnd(9, 14), color: '#ffc45a', c1: '#ff2408', a: .42, drag: .3 }); if (Math.random() < .5) fx.fire.emit(rnd(-6, 6), y + 6, rnd(-6, 6), { vx: rnd(-5, 5), vy: rnd(6, 16), vz: rnd(-5, 5), life: rnd(2, 3.5), s0: .7, s1: .2, color: '#ffb040', c1: '#ff4010' }); }
    if (T > 47) { const q = clamp((T - 47) / 3.2), e = q * q; world.manFig.rotation.x = e * 1.45; world.manFig.position.y = -e * 3; if (q >= 1 && !b.fell) { b.fell = 1; world.manG.visible = false; world.embers.visible = true; audio.boomFar(); audio.cheer(2.5); $('#flash').style.background = '#ffb060'; $('#flash').style.opacity = .7; for (let i = 0; i < 130; i++) fx.fire.emit(rnd(-7, 7), rnd(8, 14), rnd(-7, 7), { vx: rnd(-14, 14), vy: rnd(3, 20), vz: rnd(-14, 14), life: rnd(1.5, 3.5), s0: rnd(.6, 4), s1: .3, color: '#ffc060', c1: '#ff3010', g: 3, drag: .5 }); ui.toast('Everyone you’ve ever met is screaming', true); } }
    if (T > 76) { G.burn = null; G.burned = true; G.gather = null; G.hour = 21.6; ui.toast('Now it’s a dance party until something says otherwise.', true); vibe(40); G.persist(); }
  } else {
    if (T > 1 && !b.a) { b.a = 1; ui.toast('Nobody says anything.', true, 6000); } const k = smooth(3, 24, T) * (1 - smooth(46, 66, T) * .85), n = Math.floor(k * 2.6 + Math.random()); G.fireK = k; for (let i = 0; i < n; i++) fx.fire.emit(TEMPLE.x + rnd(-9, 9), T > 46 ? rnd(1, 4) : rnd() * lerp(3, 22, k), TEMPLE.z + rnd(-9, 9), { vy: rnd(4, 10), vx: rnd(-1, 1), vz: rnd(-1, 1), life: rnd(1, 2.2), s0: rnd(4, 7), s1: rnd(9, 13), color: '#ffcf80', c1: '#ff4a14', a: .36 }); if (Math.random() < k * .6) fx.fire.emit(TEMPLE.x + rnd(-8, 8), rnd(10, 22), TEMPLE.z + rnd(-8, 8), { vy: rnd(3, 8), vx: rnd(-2, 2), vz: rnd(-2, 2), life: 4, s0: .8, s1: .2, color: '#ffd090' });
    if (T > 40) world.templeG.position.y = -smooth(40, 52, T) * 30; if (T > 52) { world.templeG.visible = false; world.tEmbers.visible = true; } if (T > 68) { world.templeG.position.y = 0; G.burn = null; G.tburned = true; G.gather = null; G.hour = 21; ui.toast('People start hugging, quietly, in no particular order.', false, 6000); G.persist(); }
  }
  if (!G.burn) G.fireK = 0;
}

// ---- driving
const trail = []; let hitList = [], bonkT = 0;
function drive(dt) {
  const c = car, busy = !G.playing || ui.talking || ui.open || G.serving || G.napT > 0; let ix = input.x, iy = input.y; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1; if (keys.KeyW || keys.ArrowUp) iy += 1; if (keys.KeyS || keys.ArrowDown) iy -= 1; let go = input.go || keys.Space; if (busy) { ix = iy = 0; go = false; }
  if (go && iy === 0) iy = 1; c.steer = damp(c.steer || 0, ix, 9, dt); const sx = -Math.sin(c.yaw), sz = -Math.cos(c.yaw); let f = c.vx * sx + c.vz * sz, l = c.vx * -sz + c.vz * sx; const air = c.y > G.ground + .15, top = go ? 30 : 17.5; let a = 0;
  if (!air) { if (iy > 0) a = (f < 0 ? 26 : go ? 22 : 12.5) * iy * clamp((top - f) / 5, -.6, 1); else if (iy < 0) a = f > 1 ? -26 : -9 * clamp((f + 7) / 3); else a = -f * (busy ? 3 : 1.1); f += a * dt; l *= Math.exp(-(go ? 2.4 : 4.6) * dt); const tr = c.steer * 1.75 * clamp(Math.abs(f) / 5) * (1 - clamp(Math.abs(f) - 8, 0, 24) * .018) * Math.sign(f || 1); c.yaw -= tr * dt; c.lat = tr * f; } else c.lat *= .97;
  if (c.spin) { c.yaw += c.spin * dt; c.spin *= Math.exp(-1.2 * dt); if (Math.abs(c.spin) < .1) c.spin = 0; }
  c.vx = f * sx - l * sz; c.vz = f * sz + l * sx; c.v = f; c.acc = damp(c.acc, a, 8, dt); c.x += c.vx * dt; c.z += c.vz * dt;
  const g = art.height(c.x, c.z), was = G.ground || 0; if (was > 1 && g < was - .5 && c.vy === 0) { c.vy = clamp((c.climb || 0) * 1.7, 4, 14); c.y += .1; c.climb = 0; audio.squelch(); rig.sv += 4; } if (c.y > g + .02 || c.vy !== 0) { c.vy -= 19 * dt; c.y += c.vy * dt; G.air += dt; if (c.y <= g) { c.y = g; if (c.vy < -5) { audio.bonk(); audio.squelch(); rig.sv -= 5; rig.wob.pv += 1.5; for (let i = 0; i < 26; i++) { const q = rnd(6.283); fx.dust.emit(c.x + Math.sin(q) * 3, .4, c.z + Math.cos(q) * 3, { vx: Math.sin(q) * 7, vz: Math.cos(q) * 7, vy: 1.5, life: 1.3, s0: 2, s1: 6, color: dustC(), a: .5, drag: 2 }); } } if (G.air > .75) { G.run.jumps++; vibe(10); audio.cheer(); ui.toast(`${G.air.toFixed(1)} seconds of flying glue`, true); hypeUp(8); } c.vy = 0; G.air = 0; } } else { if (g > c.y) { c.climb = (g - c.y) / dt; c.y = g; } if (g === 0 && c.y < .05) { c.y = 0; c.climb = 0; } G.air = 0; } G.ground = g;
  // bump into things
  bonkT -= dt; if (c.y < 3) for (const o of hits(c.x, c.z, 3.1, hitList)) { const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz) || .01, nx = dx / d, nz = dz / d; c.x = o.x + nx * (o.r + 3.1); c.z = o.z + nz * (o.r + 3.1); const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= nx * vn * 1.35; c.vz -= nz * vn * 1.35; if (vn < -5 && bonkT < 0) { bonkT = 1.2; audio.bonk(); audio.squelch(); rig.sv -= 3; rig.wob.rv += rnd(-1, 1); fx.splat(c.x - nx * 3, 2, c.z - nz * 3); if (o.name && Math.random() < .6) ui.toast(`You’ve bumped ${/^(tent|geo|rv|port|yurt|bus|flag)$/.test(o.name) ? { tent: 'a tent. It says “occupied.”', geo: 'a dome. It’s geodesic, it can take it.', rv: 'an RV. A generator sighs.', port: 'a carport. The people under it applaud.', yurt: 'a yurt. The yurt forgives you.', bus: 'a bus. It hasn’t moved since 2009.', flag: 'a flag' }[o.name] : o.name.toUpperCase() === o.name ? o.name.toLowerCase().replace(/(^|\s)\S/g, m => m.toUpperCase()) : o.name}`); } } }
  for (const n of world.fencePts) { const d = c.x * n[0] + c.z * n[1] - (FENCE - 3); if (d > 0) { c.x -= n[0] * d; c.z -= n[1] * d; const vn = c.vx * n[0] + c.vz * n[1]; if (vn > 0) { c.vx -= n[0] * vn * 1.7; c.vz -= n[1] * vn * 1.7; if (vn > 3) { audio.boing(); ui.toast('The trash fence has caught you. This is its whole job.'); } } } }
  c.still = Math.abs(f) < .8 && !busy ? c.still + dt : G.serving ? c.still : Math.min(0, c.still + dt); const L = trail[trail.length - 1]; if (!L || Math.hypot(L.x - c.x, L.z - c.z) > 1) { trail.push({ x: c.x, z: c.z }); if (trail.length > 110) trail.shift(); }
  // glue jet and tyre dust
  if (go && f > 4) { if (rig.squish < .12) rig.squish = damp(rig.squish, .16 + Math.sin(G.t * 22) * .05, 6, dt); const o = G.out(); if (Math.random() < dt * 26) { fx.blob(rig.tip.x + rnd(-.6, .6), rig.tip.z + rnd(-.6, .6), rnd(.25, .8)); fx.dust.emit(rig.tip.x, rig.tip.y, rig.tip.z, { vx: o.dx * rnd(5, 11) + c.vx * .5 + rnd(-1.4, 1.4), vz: o.dz * rnd(5, 11) + c.vz * .5 + rnd(-1.4, 1.4), vy: rnd(0, 3.5), life: rnd(.5, .9), s0: .5, s1: .3, color: '#fffaf0', a: 1, g: 13 }); } }
  if (Math.abs(f) > 3 && !air && Math.random() < dt * Math.abs(f) * 1.7) { const w = rig.wheels[Math.floor(rnd(4))]; const p = w.getWorldPosition(new THREE.Vector3()); fx.dust.emit(p.x, .3, p.z, { vx: c.vx * .25 + rnd(-1, 1), vz: c.vz * .25 + rnd(-1, 1), vy: rnd(.4, 1.6), life: rnd(1, 2.4), s0: .9, s1: rnd(3, 6.5), color: dustC(), a: .3, drag: .8 }); }
}
const dc = new THREE.Color(); const dustC = () => dc.copy(world.fog.color).lerp(new THREE.Color('#d9bd95'), .35 + .3 * (1 - U.night.value)).multiplyScalar(lerp(1.05, 1.5, U.night.value));

// ---- the world around the car
let slowT = 0, tipT = 40, chatT = 16, riderT = 14, poolT = 0, uiT = 0, pools = [], lastT = 0;
function around(dt) {
  const c = car; for (const a of ART) { const q = art.items[a.id]; if (!save.art.includes(a.id) && Math.hypot(q.x - c.x, q.z - c.z) < 26) { save.art.push(a.id); vibe(15); audio.jingle(); ui.toast(a.name, true); ui.toast(a.blurb, false, 5200); if (save.art.length === ART.length) setTimeout(() => ui.toast('You’ve seen all of it. The art would like to see you now.', true), 6000); G.persist(); } }
  for (const [A, B] of [['door', 'door2'], ['door2', 'door']]) { const p = art.items[A], q = art.items[B]; if (G.tele > G.t || Math.hypot(p.x - c.x, p.z - c.z) > 3.2) continue; G.tele = G.t + 2.5; const s = Math.hypot(c.vx, c.vz); const out = q.ry + Math.PI * 0; c.x = q.x - Math.sin(out) * 7; c.z = q.z - Math.cos(out) * 7; c.yaw = out; c.vx = -Math.sin(out) * Math.max(9, s); c.vz = -Math.cos(out) * Math.max(9, s); trail.length = 0; camSnap = true; $('#flash').style.background = q.color; $('#flash').style.opacity = 1; audio.tone('sine', 180, 1400, .5, .4, { wet: 1 }); audio.tone('sine', 1300, 120, .6, .3, { at: .2, wet: 1 }); ui.toast(B === 'door2' ? 'You are now slightly over there' : 'You are now slightly over here', true); for (const p of crowd.free) if (p.state === 'walk') crowd.place(p, 25, 180); break; }
  for (const m of moops) { const d = Math.hypot(m.x - c.x, m.z - c.z); m.mesh.visible = !m.off && d < 260; if (m.off) { if (G.t > m.off && !m.bike) { m.off = 0; putMoop(m); } continue; } if (d < 60) fx.glow(m.x, .8, m.z, m.color, 1.6, .5); if (d < 3.9 && c.y < 1) { m.off = G.t + 40; rig.stick(m); save.stats.moop++; vibe(2); audio.squelch(); audio.ding(-5); if (m.bike) { G.run.bike = true; ui.toast('The bike! It’s stuck to the car. Return to DJ Lost Bike', true); } else ui.toast(`${m.name[0].toUpperCase() + m.name.slice(1)} is stuck to the car`); } }
  // dust devils, by day
  const dv = 1 - U.night.value; if (dv > .3 && !G.gather) for (const d of devils) { d.a += dt * .3 * Math.sin(G.t * .2 + d.x); d.x += Math.sin(d.a) * 5 * dt; d.z += Math.cos(d.a) * 5 * dt; if (Math.hypot(d.x, d.z) > 560 || Math.hypot(d.x, d.z) < 40) { const p = at(rnd(10.5, 13.5), rnd(120, 480)); d.x = p.x; d.z = p.z; } const q = Math.hypot(d.x - c.x, d.z - c.z); if (q < 220) for (let i = 0; i < 2; i++) { const h = rnd(), a = G.t * 7 + rnd(6.283), r = 1 + h * 5; fx.dust.emit(d.x + Math.sin(a) * r, h * 24, d.z + Math.cos(a) * r, { vx: Math.cos(a) * 13, vz: -Math.sin(a) * 13, vy: 6, life: .9, s0: 2.5, s1: 6, color: '#d8bf9c', a: .5 }); } if (q < 6 && c.y < 1 && !(G.devT > G.t)) { G.devT = G.t + 5; c.vy = 15; c.y = .2; c.spin = 9 * (rnd() < .5 ? -1 : 1); audio.puff(300, 1.6, .9, { f1: 1200, a: .2 }); audio.boing(); ui.toast('A dust devil would like to see your bottle', true); } }
  // storms
  G.stormT -= dt; if (G.stormT < 0) { if (G.stormOn) { G.stormOn = false; G.stormT = rnd(130, 220); ui.toast('The dust lifts. Everyone is standing somewhere new.'); } else if (!G.gather) { G.stormOn = true; G.stormT = rnd(24, 36); ui.toast('Whiteout. Goggles on.', true); } else G.stormT = 40; } if (G.gather) G.stormOn = false; G.storm = damp(G.storm, G.stormOn ? 1 : 0, .45, dt); world.storm = G.storm; $('#haze').style.opacity = G.storm * .75 * lerp(1, .35, U.night.value); if (G.storm > .2 && Math.random() < G.storm) fx.dust.emit(camera.position.x + rnd(-25, 25), rnd(0, 9), camera.position.z + rnd(-25, 25), { vx: 22, vz: 7, life: 1.2, s0: 3, s1: 9, color: dustC(), a: .35 });
  // riders and arrivals
  riderT -= dt; if (riderT < 0) { riderT = 9; spawnRider(); } for (const p of G.riders) { p.mode = MODE.wave; const d = Math.hypot(p.x - c.x, p.z - c.z); p.yaw = yawTo(c.x - p.x, c.z - p.z); if (d > 330) { G.riders.splice(G.riders.indexOf(p), 1); p.rider = null; p.state = 'walk'; crowd.free.push(p); break; } }
  if (!ui.talking && !G.serving) for (const p of crowd.seats) if (p?.rider) { const d = dest(p.rider.to); if (Math.hypot(d.x - c.x, d.z - c.z) < d.r + (p.rider.to === 'fence' ? 0 : 0) && Math.abs(c.v) < 9) { dropOff(p, d); break; } if (p.rider.to === 'fence' && Math.hypot(c.x, c.z) > FENCE - 18 && Math.abs(c.v) < 9) { dropOff(p, d); break; } }
  chatT -= dt; if (chatT < 0 && !ui.talking && !G.serving && !G.burn) { chatT = rnd(18, 34); if (crowd.count && Math.random() < .75) crowd.chatter(); else ui.toast(pick(TIPS)); }
  if (c.still > 9 && crowd.count > 10) { const p = crowd.seats.find(q => q && !q.rider && G.t - q.since > 60); if (p) { crowd.leave(p, c.x + 5, c.z + 5); c.still = 1; } }
  // the DJs on the ground
  for (const d of djs) { const gone = G.dj === d || !!save.djs[d.id]?.crew; d.hop = Math.max(0, (d.hop || 0) - dt); const k = Math.hypot(d.x - c.x, d.z - c.z); if (d.p) { d.p.hide = gone; if (!gone) { d.p.mode = k < 30 ? MODE.wave : MODE.idle; d.p.yaw = yawTo(c.x - d.x, c.z - d.z); if (k < 130) fx.glow(d.x, 1.6, d.z, d.color, 5, .8); } } else { goose.visible = !gone || G.dj === d; if (G.dj === d) { const p = rig.world(0, rig.deckY + .95, -3.2); goose.position.copy(p); goose.position.y += U.beat.value * .25; goose.rotation.set(U.beat.value * .3, car.yaw + Math.PI, 0); } else { goose.position.set(d.x, Math.sin(d.hop * 6.28) * .6, d.z); goose.rotation.set(0, yawTo(c.x - d.x, c.z - d.z), 0); } } }
  // hype
  if (G.dj) { const temple = Math.hypot(c.x - TEMPLE.x, c.z - TEMPLE.z), q = temple < 85 || G.gather?.quiet; if (q && !G.quiet) ui.toast('The music goes quiet near the Temple. Everyone knows why.'); G.quiet = q; hypeUp(dt * (q ? 0 : crowd.near * .018 - (crowd.near < 4 ? .25 : 0))); } else G.quiet = false; G.dropT = Math.max(0, G.dropT - dt);
}

function lights(dt) {
  const n = U.night.value, b = U.beat.value, c = car, glow = save.cfg.glow; G.flare = Math.max(0, (G.flare || 0) - dt * 2.4); const P = U.pools.value, C = U.poolCol.value; const f = { x: -Math.sin(c.yaw), z: -Math.cos(c.yaw) };
  poolT -= dt; if (poolT < 0) { poolT = .25; pools = []; for (const id in art.items) { const a = art.items[id]; pools.push([a.x, a.z, id === 'whale' ? 34 : 19, a.color, .8]); } for (const q of CAMPS) pools.push([q.dx, q.dz, 13, q.color, .8]); for (const s of world.stages) pools.push([s.x * .93, s.z * .93, 40, s.c, 1]); pools.push([0, 0, 32, '#39f0d0', .55], [TEMPLE.x, TEMPLE.z, 42, '#ffb060', .8]); for (const d of djs) if (!save.djs[d.id]?.crew) pools.push([d.x, d.z, 8, d.color, 1]); for (const q of traffic.cars) pools.push([q.x, q.z, 9, q.col, .8, q]); pools.sort((p, q) => Math.hypot(p[0] - c.x, p[1] - c.z) - p[2] - Math.hypot(q[0] - c.x, q[1] - c.z) + q[2]); pools.length = Math.min(10, pools.length); }
  const set = (i, x, z, r, col, k) => { P[i].set(x, z, r, k); C[i].set(col); }; const g = 1.5 * n + .12, lift = 1 / (1 + c.y * .3); set(0, c.x, c.z, 8.5 + b * 1.6, glow, (1.1 + b * .7) * g * lift); set(1, c.x + f.x * 15, c.z + f.z * 15, 9, '#fff0cc', 1 * n * lift); set(2, c.x + f.x * 8, c.z + f.z * 8, 6, '#fff0cc', .8 * n * lift); set(3, c.x, c.z, 26, '#ff9a3a', G.flare * 1.6); pools.forEach((p, i) => set(4 + i, p[5] ? p[5].x : p[0], p[5] ? p[5].z : p[1], p[2], p[3], p[4] * n * (p[2] === 40 ? .5 + (U.beat.value) * .6 : 1)));
  const bk = G.burn, fk = G.fireK || 0; if (fk > 0) { const x = bk?.temple ? TEMPLE.x : 0, z = bk?.temple ? TEMPLE.z : 0, w = .85 + .15 * Math.sin(G.t * 13) * Math.sin(G.t * 7.3); set(13, x, z, 120, '#ff7a2a', fk * 2.1 * w); fireLight.position.set(x, 16, z); fireLight.intensity = fk * 260 * w; fx.glow(x, 17, z, '#ff6a20', 90, fk * .5 * w); } else fireLight.intensity = 0;
  const q = rig.world(0, rig.deckY + 3.2, -.5); carLight.position.copy(q); carLight.color.set(G.flare > .1 ? '#ff9a3a' : glow).lerp(new THREE.Color('#ffd9a0'), .5); carLight.intensity = n * (15 + b * 14) + G.flare * 80;
  // stage and car lasers
  if (n > .3) for (const [i, s] of world.stages.entries()) for (let j = 0; j < 8; j++) { const a = Math.atan2(-s.x, -s.z) + Math.sin(G.t * .5 + j * .8 + i) * 1.1, e = .25 + .2 * Math.sin(G.t * .7 + j); fx.laser(s.x, 11, s.z, Math.sin(a) * 280, e * 200, Math.cos(a) * 280, j % 2 ? s.c : '#7dff6a', n * .7 * (1 - G.storm * .7)); }
  if (G.dj && !G.quiet && (G.hype > 45 || G.dropT > 0)) { const o = rig.world(0, rig.deckY + 1.6, -2.9); for (let j = 0; j < 10; j++) { const a = j / 10 * 6.283 + G.t * .8 * (j % 2 ? 1 : -1), e = .5 + .4 * Math.sin(G.t * 2 + j); fx.laser(o.x, o.y, o.z, Math.sin(a) * 90, e * 60, Math.cos(a) * 90, j % 2 ? glow : save.cfg.fur, (.3 + b * .7) * lerp(.4, 1, n)); } }
  const L = goals()[0]; G.goal = L; G.goalId = L?.id; if (L && !G.burn) fx.beam(L.x, L.z, L.c); for (const p of G.riders) if (!L || L.id !== 'r' + p.i) fx.beam(p.x, p.z, '#ffd52e'); for (const q of traffic.cars) { fx.glow(q.x, 3.5, q.z, q.col, 9, .45); } if (save.cfg.topper === 'disco' && n > .3 && rig.spin) { const w = rig.spin.getWorldPosition(new THREE.Vector3()); for (let i = 0; i < 26; i++) { const a = i * 2.4 + G.t * .8, r = 5 + (i * 3.7) % 13; fx.glow(c.x + Math.sin(a) * r, .75, c.z + Math.cos(a) * r, ['#ffffff', '#ff9fd0', '#9fe8ff'][i % 3], 1.3, .5 * n); } fx.glow(w.x, w.y, w.z, '#ffffff', 4, .6); }
}

// ---- camera
let camSnap = true; const cp = new THREE.Vector3(), ct = new THREE.Vector3(), wantP = new THREE.Vector3(), wantT = new THREE.Vector3(); let camYaw = 0, shake = 0;
function cam(dt) {
  const c = car, port = innerWidth < innerHeight; if (orbit.t > 0) orbit.t -= dt; else if (Math.abs(c.v) > 3 && look.id === null) { orbit.y = damp(wrap(orbit.y), 0, 2.2, dt); orbit.p = damp(orbit.p, 0, 2.2, dt); } else if (camMode === 0 && c.still > 4 && look.id === null && G.playing) { orbit.y = damp(wrap(orbit.y), -.75, .5, dt); orbit.p = damp(orbit.p, -.16, .5, dt); } let k = 7;
  if (!G.playing) { const a = G.t * .12 + 2.4, r = port ? 21 : 17; wantP.set(c.x + Math.sin(a) * r, port ? 6.8 : 4.6, c.z + Math.cos(a) * r); wantT.set(c.x, port ? 1.6 : 2.2, c.z); if (!port) { wantT.x += Math.cos(a) * -4; wantT.z += Math.sin(a) * 4; } }
  else if (G.serving) { const o = G.out(), s = { x: o.dz, z: -o.dx }, d = port ? 5.4 : 5; const clear = q => !hits(o.x + s.x * d * q + o.dx * 2.4, o.z + s.z * d * q + o.dz * 2.4, 1.5).length, q = G.serving.side ||= clear(1) || !clear(-1) ? 1 : -1; wantP.set(o.x + s.x * d * q + o.dx * 2.4, 3.1, o.z + s.z * d * q + o.dz * 2.4); wantT.set(o.x + o.dx * .3, port ? 1.75 : 1.95, o.z + o.dz * .3); k = 5; }
  else if (ui.open) { const a = c.yaw + G.t * .1 + 1.9, r = port ? 24 : 17; wantP.set(c.x + Math.sin(a) * r, 7, c.z + Math.cos(a) * r); wantT.set(c.x, port ? -5.5 : 2.5, c.z); if (!port) { wantT.x += Math.cos(a) * 4.5; wantT.z -= Math.sin(a) * 4.5; } k = 4; }
  else if (camMode === 1) { rig.world(.3, rig.deckY + 2.5, 3.1, wantP); const a = c.yaw + orbit.y, p = .02 - orbit.p; wantT.set(wantP.x - Math.sin(a) * 10, wantP.y + p * 10, wantP.z - Math.cos(a) * 10); k = 60; }
  else if (camMode === 2) { rig.world(0, 3.2, -6.6, wantP); const a = c.yaw + orbit.y; wantT.set(wantP.x - Math.sin(a) * 10, wantP.y - .6 - orbit.p * 10, wantP.z - Math.cos(a) * 10); k = 60; }
  else {
    const post = camMode === 3; camYaw = post ? G.t * .1 : c.yaw + clamp(c.steer || 0, -1, 1) * -.1; const a = camYaw + orbit.y, sp = clamp(Math.abs(c.v) / 30), base = (port ? 19 : 15.5) + sp * 4 + (G.dj ? 1.5 : 0), pitch = .42 + orbit.p, r = base * Math.cos(pitch), h = base * Math.sin(pitch) + 3.4;
    wantP.set(c.x + Math.sin(a) * r, c.y * .8 + Math.max(1.2, h), c.z + Math.cos(a) * r); wantT.set(c.x - Math.sin(a) * 4, c.y + 3.6 + sp, c.z - Math.cos(a) * 4); const F = G.burn && !post && { x: G.burn.temple ? TEMPLE.x : 0, z: G.burn.temple ? TEMPLE.z : 0 }, fd = F && Math.hypot(F.x - c.x, F.z - c.z);
    if (F && fd < 150 && Math.abs(c.v) < 9) { const q = yawTo(F.x - c.x, F.z - c.z) + .32 + orbit.y, rr = port ? 21 : 18; wantP.set(c.x + Math.sin(q) * rr, 6.2 + orbit.p * 14, c.z + Math.cos(q) * rr); wantT.set(lerp(c.x, F.x, .8), port ? 9 : 11, lerp(c.z, F.z, .8)); k = 1.6; }
  }
  if (camSnap) { cp.copy(wantP); ct.copy(wantT); camSnap = false; } const q = 1 - Math.exp(-k * dt); cp.lerp(wantP, q); ct.lerp(wantT, Math.min(1, q * 1.5)); shake = Math.max(0, shake - dt * 2); camera.position.copy(cp); camera.position.y = Math.max(.7, camera.position.y + (G.dropT > 1.6 ? Math.sin(G.t * 60) * .12 * (G.dropT - 1.6) : 0)); camera.lookAt(ct);
  const fov = (port ? 70 : 54) + clamp(Math.abs(c.v) - 17, 0, 14) * .9; if (Math.abs(camera.fov - fov) > .05) { camera.fov = damp(camera.fov, fov, 5, dt); camera.updateProjectionMatrix(); }
}

const v3 = new THREE.Vector3();
const locked = new Set(Object.keys(BODIES).filter(k => G.bodyLock(k)));
function unlocks() { for (const k of locked) if (!G.bodyLock(k)) { locked.delete(k); audio.jingle(); ui.toast(`New body in the garage: ${BODIES[k].name.toLowerCase()}`, true, 6000); } }
function hud(dt) {
  uiT -= dt; const hot = $('#flash'); if (hot.style.opacity > 0 && !(G.napT > 0)) hot.style.opacity = Math.max(0, hot.style.opacity - dt * 1.6); else if (!(G.napT > 0) && hot.style.background !== '#fff') hot.style.background = '#fff'; if (G.napT > 0) { G.napT -= dt; hot.style.opacity = G.napT > .65 ? Math.min(1, (1.3 - G.napT) * 2.5) : Math.max(0, G.napT * 2); }
  if (uiT > 0) return; uiT = .1; if (!G.serving) unlocks(); const mph = Math.min(5, Math.abs(car.v) / 17.5 * 5); ui.set('#clock', G.clockText()); ui.set('#speed', `<i>${mph.toFixed(1)}</i> mph${Math.abs(car.v) > 20 ? ' (allegedly)' : ''}`); ui.set('#vibes', `${save.vibes} good vibes, ${crowd.count} in the puddle`); context(); ui.set('#act', act ? act[0] : '');
  const L = G.goal; if (L && !ui.open && !G.burn) { const d = Math.hypot(L.x - car.x, L.z - car.z); ui.set('#goal', `${L.text}<span>${d < (L.r || 12) ? 'Right here' : Math.round(d) + ' m'}</span>`); v3.set(L.x, 4, L.z).project(camera); let x = v3.x, y = v3.y; const behind = v3.z > 1; if (behind) { x = -x; y = -y; } const off = behind || Math.abs(x) > .92 || Math.abs(y) > .92, e = $('#edge'); e.style.display = off && d > 15 ? 'block' : 'none'; if (off) { const m = Math.max(Math.abs(x), Math.abs(y)) || 1; x = x / m; y = behind ? -Math.abs(y / m) : y / m; const W = innerWidth, H = innerHeight, px = clamp((x * .5 + .5) * W, 26, W - 50), py = clamp((-y * .5 + .5) * H, H * .3, H * .58); e.style.left = px + 'px'; e.style.top = py + 'px'; e.style.transform = `rotate(${Math.abs(x) > .7 ? (x > 0 ? 90 : -90) : 180}deg)`; } } else { ui.set('#goal', ''); $('#edge').style.display = 'none'; }
  $('#hype .bar i').style.width = G.hype + '%'; $('#drop').style.setProperty('--k', 1 + Math.min(.12, audio.hold * .008)); if (G.dj) ui.set('#drop b', audio.holding ? ['Wait for it', 'Wait for it', 'Longer', 'LONGER', 'NOW', 'NOW NOW NOW'][Math.min(5, Math.floor(audio.hold / 4))] : 'Hold to build'); ui.map({ x: car.x, z: car.z, yaw: car.yaw, t: G.t, goal: L, art: ART.map(a => ({ ...art.items[a.id], seen: save.art.includes(a.id) })), djs: djs.filter(d => !save.djs[d.id]?.crew), riders: G.riders });
}

// ---- the loop
function step(dt) {
  G.t += dt; U.time.value = G.t; poofCd -= dt; coneCd -= dt; for (const e of audio.poll(dt)) { if (e.drop && G.dj) dropped(G.pend || 4); if (e.auto && G.dj && !G.quiet) { G.dropT = 1.6; poofAll(); hypeUp(3); } if (e.track && G.dj) ui.toast(pick(['New track. Same feeling.', `${G.dj.name} says this one’s unreleased. So is everything.`, 'It’s a new track. Nobody noticed. Good.'])); }
  U.beat.value = G.dj ? (G.quiet ? 0 : audio.beat) : audio.on ? audio.beat * .7 : Math.pow(Math.max(0, Math.sin(G.t * 6.6)), 4) * .6;
  fx.begin(); if (G.playing) timeline(dt); if (input.fire || keys.KeyR) if (G.playing && !ui.talking) fire(); if (input.cone || keys.KeyF) if (coneCd <= 0 && !ui.talking) launch();
  drive(dt); rig.root.position.set(car.x, car.y, car.z); rig.root.rotation.set(0, car.yaw, 0); if (car.y > .05 && G.ground > 0 && car.vy === 0) rig.root.rotation.x = .23; else if (car.y > .3) rig.root.rotation.x = clamp(car.vy * .02, -.3, .3); rig.root.rotation.order = 'YXZ'; rig.update(dt, { v: car.v, lat: car.lat, acc: car.acc, beat: U.beat.value, time: G.t, playing: !!G.dj && !G.quiet });
  if (G.playing) around(dt); art.update(dt, G.t, car, fx); traffic.update(dt, G.t, car, trail, G.gather && !G.gather.quiet); if (G.serving) updateServe(dt); crowd.update(dt); cam(dt); world.setHour(G.hour, car); lights(dt); fx.update(dt, G.t); hud(dt);
  const dm = Math.hypot(car.x - 0, car.z - 0), st = Math.min(...world.stages.map(s => Math.hypot(s.x - car.x, s.z - car.z))), bd = G.burn ? Math.hypot(car.x - fireLight.position.x, car.z - fireLight.position.z) : 999; audio.mix(dt, { v: car.v, boost: input.go || keys.Space, storm: G.storm, fire: (G.fireK || 0) * clamp(1.3 - bd / 220), music: G.muted ? 0 : G.dj ? (G.quiet ? .02 : .62) : clamp(1 - st / 330) * .55 + .04, lp: G.dj ? 18000 : lerp(150, 5200, Math.pow(clamp(1 - st / 130), 2)) });
}
G.step = step; G.render = () => renderer.render(scene, camera); G.act = () => doAct(); G.begin = begin; G.pour = pour; G.hold = hold; G.serveNow = serve; G.honk = honk; G.launch = launch; G.snap = () => { camSnap = true; }; G.dropped = dropped; G.goals = goals; G.meet = meet; G.camp = camp; G.squeeze = squeeze; G.setCam = i => { camMode = i; }; G.getAct = () => act;

function begin() {
  if (G.playing || $('#start').disabled) return; audio.start(); G.playing = true; $('#title').classList.add('gone'); $('#hud').classList.remove('off'); camSnap = false; setTimeout(() => $('#keys').style.opacity = 0, 60000); audio.horn(save.cfg.horn);
  const hello = () => { ui.toast(document.body.classList.contains('mouse') ? 'WASD to drive. Space squeezes the bottle.' : 'Left thumb drives. The orange button squeezes the bottle.', false, 6000); setTimeout(() => ui.toast('Follow the light. There’s a DJ who needs a ride.', false, 6000), 5000); };
  if (!save.licensed) ui.talk('Department of Mutant Vehicles', 'Okay. And what is it supposed to be?', [['A glue bottle', () => stamp('Uh huh. And the people on top are…')], ['Soft serve, technically', () => stamp('It says glue on the side. In very big letters.')], ['A cry for help', () => stamp('Third one today.')]]); else hello();
  function stamp(s) { ui.talk('Department of Mutant Vehicles', `${s} Fine. Five miles an hour, don’t park on anybody, and honk like you mean it. Approved.`, [['Honk like I mean it', () => { save.licensed = true; honk(); G.persist(); hello(); }]]); }
}
$('#start').onclick = begin;
let prev = 0, slow = 0, frames = 0;
function loop(now) { requestAnimationFrame(loop); if (G.pause) return; const raw = (now - prev) / 1000; prev = now; const dt = Math.min(.05, raw || .016); step(dt); renderer.render(scene, camera); if (++frames > 90 && raw < .25) { slow = damp(slow, raw, .8, raw); if (slow > .027 && dpr > 1) { dpr = Math.max(1, dpr - .25); slow = .016; frames = 0; resize(); } } }
world.setHour(G.hour, car); step(.016); renderer.compile(scene, camera); $('#start').disabled = false; $('#start').textContent = save.licensed ? 'Back to the dust' : 'Start driving'; requestAnimationFrame(loop);
setInterval(() => G.playing && G.persist(), 15000);
