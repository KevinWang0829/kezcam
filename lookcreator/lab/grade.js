// 風格的調色。算式跟 KezLook Creator 引擎的 LookGrade.swift 一行一行對得上：
// 同樣的數字做出同一張 33 格的 sRGB 色彩表，所以網頁上看到的顏色就是 App 沖出來的顏色。
// 改這裡之前先改引擎，再拿引擎沖的同一張照片比一次顏色。
export const SIZE = 33;
export const STRAIGHT = [0, 0.25, 0.5, 0.75, 1];
/** 八個單色在 OKLCh 色環上的角度：紅橙黃綠青藍紫洋紅。 */
export const HUES = [27, 55, 103, 145, 195, 260, 305, 345];

export const neutral = () => ({
  exposure: 0, contrast: 0, highlights: 0, shadows: 0, fade: 0,
  temperature: 0, tint: 0, saturation: 0, vibrance: 0,
  curve: [...STRAIGHT], red: [...STRAIGHT], green: [...STRAIGHT], blue: [...STRAIGHT],
  colors: Array.from({ length: 8 }, () => [0, 0, 0]),
  shadowHue: 220, shadowTone: 0, highlightHue: 45, highlightTone: 0
});

export function isNeutral(g) {
  const rest = neutral();
  return Object.keys(rest).every(k => (k === 'shadowHue' && !g.shadowTone) || (k === 'highlightHue' && !g.highlightTone)
    || String(g[k]) === String(rest[k]));
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const linear = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
export const encoded = v => v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
const shoulder = (v, peak) => peak > 1 && v > 0.9
  ? 1 - 0.1 * Math.pow(Math.max(0, 1 - (v - 0.9) / (peak - 0.9)), (peak - 0.9) / 0.1) : v;

/** 五個點之間的單調三次曲線，不會在兩點之間凹下去。 */
export function table(y) {
  const step = 0.25, slope = [0, 1, 2, 3].map(i => (y[i + 1] - y[i]) / step);
  const tangent = [slope[0], ...[1, 2, 3].map(i => slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2), slope[3]];
  for (let i = 0; i < 4; i++) {
    if (!slope[i]) { tangent[i] = tangent[i + 1] = 0; continue; }
    const a = tangent[i] / slope[i], b = tangent[i + 1] / slope[i], size = a * a + b * b;
    if (size > 9) { const t = 3 / Math.sqrt(size); tangent[i] = t * a * slope[i]; tangent[i + 1] = t * b * slope[i]; }
  }
  return Float64Array.from({ length: 257 }, (_, index) => {
    const x = index / 256, i = Math.min(3, Math.floor(x / step)), t = x / step - i, t2 = t * t, t3 = t2 * t;
    return clamp((2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * step * tangent[i]
      + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * step * tangent[i + 1], 0, 1);
  });
}
const look = (t, x) => { const p = clamp(x, 0, 1) * 256, i = Math.min(255, Math.floor(p)); return t[i] + (t[i + 1] - t[i]) * (p - i); };

function share(index, hue) {
  const here = HUES[index], next = HUES[(index + 1) % 8], last = HUES[(index + 7) % 8];
  const span = (from, to) => (to - from + 360) % 360, after = span(here, hue), before = span(hue, here);
  if (after < span(here, next)) return 1 - smooth(0, 1, after / span(here, next));
  if (before < span(last, here)) return 1 - smooth(0, 1, before / span(last, here));
  return 0;
}

/** 把一組數字變成一個函式：給 0…1 的 sRGB，把調好的顏色寫進 out[at…]。 */
export function grader(g) {
  const all = table(g.curve), R = table(g.red), G = table(g.green), B = table(g.blue);
  const gain = Math.pow(2, g.exposure / 50), warm = g.temperature / 100 * 0.28, pink = g.tint / 100 * 0.18;
  let light = [1 + warm, 1 - pink, 1 - warm];
  const even = light[0] * 0.2126 + light[1] * 0.7152 + light[2] * 0.0722;
  light = light.map(v => gain * (v / even));
  const lit = light.some(v => v !== 1), peak = encoded(Math.max(...light));
  const first = (v, n) => lit ? shoulder(encoded(linear(v) * light[n]), peak) : v;
  const amount = g.contrast / 100, floor = g.fade / 100 * 0.16;
  const active = g.colors.map((v, i) => [i, v]).filter(([, v]) => v[0] || v[1] || v[2]);
  const coloring = g.saturation || g.vibrance || g.shadowTone > 0 || g.highlightTone > 0 || active.length;
  const tone = (degrees, much) => [Math.cos(degrees * Math.PI / 180) * much / 100 * 0.09, Math.sin(degrees * Math.PI / 180) * much / 100 * 0.09];
  const dark = tone(g.shadowHue, g.shadowTone), pale = tone(g.highlightHue, g.highlightTone);
  const contrast = value => { const x = clamp(value, 0, 1), s = x * x * (3 - 2 * x);
    return amount > 0 ? x + (s - x) * amount * 1.3 : 0.5 + (x - 0.5) * (1 + amount * 0.6); };

  // r、g、b 已經過第一步（曝光和白平衡），那一步每個色版各走各的，所以外面可以先查好表。
  function rest(r, gg, b, out, at) {
    const y = r * 0.2126 + gg * 0.7152 + b * 0.0722;
    const low = Math.max(0, 1 - y) ** 2 * smooth(0, 0.18, y), high = Math.min(1, y) ** 2 * (1 - smooth(0.82, 1, y));
    const shift = g.shadows / 100 * 0.45 * low + g.highlights / 100 * 0.45 * high;
    if (shift) { const k = Math.max(0, y + shift) / Math.max(y, 0.0001); r *= k; gg *= k; b *= k; }
    if (amount) { r = contrast(r); gg = contrast(gg); b = contrast(b); }
    r = look(R, look(all, r)); gg = look(G, look(all, gg)); b = look(B, look(all, b));
    if (coloring) {
      const x = linear(r), v = linear(gg), z = linear(b);
      const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * v + 0.0514459929 * z);
      const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * v + 0.1073969566 * z);
      const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * v + 0.6299787005 * z);
      let L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
      let A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, C = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
      let chroma = Math.sqrt(A * A + C * C), hue = Math.atan2(C, A) * 180 / Math.PI; if (hue < 0) hue += 360;
      let turn = 0, strength = 0, lift = 0;
      if (active.length) {
        const certain = smooth(0.01, 0.06, chroma);
        for (const [i, value] of active) { const w = share(i, hue) * certain; turn += value[0] * 0.3 * w; strength += value[1] / 100 * w; lift += value[2] / 100 * 0.16 * w; }
      }
      const muted = 1 - smooth(0.04, 0.2, chroma);
      chroma *= Math.max(0, 1 + strength) * Math.max(0, 1 + g.saturation / 100) * Math.max(0, 1 + g.vibrance / 100 * muted);
      hue = (hue + turn) * Math.PI / 180;
      L = clamp(L + lift * Math.min(1, chroma * 8), 0, 1); A = Math.cos(hue) * chroma; C = Math.sin(hue) * chroma;
      const bright = smooth(0.25, 0.85, L), room = smooth(0, 0.15, L) * (1 - smooth(0.93, 1, L));
      A += (dark[0] * (1 - bright) + pale[0] * bright) * room; C += (dark[1] * (1 - bright) + pale[1] * bright) * room;
      const p = (L + 0.3963377774 * A + 0.2158037573 * C) ** 3, q = (L - 0.1055613458 * A - 0.0638541728 * C) ** 3;
      const u = (L - 0.0894841775 * A - 1.2914855480 * C) ** 3;
      r = encoded(Math.max(4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * u, 0));
      gg = encoded(Math.max(-1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * u, 0));
      b = encoded(Math.max(-0.0041960863 * p - 0.7034186147 * q + 1.7076147010 * u, 0));
    }
    if (floor) { const k = 1 - floor * 1.15; r = r * k + floor; gg = gg * k + floor; b = b * k + floor; }
    out[at] = clamp(r, 0, 1); out[at + 1] = clamp(gg, 0, 1); out[at + 2] = clamp(b, 0, 1);
  }
  return { first, rest };
}

/** 整張色彩表，RGBA，紅色走得最快。 */
export function cube(g, n = SIZE) {
  const out = new Float32Array(n * n * n * 4).fill(1), { first, rest } = grader(g), top = n - 1;
  const lit = [0, 1, 2].map(c => Float64Array.from({ length: n }, (_, i) => first(i / top, c)));
  for (let b = 0, at = 0; b < n; b++) for (let gg = 0; gg < n; gg++) for (let r = 0; r < n; r++, at += 4)
    rest(lit[0][r], lit[1][gg], lit[2][b], out, at);
  return out;
}

/** 一個顏色調過以後的樣子，0…1。 */
export function graded(g, [r, gg, b]) {
  const { first, rest } = grader(g), out = [0, 0, 0];
  rest(first(r, 0), first(gg, 1), first(b, 2), out, 0);
  return out;
}
