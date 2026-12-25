// The stage for the hand-made games, in the same painted look as the settlements: a long lens from high up, surfaces with real grain, leafy trees.
// Shared stage: renderer, camera framing, sky, water, labels, and small modelling helpers.
// A world exports { look, build(ctx) }. build() returns { update(dt, t), dispose() }.
// ctx also carries goal(text) and win(stars, line) from main.js.
import { T } from './shared.js';
import { texture, treeGeo, skin } from './models.js';
import { canvas } from './paint.js';
export { T };

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const damp = (rate, dt) => reduce ? 1 : 1 - Math.exp(-rate * dt);
export const V = (x, y, z) => new T.Vector3(x, y, z);

export function rng(seed) { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1;
}
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 5) * 0.15;

// ---------- modelling: paint a geometry one colour, then merge painted parts into one mesh ----------
export function paint(geo, color, jitter = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new T.Color(color), a = new Float32Array(n * 3), r = rng(n);
  for (let i = 0; i < n; i += 3) { const k = 1 + (r() - 0.5) * jitter; for (let j = 0; j < 3; j++) a.set([c.r * k, c.g * k, c.b * k], (i + j) * 3); }
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
}
export function merge(parts) {
  const out = new T.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const total = parts.reduce((s, p) => s + p.attributes[name].array.length, 0), a = new Float32Array(total);
    let o = 0; for (const p of parts) { a.set(p.attributes[name].array, o); o += p.attributes[name].array.length; }
    out.setAttribute(name, new T.BufferAttribute(a, 3));
  }
  return out;
}
// ---------- grain: every surface keeps its colour but takes the texture of what it is made of ----------
const avg = {}, mean = n => avg[n] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas(n), 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i++) if (i % 4 < 3) m[i % 4] += (d[i] / 255) ** 2.2 / 64; return new T.Vector3(...m); })();
const keepTex = n => { const t = texture(n); t.keep = true; return t; }, GRADE = 'float lum = dot(k, vec3(.3, .55, .15)); k = mix(vec3(lum), k, .8) * vec3(1.03, .98, .88);';
export function grain(m, o = {}) { // o.land uses the ground textures; o.s is how often the texture repeats, o.amt how strong it is
  const names = o.land ? ['grass', 'dry', 'dirt', 'rock'] : ['rock', 'wood'], was = m.onBeforeCompile, wasKey = m.customProgramCacheKey?.call(m) ?? '', s = o.s ?? (o.land ? 0.27 : 0.8), amt = o.amt ?? (o.land ? 0.95 : 0.6);
  m.onBeforeCompile = q => { was?.call(m, q); names.forEach(n => { q.uniforms['g' + n] = { value: keepTex(n) }; q.uniforms['m' + n] = { value: mean(n) }; });
    q.vertexShader = 'varying vec3 vO, vK;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;\n#ifdef USE_INSTANCING\nvO += instanceMatrix[3].xyz * 1.7;\n#endif\nvK = normal;');
    q.fragmentShader = 'varying vec3 vO, vK;\n' + names.map(n => `uniform sampler2D g${n}; uniform vec3 m${n};`).join('') + '\n' + q.fragmentShader.replace('#include <alphamap_fragment>', o.land ? `{ vec3 k = diffuseColor.rgb; float mx = max(k.r, max(k.g, k.b)), mn = min(k.r, min(k.g, k.b)), sat = (mx - mn) / (mx + .001); float gr = smoothstep(-.02, .16, (k.g - k.r) / (mx + .001)), gy = smoothstep(.3, .12, sat), br = smoothstep(.36, .12, mx) * (1. - gr); vec2 u = vO.xz * ${s.toFixed(3)};
        vec3 a = texture2D(ggrass, u).rgb / mgrass, b = texture2D(gdry, u * 1.1).rgb / mdry, c = texture2D(gdirt, u * 1.2).rgb / mdirt, d = mix(texture2D(grock, u.yx * .37).rgb, texture2D(grock, u * 1.3).rgb, .4) / mrock; vec3 t = mix(mix(mix(b, c, br), a, gr), d, gy); ${GRADE} k *= mix(vec3(1.), clamp(t, .35, 2.), ${amt.toFixed(2)}); diffuseColor.rgb = k * mix(vec3(1.), vec3(1.02, .93, .72), gr); }\n#include <alphamap_fragment>` : `{ vec3 k = diffuseColor.rgb, w = pow(abs(normalize(vK)), vec3(4.)); w /= w.x + w.y + w.z; float mx = max(k.r, max(k.g, k.b)); ${GRADE} float br = smoothstep(.12, .4, (k.r - k.b) / (mx + .001)) * smoothstep(.0, .12, (k.g - k.b) / (mx + .001)) * smoothstep(.7, .3, mx);
        #define TRI(t) (texture2D(t, vO.zy * ${s.toFixed(3)}).rgb * w.x + texture2D(t, vO.xz * ${s.toFixed(3)}).rgb * w.y + texture2D(t, vO.xy * ${s.toFixed(3)}).rgb * w.z)
        vec3 t = mix(TRI(grock) / mrock, TRI(gwood) / mwood, br); diffuseColor.rgb = k * mix(vec3(1.), clamp(t, .3, 2.), ${amt.toFixed(2)} * (.55 + .45 * br)); }\n#include <alphamap_fragment>`); };
  m.customProgramCacheKey = () => wasKey + 'grain' + [o.land, s, amt]; return m;
}
export const toon = (o = {}) => { const { grain: k, ...rest } = o, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, ...rest }); return k === false ? m : grain(m, k); };
export function solid(parts, o) { const m = new T.Mesh(merge(parts), toon(o)); m.castShadow = m.receiveShadow = true; return m; }

// trees are crowns of painted leaves. scatter() knows how to plant them
const crowns = [0, 1, 2, 3].map(() => null), crown = k => crowns[k] ??= treeGeo(k);
let nTree = 0; export const roundTree = (leaf, leaf2) => ({ tree: true, geo: crown(nTree++ % 2), leaf, leaf2, size: 0.52 });
let fir = null; export const pineTree = (leaf, leaf2) => { fir ??= (() => { const r = rng(77), pos = [], nor = [], uv = [], col = []; for (let l = 0; l < 7; l++) for (let k = 0; k < 7; k++) { const y = 0.42 + l * 0.2, R = 0.52 * (1 - l / 7.6), a = (k + l * 0.5) / 7 * 6.283 + r() * 0.3, c = Math.cos(a), q = Math.sin(a), w = R * 0.62; const P = [[0, -w], [R, -w], [R, w], [0, -w], [R, w], [0, w]]; for (const [d, e] of P) { pos.push(c * d - q * e, y + 0.24 - d * 0.5, q * d + c * e); nor.push(c * 0.7, 0.7, q * 0.7); uv.push(d / R, (e / w + 1) / 2); const s = 0.62 + 0.38 * l / 7 + (d ? 0.1 : -0.1); col.push(s, s, s); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return { leaves: g, trunk: crown(2).trunk.clone().scale(0.7, 0.85, 0.7) }; })(); return { tree: true, geo: fir, leaf, leaf2, size: 0.56 }; };
const leafMat = () => { const t = texture('leafgrey', false); t.keep = true; const m = new T.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide, vertexColors: true }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; m.customProgramCacheKey = () => 'leafgrey'; return m; };
// A small figure about 0.8 tall, looking along +z. Everything is one mesh, so a crowd stays cheap.
// wear: tunic, robe, dress, kilt, trousers, coat. hat: see HATS. arms: how far each arm is raised (0 hangs, 1.57 points ahead). hold: see TOOLS
// turn spins the figure on the spot before any leaning, so rotation.z still tips it left and right
const HATS = {
  none: () => [], cloth: c => [[new T.SphereGeometry(0.13, 9, 5, 0, 6.3, 0, 1.6).translate(0, 0.675, -0.01), c], [box(0.2, 0.15, 0.05, 0, 0.6, -0.1), c]],
  straw: c => [[new T.ConeGeometry(0.24, 0.14, 10).translate(0, 0.8, 0), c]], brim: c => [[rod(0.2, 0.2, 0.025, 12, 0, 0.735, 0), c], [rod(0.095, 0.115, 0.1, 10, 0, 0.79, 0), c]],
  turban: c => [[new T.TorusGeometry(0.1, 0.05, 6, 12).rotateX(1.45).translate(0, 0.745, 0), c], [new T.SphereGeometry(0.09, 8, 5).translate(0, 0.79, 0), c]],
  veil: c => [[new T.TorusGeometry(0.1, 0.05, 6, 12).rotateX(1.45).translate(0, 0.745, 0), c], [new T.SphereGeometry(0.09, 8, 5).translate(0, 0.79, 0), c], [new T.CylinderGeometry(0.118, 0.13, 0.12, 9, 1, true, -1.7, 3.4).translate(0, 0.6, 0.01), c], [box(0.16, 0.22, 0.04, 0, 0.58, -0.11), c]],
  cap: c => [[rod(0.1, 0.118, 0.06, 10, 0, 0.765, -0.01), c], [box(0.13, 0.016, 0.05, 0, 0.745, 0.115), c]], beret: c => [[new T.SphereGeometry(0.135, 10, 6).scale(1, 0.42, 1).rotateX(-0.12).rotateZ(0.12).translate(0.01, 0.775, -0.015), c]], sailor: c => [[rod(0.13, 0.118, 0.045, 12, 0, 0.785, -0.01), c], [rod(0.112, 0.114, 0.035, 12, 0, 0.75, -0.01), '#101c33']], top: c => [[rod(0.16, 0.16, 0.02, 12, 0, 0.745, 0), c], [rod(0.105, 0.095, 0.19, 10, 0, 0.84, 0), c]],
  bonnet: c => [[new T.SphereGeometry(0.135, 9, 6).translate(0, 0.68, -0.035), c], [new T.TorusGeometry(0.13, 0.025, 5, 12).translate(0, 0.67, 0.045), c]],
  scarf: c => [[new T.SphereGeometry(0.135, 9, 6).translate(0, 0.675, -0.03), c], [new T.CylinderGeometry(0.1, 0.17, 0.15, 9).translate(0, 0.52, 0), c]],
  chullo: c => [[new T.ConeGeometry(0.125, 0.2, 9).translate(0, 0.8, 0), c], [box(0.03, 0.12, 0.07, -0.115, 0.64, 0), c], [box(0.03, 0.12, 0.07, 0.115, 0.64, 0), c], [new T.IcosahedronGeometry(0.03, 0).translate(0, 0.91, 0), '#fff0d8']],
  band: c => [[new T.TorusGeometry(0.115, 0.016, 5, 12).rotateX(1.5).translate(0, 0.71, 0), c]], topknot: () => [[new T.IcosahedronGeometry(0.05, 0).translate(0, 0.82, -0.02), null]], bun: () => [[new T.IcosahedronGeometry(0.062, 0).translate(0, 0.7, -0.14), null]],
  leaf: c => [[new T.TorusGeometry(0.11, 0.028, 4, 9).rotateX(1.5).translate(0, 0.725, 0), c]],
};
// each tool is drawn round the hand, which sits at the origin
const TOOLS = {
  sickle: () => [[rod(0.014, 0.014, 0.12, 5), '#7a4a26'], [new T.TorusGeometry(0.09, 0.012, 4, 10, 3.4).rotateZ(-1.2).translate(0.03, 0.14, 0), '#e9e4d6']], staff: () => [[rod(0.013, 0.016, 0.95, 5, 0, 0.02, 0), '#8a5a30']],
  jug: () => [[new T.SphereGeometry(0.09, 9, 7).scale(1, 1.15, 1).translate(0, 0.03, 0.04), '#b5602f'], [rod(0.045, 0.035, 0.07, 8, 0, 0.14, 0.04), '#b5602f']], basket: () => [[new T.CylinderGeometry(0.13, 0.09, 0.12, 10).translate(0, -0.04, 0.06), '#b98544'], [new T.TorusGeometry(0.13, 0.015, 4, 12).rotateX(1.571).translate(0, 0.02, 0.06), '#8a5a2a']],
  sack: () => [[new T.IcosahedronGeometry(0.12, 1).scale(1, 1.15, 0.9).translate(0, 0.03, 0.05), '#e9d7a8']], shovel: () => [[rod(0.013, 0.013, 0.5, 5, 0, -0.02, 0), '#8a5a30'], [box(0.13, 0.14, 0.02, 0, -0.32, 0), '#5c636e']], pole: () => [[rod(0.013, 0.016, 1.5, 5, 0, 0.1, 0), '#a9763f']],
  paddle: () => [[rod(0.014, 0.014, 0.7, 5), '#8f5a30'], [new T.CapsuleGeometry(0.05, 0.16, 3, 6).scale(1, 1, 0.3).translate(0, -0.42, 0), '#a86b3a']], board: () => [[box(0.17, 0.22, 0.02, 0, 0.02, 0.03), '#8a5a34'], [box(0.14, 0.18, 0.022, 0, 0.02, 0.035), '#fffaf0']],
  flag: () => [[rod(0.01, 0.01, 0.5, 5, 0, 0.18, 0), '#7a5a3a'], [box(0.2, 0.13, 0.01, 0.1, 0.36, 0), '#d8352b']], cord: () => [[rod(0.012, 0.012, 0.26, 4, -0.03, -0.1, 0.02), '#f2b134'], [rod(0.012, 0.012, 0.24, 4, 0.01, -0.1, 0.02), '#2fa59a'], [rod(0.012, 0.012, 0.27, 4, 0.05, -0.1, 0.02), '#e8553b']], case: () => [[box(0.2, 0.14, 0.07, 0, -0.08, 0), '#e9eef0'], [box(0.07, 0.025, 0.075, 0, -0.08, 0), '#c4262e'], [box(0.025, 0.07, 0.075, 0, -0.08, 0), '#c4262e']],
};
export function personGeo(coat, trim, skin = '#e8b48c', o = {}) {
  let limbs = false;
  const { wear = 'tunic', hat = 'none', hair = '#2b1f1c', arms = [0.15, 0.15], hold, left, legs = skin, turn = 0, spread = 0.18, bare } = o, p = [], grow = g => { g.translate(0, -0.585, 0).scale(0.68, 0.7, 0.68).translate(0, 0.6, 0); }, put = (g, c) => { g.computeBoundingBox(); const y = (g.boundingBox.min.y + g.boundingBox.max.y) / 2; if (!limbs && y > 0.57) grow(g); else if (!limbs) g.scale(0.84, 1, 0.84); p.push(paint(g, c)); }, top = bare ? skin : coat, long = wear === 'robe' || wear === 'dress';
  if (long) put(new T.CylinderGeometry(0.09, wear === 'dress' ? 0.2 : 0.155, 0.34, 9).translate(0, 0.19, 0), coat);
  else { for (const x of [-0.05, 0.05]) { put(rod(0.036, 0.032, 0.26, 6, x, 0.14, 0), wear === 'trousers' || wear === 'coat' ? (o.legs ?? '#4a4038') : legs); put(box(0.06, 0.035, 0.105, x, 0.018, 0.018), o.shoes ?? '#4a3222'); }
    put(new T.CylinderGeometry(0.09, wear === 'trousers' ? 0.085 : wear === 'coat' ? 0.15 : 0.125, wear === 'trousers' ? 0.08 : wear === 'coat' ? 0.26 : 0.17, 9).translate(0, wear === 'coat' ? 0.23 : 0.29, 0), coat); }
  put(new T.CylinderGeometry(0.098, 0.088, 0.22, 9).scale(1.08, 1, 0.82).translate(0, 0.43, 0), top); put(new T.SphereGeometry(0.1, 9, 4, 0, 6.3, 0, 1.571).scale(1.08, 0.5, 0.82).translate(0, 0.535, 0), top); put(rod(0.095, 0.097, 0.035, 9, 0, 0.345, 0).scale(1.05, 1, 0.86), trim); if (o.sash) put(box(0.045, 0.3, 0.17).rotateZ(0.6).translate(0, 0.44, 0), trim);
  put(rod(0.035, 0.04, 0.06, 6, 0, 0.575, 0), skin); put(new T.IcosahedronGeometry(0.108, 2).scale(0.95, 1.04, 0.95).translate(0, 0.67, 0), skin); for (const x of [-0.038, 0.038]) put(box(0.018, 0.028, 0.012, x, 0.672, 0.099), '#241a18');
  if (hat !== 'scarf' && hat !== 'bonnet') put(new T.SphereGeometry(0.115, 9, 6, 0, 6.3, 0, 1.45).rotateX(-0.38).translate(0, 0.678, -0.008), o.grey ? '#cfc8bd' : hair); if (o.beard) put(new T.ConeGeometry(0.06, 0.1, 6).rotateX(Math.PI).translate(0, 0.575, 0.07), hair); if (o.apron) put(box(0.15, 0.28, 0.02).rotateX(long ? -0.3 : -0.12).translate(0, 0.24, long ? 0.155 : 0.125), o.apron);
  for (const [g, c] of HATS[hat](o.cap ?? trim)) put(g, c ?? hair);
  limbs = true; [-1, 1].forEach((side, k) => { const a = arms[k], fix = g => g.rotateZ(side * spread).rotateX(-a).translate(side * 0.098, 0.52, 0), hand = V(0, -0.27, 0).applyAxisAngle(V(0, 0, 1), side * spread).applyAxisAngle(V(1, 0, 0), -a).add(V(side * 0.098, 0.52, 0));
    put(fix(new T.CapsuleGeometry(0.032, 0.13, 2, 6).translate(0, -0.08, 0)), top); put(fix(rod(0.024, 0.022, 0.12, 6, 0, -0.2, 0)), o.sleeves ? coat : skin); put(new T.IcosahedronGeometry(0.03, 1).translate(hand.x, hand.y, hand.z), skin); const tool = k ? hold : left; if (tool) for (const [g, c] of TOOLS[tool]()) put(g.translate(hand.x, hand.y, hand.z), c); });
  const g = merge(p); return turn ? g.rotateY(turn) : g;
}
export function person(coat, trim, skin, o) { const m = new T.Mesh(personGeo(coat, trim, skin, o), toon({ grain: { s: 2.4, amt: 0.4 } })); m.castShadow = m.receiveShadow = true; return m; }
export function cloud(seed, color = '#ffffff') {
  const r = rng(seed), parts = [];
  for (let i = 0; i < 6; i++) { const s = 0.35 + r() * 0.45; parts.push(paint(new T.IcosahedronGeometry(s, 1).scale(1.25, 0.72, 1).translate((i - 2.5) * 0.5, r() * 0.22, (r() - 0.5) * 0.7), color)); }
  const m = new T.Mesh(merge(parts), toon({ roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.28 })); m.visible = false; return m; // seen from this high up there is no sky to put clouds in
}
// far ridge line, painted a single flat colour so it reads as distance
export function ridge(z, base, height, color, seed, width = 260, freq = 0.05) {
  const n = 120, s = new T.Shape(); s.moveTo(-width / 2, base - 30);
  for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * width; s.lineTo(x, base + height * (0.5 + 0.5 * fbm(x * freq + seed, seed * 3.7)) + height * 0.12 * Math.abs(noise(x * freq * 6, seed))); }
  s.lineTo(width / 2, base - 30);
  const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color, fog: false, toneMapped: false })); m.position.z = z; return m;
}
export function glow(color, size, opacity = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,.75)'); g.addColorStop(0.35, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); s.scale.setScalar(size); return s;
}

// ---------- air: drifting specks, low mist, and shafts of light ----------
// specks fill a box round `at` and wrap at its sides. wind moves them; twinkle makes them wink like fireflies
export function motes({ count = 120, at = [0, 2, 0], box: b = [16, 5, 10], color = '#fff2cc', size = 0.06, opacity = 0.7, wind = [0.2, 0.03, 0], twinkle = 0.4, seed = 5, additive = true }) {
  const r = rng(seed), n = Math.round(reduce ? count / 3 : count), p = new Float32Array(n * 3), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([r() * b[0], r() * b[1], r() * b[2]], i * 3); k.set([r() * 6.28, 0.45 + r() * 0.9], i * 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('k', new T.BufferAttribute(k, 2)); const u = { t: { value: 0 }, box: { value: V(...b) }, wind: { value: V(...wind) }, color: { value: new T.Color(color) }, size: { value: size }, px: { value: 800 }, op: { value: opacity }, tw: { value: twinkle } };
  const m = new T.Points(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: 'attribute vec2 k; uniform float t, size, px, tw; uniform vec3 box, wind; varying float a; void main(){ vec3 q = position + wind * t * k.y + .25 * vec3(sin(t * .5 + k.x), sin(t * .7 + k.x * 2.), cos(t * .4 + k.x)); q = mod(q, box); vec3 e = min(q, box - q) / (box * .18); a = clamp(min(e.x, min(e.y * 1.6, e.z)), 0., 1.) * mix(1., .5 + .5 * sin(t * 1.7 * k.y + k.x * 5.), tw); vec4 v = modelViewMatrix * vec4(q - box * .5, 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(1.5, size * k.y * px * projectionMatrix[1][1] / -v.z); }',
    fragmentShader: 'uniform vec3 color; uniform float op; varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(color, a * op * smoothstep(1., .15, d));\n#include <colorspace_fragment>\n}' }));
  m.position.set(...at); m.frustumCulled = false; m.renderOrder = 5; m.onBeforeRender = q => { u.px.value = q.domElement.height / 2; }; m.tick = t => { u.t.value = t; }; m.fade = v => { u.op.value = opacity * v; m.visible = v > 0.01; }; return m;
}
let puffTex = null; const soft = () => { if (puffTex) return puffTex; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); puffTex = new T.CanvasTexture(c); puffTex.keep = true; return puffTex; };
// banks of mist: each entry is [x, y, z, width, height]. They sway and breathe
export function mist(list, color = '#ffffff', opacity = 0.4, sway = 0.6) {
  const g = new T.Group(), s = list.map(([x, y, z, w, h], i) => { const m = new T.Sprite(new T.SpriteMaterial({ map: soft(), color, transparent: true, opacity, depthWrite: false, fog: false })); m.position.set(x, y, z); m.scale.set(w, h, 1); m.renderOrder = 4; g.add(m); return { m, x, w, i }; });
  g.tick = t => s.forEach(q => { q.m.position.x = q.x + sway * Math.sin(t * 0.13 + q.i * 1.9); q.m.scale.x = q.w * (1 + 0.08 * Math.sin(t * 0.21 + q.i)); q.m.material.opacity = g.k * opacity * (0.75 + 0.25 * Math.sin(t * 0.3 + q.i * 2.3)); }); g.k = 1; return g;
}
// a shaft of light from a (width w0) to b (width w1), fading as it goes
export function beam(a, b, w0, w1, color = '#ffe2a8', opacity = 0.3, across = V(1, 0, 0)) {
  const g = new T.BufferGeometry(), A = V(...a), B = V(...b), u = across.clone().normalize(), q = [A.clone().addScaledVector(u, -w0 / 2), A.clone().addScaledVector(u, w0 / 2), B.clone().addScaledVector(u, w1 / 2), B.clone().addScaledVector(u, -w1 / 2)];
  g.setAttribute('position', new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => q[i].toArray()), 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(color) }, o: { value: opacity } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform vec3 c; uniform float o; void main(){ float e = smoothstep(0., .22, q.x) * smoothstep(1., .78, q.x); gl_FragColor = vec4(c, o * e * pow(1. - q.y, 1.3)); }' })); m.renderOrder = 6; return m;
}

// ---------- sky ----------
export function sky(L) {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { top: { value: new T.Color(L.top) }, mid: { value: new T.Color(L.mid) }, low: { value: new T.Color(L.low) }, sun: { value: new T.Color(L.disc) }, dir: { value: V(...L.discAt).normalize() }, size: { value: L.discSize ?? 0.9985 }, halo: { value: L.halo ?? 1 }, spread: { value: L.spread ?? 1 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sun, dir; uniform float size, halo, spread;
      void main(){ vec3 n = normalize(d); vec3 c = mix(low, mid, smoothstep(0., .22, n.y * spread)); c = mix(c, top, smoothstep(.16, .72, n.y * spread));
        float k = max(0., dot(n, dir)); c = mix(c, sun, halo * (.38 * pow(k, 10.) + .4 * pow(k, 90.))); c = mix(c, sun, smoothstep(size, size + .0004, k));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(380, 40, 24), m); mesh.renderOrder = -10; mesh.frustumCulled = false; return mesh;
}
export function stars(count, seed, size = 1.6, minY = 0.05) {
  const r = rng(seed), p = [], c = [];
  while (p.length < count * 3) {
    const y = minY + r() * (1 - minY), a = r() * Math.PI * 2, q = Math.sqrt(1 - y * y); p.push(Math.cos(a) * q * 340, y * 340, Math.sin(a) * q * 340);
    const b = 0.25 + 0.75 * r() ** 3, w = r(); c.push(b * (w > 0.8 ? 1 : 0.86), b * 0.9, b * (w < 0.3 ? 1 : 0.88));
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  const m = new T.Points(g, new T.PointsMaterial({ size: size * Math.min(devicePixelRatio || 1, 2), sizeAttenuation: false, vertexColors: true, transparent: true, fog: false, toneMapped: false, depthWrite: false })); m.renderOrder = -9; return m;
}

let rips = null; const ripTex = () => { if (!rips) { rips = texture('ripple').clone(); rips.colorSpace = T.NoColorSpace; rips.keep = true; rips.needsUpdate = true; } return rips; };
// ---------- water; `ground(x, z)` adds a pale shelf and a line of foam round the land ----------
// `drift` (a Vector2) slides the pattern, so a boat can stay put while the sea goes by
export function water({ deep, shallow, foam = '#ffffff', size = 170, segs = 120, ground, span = 16, wave = 0.05, drift = new T.Vector2(), sparkle = 0.8, grain = 3.2 }) {
  const u = { t: { value: 0 }, hmap: { value: null }, shallow: { value: new T.Color(shallow) }, foam: { value: new T.Color(foam) }, span: { value: span }, drift: { value: drift }, glint: { value: sparkle } };
  if (ground) {
    const n = 160, d = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[(j * n + i) * 4] = clamp(ground((i / (n - 1) - 0.5) * span, (j / (n - 1) - 0.5) * span) * 0.5 + 0.5) * 255;
    const tex = new T.DataTexture(d, n, n); tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true; u.hmap.value = tex;
  }
  const m = new T.MeshStandardMaterial({ color: deep, roughness: 0.42, metalness: 0.02 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.uniforms.rip = { value: ripTex() };
    s.vertexShader = 'uniform float t; uniform vec2 drift; varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vP = position.xz; vec2 w = position.xz + drift; transformed.y += ${wave.toFixed(3)} * (sin(w.x * 1.7 + t * .9) + sin(w.y * 2.1 - t * .7 + w.x) + .6 * sin(w.x * 3.9 - w.y * 3.1 + t * 1.3));`);
    s.fragmentShader = 'uniform sampler2D rip; uniform float t, span, glint; uniform vec2 drift; uniform sampler2D hmap; uniform vec3 shallow, foam; varying vec2 vP;\n' + s.fragmentShader.replace('#include <color_fragment>', ground ? `#include <color_fragment>
      vec2 q = vP / span + .5; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { float h = texture2D(hmap, q).r * 2. - 1.;
        diffuseColor.rgb = mix(diffuseColor.rgb, shallow, smoothstep(-.62, -.12, h));
        float f = h + .035 * sin(t * 1.1 + vP.x * 2.3 + vP.y * 1.9); diffuseColor.rgb = mix(diffuseColor.rgb, foam, .9 * smoothstep(-.13, -.07, f)); }` : '#include <color_fragment>').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 g = (vP + drift) * vec2(${(grain * 0.55).toFixed(2)}, ${grain.toFixed(2)}), c = floor(g), l = abs(fract(g) - .5); float n = fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.55), k = pow(max(0., sin(t * (.7 + n) + n * 90.)), 18.) * step(.8, n);
        float far = 1. - smoothstep(.35, .9, max(fwidth(g.x), fwidth(g.y))); totalEmissiveRadiance += vec3(1., .97, .88) * glint * far * k * smoothstep(.42, .1, l.x + l.y * 1.6); }`);
  };
  const inner = m.onBeforeCompile; m.onBeforeCompile = s => { inner(s); s.fragmentShader = s.fragmentShader.replace('#include <alphamap_fragment>', `{ vec2 w = (vP + drift) * vec2(.09, .17); float r = texture2D(rip, w + vec2(t * .012, 0.)).r + texture2D(rip, w * 2.3 + vec2(-t * .02, t * .01)).r - 1.; diffuseColor.rgb *= vec3(.82, .84, .78); diffuseColor.rgb += r * vec3(.3, .36, .34) + smoothstep(.26, .5, r) * .2; }\n#include <alphamap_fragment>`); };
  const mesh = new T.Mesh(new T.PlaneGeometry(size, size, segs, segs).rotateX(-Math.PI / 2), m); mesh.receiveShadow = true;
  mesh.tick = t => { u.t.value = t; }; mesh.glint = v => { u.glint.value = v; }; return mesh;
}

// ---------- the stage ----------
export function createStage(host, labelHost) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  host.prepend(renderer.domElement); renderer.domElement.className = 'stage';
  const camera = new T.PerspectiveCamera(14, 1, 0.5, 900); let fogs = null;
  let scene = null, live = null, fit = null, tags = [], W = 1, H = 1, visible = true, t = 0, last = 0;
  const yaw = { v: 0, to: 0 }, pitch = { v: 0, to: 0 };
  const pads = { left: 0, top: 0 }; let fall = 0, plunge = null; // fall: 1 high above, 0 in place. plunge: diving off the globe

  function place() {
    if (!fit) return;
    const uw = Math.max(200, W - pads.left), uh = Math.max(180, H - pads.top), vf = T.MathUtils.degToRad(camera.fov);
    // distances are for the free part of the picture, then the lens is shifted so the subject sits in its middle
    const perPx = Math.tan(vf / 2) * 2 / H, dist = Math.max(fit.h / (uh * perPx), fit.w / (uw * perPx));
    const s = new T.Spherical().setFromVector3(fit.dir); s.theta += yaw.v; s.phi = clamp(s.phi + pitch.v, 0.3, 1.78); s.radius = dist; if (fall > 0) { const e = fall * fall * fall; s.phi = lerp(s.phi, Math.min(s.phi, 0.55), e); s.theta += 0.5 * e; s.radius *= 1 + 1.5 * e; }
    if (fogs) { const far = dist * (1 - Math.tan(vf / 2) / Math.tan(0.279)); scene.fog.near = fogs[0] + far; scene.fog.far = fogs[1] + far; }
    camera.position.setFromSpherical(s).add(fit.at); camera.lookAt(fit.at);
    camera.aspect = W / H; camera.setViewOffset(W, H, -pads.left / 2, -pads.top / 2, W, H);
    camera.updateMatrixWorld();
  }
  function resize() {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); place(); live?.layout?.(W, H, pads); if (scene) draw(0);
  }

  // A press goes to the world first: it may grab, stroke or tap something. Anything else turns the view.
  const ray = new T.Raycaster(), ndc = new T.Vector2(); let hands = null, keys = null, drag = null, held = null, down = null;
  function aim(e, dx = 0, dy = 0) { const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX + dx - r.left) / r.width * 2 - 1, 1 - (e.clientY + dy - r.top) / r.height * 2); ray.setFromCamera(ndc, camera); return ray; }
  function hit(e) { // fingers are wide, so look a little around the touch too
    const list = hands?.targets && (typeof hands.targets === 'function' ? hands.targets() : hands.targets); if (!list?.length) return null;
    const near = e.pointerType === 'touch' ? [[0, 0], [0, -14], [14, 0], [-14, 0], [0, 14]] : [[0, 0], [0, -6], [6, 0], [-6, 0], [0, 6]];
    for (const [x, y] of near) { const h = aim(e, x, y).intersectObjects(list, true)[0]; if (h) { let o = h.object; while (o && !list.includes(o)) o = o.parent; h.top = o; return h; } }
    return null;
  }
  host.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button,input') || !scene) return; down = { x: e.clientX, y: e.clientY };
    const h = hit(e); if (h && hands.grab) { held = hands.grab(h, aim(e), e); if (held) return; }
    if (h && hands.tap) { down.hit = h; }
    if (hands?.stroke) { held = { move: r => hands.stroke(r, hit), last: true }; hands.stroke(aim(e), hit); return; }
    drag = { x: e.clientX, y: e.clientY, yaw: yaw.to, pitch: pitch.to };
  });
  addEventListener('pointermove', e => {
    if (held) { held.e = e; held.move?.(aim(e), e); return; }
    if (!drag) { if (hands?.targets && e.pointerType === 'mouse' && host.contains(e.target)) { const h = hit(e); host.style.cursor = h ? 'pointer' : ''; hands.over?.(h); } return; }
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.hit = null;
    const r = fit?.range ?? [0.7, 0.22]; yaw.to = clamp(drag.yaw - (e.clientX - drag.x) * 0.005, -r[0], r[0]); if (e.pointerType === 'mouse' || r[2]) pitch.to = clamp(drag.pitch - (e.clientY - drag.y) * 0.004, -r[1], r[1]);
  });
  addEventListener('pointerup', e => { if (held) held.drop?.(aim(e), e); else if (down?.hit) hands?.tap?.(down.hit, e); else if (down && hands?.miss && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) hands.miss(e); held = drag = down = null; });
  addEventListener('pointercancel', e => { held?.drop?.(aim(e), e); held = drag = down = null; });
  for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (keys && !e.target.closest?.('input,button,a,dialog') && keys(e.key, n === 'keydown', e)) e.preventDefault(); });

  // paper scraps for a win
  let party = null;
  function cheer() {
    if (reduce || !scene || !fit) return; const n = 160, r = rng(Math.random() * 1e9 | 0), m = new T.InstancedMesh(new T.PlaneGeometry(1, 0.6), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false, fog: false }), n), c = new T.Color(), u = fit.h / 9;
    m.frustumCulled = false; const bits = Array.from({ length: n }, (_, i) => { m.setColorAt(i, c.set(['#ffd23f', '#ff5a5f', '#2ec4b6', '#ffffff', '#5b8def'][i % 5])); return { p: V(fit.at.x + (r() - 0.5) * 4 * u, fit.at.y - u, fit.at.z + (r() - 0.5) * 3 * u), v: V((r() - 0.5) * 7 * u, (6 + r() * 6) * u, (r() - 0.5) * 5 * u), a: r() * 6, w: (r() - 0.5) * 12, s: (0.12 + r() * 0.12) * u }; });
    scene.add(m); party = { m, bits, u, age: 0 };
  }
  function tickParty(dt) {
    if (!party) return; party.age += dt; const { m, bits, u } = party;
    bits.forEach((b, i) => { b.v.y -= 7 * u * dt; b.v.multiplyScalar(1 - 1.1 * dt); b.p.addScaledVector(b.v, dt); b.a += b.w * dt; setAt(m, i, b.p.x, b.p.y, b.p.z, b.s, b.a, b.s, b.a * 0.7); });
    if (party.age > 5) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); party = null; }
  }

  const p = V(0, 0, 0);
  function draw(dt) {
    t += dt;
    yaw.v += (yaw.to - yaw.v) * damp(6, dt); pitch.v += (pitch.to - pitch.v) * damp(6, dt);
    if (fall > 0) fall = Math.max(0, fall - dt / 1.5); if (plunge) { plunge.k = Math.min(1, plunge.k + dt / plunge.time); const e = plunge.k ** 2.4; fit.w = lerp(plunge.w, plunge.w * 0.16, e); fit.h = lerp(plunge.h, plunge.h * 0.16, e); }
    live?.update?.(dt, t); tickParty(dt); place(); scene.updateMatrixWorld();
    const small = W < 700 || live?.tidy, put = [];
    for (const g of tags) {
      if (g.hidden) { g.el.style.visibility = 'hidden'; continue; }
      p.copy(g.at).project(camera); if (p.z > 1 || g.off?.()) { g.el.style.visibility = 'hidden'; continue; }
      const w = g.el.offsetWidth, h = g.el.offsetHeight, pin = g.el.classList.contains('pin'); let x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H - (pin ? h / 2 + 26 : 0); if (pads.left && x < pads.left - 12) { g.el.style.visibility = 'hidden'; continue; } if (small) x = clamp(x, w / 2 + 6, W - w / 2 - 6);
      put.push({ g, x, y, w, h, rank: g.el.classList.contains('big') ? 0 : g.el.classList.contains('miss') ? 1 : g.el.classList.contains('slim') ? 3 : g.el.classList.contains('star') ? 0 : 2 });
    }
    if (small) { // little room: the important labels keep their place, others step aside, and small ones give way
      put.sort((a, b) => a.rank - b.rank); const hit = (o, y, n) => put.slice(0, n).find(q => !q.gone && !q.g.el.classList.contains('ghost') && Math.abs(q.x - o.x) < (q.w + o.w) / 2 && Math.abs(q.y - y) < (q.h + o.h) / 2 - 1);
      put.forEach((o, n) => { if (o.g.el.classList.contains('ghost') || !hit(o, o.y, n)) return; if (o.rank === 3) { o.gone = true; return; }
        for (const way of [1, -1]) { let y = o.y, q, k = 0; while ((q = hit(o, y, n)) && k++ < 6) y = q.y + way * ((q.h + o.h) / 2 + 2); if (Math.abs(y - o.y) < 110) { o.y = y; return; } } });
    }
    for (const o of put) { o.g.el.style.visibility = o.gone ? 'hidden' : ''; o.g.el.style.transform = `translate(-50%,-50%) translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`; }
    renderer.render(scene, camera);
  }
  function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (visible && scene && !stage.paused) draw(dt); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; }); io.observe(host);

  function clear() {
    live?.dispose?.(); tags.forEach(g => g.el.remove()); tags = [];
    scene?.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) { if (!m?.map?.keep) m?.map?.dispose(); m?.dispose(); } o.dispatchEvent({ type: 'dispose' }); o.shadow?.map?.dispose(); });
    hands = keys = held = drag = down = party = null; host.style.cursor = ''; scene = null; live = null; fit = null; yaw.v = yaw.to = pitch.v = pitch.to = 0; plunge = null; fall = 0;
  }

  const stage = {
    renderer, camera, pads, resize, paused: false,
    draw, // step by hand, for stills
    step(dt) { t += dt; fall = 0; live?.update?.(dt, t); }, // move time on without drawing
    leave(id) { const s = !reduce && live?.leave?.(id); if (s) { plunge = { k: 0, time: s, w: fit.w, h: fit.h }; tags.forEach(g => { g.hidden = true; }); } return s || 0; }, // seconds the scene needs before the next one
    show(world, dock, game = {}, arrive = false) {
      clear(); const L = world.look; scene = new T.Scene(); host.style.touchAction = L.touch ?? 'pan-y';
      scene.fog = new T.Fog(L.fog ?? L.low, L.fogNear ?? 25, L.fogFar ?? 120); fogs = [scene.fog.near, scene.fog.far]; camera.fov = L.fov ?? 14;
      scene.add(sky(L), new T.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]));
      const sun = new T.DirectionalLight(L.sun, L.sunPower); sun.position.set(...L.sunAt).normalize().multiplyScalar(40); sun.castShadow = true;
      const b = L.shadow ?? 9, c = sun.shadow.camera; c.left = c.bottom = -b; c.right = c.top = b; c.near = 5; c.far = 90;
      sun.shadow.mapSize.setScalar(innerWidth < 700 ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; scene.add(sun);
      renderer.toneMappingExposure = L.exposure ?? 1;
      const ctx = {
        T, host, scene, camera, dock, sun, size: () => [W, H], pads,
        frame(w, h, at, dir, range) { fit = { w, h, at, dir: dir.clone().normalize(), range }; place(); },
        ...game, cheer,
        on(h) { hands = h; }, onKey(f) { keys = f; }, // pointer and keyboard, for this world only
        turn(y, p = 0) { yaw.to = y; pitch.to = p; }, view: { yaw, pitch }, move(at, w, h) { fit.at = at; if (w) { fit.w = w; fit.h = h; } },
        // a label you can press, so every tap in the picture also works from the keyboard
        press(html, at, cls, fn) { const g = ctx.tag(`<button type="button">${html}</button>`, at, 'go ' + cls); g.b = g.el.firstChild; g.b.addEventListener('click', fn); return g; },
        tag(html, at, cls = '') { const el = document.createElement('div'); el.className = 'tag ' + cls; el.innerHTML = html; labelHost.append(el); const g = { el, at, hidden: false }; tags.push(g); return g; },
      };
      game.ready?.(ctx); live = world.build(ctx) ?? {}; fall = arrive && !reduce && !live.still ? 1 : 0; resize();
    },
  };
  const ro = new ResizeObserver(resize); ro.observe(host);
  return stage;
}

// ---------- controls ----------
let uid = 0;
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export function slider(dock, { id, label, min, max, step, value, show, on }) {
  const f = el('div', 'field', `<label for="${id}">${label}</label><output for="${id}"></output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`), i = f.querySelector('input'), o = f.querySelector('output');
  const tell = () => { o.textContent = show(+i.value); i.style.setProperty('--at', (i.value - min) / (max - min) * 100 + '%'); };
  i.addEventListener('input', () => { tell(); on(+i.value); }); tell(); dock.append(f);
  return { set(v) { i.value = v; tell(); } };
}
export function choices(dock, label, list, value, on) {
  const g = el('fieldset', 'choices', `<legend>${label}</legend>`), n = 'c' + ++uid;
  g.append(...list.map(([v, text]) => { const l = el('label', '', `<input type="radio" name="${n}" id="${n}-${v}"${v === value ? ' checked' : ''}><span>${text}</span>`); l.firstChild.addEventListener('change', () => on(v)); return l; }));
  dock.append(g);
}
export function button(dock, text, on) { const b = el('button', 'act', text); b.type = 'button'; b.addEventListener('click', on); dock.append(b); return b; }
export function readout(dock) { const p = el('p', 'readout'); p.setAttribute('aria-live', 'polite'); (dock.words ?? dock).append(p); return p; }

// ---------- ground, scatter and small props shared by the worlds ----------
// shade(x, y, z, steep, c) sets the colour c at one corner; colours blend across facets, so nothing follows the grid in steps.
// marks draw anything with a clean edge (a path, a field, a bank): d(x, z) is how far inside it a point is, in world units
export function terrain({ w, d, grain: look, x = 0, z = 0, nx = 120, nz = 90, height, shade, warp, rough = 0.06, marks = [] }) {
  const g0 = new T.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2).translate(x, 0, z), p0 = g0.attributes.position, n0 = p0.count, c = new T.Color(), row = nx + 1, tint = new Float32Array(n0 * 3);
  for (let i = 0; i < n0; i++) p0.setY(i, height(p0.getX(i), p0.getZ(i)));
  for (let i = 0; i < n0; i++) { const y = p0.getY(i), dx = Math.abs(p0.getY(i % row < nx ? i + 1 : i - 1) - y), dz = Math.abs(p0.getY(i + row < n0 ? i + row : i - row) - y); shade(p0.getX(i), y, p0.getZ(i), Math.max(dx, dz), c); tint.set([c.r, c.g, c.b], i * 3); }
  if (warp) for (let i = 0; i < n0; i++) p0.setX(i, warp(p0.getX(i), p0.getZ(i))); // bends steep walls without sawing them against the grid
  g0.setAttribute('color', new T.BufferAttribute(tint, 3)); const g = g0; g.computeVertexNormals(); for (let i = n0 - row; i < n0; i++) p0.setZ(i, p0.getZ(i) + 45); const m = new T.Mesh(g, toon({ roughness: 1, grain: false })); m.receiveShadow = m.castShadow = true;
  if (marks.length) {
    const u = {}, S = 1.2; let head = 'varying vec2 vG;\n', body = '#include <color_fragment>\n float far, wide, h; vec2 q;\n';
    marks.forEach((k, n) => { const [x0, z0, bw, bd] = k.area, N = k.n ?? 320, H = Math.round(N * bd / bw), px = new Uint8Array(N * H * 4), reach = k.reach ?? S; for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) px[(j * N + i) * 4] = clamp(0.5 + 0.5 * k.d(x0 + (i + 0.5) / N * bw, z0 + (j + 0.5) / H * bd) / reach) * 255; const t = new T.DataTexture(px, N, H); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; m.addEventListener('dispose', () => t.dispose());
      u['mk' + n] = { value: t }; u['mc' + n] = { value: new T.Color(k.color) }; u['ma' + n] = { value: new T.Vector4(x0, z0, bw, bd) }; k.tint = u['mc' + n].value; head += `uniform sampler2D mk${n}; uniform vec3 mc${n}; uniform vec4 ma${n};\n`;
      body += `q = (vG - ma${n}.xy) / ma${n}.zw; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { h = (texture2D(mk${n}, q).r - .5) * ${(2 * reach).toFixed(3)}; wide = max(fwidth(h) * .8, ${(k.soft ?? 0.02).toFixed(3)}); diffuseColor.rgb = mix(diffuseColor.rgb, mc${n} * (.94 + .12 * fract(sin(dot(floor(vG * 3.), vec2(12.9, 78.2))) * 4375.5)), ${(k.opacity ?? 1).toFixed(2)} * smoothstep(-wide, wide, h)); }\n`; });
    m.material.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying vec2 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = position.xz;'); s.fragmentShader = head + s.fragmentShader.replace('#include <color_fragment>', body); }; m.material.customProgramCacheKey = () => 'marks' + body;
  }
  if (look !== false) grain(m.material, { land: true, ...look }); return m;
}
// signed distances for marks: inside is positive
export const inRect = (x, z, w, d, r = 0.3) => { const a = Math.abs(x) - w + r, b = Math.abs(z) - d + r; return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0); };
export const nearLine = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(a[0] + k * dx - x, a[1] + k * dz - z); };
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
export function setAt(mesh, i, x, y, z, s = 1, turn = 0, sy = s, tilt = 0) { mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, turn, tilt)), _s.set(s, sy, s))); mesh.instanceMatrix.needsUpdate = true; }
// many copies of one geometry; place(r, i) returns [x, y, z, size] or null to try again
export function scatter(geo, count, seed, place, mat) {
  if (geo.tree) { const spots = [], r = rng(seed); for (let k = 0; k < count * 40 && spots.length < count; k++) { const a = place(r, spots.length); if (a) spots.push([...a, r() * 6.28, r()]); } const L = new T.InstancedMesh(geo.geo.leaves, leafMat(), spots.length), W = new T.InstancedMesh(geo.geo.trunk, skin('wood'), spots.length), a = new T.Color(geo.leaf), b = new T.Color(geo.leaf2), c = new T.Color(), h = {}; spots.forEach(([x, y, z, s, q, v], i) => { for (const m of [L, W]) setAt(m, i, x, y, z, s * geo.size, q); c.copy(a).lerp(b, v).getHSL(h); L.setColorAt(i, c.setHSL(h.h > 0.2 && h.h < 0.45 ? lerp(h.h, 0.22, 0.55) : h.h, h.s * 0.72, Math.min(0.86, h.l * 1.06))); }); for (const m of [L, W]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } L.add(W); return L; }
  const m = new T.InstancedMesh(geo, mat ?? toon(), count), r = rng(seed); let n = 0;
  for (let k = 0; k < count * 40 && n < count; k++) { const a = place(r, n); if (a) setAt(m, n++, a[0], a[1], a[2], a[3], r() * 6.28); }
  m.count = n; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
export function crowd(geo, count, mat) {
  if (geo.tree) { const k = geo.size, L = new T.InstancedMesh(geo.geo.leaves.clone().scale(k, k, k), leafMat(), count), W = new T.InstancedMesh(geo.geo.trunk.clone().scale(k, k, k), skin('wood'), count), c = new T.Color(); W.instanceMatrix = L.instanceMatrix; for (let i = 0; i < count; i++) { c.set(geo.leaf).lerp(new T.Color(geo.leaf2), (i * 0.618) % 1); L.setColorAt(i, c); } for (const m of [L, W]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } L.add(W); return L; }
  const m = new T.InstancedMesh(geo, mat ?? toon(), count); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
export const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
export const rod = (a, b, h, n = 8, x = 0, y = 0, z = 0) => new T.CylinderGeometry(a, b, h, n).translate(x, y, z);
export function rockGeo(color, seed = 1, flat = 0.6) { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.22 * noise(p.getX(i) * 2 + seed, p.getZ(i) * 2 + p.getY(i) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * flat, p.getZ(i) * k); } g.computeVertexNormals(); return paint(g, color, 0.12); }
export function cottage(wall, roof, w = 1, h = 0.7, d = 0.8) {
  return solid([paint(box(w, h, d, 0, h / 2, 0), wall), paint(new T.CylinderGeometry(0.001, 0.86, 0.6, 4).rotateY(Math.PI / 4).scale(w, 1, d * 1.05).translate(0, h + 0.3, 0), roof), paint(box(0.18, 0.36, 0.04, w * 0.18, 0.18, d / 2), '#5b3a35'), paint(box(0.18, 0.18, 0.04, -w * 0.2, h * 0.55, d / 2), '#ffe7a8'), paint(box(0.14, 0.42, 0.14, -w * 0.25, h + 0.42, 0), '#8a5a4c')]);
}
export function flagPole(color, h = 1.5) { return solid([paint(rod(0.03, 0.04, h, 6, 0, h / 2, 0), '#6b4a3a'), paint(new T.ConeGeometry(0.2, 0.62, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.15).translate(0.32, h - 0.2, 0), color)]); }
export function car(color) { const m = solid([paint(box(1.3, 0.3, 0.62, 0, 0.3, 0), color), paint(box(0.7, 0.28, 0.54, -0.05, 0.58, 0), '#dff3ff'), paint(box(0.74, 0.06, 0.58, -0.05, 0.74, 0), color), ...[[-0.4, 0.3], [0.4, 0.3], [-0.4, -0.3], [0.4, -0.3]].map(([x, z]) => paint(new T.CylinderGeometry(0.16, 0.16, 0.1, 10).rotateX(Math.PI / 2).translate(x, 0.16, z), '#2b2b38'))]); return m; }
export function lerpTo(obj, key, to, k) { obj[key] += (to - obj[key]) * k; }
export function toggle(dock, id, text, on, fn) { const l = el('label', 'check', `<input type="checkbox" id="${id}"${on ? ' checked' : ''}><span>${text}</span>`); l.firstChild.addEventListener('change', e => fn(e.target.checked)); dock.append(l); }
export function row(dock, ...buttons) { const d = el('div', 'row'); d.append(...buttons); dock.append(d); return d; }

// a button that acts for as long as it is held; `text` can be changed through the returned element
export function hold(dock, text, on) {
  const b = el('button', 'act hold', text); b.type = 'button'; let is = false; const set = v => { if (v !== is) { is = v; b.classList.toggle('down', v); on(v); } };
  b.addEventListener('pointerdown', e => { b.setPointerCapture?.(e.pointerId); set(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, () => set(false));
  b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } }); b.addEventListener('keyup', () => set(false)); b.addEventListener('contextmenu', e => e.preventDefault());
  dock.append(b); return b;
}
// a labelled bar in the panel; set(0..1, text). band marks the part you want to stay in
export function meter(dock, label, band) {
  const m = el('div', 'meter', `<span>${label}</span><b></b><i>${band ? `<s style="left:${band[0] * 100}%;width:${(band[1] - band[0]) * 100}%"></s>` : ''}<u></u></i>`); dock.append(m); const b = m.querySelector('b'), u = m.querySelector('u');
  return { set(v, text, hot) { u.style.width = clamp(v) * 100 + '%'; m.classList.toggle('hot', !!hot); if (b.textContent !== text) b.textContent = text; } };
}
const _pl = new T.Plane(), _v = new T.Vector3();
export function onPlane(ray, normal, point) { return ray.ray.intersectPlane(_pl.setFromNormalAndCoplanarPoint(normal, point), new T.Vector3()); }
export const shuffle = (a, r = Math.random) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
// text drawn on a canvas, as a texture
export function letters(text, { w = 256, h = 256, size = 200, font = 'Caprasimo, Georgia, serif', ink = '#111', paper = null, flip = false, up = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  tex.write = (s, col = ink) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); if (paper) { x.fillStyle = paper; x.fillRect(0, 0, w, h); } if (flip) { x.translate(w, 0); x.scale(-1, 1); } x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${size}px ${font}`; x.fillText(s, w / 2, h / 2 + up); tex.needsUpdate = true; };
  tex.write(text); return tex;
}
