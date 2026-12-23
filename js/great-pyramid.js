// Haul five stones to the pyramid before the sun goes down. The right amount of water halves the work.
import { T, V, rng, noise, fbm, clamp, smooth, damp, lerp, paint, solid, toon, terrain, person, ridge, cloud, box, rod, crowd, setAt, slider, hold, meter, readout } from './engine.js';
import { sfx } from './sound.js';

const A = -6.3, B = 4.6, STONES = 5, DAY = 62, SANDS = [['fine sand', 5], ['coarse sand', 3.4], ['fine sand', 5], ['silty sand', 6.8], ['coarse sand', 3.4]];
const land = (x, z) => z > -1.6 ? 0.02 * fbm(x, z) : 0.05 * fbm(x, z) + smooth(-8, -30, z) * (0.6 + 1.5 * fbm(x * 0.08, z * 0.1));
const drag = (w, best) => w <= best ? lerp(0.56, 0.28, smooth(0, best, w)) : lerp(0.28, 0.6, smooth(best, best + 5, w));
export default {
  look: { top: '#4d9ac4', mid: '#8cc3cf', low: '#fbd9a0', disc: '#fff4c8', discAt: [-0.8, 0.5, -1], halo: 1, hemi: ['#fff0d6', '#c08a50', 1.6], sun: '#ffe6b0', sunPower: 3.1, sunAt: [-0.6, 0.8, 0.55], shadow: 11, fogNear: 30, fogFar: 110 },
  build(ctx) {
    const { scene, dock, frame, tag, goal, win, lose, onKey, sun } = ctx, sand = new T.Color('#eec07f'), sand2 = new T.Color('#e0a964'), light0 = new T.Color('#ffe6b0'), light1 = new T.Color('#ff8a4a');
    scene.add(terrain({ w: 110, d: 70, z: -22, nx: 130, nz: 90, height: land, shade: (x, y, z, s, c) => c.copy(sand).lerp(sand2, clamp(0.5 + fbm(x * 0.25, z * 0.5))) }), ridge(-85, 0, 7, '#dba86c', 5, 320, 0.03));
    for (let i = 0; i < 2; i++) { const c = cloud(i + 8, '#fff3e0'); c.position.set(-12 + i * 22, 13 + i * 2, -34); c.scale.setScalar(2.4); scene.add(c); }
    // the pyramid in courses; the top five go on as your stones arrive
    const courses = [], C = 13, py = new T.Group(); for (let i = 0; i < C; i++) { const w = 9.6 * (1 - i / C) + 0.25, n = [], k = Math.max(2, Math.round(w / 0.9)); for (let j = 0; j < k; j++) for (const s of [0, 1, 2, 3]) n.push(paint(box(w / k * 0.97, 0.46, 0.5, (j + 0.5) / k * w - w / 2, 0, w / 2 - 0.25).rotateY(s * Math.PI / 2), i === C - 1 ? '#ffd257' : '#efd09a', 0.12)); if (w > 1) n.push(paint(box(w - 0.9, 0.45, w - 0.9), '#e2bd84')); const m = solid(n); m.position.y = 0.23 + i * 0.47; m.userData.y = m.position.y; py.add(m); courses.push(m); }
    py.position.set(4, -0.05, -10.5); scene.add(py); const ramp = solid([paint(box(7.4, 0.3, 1.3).rotateZ(0.42).translate(-1.7, 1.2, 0), '#d29a5c', 0.08)]); ramp.position.set(5.6, -0.1, -4.9); scene.add(ramp);
    // palms and the Nile
    const river = new T.Mesh(new T.PlaneGeometry(120, 5).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#4fb3c4', roughness: 0.25 })); river.position.set(0, 0.35, -24); scene.add(river);
    const palm = () => { const p = [paint(rod(0.07, 0.12, 2.2, 6, 0, 1.1, 0), '#8f6236', 0.15)]; for (let i = 0; i < 8; i++) p.push(paint(new T.ConeGeometry(0.16, 1.3, 4).scale(1, 1, 0.25).rotateZ(-Math.PI / 2 - 0.45).translate(0.55, 2.1, 0).rotateY(i * 0.785), i % 2 ? '#4f9a4a' : '#6cb255')); return solid(p); };
    [[-9, -9], [-7.4, -11], [-10.5, -13], [-5.6, -14], [12, -7], [13.4, -9]].forEach(([x, z], i) => { const p = palm(); p.position.set(x, land(x, z), z); p.scale.setScalar(1.1 + (i % 3) * 0.25); p.rotation.y = i; scene.add(p); });
    const track = new T.Mesh(new T.PlaneGeometry(B - A + 3, 1.5, 1, 1).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#d9a05e', roughness: 1 })); track.position.set((A + B) / 2 + 0.6, 0.045, 0); track.receiveShadow = true; scene.add(track); const dryC = new T.Color('#e3ad6c'), wetC = new T.Color('#7d4f2c');
    // sledge, stone, crew
    const load = new T.Group(), stone = solid([paint(box(1.5, 1, 1.05, 0, 0.75, 0), '#f3dcae', 0.03)]); load.add(solid([-0.42, 0.42].map(z => paint(box(2.1, 0.16, 0.16, 0.1, 0.1, z), '#7b4a28')).concat([-0.7, 0, 0.7].map(x => paint(box(0.14, 0.12, 1, x, 0.21, 0), '#8f5a32')))), stone); scene.add(load);
    const crew = []; for (let i = 0; i < 8; i++) { const p = person(['#f7efe0', '#efe0c4'][i % 2], ['#fffaf0', '#f2d9a4', '#e9e2d0'][i % 3], ['#8a5230', '#9c623a', '#7a4526'][i % 3]); p.scale.setScalar(1.3); p.position.set(2.2 + Math.floor(i / 2) * 0.72, 0, i % 2 ? 0.36 : -0.36); load.add(p); crew.push(p); }
    const jug = person('#f7efe0', '#d9a441', '#8a5230'); jug.scale.setScalar(1.3); jug.position.set(1.25, 0.25, 0); load.add(jug); load.add(solid([paint(rod(0.018, 0.018, 3.7, 5).rotateZ(Math.PI / 2).translate(2.8, 0.5, 0), '#c9a06a')]));
    const heap = solid([paint(new T.IcosahedronGeometry(0.5, 1).scale(0.8, 0.8, 1.35), '#e9b673', 0.1)]); heap.position.set(1.3, 0.05, 0); load.add(heap);
    const drops = crowd(new T.IcosahedronGeometry(0.035, 0), 60, new T.MeshBasicMaterial({ color: '#a8e6ff', toneMapped: false })); drops.castShadow = false; scene.add(drops);
    let water = 0, x = A, n = 0, time = DAY, puff = 1, pull = false, speed = 0, tired = false, end = false, beat = 0;
    goal(`Bring ${STONES} stones to the pyramid before sunset.`); slider(dock, { id: 'water', label: 'Water poured on the sand', min: 0, max: 12, step: 0.2, value: 0, show: v => v ? v.toFixed(1) + '%' : 'None', on: v => { water = v; } });
    hold(dock, 'Hold to heave', v => { pull = v; }); const breath = meter(dock, 'Crew’s strength'), grip = meter(dock, 'Drag on the sledge'), day = meter(dock, 'Daylight'), out = readout(dock), head = tag('', V(0, 0, 0), 'pin'); onKey((k, d) => { if (k === ' ') { pull = d; return true; } });
    const say = () => { out.innerHTML = n < STONES ? `Stone ${n + 1} of ${STONES}, over <b>${SANDS[n][0]}</b>. Watch the drag as you pour, and let the crew rest before they tire.` : ''; }; say();
    const show = () => courses.forEach((c, i) => { c.visible = i < C - STONES + n; }); show(); frame(15.6, 10.6, V(0, 2.55, -1), V(-0.1, 0.24, 1), [0.45, 0.14]);
    window.play = { best() { water = SANDS[Math.min(n, 4)][1]; pull = !tired && puff > 0.1; return [n, x, puff, time]; } };
    return { update(dt, t) {
      const best = SANDS[Math.min(n, STONES - 1)][1], mu = drag(water, best); if (!end) { time -= dt; if (tired && puff > 0.35) tired = false; const go = pull && !tired; puff = clamp(puff + (go ? -dt * (mu - 0.12) * 0.62 : dt * 0.3)); if (puff <= 0 && !tired) { tired = true; sfx('bad'); } speed += ((go ? Math.max(0.22, 3.3 * (0.66 - mu) / 0.38) : 0) - speed) * damp(5, dt); x += speed * dt; beat += dt * speed; if (go && beat > 1) { beat = 0; sfx('pull'); }
        if (x >= B) { n++; x = A; speed = 0; puff = Math.min(1, puff + 0.4); sfx('thud'); show(); say(); if (n === STONES) { end = true; win(time > 26 ? 3 : time > 10 ? 2 : 1, `All five stones with ${Math.round(time)} seconds of daylight to spare. The real builders set one every few minutes, all day, for some twenty years.`); } }
        else if (time <= 0) { end = true; lose('The sun has set', `You moved ${n} of ${STONES} stones. Try different amounts of water on each kind of sand and watch the drag fall.`); } }
      if (n === STONES) load.visible = false; load.position.x = x; heap.scale.setScalar(clamp((best - water) / best, 0, 1) * (0.35 + 0.65 * smooth(0, 1.5, speed + (x - A) * 0.2)) + 0.001); load.position.y = -0.1 * smooth(best + 1, best + 5, water); track.material.color.copy(dryC).lerp(wetC, smooth(0, 9, water)); track.material.roughness = 1 - 0.65 * smooth(best, 11, water);
      crew.forEach((p, i) => { const k = pull && !tired && !end; p.rotation.z = lerp(p.rotation.z, k ? -0.42 : tired ? 0.18 : 0, damp(7, dt)); p.position.y = k ? Math.abs(Math.sin(t * 7 + i)) * 0.06 : 0; });
      for (let i = 0; i < 60; i++) { const a = (t * 1.6 + i / 60) % 1, live = water > 0 && i < water * 5 && !end; setAt(drops, i, x + 1.5 + a * 0.55 + (i % 5) * 0.03, 0.95 - a * a * 0.9, ((i * 7) % 11 / 11 - 0.5) * 0.7 * a, live ? 1 : 0); }
      const d = clamp(time / DAY); sun.color.copy(light1).lerp(light0, smooth(0, 0.5, d)); sun.position.set(-24 + (1 - d) * 48, 6 + 26 * Math.sin(Math.PI * clamp(0.12 + d * 0.6)), 22); head.at = V(x, 1.75, 0); head.hidden = end || !tired; if (!head.hidden && !head.el.textContent) head.el.innerHTML = '<b>Resting</b>';
      breath.set(puff, tired ? 'Out of breath' : `${Math.round(puff * 100)}%`, tired); grip.set((mu - 0.2) / 0.4, mu < 0.32 ? 'Sliding well' : mu < 0.44 ? 'Heavy' : 'Very heavy', mu > 0.44); day.set(d, `${Math.max(0, Math.ceil(time))} s`, d < 0.2);
    } };
  },
};
