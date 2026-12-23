// 整面照片。貓沿著兩排中間走過去，走過的地方就沖成新的那款。點一張可以放大，按住看原樣。
import { Darkroom, paper } from './darkroom.js';
import { session, source, PHOTOS } from './session.js';
import { h, label } from './parts.js';

const GAP = 4, calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = t => 1 - (1 - t) ** 3, walkway = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

export class Wall extends EventTarget {
  /** words：掛在牆上第一格的字（寬的畫面才有）。 */
  constructor(box, words) {
    super();
    this.box = box; this.words = words; this.canvas = h('canvas', { 'aria-hidden': 'true' }); this.front = null; this.zoom = -1; this.held = false; this.drag = 0;
    this.tiles = PHOTOS.map((photo, n) => {
      const image = h('img', { alt: '', decoding: 'async' }), button = label(h('button', { type: 'button', class: 'shot' }), photo.zh, photo.en);
      button.addEventListener('click', () => this.open(n)); return { photo, n, image, button, seen: 1 };
    });
    this.sheet = label(h('button', { type: 'button', class: 'whole', hidden: true }), '放回牆上', 'Put it back');
    box.append(...this.tiles.map(t => t.image), this.canvas, ...this.tiles.map(t => t.button), this.sheet);
    this.lab = Darkroom.open(this.canvas); this.canvas.hidden = !this.lab;
    if (this.lab) this.lab.onrestore = () => this.load(this.now, true);
    this.cat = box.querySelector('.cat'); this.paper = paper();
    this.now = this.last = session.look; this.plain = null;
    this.measure(true); new ResizeObserver(() => this.measure(true)).observe(box);
    session.addEventListener('change', e => this.follow(e.detail));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { this.paper = paper(); this.wake(); });
    new MutationObserver(() => { this.paper = paper(); this.wake(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-light'] });
    this.touch(); this.sit(0.03);
  }

  // —— 排版：照片照自己的比例，一排一排掛滿 ——
  rows(width, height) {
    const p = this.tiles;
    if (this.words && width >= 1000) return [['words', p[0], p[1], p[5]], [p[2], p[3], p[4], p[6]]];
    const two = [[p[0], p[1], p[2]], [p[5], p[4], p[3], p[6]]], three = [[p[0], p[2]], [p[1], p[3], p[5]], [p[4], p[6]]];
    const tall = rows => rows.reduce((sum, row) => sum + width / row.reduce((a, t) => a + t.photo.ratio, 0), 0);
    return Math.abs(Math.log(tall(two) / height)) < Math.abs(Math.log(tall(three) / height)) ? two : three;
  }
  measure(now) {
    const width = this.box.clientWidth, height = this.box.clientHeight; if (!width || !height) return;
    this.width = width; this.height = height; this.lab?.size(width, height);
    const rows = this.rows(width, height), wordy = rows[0][0] === 'words', wide = Math.max(width * 0.4, 480);
    const natural = rows.map((row, n) => wordy && !n ? (width - wide) / row.slice(1).reduce((a, t) => a + t.photo.ratio, 0) : width / row.reduce((a, t) => a + t.photo.ratio, 0));
    const scale = (height - GAP * (rows.length - 1)) / natural.reduce((a, b) => a + b); let y = 0;
    rows.forEach((row, r) => {
      const tall = natural[r] * scale, photos = row.filter(t => t !== 'words'); let x = wordy && !r ? wide + GAP : 0;
      const room = width - x - GAP * (photos.length - 1), sum = photos.reduce((a, t) => a + t.photo.ratio, 0);
      photos.forEach(t => { const w = room * t.photo.ratio / sum; t.cell = { x, y, w, h: tall }; x += w + GAP; });
      if (!r) this.ledge = tall;
      y += tall + GAP;
    });
    if (this.words) { Object.assign(this.words.style, wordy ? { width: `${wide}px`, height: `${this.ledge}px` } : { width: '', height: '' }); this.words.classList.toggle('hung', wordy); }
    for (const t of this.tiles) {
      for (const node of [t.image, t.button]) Object.assign(node.style, { left: `${t.cell.x}px`, top: `${t.cell.y}px`, width: `${t.cell.w}px`, height: `${t.cell.h}px` });
      t.goal = this.goal(t); if (now || !t.at) { t.at = { ...t.goal }; t.from = null; }
    }
    this.large = Math.max(...this.tiles.map(t => Math.max(t.cell.w, t.cell.h))) * Math.min(devicePixelRatio || 1, 2) > 820;
    if (this.front === null) this.place(); this.load(this.now); this.wake();
  }
  goal(t) {
    if (this.zoom !== t.n) return t.cell;
    const pad = Math.min(24, this.width * 0.04), k = Math.min((this.width - pad * 2) / t.photo.ratio, this.height - pad * 2), w = k * t.photo.ratio;
    return { x: (this.width - w) / 2, y: (this.height - k) / 2, w, h: k };
  }

  // —— 換風格 ——
  file(t, look = this.now) { return source(t.photo, session.base(look), this.large || this.zoom === t.n && this.height * (devicePixelRatio || 1) > 900); }
  ready(t, look) { const f = this.file(t, look); if (this.lab?.has(f)) return f; const other = [true, false].map(l => source(t.photo, session.base(look), l)).find(s => this.lab?.has(s)); return other ?? f; }
  load(look, again) {
    const base = session.base(look).key;
    if (!this.lab) { this.tiles.forEach(t => { t.image.src = this.file(t, look); }); return Promise.resolve(); }
    return Promise.all(this.tiles.map(t => this.lab.photo(this.file(t, look)).then(() => { this.wake(); }, () => {}))).then(() => { this.loaded = base; if (!again) this.wake(); });
  }
  /** 先把別款抓好，點下去就不用等。 */
  warm(id) { const look = session.find(id); if (look && this.lab) this.load(look); }

  follow(kind) {
    const look = session.look;
    if (kind === 'edit' || kind === 'fork' || kind === 'name') { const same = session.base(look).key === session.base(this.now).key; if (same || !this.front) { this.now = look; if (!this.front) this.last = look; this.quick = performance.now(); this.load(look); return this.wake(); } }
    if (look === this.now) return this.wake();
    // 還在走就又換：走過的地方直接是最新的那款。
    if (!this.front) this.last = this.now;
    this.now = look; this.load(look); this.began = performance.now();
    if (calm.matches || this.zoom >= 0 || !this.lab) { this.front = null; this.cross = performance.now(); return this.wake(); }
    if (!this.front) {
      const right = this.where < 0.5, far = 60;
      this.front = { from: right ? -far : this.width + far, to: right ? this.width + far : -far, way: right ? 1 : -1, start: performance.now(), time: 520 + this.width * 0.42 };
    }
    this.wake();
  }

  // —— 放大一張 ——
  open(n) { if (!this.lab) return; this.turn(n); this.box.classList.add('one'); this.sheet.hidden = false; this.sheet.focus({ preventScroll: true }); this.dispatchEvent(new CustomEvent('zoom', { detail: n })); }
  shut() { const n = this.zoom; if (n < 0) return; this.turn(-1); this.box.classList.remove('one'); this.sheet.hidden = true; this.tiles[n].button.focus({ preventScroll: true }); this.dispatchEvent(new CustomEvent('zoom', { detail: -1 })); }
  turn(n) {
    this.top = n >= 0 ? n : this.zoom; this.zoom = n; this.drag = 0; const start = performance.now();
    for (const t of this.tiles) { t.goal = this.goal(t); t.from = { ...t.at, seen: t.seen, start }; }
    if (n >= 0) this.load(this.now); this.wake();
  }
  touch() {
    const sheet = this.sheet; let down, timer, moved;
    const release = () => { clearTimeout(timer); if (this.held) { this.held = false; this.dispatchEvent(new CustomEvent('hold', { detail: false })); } };
    sheet.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; down = [e.clientX, e.clientY, performance.now()]; moved = false; sheet.setPointerCapture(e.pointerId);
      timer = setTimeout(() => { this.held = moved = true; this.lookPlain(); this.dispatchEvent(new CustomEvent('hold', { detail: true })); }, 220); });
    sheet.addEventListener('pointermove', e => { if (!down || this.held) return; const dx = e.clientX - down[0], dy = e.clientY - down[1]; if (Math.hypot(dx, dy) > 8) { clearTimeout(timer); moved = true; } if (moved && Math.abs(dy) > Math.abs(dx)) { this.drag = Math.max(0, dy); this.wake(); } });
    const up = e => { if (!down) return; const dx = e.clientX - down[0], dy = e.clientY - down[1], quick = performance.now() - down[2] < 260; down = null; const was = this.held; release();
      if (was) { moved = true; return this.wake(); }
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) { this.turn((this.zoom + (dx < 0 ? 1 : 6)) % 7); }
      else if (dy > 90 || quick && dy > 32) { const t = this.tiles[this.zoom]; t.at = this.dragged(t); this.shut(); } else if (this.drag) { const t = this.tiles[this.zoom]; t.at = this.dragged(t); this.turn(this.zoom); } };
    sheet.addEventListener('pointerup', up); sheet.addEventListener('pointercancel', () => { down = null; this.drag = 0; release(); this.wake(); });
    sheet.addEventListener('click', e => { if (moved && e.detail) { moved = false; return; } this.shut(); });
    sheet.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (this.zoom < 0 || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
      if (e.key === 'Escape') this.shut(); else if (e.key === 'ArrowRight') this.turn((this.zoom + 1) % 7); else if (e.key === 'ArrowLeft') this.turn((this.zoom + 6) % 7); });
  }
  lookPlain() { const clean = session.find('clean'); this.lab.photo(this.file(this.tiles[this.zoom], clean)).then(() => this.wake()); this.wake(); }
  dragged(t) { const k = 1 - Math.min(this.drag / this.height, 0.5) * 0.4, w = t.at.w * k, hh = t.at.h * k; return { x: t.at.x + (t.at.w - w) / 2, y: t.at.y + this.drag * 0.8 + (t.at.h - hh) / 2, w, h: hh }; }

  // —— 貓 ——
  place() { this.where ??= 0.03; this.move(this.where * this.width, this.where < 0.5 ? 1 : -1); }
  sit(where) { this.where = where; this.pose('sit0'); this.move(where * this.width, where < 0.5 ? 1 : -1); clearTimeout(this.nap); this.nap = setTimeout(() => { if (!this.front) this.pose('loaf0'); }, 9000); }
  pose(name) { if (!this.cat || this.posed === name) return; this.posed = name; this.cat.replaceChildren(KezCat.frame(name)); }
  move(x, way) { if (!this.cat) return; const size = this.cat.clientWidth || 48, edge = size * 0.5; x = Math.min(this.width - edge - 8, Math.max(edge + 8, x)); this.cat.style.transform = `translate(${x - size / 2}px, ${this.ledge - size * 0.8 + GAP / 2}px) scaleX(${way > 0 ? -1 : 1})`; }

  // —— 畫 ——
  wake() { if (this.frame) return; this.frame = requestAnimationFrame(now => { this.frame = 0; this.paint(now); }); }
  paint(now) {
    let more = false; if (!this.lab || this.lab.lost || !this.width) return;
    const lab = this.lab, look = this.now, last = this.last, quick = now - (this.quick ?? -1e4) < 130;
    if (quick) more = true;
    const b = lab.cube(look.id, look.grade, quick), a = last === look ? b : lab.cube(last.id, last.grade);
    let front = [0, 1, 1], share = 1;
    if (this.front) {
      const f = this.front, p = Math.min(Math.max((now - f.start) / f.time, 0), 1), x = f.from + (f.to - f.from) * walkway(p), soft = Math.min(90, this.width * 0.12);
      front = [x, f.way, soft]; share = p; more = true;
      const step = Math.floor(Math.max(now - f.start, 0) / 42) % 8; this.pose(`walk${step}`); this.move(x, f.way);
      if (p >= 1) { this.front = null; this.sit(f.way > 0 ? 0.97 : 0.03); front = [f.way > 0 ? 1e6 : -1e6, f.way, 1]; }
    }
    const crossing = this.cross ? Math.min(Math.max((now - this.cross) / 220, 0), 1) : 1; if (crossing < 1) more = true; else this.cross = 0;
    lab.clear(this.paper);
    let there = 0;
    const order = this.top >= 0 ? [...this.tiles.filter(t => t.n !== this.top), this.tiles[this.top]] : this.tiles;
    for (const t of order) {
      if (t.from) { const p = Math.min(Math.max((now - t.from.start) / (calm.matches ? 1 : 300), 0), 1), k = ease(p); for (const side of ['x', 'y', 'w', 'h']) t.at[side] = t.from[side] + (t.goal[side] - t.from[side]) * k;
        t.seen = t.from.seen + ((this.zoom < 0 || this.zoom === t.n ? 1 : 0) - t.from.seen) * k; if (p < 1) more = true; else t.from = null; }
      const file = this.ready(t, look), have = lab.has(file); if (have) there++;
      // 貓走過的時候還沒載到的，載到了再自己淡進來。
      if (have && t.file !== file) { t.late = !this.front && t.file && t.look !== session.base(look).key ? now : 0; t.file = file; t.look = session.base(look).key; }
      if (t.seen <= 0.001 && t.n !== this.top) continue;
      const done = !this.front ? 1 : 0, late = t.late ? Math.min((now - t.late) / 220, 1) : 1; if (late < 1) more = true;
      const box = this.zoom === t.n && this.drag ? this.dragged(t) : t.at, old = this.ready(t, last);
      if (this.held && this.zoom === t.n) { const clean = session.find('clean'), plain = { photo: this.ready(t, clean), cube: lab.cube('clean', clean.grade) }; lab.draw({ box, a: plain, b: plain }); continue; }
      lab.draw({ box, a: { photo: old, cube: a }, b: { photo: file, cube: b }, fade: done ? Math.min(late, crossing) : 0, front, seen: t.seen });
    }
    if (!this.shown && there) { this.shown = true; this.box.classList.add('live'); }
    if (this.began) {
      const loaded = there / this.tiles.length, waits = now - this.began > 120 || loaded < 1, sum = Math.min(share, 0.15 + loaded * 0.85);
      if (waits) this.dispatchEvent(new CustomEvent('progress', { detail: !this.front && loaded >= 1 ? 1 : Math.min(sum, 0.98) }));
      if (!this.front && loaded >= 1) { this.began = 0; if (crossing >= 1) this.last = look; }
    } else if (!this.front && crossing >= 1 && there === this.tiles.length) this.last = look;
    if (more) this.wake();
  }
}
