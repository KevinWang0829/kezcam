// 往下的部分：四張分享圖用你現在這一款即時沖，跟 App 裡的分享頁同一套版面。
import { session, source, PHOTOS } from '../lab/session.js';
import { print as develop } from '../lab/file.js';
import { h, onLanguage } from '../lab/parts.js';

const row = document.querySelector('.cards'), names = document.querySelectorAll('.its-name');
const icon = () => { const holder = h('span'); holder.innerHTML = `<svg class="hand-icon" data-category="${session.icon()}" data-size="34"></svg>`; window.Hand?.render(holder); return holder.firstChild; };
const en = () => document.documentElement.dataset.lang === 'en';
// 照片下面置中一組：名字、放連結的小記號、KezLook。
const words = () => h('div', { class: 'under' }, h('div', { class: 'title' }, icon(), h('b', {}, session.name())), h('span', { class: 'slot' }, en() ? 'Link goes here' : '下載連結放這裡'), h('i', {}, 'KezLook'));
// 沒有 WebGL 的瀏覽器：放沖好、還沒調色的那張。
const print = async (photo, look, w, h2, options = {}) => await develop(photo, look, w, h2, options) ?? h('img', { alt: '', src: source(photo, options.plain ? session.find('clean') : session.base(look)) });
const long = 560;
const shot = (n, options) => { const r = PHOTOS[n].ratio; return print(PHOTOS[n], session.look, r < 1 ? long * r : long, r < 1 ? long : long / r, options); };
const cell = (canvas, grow) => h('span', { style: `flex:${grow} 1 0` }, canvas);
const line = async list => h('div', {}, ...await Promise.all(list.map(async n => cell(await shot(n), PHOTOS[n].ratio))));

const CARDS = [
  async () => h('div', {}, h('div', { class: 'grid-two' }, await line([0, 1, 2]), await line([3, 4, 5])), words()),
  async () => h('div', { class: 'dim' }, await print(PHOTOS[5], session.look, 720, 1280), h('div', { class: 'slab' }, words())),
  async () => h('div', { class: 'dim' }, ...await Promise.all([[108, 140, -6, 1], [250, 168, 5, 6], [166, 296, -2, 0]].map(async ([x, y, turn, n]) => h('div', { class: 'paper', style: `left:calc(${x} * var(--p));top:calc(${y} * var(--p));rotate:${turn}deg` }, await shot(n)))), words()),
  async () => h('div', {}, h('div', { class: 'halves' }, h('span', {}, await shot(0, { plain: true })), h('span', {}, await shot(0))), h('span', { class: 'tag' }, en() ? 'Before' : '原樣'), words())
];
const boxes = CARDS.map(() => h('div', { class: 'card' })); row.append(...boxes);

let near = false, stale = true, busy = false;
async function draw() {
  if (!near || !stale || busy) return; busy = true;
  while (stale) { stale = false; for (const [n, make] of CARDS.entries()) { try { boxes[n].replaceChildren(await make()); } catch (error) { console.error(error); } } }
  busy = false;
}
const call = () => names.forEach(n => n.textContent = session.name(session.look, n.closest('x-t').lang === 'en' ? 'en' : 'zh'));
let timer; const change = () => { call(); stale = true; clearTimeout(timer); timer = setTimeout(draw, 260); };
session.addEventListener('change', change); onLanguage(change); call();
new IntersectionObserver(([e]) => { near = e.isIntersecting; draw(); }, { rootMargin: '600px 0px' }).observe(row);

// 你這一款的小卡：匯出時滑進 kez cam。
const slip = document.querySelector('.its-print'), css = c => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`;
const show = () => { const seal = h('span', { class: 'seal' }); seal.innerHTML = `<svg class="hand-icon" data-category="${session.icon()}" data-size="56"></svg>`; window.Hand?.render(seal);
  slip.replaceChildren(h('span', { class: 'print', 'aria-pressed': 'true' }, h('span', { class: 'bands' }, ...session.tones().map(c => h('i', { style: `background:${css(c)}` }))), seal, h('span', { class: 'foot' }, h('span', { class: 'word' }, session.name())))); };
session.addEventListener('change', show); onLanguage(show); show();
const wait = n => new Promise(r => setTimeout(r, n));
document.querySelector('.camera .export').addEventListener('click', async () => { if (slip.classList.contains('in')) return; slip.classList.add('in'); await wait(1500); slip.classList.replace('in', 'wait'); slip.offsetWidth; await wait(60); slip.classList.remove('wait'); });

const cat = document.querySelector('.last-cat'); cat.replaceChildren(KezCat.frame('loaf0'));
