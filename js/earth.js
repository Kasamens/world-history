// The low-poly Earth shared by the globe page and the first era. The land is faceted; the coastlines are drawn smoothly on top.
import { T, V, noise, fbm, clamp, smooth, rng, cloud, crowd } from './engine.js';
import { LAND, MW, MH } from './landmask.js';
export const R = 5;
export const spot = (lat, lon, r = R) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return V(Math.cos(a) * Math.sin(o) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(o) * r); };
export const where = v => { const n = v.clone().normalize(); return [Math.asin(clamp(n.y, -1, 1)) * 180 / Math.PI, Math.atan2(n.x, n.z) * 180 / Math.PI]; };
const inBox = (a, o, [s, n, w, e], soft = 3) => smooth(s - soft, s + soft, a) * smooth(n + soft, n - soft, a) * smooth(w - soft, w + soft, o) * smooth(e + soft, e - soft, o), most = (a, o, list, soft) => { let m = 0; for (const b of list) m = Math.max(m, inBox(a, o, b, soft)); return m; };
const DRY = [[16, 31, -15, 57], [37, 47, 55, 112], [25, 35, 60, 72], [-31, -19, 116, 142], [-28, -18, 13, 24], [26, 38, -117, -104], [-30, -18, -72, -67]], HIGH = [[28, 38, 72, 102], [-40, 8, -78, -67], [34, 62, -124, -106], [36, 43, 40, 55], [44, 47, 6, 14], [4, 14, 36, 41]];
// seabed that was dry when the sea was about 120 metres lower (rough outlines)
const SHELF = [[-7, 11, 99, 117], [-19, -6, 124, 145], [-42, -38, 143, 149], [56, 71, 164, 180], [56, 71, -180, -158], [51, 58, -1, 8], [27, 40, 118, 126], [47, 53, -8, 2]];

// Blurring the grid turns its stair-steps into a smooth slope, and the shader draws the coast along one height of that slope.
// red: land, green: a wide halo for shallow water, blue: the ice-age shelf
const EDGE = 0.44; let field = null;
function blur(src, r) { // three box passes come close to a round blur; rows wrap round the world and widen towards the poles
  let a = Float32Array.from(src), b = new Float32Array(MW * MH);
  for (let n = 0; n < 3; n++) {
    for (let j = 0; j < MH; j++) { const k = Math.min(40, Math.round(r / Math.max(0.12, Math.sin((j + 0.5) / MH * Math.PI)))), w = 2 * k + 1; let s = 0; for (let i = -k; i <= k; i++) s += a[j * MW + (i + MW) % MW]; for (let i = 0; i < MW; i++) { b[j * MW + i] = s / w; s += a[j * MW + (i + k + 1) % MW] - a[j * MW + (i - k + MW) % MW]; } }
    for (let i = 0; i < MW; i++) { let s = 0; const at = j => b[clamp(j, 0, MH - 1) * MW + i]; for (let j = -r; j <= r; j++) s += at(j); for (let j = 0; j < MH; j++) { a[j * MW + i] = s / (2 * r + 1); s += at(j + r + 1) - at(j - r); } }
  } return a;
}
function chart() {
  if (field) return field; const near = blur(LAND, 1), wide = blur(LAND, 5), d = new Uint8Array(MW * MH * 4);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { const n = j * MW + i, a = 90 - (j + 0.5) / 2, o = (i + 0.5) / 2 - 180; d[n * 4] = near[n] * 255; d[n * 4 + 1] = wide[n] * 255; d[n * 4 + 2] = Math.min(1, most(a, o, SHELF, 2.5) * 0.8 + 0.12 * wide[n]) * 255; }
  return field = { near, d };
}
export function chartTexture() { const t = new T.DataTexture(chart().d, MW, MH); t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }
export const height = (a, o) => { const { near } = chart(), x = (o + 180) * 2 - 0.5, y = clamp((90 - a) * 2 - 0.5, 0, MH - 1.001), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, g = (p, q) => near[q * MW + (p + MW) % MW]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };

export function earth({ detail = 62 } = {}) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), wet = new Float32Array(n * 3), ice = new Float32Array(n), c = new T.Color(), C = x => new T.Color(x), v = V(0, 0, 0), w = V(0, 0, 0);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i); const [a, o] = where(v), k = noise(o * 0.13 + 3, a * 0.13), up = 1 + smooth(EDGE - 0.1, 0.75, height(a, o)) * (0.012 + 0.006 * noise(a * 0.4, o * 0.4) + 0.03 * most(a, o, HIGH) * (0.7 + 0.5 * noise(a, o * 0.7))); v.multiplyScalar(R * up); p.setXYZ(i, v.x, v.y, v.z);
    // how cold it must be (0 to 1) before ice covers this place: the big sheets lay on North America and northern Europe
    ice[i] = Math.min(3, a < 0 ? 3 : o > -140 && o < -52 ? clamp((60 + k * 8 - a) / 20 + 0.55, 0.25, 3) : o > -10 && o < 60 ? clamp((66 + k * 8 - a) / 16 + 0.5, 0.3, 3) : a > 72 ? 0.3 : 3);
  }
  const deep = C('#1a5fa3'), deep2 = C('#2a80c2'), grass = C('#8cc456'), wood = C('#4a9c50'), jungle = C('#2f8a4a'), sand = C('#efc983'), rock = C('#a98f78'), snow = C('#ffffff'), cold = C('#a9b58a');
  for (let i = 0; i < n; i += 3) {
    v.set(0, 0, 0); for (let j = 0; j < 3; j++) v.add(w.fromBufferAttribute(p, i + j)); v.divideScalar(3); const [a, o] = where(v), abs = Math.abs(a), k = fbm(o * 0.12 + 3, a * 0.12), h = most(a, o, HIGH), s = 1 + noise(a * 5, o * 5) * 0.06;
    c.copy(grass).lerp(wood, clamp(0.5 + k * 1.6)); c.lerp(jungle, smooth(14, 6, abs) * 0.9); c.lerp(cold, smooth(52, 64, abs + k * 8)); c.lerp(sand, most(a, o, DRY)); c.lerp(rock, h * 0.7); if (h > 0.75 && noise(a * 2, o * 2) > 0.1) c.copy(snow); if (a < -62 || a > 74 + k * 6 || (a > 60 && o > -56 && o < -18)) c.copy(snow);
    c.multiplyScalar(s); for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i + j) * 3);
    c.copy(deep).lerp(deep2, clamp(0.5 + k * 1.5)); if (a > 80 + k * 5) c.copy(snow); c.multiplyScalar(s); for (let j = 0; j < 3; j++) wet.set([c.r, c.g, c.b], (i + j) * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('sea', new T.BufferAttribute(wet, 3)); g.setAttribute('ice', new T.BufferAttribute(ice, 1)); g.computeVertexNormals();
  const tex = chartTexture();
  const u = { chart: { value: tex }, chill: { value: 0 }, coast: { value: C('#6fd3df') }, sandy: { value: C('#f3dca4') }, bare: { value: C('#b9b178') } }, m = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 sea; attribute float ice; varying vec3 vSea, vDir; varying float vIce;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSea = sea; vIce = ice; vDir = position;');
    s.fragmentShader = 'uniform sampler2D chart; uniform float chill; uniform vec3 coast, sandy, bare; varying vec3 vSea, vDir; varying float vIce; float onLand;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 d = normalize(vDir); vec3 f = texture2D(chart, vec2(atan(d.x, d.z) / 6.2831853 + .5, acos(clamp(d.y, -1., 1.)) / 3.14159265)).rgb;
      float s = max(f.r, f.b * smoothstep(.3, .9, chill)), w = fwidth(s) * .8 + .002; onLand = smoothstep(${EDGE} - w, ${EDGE} + w, s);
      vec3 water = mix(vSea, coast, .75 * smoothstep(.1, .5, max(f.g, s))); water = mix(water, vec3(1.), .55 * smoothstep(${EDGE} - .1, ${EDGE} - .04, s));
      vec3 ground = mix(sandy, diffuseColor.rgb, smoothstep(${EDGE} + .02, ${EDGE} + .16, s)); ground = mix(bare, ground, smoothstep(${EDGE} - .04, ${EDGE} + .04, f.r));
      ground = mix(ground, vec3(1.), smoothstep(vIce, vIce + .07, chill)); diffuseColor.rgb = mix(water, ground, onLand);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.6, .9, onLand);');
  };
  const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; mesh.cold = k => { u.chill.value = k; }; // 0 is today, 1 is the coldest point of the ice age
  return mesh;
}
export function air(color = '#8fd0ff') { // a soft rim of atmosphere
  return new T.Mesh(new T.SphereGeometry(R * 1.13, 48, 32), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(color) } }, vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 n; uniform vec3 c; void main(){ float k = pow(max(0., -n.z) * 2.2, 2.6); gl_FragColor = vec4(c, clamp(k * .55, 0., .75)); }' }));
}
// small clouds that drift over the oceans; turn the group a little each frame
export function weather(seed = 4, count = 26) {
  const g = new T.Group(), r = rng(seed), up = V(0, 1, 0), geo = [1, 2, 3].map(i => { const c = cloud(i); c.material.dispose(); return c.geometry; }), mat = new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#bcd4f2', emissiveIntensity: 0.35, flatShading: true, transparent: true, opacity: 0.92 });
  for (let k = 0, i = 0; k < 900 && i < count; k++) { const a = (r() - 0.5) * 116, o = r() * 360 - 180; if (height(a, o) > 0.12) continue; const m = new T.Mesh(geo[i % 3], mat), at = spot(a, o, R * 1.045); m.position.copy(at); m.quaternion.setFromUnitVectors(up, at.normalize()); m.rotateY(r() * 6); m.scale.setScalar(0.1 + r() * 0.12); m.scale.y *= 0.6; g.add(m); i++; }
  return g;
}
// the turn of the camera that puts a place in front, given the camera's starting direction
export function facing(lat, lon, dir, lean = 0.75) { const s = new T.Spherical().setFromVector3(dir), want = lon * Math.PI / 180; let y = want - s.theta; y = Math.atan2(Math.sin(y), Math.cos(y)); return [y, (Math.PI / 2 - lat * lean * Math.PI / 180) - s.phi]; }
// steps from the current turn to the nearest equal angle, so the globe never spins the long way round
export const nearest = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const NIGHT = { top: '#0b1638', mid: '#16305f', low: '#24497f', disc: '#24497f', discAt: [0, -1, 0], halo: 0, hemi: ['#dcecff', '#4a5a8a', 1.5], sun: '#fff1d0', sunPower: 3, sunAt: [-0.5, 0.55, 0.8], shadow: 8, fogNear: 200, fogFar: 600 };
