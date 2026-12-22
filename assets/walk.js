// 首頁開頭：捲動量 → 貓的位置。走到照片前會站住一段，再繼續走；最後拉遠，整條路變成一趟旅程。
(() => {
  const $ = id => document.getElementById(id), walk = $('walk'), view = $('walk-view'), scene = $('walk-scene'), cat = $('walk-cat');
  const lerp = (a, b, t) => a + (b - a) * t, clamp = v => Math.min(1, Math.max(0, v)), ease = t => t * t * (3 - 2 * t);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // 畫面高度是 1000 單位；x 是貓站住的地方，y 是照片頂端。
  const STOPS = [
    { x: 1500, y: 130, a: 4 / 3 }, { x: 2750, y: 110, a: 3 / 4 }, { x: 3980, y: 130, a: 4 / 3 }, { x: 5230, y: 110, a: 3 / 4 }];
  const LEN = 6300, END = 6060, DOWN = 60;
  // 捲動行程，單位 svh。跟 walk.css 的 .walk 高度（總和 + 100）一致。
  const LEG = [75, 75, 75, 75, 60], HOLD = [75, 75, 75, 75], OUT = 70, REST = 35;
  const TOTAL = [...LEG, ...HOLD, OUT, REST].reduce((a, b) => a + b);

  const GROUND = [[-400,800],[0,802],[300,798],[620,804],[860,796],[1040,752],[1180,732],[1320,764],[1480,800],[1700,812],[1950,802],[2200,806],[2480,796],[2700,770],[2920,768],[3140,798],[3420,812],[3800,806],[4200,812],[4600,804],[4900,790],[5200,796],[5600,790],[5950,780],[6250,796],[6900,800]];
  const smooth = p => { let d = `M${p[0]}`; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c; d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`; } return d; };
  const draw = (d, x) => { const n = document.createElementNS('http://www.w3.org/2000/svg', 'path'); n.setAttribute('d', d); n.setAttribute('transform', `translate(0 ${DOWN})`); scene.append(n); return { n, x, len: n.getTotalLength(), d: -1 }; };
  const ground = draw(smooth(GROUND));
  // 地面高度先查好一張表，捲動時不用再量路徑。
  const TABLE = []; for (let l = 0; l <= ground.len; l += 12) { const p = ground.n.getPointAtLength(l); TABLE.push([p.x, p.y + DOWN, l]); }
  const at = x => { let lo = 0, hi = TABLE.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; TABLE[m][0] < x ? lo = m : hi = m; } const a = TABLE[lo], b = TABLE[hi], t = clamp((x - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };

  const tree = (x, y, h) => `M${x} ${y}L${x + 1} ${y - h * .3}M${x - h * .2} ${y - h * .28}L${x} ${y - h}L${x + h * .22} ${y - h * .26}Z`;
  const bird = (x, y) => `M${x - 14} ${y - 5}Q${x - 6} ${y - 12} ${x} ${y}Q${x + 7} ${y - 12} ${x + 15} ${y - 6}`;
  const wave = (x, y, n) => `M${x} ${y}` + 'q22 -13 44 0t44 0'.repeat(n);
  const umbrella = (x, y, s) => `M${x} ${y}L${x + 5 * s} ${y - 96 * s}M${x - 56 * s} ${y - 68 * s}Q${x + 2 * s} ${y - 134 * s} ${x + 66 * s} ${y - 74 * s}Q${x + 34 * s} ${y - 84 * s} ${x + 24 * s} ${y - 70 * s}Q${x + 2 * s} ${y - 84 * s} ${x - 16 * s} ${y - 68 * s}Q${x - 36 * s} ${y - 80 * s} ${x - 56 * s} ${y - 68 * s}`;
  const things = [
    [tree(1000, 766, 84), 760], [tree(1085, 744, 118), 840], [tree(1200, 734, 70), 940], [bird(1180, 420), 900], [bird(1240, 390), 960], [tree(2030, 803, 96), 1740], [tree(2110, 805, 66), 1820],
    ['M2330 802L2331 708L2366 706M2366 800L2365 640L2388 540L2412 640L2411 800M2388 540L2388 508M2379 520L2398 519M2411 700L2486 698L2510 744L2411 746M2500 744L2501 798M2382 676Q2389 660 2396 676L2396 700L2382 700Z', 2060],
    [tree(2290, 804, 92), 2020], [tree(2540, 795, 80), 2300], [wave(2300, 868, 4), 2160], [wave(2520, 912, 3), 2360],
    [umbrella(3560, 810, 1), 3300], [umbrella(3730, 808, .86), 3460], [wave(3460, 880, 5), 3240], [wave(3820, 926, 4), 3600], [bird(3520, 360), 3300],
    ['M4760 796L4759 640L4808 638L4809 792M4828 792L4828 560L4884 558L4885 790M4906 790L4905 668L4962 666L4963 788M4846 600L4866 599M4846 634L4866 633M4846 668L4866 667M4778 680L4792 680M4778 712L4792 712', 4480],
    ['M4560 330Q4600 312 4690 306Q4712 306 4704 318Q4660 330 4572 340ZM4640 316L4606 282M4628 326L4600 362M4572 334L4552 308', 4380],
    ['M5700 786L5850 610L5900 640L6010 440L6050 402L6092 470L6130 520L6190 600L6240 580L6400 796M6010 440L6030 500L6052 470L6070 520L6092 470', 5450]].map(([d, x]) => draw(d, x));

  // 貓：每個姿勢一組圖，一次只顯示一張。腳底在 (0,0)，原圖面向左。
  const NS = 'http://www.w3.org/2000/svg', poses = {};
  const touch = document.createElementNS(NS, 'rect'); for (const [k, v] of Object.entries({ x: -30, y: -36, width: 60, height: 42, fill: 'transparent' })) touch.setAttribute(k, v);
  cat.append(touch);
  for (const name of ['walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5', 'walk6', 'walk7', 'stand', 'crouch', 'leap1', 'land', 'sit0', 'sit1', 'sit2', 'sit3']) {
    const g = KezCat.frame(name); g.setAttribute('transform', 'translate(-24 -40)'); g.style.display = 'none'; cat.append(g); poses[name] = g;
  }
  let pose = '';
  const show = name => { if (name === pose) return; if (pose) poses[pose].style.display = 'none'; poses[name].style.display = ''; pose = name; };
  const STRIDE = 1.23, QUICK = 34; // 每張圖走幾格；最快每秒換幾張，再快腳會糊成一團

  // 照片：快走到了才下載。
  const stops = [...view.querySelectorAll('.walk-stop')].map((el, i) => ({ ...STOPS[i], el, i, shot: el.querySelector('.shot'), pic: el.querySelector('.pic'), img: el.querySelector('img'), words: el.querySelector('.words'), fog: -1, on: null }));
  const load = s => { s.img.src = s.img.dataset.src; delete s.img.dataset.src; };
  function take(s, yes) {
    if (s.on === yes) return; const first = s.on === null; s.on = yes; s.shot.classList.toggle('got', yes); s.shot.inert = !yes;
    if (yes && !first && !calm.matches) { s.shot.classList.remove('flash'); void s.shot.offsetWidth; s.shot.classList.add('flash'); }
  }
  const date = new Date(), two = n => String(n).padStart(2, '0');
  view.querySelectorAll('.stamp').forEach(n => n.textContent = `${date.getFullYear()}/${two(date.getMonth() + 1)}/${two(date.getDate())}`);

  // 捲動進度 → 走到哪、在哪一站停了多久、拉遠多少。
  function plan(t, start) {
    let p = t * TOTAL, from = start;
    for (let i = 0; i < LEG.length; i++) {
      const to = i < 4 ? STOPS[i].x : END;
      if (p < LEG[i]) { const u = p / LEG[i]; return { x: lerp(from, to, lerp(u, ease(u), .75)), i: i - .5, hold: 0, out: 0 }; }
      p -= LEG[i]; from = to;
      if (i < 4) { if (p < HOLD[i]) return { x: to, i, hold: p / HOLD[i], out: 0 }; p -= HOLD[i]; }
    }
    return { x: END, i: 4, hold: 0, out: ease(clamp(p / OUT)) };
  }

  let W = 0, H = 0, top = 0, cur = -1, old = null, step = 0, face = 1, hop = 0, hv = 0, still = 99, ready = 0, landed = 0, last = 0, awake = false, seen = true;
  const size = () => { W = view.clientWidth; H = view.clientHeight; top = walk.getBoundingClientRect().top + scrollY; cur = cur < 0 ? clamp((scrollY - top) / (walk.offsetHeight - H)) : cur; wake(); };
  function wake() { if (!awake && seen && W) { awake = true; requestAnimationFrame(frame); } }

  function frame(now) {
    const goal = clamp((scrollY - top) / (walk.offsetHeight - H));
    cur += (goal - cur) * (calm.matches ? 1 : .14); if (Math.abs(goal - cur) < 2e-5) cur = goal;
    const wide = W > 760, k = H / 1000, left = W / k * (wide ? .34 : .3), start = Math.min(300, left);
    const { x, i: here, hold, out } = plan(cur, start), dx = old === null ? 0 : x - old; old = x;
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (Math.abs(dx) > .4) { face = dx > 0 ? 1 : -1; still = 0; } else still++;

    const s1 = Math.min(W * .94, 1240) / LEN, s = lerp(k, s1, out), tx = lerp(-Math.max(0, x - left) * k, (W - LEN * s1) / 2, out), ty = lerp(0, H * (wide ? .72 : .66) - 860 * s1, out);
    const X = v => v * s + tx, Y = v => v * s + ty;
    scene.setAttribute('transform', `translate(${tx} ${ty}) scale(${s})`); scene.setAttribute('stroke-width', lerp(2, 1.4, out) / s);
    const [gy, gl] = at(x); ground.n.style.strokeDasharray = `${Math.min(ground.len, gl + lerp(220, 900, clamp(x / END)))} ${ground.len}`;
    for (const o of things) { const d = clamp((x - o.x) / 230); if (d !== o.d) { o.d = d; o.n.style.strokeDasharray = `${o.len * d} ${o.len}`; o.n.style.visibility = d ? '' : 'hidden'; } }

    const open = $('walk-open'), ox = X(wide ? 150 : 24 / k); open.style.visibility = ox < -700 || out ? 'hidden' : ''; open.style.transform = `translate3d(${ox}px,${H * .2}px,0)`;

    for (const p of stops) {
      const land = p.a > 1, w0 = Math.min((land ? 470 : 330) * k, W * (land ? .82 : .66)), px = wide ? X(p.x) - w0 * .1 : X(p.x) - left * k + (W - w0) / 2;
      const w1 = W * (wide ? (land ? .13 : .1) : (land ? .31 : .24)), zoom = lerp(1, w1 / w0, out);
      if (p.img.dataset.src && x > p.x - 1700) load(p);
      const gone = !out && (px > W * 1.05 || px < -Math.max(w0, 320) * 1.1);
      if (p.gone !== gone) { p.gone = gone; p.el.style.visibility = gone ? 'hidden' : ''; }
      if (!gone) {
        if (p.w0 !== w0) { p.w0 = w0; p.el.style.setProperty('--w', w0 + 'px'); }
        const sx = X(p.x + 60) - w1 / 2, sy = Y(750) - w1 / p.a - 14 - (p.i % 2) * H * (wide ? .1 : .17);
        p.el.style.transform = `translate3d(${lerp(px, sx, out)}px,${lerp(H * p.y / 1000, sy, out)}px,0) rotate(${out * [-4, 3, 4, -3][p.i]}deg) scale(${zoom})`;
        p.words.style.opacity = 1 - clamp(out * 3); p.words.inert = out > .3;
      }
      const passed = here > p.i, now = here === p.i;
      take(p, passed || now);
      // 停下來的時候慢慢顯影，顯影完還留一段可以好好看
      const fog = passed ? 0 : now ? 1 - ease(clamp(hold / .45)) : 1;
      if (fog !== p.fog) { p.fog = fog; p.pic.style.setProperty('--fog', fog.toFixed(3)); }
    }

    const u = lerp(Math.max(2.1, 3 * k), .95, out);
    step += Math.min(Math.abs(dx) * s / (u * STRIDE), QUICK * dt);
    // 點一下：蹲、跳、落地
    if (ready && !--ready) hv = 5.4;
    if (hop > 0 || hv > 0) { hv -= .37; hop = Math.max(0, hop + hv); if (!hop) { hv = 0; landed = 9; } } else if (landed) landed--;
    show(ready ? 'crouch' : hop ? 'leap1' : landed ? 'land' : still < 6 ? 'walk' + Math.floor(step) % 8
      : still < 26 ? 'stand' : calm.matches ? 'sit0' : now % 4600 < 130 ? 'sit3' : ['sit0', 'sit1', 'sit0', 'sit2'][Math.floor(now / 420) % 4]);
    cat.setAttribute('transform', `translate(${X(x)} ${Y(gy) - hop * u * .62}) scale(${-u * face} ${u})`);
    cat.style.setProperty('--pen', (out > .5 ? 1.3 : 1.8) / u);
    $('walk-end').style.opacity = clamp(out * 2 - 1);

    // 離開畫面就停；減少動態時，畫完就停
    if (seen && !(calm.matches && cur === goal && still > 26 && !hop && !ready && !landed)) requestAnimationFrame(frame); else awake = false;
  }

  cat.addEventListener('click', () => { if (!hop && !ready && !landed) ready = 6; wake(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(view);
  new ResizeObserver(size).observe(view);
  addEventListener('scroll', wake, { passive: true }); addEventListener('load', size);
})();
