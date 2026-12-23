// Swipe a sickle through wild wheat. Brittle ears spill their grain; tough ones reach the basket and get sown.
import { T, V, rng, noise, fbm, clamp, smooth, damp, lerp, paint, merge, toon, solid, terrain, scatter, roundTree, person, ridge, cloud, box, rod, crowd, setAt, meter, button, readout, shuffle, reduce } from './engine.js';
import { sfx } from './sound.js';

const COLS = 9, ROWS = 5, N = COLS * ROWS, FULL = 14, land = (x, z) => 0.05 * fbm(x, z) + smooth(5, 22, Math.hypot(x * 0.7, z)) * (0.8 + 2.6 * Math.max(0, 0.3 + fbm(x * 0.1, z * 0.1)));
function stalk(tough) { // tough ears stand up, fat and whole; brittle ones droop, thin and gappy
  const p = [], g = tough ? '#f0a91f' : '#e0c376', s = '#a99a3c'; for (let i = 0; i < 3; i++) { const a = i * 2.1, h = 0.95 + i * 0.09, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09; p.push(paint(rod(0.012, 0.02, h, 4, x, h / 2, z), s));
    const lean = tough ? 0 : 0.95, ear = []; for (let k = 0; k < 5; k++) for (const q of [-1, 1]) { if (!tough && (k + (q > 0)) % 3 === 0) continue; ear.push(paint(new T.IcosahedronGeometry(tough ? 0.062 : 0.04, 0).scale(0.9, 1.3, 0.9).rotateZ(-q * 0.4).translate(q * (tough ? 0.05 : 0.045), k * 0.075, 0), g, 0.15), paint(rod(0.004, 0.006, tough ? 0.16 : 0.26, 3).rotateZ(-q * 0.35).translate(q * 0.11, k * 0.075 + 0.12, 0), tough ? '#ffd45e' : '#f3e3ae')); }
    for (const e of ear) p.push(e.rotateZ(lean * (i % 2 ? 1 : -1)).translate(x, h, z)); }
  return merge(p);
}
export default {
  look: { touch: 'none', top: '#e59a55', mid: '#f4c06c', low: '#fbe3a4', disc: '#fff6cf', discAt: [0.45, 0.28, -1], halo: 1, hemi: ['#fff0c8', '#a88648', 1.6], sun: '#ffdf9a', sunPower: 3, sunAt: [0.75, 0.7, 0.35], shadow: 9, fogNear: 22, fogFar: 80 },
  build(ctx) {
    const { scene, dock, frame, tag, on, goal, win } = ctx, r = rng(7), dirt = new T.Color('#b98a4c'), dry = new T.Color('#d9b765'), green = new T.Color('#b5b254');
    scene.add(terrain({ w: 80, d: 56, z: -14, nx: 130, nz: 90, height: land, shade: (x, y, z, s, c) => { c.copy(dry).lerp(green, clamp(0.4 + fbm(x * 0.2, z * 0.2) * 1.4)); if (Math.abs(x) < 4.9 && Math.abs(z) < 2.7) c.copy(dirt); } }));
    scene.add(ridge(-90, 0, 12, '#c98a55', 3, 320, 0.03), ridge(-60, -1, 6, '#b98f4d', 9, 260, 0.05), scatter(roundTree('#8a9a3f', '#a3ae50', '#7a5030'), 46, 3, q => { const x = (q() - 0.5) * 46, z = -7 - q() * 20; return [x, land(x, z) - 0.05, z, 1.6 + q() * 1.2]; }));
    for (let i = 0; i < 3; i++) { const c = cloud(i + 2, '#fff3d8'); c.position.set(-9 + i * 10, 9 + i, -24); c.scale.setScalar(2.2); scene.add(c); }
    // round stone-and-mud houses
    [[-6.4, -4.6, 1.2], [-3.8, -6, 1], [6.6, -5.2, 1.3]].forEach(([x, z, s]) => { const h = solid([paint(rod(0.95, 1.05, 0.95, 11, 0, 0.47, 0), '#c79a68', 0.12), paint(new T.ConeGeometry(1.25, 0.8, 11).translate(0, 1.32, 0), '#a5793a', 0.16), paint(box(0.42, 0.66, 0.1, 0, 0.33, 1.02), '#5b3a22')]); h.position.set(x, land(x, z) - 0.05, z); h.scale.setScalar(s); scene.add(h); });
    const folk = [['#9a4a2c', '#ead2a0', -5.4, 0.6], ['#c9702e', '#f3e3ae', 5.6, -1.2]].map(([a, b, x, z]) => { const p = person(a, b, '#a9713f'); p.position.set(x, land(x, z), z); p.scale.setScalar(1.7); scene.add(p); return p; });
    // basket of cut ears
    const basket = solid([paint(new T.CylinderGeometry(0.72, 0.5, 0.62, 14, 1, true).translate(0, 0.31, 0), '#9a6a35', 0.25), paint(new T.TorusGeometry(0.72, 0.06, 6, 18).rotateX(Math.PI / 2).translate(0, 0.62, 0), '#7b4f25'), paint(new T.CircleGeometry(0.6, 14).rotateX(-Math.PI / 2).translate(0, 0.12, 0), '#6b4420')]); basket.material.side = T.DoubleSide; basket.position.set(4.6, 0.02, 3.35); scene.add(basket);
    const kinds = [stalk(false), stalk(true)], mat = toon(), bare = paint(rod(0.012, 0.02, 0.2, 4, 0, 0.1, 0), '#c9b060'), stubMat = toon(), grip = new T.CylinderGeometry(0.33, 0.33, 1.55, 6).translate(0, 0.75, 0), plants = [];
    for (let i = 0; i < N; i++) { const x = (i % COLS - (COLS - 1) / 2) * 1.02 + (r() - 0.5) * 0.3, z = (Math.floor(i / COLS) - (ROWS - 1) / 2) * 0.95 + (r() - 0.5) * 0.25, m = new T.Mesh(kinds[0], mat), h = new T.Mesh(grip); h.visible = false; m.castShadow = true; const g = new T.Group(); g.add(m, h); g.position.set(x, land(x, z), z); g.rotation.y = (r() - 0.5) * 0.7; const s = new T.Mesh(bare, stubMat); s.position.copy(g.position); scene.add(g, s); h.plant = plants.length; plants.push({ g, m, h, s, tough: false, cut: false, grow: 1, ph: r() * 6 }); }
    const grains = crowd(paint(new T.IcosahedronGeometry(0.045, 0), '#f3cf74'), 160), bits = []; grains.castShadow = false; scene.add(grains); let gi = 0; for (let i = 0; i < 160; i++) setAt(grains, i, 0, -9, 0, 0);
    let share = 3 / N, season = 1, got = [], flying = [], done = false; const shareBar = meter(dock, 'Tough ears in the field', [0.9, 1]), load = meter(dock, 'Your basket'), sow = button(dock, 'Sow this grain', () => next()), out = readout(dock);
    goal('Fill the basket, then sow it. Turn nine in ten of the ears tough.'); out.innerHTML = 'Swipe across the wheat to cut it. <b>Tough ears stand up straight and fat.</b> Brittle ones droop, and spill when touched.'; const label = tag('', V(4.6, 1.5, 3.35), 'slim');
    function plant() { const n = Math.round(share * N), who = shuffle(plants); who.forEach((p, i) => { p.tough = i < n; p.m.geometry = kinds[+p.tough]; p.cut = false; p.g.visible = true; p.grow = reduce ? 1 : -0.25 * Math.random(); }); got = []; tell(); }
    function tell() { const n = plants.filter(p => p.tough).length; shareBar.set(n / N, `${Math.round(n / N * 100)}%`); load.set(got.length / FULL, `${got.length} of ${FULL}`); sow.disabled = got.length < FULL || done; label.el.innerHTML = `<b>Season ${season}</b>`; }
    function cut(p) {
      if (p.cut || p.grow < 0.8 || got.length >= FULL || done) return; p.cut = true; p.g.visible = false; sfx('cut'); got.push(p.tough); const at = p.g.position;
      if (!p.tough) for (let i = 0; i < 9; i++) bits[gi++ % 160] = { p: V(at.x, at.y + 1, at.z), v: V((r() - 0.5) * 2.4, 1 + r() * 1.6, (r() - 0.5) * 2.4), age: 0 };
      const m = new T.Mesh(kinds[+p.tough], mat); m.position.copy(at); scene.add(m); flying.push({ m, a: at.clone(), k: 0, n: got.length }); tell(); if (got.length === FULL) { sfx('good'); const t = got.filter(Boolean).length; out.innerHTML = `<b>${t} of your ${FULL} ears are tough.</b> The brittle ones lost most of their grain on the way.`; }
    }
    function next() {
      if (got.length < FULL) return; const t = got.filter(Boolean).length, b = t / (t + 0.35 * (FULL - t)); share = clamp(0.62 * b + 0.38 * share, 1 / N, 1); season++; sfx('thud'); basket.children.slice().forEach(c => basket.remove(c)); plant();
      const pc = Math.round(share * 100); out.innerHTML = `<b>${pc}% of the new field is tough.</b> ${pc >= 90 ? '' : 'What fell on the ground came up too, so the old kind hangs on.'}`;
      if (share >= 0.895) { done = true; tell(); win(season <= 6 ? 3 : season <= 9 ? 2 : 1, `It took you ${season - 1} harvests. Real farmers, who weren’t trying to change anything, needed something like two thousand years.`); }
    }
    plant(); plants.forEach(p => { p.grow = 1; }); const grips = plants.map(p => p.h), slash = ray => { const h = ray.intersectObjects(grips.filter(g => !plants[g.plant].cut), false)[0]; if (h) cut(plants[h.object.plant]); };
    on({ targets: () => grips.filter(g => !plants[g.plant].cut), stroke: slash }); frame(12, 8.4, V(0.1, 0.9, 0.6), V(0.05, 0.52, 1), [0.5, 0.2]);
    window.play = { round() { plants.filter(p => p.tough).concat(plants.filter(p => !p.tough)).slice(0, FULL).forEach(p => { p.grow = 1; cut(p); }); next(); return share; } };
    return { update(dt, t) {
      plants.forEach(p => { if (p.grow < 1) p.grow = Math.min(1, p.grow + dt * 0.9); const k = smooth(0, 1, p.grow); p.g.scale.setScalar(Math.max(0.01, k)); p.g.rotation.z = Math.sin(t * 1.5 + p.g.position.x * 0.8 + p.ph * 0.15) * 0.06; });
      flying = flying.filter(f => { f.k = Math.min(1, f.k + dt * 2.2); const k = f.k, to = basket.position; f.m.position.set(lerp(f.a.x, to.x, k), lerp(f.a.y, 0.35, k) + Math.sin(k * Math.PI) * 1.6, lerp(f.a.z, to.z, k)); f.m.rotation.z = k * 1.3; if (k < 1) return true; scene.remove(f.m); f.m.position.set(Math.cos(f.n * 2.4) * 0.3, 0.1 + f.n * 0.012, Math.sin(f.n * 2.4) * 0.3); f.m.rotation.set(0.3 * Math.sin(f.n), f.n, 0.45); f.m.scale.setScalar(0.72); basket.add(f.m); return false; });
      bits.forEach((b, i) => { if (!b) return; b.age += dt; b.v.y -= 6 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.06) { b.p.y = 0.06; b.v.set(0, 0, 0); } setAt(grains, i, b.p.x, b.p.y, b.p.z, b.age > 6 ? 0 : 1); });
      folk.forEach((p, i) => { p.position.y = land(p.position.x, p.position.z) + Math.abs(Math.sin(t * 2 + i)) * 0.03; p.rotation.y = (i ? -0.9 : 0.9) + Math.sin(t * 0.6 + i) * 0.2; });
    } };
  },
};
