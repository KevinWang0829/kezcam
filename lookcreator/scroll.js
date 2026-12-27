// 滑動時的小巧思：照片滑進畫面才顯影，手繪圖示滑到才一筆一筆畫出來，各一次。三支手機排齊寫在 pages.css。
// 沒有 JS 或開了「減少動態效果」時，一切直接是完成的樣子。
(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const watch = new IntersectionObserver(seen => seen.forEach(e => {
    if (!e.isIntersecting) return;
    watch.unobserve(e.target); const go = () => e.target.classList.add('seen');
    // 照片還沒下載完就先等它，不然會錯過顯影
    const imgs = e.target.matches('svg') ? [] : e.target.matches('img') ? [e.target] : [...e.target.querySelectorAll('img')];
    Promise.race([Promise.all(imgs.map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2500))]).then(go);
  }), { threshold: .25 });
  const wait = (n, i, name) => { n.style.setProperty('--n', i); n.classList.add(name); watch.observe(n); };
  document.querySelectorAll('.film, .shares').forEach(row => [...row.children].forEach((n, i) => wait(n, i, 'latent')));
  const pens = () => document.querySelectorAll('main .say > .hand-icon, .end > .hand-icon').forEach(svg => {
    svg.querySelectorAll('path').forEach((p, i) => { p.setAttribute('pathLength', 1); p.style.setProperty('--i', i); });
    wait(svg, 0, 'undrawn');
  });
  (document.fonts?.ready ?? Promise.resolve()).then(() => setTimeout(pens));
})();
