// The people: natural bodies from the MakeHuman project (CC0), dressed for each time and place, with real bones and four levels of detail. The graphics card moves them all.
import { T, V, small, clock } from './engine.js';
import { bake, M, FRAMES } from './moves.js';
export const ACT = { stand: 0, walk: 1, haul: 2, hammer: 3, carry: 4, lead: 5, knead: 6, pour: 7, reap: 8, row: 9, cheer: 10, sit: 11, wonder: 12, push: 13, haulR: 14, rowR: 15, folded: 16, hip: 17 };
export const LOOK = { short: 0, shaved: 1, cloth: 2, curls: 3, woman: 4, child: 5, hero: 6, mason: 7, girl: 8, youth: 9 }, FACE = { calm: 0, smile: 1, strain: 2, joy: 3, awe: 4 };
const WHO = ['man', 'elder', 'cloth', 'youth', 'woman', 'boy', 'ipi', 'mason', 'girl', 'youth'], here = new URL('../art/', import.meta.url).href;
const image = async (f, flip) => { const t = await new T.TextureLoader().loadAsync(here + f); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.flipY = flip; return t; };
const got = {}; let strip = null; // files stay in memory, so going back to a place is quick
async function folk(set) {
  const res = await fetch(here + `people-${set}.bin`), raw = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), len = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, len))), o = 4 + len, view = ([at, n], K) => new K(raw, o + at, n), look = f => got[f] ??= image(f, true);
  await Promise.all(head.people.map(async p => { p.table = bake(p); [p.map, p.fitted] = await Promise.all([look(`skin-${p.skin}.jpg`), p.fit ? look(p.fit) : null]); if (p.fitted) p.fitted.flipY = true; p.geo = p.levels.map(l => { const g = new T.InstancedBufferGeometry(), at = (n, k, K, s) => g.setAttribute(n, new T.BufferAttribute(view(k, K), s, false)); g.setIndex(new T.BufferAttribute(view(l.ix, Uint16Array), 1)); at('position', l.pos, Int16Array, 3); at('normal', l.nor, Int8Array, 3); at('uv', l.uv, Int16Array, 2); at('bone', l.bone, Uint8Array, 4); at('wt', l.wt, Uint8Array, 4); at('kind', l.kind, Uint8Array, 1); if (l.face) for (let k = 0; k < 4; k++) { const b = new T.InterleavedBuffer(view(l.face, Int8Array), 12); g.setAttribute('face' + k, new T.InterleavedBufferAttribute(b, 3, k * 3, false)); } return g; }); })); return head.people;
}
async function strips() { const b = await createImageBitmap(await (await fetch(here + 'small.jpg')).blob()), S = b.width, N = b.height / S, c = document.createElement('canvas'); c.width = S; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const arr = new T.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, S, S * N).data.buffer), S, S, N); return Object.assign(arr, { colorSpace: T.SRGBColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }); }
export async function loadPeople(step = () => {}, sets = ['egypt']) { const all = await Promise.all([strip ??= strips(), ...sets.map(async k => { const q = await (got['set:' + k] ??= folk(k)); step(); return q; })]); step(); return { arr: all[0], people: Object.fromEntries(all.slice(1).flat().map(p => [p.name, p])) }; }
const POSE = `
attribute vec4 bone, wt, iPos, iAct, iLook; attribute float kind; uniform sampler2D table; uniform float clock; uniform vec3 neck; varying vec3 vRest; varying vec2 vU; flat varying float vKind; flat varying vec4 vWho;
#if LEVEL < 2
attribute vec3 face0, face1, face2, face3;
#endif
vec3 qr(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void body(inout vec3 p, inout vec3 n) {
  float prop_ = floor(kind / 16. + .01); p /= 8000.; n /= 127.; if (prop_ == 2.) p.y -= .05; vRest = p; vU = uv / 4096.; float prop = floor(kind / 16. + .01); vKind = kind - prop * 16.; if (prop > 7.5) { prop = 0.; vKind += 16.; } float act = floor(iAct.x + .5), seed = iAct.w; vWho = vec4(seed, iLook.y, iLook.z, iLook.w);
  float has = act == ${M.hammer}. || act == ${M.chisel}. ? 1. : act == ${M.carry}. ? 2. : act == ${M.lead}. || act == ${M.staff}. || act == ${M.hoe}. || act == ${M.spear}. ? 3. : act == ${M.pour}. ? 4. : act == ${M.sit}. || act == ${M.offer}. || act == ${M.read}. ? 5. : act == ${M.paint}. || act == ${M.pound}. ? 1. : act == ${M.reap}. ? 6. : act == ${M.rowL}. || act == ${M.rowR}. ? 7. : 0.;
  if (prop > .5 && abs(prop - has) > .5) { p = vec3(0., -90., 0.); n = vec3(0., 1., 0.); return; }
  #if LEVEL < 2
  float face = iLook.w, w0 = face > 2.5 && face < 3.5 ? 1.15 : face > .5 && face < 1.5 ? .75 : 0., w1 = face > 3.5 ? .8 : face > 2.5 ? .32 : 0., w2 = face > 1.5 && face < 2.5 ? 1. : 0., w3 = smoothstep(.985, .998, sin(clock * 1.1 + seed * 90.)); w1 += (act == ${M.talk}. ? .3 * max(0., sin(clock * 9. + seed * 50.) * sin(clock * 2.3)) : 0.) + (act == ${M.sit}. ? .16 * max(0., sin(clock * 6. + seed * 50.)) * step(0., sin(clock * .9 + seed * 9.)) : 0.);
  p += (face0 * w0 + face1 * w1 + face2 * w2 + face3 * w3) / 5000.;
  float hw = dot(wt / 255., vec4(equal(bone, vec4(4.)))) , look_ = (act == ${M.walk}. || act < .5 || act >= ${M.hip}. && act < ${M.climb}. + .5) ? .3 * sin(clock * .5 + seed * 70.) * smoothstep(.1, .6, sin(clock * .31 + seed * 20.)) : 0.; look_ *= hw; float c_ = cos(look_), s_ = sin(look_); p.xz = mat2(c_, -s_, s_, c_) * (p.xz - neck.xz) + neck.xz; n.xz = mat2(c_, -s_, s_, c_) * n.xz;
  #endif
  float t = fract((clock * iAct.z) / 6.28319 + iAct.y) * ${FRAMES}., f0 = floor(t), k = t - f0, row = act * ${FRAMES}.; vec3 P = vec3(0.), N = vec3(0.); vec4 w = wt / dot(wt, vec4(1.));
  for (int i = 0; i < ${'BONES'}; i++) { if (w[i] < .004) continue; int b = int(bone[i] + .5) * 2, r0 = int(row + f0 + .5), r1 = int(row + mod(f0 + 1., ${FRAMES}.) + .5);
    vec4 q = texelFetch(table, ivec2(b, r0), 0), s = texelFetch(table, ivec2(b + 1, r0), 0);
    #if LEVEL < 3
    vec4 q1 = texelFetch(table, ivec2(b, r1), 0); q = normalize(mix(q, dot(q, q1) < 0. ? -q1 : q1, k)); s = mix(s, texelFetch(table, ivec2(b + 1, r1), 0), k);
    #endif
    P += w[i] * (qr(q, p) + s.xyz); N += w[i] * qr(q, n); }
  p = P / max(.01, ${'SUM'}); n = normalize(N); p *= iLook.x; float c = cos(iPos.w), s = sin(iPos.w); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz; p += iPos.xyz;
}
`;
const PAINT = `
precision highp sampler2DArray; uniform sampler2DArray small_; varying vec3 vRest; varying vec2 vU; flat varying float vKind; flat varying vec4 vWho; uniform float clock; uniform vec3 dyeA[4], dyeB[4], dyeS[4], lift[2]; uniform sampler2D fitted; float rough = .7, isSkin = 0., bumpy = 0., hgt = 0.;
vec3 pickA(float k) { k = fract(k) * 4.; return k < 1. ? dyeA[0] : k < 2. ? dyeA[1] : k < 3. ? dyeA[2] : dyeA[3]; } vec3 pickB(float k) { k = fract(k) * 4.; return k < 1. ? dyeB[0] : k < 2. ? dyeB[1] : k < 3. ? dyeB[2] : dyeB[3]; } vec3 pickS(float k) { k = fract(k) * 4.; return k < 1. ? dyeS[0] : k < 2. ? dyeS[1] : k < 3. ? dyeS[2] : dyeS[3]; }
vec3 lay(float l) { return texture(small_, vec3(vU.x, 1. - vU.y, l)).rgb; }
float even(float l) { vec3 q = vec3(vU.x, 1. - vU.y, l); return texture(small_, q).g / max(texture(small_, q, 2.6).g, .02); } // the weave without the stains
vec3 paint(vec3 skin_) {
  float seed = vWho.x, k = floor(vKind + .5);
  if (k == 0.) { isSkin = 1.; float l = dot(skin_, vec3(.33)); rough = mix(.62, .5, smoothstep(.02, .2, l)); hgt = l * 1.6; bumpy = .5; return skin_ * mix(lift[0], lift[1], fract(seed * 7.31) * vWho.y); }
  if (k == 1.) { rough = .92; vec3 c = lay(0.); hgt = c.g; bumpy = .55; c *= mix(vec3(.9, .85, .74), vec3(1.05, 1.04, 1.02), fract(seed * 3.7)); float dust_ = smoothstep(1.1, .4, vRest.y) * vWho.y; return c * mix(vec3(1.), vec3(.82, .72, .58), dust_ * .6); }
  if (k == 2.) { rough = .72; return lay(1.) * .75; }
  if (k == 3.) { rough = .06; return lay(2.) * vec3(.82, .8, .78); }
  if (k == 4.) { rough = .32; vec3 c = lay(3.); hgt = dot(c, vec3(.5)); bumpy = 1.; return c; }
  if (k == 5.) { rough = .7; return lay(4.) * 1.7; }
  if (k == 6.) { rough = .85; return lay(5.) * .9; }
  if (k == 7.) { rough = .9; vec3 c = lay(6.); hgt = c.g; bumpy = 1.5; return c; }
  if (k == 8.) { rough = .9; vec3 c = lay(0.); return c * c * pickS(seed * 5.3) * 1.7; }
  if (k == 9.) { rough = .35; return vec3(.45, .22, .11); }
  if (k == 12. || k == 13.) { rough = .92; float g = even(0.); hgt = g * .7; bumpy = .7; return g * g * mix(.94, 1.03, lay(5.).g * 2.) * (k == 12. ? pickA(seed * 11.7) : pickB(seed * 7.9 + .31)) * mix(.88, 1.1, fract(seed * 23.)); }
  if (k == 14.) { rough = .55; return vec3(.17, .085, .04) * even(5.) * mix(.7, 1.3, fract(seed * 3.3)); }
  if (k == 15.) { rough = .8; vec3 c = texture2D(fitted, vU).rgb; hgt = c.g; bumpy = .5; return c * mix(.8, 1.15, fract(seed * 17.)); }
  if (k == 22.) { vec4 c = texture2D(fitted, vU); if (c.a < .42) discard; rough = .55; return c.rgb * mix(.8, 1.2, fract(seed * 5.)); }
  if (k == 16.) { rough = .42; return vec3(.30, .31, .32); }
  if (k == 17.) { rough = .06; return vec3(.55, .33, .08); }
  if (k == 18.) { rough = .86; vec3 c = lay(0.); hgt = c.g; bumpy = .5; return vec3(.80, .80, .78) * even(0.); }
  if (k == 19.) { rough = .95; vec2 u = vec2(vU.x * 7. + sin(vU.y * 9.) * .2, vU.y * .8); float n = pow(texture(small_, vec3(u, 5.)).g / max(texture(small_, vec3(u, 5.), 4.).g, .02), 2.2), m = texture(small_, vec3(vU * .37, 5.)).g * 2.2; hgt = n * .5; bumpy = 1.4; return mix(vec3(.34, .19, .085), vec3(.19, .10, .05), clamp(fract(seed * 9.7) * .6 + m * .6 - .3, 0., 1.)) * (.35 + .65 * n) * (.7 + .4 * m); }
  if (k == 20.) { rough = .85; vec3 c = lay(6.); hgt = c.g; bumpy = 1.2; return c * vec3(1.25, 1.22, 1.05); }
  if (k == 21.) { rough = .8; vec3 c = lay(0.); return vec3(.035, .033, .036) * (.6 + .6 * c.g); }
  if (k == 24.) { rough = .35; return vec3(.03); }
  float a = lay(k - 3.).r; if (a < .3) discard; rough = .7; return vec3(.018, .012, .01); }
`;
const rgb = c => new T.Color(c), four = (l, d) => Array.from({ length: 4 }, (_, i) => rgb((l ?? d)[i % (l ?? d).length])), EGYPT = [['man', 0.36], ['cloth', 0.26], ['mason', 0.16], ['elder', 0.12], ['youth', 0.1]], LIFT = { man: [[1.95, 2.02, 2.0], [1.14, 1.2, 1.24]], elder: [[1.95, 2.02, 2.0], [1.14, 1.2, 1.24]], woman: [[1.95, 2.02, 2.0], [1.14, 1.2, 1.24]], dark: [[1.75, 1.8, 1.8], [1.15, 1.2, 1.25]], darkw: [[1.6, 1.7, 1.7], [1.05, 1.1, 1.15]], tan: [[1.25, 1.2, 1.15], [0.95, 0.92, 0.9]], tanw: [[1.2, 1.18, 1.15], [0.95, 0.95, 0.95]], fair: [[1, 0.98, 0.96], [0.8, 0.74, 0.7]], fairw: [[1, 0.98, 0.96], [0.86, 0.82, 0.8]], east: [[0.98, 0.94, 0.88], [0.78, 0.7, 0.62]], eastw: [[1, 0.97, 0.92], [0.86, 0.8, 0.73]] };
// o: { cast: [[name, share]...], a, b, sash } where a, b and sash are up to four cloth colours each
export function crowd(max, kit, o = {}) {
  const cast = o.cast ?? EGYPT, dyes = { dyeA: { value: four(o.a, ['#b9a27c']) }, dyeB: { value: four(o.b, ['#7c5a3a']) }, dyeS: { value: four(o.sash, ['#aa5a42', '#3f6f80', '#bc8d4a', '#ccc3ad']) } };
  const near = small ? 8 : 22, mid = small ? 40 : 130, caps = [near, mid, max, max], mesh = new T.Group(), U = { clock }, bank = {};
  for (const name of Object.keys(kit.people)) { const p = kit.people[name], u = { table: { value: p.table }, neck: { value: V(...p.joints[4]) }, small_: { value: kit.arr }, fitted: { value: p.fitted ?? null }, lift: { value: (LIFT[p.skin] ?? LIFT.man).map(v => V(...v)) }, ...dyes };
    bank[name] = { p, lv: p.geo.map((g, L) => { const m = caps[L], mk = n => { const a = new T.InstancedBufferAttribute(new Float32Array(m * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }, src = POSE.replace(/LEVEL/g, L).replace('BONES', L > 2 ? 2 : 4).replace('SUM', L > 2 ? 'w.x + w.y' : '1.'); g.instanceCount = 0; const q = { g, m, n: 0, pos: mk('iPos'), act: mk('iAct'), look: mk('iLook') };
      const bend = (s, lit) => { Object.assign(s.uniforms, U, u); s.vertexShader = src + s.vertexShader.replace('#include <begin_vertex>', lit ? 'vec3 transformed = bp;' : 'vec3 transformed = position, bn = vec3(0., 1., 0.); body(transformed, bn);'); if (lit) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uv / 4096.;\n#endif').replace('#include <beginnormal_vertex>', 'vec3 bp = position, objectNormal = normal; body(bp, objectNormal);'); };
      const mat = new T.MeshStandardMaterial({ map: p.map, side: T.DoubleSide, shadowSide: T.FrontSide }); mat.onBeforeCompile = s => { bend(s, true); s.fragmentShader = PAINT + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = paint(texture2D(map, vMapUv).rgb);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <normal_fragment_maps>', L > 1 ? '' : '{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec2 dh = vec2(dFdx(hgt), dFdy(hgt)) * .006 * bumpy * exp(-length(vViewPosition) * .12); vec3 gr = sign(dt) * (dh.x * r1 + dh.y * r2); normal = normalize(abs(dt) * normal - gr); }').replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
        if (isSkin > .5) { float l_ = dot(normal, directionalLights[0].direction); outgoingLight += diffuseColor.rgb * vec3(1., .3, .15) * directionalLights[0].color * .05 * smoothstep(-.45, .05, l_) * smoothstep(.5, .05, l_); }
        #endif
        #if NUM_DIR_LIGHTS > 0
        outgoingLight += diffuseColor.rgb * directionalLights[0].color * .05; if (vKind == 1. && !gl_FrontFacing) outgoingLight = max(outgoingLight, diffuseColor.rgb * directionalLights[0].color * .25);
        #endif
        #include <opaque_fragment>`); }; mat.customProgramCacheKey = () => 'folk' + L;
      const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); dm.onBeforeCompile = s => bend(s); dm.customProgramCacheKey = () => 'folkdepth' + L; const o = new T.Mesh(g, mat); o.customDepthMaterial = dm; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.visible = false; q.o = o; mesh.add(o); return q; }) }; }
  const all = Object.values(bank).flatMap(b => b.lv), eye = V(), hash = x => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); }, FACES = [0, 1, 2, 2, 0, 0, 2, 0, 2, 2, 3, 1, 0, 2, 2, 2, 0, 0]; let used = [0, 0, 0, 0], total = 0;
  const move = (a, speed, seed) => a === ACT.stand ? [M.stand, M.hip, M.folded, M.talk, M.stand][Math.floor(hash(seed + 3.3) * 5)] : a === ACT.hammer ? (hash(seed + 5.1) < 0.45 ? M.chisel : M.hammer) : a === ACT.lead ? (speed < 0.1 ? M.staff : M.lead) : a === ACT.push ? M.push : a === ACT.haulR ? M.haulR : a === ACT.rowR ? M.rowR : a === ACT.folded ? M.folded : a === ACT.hip ? M.hip : [0, 0, M.haulL, 0, M.carry, 0, M.knead, M.pour, M.reap, M.rowL, M.cheer, M.sit, M.wonder][a] || (a === ACT.walk ? M.walk : M.stand);
  return { mesh, eye, max, start() { for (const q of all) q.n = 0; used = [0, 0, 0, 0]; total = 0; },
    // look: { size, style, face, move }; anything left out comes from the person's own number. Size is height against 1.72 m.
    add(x, y, z, a, what, phase, speed, seed, look) { const d = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2, h = hash(seed + 0.37), h3 = hash(seed + 4.2), who_ = look?.style; let nm = typeof who_ === 'string' ? who_ : who_ !== undefined ? WHO[who_] : null; if (!nm) { let k = h3, i = 0; while (i < cast.length - 1 && (k -= cast[i][1]) > 0) i++; nm = cast[i][0]; } const b = bank[nm]; let L = look && d < 400 || d < 130 ? 0 : d < 1500 ? 1 : d < 9000 ? 2 : 3; while (L < 3 && (used[L] >= caps[L] || b.lv[L].n >= b.lv[L].m)) L++; const q = b.lv[L]; if (q.n >= q.m) return; used[L]++; total++; const n = q.n++, mv = look?.move !== undefined ? M[look.move] : move(what, speed, seed), idle = mv === M.stand || mv === M.hip || mv === M.folded || mv === M.staff || mv === M.wonder;
      q.pos.setXYZW(n, x, y, z, a); q.act.setXYZW(n, mv, phase + (idle ? h : 0), idle ? 1.1 + h * 0.4 : mv === M.talk ? 1.5 : mv === M.chisel ? speed * 0.6 : speed, seed); q.look.setXYZW(n, look?.real ? look.real : typeof who_ !== 'number' && look?.size === undefined && b.p.name.includes('-') ? 0.96 + h * 0.08 : (look?.size ?? 0.95 + h * 0.1) * 1.72 / b.p.height, typeof who_ === 'number' && who_ > 3 ? 0.35 : 1, 0, look?.face ?? FACES[what] ?? 0); },
    end() { for (const q of all) { q.g.instanceCount = q.n; q.o.visible = q.n > 0; if (q.n) for (const a of [q.pos, q.act, q.look]) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * 4); a.needsUpdate = true; } } }, count: () => total };
}
