// Everything made of DOM: heads-up display, dialogs, the garage, the map.
import { clamp, at } from './kit.js';
import { PARTS } from './car.js';
import { DJS, ART, FLAVORS } from './content.js';
import { FENCE, TEMPLE } from './world.js';

export const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
const I = {
  cam: icon('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>'), menu: icon('<path d="M14.5 6.5a4.5 4.5 0 0 0-6 5.6L3 17.6 6.4 21l5.5-5.5a4.5 4.5 0 0 0 5.6-6l-2.8 2.8-3-3z"/>'),
  fire: icon('<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1-5 1-8z"/>'), honk: icon('<path d="M4 10v4h3l7 5V5l-7 5z"/><path d="M17.5 9a4 4 0 0 1 0 6M20 6.500a8 8 0 0 1 0 11"/>'),
  cone: icon('<path d="M7.500 12 12 22l4.500-10z"/><path d="M6 12c-1-3 2-3.500 2-3.500C7 6 10 5.500 10 5.500 10 3 13 2 13 2c0 2 2 2 1.500 4 0 0 2.500 0 2 2.500 0 0 2.500.5 1.500 3.500z"/>'), go: icon('<path d="M13 3 5 14h6l-1 7 9-12h-6z"/>'),
};

export class UI {
  constructor(G) {
    this.G = G; $('#bcam').innerHTML = I.cam; $('#bmenu').innerHTML = I.menu; $('#bfire').innerHTML = I.fire; $('#bhonk').innerHTML = I.honk; $('#bcone').innerHTML = I.cone; $('#bgo').innerHTML = I.go; this.muted(false);
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) document.body.classList.add('mouse');
    $('#keys').innerHTML = [['WASD', 'drive'], ['Space', 'squeeze'], ['F', 'cone'], ['H', 'honk'], ['R', 'flames'], ['B', 'build a drop'], ['E', 'do the thing'], ['C', 'camera']].map(k => `<kbd>${k[0]}</kbd>${k[1]}`).join('<br>');
    this.mapBg = this.drawMap(); this.last = {}; this.recent = {};
  }
  muted(m) { $('#bmute').innerHTML = icon('<path d="M4 10v4h3l5 4V6L7 10z"/>' + (m ? '<path d="m16 10 5 5m0-5-5 5"/>' : '<path d="M16 9.500a4 4 0 0 1 0 5M18.500 7a8 8 0 0 1 0 10"/>')); }
  // Tap the map to grow it, tap something on it to head there.
  mapTap(e) { const m = $('#map'), G = this.G; if (!m.classList.contains('big')) { m.classList.add('big'); return; } const r = m.getBoundingClientRect(), s = 240 / r.width / this.mk, x = ((e.clientX - r.left) - r.width / 2) * s, z = ((e.clientY - r.top) - r.height / 2) * s; m.classList.remove('big'); if (Math.hypot(x, z) > 735) return; const near = [...G.djs.filter(d => !G.save.djs[d.id]?.crew).map(d => ({ x: d.x, z: d.z, id: d.id })), ...G.riders.map(p => ({ x: p.x, z: p.z, id: 'r' + p.i }))].map(q => ({ ...q, d: Math.hypot(q.x - x, q.z - z) })).sort((a, b) => a.d - b.d)[0]; if (near && near.d < 45) { G.pin = null; G.track = near.id; } else { G.track = null; const l = Math.hypot(x, z), k = l > 600 ? 600 / l : 1; G.pin = { x: x * k, z: z * k, text: 'Where you pointed', c: '#ffffff', id: 'pin', r: 16 }; } }
  set(sel, v) { if (this.last[sel] !== v) { this.last[sel] = v; $(sel).innerHTML = v; } }
  toast(text, big, ms) { if (this.recent[text] > performance.now() - 6000) return; this.recent[text] = performance.now(); const b = $('#toasts'), d = document.createElement('div'); d.textContent = text; if (big) d.className = 'big'; b.append(d); while (b.children.length > (innerWidth < 600 || innerHeight < 480 ? 1 : 3)) b.firstChild.remove(); setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 400); }, ms || (big ? 4200 : 2600 + text.length * 32)); }
  talk(name, text, btns) { const t = $('#talk'); t.classList.remove('off'); t.style.animation = 'none'; t.offsetWidth; t.style.animation = ''; t.querySelector('h3').textContent = name; t.querySelector('p').textContent = text; const r = t.querySelector('.row'); r.innerHTML = ''; for (const [l, fn, c] of btns) { const b = document.createElement('button'); b.textContent = l; if (c) b.className = c; b.onclick = () => { t.classList.add('off'); this.talking = false; this.G.audio.tone('sine', 520, 760, .08, .2); fn && fn(); }; r.append(b); } this.talking = true; }

  drawMap() {
    const c = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d'), k = this.mk = 112 / 720; g.translate(120, 120); g.lineCap = 'round';
    g.strokeStyle = '#ff9a4a'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 5; i++) { const a = i / 5 * 6.2832, q = FENCE / Math.cos(Math.PI / 5) * k; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } g.stroke();
    const A = h => h / 12 * 6.2832 - Math.PI / 2; g.strokeStyle = '#d9b98a'; for (const r of [266, 296, 330, 364, 398, 428]) { g.lineWidth = r === 266 ? 4 : 2; g.beginPath(); g.arc(0, 0, r * k, A(2), A(10)); g.stroke(); } g.lineWidth = 1.5; for (let h = 2; h <= 10; h += .5) { const p = at(h, 262), q = at(h, 430); g.beginPath(); g.moveTo(p.x * k, p.z * k); g.lineTo(q.x * k, q.z * k); g.stroke(); }
    g.fillStyle = '#39f0d0'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.fillStyle = '#ffd08a'; g.fillRect(TEMPLE.x * k - 5, TEMPLE.z * k - 5, 10, 10); return c;
  }
  map(o) {
    const g = $('#map').getContext('2d'), k = this.mk; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 240, 240); g.drawImage(this.mapBg, 0, 0); g.translate(120, 120); const dot = (x, z, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(x * k, z * k, r, 0, 7); g.fill(); };
    for (const a of o.art) dot(a.x, a.z, a.seen ? a.color : '#ffffff70', 4); for (const d of o.djs) { g.strokeStyle = '#fff'; g.lineWidth = 2; dot(d.x, d.z, d.color, 6); g.stroke(); } for (const r of o.riders) dot(r.x, r.z, '#ffd52e', 5);
    if (o.goal) { g.strokeStyle = '#ffd52e'; g.lineWidth = 4; g.beginPath(); g.arc(o.goal.x * k, o.goal.z * k, 9 + Math.sin(o.t * 5) * 3, 0, 7); g.stroke(); }
    g.save(); g.translate(o.x * k, o.z * k); g.rotate(-o.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#ff4fa3'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath(); g.stroke(); g.fill(); g.restore();
  }

  // ---- garage
  sheet(tab) {
    const G = this.G, s = $('#sheet'), S = G.save; if (!tab) { s.classList.add('off'); this.open = null; document.body.classList.remove('sheeted'); G.persist(); return; } document.body.classList.add('sheeted'); $('#map').classList.remove('big'); const same = this.open === tab; this.open = tab; const top = same ? s.querySelector('main')?.scrollTop : 0; s.classList.remove('off');
    const tabs = [['car', 'Car'], ['djs', 'DJs'], ['log', 'Log'], ['time', 'Time']];
    let h = `<header>${tabs.map(t => `<button data-t="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]}</button>`).join('')}<button class="x" data-x>Drive</button></header><main>`;
    if (tab === 'car') {
      h += `<div class="sec"><label for="gname">Name on the side</label><input id="gname" maxlength="14" autocomplete="off" value="${esc(S.cfg.name)}"></div>`;
      for (const p of PARTS) if (!p.only || p.only.includes(S.cfg.body)) h += `<div class="sec"><span>${p.label}</span><div class="opts">${p.opts.map(o => p.type === 'color' ? `<button class="sw ${S.cfg[p.key] === o ? 'on' : ''}" style="background:${o}" data-k="${p.key}" data-v="${o}" aria-label="${p.label} ${o}"></button>` : (() => { const lock = p.key === 'body' ? !!G.bodyLock(o[0]) : o[2] && !G.has(o[2]); return `<button class="op ${S.cfg[p.key] === o[0] ? 'on' : ''} ${lock ? 'lock' : ''}" data-k="${p.key}" data-v="${o[0]}" ${lock ? `data-lock="${o[2] || o[0]}"` : ''}>${o[1]}${lock ? ', locked' : ''}</button>`; })()).join('')}</div></div>`;
      h += `<div class="sec opts"><button class="op" data-rand>Surprise me</button><button class="op" data-reset>Back to the original</button></div>`;
    }
    if (tab === 'djs') h += `<ul>${DJS.map(d => { const st = S.djs[d.id] || {}, on = G.dj === d; return `<li class="line"><div><b>${st.met || st.crew ? esc(d.name) : 'Somebody at ' + G.addr(d)}</b><small>${st.met || st.crew ? d.genre : 'Not met yet'}${st.crew ? st.gift ? '. Crew for life' : '. Fill the hype bar for a gift' : st.met && d.need ? '. ' + d.need : ''}</small></div>${st.crew ? `<button class="pill" data-dj="${d.id}">${on ? 'Take a break' : 'Play'}</button>` : `<button class="pill" data-go="${d.id}">Find</button>`}</li>`; }).join('')}</ul>`;
    if (tab === 'log') { const st = S.stats; h += `<h3>This is your ${['first', 'second', 'third', 'fourth', 'fifth'][S.year - 1] || S.year + 'th'} year</h3><ul><li>${st.cones} cones given away, ${st.toppled} dropped</li><li>${st.riders} people taken somewhere</li><li>${st.stuck} people stuck to the car, all fine with it</li><li>${st.moop} pieces of trash collected by being sticky</li><li>${st.drops} drops dropped, ${st.sets} legendary sets</li><li>${st.hoops} hoops driven through</li></ul><h3>Art found, ${S.art.length} of ${ART.length}</h3><ul>${ART.map(a => S.art.includes(a.id) ? `<li><b>${a.name}</b><small>${a.blurb}</small></li>` : `<li><b>Something at ${G.addr(a)}</b></li>`).join('')}</ul><h3>Gifts people pressed into your hands</h3><ul>${S.gifts.length ? S.gifts.map(g => `<li>${esc(g)}</li>`).join('') : '<li>None yet. Give somebody a ride.</li>'}</ul>`; }
    if (tab === 'time') h += `<h3>${G.clockText()}</h3><p>The Man burns Saturday night. The Temple burns Sunday. Then everyone goes home.</p><div class="opts"><button class="op" data-nap="5.2">Nap until sunrise</button><button class="op" data-nap="12">Nap until noon</button><button class="op" data-nap="18.6">Nap until sunset</button><button class="op" data-nap="burn">Sleep until burn night</button></div><h3>Sound</h3><div class="opts"><button class="op" data-mute>${G.muted ? 'Unmute' : 'Mute'}</button></div>`;
    s.innerHTML = h + '</main>'; if (top) s.querySelector('main').scrollTop = top;
    const inp = $('#gname'); if (inp) { inp.oninput = () => { S.cfg.name = inp.value; clearTimeout(this.nt); this.nt = setTimeout(() => G.rebuild(), 250); }; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); }; }
    s.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset; G.audio.tone('sine', 480, 700, .07, .15);
      if (D.t) this.sheet(D.t); else if ('x' in D) this.sheet(); else if (D.lock?.startsWith('vibes:')) this.toast(`Unlocks at ${D.lock.slice(6)} good vibes. You have ${S.vibes}.`); else if (D.lock === 'umbrella') this.toast('Be near the Man on Saturday night.'); else if (D.lock === 'lantern') this.toast('Be near the Temple on Sunday night.'); else if (D.lock && D.k === 'body') this.toast(G.bodyLock(D.v)); else if (D.k === 'body') { G.pickBody(D.v); this.sheet('car'); } else if ('rand' in D) { G.shuffle(); this.sheet('car'); } else if (D.lock) { const d = DJS.find(q => q.id === D.lock); this.toast(d ? `That one is a gift from ${S.djs[d.id]?.met ? d.name : 'a DJ you haven’t met'}. Play them a full hype bar.` : 'Go ask the kazoo people at 8:45.'); } else if (D.k) { S.cfg[D.k] = D.v; if (D.k === 'horn') G.audio.horn(D.v); G.rebuild(); this.sheet('car'); }
      else if ('reset' in D) { G.resetCar(); this.sheet('car'); } else if (D.dj) { const d = DJS.find(q => q.id === D.dj); G.board(G.dj === d ? null : d); this.sheet('djs'); } else if (D.go) { G.track = D.go; this.sheet(); } else if (D.nap) { this.sheet(); G.nap(D.nap); } else if ('mute' in D) { G.mute(); this.sheet('time'); }
    };
  }
  serveUI(on) { $('#serve').classList.toggle('off', !on); document.body.classList.toggle('serving', on); if (on) { $('#flav').innerHTML = FLAVORS.map(f => `<button data-f="${f.id}" style="background:${f.a}">${f.name}<span>${f.sub}</span></button>`).join(''); } }
}
