// The front page: a globe with every era on it, a slider through all the moments, and a put-them-in-order round.
import { T, V, stars, slider, button, readout, row, el, shuffle, clamp, damp, reduce } from './engine.js';
import { earth, air, spot, facing, nearest, NIGHT, R } from './earth.js';
import { relic } from './relics.js';
import { MOMENTS } from './content.js';
import { sfx } from './sound.js';

export default {
  look: NIGHT,
  build(ctx) {
    const { scene, dock, frame, tag, press, turn, view, sun, camera, eras } = ctx, dir = V(0, 0.1, 1);
    scene.add(stars(900, 3, 1.5, -1)); const ball = earth(); ball.castShadow = false; scene.add(ball, air());
    const found = eras.filter(e => ctx.stars(e.id)).length, nextEra = eras.find(e => !ctx.stars(e.id)) ?? eras[0];
    const up = V(0, 1, 0), seen = at => at.clone().normalize().dot(camera.position.clone().normalize()) > (ctx.size()[0] < 700 ? 0.8 : 0.42);
    // a pin for each moment; playable ones get a name, and their relic once it is won
    const dot = new T.SphereGeometry(0.055, 8, 6), pins = MOMENTS.map((m, i) => {
      const at = spot(...m.at, R * 1.02), g = new T.Group(); g.position.copy(at); g.quaternion.setFromUnitVectors(up, at.clone().normalize()); scene.add(g);
      const won = m.era && ctx.stars(m.era.id);
      if (won) { const r = relic(m.era.id); r.scale.setScalar(0.62); r.castShadow = false; g.add(r); } else { const s = new T.Mesh(dot, new T.MeshBasicMaterial({ color: m.era ? '#ffd23f' : '#ffffff', toneMapped: false })); if (m.era) s.scale.setScalar(1.7); s.position.y = 0.06; g.add(s); }
      let label = null; if (m.era) { label = press(m.era.name, spot(...m.at, R * (won ? 1.17 : 1.075)), won ? 'done' : m.era === nextEra ? 'hot' : '', () => ctx.go(m.era.id)); label.off = () => !seen(at) || (quiz && true); }
      return { m, g, at, label, i };
    });
    let now = -1, idle = 0, quiz = null, playing = false; const note = tag('', V(0, 0, 0), 'pin'); note.hidden = true; note.el.style.maxWidth = '250px'; note.el.style.whiteSpace = 'normal';
    const look = m => { const [y, p] = facing(...m.at, dir); turn(nearest(view.yaw.to, y), p); idle = -14; };
    function show(i, say = true) {
      now = i; const m = MOMENTS[i]; pins.forEach(p => { p.g.visible = p.i <= i || !!p.m.era && i < 0; }); note.hidden = false; note.at = spot(...m.at, R * 1.12); note.el.innerHTML = `<b>${m.date}</b>${m.place}`; look(m);
      if (say) out.innerHTML = `<b>${m.date}, ${m.place}.</b> ${m.text}${m.era ? ` <a href="#${m.era.id}">Play it</a>` : ''}`; pins.forEach(p => { if (p.label) p.label.hidden = p.i > i || p.i === i; });
    }
    const go = el('a', 'act', found ? (found === eras.length ? 'Play again from the start' : `Go on to: ${nextEra.name}`) : 'Start in Africa'); go.href = '#' + nextEra.id; dock.append(go);
    const time = slider(dock, { id: 'time', label: 'Or run through time', min: 0, max: MOMENTS.length - 1, step: 1, value: 0, show: i => now < 0 ? '57 moments' : MOMENTS[i].date, on: i => { playing = false; show(i); } });
    const out = readout(dock); out.style.minHeight = '64px'; out.textContent = 'Slide to light up the world from 75,000 years ago to 1994, one moment at a time.';
    const run = button(dock, 'Play it for me', () => { playing = !playing; run.textContent = playing ? 'Pause' : 'Play it for me'; clock = 3; }), order = button(dock, 'Test: put five in order', () => ask()); run.classList.add('soft'); order.classList.add('soft'); row(dock, run, order);
    let clock = 0;

    // five moments, oldest first
    function ask() {
      playing = false; run.textContent = 'Play it for me'; const step = Math.floor(MOMENTS.length / 5), five = [0, 1, 2, 3, 4].map(k => MOMENTS[k * step + Math.floor(Math.random() * (step - 1)) + (k ? 1 : 0)]).filter((m, k, a) => !k || m.y - a[k - 1].y > 8), box = el('div', 'order'); let at = 0, slips = 0;
      quiz = five; note.hidden = true; [...dock.children].forEach(c => { c.hidden = true; }); const head = el('p', 'goal', 'Which came first? Press them from oldest to newest.'), end = readout(dock), back = el('button', 'act soft', 'Back to the globe'); back.type = 'button';
      const leave = () => { [head, box, end, back, ...extra].forEach(x => x.remove()); quiz = null; [...dock.children].forEach(c => { c.hidden = false; }); }, extra = []; back.addEventListener('click', leave);
      shuffle(five).forEach(m => { const b = el('button', '', m.text.length > 92 && m.era ? `${m.place}: ${m.era.name}` : `${m.place}: ${m.text}`); b.type = 'button'; box.append(b); b.addEventListener('click', () => {
        if (m === five[at]) { at++; sfx('good'); b.disabled = true; b.innerHTML = `<b>${m.date}</b> ${m.place}`; box.insertBefore(b, box.children[at - 1]); look(m); if (at === five.length) { end.innerHTML = slips ? `<b>All in order, with ${slips} ${slips === 1 ? 'slip' : 'slips'}.</b> Another five?` : '<b>Perfect order.</b> Another five?'; if (!slips) { sfx('win'); ctx.cheer(); } const more = el('button', 'act', 'Five more'); more.type = 'button'; more.addEventListener('click', () => { leave(); ask(); }); extra.push(more); back.before(more); } }
        else { slips++; sfx('bad'); b.classList.add('no'); setTimeout(() => b.classList.remove('no'), 500); end.textContent = 'Something else on the list is older.'; }
      }); });
      dock.append(head, box, end, back);
    }
    const start = facing(...nextEra.at, dir); view.yaw.v = view.yaw.to = start[0] - (reduce ? 0 : 0.9); view.pitch.v = view.pitch.to = start[1]; turn(...start);
    frame(12.4, 12.4, V(0, 0, 0), dir, [99, 1.1, true]);
    ctx.on({ targets: () => pins.filter(p => p.m.era && p.g.visible && p.at.clone().normalize().dot(camera.position.clone().normalize()) > 0.25).map(p => p.g), tap: h => { const p = pins.find(q => q.g === h.top); sfx('tap'); ctx.go(p.m.era.id); } });
    ctx.host.addEventListener('pointerdown', stop); function stop() { idle = -8; }
    return { tidy: true,
      update(dt, t) {
        idle += dt; if (idle > 0 && !reduce && !playing && !quiz) view.yaw.to += dt * 0.045;
        if (playing) { clock += dt; if (clock > 3.4) { clock = 0; const i = now + 1; if (i >= MOMENTS.length) { playing = false; run.textContent = 'Play it for me'; } else { show(i); time.set(i); } } }
        sun.position.copy(camera.position).normalize().multiplyScalar(40).applyAxisAngle(up, -0.75); sun.position.y += 16;
        pins.forEach((p, i) => { if (p.m.era && !ctx.stars(p.m.era.id)) p.g.scale.setScalar(1 + 0.18 * Math.sin(t * 3 + i)); });
      },
      dispose() { ctx.host.removeEventListener('pointerdown', stop); },
    };
  },
};
