import { BETA } from './beta.js';
import { t } from './parts.js';
if (BETA) document.querySelectorAll('.beta').forEach(n => n.replaceChildren(t('加入公測', 'Join the beta')));

// 貓住在這條線上：指到哪邊，它就走過去坐下。
const shelf = document.querySelector('.shelf'), cat = document.querySelector('.shelf-cat'), phone = document.querySelector('.for-phone'), mac = document.querySelector('.for-mac');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), stacked = matchMedia('(max-width: 860px)');
let x = null, goal = 0, way = 1, side = 0, posed, frame = 0, last = 0, gone = 0;
const pose = name => { if (posed !== name) cat.replaceChildren(KezCat.frame(posed = name)); };
const put = () => cat.style.transform = `translateX(${x}px) scaleX(${way > 0 ? -1 : 1})`;
/** 手機旁邊、中間、電腦旁邊。 */
function spot() {
  const left = phone.querySelector('.phone').getBoundingClientRect().right - shelf.getBoundingClientRect().left + 20, w = cat.clientWidth;
  if (stacked.matches) return Math.min(left + 8, shelf.clientWidth - w - 12);
  const right = mac.getBoundingClientRect().left - shelf.getBoundingClientRect().left - w - 20;
  return side < 0 ? left : side > 0 ? right : (left + right) / 2;
}
function step(now) {
  const dt = Math.min(Math.max(now - last, 0), 40); last = now; const far = goal - x, move = 0.2 * dt;
  if (Math.abs(far) <= move) { x = goal; way = side > 0 ? 1 : -1; pose('sit0'); put(); frame = 0; return; }
  way = Math.sign(far); x += way * move; gone += dt; pose(`walk${Math.floor(gone / 42) % 8}`); put(); frame = requestAnimationFrame(step);
}
const go = to => { side = to; goal = spot(); if (calm.matches || x === null) { x = goal; way = to > 0 ? 1 : -1; pose('sit0'); put(); return; } if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
for (const [node, to] of [[phone, -1], [mac, 1]]) for (const event of ['pointerenter', 'focus']) node.addEventListener(event, e => { if (e.pointerType !== 'touch' && !stacked.matches) go(to); });
const settle = () => { x = null; cancelAnimationFrame(frame); frame = 0; go(side); };
new ResizeObserver(settle).observe(shelf); addEventListener('load', settle);
