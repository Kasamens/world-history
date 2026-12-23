// The page around the picture: the timeline, stars and relics, the win card, and the reading below.
import { createStage, reduce, el } from './engine.js';
import { ERAS, HOME } from './content.js';
import { sfx, soundOn, setSound } from './sound.js';
import { relicPictures } from './relics.js';
import { icon } from './icons.js';

const $ = id => document.getElementById(id), stage = createStage($('scene'), $('labels')), wide = matchMedia('(min-width: 900px)');
const PAGES = [HOME, ...ERAS]; let current = -1, turn = 0, world = null, pics = {};

// progress lives in this browser only: { id: { stars, asked } }
const KEY = 'wh3d-progress'; let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const mine = id => (saved[id] ??= { stars: 0 }), keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} paint(); };
const starRow = (n, cls = '') => `<span class="stars ${cls}" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="M12 2.2l3 6.4 7 .9-5.200 4.800 1.400 6.900L12 17.800 5.800 21.200l1.400-6.900L2 9.500l7-.9z"/></svg>`).join('')}</span>`;

$('stops').innerHTML = PAGES.map((p, i) => `<a href="#${p.id}" id="stop-${p.id}" aria-label="${p.name}, ${p.short}"><i>${icon(p.id)}</i><span></span></a>`).join('');
function paint() {
  const total = ERAS.reduce((s, e) => s + mine(e.id).stars, 0), found = ERAS.filter(e => mine(e.id).stars).length;
  ERAS.forEach(e => { const a = $('stop-' + e.id), n = mine(e.id).stars; a.classList.toggle('won', n > 0); a.lastChild.textContent = n ? '★'.repeat(n) : ''; });
  $('tally').innerHTML = `<b>${total}</b> of ${ERAS.length * 3} stars, <b>${found}</b> of ${ERAS.length} relics`;
  $('list').innerHTML = ERAS.map(e => { const n = mine(e.id).stars; return `<li><a href="#${e.id}"><i class="${n ? '' : 'dim'}">${pics[e.id] ? `<img src="${pics[e.id]}" alt="">` : ''}</i><span><b>${e.name}</b>${e.short}${n ? `. ${e.relic}` : ''}</span>${starRow(n)}</a></li>`; }).join('');
  dispatchEvent(new Event('progress'));
}
const caption = i => { const p = PAGES[i]; $('caption').innerHTML = `<b>${p.name}</b><span>${p.date}</span>`; };
function pads() { const r = $('head').getBoundingClientRect(), s = $('view').getBoundingClientRect(); stage.pads.left = wide.matches ? r.right - s.left + 12 : 0; stage.pads.top = wide.matches ? 0 : r.bottom - s.top; }
function nudge(a, i, text) { const p = PAGES[i]; a.classList.toggle('none', !p); if (p) { a.href = '#' + p.id; a.setAttribute('aria-label', `${text}: ${p.name}`); } else a.removeAttribute('href'); }

function start(i, arrive = false) {
  const p = PAGES[i]; $('win').hidden = true; $('dock').replaceChildren(); const goal = el('p', 'goal'); if (i) $('dock').append(goal); let over = false;
  const game = {
    id: p.id, eras: ERAS, stars: id => mine(id).stars, goal(text) { goal.innerHTML = text; }, go(id) { location.hash = id; }, again: () => start(i),
    // the end of a round. lose() offers another go; win() saves the best result
    win(stars, line) { if (over) return; over = true; const first = !mine(p.id).stars; mine(p.id).stars = Math.max(mine(p.id).stars, stars); keep(); sfx('win'); ctxCheer(); card(p, i, stars, line, first); },
    lose(title, line) { if (over) return; over = true; sfx('bad'); card(p, i, 0, line, false, title); },
  };
  let ctxCheer = () => {}; game.ready = c => { ctxCheer = c.cheer; };
  try { stage.show(world, $('dock'), game, arrive); } catch (e) { console.error(e); $('line').textContent = p.line + ' (The picture could not be drawn on this device.)'; }
  pads(); stage.resize();
}
function card(p, i, stars, line, first, title) {
  const n = PAGES[i + 1], w = $('win'), at = turn; w.innerHTML = `${stars && pics[p.id] ? `<img src="${pics[p.id]}" alt="${p.relic}">` : ''}<div><h2>${title ?? (first ? `Relic found: ${p.relic}` : ['', 'You did it', 'Well played', 'Flawless'][stars])}</h2>${stars ? starRow(stars, 'big') : ''}<p>${line}</p>${first ? `<p class="fact">${p.fact}</p>` : ''}<div class="row"><button type="button" class="act soft" id="again">Play again</button>${stars ? `<a class="act" href="#${n ? n.id : 'globe'}">${n ? `Next: ${n.short}` : 'Back to the globe'}</a>` : ''}<a class="more" href="#read">Read the story</a></div></div>`;
  setTimeout(() => { if (at !== turn) return; w.hidden = false; $('again').addEventListener('click', () => { start(i); $('dock').querySelector('button,input')?.focus({ preventScroll: true }); }); w.querySelector('.more').addEventListener('click', e => { e.preventDefault(); $('read').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }); w.focus({ preventScroll: true }); }, stars ? 900 : 300);
}

function reading(p) {
  $('body').innerHTML = p.body; $('extra').hidden = !p.ask; if (!p.ask) return;
  $('extra').innerHTML = `<section class="ask"><h2>Quick question</h2><div><p id="q">${p.ask.q}</p><div class="answers" role="group" aria-labelledby="q">${p.ask.answers.map((a, k) => `<button type="button" data-k="${k}">${a}</button>`).join('')}</div><p id="why" aria-live="polite"></p></div></section>
    <section><h2>At about the same time</h2><ul class="also">${p.also.map(a => `<li><b>${a[2]}</b><span>${a[1]}</span><p>${a[4]}</p></li>`).join('')}</ul></section>`;
  const box = $('extra').querySelector('.answers'), show = k => { [...box.children].forEach((b, j) => { b.classList.toggle('right', j === p.ask.right); b.classList.toggle('wrong', j === k && k !== p.ask.right); b.disabled = true; }); $('why').textContent = (k === p.ask.right ? 'Yes. ' : 'Not quite. ') + p.ask.why; };
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k; sfx(k === p.ask.right ? 'good' : 'bad'); mine(p.id).asked = k; keep(); show(k); });
  if (mine(p.id).asked != null) show(mine(p.id).asked);
}

async function open(i, arrive = false) {
  const p = PAGES[i], me = ++turn; current = i; const got = await import(`./${p.id}.js`).catch(e => (console.error(e), null)); if (me !== turn) return;
  const root = document.documentElement; for (const k in p.hues) root.style.setProperty('--' + k, p.hues[k]); root.style.colorScheme = p.dark ? 'dark' : 'light'; root.dataset.world = p.id;
  $('title').textContent = p.name; $('when').textContent = i ? `${p.date}, ${p.place}` : ''; $('line').textContent = p.line; caption(i); nudge($('back'), i - 1, 'Earlier'); nudge($('on'), i + 1, 'Later'); reading(p);
  PAGES.forEach((x, j) => { const a = $('stop-' + x.id); j === i ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); a.classList.toggle('past', j < i); });
  const n = PAGES[(i + 1) % PAGES.length]; $('next').href = '#' + n.id; $('next').style.background = n.hues.deep; $('next').innerHTML = `<span>${i === ERAS.length ? 'Back to' : `Next, ${n.date.replace('About', 'about')}`}</span><b>${n.name}</b>`;
  world = got?.default; pads(); start(i, arrive); $('veil').classList.remove('on');
  if (PAGES[i + 1]) setTimeout(() => import(`./${PAGES[i + 1].id}.js`).catch(() => {}), 1500);
}
function route(first) {
  const i = Math.max(0, PAGES.findIndex(p => p.id === location.hash.slice(1))); if (i === current) return; $('all').close?.();
  if (first) return open(i);
  $('win').hidden = true; const me = ++turn, veil = $('veil'), p = PAGES[i]; import(`./${p.id}.js`).catch(() => {});
  // from the globe the camera dives at the place first; the veil takes the colour of the sky it lands in
  const dive = scrollY < innerHeight * 0.5 ? stage.leave(p.id) : 0; setTimeout(() => { if (me !== turn) return; veil.style.background = p.hues.sky; veil.classList.add('on'); setTimeout(() => { if (me !== turn) return; scrollTo(0, 0); open(i, i > 0); }, reduce ? 0 : 320); }, dive * 1000);
}
addEventListener('hashchange', () => { if (location.hash !== '#read') route(false); });
const idx = t => PAGES.findIndex(p => 'stop-' + p.id === t?.id);
$('stops').addEventListener('pointerover', e => { const k = idx(e.target.closest('a')); if (k >= 0) caption(k); }); $('stops').addEventListener('pointerleave', () => caption(current));
$('stops').addEventListener('focusin', e => caption(Math.max(0, idx(e.target)))); $('stops').addEventListener('focusout', () => caption(current));
$('menu').addEventListener('click', () => $('all').showModal()); $('shut').addEventListener('click', () => $('all').close());
$('all').addEventListener('click', e => { if (e.target === $('all') || e.target.closest('a')) $('all').close(); });
const wipe = $('wipe'); let sure = false; wipe.addEventListener('click', () => { if (!sure) { sure = true; wipe.textContent = 'Really clear all stars?'; setTimeout(() => { sure = false; wipe.textContent = 'Start over'; }, 4000); return; } saved = {}; keep(); sure = false; wipe.textContent = 'Start over'; });
const horn = $('sound'), showHorn = () => { horn.setAttribute('aria-pressed', soundOn()); horn.setAttribute('aria-label', soundOn() ? 'Sound on' : 'Sound off'); horn.classList.toggle('off', !soundOn()); }; horn.addEventListener('click', () => { setSound(!soundOn()); showHorn(); }); showHorn();
$('redo').addEventListener('click', () => { if (world) { sfx('tap'); start(current); } });
const ro = new ResizeObserver(() => { pads(); stage.resize(); }); ro.observe($('head')); ro.observe($('view'));
// ragged outlines for the panels that are torn, chipped or woven (css/panels.css)
const torn = (id, n, deep, sides) => { const pts = [], j = () => (Math.random() ** 1.6 * deep).toFixed(1); for (const s of [0, 1, 2, 3]) for (let k = 0; k < n; k++) { const a = (k / n * 100).toFixed(2) + '%', b = (100 - k / n * 100).toFixed(2) + '%', d = sides.includes('trbl'[s]) ? j() : 0; pts.push(s === 0 ? `${a} ${d}px` : s === 1 ? `calc(100% - ${d}px) ${a}` : s === 2 ? `${b} calc(100% - ${d}px)` : `${d}px ${b}`); } document.documentElement.style.setProperty(id, `polygon(${pts.join(',')})`); };
torn('--ragged', 34, 5, 'trbl'); torn('--chipped', 13, 7, 'trbl'); torn('--frayed', 60, 6, 'rl');
window.stage = stage; paint(); route(true);
document.fonts?.ready.then(() => { pads(); stage.resize(); });
setTimeout(() => { try { pics = relicPictures(ERAS.map(e => e.id)); paint(); } catch (e) { console.error(e); } }, 600);
