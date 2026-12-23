// The low-poly Earth shared by the globe page and the first era.
import { T, V, noise, fbm, clamp, smooth } from './engine.js';
import { isLand } from './landmask.js';
export const R = 5;
export const spot = (lat, lon, r = R) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return V(Math.cos(a) * Math.sin(o) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(o) * r); };
export const where = v => { const n = v.clone().normalize(); return [Math.asin(clamp(n.y, -1, 1)) * 180 / Math.PI, Math.atan2(n.x, n.z) * 180 / Math.PI]; };
const inBox = (a, o, [s, n, w, e]) => { const soft = 3; return smooth(s - soft, s + soft, a) * smooth(n + soft, n - soft, a) * smooth(w - soft, w + soft, o) * smooth(e + soft, e - soft, o); };
const DRY = [[16, 31, -15, 57], [37, 47, 55, 112], [25, 35, 60, 72], [-31, -19, 116, 142], [-28, -18, 13, 24], [26, 38, -117, -104], [-30, -18, -72, -67]], HIGH = [[28, 38, 72, 102], [-40, 8, -78, -67], [34, 62, -124, -106], [36, 43, 40, 55], [44, 47, 6, 14], [4, 14, 36, 41]];
// seabed that was dry when the sea was about 120 metres lower (rough outlines)
const SHELF = [[-7, 11, 99, 117], [-19, -6, 124, 145], [-42, -38, 143, 149], [56, 71, 164, 180], [56, 71, -180, -158], [51, 58, -1, 8], [27, 40, 118, 126], [47, 53, -8, 2]];

export function earth({ detail = 62 } = {}) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), info = [], c = new T.Color(), C = x => new T.Color(x), v = V(0, 0, 0);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); const [a, o] = where(v), up = isLand(a, o) ? 1.012 + 0.006 * noise(a * 0.4, o * 0.4) + 0.028 * Math.max(...HIGH.map(b => inBox(a, o, b))) * (0.7 + 0.5 * noise(a, o * 0.7)) : 1; v.multiplyScalar(R * up); p.setXYZ(i, v.x, v.y, v.z); }
  const deep = C('#1d6fb0'), deep2 = C('#2a86c4'), coast = C('#5fc4d8'), grass = C('#7fbf52'), wood = C('#3f8f4c'), jungle = C('#2f8a4a'), sand = C('#efc983'), rock = C('#a98f78'), snow = C('#ffffff'), cold = C('#a9b58a'), shelf = C('#b9b178'), base = [];
  for (let i = 0; i < n; i += 3) {
    v.set(0, 0, 0); for (let j = 0; j < 3; j++) v.add(new T.Vector3().fromBufferAttribute(p, i + j)); v.divideScalar(3); const [a, o] = where(v), abs = Math.abs(a), k = fbm(o * 0.12 + 3, a * 0.12), land = isLand(a, o);
    if (land) { c.copy(grass).lerp(wood, clamp(0.5 + k * 1.6)); c.lerp(jungle, smooth(14, 6, abs) * 0.9); c.lerp(cold, smooth(52, 64, abs + k * 8)); c.lerp(sand, Math.max(...DRY.map(b => inBox(a, o, b)))); const h = Math.max(...HIGH.map(b => inBox(a, o, b))); c.lerp(rock, h * 0.7); if (h > 0.75 && noise(a * 2, o * 2) > 0.1) c.copy(snow); if (a < -62 || a > 74 + k * 6 || (a > 60 && o > -56 && o < -18)) c.copy(snow); }
    else { c.copy(deep).lerp(deep2, clamp(0.5 + k * 1.5)); let near = 0; for (const [da, dn] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) near += isLand(a + da, o + dn / Math.max(0.3, Math.cos(a * Math.PI / 180))); if (near) c.lerp(coast, 0.35 + near * 0.12); if (a > 80 + k * 5) c.copy(snow); }
    const shade = 1 + noise(a * 5, o * 5) * 0.045; c.multiplyScalar(shade); base.push(c.r, c.g, c.b); const sh = land ? 0 : Math.max(...SHELF.map(b => inBox(a, o, b)));
    // how cold it must be (0 to 1) before ice covers this face: the big sheets lay on North America and northern Europe
    const west = o > -140 && o < -52, eu = o > -10 && o < 60; info.push({ sh: sh + k * 0.3 > 0.45, ice: a < 0 ? 9 : west ? clamp((60 + k * 8 - a) / 20 + 0.55, 0.25, 9) : eu ? clamp((66 + k * 8 - a) / 16 + 0.5, 0.3, 9) : a > 72 ? 0.3 : 9, land });
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 })); mesh.receiveShadow = true;
  mesh.cold = k => { // 0 is today, 1 is the coldest point of the ice age
    info.forEach((f, i) => { c.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]); if (f.sh && k > 0.3) c.lerp(shelf, smooth(0.3, 0.7, k)); if ((f.land || f.sh) && k > f.ice) c.lerp(snow, smooth(f.ice, f.ice + 0.12, k)); for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i * 3 + j) * 3); }); g.attributes.color.needsUpdate = true;
  };
  mesh.cold(0); return mesh;
}
export function air(color = '#8fd0ff') { // a soft rim of atmosphere
  return new T.Mesh(new T.SphereGeometry(R * 1.13, 48, 32), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(color) } }, vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 n; uniform vec3 c; void main(){ float k = pow(max(0., -n.z) * 2.2, 2.6); gl_FragColor = vec4(c, clamp(k * .55, 0., .75)); }' }));
}
// the turn of the camera that puts a place in front, given the camera's starting direction
export function facing(lat, lon, dir, lean = 0.75) { const s = new T.Spherical().setFromVector3(dir), want = lon * Math.PI / 180; let y = want - s.theta; y = Math.atan2(Math.sin(y), Math.cos(y)); return [y, (Math.PI / 2 - lat * lean * Math.PI / 180) - s.phi]; }
// steps from the current turn to the nearest equal angle, so the globe never spins the long way round
export const nearest = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const NIGHT = { top: '#0b1638', mid: '#16305f', low: '#24497f', disc: '#24497f', discAt: [0, -1, 0], halo: 0, hemi: ['#dcecff', '#4a5a8a', 1.5], sun: '#fff1d0', sunPower: 3, sunAt: [-0.5, 0.55, 0.8], shadow: 8, fogNear: 200, fogFar: 600 };
