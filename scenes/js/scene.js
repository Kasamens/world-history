// What every place shares: people and animals on their posts and paths, fires, the hour, and the frame that ties them to the story clock.
import { T, V, clamp, lerp, smooth, clock, small, puffs, many, put, part, pole, skin, build } from './engine.js';
import { crowd } from './people.js';
import { herd } from './land.js';
export const track = (p, keys) => { let i = 0; while (i < keys.length - 2 && p >= keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]]; return lerp(a[1], b[1], clamp((p - a[0]) / (b[0] - a[0] || 1))); };
export const box2 = (x, z, a, b, w, d) => Math.max(Math.abs(x - a) - w, Math.abs(z - b) - d);
// a smooth path over the ground; at(s, side) gives the spot s metres along it
export function route(points, land, { closed = false, step = 0.8, over = null } = {}) {
  const c = new T.CatmullRomCurve3(points.map(p => V(p[0], 0, p.at(-1))), closed, 'centripetal'), L0 = c.getLength(), n = Math.max(8, Math.ceil(L0 / step)), P = []; c.arcLengthDivisions = n * 4; c.updateArcLengths(); for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n); P.push([q.x, q.z]); }
  return { L: L0, P, at(s, side = 0, out = {}) { s = closed ? ((s % L0) + L0) % L0 : clamp(s, 0, L0); const f = Math.min(n - 1e-4, s / L0 * n), i = Math.floor(f), k = f - i, A = P[i], B = P[i + 1], a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 2)], dx = lerp(B[0] - a[0], b[0] - A[0], k), dz = lerp(B[1] - a[1], b[1] - A[1], k), l = Math.hypot(dx, dz) || 1; out.x = lerp(A[0], B[0], k) - dz / l * side; out.z = lerp(A[1], B[1], k) + dx / l * side; out.a = Math.atan2(dx, dz); out.y = (over ?? land)(out.x, out.z); return out; },
    near(x, z) { let d = 1e9; for (const p of P) d = Math.min(d, (p[0] - x) ** 2 + (p[1] - z) ** 2); return Math.sqrt(d); } };
}
const h1 = x => { const v = Math.sin(x * 78.233) * 43758.5453; return v - Math.floor(v); };
export function scene(st, kit, o) {
  const who = crowd(o.max ?? (small ? 160 : 320), kit, o.crowd), beasts = o.beasts ? herd(o.beasts, o.many ?? 48) : null, air = puffs(small ? 160 : 340), S = { p: 0, i: 0, k: 0, hour: 9, hero: null }, land = o.land, fires = [], q = {}; st.scene.add(who.mesh, air.mesh); if (beasts) st.scene.add(beasts.mesh); let last = -99, seed = 0, tick = 0;
  st.onLight.push(D => { air.light.copy(D.sun).multiplyScalar(0.12 + D.power * 0.16).add(new T.Color(D.low).multiplyScalar(0.25)); for (const f of fires) f.dark = D.night; });
  const w = { S, land, who, air, st, fires,
    // someone at a post. more: { y, seed, speed, face, size, phase }
    man(name, x, z, a, move = 'stand', m = {}) { const n = m.seed ?? h1(++seed * 1.7 + x * 0.013) * 0.98 + 0.01, y = m.y ?? land(x, z); who.add(x, y, z, a, 0, m.phase ?? n, m.speed ?? 2.2, n, { style: name, move, face: m.face ?? 0, size: m.size, real: m.real }); return { x, y, z, a }; },
    hero(name, x, z, a, move, m = {}) { return S.hero = w.man(name, x, z, a, move, { seed: 0.31, ...m }); },
    // someone walking a path; s is how far along, in metres
    walk(name, r, s, m = {}) { r.at(s, m.side ?? 0, q); const n = m.seed ?? h1(++seed * 1.7) * 0.98 + 0.01, go = m.stop ? 0 : 1; if (m.y !== undefined) q.y = m.y; who.add(q.x, q.y + (m.up ?? 0), q.z, q.a + (m.turn ?? 0) + (m.back ? Math.PI : 0), 0, go ? s / (m.stride ?? 1.35) + n : n, go ? 0 : 2, n, { style: name, move: go ? m.move ?? 'walk' : m.rest ?? 'stand', face: m.face ?? 0, size: m.size, real: m.real }); const at = { x: q.x, y: q.y + (m.up ?? 0), z: q.z, a: q.a }; if (m.hero) S.hero = at; return at; },
    beast(kind, x, z, a, m = {}) { beasts.add(kind, x, m.y ?? land(x, z), z, a, m.phase ?? 0, m.go ?? 0, m.size ?? 1, m.tint, m.down ?? 0); return { x, y: m.y ?? land(x, z), z, a }; },
    trek(kind, r, s, m = {}) { r.at(s, m.side ?? 0, q); beasts.add(kind, q.x, q.y, q.z, q.a, s / beasts.stride(kind) + (m.phase ?? 0), m.go ?? 1, m.size ?? 1, m.tint, m.down ?? 0); return { ...q }; },
    // an open fire: wood, embers, light, sparks
    fire(x, z, size = 1, m = {}) { const y = m.y ?? land(x, z), l = new T.PointLight('#ffb878', 0, 26 * size, 1.8); l.position.set(x, y + 0.9 * size, z); st.scene.add(l); if (!m.bare) st.scene.add(build([...Array.from({ length: 7 }, (_, i) => { const a = i * 0.9; return pole([x + Math.cos(a) * 0.55 * size, y + 0.04, z + Math.sin(a) * 0.55 * size], [x - Math.cos(a) * 0.08 * size, y + 0.34 * size, z - Math.sin(a) * 0.08 * size], 0.05 * size, 0.04 * size, 'wood', '#5a4434', 7); }), ...Array.from({ length: m.stones ?? 9 }, (_, i) => { const a = i * 0.698; return part(new T.IcosahedronGeometry(0.15 * size, 1).scale(1, 0.7, 1).rotateY(i).translate(x + Math.cos(a) * 0.72 * size, y + 0.05, z + Math.sin(a) * 0.72 * size), 'stone', '#8a7d70'); })])); const f = { x, y, z, size, l, dark: 0, on: m.on ?? (() => true), lit: m.lit ?? 26 }; fires.push(f); return f; },
    smoke(x, y, z, m = {}) { air.emit(x, y, z, { vx: 0.5, vy: 1.1, vz: 0.2, s: 0.35, grow: 0.7, life: 5, a: 0.2, c: '#b9b2a8', ...m }); },
    dust(x, y, z, m = {}) { air.emit(x, y, z, { vy: 0.25, vx: 0.3, s: 0.3, grow: 0.5, life: 2, a: 0.16, c: '#cdb48c', ...m }); },
    set(p, dt) {
      S.p = p; S.i = Math.min(o.hours.length - 1, Math.floor(p)); S.k = p - S.i; const [a, b] = o.hours[S.i]; S.hour = lerp(a, b, S.k); seed = 0; S.hero = null; if (Math.abs(S.hour - last) > 0.004) { last = S.hour; st.gain = typeof o.gain === 'function' ? o.gain(S) : o.gain ?? 1; st.hour(S.hour); o.sky?.(st, S); } who.eye.copy(st.camera.position); who.start(); if (beasts) { beasts.eye.copy(st.camera.position); beasts.start(); }
      tick += dt; S.puff = tick > 0.09; if (S.puff) tick = 0; o.frame(w, S, dt, clock.value); who.end(); beasts?.end(); for (const t of o.trees ?? []) t.sow(st.camera.position);
      for (const f of fires) { const on = f.on(S); f.l.intensity = on ? (6 + f.lit * f.dark) * f.size * (0.85 + 0.15 * Math.sin(clock.value * 11 + f.x) * Math.sin(clock.value * 7.3)) : 0; if (on && S.puff) { air.emit(f.x + (Math.random() - 0.5) * 0.35 * f.size, f.y + 0.16 * f.size, f.z + (Math.random() - 0.5) * 0.35 * f.size, { vy: 1.05 * f.size, vx: 0.1, s: 0.24 * f.size, grow: -0.22 * f.size, life: 0.75, a: 0.85, c: '#ff9838', glow: 7 }); if (f.size > 0.3) air.emit(f.x, f.y + 0.2, f.z, { vy: 0.9, vx: (Math.random() - 0.5) * 0.4, s: 0.13 * f.size, grow: -0.1, life: 0.55, a: 0.9, c: '#ffd070', glow: 10 }); if (Math.random() < 0.3) w.smoke(f.x, f.y + 1.1 * f.size, f.z, { a: 0.12, s: 0.25 * f.size }); if (f.size > 0.3 && f.dark > 0.3 && Math.random() < 0.2) air.emit(f.x, f.y + 0.6, f.z, { vy: 1.9, vx: Math.random() - 0.4, vz: Math.random() - 0.5, s: 0.02, grow: 0, life: 1.8, a: 1, c: '#ffb050', glow: 16 }); } }
      air.step(dt); return S;
    },
    bottom: o.bottom ?? -1e3, sound: o.sound, turn: o.turn, lead: o.lead, count: () => who.count() }; Object.assign(w, o.extra); return w;
}
// ---------- how a chapter is filmed: close on a person, then a wide view, or any list of cuts ----------
export const close = (to, a, b, more = {}) => ({ to, on: 'hero', a, b, ...more }), wide = (a, b, more = {}) => ({ a, b, ...more }), over = (a, b, more = {}) => ({ a, b, ground: true, ...more });
export const on = (who, a, b, more = {}) => ({ on: typeof who === 'string' && who !== 'hero' ? S => S[who] : who, a, b, ...more }), near = (c, x, z, r) => clamp(1 - Math.hypot(c.x - x, c.y, c.z - z) / r);
