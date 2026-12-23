import { session } from '../lab/session.js';
import { Wall } from '../lab/wall.js';
import { Deck, TOOLS, tool, nameField, ownActions, exporter, t, h } from '../lab/parts.js';
import { BETA } from '../lab/beta.js';

const $ = s => document.querySelector(s), box = $('.wall');
const first = !localStorageHas();
// 第一次來：先看原色，貓自己走一趟，沖成海鹽。
if (first) session.id = 'clean';
const wall = new Wall(box, $('.words-tile')), deck = new Deck($('.deck'));
wall.addEventListener('progress', e => deck.progress(e.detail));
wall.addEventListener('hold', e => box.classList.toggle('plain', e.detail));
if (first) { let left = false; const leave = () => left = true; addEventListener('pointerdown', leave, { once: true }); addEventListener('keydown', leave, { once: true });
  wall.warm('salt'); wall.load(session.look).then(() => setTimeout(() => { if (!left && session.id === 'clean') session.pick('salt'); }, 700)); }
function localStorageHas() { try { return !!localStorage.getItem('kezlook.mine'); } catch { return false; } }

$('.deck').addEventListener('pointerover', e => { const id = e.target.closest('.print')?.dataset.id; if (id) wall.warm(id); });
if (!navigator.connection?.saveData) addEventListener('load', () => setTimeout(() => ['film', 'salt', 'positive', 'ccd', 'clean'].reduce((after, id) => after.then(() => wall.load(session.find(id), true)), Promise.resolve()), 2600));

$('.under-deck').prepend(nameField(), ownActions());
$('.begin').addEventListener('click', () => session.begin());

// 工具：一次一組，兩邊寬高不變。
const words = $('.tool-words'), place = $('.tool-place'), made = {};
const choose = key => { made[key] ??= place.appendChild(tool(key)); for (const k in made) made[k].hidden = k !== key; words.querySelectorAll('.word').forEach(w => w.setAttribute('aria-pressed', w.dataset.key === key)); };
['light', 'color', 'hue', 'tone'].reverse().forEach(key => { const [zh, en] = TOOLS[key], word = h('button', { type: 'button', class: 'word', 'data-key': key }, t(zh, en)); word.addEventListener('click', () => choose(key)); words.prepend(word); });
choose('light');
document.querySelectorAll('.export').forEach(exporter);

if (BETA) document.querySelector('.tool-words .export').classList.remove('ink');
if (BETA) document.querySelectorAll('.beta').forEach(node => { node.replaceWith(h('a', { class: node.className + ' ink', href: BETA }, t('加入公測', 'Join the beta'))); });
import('./below.js').catch(console.error);
