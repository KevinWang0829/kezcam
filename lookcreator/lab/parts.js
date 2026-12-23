// 兩頁共用的零件：小拍立得、滑桿、曲線、八個單色、名字。
import { session } from './session.js';
import { send } from './file.js';
import { table, STRAIGHT, HUES } from './grade.js';

const SVG = 'http://www.w3.org/2000/svg';
export const h = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) if (value === true) node.setAttribute(key, ''); else if (value !== false && value != null) node.setAttribute(key, value);
  node.append(...kids.filter(k => k != null)); return node;
};
const s = (tag, attrs = {}, ...kids) => { const node = document.createElementNS(SVG, tag); for (const k in attrs) node.setAttribute(k, attrs[k]); node.append(...kids); return node; };
/** 兩種語言都寫進頁面，lang.css 決定顯示哪一種。 */
export const t = (zh, en) => { const box = document.createDocumentFragment(); box.append(h('x-t', { lang: 'zh-Hant' }, zh), h('x-t', { lang: 'en' }, en)); return box; };
export const english = () => document.documentElement.dataset.lang === 'en';
export function label(node, zh, en, name = 'aria-label') { node.setAttribute(`data-zh-${name}`, zh); node.setAttribute(`data-en-${name}`, en); node.setAttribute(name, english() ? en : zh); return node; }
const icon = (name, size) => { const node = s('svg', { class: 'hand-icon', 'data-category': name, 'data-size': size, 'aria-hidden': 'true' }); return node; };
const css = ([r, g, b]) => `rgb(${[r, g, b].map(v => Math.round(v * 255)).join(' ')})`;
export const onLanguage = run => new MutationObserver(run).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });

// —— 小拍立得 ——
export class Deck {
  constructor(row) {
    this.row = row; this.prints = new Map(); this.running = null;
    row.addEventListener('click', e => { const id = e.target.closest('.print')?.dataset.id; if (id) this.onpick ? this.onpick(id) : session.pick(id); });
    session.addEventListener('change', () => this.show()); onLanguage(() => this.show());
    this.show(true);
  }
  show(first) {
    const looks = session.looks;
    for (const [id, node] of this.prints) if (!looks.some(l => l.id === id)) { node.remove(); this.prints.delete(id); }
    looks.forEach((look, n) => {
      let node = this.prints.get(look.id); const fresh = !node;
      if (fresh) {
        node = h('button', { class: 'print', type: 'button', 'data-id': look.id, style: `--tilt:${[-2.4, 1.6, -1.2, 2.6, -1.8, 1.2, 2.2][n % 7]}deg` },
          h('span', { class: 'bands' }, h('i'), h('i'), h('i')), h('span', { class: 'seal' }, icon(session.icon(look), 26)),
          h('span', { class: 'foot' }, h('span', { class: 'word' }), h('i', { class: 'line' }, h('i')), s('svg', { class: 'tick', viewBox: '0 0 10 8', width: 8, height: 6.4 }, s('path', { d: 'M1 4.2 3.7 7 9 1', pathLength: 1 }))));
        this.prints.set(look.id, node); this.row.append(node); window.Hand?.render(node); if (!first) node.classList.add('fresh');
      }
      const name = session.name(look), on = look.id === session.id;
      node.setAttribute('aria-pressed', on); node.setAttribute('aria-label', name); node.title = name; node.querySelector('.word').textContent = name;
      const key = JSON.stringify([look.from, look.grade]);
      if (node.dataset.key !== key) { node.dataset.key = key; const tones = session.tones(look); [...node.querySelectorAll('.bands i')].forEach((band, i) => band.style.background = css(tones[i])); }
      if (on && node.dataset.on !== 'yes') this.reveal(node, first || fresh);
      node.dataset.on = on ? 'yes' : '';
    });
  }
  reveal(node, now) {
    const row = this.row, left = node.offsetLeft - 28, right = node.offsetLeft + node.offsetWidth + 28;
    const to = left < row.scrollLeft ? left : right > row.scrollLeft + row.clientWidth ? right - row.clientWidth : null;
    if (to !== null) row.scrollTo({ left: to, behavior: now ? 'auto' : 'smooth' });
  }
  /** 沖洗的進度，0…1；1 的時候勾一下，名字再回來。 */
  progress(share) {
    const node = this.prints.get(session.id); if (!node) return;
    if (this.running && this.running !== node) this.running.classList.remove('running', 'done');
    this.running = node; clearTimeout(this.timer);
    node.querySelector('.line i').style.transform = `scaleX(${share})`;
    node.classList.add('running'); node.classList.toggle('done', share >= 1);
    if (share >= 1) this.timer = setTimeout(() => node.classList.remove('running', 'done'), 1100);
  }
}

// —— 滑桿 ——
const signed = v => { const n = Math.round(v); return n > 0 ? `+${n}` : `${n}`; };
const hueColor = degrees => `oklch(0.72 0.13 ${degrees})`;
export const LINES = {
  exposure: ['曝光', 'Exposure'], contrast: ['對比', 'Contrast'], highlights: ['亮部', 'Highlights'], shadows: ['暗部', 'Shadows'], fade: ['褪色', 'Fade', 0, 100],
  temperature: ['色溫', 'Temperature'], tint: ['色調', 'Tint'], saturation: ['飽和度', 'Saturation'], vibrance: ['鮮豔度', 'Vibrance'],
  shadowHue: ['暗部色相', 'Shadow hue', 0, 360, 220, 'hue'], shadowTone: ['暗部濃度', 'Shadow amount', 0, 100],
  highlightHue: ['亮部色相', 'Highlight hue', 0, 360, 45, 'hue'], highlightTone: ['亮部濃度', 'Highlight amount', 0, 100]
};

export function slider([zh, en, low = -100, high = 100, rest = 0, kind], read, write) {
  const input = h('input', { type: 'range', min: low, max: high, step: 1 }), value = h('output'), fill = h('i', { class: 'fill' }), knob = h('i', { class: 'knob' });
  const row = h('label', { class: `slide${kind ? ` ${kind}` : ''}` }, h('span', { class: 'words' }, h('span', {}, t(zh, en)), value), h('span', { class: 'track' }, h('i', { class: 'rail' }), fill, knob, input));
  const show = () => {
    const now = read(), at = v => (v - low) / (high - low) * 100, a = at(Math.min(now, rest)), b = at(Math.max(now, rest));
    if (+input.value !== Math.round(now)) input.value = now;
    fill.style.left = `${a}%`; fill.style.width = `${b - a}%`; knob.style.left = `${at(now)}%`;
    value.textContent = low < 0 ? signed(now) : Math.round(now) + (kind === 'hue' ? '°' : '');
    row.classList.toggle('used', kind !== 'hue' && Math.round(now) !== rest);
    if (kind === 'hue') knob.style.background = hueColor(now);
  };
  input.addEventListener('input', () => { let v = +input.value; if (kind !== 'hue' && Math.abs(v - rest) <= (high - low) / 100 && !input.dataset.keyed) v = rest; write(v); });
  input.addEventListener('keydown', () => input.dataset.keyed = 1); input.addEventListener('pointerdown', () => delete input.dataset.keyed);
  // 點兩下回到原位。
  row.addEventListener('dblclick', e => { e.preventDefault(); write(rest); });
  return { row, show };
}
const simple = key => slider(LINES[key], () => session.look.grade[key], v => session.edit(g => g[key] = v));

const COLORS = [['紅', 'Red'], ['橙', 'Orange'], ['黃', 'Yellow'], ['綠', 'Green'], ['青', 'Aqua'], ['藍', 'Blue'], ['紫', 'Purple'], ['洋紅', 'Magenta']];
function single() {
  let at = 5;
  const dots = h('div', { class: 'dots', role: 'group' }), parts = [['色相', 'Hue'], ['飽和度', 'Saturation'], ['明度', 'Lightness']]
    .map((words, n) => slider(words, () => session.look.grade.colors[at][n], v => session.edit(g => g.colors[at][n] = v)));
  COLORS.forEach(([zh, en], n) => { const dot = label(h('button', { type: 'button', class: 'dot', style: `--dot:${hueColor(HUES[n])}` }), zh, en); dot.addEventListener('click', () => { at = n; show(); }); dots.append(dot); });
  const show = () => { [...dots.children].forEach((d, n) => { d.setAttribute('aria-pressed', n === at); d.classList.toggle('used', session.look.grade.colors[n].some(v => v)); }); parts.forEach(p => p.show()); };
  return { nodes: [dots, ...parts.map(p => p.row)], show };
}

// —— 曲線 ——
const CHANNELS = [['curve', '全部', 'All', 'var(--ink)'], ['red', '紅', 'Red', '#d0594f'], ['green', '綠', 'Green', '#4f9a5b'], ['blue', '藍', 'Blue', '#4f7fc4']];
function curve() {
  let channel = 'curve', held = -1;
  const lines = {}, plot = s('svg', { class: 'curve', viewBox: '0 0 100 100' }, s('path', { class: 'grid', d: 'M0 25H100M0 50H100M0 75H100M25 0V100M50 0V100M75 0V100M0 100 100 0' }));
  for (const [key, , , color] of [...CHANNELS].reverse()) plot.append(lines[key] = s('path', { class: 'way', style: `stroke:${color}` }));
  const points = STRAIGHT.map((x, n) => { const dot = s('circle', { class: 'point', cx: x * 100, r: 2.6, tabindex: 0, role: 'slider', 'aria-valuemin': 0, 'aria-valuemax': 100 }); label(dot, `第 ${n + 1} 點`, `Point ${n + 1}`); plot.append(dot); return dot; });
  const words = h('div', { class: 'choices' });
  for (const [key, zh, en] of CHANNELS) { const word = h('button', { type: 'button', class: 'word' }, t(zh, en)); word.addEventListener('click', () => { channel = key; show(); }); words.append(word); word.dataset.key = key; }
  const set = (n, y) => session.edit(g => { g[channel] = g[channel].map((v, i) => i === n ? Math.min(1, Math.max(0, Math.round(y * 200) / 200)) : v); });
  const place = e => { const r = plot.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height]; };
  // 抓離手指最近的那一點，從它現在的位置跟著動，按下去不會跳。
  let grip = 0;
  plot.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return;
    const [x, y] = place(e); held = Math.min(4, Math.max(0, Math.round(x * 4))); grip = session.look.grade[channel][held] - y;
    e.preventDefault(); plot.setPointerCapture(e.pointerId);
  });
  plot.addEventListener('pointermove', e => { if (held >= 0) set(held, place(e)[1] + grip); });
  for (const end of ['pointerup', 'pointercancel']) plot.addEventListener(end, () => held = -1);
  plot.addEventListener('dblclick', e => { const n = Math.round(place(e)[0] * 4); set(n, STRAIGHT[n]); });
  points.forEach((dot, n) => dot.addEventListener('keydown', e => { const step = { ArrowUp: 0.01, ArrowDown: -0.01, PageUp: 0.1, PageDown: -0.1 }[e.key]; if (step) { e.preventDefault(); set(n, session.look.grade[channel][n] + step); } }));
  const show = () => {
    const g = session.look.grade;
    for (const [key, , , color] of CHANNELS) {
      const way = table(g[key]); let d = ''; for (let i = 0; i <= 256; i += 4) d += `${i ? 'L' : 'M'}${(i / 2.56).toFixed(2)} ${((1 - way[i]) * 100).toFixed(2)}`;
      lines[key].setAttribute('d', d); lines[key].style.opacity = key === channel ? 1 : String(g[key]) === String(STRAIGHT) ? 0 : 0.35;
      if (key === channel) points.forEach((dot, n) => { dot.setAttribute('cy', (1 - g[key][n]) * 100); dot.style.fill = color; dot.setAttribute('aria-valuenow', Math.round(g[key][n] * 100)); });
    }
    [...words.children].forEach(w => w.setAttribute('aria-pressed', w.dataset.key === channel));
  };
  return { nodes: [h('div', { class: 'square' }, plot), words], show };
}

// —— 一組一組的工具 ——
const group = keys => () => { const parts = keys.map(simple); return { nodes: parts.map(p => p.row), show: () => parts.forEach(p => p.show()) }; };
export const TOOLS = {
  light: ['光線', 'Light', group(['exposure', 'contrast', 'highlights', 'shadows', 'fade'])],
  color: ['顏色', 'Colour', group(['temperature', 'tint', 'saturation', 'vibrance'])],
  hue: ['單色', 'Hues', single],
  tone: ['分色', 'Split tone', group(['shadowHue', 'shadowTone', 'highlightHue', 'highlightTone'])],
  curve: ['曲線', 'Curves', curve]
};
export function tool(key) {
  const [, , make] = TOOLS[key], { nodes, show } = make(), box = h('div', { class: 'tool', 'data-tool': key }, ...nodes);
  session.addEventListener('change', show); show(); return box;
}

/** 名字：現成的只是字，自己的可以改，底下一條線、旁邊一支筆。 */
export function nameField() {
  const text = h('span', { class: 'plain' }), field = h('input', { type: 'text', maxlength: 80, spellcheck: false, autocomplete: 'off', enterkeyhint: 'done' }), pen = icon('pen', 18), wrap = h('label', { class: 'field' }, field, pen), box = h('div', { class: 'name' }, text, wrap);
  label(field, '風格名稱', 'Look name');
  const width = () => { field.style.width = '0'; field.style.width = `${Math.min(Math.max(field.scrollWidth + 2, 40), 240)}px`; };
  const show = () => { const mine = !session.look.stock; text.hidden = mine; wrap.hidden = !mine; text.textContent = session.name(); if (document.activeElement !== field) field.value = session.name(); if (mine) width(); };
  field.addEventListener('focus', () => field.select()); field.addEventListener('input', width);
  field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) field.blur(); });
  field.addEventListener('blur', () => { if (field.value.trim() && field.value.trim() !== session.name()) session.rename(field.value); field.value = session.name(); width(); });
  session.addEventListener('change', show); onLanguage(show); show(); return box;
}

/** 匯出：做檔案時按鈕自己說，不另外跳視窗。 */
export function exporter(button) {
  const before = [...button.childNodes]; let busy = false;
  button.addEventListener('click', async () => {
    if (busy) return; busy = true; button.style.minWidth = `${button.offsetWidth}px`; button.setAttribute('aria-busy', 'true');
    let done; try { done = await send(); } catch (error) { console.error(error); done = 'failed'; }
    button.removeAttribute('aria-busy');
    if (done !== 'stopped') { button.replaceChildren(done === 'failed' ? t('沒有成功，再試一次', 'Didn’t work, try again') : t('好了', 'Done')); await new Promise(r => setTimeout(r, 1600)); }
    button.replaceChildren(...before); button.style.minWidth = ''; busy = false;
  });
}
/** 「重置」和「刪除」只在自己的那款出現。刪除要在原地按兩下。 */
export function ownActions() {
  const reset = h('button', { type: 'button', class: 'quiet' }, t('重置', 'Reset')), remove = h('button', { type: 'button', class: 'quiet danger' }, t('刪除', 'Delete')), box = h('div', { class: 'own' }, reset, remove); let sure = 0, timer;
  const show = () => { box.hidden = !!session.look.stock; reset.disabled = !session.canReset; };
  const calm = () => { sure = 0; clearTimeout(timer); remove.replaceChildren(t('刪除', 'Delete')); };
  reset.addEventListener('click', () => session.reset());
  remove.addEventListener('click', () => { if (sure) { calm(); session.remove(); } else { sure = 1; remove.replaceChildren(t('確定刪除', 'Delete it')); timer = setTimeout(calm, 3000); } });
  remove.addEventListener('blur', calm); session.addEventListener('change', e => { if (e.detail !== 'edit') calm(); show(); }); show(); return box;
}
