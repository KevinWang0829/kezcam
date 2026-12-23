// 把調好的風格寫成 .kezlook，跟 App 匯出的是同一種檔案，kez cam 和 KezLook Creator 都打得開。
import { Darkroom } from './darkroom.js';
import { session, source, PHOTOS } from './session.js';

let press;
/** 一張沖好的照片，畫在一般的 canvas 上。 */
export async function print(photo, look, width, height, { plain = false } = {}) {
  press ??= Darkroom.open(document.createElement('canvas'));
  if (!press) return null;
  const base = plain ? session.base({ from: 'clean' }) : session.base(look), file = photo.image ?? source(photo, base, Math.max(width, height) > 760);
  await press.photo(file);
  const scale = Math.min(devicePixelRatio || 1, 2);
  press.size(width / scale, height / scale); press.clear([1, 1, 1]);
  const one = { photo: file, cube: press.cube(plain ? 'plain' : 'look', plain ? session.base({ from: 'clean' }).grade : look.grade) };
  press.draw({ box: { x: 0, y: 0, w: press.width, h: press.height }, a: one, b: one });
  const out = document.createElement('canvas'); out.width = press.canvas.width; out.height = press.canvas.height;
  out.getContext('2d').drawImage(press.canvas, 0, 0);
  return out;
}

const text = blob => new Promise((done, failed) => { const r = new FileReader(); r.onload = () => done(r.result.split(',')[1]); r.onerror = failed; r.readAsDataURL(blob); });

export async function kezlook(look = session.look) {
  const base = session.base(look), previews = [];
  for (const n of [5, 2, 1]) {
    const photo = PHOTOS[n], long = 1400, w = photo.ratio < 1 ? Math.round(long * photo.ratio) : long, h = photo.ratio < 1 ? long : Math.round(long / photo.ratio);
    const made = await print(photo, look, w, h);
    if (!made) break;
    // 檔案裡一張圖最多 400 KB。
    for (const quality of [0.86, 0.74, 0.6]) {
      const blob = await new Promise(done => made.toBlob(done, 'image/jpeg', quality));
      if (blob && blob.size < 390000) { previews.push(await text(blob)); break; }
    }
  }
  const names = look.stock ? { 'zh-Hant': look.name.zh, en: look.name.en } : { 'zh-Hant': session.name(look, 'zh'), en: session.name(look, 'en') };
  const id = (look.stock ? crypto.randomUUID?.() ?? 'E621E1F8-C36C-495A-93FC-0C247A3E6E5F' : look.id).toUpperCase();
  return {
    version: 1, id, author: '', name: names, summary: {}, icon: base.icon,
    formula: { base: base.base, development: base.development, texture: base.texture, grade: look.grade },
    finish: { frame: false, frameAdjustable: true, stamp: 'off', stampAdjustable: true, stampScale: 1 },
    adjustable: [], traits: [], previews
  };
}

/** 手機上打開分享選單，可以直接交給 kez cam；其他地方存成檔案。 */
export async function send(look = session.look) {
  const name = session.name(look).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || 'look';
  const file = new File([JSON.stringify(await kezlook(look))], `${name}.kezlook`, { type: 'application/octet-stream' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (error) { if (error.name === 'AbortError') return 'stopped'; }
  }
  const link = document.createElement('a'); link.href = URL.createObjectURL(file); link.download = file.name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return 'saved';
}
