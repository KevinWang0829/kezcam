// 頂欄最左邊的選單：四個去處。每一頁共用這一份，要加新的 App 改這裡就好。
(() => {
  const btn = document.querySelector('.menu-btn'); if (!btn || !HTMLElement.prototype.showPopover) return btn?.remove();
  const here = new URL('..', document.currentScript.src), at = p => new URL(p, here).href;
  const places = [
    ['kez cam', 'kez cam', at('./'), 'cam'],
    ['KezLook Creator', 'KezLook Creator', at('lookcreator/'), 'look'],
    ['從早到晚', 'DayFlow', new URL('/dayflow/', 'https://kevinwang0829.github.io').href, 'day'],
    ['作品集', 'Portfolio', 'https://kevinwang0829.github.io/', 'me']];
  const page = location.origin + location.pathname, now = page.startsWith(places[1][2]) ? 1 : 0;
  const menu = document.createElement('nav'); menu.id = 'menu'; menu.popover = 'auto'; menu.setAttribute('aria-label', 'Menu');
  menu.innerHTML = places.map(([zh, en, href, icon], i) => {
    const pic = n => at(`assets/menu/${n}.webp`), dark = icon === 'me' ? '' : `<source srcset="${pic(icon + '-dark')}" media="(prefers-color-scheme: dark)">`;
    return `<a href="${href}"${i === now ? ' aria-current="true"' : ''}><picture>${dark}<img src="${pic(icon)}" width="32" height="32" alt=""></picture><x-t lang="zh-Hant">${zh}</x-t><x-t lang="en">${en}</x-t></a>`;
  }).join('') + '<button class="lang-btn" type="button" aria-label="中文 / English"><span data-l="zh">中</span>/<span data-l="en">EN</span></button>';
  document.body.append(menu); btn.popoverTargetElement = menu;
  const place = () => { const r = btn.getBoundingClientRect(); menu.style.left = Math.max(12, r.left + 4) + 'px'; menu.style.top = r.bottom + 4 + 'px'; };
  menu.addEventListener('beforetoggle', e => { if (e.newState === 'open') place(); });
  addEventListener('resize', () => { if (menu.matches(':popover-open')) place(); });
  // 按返回回到這一頁時，選單要是關著的
  addEventListener('pageshow', () => { if (menu.matches(':popover-open')) menu.hidePopover(); });
})();
