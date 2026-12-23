// 用 WebGL 沖照片：一張底圖加一張色彩表。底圖是引擎沖好的（底子、顯影、質感），色彩表在 grade.js 現算。
import { cube, SIZE } from './grade.js';

const VERTEX = `#version 300 es
uniform vec4 box; out vec2 at;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); at = p; vec2 q = (box.xy + p * box.zw) * 2.0 - 1.0; gl_Position = vec4(q.x, -q.y, 0, 1); }`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 at; out vec4 color;
uniform sampler2D aPhoto, bPhoto; uniform sampler3D aCube, bCube;
uniform float aSize, bSize, fade, seen; uniform vec2 aFit, bFit, span; uniform vec3 front, paper;
vec3 made(sampler2D photo, sampler3D cube, float n, vec2 fit) {
  vec3 c = texture(photo, (at - 0.5) * fit + 0.5).rgb;
  return texture(cube, (c * (n - 1.0) + 0.5) / n).rgb;
}
void main() {
  // front：貓走到哪、走向哪邊、邊緣多寬。走過的地方是新的那款。
  float x = span.x + at.x * span.y, edge = sin(at.y * 9.0 + span.x) * 0.3 + sin(at.y * 23.0) * 0.12;
  float m = max(fade, clamp((front.x - x) * front.y / front.z + 0.5 + edge, 0.0, 1.0));
  vec3 a = m < 1.0 ? made(aPhoto, aCube, aSize, aFit) : vec3(0), b = m > 0.0 ? made(bPhoto, bCube, bSize, bFit) : vec3(0);
  color = vec4(mix(paper, mix(a, b, smoothstep(0.0, 1.0, m)), seen), 1);
}`;

export class Darkroom {
  /** 沒有 WebGL2 時回傳 null，頁面就留著原本的圖。 */
  static open(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    try { return new Darkroom(canvas, gl); } catch (error) { console.warn(error); return null; }
  }

  constructor(canvas, gl) {
    this.canvas = canvas; this.gl = gl; this.photos = new Map(); this.cubes = new Map(); this.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.start(); this.onrestore?.(); });
    this.start();
  }

  start() {
    const gl = this.gl, program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type); gl.shaderSource(shader, text); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program); gl.bindVertexArray(gl.createVertexArray());
    this.u = new Proxy({}, { get: (kept, name) => kept[name] ??= gl.getUniformLocation(program, name) });
    ['aPhoto', 'bPhoto', 'aCube', 'bCube'].forEach((name, n) => gl.uniform1i(this.u[name], n));
    this.photos.clear(); this.cubes.clear(); this.paper = [1, 1, 1];
  }

  size(width, height) {
    const scale = Math.min(devicePixelRatio || 1, 2), w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.width = width; this.height = height;
  }

  /** 載入一張底圖。同一張只載一次；失敗了下次可以再試。 */
  photo(source) {
    const kept = this.photos.get(source);
    if (kept) return kept.ready;
    const entry = { texture: null }; this.photos.set(source, entry);
    return entry.ready = picture(source).then(image => { entry.texture = this.upload(image); entry.ratio = (image.naturalWidth || image.width) / (image.naturalHeight || image.height); })
      .catch(error => { this.photos.delete(source); throw error; });
  }
  has(source) { return !!this.photos.get(source)?.texture; }
  forget(source) { const kept = this.photos.get(source); if (kept?.texture) this.gl.deleteTexture(kept.texture); this.photos.delete(source); }

  upload(image) {
    const gl = this.gl, texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    return texture;
  }

  /** 一款的色彩表。數字沒變就不重算；拖著滑桿時先用小一點的。 */
  cube(id, grade, quick) {
    const gl = this.gl, key = JSON.stringify(grade), kept = this.cubes.get(id) ?? {}, n = quick ? 17 : SIZE;
    if (kept.key === key && kept.n >= n) return kept;
    if (!kept.texture) {
      kept.texture = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, kept.texture);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, side, gl.CLAMP_TO_EDGE);
      for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, f, gl.LINEAR);
    }
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, kept.texture);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, n, n, n, 0, gl.RGBA, gl.FLOAT, cube(grade, n));
    kept.key = key; kept.n = n; this.cubes.set(id, kept);
    return kept;
  }

  clear(paper) {
    const gl = this.gl; this.paper = paper;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(...paper, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** 畫一張。a 是原本那款，b 是換上的那款，各是 {photo, cube}；box 是在頁面上的位置。 */
  draw({ box, a, b, fade = 1, front = [0, 1, 1], seen = 1, contain = false }) {
    const gl = this.gl, u = this.u, A = this.photos.get(a.photo), B = this.photos.get(b.photo);
    if (this.lost || !(A?.texture || B?.texture)) return false;
    const one = A?.texture ? A : B, two = B?.texture ? B : A, shape = box.w / box.h;
    // 照片填滿格子，多的裁掉。
    const fit = ratio => contain ? [1, 1] : ratio > shape ? [shape / ratio, 1] : [1, ratio / shape];
    [[one.texture, 0], [two.texture, 1]].forEach(([texture, n]) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, texture); });
    [[a.cube, 2], [b.cube, 3]].forEach(([made, n]) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_3D, made.texture); });
    gl.uniform4f(u.box, box.x / this.width, box.y / this.height, box.w / this.width, box.h / this.height);
    gl.uniform2f(u.aFit, ...fit(one.ratio)); gl.uniform2f(u.bFit, ...fit(two.ratio)); gl.uniform1f(u.aSize, a.cube.n); gl.uniform1f(u.bSize, b.cube.n);
    gl.uniform2f(u.span, box.x, box.w); gl.uniform3f(u.front, ...front); gl.uniform3f(u.paper, ...this.paper);
    gl.uniform1f(u.fade, B?.texture ? fade : 0); gl.uniform1f(u.seen, seen);
    if (!B?.texture) gl.uniform3f(u.front, -1e6, 1, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }
}

/** 圖檔的位址，或已經讀進來的圖。 */
async function picture(source) {
  if (typeof source !== 'string') return source;
  const image = new Image(); image.decoding = 'async'; image.src = source; await image.decode(); return image;
}

/** 頁面的紙色，給 WebGL 用。 */
export function paper(node = document.documentElement) {
  const found = getComputedStyle(node).getPropertyValue('--canvas').trim(), n = parseInt(found.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255);
}
