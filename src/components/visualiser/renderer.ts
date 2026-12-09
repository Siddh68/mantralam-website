// WebGL compositor for the room visualiser.
// For every pixel inside the selected surface it: maps the pixel back onto the user's perspective
// quad (inverse homography), tiles the laminate there, multiplies in the photo's own light and
// shadow, and blends it over the photo with the (feathered) mask.

export type Pt = [number, number];

const VS = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `
precision highp float;
uniform sampler2D uPhoto, uMask, uSwatch, uShade;
uniform vec2 uSize;
uniform mat3 uInv;       // image px -> unit square of the quad
uniform float uTiles, uAspect, uRot, uLight, uMeanLum, uOpacity, uSplit;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 uv = px / uSize;
  vec4 photo = texture2D(uPhoto, uv);
  float m = texture2D(uMask, uv).r * uOpacity;
  if (uv.x < uSplit || m < 0.002) { gl_FragColor = photo; return; }
  vec3 q = uInv * vec3(px, 1.0);
  vec2 st = q.xy / q.z;
  vec2 t = vec2(st.x * uTiles, st.y * uTiles / uAspect);
  float c = cos(uRot), s = sin(uRot);
  t = vec2(c * t.x - s * t.y, s * t.x + c * t.y);
  vec3 tex = texture2D(uSwatch, t).rgb;
  // low-frequency light of the surface only: keeps shadows and fall-off, drops the old pattern
  float lum = texture2D(uShade, uv).r;
  float shade = clamp(lum / max(uMeanLum, 0.02), 0.3, 1.6);
  vec3 col = tex * mix(1.0, shade, uLight);
  gl_FragColor = vec4(mix(photo.rgb, col, m), 1.0);
}`;

/** Homography taking the unit square (0,0),(1,0),(1,1),(0,1) to quad q0..q3 (Heckbert). Row-major. */
function squareToQuad([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: Pt[]): number[] {
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) {
    const den = dx1 * dy2 - dx2 * dy1;
    g = (sx * dy2 - dx2 * sy) / den;
    h = (dx1 * sy - sx * dy1) / den;
  }
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}

function invert3(m: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((v) => v / det);
}

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export interface RenderParams {
  quad: Pt[];
  tiles: number;      // repeats across the quad's width
  rotation: number;   // degrees
  lighting: number;   // 0 = flat colour, 1 = full photo shading
  opacity: number;    // 0 hides the laminate (before view)
  split: number;      // 0..1, left of this shows the original photo
}

export class Renderer {
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private tex: Record<'photo' | 'mask' | 'swatch' | 'shade', WebGLTexture>;
  private meanLum = 0.5;
  w = 0;
  h = 0;

  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL is not available in this browser');
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.prog = prog;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const mk = (unit: number, name: string, wrap: number) => {
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, wrap === gl.MIRRORED_REPEAT ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.uniform1i(gl.getUniformLocation(prog, name), unit);
      return t;
    };
    this.tex = {
      photo: mk(0, 'uPhoto', gl.CLAMP_TO_EDGE),
      mask: mk(1, 'uMask', gl.CLAMP_TO_EDGE),
      swatch: mk(2, 'uSwatch', gl.MIRRORED_REPEAT), // mirrored tiling hides seams in non-tileable photos
      shade: mk(3, 'uShade', gl.CLAMP_TO_EDGE),
    };
  }

  setPhoto(img: HTMLCanvasElement) {
    const gl = this.gl;
    this.w = this.canvas.width = img.width;
    this.h = this.canvas.height = img.height;
    gl.viewport(0, 0, img.width, img.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.photo);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    this.setMask(new Uint8Array(img.width * img.height), null);
  }

  /** mask: 0..255 per pixel at photo size. photo pixels are used to measure the surface's mean light. */
  setMask(mask: Uint8Array, photo: ImageData | null) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.mask);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, this.w, this.h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, mask);
    if (photo) this.buildShade(mask, photo);
  }

  /** Average brightness of the masked surface on a coarse grid (1 cell ≈ 1/40 of the long side),
   *  filled outward into unmasked cells and blurred, so only broad light and shadow remain. */
  private buildShade(mask: Uint8Array, photo: ImageData) {
    const { w, h } = this, cell = Math.max(4, Math.round(Math.max(w, h) / 40));
    const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
    const sum = new Float32Array(gw * gh), cnt = new Float32Array(gw * gh), d = photo.data;
    let tot = 0, n = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const i = y * w + x;
      if (mask[i] < 128) continue;
      const l = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
      const g = Math.floor(y / cell) * gw + Math.floor(x / cell);
      sum[g] += l; cnt[g]++; tot += l; n++;
    }
    this.meanLum = n ? tot / n : 0.5;
    let grid = new Float32Array(gw * gh).map((_, g) => (cnt[g] ? sum[g] / cnt[g] : -1));
    for (let pass = 0; pass < 60 && grid.some((v) => v < 0); pass++) { // grow known cells into empty ones
      const next = grid.slice();
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
        const g = gy * gw + gx;
        if (grid[g] >= 0) continue;
        let s = 0, k = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = gx + dx, yy = gy + dy;
          if (xx >= 0 && yy >= 0 && xx < gw && yy < gh && grid[yy * gw + xx] >= 0) { s += grid[yy * gw + xx]; k++; }
        }
        if (k) next[g] = s / k;
      }
      grid = next;
    }
    const blur = new Uint8Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      let s = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const v = grid[Math.min(gh - 1, Math.max(0, gy + dy)) * gw + Math.min(gw - 1, Math.max(0, gx + dx))];
        s += v < 0 ? this.meanLum : v; k++;
      }
      blur[gy * gw + gx] = Math.round((s / k) * 255);
    }
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.shade);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gw, gh, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, blur);
  }

  /** The middle half of the swatch photo (labels and borders live at the edges), resampled to 512². */
  setSwatch(img: HTMLImageElement) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d')!;
    const w = img.naturalWidth, h = img.naturalHeight;
    x.drawImage(img, w * 0.25, h * 0.25, w * 0.5, h * 0.5, 0, 0, 512, 512);
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.swatch);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  draw(p: RenderParams) {
    const gl = this.gl, u = (n: string) => gl.getUniformLocation(this.prog, n);
    const inv = invert3(squareToQuad(p.quad));
    // GLSL mat3 is column-major
    gl.uniformMatrix3fv(u('uInv'), false, [inv[0], inv[3], inv[6], inv[1], inv[4], inv[7], inv[2], inv[5], inv[8]]);
    const qw = (dist(p.quad[0], p.quad[1]) + dist(p.quad[3], p.quad[2])) / 2;
    const qh = (dist(p.quad[0], p.quad[3]) + dist(p.quad[1], p.quad[2])) / 2;
    gl.uniform2f(u('uSize'), this.w, this.h);
    gl.uniform1f(u('uTiles'), p.tiles);
    gl.uniform1f(u('uAspect'), qw / Math.max(qh, 1));
    gl.uniform1f(u('uRot'), (p.rotation * Math.PI) / 180);
    gl.uniform1f(u('uLight'), p.lighting);
    gl.uniform1f(u('uMeanLum'), this.meanLum);
    gl.uniform1f(u('uOpacity'), p.opacity);
    gl.uniform1f(u('uSplit'), p.split);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

/** Soften a hard 0/255 mask by a few pixels so the laminate edge doesn't look cut out. */
export function feather(mask: Uint8Array, w: number, h: number, r = 2): Uint8Array {
  const tmp = new Float32Array(w * h), out = new Uint8Array(w * h), k = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += mask[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / k;
      acc += mask[y * w + Math.min(w - 1, x + r + 1)] - mask[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / k;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/** Bounding box of the mask as a starting perspective quad (TL, TR, BR, BL). */
export function maskQuad(mask: Uint8Array, w: number, h: number): Pt[] {
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (mask[y * w + x] > 128) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 <= x0) return [[0, 0], [w, 0], [w, h], [0, h]];
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}
