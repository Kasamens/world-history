// People in the manner of an animated film: big heads, big eyes, soft round limbs, every one a little different.
// One body is bent, dressed and given its expression by the graphics card, so hundreds cost little. Those near the camera get a finer body.
import { T, V, small, clock, part, join } from './engine.js';
export const ACT = { stand: 0, walk: 1, haul: 2, hammer: 3, carry: 4, lead: 5, knead: 6, pour: 7, reap: 8, row: 9, cheer: 10, sit: 11, wonder: 12 };
export const LOOK = { short: 0, shaved: 1, cloth: 2, curls: 3, woman: 4, child: 5, hero: 6, mason: 7, girl: 8 }, FACE = { calm: 0, smile: 1, strain: 2, joy: 3, awe: 4 };
const ALL = 511, bits = (...s) => s.reduce((a, k) => a + 2 ** LOOK[k], 0);
// limbs: 0 trunk, 1/2 upper arms, 3/4 forearms, 5/6 thighs, 7/8 shins, 9 kilt, 10 mallet, 11 basket, 12 staff, 13 head, 14 jar, 15 bread
// kinds: 0 skin, 1 linen, 2 hair, 3 own colour, 4 eye, 5 brow, 6 trim
function bodyGeo(fine) {
  const P = [], Q = fine ? 18 : 6, add = (g, limb, kind, tint = '#ffffff', who = ALL) => { const q = part(g, 'plain', tint), n = q.attributes.position.count; for (const [k, v] of [['limb', limb], ['kind', kind], ['who', who]]) q.setAttribute(k, new T.BufferAttribute(new Float32Array(n).fill(v), 1)); P.push(q); };
  const ball = (r, x, y, z, a = 1, b = 1, c = 1, q = Q) => new T.SphereGeometry(r, q, Math.max(3, Math.round(q * 0.7))).scale(a, b, c).translate(x, y, z), turned = (pts, q = fine ? 22 : 7) => new T.LatheGeometry(new T.SplineCurve((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(p => new T.Vector2(...p))).getPoints(fine ? pts.length * 3 : Math.min(5, pts.length - 1)).map(p => new T.Vector2(Math.max(0, p.x), p.y)), q);
  const limb = (r0, r1, y0, y1, x, z = 0) => { const p = [], n = fine ? 5 : 1; for (let i = 0; i <= n; i++) { const a = -1.571 + i / n * 1.571; p.push(new T.Vector2(Math.cos(a) * r1, y1 + Math.sin(a) * r1)); } for (let i = 0; i <= n; i++) { const a = i / n * 1.571; p.push(new T.Vector2(Math.cos(a) * r0, y0 + Math.sin(a) * r0)); } return new T.LatheGeometry(p, fine ? 14 : 5).translate(x, 0, z); };
  add(turned([[0, 0.8], [0.12, 0.82], [0.172, 0.92], [0.166, 1.06], [0.176, 1.2], [0.194, 1.33], [0.15, 1.425], [0.07, 1.475], [0.062, 1.56]]).scale(1.06, 1, 0.82), 0, 0);
  // head: a soft egg, narrower at the chin
  const h = new T.SphereGeometry(0.25, fine ? 34 : 10, fine ? 24 : 7), hp = h.attributes.position; for (let i = 0; i < hp.count; i++) { const y = hp.getY(i) / 0.25, k = y < 0 ? 1 - 0.2 * y * y : 1; hp.setXYZ(i, hp.getX(i) * k * 0.99, hp.getY(i) * 1.1, hp.getZ(i) * (y < 0 ? 1 - 0.1 * y * y : 1) * 0.95); } h.computeVertexNormals(); h.translate(0, 1.76, 0); add(h, 13, 0);
  for (const s of [-1, 1]) { if (fine) add(ball(0.055, s * 0.247, 1.735, -0.015, 0.5, 1.15, 0.85, fine ? 12 : 5), 13, 0); add(ball(0.074, s * 0.094, 1.772, 0.176, 1, 1.12, 1, fine ? 22 : 7), 13, 4); if (fine) add(new T.TorusGeometry(0.075, 0.0125, 6, 10, 1.25).rotateZ(0.95).scale(0.9, 0.62, 1).translate(s * 0.097, 1.835, 0.216), 13, 5); }
  add(ball(0.04, 0, 1.712, 0.243, 1.08, 0.9, 0.9, fine ? 14 : 5), 13, 0);
  const cap = (r, a, tilt, y = 1.775, z = -0.012) => new T.SphereGeometry(r, fine ? 30 : 9, fine ? 14 : 5, 0, 6.2832, 0, a).scale(1, 1.08, 0.97).rotateX(tilt).translate(0, y, z);
  add(cap(0.263, 1.5, -0.5), 13, 2, '#fff', bits('short', 'hero', 'mason')); add(cap(0.27, 1.95, -0.62), 13, 2, '#fff', bits('woman', 'girl')); add(limb(0.12, 0.1, 1.72, 1.46, 0, -0.17).scale(1.75, 1, 0.85), 13, 2, '#fff', bits('woman', 'girl')); for (const s of [-1, 1]) add(limb(0.055, 0.05, 1.76, 1.47, s * 0.235, 0.03), 13, 2, '#fff', bits('woman', 'girl'));
  for (let i = 0; i < (fine ? 34 : 9); i++) { const y = 1 - i / (fine ? 34 : 9) * 1.05, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * q, z = Math.sin(a) * q; if (z > 0.45 && y < 0.55) continue; add(ball(fine ? 0.066 : 0.125, x * 0.235, 1.79 + y * 0.245, z * 0.225 - 0.02, 1, 1, 1, fine ? 8 : 5), 13, 2, '#fff', bits('curls')); }
  add(cap(0.272, 1.42, -0.32), 13, 1, '#fff', bits('cloth')); add(limb(0.1, 0.06, 1.72, 1.5, 0, -0.2).scale(1.5, 1, 0.9), 13, 1, '#fff', bits('cloth')); add(new T.TorusGeometry(0.262, 0.018, fine ? 8 : 4, fine ? 30 : 10).rotateX(1.571 - 0.32).translate(0, 1.815, -0.005), 13, 6, '#fff', bits('cloth', 'mason', 'hero'));
  add(new T.TorusGeometry(0.068, 0.034, fine ? 9 : 4, fine ? 14 : 6).rotateY(1.571).translate(0.245, 1.86, -0.05), 13, 2, '#fff', bits('child')); add(limb(0.04, 0.022, 1.83, 1.58, 0.268, -0.05), 13, 2, '#fff', bits('child')); add(ball(0.03, 0.268, 1.8, -0.05, 1.5, 0.7, 1.5, fine ? 10 : 5), 13, 6, '#fff', bits('child'));
  for (const s of [-1, 1]) { const a = s < 0 ? 0 : 1; add(limb(0.064, 0.05, 1.385, 1.12, s * 0.218), 1 + a, 0); add(limb(0.051, 0.041, 1.11, 0.875, s * 0.218), 3 + a, 0); add(ball(0.062, s * 0.222, 0.8, 0.008, 0.82, 1.1, 0.95, fine ? 14 : 5), 3 + a, 0); if (fine) add(limb(0.028, 0.022, 0.83, 0.775, s * 0.2, 0.055), 3 + a, 0); add(limb(0.092, 0.07, 0.88, 0.5, s * 0.1), 5 + a, 0); add(limb(0.07, 0.05, 0.5, 0.12, s * 0.1), 7 + a, 0); add(ball(0.072, s * 0.102, 0.052, 0.055, 0.86, 0.72, 1.7, fine ? 14 : 6), 7 + a, 0); if (fine) add(new T.TorusGeometry(0.056, 0.012, 6, 14).rotateX(1.571).translate(s * 0.225, 0.9, 0), 3 + a, 6, '#fff', bits('woman', 'hero', 'child', 'girl')); }
  add(turned([[0.176, 1.03], [0.186, 0.98], [0.2, 0.86], [0.232, 0.68], [0.256, 0.54], [0.245, 0.515], [0.2, 0.53]], fine ? 34 : 9).scale(1.04, 1, 0.88), 9, 1); add(new T.TorusGeometry(0.183, 0.026, fine ? 9 : 4, fine ? 26 : 9).scale(1.05, 0.85, 1).rotateX(1.571).translate(0, 1.015, 0), 0, 6);
  const wide = new T.TorusGeometry(0.115, 0.05, fine ? 9 : 4, fine ? 28 : 9).scale(1.12, 0.95, 0.62).rotateX(1.571 + 0.1).translate(0, 1.435, 0.006); add(wide, 0, 6, '#fff', bits('woman', 'hero', 'child', 'girl')); add(turned([[0.18, 1.0], [0.176, 1.1], [0.182, 1.22], [0.186, 1.32], [0.15, 1.39]]).scale(1.09, 1, 0.86), 0, 1, '#fff', bits('woman', 'girl')); add(turned([[0.2, 0.62], [0.25, 0.5], [0.225, 0.3], [0.21, 0.24], [0.18, 0.26]], fine ? 26 : 8).scale(1, 1, 0.86), 9, 1, '#fff', bits('woman', 'girl'));
  add(limb(0.022, 0.022, 1.0, 0.66, 0.225, 0.03), 10, 3, '#a87446'); add(new T.CapsuleGeometry(0.078, 0.12, 4, fine ? 14 : 6).rotateX(1.571).translate(0.225, 0.64, 0.05), 10, 3, '#d9b98a');
  add(turned([[0, 2.02], [0.17, 2.03], [0.235, 2.12], [0.27, 2.24], [0.255, 2.26], [0.23, 2.2]]), 11, 3, '#d8a75a'); add(ball(0.22, 0, 2.23, 0, 1, 0.5, 1), 11, 3, '#e8c878'); for (let i = 0; i < (fine ? 5 : 0); i++) add(ball(0.085, Math.cos(i * 1.257) * 0.12, 2.3, Math.sin(i * 1.257) * 0.12, 1.2, 0.8, 1, fine ? 12 : 5), 11, 3, i % 2 ? '#cf8a3c' : '#e0a552');
  add(limb(0.02, 0.02, 1.75, -0.02, 0.225, 0.12), 12, 3, '#9a6a3c'); add(ball(0.045, 0.225, 1.77, 0.12, 1, 1, 1, fine ? 12 : 5), 12, 3, '#d8a24a');
  add(turned([[0, 0.5], [0.1, 0.52], [0.165, 0.64], [0.15, 0.78], [0.075, 0.87], [0.095, 0.93], [0.07, 0.92]]).rotateX(0.5).translate(0.04, 0.12, -0.2), 14, 3, '#cf7443'); add(ball(0.075, 0.205, 0.77, 0.09, 1.35, 0.75, 1, fine ? 14 : 6), 15, 3, '#d08a3e');
  const g = join(P, [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['limb', 1], ['kind', 1], ['who', 1]]); g.deleteAttribute('uv'); return g;
}
const POSE = `
attribute float limb, kind, who; attribute vec4 iPos, iAct, iLook; uniform float clock; varying vec3 vRest; flat varying float vKind, vLimb; flat varying vec4 vWho;
void turn(inout vec3 p, inout vec3 n, vec3 o, float a) { float c = cos(a), s = sin(a); p -= o; p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z) + o; n = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z); }
void spin(inout vec3 p, inout vec3 n, float a) { float c = cos(a), s = sin(a); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz; }
void body(inout vec3 p, inout vec3 n) {
  vRest = p; vKind = kind; vLimb = limb; float act = floor(iAct.x + .5), seed = iAct.w, face = iLook.w; vWho = vec4(seed, iLook.z, face, iLook.x);
  float t = clock * iAct.z + iAct.y * 6.283, s = sin(t), c = cos(t), lean = .02, dy = 0., hL = 0., hR = 0., kL = .04, kR = .04, sL = .08, sR = -.05, eL = -.3, eR = -.34, out_ = .16, yaw = 0., nod = 0., look_ = .35 * sin(clock * .5 + seed * 70.) * smoothstep(.1, .6, sin(clock * .31 + seed * 20.));
  if (act == 0.) { lean = .02 + .02 * sin(clock * .9 + seed * 40.); yaw = .3 * sin(clock * .23 + seed * 60.); eR = seed > .5 ? -1.6 : -.3; sR = seed > .5 ? -.35 : .05; dy = -.006 + .006 * sin(clock * 1.8 + seed * 9.); }
  if (act == 1. || act == 4. || act == 5.) { hL = -.56 * s; hR = .56 * s; kL = .08 + .85 * max(0., c); kR = .08 + .85 * max(0., -c); sL = .5 * s; sR = -.5 * s; eL = eR = -.55; dy = -.045 * abs(s) + .02; lean = .07; yaw = .08 * s; }
  if (act == 2.) { hL = -.35 - .62 * s; hR = -.35 + .62 * s; kL = .3 + .8 * max(0., c); kR = .3 + .8 * max(0., -c); dy = -.12; lean = .62 + .06 * sin(2. * t); sL = -.75; eL = -1.75; sR = -.35; eR = -1.95; nod = -.38; look_ = 0.; }
  if (act == 3.) { float w = fract(t / 6.283), k = w < .6 ? w / .6 : max(0., 1. - (w - .6) / .12); lean = .55 - .24 * k; hL = -.5; kL = .55; hR = .15; kR = .3; dy = -.09; sR = -.75 - 1.75 * k * k; eR = -.5 - .7 * k; sL = -1.05; eL = -.5; nod = -.1; look_ = 0.; }
  if (act == 4.) { sL = sR = -2.72; eL = eR = -.5; out_ = .36; lean = .0; look_ *= .5; }
  if (act == 5.) { sR = -.62; eR = -.75; sL *= .5; nod = -.05; }
  if (act == 6.) { dy = -.44; hL = hR = -1.35; kL = kR = 2.35; lean = .4 + .14 * s; sL = sR = -.85 - .16 * s; eL = eR = -.25; }
  if (act == 7.) { lean = .2; sL = sR = -.78 + .06 * s; eL = eR = -.7; out_ = -.32; hL = -.52 * s; hR = .52 * s; kL = .1 + .6 * max(0., c); kR = .1 + .6 * max(0., -c); dy = -.03 * abs(s); nod = -.06; look_ = .28 * sin(clock * .8); }
  if (act == 8.) { lean = .95 + .06 * s; hL = -.3; kL = .4; hR = .1; kR = .3; dy = -.06; yaw = .35 * s; sR = -1.1; sL = -1.25; eL = eR = -.25; nod = -.4; }
  if (act == 9.) { dy = -.42; hL = hR = -1.45; kL = kR = 1.1; lean = .1 + .34 * s; sL = sR = -1.15 - .35 * s; eL = eR = -.75 + .55 * s; }
  if (act == 10.) { sL = -2.6 + .35 * sin(t * 1.7); sR = -2.6 + .35 * cos(t * 1.6); eL = eR = -.45 + .2 * s; out_ = .5; dy = .1 * max(0., s) - .04; kL = kR = .1 + .3 * max(0., -s); hL = hR = -.5 * kL; lean = -.08; nod = -.1; }
  if (act == 11.) { dy = -.72; hL = hR = -1.42; kL = kR = 2.05; lean = .12 + .03 * sin(clock + seed * 30.); float bite = smoothstep(.2, .7, sin(clock * .7 + seed * 50.)); sL = -.75; sR = -.7 - .62 * bite; eL = -.95; eR = -1.1 - .95 * bite; nod = .08 * bite; }
  if (act == 12.) { lean = -.05; nod = -.32; look_ = .1 * sin(clock * .4); sL = .1; sR = .05; eL = eR = -.25; dy = .004 * sin(clock * 1.6); }
  bool gone = (limb == 10. && act != 3.) || (limb == 11. && act != 4.) || (limb == 12. && act != 5.) || (limb == 14. && act != 7.) || (limb == 15. && act != 11.) || mod(floor(who / exp2(floor(iLook.z + .5))), 2.) < .5;
  if (gone) { p = vec3(0., -90., 0.); n = vec3(0., 1., 0.); return; }
  float side = p.x < 0. ? -1. : 1., w = iLook.y, young = clamp((1. - iLook.x) * 2.2, 0., 1.);
  if (kind == 5.) { p.y += face > 3.5 ? .035 : face > 2.5 ? .022 : face > 1.5 ? -.02 + (abs(p.x) - .095) * .5 : .004 * sin(clock * .7 + seed * 30.); if (face > 1.5 && face < 2.5) p.x *= .93; }
  if (limb == 0. || limb == 9.) { float belly = smoothstep(1.3, 1.02, p.y) * max(0., w - 1.05); p.x *= mix(1., w, .85); p.z *= mix(1., w, .7); if (p.z > 0.) p.z += belly * .22 * smoothstep(.75, .95, p.y); }
  if (limb >= 1. && limb <= 4. || limb == 10. || limb == 12. || limb == 15.) p.x += side * .16 * (w - 1.); if (limb >= 5. && limb <= 8.) p.x += side * .05 * (w - 1.);
  if (limb == 13. || limb == 11.) { vec3 o = vec3(0., 1.5, 0.); float k = 1. + .34 * young; p = (p - o) * k + o; if (limb == 13.) { turn(p, n, o, nod + .04 * sin(clock * .8 + seed * 44.)); spin(p, n, look_); } }
  if (limb == 3. || limb == 4. || limb == 10. || limb == 12. || limb == 15.) turn(p, n, vec3(0., 1.115, 0.), limb == 3. ? eL : eR);
  if (limb == 14.) { turn(p, n, vec3(0., 1.115, 0.), eR); turn(p, n, vec3(0., 1.385, 0.), sR); turn(p, n, vec3(0., .95, .45), .25 + .2 * sin(clock * 1.3)); }
  if (limb >= 1. && limb <= 4. || limb == 10. || limb == 12. || limb == 15.) { turn(p, n, vec3(0., 1.385, 0.), (limb == 1. || limb == 3.) ? sL : sR); float far = length(vec2(p.y - 1.385, p.z)); p.x += side * far * out_ * .6; }
  if (limb == 7. || limb == 8.) turn(p, n, vec3(0., .5, 0.), limb == 7. ? kL : kR);
  if (limb >= 5. && limb <= 8.) turn(p, n, vec3(0., .9, 0.), (limb == 5. || limb == 7.) ? hL : hR);
  if (limb == 9.) { float k = clamp((1. - p.y) / .44, 0., 1.4), f = mix(hL, hR, smoothstep(-.12, .12, p.x)); if (p.z < 0.) f = max(f, -.3); else f = min(f, .3); if (act == 11. || act == 6. || act == 9.) f *= .66; turn(p, n, vec3(0., .97, 0.), f * k * .85); }
  if (limb < 5. || limb >= 10.) { spin(p, n, yaw); turn(p, n, vec3(0., .93, 0.), lean); }
  p.y += dy; p *= iLook.x * .93; spin(p, n, iPos.w); p += iPos.xyz;
}
`;
const PAINT = `
varying vec3 vRest; flat varying float vKind, vLimb; flat varying vec4 vWho; uniform float clock; float gleam = 0., rough = .7, isSkin = 0.;
vec3 dye(float k) { k = fract(k); return k < .22 ? vec3(.78, .2, .1) : k < .44 ? vec3(.03, .4, .46) : k < .62 ? vec3(.9, .55, .1) : k < .8 ? vec3(.1, .2, .5) : vec3(.36, .5, .14); }
vec3 paint(vec3 own) {
  if (vLimb == 0. && vKind < .5 && vRest.y < 1.02 || (vLimb == 5. || vLimb == 6.) && vRest.y > .64) { rough = .86; return vec3(.86, .81, .68); }
  float seed = vWho.x, sty = floor(vWho.y + .5), face = vWho.z; bool mine = sty == 5. || sty == 6. || sty == 8.; vec3 flesh = mix(vec3(.5, .275, .165), vec3(.2, .1, .058), mine ? .4 : fract(seed * 7.31)), p = vRest;
  if (vKind < .5) { isSkin = 1.; rough = .56; vec3 c = flesh; if (vLimb == 13.) {
      vec3 q = p - vec3(0., 1.76, 0.); float ax = abs(q.x); c = mix(c, c * vec3(1.45, .8, .72), .55 * smoothstep(.085, .02, length(vec2(ax - .135, q.y + .07))) * step(0., q.z)); c = mix(c, c * vec3(1.25, .82, .75), .5 * smoothstep(.05, .03, length(p - vec3(0., 1.712, .25)))); c = mix(c, c * vec3(1.2, .8, .7), smoothstep(.225, .25, ax));
      if (q.z > 0.) { float smile = face > 3.5 ? .1 : face > 2.5 ? 2.6 : face > 1.5 ? -1.8 : face > .5 ? 5.2 : 1.6, wide = face > 2.5 && face < 3.5 ? .088 : face > 3.5 ? .034 : .068, y = q.y + .152 - smile * ax * ax; float in_ = 1. - smoothstep(wide - .006, wide, ax), open_ = face > 3.5 ? .034 : face > 2.5 ? .062 : 0.; float k = clamp(1. - (ax * ax) / (wide * wide), 0., 1.);
        if (open_ > 0.) { float top = .008 * k, low = -open_ * sqrt(k); float m = in_ * smoothstep(low - .004, low, y) * (1. - smoothstep(top, top + .004, y)); vec3 inside = mix(vec3(.13, .02, .02), vec3(.62, .13, .1), smoothstep(low + .024, low + .012, y)); if (face < 3.5) inside = mix(inside, vec3(.95, .9, .8), smoothstep(top - .019, top - .015, y)); c = mix(c * mix(1., .72, in_ * smoothstep(.014, .0, abs(y - low))), inside, m); }
        else { c = mix(c, flesh * vec3(.36, .2, .18), in_ * smoothstep(.0085, .004, abs(y))); c = mix(c, c * vec3(1.35, .82, .75), .6 * in_ * smoothstep(.022, .008, abs(y + .014))); if (face > 1.5) c = mix(c, vec3(.93, .87, .76), in_ * smoothstep(.0085, .006, abs(y + .001)) * step(ax, wide * .8)); } }
      float side = smoothstep(.2, .1, q.z); if (sty == 1. || sty == 5.) c = mix(c, c * .82, .35 * smoothstep(.1, .2, q.y)); }
    return c; }
  if (vKind < 1.5) { rough = .86; vec3 c = mix(vec3(.86, .79, .64), vec3(.95, .92, .84), fract(seed * 3.7)); if (sty == 4. && fract(seed * 11.) > .45) c = mix(c, dye(seed * 5.3), .55); if (vLimb == 9.) { float a = atan(p.x, p.z); c *= .9 + .1 * smoothstep(-.6, .5, sin(a * 26.)); c = mix(c, dye(seed * 5.3 + .2), .85 * smoothstep(.575, .57, p.y) * smoothstep(.54, .545, p.y)); } return c; }
  if (vKind < 2.5) { rough = .42; vec3 c = fract(seed * 5.1) > .85 && !mine ? vec3(.42, .39, .36) : vec3(.028, .017, .014); return c * (.8 + .35 * sin(p.x * 150. + p.z * 60.) * step(sty, 4.5)); }
  if (vKind < 3.5) { rough = .75; return own; }
  if (vKind < 4.5) { float s = p.x < 0. ? -1. : 1.; vec3 d = normalize((p - vec3(s * .094, 1.772, .176)) / vec3(1., 1.12, 1.)); float gx = .24 * sin(floor(clock * .55 + seed * 30.) * 7.7 + seed * 50.), gy = face > 3.5 ? .26 : .08 * sin(floor(clock * .55 + seed * 30.) * 3.1); vec3 g = normalize(vec3(gx - s * .1, gy, 1.)); float a = acos(clamp(dot(d, g), -1., 1.));
    float shut = smoothstep(.982, .996, sin(clock * 1.1 + seed * 90.)) , open_ = face > 3.5 ? .97 : face > 2.5 ? .72 : face > 1.5 ? .42 : .7, lid = mix(open_, -.75, shut), low = face > 2.5 && face < 3.5 ? -.38 : face > 1.5 && face < 2.5 ? -.42 : face > .5 && face < 1.5 ? -.55 : -.78; float edge = d.y + .12 * d.x * d.x;
    if (edge > lid || edge < low) { isSkin = 1.; rough = .5; vec3 c = flesh * .92; return mix(vec3(.03, .015, .012), c, edge > lid ? smoothstep(lid, lid + .2, edge) : smoothstep(low, low - .1, edge)); }
    rough = .12; vec3 c = vec3(.95, .93, .9) * (.72 + .28 * smoothstep(lid, lid - .5, edge)); vec3 iris = mix(vec3(.32, .13, .035), vec3(.6, .32, .1), smoothstep(.0, -.35, d.y - g.y) * .8); c = mix(c, iris, smoothstep(.6, .56, a)); c = mix(c, iris * .25, smoothstep(.09, .02, abs(a - .56)) * step(a, .6)); c = mix(c, vec3(.008), smoothstep(.34, .3, a)); vec3 hi = normalize(g + vec3(.3, .36, 0.)); gleam = smoothstep(.17, .13, acos(clamp(dot(d, hi), -1., 1.))) + .5 * smoothstep(.09, .06, acos(clamp(dot(d, normalize(g + vec3(-.24, -.22, 0.))), -1., 1.))); return c; }
  if (vKind < 5.5) { rough = .6; return vec3(.03, .018, .014); }
  rough = .35; vec3 c = mine ? vec3(.02, .46, .5) : dye(seed * 5.3); if (vLimb == 0. && p.y > 1.3) { float a = atan(p.x, p.z), r = length(p.xz); c = mix(c, vec3(.95, .6, .12), step(.5, fract(r * 34.))); c *= .82 + .18 * sin(a * 60.); } return c;
}
`;
export function crowd(max) {
  const near = small ? 16 : 60, levels = [[bodyGeo(true), near], [bodyGeo(false), max]].map(([base, m]) => { const g = new T.InstancedBufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); const mk = n => { const a = new T.InstancedBufferAttribute(new Float32Array(m * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }; g.instanceCount = 0; return { g, m, n: 0, pos: mk('iPos'), act: mk('iAct'), look: mk('iLook') }; });
  const bend = (s, lit) => { s.uniforms.clock = clock; s.vertexShader = POSE + s.vertexShader.replace('#include <begin_vertex>', lit === true ? 'vec3 transformed = bp;' : 'vec3 transformed = position, bn = vec3(0., 1., 0.); body(transformed, bn);'); if (lit === true) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 bp = position, objectNormal = normal; body(bp, objectNormal);'); };
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }); m.onBeforeCompile = s => { bend(s, true); s.fragmentShader = PAINT + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = paint(vColor);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <opaque_fragment>', `
    vec3 V_ = normalize(vViewPosition); float edge_ = pow(1. - clamp(dot(normal, V_), 0., 1.), 3.);
    #if NUM_DIR_LIGHTS > 0
    float l_ = dot(normal, directionalLights[0].direction); vec3 sun_ = directionalLights[0].color; if (isSkin > .5) outgoingLight += diffuseColor.rgb * vec3(1., .36, .2) * sun_ * .1 * smoothstep(-.55, .1, l_) * smoothstep(.65, .05, l_); outgoingLight += (diffuseColor.rgb * .7 + .05) * sun_ * edge_ * .42 * smoothstep(-.7, .5, l_);
    #endif
    outgoingLight += diffuseColor.rgb * ambientLightColor * 0. + diffuseColor.rgb * edge_ * .3 + gleam * .95;
    #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'people2';
  const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); dm.onBeforeCompile = s => bend(s); dm.customProgramCacheKey = () => 'peopledepth2';
  const mesh = new T.Group(); for (const q of levels) { const o = new T.Mesh(q.g, m); o.customDepthMaterial = dm; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; mesh.add(o); }
  const eye = V(), hash = x => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); }, usual = [1, 1, 2, 0, 2, 0, 2, 1, 1, 1, 0, 0];
  return { mesh, eye, max, start() { for (const q of levels) q.n = 0; },
    // look: { size, wide, style, face }; anything left out comes from the person's own number
    add(x, y, z, a, what, phase, speed, seed, look) { const d = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2, L = levels[look && d < 9000 || d < 900 && levels[0].n < near - 4 ? 0 : 1], q = L.n < L.m ? L : levels[1]; if (q.n >= q.m) return; const n = q.n++, h = hash(seed + 0.37), h2 = hash(seed + 1.91), h3 = hash(seed + 4.2); q.pos.setXYZW(n, x, y, z, a); q.act.setXYZW(n, what, phase, speed, seed); q.look.setXYZW(n, look?.size ?? 0.9 + h * 0.2, look?.wide ?? 0.86 + h2 * h2 * 0.62, look?.style ?? (h3 < 0.3 ? 0 : h3 < 0.5 ? 1 : h3 < 0.74 ? 2 : 3), look?.face ?? usual[what] ?? 1); },
    end() { for (const q of levels) { q.g.instanceCount = q.n; q.pos.needsUpdate = q.act.needsUpdate = q.look.needsUpdate = true; } }, count: () => levels[0].n + levels[1].n };
}
