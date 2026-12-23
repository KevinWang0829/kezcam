import { session, source, PHOTOS } from '../lab/session.js';
import { Darkroom, paper } from '../lab/darkroom.js';
import { print } from '../lab/file.js';
import { TOOLS, tool, nameField, ownActions, exporter, label, onLanguage, english, t, h } from '../lab/parts.js';

const $ = s => document.querySelector(s), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
const icon = (name, size) => { const box = h('span'); box.innerHTML = `<svg class="hand-icon" data-category="${name}" data-size="${size}" aria-hidden="true"></svg>`; window.Hand?.render(box); return box.firstChild; };

// —— 風格 ——
const looks = $('.looks'), rows = new Map(), add = h('button', { type: 'button', class: 'look new' }, icon('plus', 22), h('span', {}, t('建立風格', 'New look')));
add.addEventListener('click', () => session.begin()); looks.append(add);
function list() {
  for (const [id, row] of rows) if (!session.find(id)) { row.remove(); rows.delete(id); }
  for (const look of session.looks) {
    let row = rows.get(look.id);
    if (!row) { row = h('button', { type: 'button', class: 'look' }, icon(session.icon(look), 24), h('span')); row.addEventListener('click', () => session.pick(look.id)); rows.set(look.id, row); add.before(row); if (look.id === session.id && !look.stock) requestAnimationFrame(() => row.scrollIntoView({ block: 'nearest', inline: 'center' })); }
    row.setAttribute('aria-pressed', look.id === session.id); row.lastChild.textContent = session.name(look);
  }
}
session.addEventListener('change', list); onLanguage(list); list();
$('.bar-name').append(nameField()); exporter($('.export'));

// —— 工具：電腦上全部排開，手機上一次一組 ——
const words = $('.bench-words'), tools = $('.bench-tools');
for (const key of ['light', 'curve', 'color', 'hue', 'tone']) {
  const [zh, en] = TOOLS[key], part = h('section', { 'data-key': key }, h('h3', {}, t(zh, en)), tool(key)), word = h('button', { type: 'button', class: 'word' }, t(zh, en));
  word.addEventListener('click', () => choose(key)); word.dataset.key = key; words.append(word); tools.append(part);
}
const choose = key => { for (const n of [...tools.children]) n.classList.toggle('on', n.dataset.key === key); for (const w of words.children) w.setAttribute('aria-pressed', w.dataset.key === key); };
choose('light'); tools.append(ownActions());

// —— 照片 ——
const view = $('.view'), canvas = view.querySelector('canvas'), spare = view.querySelector('img'), flag = $('.flag'), lab = Darkroom.open(canvas);
let at = PHOTOS[1], own = null, held = false, frame = 0, tone = paper(), from = null, seen = 0, touched = 0, shown = { photo: null, look: session.look };
canvas.hidden = !lab; spare.hidden = !!lab;
const file = (look = session.look) => at.image ?? source(at, session.base(look), Math.max(view.clientWidth, view.clientHeight) * Math.min(devicePixelRatio || 1, 2) > 760);
const wake = () => { frame ||= requestAnimationFrame(now => { frame = 0; paint(now); }); };
function paint(now) {
  if (!lab || lab.lost || !view.clientWidth) return;
  lab.size(view.clientWidth, view.clientHeight); lab.clear(tone);
  const look = held ? session.find('clean') : session.look, want = file(look), photo = lab.has(want) ? want : shown.photo; if (!photo || !lab.has(photo)) return;
  if (photo === want && (shown.look !== look || shown.photo !== photo)) { from = shown.at === at && shown.photo && !calm.matches ? { ...shown, start: now } : null; if (shown.at !== at) seen = calm.matches ? 0 : now; shown = { photo, look, at }; }
  const ratio = (at.image ? at.image.width / at.image.height : at.ratio), w = Math.min(lab.width, lab.height * ratio), box = { x: (lab.width - w) / 2, y: (lab.height - w / ratio) / 2, w, h: w / ratio };
  const quick = now - touched < 130, b = { photo, cube: lab.cube(look.id, look.grade, quick) }, p = from ? Math.min((now - from.start) / (held ? 90 : 220), 1) : 1, s = seen ? Math.min((now - seen) / 160, 1) : 1;
  const a = from && lab.has(from.photo) ? { photo: from.photo, cube: lab.cube(from.look.id, from.look.grade) } : b;
  lab.draw({ box, a, b, fade: Math.max(p, 0), front: [-1e6, 1, 1], seen: Math.max(s, 0) });
  if (p >= 1) from = null; if (s >= 1) seen = 0;
  if (from || seen || quick) wake();
}
const load = () => { if (!lab) { if (!at.image) spare.src = file(); return; } lab.photo(file()).then(wake, console.error); wake(); };
const say = () => { const own = !!at.image; flag.replaceChildren(own && !held ? t('自己的照片只套調色，顯影在 App 裡', 'Your photo gets the grade only. Developing happens in the app') : t('按住看原樣', 'Hold for the original')); flag.hidden = held || !own && peeked; };
let peeked = false;
const pick = photo => { at = photo; label(canvas, photo.zh ?? '你的照片', photo.en ?? 'Your photo'); canvas.removeAttribute('aria-hidden'); canvas.setAttribute('role', 'img'); strip.querySelectorAll('.frame[data-id]').forEach(n => n.setAttribute('aria-pressed', n.dataset.id === photo.id)); say(); load(); };

const plain = $('.look-plain'), hold = on => { if (held === on || at.image && !on && !held) return; held = on; if (on) { peeked = true; lab?.photo(file(session.find('clean'))).then(wake); } say(); wake(); };
let timer; plain.addEventListener('pointerdown', e => { if (e.button) return; timer = setTimeout(() => hold(true), e.pointerType === 'mouse' ? 0 : 140); });
for (const end of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) plain.addEventListener(end, () => { clearTimeout(timer); hold(false); });
plain.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } }); plain.addEventListener('keyup', () => hold(false)); plain.addEventListener('contextmenu', e => e.preventDefault());

// —— 底下一排照片，也跟著現在這款沖 ——
const strip = $('.strip'), chooser = h('input', { type: 'file', accept: 'image/*' });
const frames = PHOTOS.map(photo => frameOf(photo));
function frameOf(photo) { const b = label(h('button', { type: 'button', class: 'frame', 'data-id': photo.id }), photo.zh ?? '你的照片', photo.en ?? 'Your photo'); b.style.aspectRatio = photo.image ? photo.image.width / photo.image.height : photo.ratio; b.addEventListener('click', () => pick(photo)); return { photo, b }; }
label(chooser, '放自己的照片', 'Use your own photo'); strip.append(...frames.map(f => f.b), h('label', { class: 'frame add' }, icon('plus', 20), chooser));
let turn = 0; async function small() { const mine = ++turn; for (const { photo, b } of frames) { const r = photo.image ? photo.image.width / photo.image.height : photo.ratio, made = await print(photo, session.look, 112 * r, 112); if (mine !== turn) return; if (made) b.replaceChildren(made); else b.replaceChildren(h('img', { alt: '', src: source(photo, session.base()) })); } }
let wait; const soon = () => { clearTimeout(wait); wait = setTimeout(small, 180); };

async function bring(given) {
  if (!given || !lab) return;
  try {
    let image = await createImageBitmap(given, { imageOrientation: 'from-image' }); const k = 2400 / Math.max(image.width, image.height);
    if (k < 1) { const less = await createImageBitmap(image, { resizeWidth: Math.round(image.width * k), resizeHeight: Math.round(image.height * k), resizeQuality: 'high' }); image.close(); image = less; }
    if (own) { lab.forget(own.photo.image); own.b.remove(); frames.splice(frames.indexOf(own), 1); }
    own = frameOf({ id: 'own', image }); frames.push(own); $('.frame.add').before(own.b); pick(own.photo); soon(); own.b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  } catch { flag.hidden = false; flag.replaceChildren(t('這個檔案打不開', 'Can’t open this file')); }
}
chooser.addEventListener('change', () => { bring(chooser.files[0]); chooser.value = ''; }); if (!lab) $('.frame.add').hidden = true;
const win = $('.window'); let depth = 0; const over = on => view.classList.toggle('over', on);
win.addEventListener('dragenter', e => { if (e.dataTransfer.types.includes('Files')) { depth++; over(true); } }); win.addEventListener('dragleave', () => { if (depth && !--depth) over(false); }); win.addEventListener('dragover', e => e.preventDefault());
win.addEventListener('drop', e => { e.preventDefault(); depth = 0; over(false); bring([...e.dataTransfer.files].find(f => f.type.startsWith('image/'))); });

session.addEventListener('change', e => { if (e.detail === 'edit' || e.detail === 'fork') { touched = performance.now(); if (e.detail === 'fork') shown.look = session.look; } load(); soon(); });
new ResizeObserver(() => load()).observe(view); if (lab) lab.onrestore = load; pick(at); small();

// —— 燈繩：拉一下開關燈，貓會跳起來幫忙 ——
const cord = $('.cord'), cat = $('.house-cat'), dark = matchMedia('(prefers-color-scheme: dark)'), rest = n => new Promise(r => setTimeout(r, n)); let pose; const sit = name => { if (pose !== name) cat.replaceChildren(KezCat.frame(pose = name)); }; sit('sit0');
const isDark = () => root.dataset.light ? root.dataset.light === 'off' : dark.matches;
const tint = () => { tone = paper(); document.querySelectorAll('source[media]').forEach(n => { n.media = isDark() ? 'all' : 'not all'; }); document.querySelectorAll('meta[name="theme-color"]').forEach(n => n.content = isDark() ? '#121212' : '#fafaf8'); wake(); };
const flip = () => { const lit = isDark(); root.dataset.light = lit === dark.matches ? (lit ? 'on' : 'off') : (lit ? 'on' : 'off'); tint(); };
dark.addEventListener('change', () => { delete root.dataset.light; tint(); });
let y = 0, speed = 0, sway = 0, turnSpeed = 0, grab = null, swinging = 0, last = 0;
const hang = () => cord.style.transform = `translateY(${y}px) rotate(${sway}deg)`;
const swing = now => { const dt = Math.min((now - last) / 1000, 0.032); last = now; if (!grab) { speed += (-420 * y - 22 * speed) * dt; y += speed * dt; } turnSpeed += (-60 * sway - 2.4 * turnSpeed) * dt; sway += turnSpeed * dt; hang();
  if (grab || Math.abs(y) > 0.2 || Math.abs(speed) > 2 || Math.abs(sway) > 0.05 || Math.abs(turnSpeed) > 0.3) swinging = requestAnimationFrame(swing); else { y = sway = speed = turnSpeed = 0; hang(); swinging = 0; } };
const move = () => { if (!swinging && !calm.matches) { last = performance.now(); swinging = requestAnimationFrame(swing); } };
async function jump() { if (calm.matches || jump.on) return; jump.on = true; sit('crouch'); await rest(90); sit('leap1'); cat.style.transform = 'translate(14px,-20px)'; cat.style.transition = 'transform .14s ease-out'; await rest(150); cat.style.transition = 'transform .13s ease-in'; cat.style.transform = ''; await rest(130); sit('land'); await rest(120); sit('sit0'); jump.on = false; }
const pull = by => { if (!calm.matches) { y = Math.max(y, by); turnSpeed += (Math.random() < 0.5 ? -1 : 1) * 38; } flip(); move(); };
let clicked = 0;
cord.addEventListener('pointerdown', e => { if (e.button) return; grab = { y: e.clientY, x: e.clientX, at: y, far: 0 }; cord.setPointerCapture(e.pointerId); move(); });
cord.addEventListener('pointermove', e => { if (!grab) return; const d = Math.max(0, e.clientY - grab.y); grab.far = Math.max(grab.far, d); y = 46 * d / (d + 34) + grab.at * 0; if (calm.matches) return; sway = Math.max(-9, Math.min(9, (grab.x - e.clientX) * 0.12)); move(); });
const drop = e => { if (!grab) return; const far = grab.far; grab = null; clicked = performance.now(); if (e.type === 'pointerup') { if (far > 14) pull(0); else if (far < 6) { jump(); setTimeout(() => pull(22), calm.matches ? 0 : 150); } } move(); };
cord.addEventListener('pointerup', drop); cord.addEventListener('pointercancel', drop); cord.addEventListener('click', e => { if (!e.detail) { jump(); pull(22); } });

// —— 手機上：把這頁傳到 Mac ——
if (matchMedia('(pointer: coarse)').matches && navigator.share) { $('.download').hidden = true; const beam = $('.beam'); beam.hidden = false; beam.addEventListener('click', () => navigator.share({ title: 'KezLook Creator for Mac', url: location.href.split('#')[0] }).catch(() => {})); }
$('.copy').addEventListener('click', async e => { const b = e.currentTarget, before = [...b.childNodes]; try { await navigator.clipboard.writeText($('.command code').textContent); b.replaceChildren(t('好了', 'Copied')); } catch { getSelection().selectAllChildren($('.command code')); return; } setTimeout(() => b.replaceChildren(...before), 1400); });
if (location.hash === '#learn-more') $('#learn-more details').open = true;
