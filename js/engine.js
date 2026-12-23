// Shared stage: renderer, camera framing, sky, water, labels, and small modelling helpers.
// A world exports { look, build(ctx) }. build() returns { update(dt, t), dispose() }.
// ctx also carries goal(text) and win(stars, line) from main.js.
import * as T from '../lib/three.module.min.js';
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
export const toon = o => new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, ...o });
export function solid(parts, o) { const m = new T.Mesh(merge(parts), toon(o)); m.castShadow = m.receiveShadow = true; return m; }

export function roundTree(leaf, leaf2, trunk) {
  return merge([
    paint(new T.CylinderGeometry(0.035, 0.055, 0.34, 5).translate(0, 0.17, 0), trunk),
    paint(new T.IcosahedronGeometry(0.25, 0).scale(1, 0.95, 1).translate(0, 0.5, 0), leaf, 0.12),
    paint(new T.IcosahedronGeometry(0.17, 0).rotateY(1).translate(0.07, 0.74, 0.03), leaf2, 0.12),
  ]);
}
export function pineTree(leaf, leaf2, trunk) {
  return merge([
    paint(new T.CylinderGeometry(0.03, 0.045, 0.2, 5).translate(0, 0.1, 0), trunk),
    paint(new T.ConeGeometry(0.24, 0.42, 6).translate(0, 0.38, 0), leaf, 0.14),
    paint(new T.ConeGeometry(0.17, 0.36, 6).rotateY(0.5).translate(0, 0.64, 0), leaf2, 0.14),
  ]);
}
export function person(coat, scarf, skin = '#e8b48c') {
  return solid([
    paint(new T.CylinderGeometry(0.075, 0.17, 0.44, 8).translate(0, 0.3, 0), coat),
    paint(new T.CylinderGeometry(0.05, 0.05, 0.12, 6).translate(-0.06, 0.06, 0), '#2b2533'),
    paint(new T.CylinderGeometry(0.05, 0.05, 0.12, 6).translate(0.06, 0.06, 0), '#2b2533'),
    paint(new T.TorusGeometry(0.085, 0.035, 6, 10).rotateX(Math.PI / 2).translate(0, 0.53, 0), scarf),
    paint(new T.IcosahedronGeometry(0.115, 1).translate(0, 0.66, 0), skin),
    paint(new T.SphereGeometry(0.125, 8, 5, 0, 6.3, 0, 1.5).translate(0, 0.68, 0), scarf),
  ]);
}
export function cloud(seed, color = '#ffffff') {
  const r = rng(seed), parts = [];
  for (let i = 0; i < 6; i++) { const s = 0.35 + r() * 0.45; parts.push(paint(new T.IcosahedronGeometry(s, 1).scale(1.25, 0.72, 1).translate((i - 2.5) * 0.5, r() * 0.22, (r() - 0.5) * 0.7), color)); }
  const m = new T.Mesh(merge(parts), toon({ roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.28 })); m.castShadow = true; return m;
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

// ---------- faceted water; `ground(x, z)` adds a pale shelf and a line of foam round the land ----------
// `drift` (a Vector2) slides the pattern, so a boat can stay put while the sea goes by
export function water({ deep, shallow, foam = '#ffffff', size = 170, segs = 120, ground, span = 16, wave = 0.05, drift = new T.Vector2() }) {
  const u = { t: { value: 0 }, hmap: { value: null }, shallow: { value: new T.Color(shallow) }, foam: { value: new T.Color(foam) }, span: { value: span }, drift: { value: drift } };
  if (ground) {
    const n = 160, d = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[(j * n + i) * 4] = clamp(ground((i / (n - 1) - 0.5) * span, (j / (n - 1) - 0.5) * span) * 0.5 + 0.5) * 255;
    const tex = new T.DataTexture(d, n, n); tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true; u.hmap.value = tex;
  }
  const m = new T.MeshStandardMaterial({ color: deep, flatShading: true, roughness: 0.32, metalness: 0.05 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform float t; uniform vec2 drift; varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vP = position.xz; vec2 w = position.xz + drift; transformed.y += ${wave.toFixed(3)} * (sin(w.x * 1.7 + t * .9) + sin(w.y * 2.1 - t * .7 + w.x) + .6 * sin(w.x * 3.9 - w.y * 3.1 + t * 1.3));`);
    s.fragmentShader = 'uniform float t, span; uniform sampler2D hmap; uniform vec3 shallow, foam; varying vec2 vP;\n' + s.fragmentShader.replace('#include <color_fragment>', ground ? `#include <color_fragment>
      vec2 q = vP / span + .5; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { float h = texture2D(hmap, q).r * 2. - 1.;
        diffuseColor.rgb = mix(diffuseColor.rgb, shallow, smoothstep(-.62, -.12, h));
        float f = h + .035 * sin(t * 1.1 + vP.x * 2.3 + vP.y * 1.9); diffuseColor.rgb = mix(diffuseColor.rgb, foam, .9 * smoothstep(-.13, -.07, f)); }` : '#include <color_fragment>');
  };
  const mesh = new T.Mesh(new T.PlaneGeometry(size, size, segs, segs).rotateX(-Math.PI / 2), m); mesh.receiveShadow = true;
  mesh.tick = t => { u.t.value = t; }; return mesh;
}

// ---------- the stage ----------
export function createStage(host, labelHost) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  host.prepend(renderer.domElement);
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 900);
  let scene = null, live = null, fit = null, tags = [], W = 1, H = 1, visible = true, t = 0, last = 0;
  const yaw = { v: 0, to: 0 }, pitch = { v: 0, to: 0 };
  const pads = { left: 0, top: 0 };

  function place() {
    if (!fit) return;
    const uw = Math.max(200, W - pads.left), uh = Math.max(180, H - pads.top), vf = T.MathUtils.degToRad(camera.fov);
    // distances are for the free part of the picture, then the lens is shifted so the subject sits in its middle
    const perPx = Math.tan(vf / 2) * 2 / H, dist = Math.max(fit.h / (uh * perPx), fit.w / (uw * perPx));
    const s = new T.Spherical().setFromVector3(fit.dir); s.theta += yaw.v; s.phi = clamp(s.phi + pitch.v, 0.3, 1.78); s.radius = dist;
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
  addEventListener('pointerup', e => { if (held) held.drop?.(aim(e), e); else if (down?.hit) hands?.tap?.(down.hit, e); held = drag = down = null; });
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
    scene?.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } o.shadow?.map?.dispose(); });
    hands = keys = held = drag = down = party = null; host.style.cursor = ''; scene = null; live = null; fit = null; yaw.v = yaw.to = pitch.v = pitch.to = 0;
  }

  const stage = {
    renderer, camera, pads, resize, paused: false,
    draw, // step by hand, for stills
    step(dt) { t += dt; live?.update?.(dt, t); }, // move time on without drawing
    show(world, dock, game = {}) {
      clear(); const L = world.look; scene = new T.Scene(); host.style.touchAction = L.touch ?? 'pan-y';
      scene.fog = new T.Fog(L.fog ?? L.low, L.fogNear ?? 25, L.fogFar ?? 120);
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
      game.ready?.(ctx); live = world.build(ctx) ?? {}; resize();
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
export function readout(dock) { const p = el('p', 'readout'); p.setAttribute('aria-live', 'polite'); dock.append(p); return p; }

// ---------- ground, scatter and small props shared by the worlds ----------
// shade(x, y, z, steep, c) sets the colour c of one facet
export function terrain({ w, d, x = 0, z = 0, nx = 120, nz = 90, height, shade, warp, rough = 0.06 }) {
  const g0 = new T.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2).translate(x, 0, z), p0 = g0.attributes.position;
  for (let i = 0; i < p0.count; i++) p0.setY(i, height(p0.getX(i), p0.getZ(i)));
  if (warp) for (let i = 0; i < p0.count; i++) p0.setX(i, warp(p0.getX(i), p0.getZ(i))); // bends steep walls without sawing them against the grid
  const g = g0.toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(); g0.dispose();
  for (let i = 0; i < p.count; i += 3) {
    const ys = [p.getY(i), p.getY(i + 1), p.getY(i + 2)], a = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, b = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    shade(a, (ys[0] + ys[1] + ys[2]) / 3, b, Math.max(...ys) - Math.min(...ys), c); c.multiplyScalar(1 + rough * noise(a * 13, b * 11));
    for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i + j) * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, toon({ roughness: 1 })); m.receiveShadow = m.castShadow = true; return m;
}
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
export function setAt(mesh, i, x, y, z, s = 1, turn = 0, sy = s, tilt = 0) { mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, turn, tilt)), _s.set(s, sy, s))); mesh.instanceMatrix.needsUpdate = true; }
// many copies of one geometry; place(r, i) returns [x, y, z, size] or null to try again
export function scatter(geo, count, seed, place, mat) {
  const m = new T.InstancedMesh(geo, mat ?? toon(), count), r = rng(seed); let n = 0;
  for (let k = 0; k < count * 40 && n < count; k++) { const a = place(r, n); if (a) setAt(m, n++, a[0], a[1], a[2], a[3], r() * 6.28); }
  m.count = n; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
export function crowd(geo, count, mat) { const m = new T.InstancedMesh(geo, mat ?? toon(), count); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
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
