// The people: natural bodies from the MakeHuman project (CC0), dressed for the Old Kingdom, with real bones and four levels of detail. The graphics card moves them all.
import { T, V, small, clock } from './engine.js';
import { bake, M, FRAMES } from './moves.js';
export const ACT = { stand: 0, walk: 1, haul: 2, hammer: 3, carry: 4, lead: 5, knead: 6, pour: 7, reap: 8, row: 9, cheer: 10, sit: 11, wonder: 12, push: 13, haulR: 14, rowR: 15, folded: 16, hip: 17 };
export const LOOK = { short: 0, shaved: 1, cloth: 2, curls: 3, woman: 4, child: 5, hero: 6, mason: 7, girl: 8, youth: 9 }, FACE = { calm: 0, smile: 1, strain: 2, joy: 3, awe: 4 };
const WHO = ['man', 'elder', 'cloth', 'youth', 'woman', 'boy', 'ipi', 'mason', 'girl', 'youth'], here = new URL('../art/', import.meta.url).href;
const image = async (f, flip) => { const t = await new T.TextureLoader().loadAsync(here + f); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.flipY = flip; return t; };
export async function loadPeople(step = () => {}) {
  const got = await fetch(here + 'people.bin'), raw = await new Response(got.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), len = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, len))), o = 4 + len, view = ([at, n], K) => new K(raw, o + at, n);
  step(); const [man, elder, woman, strip] = await Promise.all([image('skin-man.jpg', true), image('skin-elder.jpg', true), image('skin-woman.jpg', true), createImageBitmap(await (await fetch(here + 'small.jpg')).blob())]), S = strip.width, N = strip.height / S, c = document.createElement('canvas'); c.width = S; c.height = strip.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(strip, 0, 0); const arr = new T.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, S, S * N).data.buffer), S, S, N); Object.assign(arr, { colorSpace: T.SRGBColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  for (const p of head.people) { p.table = bake(p); p.map = { man, elder, woman }[p.skin]; p.geo = p.levels.map(l => { const g = new T.InstancedBufferGeometry(), at = (n, k, K, s) => g.setAttribute(n, new T.BufferAttribute(view(k, K), s, false)); g.setIndex(new T.BufferAttribute(view(l.ix, Uint16Array), 1)); at('position', l.pos, Int16Array, 3); at('normal', l.nor, Int8Array, 3); at('uv', l.uv, Int16Array, 2); at('bone', l.bone, Uint8Array, 4); at('wt', l.wt, Uint8Array, 4); at('kind', l.kind, Uint8Array, 1); if (l.face) for (let k = 0; k < 4; k++) { const b = new T.InterleavedBuffer(view(l.face, Int8Array), 12); g.setAttribute('face' + k, new T.InterleavedBufferAttribute(b, 3, k * 3, false)); } return g; }); }
  step(); return { people: Object.fromEntries(head.people.map(p => [p.name, p])), arr };
}
const POSE = `
attribute vec4 bone, wt, iPos, iAct, iLook; attribute float kind; uniform sampler2D table; uniform float clock; uniform vec3 neck; varying vec3 vRest; varying vec2 vU; flat varying float vKind; flat varying vec4 vWho;
#if LEVEL < 2
attribute vec3 face0, face1, face2, face3;
#endif
vec3 qr(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void body(inout vec3 p, inout vec3 n) {
  float prop_ = floor(kind / 16. + .01); p /= 8000.; n /= 127.; if (prop_ == 2.) p.y -= .05; vRest = p; vU = uv / 4096.; float prop = floor(kind / 16. + .01); vKind = kind - prop * 16.; float act = floor(iAct.x + .5), seed = iAct.w; vWho = vec4(seed, iLook.y, iLook.z, iLook.w);
  float has = act == ${M.hammer}. || act == ${M.chisel}. ? 1. : act == ${M.carry}. ? 2. : act == ${M.lead}. || act == ${M.staff}. ? 3. : act == ${M.pour}. ? 4. : act == ${M.sit}. ? 5. : act == ${M.reap}. ? 6. : act == ${M.rowL}. || act == ${M.rowR}. ? 7. : 0.;
  if (prop > .5 && abs(prop - has) > .5) { p = vec3(0., -90., 0.); n = vec3(0., 1., 0.); return; }
  #if LEVEL < 2
  float face = iLook.w, w0 = face > 2.5 && face < 3.5 ? 1.15 : face > .5 && face < 1.5 ? .75 : 0., w1 = face > 3.5 ? .8 : face > 2.5 ? .32 : 0., w2 = face > 1.5 && face < 2.5 ? 1. : 0., w3 = smoothstep(.985, .998, sin(clock * 1.1 + seed * 90.)); w1 += (act == ${M.talk}. ? .3 * max(0., sin(clock * 9. + seed * 50.) * sin(clock * 2.3)) : 0.) + (act == ${M.sit}. ? .16 * max(0., sin(clock * 6. + seed * 50.)) * step(0., sin(clock * .9 + seed * 9.)) : 0.);
  p += (face0 * w0 + face1 * w1 + face2 * w2 + face3 * w3) / 5000.;
  float hw = dot(wt / 255., vec4(equal(bone, vec4(4.)))) , look_ = (act == ${M.walk}. || act < .5 || act >= ${M.hip}.) ? .3 * sin(clock * .5 + seed * 70.) * smoothstep(.1, .6, sin(clock * .31 + seed * 20.)) : 0.; look_ *= hw; float c_ = cos(look_), s_ = sin(look_); p.xz = mat2(c_, -s_, s_, c_) * (p.xz - neck.xz) + neck.xz; n.xz = mat2(c_, -s_, s_, c_) * n.xz;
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
precision highp sampler2DArray; uniform sampler2DArray small_; varying vec3 vRest; varying vec2 vU; flat varying float vKind; flat varying vec4 vWho; uniform float clock; float rough = .7, isSkin = 0., bumpy = 0., hgt = 0.;
vec3 dye(float k) { k = fract(k); return k < .3 ? vec3(.42, .10, .055) : k < .5 ? vec3(.05, .17, .22) : k < .72 ? vec3(.5, .27, .07) : vec3(.62, .55, .42); }
vec3 lay(float l) { return texture(small_, vec3(vU.x, 1. - vU.y, l)).rgb; }
vec3 paint(vec3 skin_) {
  float seed = vWho.x, k = floor(vKind + .5);
  if (k == 0.) { isSkin = 1.; float l = dot(skin_, vec3(.33)); rough = mix(.62, .5, smoothstep(.02, .2, l)); hgt = l * 1.6; bumpy = .5; return skin_ * mix(vec3(1.95, 2.02, 2.0), vec3(1.14, 1.2, 1.24), fract(seed * 7.31) * vWho.y); }
  if (k == 1.) { rough = .92; vec3 c = lay(0.); hgt = c.g; bumpy = .55; c *= mix(vec3(.9, .85, .74), vec3(1.05, 1.04, 1.02), fract(seed * 3.7)); float dust_ = smoothstep(1.1, .4, vRest.y) * vWho.y; return c * mix(vec3(1.), vec3(.82, .72, .58), dust_ * .6); }
  if (k == 2.) { rough = .72; return lay(1.) * .75; }
  if (k == 3.) { rough = .06; return lay(2.) * vec3(.82, .8, .78); }
  if (k == 4.) { rough = .32; vec3 c = lay(3.); hgt = dot(c, vec3(.5)); bumpy = 1.; return c; }
  if (k == 5.) { rough = .7; return lay(4.) * 1.7; }
  if (k == 6.) { rough = .85; return lay(5.) * .9; }
  if (k == 7.) { rough = .9; vec3 c = lay(6.); hgt = c.g; bumpy = 1.5; return c; }
  if (k == 8.) { rough = .9; vec3 c = lay(0.); return c * c * dye(seed * 5.3) * 1.7; }
  if (k == 9.) { rough = .35; return vec3(.45, .22, .11); }
  float a = lay(k - 3.).r; if (a < .3) discard; rough = .7; return vec3(.018, .012, .01); }
`;
export function crowd(max, kit) {
  const near = small ? 8 : 22, mid = small ? 40 : 130, caps = [near, mid, max, max], mesh = new T.Group(), U = { clock }, bank = {};
  for (const name of new Set(WHO)) { const p = kit.people[name], u = { table: { value: p.table }, neck: { value: V(...p.joints[4]) }, small_: { value: kit.arr } };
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
    add(x, y, z, a, what, phase, speed, seed, look) { const d = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2, h = hash(seed + 0.37), h3 = hash(seed + 4.2), b = bank[look?.style !== undefined ? WHO[look.style] : h3 < 0.36 ? 'man' : h3 < 0.62 ? 'cloth' : h3 < 0.78 ? 'mason' : h3 < 0.9 ? 'elder' : 'youth']; let L = look && d < 400 || d < 130 ? 0 : d < 1500 ? 1 : d < 9000 ? 2 : 3; while (L < 3 && (used[L] >= caps[L] || b.lv[L].n >= b.lv[L].m)) L++; const q = b.lv[L]; if (q.n >= q.m) return; used[L]++; total++; const n = q.n++, mv = look?.move !== undefined ? M[look.move] : move(what, speed, seed), idle = mv === M.stand || mv === M.hip || mv === M.folded || mv === M.staff || mv === M.wonder;
      q.pos.setXYZW(n, x, y, z, a); q.act.setXYZW(n, mv, phase + (idle ? h : 0), idle ? 1.1 + h * 0.4 : mv === M.talk ? 1.5 : mv === M.chisel ? speed * 0.6 : speed, seed); q.look.setXYZW(n, (look?.size ?? 0.95 + h * 0.1) * 1.72 / b.p.height, look?.style !== undefined && look.style > 3 ? 0.35 : 1, 0, look?.face ?? FACES[what] ?? 0); },
    end() { for (const q of all) { q.g.instanceCount = q.n; q.o.visible = q.n > 0; if (q.n) for (const a of [q.pos, q.act, q.look]) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * 4); a.needsUpdate = true; } } }, count: () => total };
}
