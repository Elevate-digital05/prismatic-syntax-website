/* The prism: light through the studio's own mark, drawn live in WebGL, not an image.
   The logo's shard stands in the hero as a piece of glass. Its top corner is a 62 degree
   wedge, close to a real prism's 60, so the logo truly does split light: a white beam
   crosses above the headline, enters the upper left face and leaves the upper right one as
   a spectrum. Each frame this script bends 16 wavelengths through the two faces with
   Snell's law, using glass whose refractive index falls from violet to red (Cauchy's
   formula, with the dispersion turned up so the fan reads on a screen). The shader then
   only draws those rays, the beam and the glass, in linear light, graded to sRGB at the
   end, so the colours mix to white where the bands overlap at the exit, as they do.
   The 16 fall into four bands, one for each discipline linked under the headline
   (.hero-spec): pointing at a link, or tabbing to it, lights its band and dims the rest.
   The first time it is seen the light switches on: the beam crosses from the left edge, meets
   the glass, and only then does the spectrum open (uOn, timed in ignite below; the headline
   and the coloured rules in studio.css keep time with it). It plays once a visit to the page.
   Press and hold in the hero to pull the four apart (studio.css has the hint and the ring).
   CSS decides where the glass stands: it fills .hero-stage, an empty box that never
   overlaps the words, so the light stays clear of them at every width.
   The canvas covers the whole hero. It builds itself the first time it comes into view,
   only draws while on screen, lowers its resolution on a GPU that can't keep up, and
   leaves the flat logo mark in the stage where WebGL2 is not available. For reduced motion
   it moves at half pace and ignores the pointer rather than freezing, and the hold and the
   links still work because they are the visitor's own action. */
(function () {
  const canvases = document.querySelectorAll('.prism-canvas');
  if (!canvases.length) return;

  const BANDS = 16;

  const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSplit;
uniform float uPx;
uniform vec2 uC;
uniform float uH;
uniform vec2 uV[4];
uniform float uRot;
uniform vec2 uE;
uniform vec2 uIn;
uniform float uSpread;
uniform vec3 uOn;
uniform float uReach;
uniform vec4 uBand[16];
uniform vec3 uCol[16];
uniform vec3 uBlue;
uniform vec3 uSky;
out vec4 outColor;

// the logo mark's outline: its four corners, clockwise from the top
float sdMark(vec2 p) {
  float d = dot(p - uV[0], p - uV[0]), s = 1.0;
  for (int i = 0, j = 3; i < 4; j = i, i++) {
    vec2 e = uV[j] - uV[i], w = p - uV[i];
    vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= uV[i].y, p.y < uV[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}
float side(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
// distance from p to the half-line starting at a along unit d, and how far along it p is
vec2 ray(vec2 p, vec2 a, vec2 d) {
  vec2 q = p - a;
  float t = dot(q, d);
  return vec2(t < 0.0 ? length(q) : abs(q.x * d.y - q.y * d.x), t);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float sq(float x) { return x * x; }

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y) * 2.0;
  float c = cos(uRot), s = sin(uRot);
  vec2 q = mat2(c, -s, s, c) * (p - uC);
  float d = sdMark(q);
  float px = uPx;
  float w0 = max(0.0045, 1.1 * px);
  float outside = smoothstep(-px, px, d);
  float inside = 1.0 - outside;
  vec3 col = vec3(0.0);

  // the white beam, from the left edge to the first face, with dust drifting in it
  vec2 bi = ray(p, uE, -uIn);
  // how far the head of the beam still is from the glass; everything behind it is lit
  float lead = uReach * (1.0 - uOn.x) - 0.06 * uOn.x;
  float lit0 = mix(smoothstep(lead - 0.03, lead + 0.03, bi.y), 1.0, smoothstep(0.85, 1.0, uOn.x));
  float dust = 0.6 + 0.8 * noise(vec2(bi.y * 9.0 + uTime * 0.25, bi.x * 70.0));
  col += vec3(1.0) * (1.3 * exp(-sq(bi.x / w0)) + 0.10 * dust * exp(-bi.x / (w0 * 5.0)) ) * outside * lit0;
  // the haze gathers well behind the head, so it never shows an edge
  col += vec3(1.0) * 0.006 * exp(-bi.x * 4.0) * outside * mix(smoothstep(lead, lead + 1.3, bi.y), 1.0, uOn.x * uOn.x);
  col += vec3(0.8, 0.9, 1.0) * exp(-(sq(bi.y - lead) + sq(bi.x * 3.0)) / 0.004) * 0.9 * outside * (1.0 - smoothstep(0.92, 1.0, uOn.x)) * step(0.001, uOn.x);

  // the 16 wavelengths: inside the glass from the entry point to the far face, then out
  vec3 fan = vec3(0.0), inner = vec3(0.0);
  float far = uOn.z >= 1.0 ? 99.0 : uOn.z * 3.6;
  for (int i = 0; i < 16; i++) {
    vec4 b = uBand[i];
    if (dot(b.zw, b.zw) < 0.5) continue;
    vec2 o = ray(p, b.xy, b.zw);
    float along = max(o.y, 0.0);
    float w = w0 * 0.9 + along * uSpread * 1.15;
    // the light spreads, so it dims, but the eye forgives it: brighten by part of the spread
    float gain = pow(min(1.0 + along * uSpread * 15.0 / w0, 16.0), 0.85) / 16.0;
    float g = exp(-sq(o.x / w)) * step(0.0, o.y) + 0.025 * exp(-o.x / (w * 2.5));
    g *= 1.0 - smoothstep(far * 0.7, far + 0.001, along);
    fan += uCol[i] * g * gain / (1.0 + along * 0.12);
    float si = sdSeg(p, uE, b.xy);
    inner += uCol[i] * (0.9 * exp(-sq(si / w0)) + 0.1 * exp(-si / (w0 * 4.0)));
  }
  col += fan * outside * (1.0 + 0.35 * uSplit);
  col += inner * (0.7 / 16.0) * inside * uOn.y;

  // the glass: the mark's four facets, two of them blue as in the logo, a thin rim lit from
  // the beam's side, the creases between the facets, and a glint on each corner
  float blueFacet = step(side(uV[0], q), 0.0) * step(0.0, side(uV[1], q)) + step(side(uV[2], q), 0.0) * step(0.0, side(uV[3], q));
  float shade = 0.6 + 0.4 * q.y / uH;
  col += mix(vec3(0.020, 0.022, 0.028), uBlue * 0.26, clamp(blueFacet, 0.0, 1.0)) * inside * shade * (0.45 + 0.55 * uOn.y);
  float rim = exp(-abs(d) / (1.4 * px + 0.0015));
  float lit = 0.35 + 0.65 * max(0.0, dot(normalize(q + vec2(0.0, 1e-4)), vec2(-0.6, 0.8)));
  col += mix(uSky, vec3(1.0), 0.65) * rim * 0.5 * lit * (0.4 + 0.6 * uOn.y);
  float crease = min(sdSeg(q, uV[0], uV[2]), sdSeg(q, uV[1], uV[3]));
  col += vec3(0.7, 0.8, 1.0) * exp(-crease / (1.4 * px + 0.001)) * 0.10 * inside;
  float glint = 0.0;
  for (int i = 0; i < 4; i++) glint += exp(-dot(q - uV[i], q - uV[i]) / 0.00006);
  col += vec3(0.85, 0.92, 1.0) * glint * 0.4;

  // a soft glow where the light enters and leaves the glass, and a blue haze around it
  col += vec3(1.0) * 0.5 * exp(-dot(p - uE, p - uE) / sq(w0 * 3.5)) * uOn.y;
  vec2 xm = uBand[8].xy;
  col += vec3(1.0) * 0.35 * exp(-dot(p - xm, p - xm) / sq(w0 * 4.0)) * step(0.5, dot(uBand[8].zw, uBand[8].zw)) * uOn.y;
  col += uBlue * 0.012 * exp(-dot(q, q) / sq(uH * 1.1));

  col = 1.0 - exp(-col * 1.15);
  col = pow(col, vec3(1.0 / 2.2));
  outColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;

  // CIE 1931 colour matching (Wyman, Sloan and Shirley's fit) to linear sRGB, so each
  // band is the colour of its wavelength; the 16 are then balanced to add up to white.
  const lobe = function (l, m, a, b) { const t = (l - m) / (l < m ? a : b); return Math.exp(-0.5 * t * t); };
  const wavelengthRGB = function (l) {
    const X = 1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2);
    const Y = 0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1);
    const Z = 1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8);
    return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.2040 * Y + 1.0570 * Z]
      .map(function (v) { return Math.max(0, v); });
  };
  const LAMBDA = [], COLOURS = new Float32Array(BANDS * 3);
  (function () {
    const sum = [0, 0, 0], raw = [];
    for (let i = 0; i < BANDS; i++) {
      LAMBDA.push(405 + 290 * i / (BANDS - 1));
      raw.push(wavelengthRGB(LAMBDA[i]));
      for (let j = 0; j < 3; j++) sum[j] += raw[i][j];
    }
    for (let i = 0; i < BANDS; i++) for (let j = 0; j < 3; j++) COLOURS[i * 3 + j] = raw[i][j] * BANDS / sum[j];
  })();

  // Snell's law at a surface; null when the light is turned back inside (total internal reflection)
  const refract = function (I, N, eta) {
    const ni = N[0] * I[0] + N[1] * I[1];
    const k = 1 - eta * eta * (1 - ni * ni);
    if (k < 0) return null;
    const m = eta * ni + Math.sqrt(k);
    return [eta * I[0] - m * N[0], eta * I[1] - m * N[1]];
  };
  // Crown glass is about 1.52 with a Cauchy term of 0.0042 µm²; boost scales that term.
  const index = function (nm, boost) { const l = nm / 1000; return 1.52 + 0.0042 * boost * (1 / (l * l) - 1 / 0.3025); };

  // The mark's corners from brand/mark.svg, clockwise from the top, about its centre and
  // in units of half its height.
  const MARK = [[0.25, 1], [0.6317, 0], [-0.25, -1], [-0.6317, 0]];
  // The four bands, red first, as .hero-spec lists them: Brand, Digital, Content, Growth.
  const bandOf = function (i) { return i > 11 ? 0 : i > 7 ? 1 : i > 4 ? 2 : 3; };

  // Where the light goes, in the shader's units (the short side of the canvas spans 2).
  // centre, half height h, turn, entry point along the first face (0 left corner .. 1 top),
  // incoming angle in radians, how much the dispersion is turned up, and how far apart
  // the four bands are pulled.
  const trace = function (C, h, rot, f, angIn, boost, apart, out) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const at = function (v) { return [C[0] + h * (c * v[0] - s * v[1]), C[1] + h * (s * v[0] + c * v[1])]; };
    const T = at(MARK[0]), R = at(MARK[1]), L = at(MARK[3]);
    // the outward normal of a face, given with the glass on its right
    const normal = function (a, b) { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [-y / l, x / l]; };
    const nL = normal(L, T), nR = normal(T, R);
    const E = [L[0] + (T[0] - L[0]) * f, L[1] + (T[1] - L[1]) * f];
    const din = [Math.cos(angIn), Math.sin(angIn)];
    out.E = E; out.din = din;
    const face = [T[0] - R[0], T[1] - R[1]], faceLen2 = face[0] * face[0] + face[1] * face[1];
    let first = null, last = null, lit = 0, a0 = 0, a1 = 0;
    for (let i = 0; i < BANDS; i++) {
      const n = index(LAMBDA[i], boost);
      out.bands[i * 4] = out.bands[i * 4 + 1] = out.bands[i * 4 + 2] = out.bands[i * 4 + 3] = 0;
      const d1 = refract(din, nL, 1 / n);
      if (!d1) continue;
      const den = d1[0] * nR[0] + d1[1] * nR[1];
      if (den <= 1e-6) continue;
      const t = ((R[0] - E[0]) * nR[0] + (R[1] - E[1]) * nR[1]) / den;
      const X = [E[0] + d1[0] * t, E[1] + d1[1] * t];
      const u = ((X[0] - R[0]) * face[0] + (X[1] - R[1]) * face[1]) / faceLen2;
      if (u < 0 || u > 1) continue; // this colour misses the far face
      const d2 = refract(d1, [-nR[0], -nR[1]], n);
      if (!d2) continue;
      const a = Math.atan2(d2[1], d2[0]);
      if (first === null) { first = i; a0 = a; }
      last = i; a1 = a; lit++;
      const pulled = a + (1.5 - bandOf(i)) * apart;
      out.bands.set([X[0], X[1], Math.cos(pulled), Math.sin(pulled)], i * 4);
    }
    // the angle between neighbouring colours, which sets how wide each one grows
    out.spread = lit > 1 ? Math.abs(a1 - a0) / (last - first) : 0;
    return out;
  };

  // the tokens straight from theme.css, turned into linear light for the shader
  const css = getComputedStyle(document.documentElement);
  const token = function (name) {
    const hex = css.getPropertyValue(name).trim().replace('#', '');
    const n = parseInt(hex.length === 3 ? hex.replace(/./g, '$&$&') : hex, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return Math.pow(v / 255, 2.2); });
  };
  const BLUE = token('--blue'), SKY = token('--blue-light');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 760px)');
  const start = performance.now();

  const build = function (canvas, offset) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
    if (!gl) { canvas.hidden = true; return null; }
    const shader = function (type, source) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    let program;
    try {
      program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    } catch (err) {
      canvas.hidden = true;
      return null;
    }
    gl.useProgram(program);

    // one triangle over the whole canvas; the fragment shader does the rest
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const u = name => gl.getUniformLocation(program, name);
    const loc = {
      res: u('uRes'), time: u('uTime'), split: u('uSplit'), px: u('uPx'), c: u('uC'), h: u('uH'), v: u('uV'), rot: u('uRot'), col: u('uCol'),
      e: u('uE'), dIn: u('uIn'), spread: u('uSpread'), on: u('uOn'), reach: u('uReach'), band: u('uBand')
    };
    gl.uniform3fv(u('uBlue'), BLUE);
    gl.uniform3fv(u('uSky'), SKY);
    gl.clearColor(0, 0, 0, 0);
    const light = { bands: new Float32Array(BANDS * 4) };

    // the pointer turns the prism and lifts or drops the beam, in -1..1 across the hero
    // Events only note where the pointer is; the hero's box is read once a frame in the
    // render below. Reading it on every event cost a layout each time, and a 1000 Hz mouse
    // on Windows sends that many events a second.
    const tilt = { x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0, on: false };
    const hero = canvas.closest('.hero');
    if (hero && !reduced) {
      hero.addEventListener('pointermove', function (e) { tilt.px = e.clientX; tilt.py = e.clientY; tilt.on = true; }, { passive: true });
      hero.addEventListener('pointerleave', function () { tilt.on = false; tilt.tx = 0; tilt.ty = 0; });
    }
    // The glass fills .hero-stage. Its box is measured against the hero when either changes
    // size, never per frame.
    const stage = hero && hero.querySelector('.hero-stage');
    const box = { x: 0, y: 0, h: 0 };
    const measure = function () {
      const a = hero.getBoundingClientRect(), b = stage.getBoundingClientRect();
      box.x = (b.left + b.width / 2) - (a.left + a.width / 2);
      box.y = (b.top + b.height / 2) - (a.top + a.height / 2);
      box.h = Math.min(b.height, b.width / 0.7) / 2;
    };
    if (stage) { const ro = new ResizeObserver(measure); ro.observe(hero); ro.observe(stage); measure(); }

    // Pointing at a discipline, or tabbing to it, lights its band and dims the others.
    const glow = [1, 1, 1, 1], tint = new Float32Array(COLOURS);
    let lead = -1, tinted = false;
    if (hero) hero.querySelectorAll('.hero-spec a').forEach(function (a, i) {
      const on = function () { lead = i; }, off = function () { if (lead === i) lead = -1; };
      a.addEventListener('pointerenter', on); a.addEventListener('focus', on);
      a.addEventListener('pointerleave', off); a.addEventListener('blur', off);
    });

    // Press and hold anywhere in the hero that isn't a control and the four bands part;
    // let go and they close up again.
    const split = { v: 0, target: 0, shown: -1 };
    const ring = hero && hero.querySelector('.hold-ring');
    if (hero) {
      const release = function () { split.target = 0; hero.classList.remove('is-holding'); };
      hero.addEventListener('pointerdown', function (e) {
        if (e.button > 0 || e.target.closest('a, .hero-spec, button, input, textarea, select, label, summary')) return;
        // with a mouse, a press that moves would start selecting the headline or dragging it,
        // which on Windows swaps the cursor for the text or no-entry one mid-hold
        if (e.pointerType === 'mouse') e.preventDefault();
        split.target = 1;
        hero.classList.add('is-holding');
      });
      hero.addEventListener('dragstart', function (e) { e.preventDefault(); });
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      hero.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') release(); });
      // a long press on a phone would otherwise open the text menu
      hero.addEventListener('contextmenu', function (e) { if (split.target) e.preventDefault(); });
    }

    // ponytail: quality only ever steps down; a GPU that struggled once keeps the lighter load
    let quality = 1, slow = 0, last = 0, prev = 0;

    // The light switching on, in seconds from the first frame anyone could see: the beam
    // crosses, the glass takes it, the spectrum opens. Reduced motion starts fully lit.
    let lit = 0;
    const span = function (t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); };
    const ignite = function (now) {
      if (reduced) return [1, 1, 1];
      if (!lit) lit = now;
      const t = (now - lit) / 1000;
      const beam = span(t, 0.05, 0.6), fan = span(t, 0.6, 1.5);
      return [1 - Math.pow(1 - beam, 1.6), span(t, 0.55, 0.72), fan < 1 ? 1 - Math.pow(1 - fan, 4) : 1];
    };
    return function (now, visible) {
      // frames slower than ~40fps, once the page has finished loading, count against the GPU
      if (last && now - start > 2000) slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && quality > 0.4) { quality = Math.max(0.4, quality * 0.75); slow = 0; }
      last = visible ? now : 0;
      const t = (now - start) / 1000 * (reduced ? 0.5 : 1) + offset;
      // as sharp as the screen, within a budget of about 1.1 million pixels
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((phone.matches ? 0.75e6 : 1.1e6) / (cw * ch || 1))) * quality;
      const w = Math.round(cw * scale), h = Math.round(ch * scale);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }

      if (tilt.on) {
        const hr = hero.getBoundingClientRect();
        tilt.tx = Math.max(-1, Math.min(1, ((tilt.px - hr.left) / hr.width - 0.5) * 2));
        tilt.ty = Math.max(-1, Math.min(1, -((tilt.py - hr.top) / hr.height - 0.5) * 2));
      }
      // eased in a set time, so a 144 Hz screen and a 60 Hz one turn the prism alike
      const dt = Math.min(now - (prev || now - 16.7), 64);
      prev = now;
      const ke = 1 - Math.pow(0.94, dt / 16.7);
      tilt.x += (tilt.tx - tilt.x) * ke;
      tilt.y += (tilt.ty - tilt.y) * ke;
      // widens slowly while held, springs back faster on release
      split.v += (split.target - split.v) * (1 - Math.pow(split.target > split.v ? 0.965 : 0.93, dt / 16.7));
      if (split.v < 0.001) split.v = 0;
      const sm = split.v * split.v * (3 - 2 * split.v);
      if (ring && Math.abs(split.v - split.shown) > 0.004) {
        split.shown = split.v;
        ring.style.setProperty('--hold', split.v.toFixed(3));
        // not .is-split: theme.css blurs any .is-split that has not sharpened in yet
        hero.classList.toggle('is-apart', split.v > 0.6);
      }

      // The stage's box, in shader units. The canvas bleeds past the hero evenly, so its
      // centre is the hero's centre.
      const unit = Math.min(cw, ch) / 2;
      const half = box.h / unit;
      const C = [box.x / unit, -box.y / unit];
      // leaning a little, so the beam that crosses above the headline runs level
      const rot = -0.14 - tilt.x * 0.05 + 0.02 * Math.sin(t * 0.25);
      trace(C, half, rot, 0.52 + 0.08 * tilt.y, 0.01 + 0.02 * tilt.y, 6 + 2 * sm, 0.12 * sm, light);

      let moved = !tinted;
      for (let g = 0; g < 4; g++) {
        const to = lead < 0 ? 1 : lead === g ? 1.7 : 0.012;
        if (Math.abs(to - glow[g]) > 0.002) { glow[g] += (to - glow[g]) * (1 - Math.pow(0.88, dt / 16.7)); moved = true; }
      }
      if (moved) {
        tinted = true;
        for (let i = 0; i < BANDS * 3; i++) tint[i] = COLOURS[i] * glow[bandOf(Math.floor(i / 3))];
        gl.uniform3fv(loc.col, tint);
      }

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, w, h);
      gl.uniform1f(loc.time, t);
      gl.uniform1f(loc.split, sm);
      gl.uniform1f(loc.px, 2 / Math.min(w, h));
      gl.uniform2f(loc.c, C[0], C[1]);
      gl.uniform1f(loc.h, half);
      gl.uniform2fv(loc.v, MARK.flatMap(function (v) { return [v[0] * half, v[1] * half]; }));
      gl.uniform1f(loc.rot, rot);
      gl.uniform2f(loc.e, light.E[0], light.E[1]);
      gl.uniform2f(loc.dIn, light.din[0], light.din[1]);
      gl.uniform1f(loc.spread, light.spread);
      gl.uniform3fv(loc.on, ignite(now));
      gl.uniform1f(loc.reach, light.E[0] + cw / 2 / unit);
      gl.uniform4fv(loc.band, light.bands);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add('is-drawn');
    };
  };

  canvases.forEach(function (canvas, i) {
    let render = null, built = false, visible = false, frame = 0;
    const draw = function (now) {
      frame = 0;
      if (render) render(now, visible);
      if (visible) frame = requestAnimationFrame(draw);
    };
    const kick = function () { if (!frame && render) frame = requestAnimationFrame(draw); };
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      // nothing is built until it is first needed
      if (visible && !built) { built = true; render = build(canvas, i * 37); }
      if (visible) kick();
    }, { rootMargin: '200px' }).observe(canvas);
    // the first frame can come before layout has sized the canvas; start again once it has
    new ResizeObserver(kick).observe(canvas);
  });
})();
