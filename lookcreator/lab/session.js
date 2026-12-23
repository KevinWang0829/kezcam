// 這個網站上的風格：五款現成的，加上你自己調的。自己調的留在這個瀏覽器裡，兩頁共用。
import { neutral, isNeutral, graded } from './grade.js';
import { STOCK } from './stock.js';

const KEY = 'kezlook.mine';
export const PHOTOS = [
  { id: '01', ratio: 3 / 4, zh: '藍天下舉起一本書', en: 'A book held up to a blue sky' },
  { id: '02', ratio: 3 / 4, zh: '早上的咖啡店', en: 'A café in the morning' },
  { id: '03', ratio: 4 / 3, zh: '草地上的黃花', en: 'Yellow flowers in the grass' },
  { id: '04', ratio: 3 / 4, zh: '藍白色的牆', en: 'A blue and white wall' },
  { id: '05', ratio: 4 / 3, zh: '逆光的斜張橋', en: 'A bridge against the light' },
  { id: '06', ratio: 3 / 4, zh: '教堂的鐘塔', en: 'A church tower' },
  { id: '07', ratio: 3 / 4, zh: '晚上的國會大廈', en: 'Parliament at night' }
];

const full = grade => ({ ...neutral(), ...structuredClone(grade) });
const stock = STOCK.map(look => ({ ...look, id: look.key, from: look.key, grade: full(look.grade), stock: true }));
const base = key => stock.find(look => look.key === key) ?? stock[0];

class Session extends EventTarget {
  constructor() {
    super();
    this.mine = []; this.id = 'salt';
    try {
      const kept = JSON.parse(localStorage.getItem(KEY));
      this.mine = (kept?.looks ?? []).filter(l => l.id && stock.some(s => s.key === l.from)).map(l => ({ ...l, grade: full(l.grade) }));
      if (this.find(kept?.id)) this.id = kept.id;
    } catch {}
  }
  get looks() { return [...stock, ...this.mine]; }
  find(id) { return this.looks.find(look => look.id === id); }
  get look() { return this.find(this.id) ?? stock[0]; }
  /** 這款的底圖是哪一組。 */
  base(look = this.look) { return base(look.from); }
  name(look = this.look, lang = document.documentElement.dataset.lang) {
    if (look.stock) return look.name[lang === 'en' ? 'en' : 'zh'];
    return look.name || (lang === 'en' ? 'New look' : '新風格') + (look.number ? ` ${look.number}` : '');
  }
  icon(look = this.look) { return this.base(look).icon; }
  /** 小卡上的三段顏色，照現在的數字算。 */
  tones(look = this.look) { return this.base(look).tones.map(tone => graded(look.grade, tone)); }

  say(kind) {
    try { localStorage.setItem(KEY, JSON.stringify({ id: this.id, looks: this.mine })); } catch {}
    this.dispatchEvent(new CustomEvent('change', { detail: kind }));
  }
  pick(id) { if (id === this.id || !this.find(id)) return; this.id = id; this.say('pick'); }
  add(from, grade) {
    const taken = new Set(this.mine.filter(l => !l.name).map(l => l.number)); let number = 0; while (taken.has(number)) number++;
    const look = { id: crypto.randomUUID?.() ?? made(), from, number, name: '', grade: full(grade) };
    this.mine.push(look); this.id = look.id; return look;
  }
  /** 現成的不會被改到：一動就多一款自己的，跟 App 一樣排在最右邊。 */
  edit(change) {
    let kind = 'edit';
    if (this.look.stock) { this.add(this.look.from, this.look.grade); kind = 'fork'; }
    change(this.look.grade, this.look); this.say(kind);
  }
  begin() { this.add('clean', neutral()); this.say('begin'); }
  rename(name) { if (this.look.stock) return; this.look.name = name.trim().slice(0, 80); this.say('name'); }
  /** 回到這款開始的樣子。 */
  reset() { if (this.look.stock) return; this.look.grade = full(this.base().grade); this.say('edit'); }
  get canReset() { return !this.look.stock && JSON.stringify(this.look.grade) !== JSON.stringify(full(this.base().grade)); }
  remove() {
    const at = this.looks.indexOf(this.look); if (this.look.stock) return;
    this.mine = this.mine.filter(l => l !== this.look); this.id = this.looks[Math.min(at, this.looks.length - 1)].id; this.say('remove');
  }
  isPlain(look = this.look) { return isNeutral(look.grade); }
}
/** 沒有 randomUUID 的瀏覽器（不是 https 時）。 */
function made() { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
  return [...b].map((v, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + v.toString(16).padStart(2, '0')).join(''); }

export const session = new Session();
/** 底圖：引擎沖好、還沒調色的那張。畫面小就拿小的。 */
export const source = (photo, look, large) => new URL(`photos/${photo.id}-${look.key}-${large ? 'l' : 's'}.webp`, import.meta.url).href;
