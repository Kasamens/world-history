// Send people out of Africa. You choose when they set off; the evidence says when they really arrived.
import { T, V, stars, slider, button, readout, meter, glow, clamp, smooth, damp, lerp, person, reduce } from '../stage.js';
import { earth, air, weather, spot, facing, nearest, NIGHT, R } from '../earth.js';
import { sfx } from '../sound.js';

// name, place, who can send people there, years ago, how close counts, what we know
const STEPS = [
  { id: 'africa', name: 'East Africa', at: [6, 37] },
  { id: 'levant', name: 'Middle East', at: [31, 41], from: 'africa', when: 60, near: 10, why: 'The lasting spread out of Africa came about 70,000 to 50,000 years ago. Earlier visits left little trace.' },
  { id: 'india', name: 'South Asia', at: [21, 78], from: 'levant', when: 55, near: 10, why: 'The date here is hotly debated. Genes point to around 50,000 to 60,000 years ago.' },
  { id: 'sunda', name: 'Southeast Asia', at: [3, 109], from: 'india', when: 52, near: 10, why: 'Borneo, Java and Sumatra were hills on one big peninsula. Paintings on nearby Sulawesi are at least 51,000 years old.' },
  { id: 'sahul', name: 'Australia', at: [-20, 134], from: 'sunda', when: 55, near: 11, why: 'Between 65,000 and 50,000 years ago. Even with the sea so low, they had to cross open water by raft or boat.' },
  { id: 'europe', name: 'Europe', at: [47, 14], from: 'levant', when: 45, near: 7, why: 'About 45,000 years ago. Neanderthals already lived here and were gone some 5,000 years later.' },
  { id: 'siberia', name: 'Siberia', at: [60, 104], from: 'levant', when: 45, near: 9, why: 'A thigh bone from Ust’-Ishim is about 45,000 years old. Warm fitted clothes made it possible.' },
  { id: 'beringia', name: 'Beringia', at: [65, -172], from: 'siberia', when: 25, near: 9, why: 'People lived on this dry, grassy plain between Asia and Alaska around 25,000 years ago, perhaps for thousands of years.' },
  { id: 'north', name: 'North America', at: [38, -101], from: 'beringia', when: 22, near: 6, why: 'Footprints at White Sands are 21,000 to 23,000 years old. They probably came down the coast, past the ice.' },
  { id: 'south', name: 'South America', at: [-22, -60], from: 'north', when: 15, near: 5, why: 'People had reached the far south by about 14,500 years ago, though the best-known site, Monte Verde, is still argued over.' },
];
// how cold the world was, thousands of years ago (rough)
const cold = y => y > 60 ? 0.45 : y > 30 ? lerp(0.75, 0.45, (y - 30) / 30) : y > 20 ? lerp(1, 0.75, (y - 20) / 10) : clamp((y - 10) / 10) ** 0.8;

export default {
  look: NIGHT,
  build(ctx) {
    const { scene, dock, frame, tag, press, turn, view, sun, camera } = ctx, dir = V(0, 0.1, 1), by = Object.fromEntries(STEPS.map(s => [s.id, s]));
    scene.add(stars(900, 8, 1.5, -1)); const ball = earth(); const sky = weather(9, 20); scene.add(ball, air('#b7a2ff'), sky);
    const seen = at => at.clone().normalize().dot(camera.position.clone().normalize()) > 0.25, up = V(0, 1, 0);
    let year = 70, chill = 0.45, pick = null, good = 0, walk = null; const there = new Set(['africa']);
    const people = (at, n) => { const g = new T.Group(); for (let i = 0; i < n; i++) { const p = person(['#b4562e', '#8a4a2a', '#c98a3a'][i % 3], ['#f0c46a', '#e8e0cc', '#d9643a'][i % 3], ['#6b3f26', '#7d4c30', '#5d3622'][i % 3], [{ wear: 'kilt', bare: true, hold: 'staff', arms: [0.2, 0.9], hat: 'band' }, { wear: 'dress', hat: 'bun', hold: 'basket', arms: [1, 1] }, { wear: 'kilt', bare: true, hold: 'pole', arms: [0.3, 1], hair: '#1c1412' }][i % 3]); p.scale.setScalar(0.66); p.position.set((i - (n - 1) / 2) * 0.24, 0, (i % 2) * 0.13); g.add(p); } g.position.copy(at); g.quaternion.setFromUnitVectors(up, at.clone().normalize()); scene.add(g); return g; };
    people(spot(...by.africa.at, R * 1.015), 3);
    const tags = STEPS.map(s => { const g = press(s.name, spot(...s.at, R * 1.17), '', () => choose(s)); g.s = s; g.off = () => !seen(spot(...s.at)); return g; });
    ctx.goal('Choose a glowing place, set the date you think people first lived there, then send them.');
    const time = slider(dock, { id: 'years', label: 'People arrive', min: 10, max: 75, step: 1, value: year, show: v => `${v},000 years ago`, on: v => { year = v; } });
    const send = button(dock, 'Choose a place first', () => go()), score = meter(dock, 'Close guesses'), out = readout(dock); send.disabled = true; out.textContent = 'Watch the ice and the coastlines as you move the date. Drag to turn the globe.';
    const open = s => s.from && !there.has(s.id) && there.has(s.from);
    function paint() { tags.forEach(g => { const s = g.s, o = open(s); g.hidden = !o && !there.has(s.id); g.b.disabled = !o; g.el.classList.toggle('hot', s === pick); g.el.classList.toggle('done', there.has(s.id) && !!s.ok); g.b.innerHTML = there.has(s.id) && s.when ? `${s.name}<small>${s.when},000 years ago</small>` : s.name; }); score.set(good / 9, `${good} of ${there.size - 1}`); }
    function choose(s) { if (walk || !open(s)) return; sfx('tap'); pick = s; const [y, p] = facing(...s.at, dir); turn(nearest(view.yaw.to, y), p); send.disabled = false; send.textContent = `Send them to ${s.name}`; paint(); }
    function go() {
      if (!pick || walk) return; const s = pick, a = spot(...by[s.from].at).normalize(), b = spot(...s.at).normalize(), n = 40, pts = []; pick = null; send.disabled = true; send.textContent = 'On the way…'; sfx('tap');
      for (let i = 0; i <= n; i++) { const k = i / n, v = a.clone().lerp(b, k).normalize().applyAxisAngle(a.clone().cross(b).normalize(), 0); pts.push(v.multiplyScalar(R * (1.035 + 0.03 * Math.sin(k * Math.PI)))); }
      const line = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, 0.035, 5), new T.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); line.geometry.setDrawRange(0, 0); scene.add(line); walk = { s, pts, line, k: 0, who: people(pts[0], 3) };
    }
    function arrive() {
      const { s } = walk; walk = null; there.add(s.id); const off = Math.abs(year - s.when), ok = off <= s.near; s.ok = ok; if (ok) good++; sfx(ok ? 'good' : 'bad');
      out.innerHTML = `<b>${ok ? 'Close.' : year > s.when ? 'Too early.' : 'Too late.'}</b> ${s.why}`; year = s.when; time.set(year); send.textContent = 'Choose the next place'; paint();
      if (there.size === STEPS.length) ctx.win(good >= 7 ? 3 : good >= 4 ? 2 : 1, `Nine journeys, ${good} dated about right. The dates themselves are still being argued over, so you are in good company.`);
    }
    STEPS.forEach(s => { delete s.ok; }); paint(); const first = facing(18, 40, dir); view.yaw.v = view.yaw.to = first[0]; view.pitch.v = view.pitch.to = first[1];
    frame(12.4, 12.4, V(0, 0, 0), dir, [99, 1.1, true]); let shown = -1;
    ctx.debug = { solve(d = 0) { const s = STEPS.find(open); year = s.when + d; time.set(year); choose(s); go(); } }; window.play = ctx.debug;
    return { still: false, update(dt, t) {
      sky.rotation.y = t * 0.004;
      chill += (cold(year) - chill) * damp(4, dt); if (Math.abs(chill - shown) > 0.012) { shown = chill; ball.cold(chill); }
      sun.position.copy(camera.position).normalize().multiplyScalar(40).applyAxisAngle(up, -0.75); sun.position.y += 16;
      if (walk) { walk.k = reduce ? 1 : Math.min(1, walk.k + dt / 2.2); const i = Math.min(walk.pts.length - 1, Math.floor(walk.k * (walk.pts.length - 1))), p = walk.pts[i]; walk.who.position.copy(p).addScaledVector(p.clone().normalize(), -0.06 + Math.abs(Math.sin(t * 9)) * 0.03); walk.who.quaternion.setFromUnitVectors(up, p.clone().normalize()); walk.line.geometry.setDrawRange(0, Math.floor(walk.k * 60) * 30); if (walk.k >= 1) arrive(); }
      tags.forEach(g => { if (open(g.s) && g.s !== pick) g.b.style.boxShadow = `0 0 0 ${3 + 2 * Math.sin(t * 4)}px #ffd23fcc`; else g.b.style.boxShadow = ''; });
    } };
  },
};
