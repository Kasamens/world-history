// The settlement itself: map, villagers, gathering, building, ages. No drawing here, so it can run without a browser.
export const N = 52;
export const rng = seed => { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; }

// ---------- the place being played: towns.js describes each one, settle() chooses it ----------
export let W, COST, SIZE, TIME, AGES, FORD;
export function settle(town) { W = town; ({ cost: COST, size: SIZE, time: TIME, ages: AGES, ford: FORD } = town); }
export const riverD = (x, z) => W.riverD(x, z), ground = (x, z) => W.ground(x, z); // under 0 is water; height of the ground

const RATE = { tree: 0.75, stone: 0.7, bush: 1, wheat: 0.95, gazelle: 1.5, field: 1.15 }, GIVES = { tree: 'wood', stone: 'stone', bush: 'food', wheat: 'food', gazelle: 'food', field: 'food' };
const STOCK = { tree: 90, stone: 260, bush: 110, wheat: 45, gazelle: 90 }, LOAD = 10, SPEED = 1.75, GROW = 11, YIELD = 55;
export { STOCK, YIELD };

export function createGame(seed = 11) {
  const r = rng(seed), all = new Map(), blocked = new Uint8Array(N * N), seen = new Uint8Array(N * N), now = new Uint8Array(N * N); let next = 1, fogIn = 0, wait = 0;
  const g = { town: W, has: {}, flood: 0, all, blocked, seen, now, t: 0, store: { food: 80, wood: 60, stone: 0, ...W.store }, age: 0, sickles: !W.tough, seed: W.tough ? 0.05 : 1, harvests: 0, basketHarvests: 0, gathered: { food: 0, wood: 0, stone: 0 }, events: [], over: false, history: [], fogTick: 0, mapTick: 0 };
  const say = (kind, o = {}) => g.events.push({ kind, ...o }), at = (x, z) => Math.floor(x) + Math.floor(z) * N, inside = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
  const add = o => { o.id = next++; all.set(o.id, o); return o; };
  g.list = (...types) => [...all.values()].filter(o => types.includes(o.type));
  const wet = (i, j) => riverD(i + 0.5, j + 0.5) < 0.1 && Math.abs(i + 0.5 - FORD) > 2.2;
  g.wet = wet;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (wet(i, j)) blocked[i + j * N] = 1;
  const open = (i, j) => inside(i, j) && !blocked[i + j * N], used = new Set();
  function resource(type, i, j, far) { if (!open(i, j) || used.has(i + j * N) || riverD(i + 0.5, j + 0.5) < 0.6) return null; used.add(i + j * N); if (type !== 'wheat') blocked[i + j * N] = 1; const o = add({ type, x: i + 0.5, z: j + 0.5, s: 1, left: STOCK[type], full: STOCK[type], look: r(), far }); return o; }

  // ---------- setting out the map ----------
  const hall = add({ type: 'hall', x: 25, z: 29, s: 4, done: 1, queue: [], rally: null }); for (let j = 27; j < 31; j++) for (let i = 23; i < 27; i++) { blocked[i + j * N] = 1; }
  const far = (i, j, d) => Math.hypot(i - 25, j - 29) > d, grove = (x, z, s, away) => { for (let j = Math.floor(z - s); j <= z + s; j++) for (let i = Math.floor(x - s * 1.25); i <= x + s * 1.25; i++) { const d = Math.hypot((i - x) / 1.25, j - z) / s + noise(i * 0.5, j * 0.5) * 0.35; if (d < 0.85 && r() < (W.dense ?? 0.8) && far(i, j, 7.5)) resource('tree', i, j, away); } };
  const patch = (x, z, n) => { for (let k = 0; k < n * 3; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 3.4; if (k < n * 2) resource('wheat', Math.floor(x + Math.cos(a) * d * 1.2), Math.floor(z + Math.sin(a) * d * 0.7)); } };
  W.lay({ r, resource, grove, patch, far, add, block: (x, z, s) => { for (let j = z - s / 2; j < z + s / 2; j++) for (let i = x - s / 2; i < x + s / 2; i++) blocked[i + j * N] = 1; } });
  const unit = (type, x, z, o) => add({ type, x, z, s: 0.4, face: r() * 6.28, path: null, job: null, moving: false, act: '', ...o });
  const villager = (x, z) => unit('villager', x, z, { carry: 0, what: null, look: Math.floor(r() * 6), task: null, work: 0 });
  [[23.5, 32.4], [25, 32.8], [26.6, 32.5], [28, 31.5], [22.4, 31.6]].forEach(p => villager(...p)); unit('dog', 27.8, 32.6, {});
  for (const [x, z, n] of W.herds) for (let k = 0; k < n; k++) { const a = r() * 6.28, i = x + Math.cos(a) * 2, j = z + Math.sin(a) * 1.6; if (open(Math.floor(i), Math.floor(j))) unit('gazelle', i, j, { home: [x, z], left: STOCK.gazelle, full: STOCK.gazelle, alive: true, look: r() }); }

  // ---------- finding a way: A* over the tiles, then pull the string tight ----------
  const cost = new Float32Array(N * N), from = new Int16Array(N * N), DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
  function clear(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d * 5); for (let k = 0; k <= n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n); for (const [ox, oz] of [[0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) if (!open(Math.floor(x + ox), Math.floor(z + oz))) return false; } return true; }
  function route(u, done, tx, tz) { // done(i, j) says whether a tile is good enough; tx, tz steer the search
    const s = at(u.x, u.z); cost.fill(Infinity); cost[s] = 0; const heap = [[0, s]], h = (i, j) => Math.max(0, Math.hypot(i + 0.5 - tx, j + 0.5 - tz) - 1); let best = s, bestH = h(s % N, Math.floor(s / N)), end = -1;
    while (heap.length) {
      const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let a = 2 * k + 1; if (a >= heap.length) break; if (a + 1 < heap.length && heap[a + 1][0] < heap[a][0]) a++; if (heap[a][0] >= heap[k][0]) break; [heap[a], heap[k]] = [heap[k], heap[a]]; k = a; } }
      const c = top[1], i = c % N, j = Math.floor(c / N), v = h(i, j); if (top[0] > cost[c] + v + 1e-4) continue; if (done(i, j)) { end = c; break; } if (v < bestH) { bestH = v; best = c; }
      for (const [dx, dz, w] of DIRS) { const a = i + dx, b = j + dz; if (!open(a, b) || dx && dz && (!open(a, j) || !open(i, b))) continue; const n = a + b * N, q = cost[c] + w; if (q < cost[n]) { cost[n] = q; from[n] = c; heap.push([q + h(a, b), n]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } } }
    }
    const found = end >= 0; if (!found) end = best; const pts = []; for (let c = end; c !== s; c = from[c]) pts.unshift([c % N + 0.5, Math.floor(c / N) + 0.5]);
    const out = []; let x = u.x, z = u.z, k = 0; while (k < pts.length) { let q = k; for (let m = Math.min(pts.length - 1, k + 14); m > k; m--) if (clear(x, z, ...pts[m])) { q = m; break; } out.push(pts[q]); [x, z] = pts[q]; k = q + 1; } return { path: out, found };
  }
  function goto(u, x, z) { if (!open(Math.floor(x), Math.floor(z))) { const p = route(u, (i, j) => Math.hypot(i + 0.5 - x, j + 0.5 - z) < 0.8, x, z); u.path = p.path; return; } const p = route(u, (i, j) => i === Math.floor(x) && j === Math.floor(z), x, z); u.path = p.path; if (p.found) { if (u.path.length) u.path.pop(); u.path.push([x, z]); } }
  const rim = (o, i, j) => { const h = o.s / 2; return Math.max(Math.abs(i + 0.5 - o.x) - h, Math.abs(j + 0.5 - o.z) - h); }, solid = o => o.type !== 'wheat' && o.type !== 'field' && !(o.type === 'gazelle');
  function reach(u, o) { // walk to a free tile beside (or, for crops, inside) a thing
    const taken = new Set(); for (const v of all.values()) if (v !== u && v.type === 'villager' && v.job?.to === o.id && v.spot != null) taken.add(v.spot); const sit = solid(o) || !(o.done >= 1 || o.type === 'wheat' || o.type === 'gazelle');
    const good = (i, j) => { const d = rim(o, i, j); return (sit ? d > 0 && d < 0.95 : d < 0.3) && !taken.has(i + j * N); }; let p = route(u, good, o.x, o.z); if (!p.found) { taken.clear(); p = route(u, good, o.x, o.z); } u.path = p.path; const e = u.path.at(-1); u.spot = e ? at(...e) : at(u.x, u.z); return p.found;
  }
  g.canPlace = (type, x, z) => { const s = SIZE[type], i0 = Math.round(x - s / 2), j0 = Math.round(z - s / 2); for (let j = j0; j < j0 + s; j++) for (let i = i0; i < i0 + s; i++) { if (!open(i, j) || riverD(i + 0.5, j + 0.5) < (type === 'harbour' ? 0.1 : 0.5) || !seen[i + j * N] || used.has(i + j * N)) return null; for (const f of all.values()) if (f.done != null && rim(f, i, j) < 0) return null; } if (W.fits && !W.fits(type, i0 + s / 2, j0 + s / 2)) return null; return { x: i0 + s / 2, z: j0 + s / 2 }; };
  g.afford = what => Object.entries(COST[what]).every(([k, v]) => g.store[k] >= v); const pay = what => { for (const [k, v] of Object.entries(COST[what])) g.store[k] -= v; };
  g.pop = () => g.list('villager').length; g.room = () => 6 + 4 * g.list('house').filter(h => h.done >= 1).length;

  // ---------- orders ----------
  const drop = (u, o) => o.type === 'hall' || (o.done >= 1 || W.eats?.[o.type]) && !!W.drops[o.type]?.includes(u.what);
  const nearest = (u, list) => list.reduce((b, o) => { const d = Math.hypot(o.x - u.x, o.z - u.z); return d < b[1] ? [o, d] : b; }, [null, Infinity])[0];
  const stop = u => { u.job = null; u.path = null; u.act = ''; u.spot = null; };
  g.stop = ids => ids.forEach(i => all.get(i) && stop(all.get(i)));
  function begin(u, job) { u.job = job; u.act = ''; u.work = 0; const o = all.get(job.to); if (!o) { stop(u); return; } if (job.kind !== 'drop') u.task = GIVES[o.type] && o.done !== 0 ? o.type : u.task; if (!reach(u, o)) u.lost = (u.lost ?? 0) + 1; else u.lost = 0; if (u.lost > 4) { u.lost = 0; stop(u); } }
  // send the chosen villagers somewhere, or set them to work on whatever is there
  g.order = (ids, x, z, target) => {
    const us = ids.map(i => all.get(i)).filter(u => u && (u.type === 'villager' || u.type === 'dog')), o = target != null ? all.get(target) : null; if (!us.length) return null; let kind = 'move';
    us.forEach((u, k) => { u.spot = null;
      if (o && u.type === 'villager') { if (o.done < 1) { kind = 'build'; return begin(u, { kind, to: o.id }); } if (GIVES[o.type]) { kind = 'gather'; return gather(u, o); } if (u.carry && drop(u, o)) { kind = 'drop'; return begin(u, { kind, to: o.id }); } }
      stop(u); const a = k * 2.4, d = us.length > 1 ? 0.42 * Math.sqrt(k) : 0; goto(u, clamp(x + Math.cos(a) * d, 0.3, N - 0.3), clamp(z + Math.sin(a) * d, 0.3, N - 0.3)); }); return kind;
  };
  function gather(u, o) { if (u.carry && u.what !== GIVES[o.type]) u.carry = 0; begin(u, { kind: 'gather', to: o.id }); }
  g.place = (type, x, z, ids) => { const p = g.canPlace(type, x, z); if (!p || g.why(type)) return null; pay(type); const b = add({ type, x: p.x, z: p.z, s: SIZE[type], done: 0, queue: [], look: r() });
    if (type === 'field') Object.assign(b, { grow: 0, share: g.seed, left: 0, full: YIELD }); else for (let j = p.z - b.s / 2; j < p.z + b.s / 2; j++) for (let i = p.x - b.s / 2; i < p.x + b.s / 2; i++) blocked[i + j * N] = 1;
    if (type === 'ring') for (let j = p.z - 2.5; j < p.z + 2.5; j++) for (let i = p.x - 2.5; i < p.x + 2.5; i++) if (Math.hypot(i + 0.5 - p.x, j + 0.5 - p.z) > 2.7) blocked[i + j * N] = 0;
    for (const u of g.list('villager')) if (blocked[at(u.x, u.z)] && !(u.job && !ids.includes(u.id))) u.nudge = true; ids.forEach(i => { const u = all.get(i); if (u?.type === 'villager') begin(u, { kind: 'build', to: b.id }); }); g.mapTick++; say('placed', { type, x: b.x, z: b.z }); return b; };
  g.why = what => { // the reason something can't start yet, or null
    if (what === 'villager' && g.pop() + g.list('hall')[0].queue.filter(q => q.what === 'villager').length >= g.room()) return 'Build a house first. There is no room.';
    const t = W.techs[what], under = [...all.values()].some(b => b.queue?.some(q => q.what === what)); if (t && !t.many && (g.has[what] || t.age && g.age >= t.age)) return t.age ? 'Already reached.' : 'Already done.'; const w = W.why(g, what); if (w) return w; if (t && !t.many && under) return 'Under way.';
    if (!g.afford(what)) return 'Not enough ' + Object.entries(COST[what]).filter(([k, v]) => g.store[k] < v).map(([k]) => W.goods?.[k] ?? k).join(' or ') + '.'; return null; };
  g.start = (id, what) => { const b = all.get(id); if (!b || b.done < 1 || g.why(what) || b.queue.length >= 5) return false; pay(what); b.queue.push({ what, k: 0 }); say('queued', { what }); return true; };
  g.cancel = (id, n) => { const q = all.get(id)?.queue?.splice(n, 1)[0]; if (q) for (const [k, v] of Object.entries(COST[q.what])) g.store[k] += v; };

  // ---------- one step of time ----------
  function finish(b, what) {
    if (what === 'villager') { let p = null; for (let d = 0; d < 40 && !p; d++) { const a = 0.9 + d * 0.5, x = b.x + Math.cos(a) * 2.9, z = b.z + Math.sin(a) * 2.9; if (open(Math.floor(x), Math.floor(z))) p = [x, z]; } const u = villager(...p); say('born', { x: u.x, z: u.z }); if (b.rally) g.order([u.id], b.rally.x, b.rally.z, all.has(b.rally.to) ? b.rally.to : null); }
    const t = W.techs[what]; if (!t) return; g.has[what] = (g.has[what] ?? 0) + 1; if (what === 'sickles') g.sickles = true; if (t.age) { g.age = t.age; say('age', { age: t.age }); if (t.age === AGES.length - 1) { g.over = true; say('win'); } } else say('tech', { what, x: b.x, z: b.z }); W.finish?.(b, what, api);
  }
  function gone(o) { all.delete(o.id); if (o.type !== 'gazelle') { used.delete(at(o.x, o.z)); blocked[at(o.x, o.z)] = 0; } g.mapTick++; say('gone', { type: o.type, x: o.x, z: o.z, id: o.id }); }
  function again(u, type) { // the thing ran out: look for more of the same close by
    const o = nearest(u, g.list(type).filter(q => type === 'field' ? q.done >= 1 && crew(q) < 2 : seen[at(q.x, q.z)] && q.left > 0 && !q.far && Math.hypot(q.x - u.x, q.z - u.z) < 11)); if (o) gather(u, o); else if (u.carry) deliver(u); else stop(u);
  }
  const crew = f => { let n = 0; for (const u of all.values()) if (u.type === 'villager' && (u.job?.to === f.id || u.job?.back === f.id)) n++; return n; };
  function deliver(u, back) { const d = nearest(u, [...all.values()].filter(o => drop(u, o))); if (d) begin(u, { kind: 'drop', to: d.id, back }); else stop(u); }
  function reaped(f) { // a field is cut: what went into the basket is next year's seed
    f.left = 0; f.grow = 0; f.full = YIELD; g.harvests++; let was = g.seed; if (!W.tough) { g.mapTick++; say('harvest', { x: f.x, z: f.z }); return; } if (g.sickles) { const b = f.share / (f.share + 0.33 * (1 - f.share)); g.seed = Math.max(g.seed, Math.min(0.97, lerp(f.share, b, 0.92))); } else g.basketHarvests++;
    f.share = g.seed; g.mapTick++; say('harvest', { was, now: g.seed, sickles: g.sickles, x: f.x, z: f.z }); }
  function walk(u, dt, v) { const [x, z] = u.path[0], dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz), s = v * dt; if (d > 0.01) turn(u, Math.atan2(dx, dz), dt); if (d <= s) { u.x = x; u.z = z; u.path.shift(); if (!u.path.length) u.path = null; } else { u.x += dx / d * s; u.z += dz / d * s; } u.moving = true; }
  const turn = (u, a, dt) => { let d = (a - u.face) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; u.face += d * Math.min(1, dt * 11); };
  function villagerStep(u, dt) {
    u.moving = false; if (!u.path?.length) u.path = null; if (u.nudge) { u.nudge = false; if (!u.path && !u.job) { const p = route(u, (i, j) => open(i, j), u.x, u.z); u.path = p.path.length ? p.path : null; } } if (u.path) { u.act = ''; const o = u.job && all.get(u.job.to); if (o?.type === 'gazelle' && o.alive) return hunt(u, o, dt); walk(u, dt, SPEED * (W.pace?.(g, u) ?? 1)); return; }
    if (!u.job) { u.act = ''; return; } const o = all.get(u.job.to); if (!o) { if (u.job.kind === 'gather') again(u, u.task ?? 'tree'); else stop(u); return; }
    if (u.job.kind === 'gather' && o.type === 'gazelle' && o.alive) return hunt(u, o, dt); const gap = rim(o, Math.floor(u.x), Math.floor(u.z)); if (gap > 1.05) { begin(u, u.job); return; }
    if (u.job.kind !== 'gather' || o.type !== 'field') turn(u, Math.atan2(o.x - u.x, o.z - u.z), dt);
    if (u.job.kind === 'build') { if (o.done >= 1) { const next = nearest(u, [...all.values()].filter(b => b.done < 1 && Math.hypot(b.x - u.x, b.z - u.z) < 9)); if (next) return begin(u, { kind: 'build', to: next.id }); if (o.type === 'field') return gather(u, o); if (u.task && u.task !== 'field') return again(u, u.task); return stop(u); } const eat = W.eats?.[o.type], k0 = dt / TIME[o.type]; if (eat) { if (g.store.stone < k0 * eat) { u.act = ''; return; } g.store.stone -= k0 * eat; if (Math.floor(o.done * 12) < Math.floor((o.done + k0) * 12)) say('course', { x: o.x, z: o.z, n: Math.floor((o.done + k0) * 12) }); } u.act = 'build'; o.done = Math.min(1, o.done + k0); if (o.done >= 1) { g.mapTick++; say('built', { type: o.type, x: o.x, z: o.z }); } return; }
    if (u.job.kind === 'drop') { if (u.carry && drop(u, o)) { const n = Math.floor(u.carry); g.store[u.what] += n; g.gathered[u.what] += n; say('stored', { what: u.what, n, x: u.x, z: u.z }); u.carry = 0; } const b = all.get(u.job.back); if (b) gather(u, b); else if (u.task) again(u, u.task); else stop(u); return; }
    // gathering
    if (o.type === 'field') { if (o.done < 1) return begin(u, { kind: 'build', to: o.id }); if (W.still?.(g, o)) { u.act = ''; return; } if (o.grow < 1) { if (u.carry >= 1) return deliver(u, o.id); u.act = 'sow'; o.tended = true; stroll(u, o, dt); return; } if (stroll(u, o, dt)) return; }
    const kind = GIVES[o.type], k = o.type === 'field' ? (g.sickles ? 0.9 : 1.1) : 1; u.act = { tree: 'chop', stone: 'mine', bush: 'pick', wheat: 'reap', gazelle: 'cut', field: 'reap' }[o.type]; if (u.what !== kind) { u.what = kind; u.carry = 0; } const n = Math.min(RATE[o.type] * k * (W.rate?.(g, o) ?? 1) * dt, o.left, LOAD - u.carry); u.carry += n; o.left -= n;
    if (o.left <= 1e-6) { if (o.type === 'field') reaped(o); else if (o.type === 'wheat') { o.left = 0; o.grow = 0; } else gone(o); } if (o.type === 'wheat' && o.left <= 0) { if (u.carry >= LOAD - 0.01) deliver(u); else again(u, 'wheat'); return; } if (u.carry >= LOAD - 0.01) deliver(u, o.id);
  }
  function stroll(u, f, dt) { u.stroll = (u.stroll ?? 0) - dt; if (u.stroll < 0) { u.stroll = 2.5 + r() * 2; u.path = [[f.x + (r() - 0.5) * 2.2, f.z + (r() - 0.5) * 2.2]]; return true; } return false; }
  function hunt(u, o, dt) { const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < 4.2 && clear(u.x, u.z, o.x, o.z)) { u.path = null; turn(u, Math.atan2(o.x - u.x, o.z - u.z), dt); u.act = 'throw'; u.work += dt; if (u.work > 1.1) { u.work = 0; say('spear', { x: u.x, z: u.z, tx: o.x, tz: o.z }); if (r() < 0.62) { o.alive = false; o.path = null; o.moving = false; say('fell', { x: o.x, z: o.z }); } o.scare = [u.x, u.z]; for (const q of g.list('gazelle')) if (q.alive && Math.hypot(q.x - o.x, q.z - o.z) < 5) q.scare = [u.x, u.z]; } return; } u.chase = (u.chase ?? 0) - dt; if (!u.path || u.chase < 0) { u.chase = 0.7; goto(u, o.x, o.z); if (!u.path?.length) { u.path = null; return; } } walk(u, dt, SPEED * 1.12); }
  function beast(u, dt) { if (u.type === 'gazelle' && !u.alive) { return; } u.moving = false;
    if (u.scare) { const [x, z] = u.scare, a = Math.atan2(u.x - x, u.z - z) + (r() - 0.5) * 1.2, d = 4 + r() * 2; u.scare = null; const tx = clamp(u.x + Math.sin(a) * d, 1.5, N - 1.5), tz = clamp(u.z + Math.cos(a) * d, 1.5, N - 1.5); if (open(Math.floor(tx), Math.floor(tz))) goto(u, tx, tz); u.run = 2; }
    u.run = Math.max(0, (u.run ?? 0) - dt); if (u.path?.length) return walk(u, dt, u.type === 'dog' ? 2.7 : u.run ? 3 : 0.7); u.path = null; u.rest = (u.rest ?? r() * 6) - dt; if (u.rest < 0) { u.rest = 4 + r() * 8; if (u.type === 'gazelle' || !u.keep) { const [hx, hz] = u.home ?? [25, 33.5], x = hx + (r() - 0.5) * 5, z = hz + (r() - 0.5) * 4; if (u.type === 'gazelle' && inside(Math.floor(x), Math.floor(z)) && open(Math.floor(x), Math.floor(z))) goto(u, x, z); } } }
  function look() { now.fill(0); const eye = (x, z, R) => { for (let j = Math.floor(z - R); j <= z + R; j++) for (let i = Math.floor(x - R); i <= x + R; i++) if (inside(i, j) && Math.hypot(i + 0.5 - x, j + 0.5 - z) < R) now[i + j * N] = seen[i + j * N] = 1; }; for (const o of all.values()) if (o.type === 'villager' || o.type === 'dog' || o.type === 'caravan') eye(o.x, o.z, o.type === 'dog' ? 7.5 : 6); else if (o.done >= 1) eye(o.x, o.z, o.type === 'hall' ? 11 : 6); g.fogTick++; }
  const api = { say, add, goto, walk, r, open };
  g.step = dt => {
    if (g.over) return; g.t += dt; const people = [];
    for (const o of [...all.values()]) {
      if (o.type === 'villager') { villagerStep(o, dt); people.push(o); } else if (o.type === 'gazelle' || o.type === 'dog') beast(o, dt);
      else if (o.type === 'wheat' && o.left < o.full) { o.grow = (o.grow ?? 0) + dt; if (o.left <= 0 && o.grow > 70) o.left = o.full; }
      else if (o.type === 'field' && o.done >= 1 && o.grow < 1 && !W.still?.(g, o)) { o.grow = Math.min(1, o.grow + dt / GROW * (o.tended ? 1.25 : 0.8)); o.tended = false; if (o.grow >= 1) o.left = o.full; }
      if (o.queue?.length && o.done >= 1) { const q = o.queue[0]; if (q.what === 'villager' && g.pop() >= g.room()) continue; q.k += dt / TIME[q.what]; if (q.k >= 1) { o.queue.shift(); finish(o, q.what); } }
    }
    W.tick?.(g, dt, api); for (let a = 0; a < people.length; a++) for (let b = a + 1; b < people.length; b++) { const p = people[a], q = people[b]; if (p.moving !== q.moving) continue; let dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > 0.34) continue; if (d < 0.001) { dx = 0.01 * (a + 1); dz = 0.01; d = Math.hypot(dx, dz); } const k = (0.34 - d) / d * 0.12; for (const [u, s] of [[p, -1], [q, 1]]) { const x = u.x + dx * k * s, z = u.z + dz * k * s; if (open(Math.floor(x), Math.floor(z))) { u.x = x; u.z = z; } } }
    fogIn -= dt; if (fogIn <= 0) { fogIn = 0.25; look(); } wait -= dt; if (wait <= 0) { wait = 5; g.history.push([g.t, g.pop(), g.gathered.food, W.track(g)]); }
  };
  g.idle = () => g.list('villager').filter(u => !u.job && !u.path); g.built = (type, n = 1) => g.list(type).filter(b => b.done >= 1).length >= n;
  g.steps = W.steps.map(([title, hint, test]) => ({ title, hint, test: () => test(g), done: false })); // the story, in order
  g.check = () => { for (const s of g.steps) if (!s.done && s.test()) { s.done = true; say('step', { title: s.title }); } return g.steps.find(s => !s.done); };
  for (const [x, z, R] of W.known ?? []) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - z) < R) seen[i + j * N] = 1;
  g.stars = () => g.t < W.par[0] ? 3 : g.t < W.par[1] ? 2 : 1; look(); return g;
}
