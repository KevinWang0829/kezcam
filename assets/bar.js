// 頂欄的下載按鈕：第一個下載按鈕離開畫面後才出現，回到最上面就收起來。
(() => {
  const bar = document.querySelector('header'), get = bar?.querySelector('.bar-get'), first = document.querySelector('[data-first-get]');
  if (!get || !first) return;
  let was = null;
  const show = far => { if (far === was) return; was = far; bar.classList.toggle('far', far); get.inert = !far; };
  if (first.closest('.walk')) {
    // 首頁開場是跟著貓往旁邊走開的，位置由 walk.js 排，所以看捲了多遠
    const look = () => show(scrollY > innerHeight * (innerWidth > 760 ? .5 : .3));
    addEventListener('scroll', look, { passive: true }); addEventListener('resize', look); look();
  } else {
    show(false);
    new IntersectionObserver(seen => show(!seen.at(-1).isIntersecting), { rootMargin: '-64px 0px 0px' }).observe(first);
  }
})();
