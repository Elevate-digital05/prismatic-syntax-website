/* The prism: light through glass, drawn live in WebGL, not an image.
   A clear glass prism sits in the middle of the hero. A white beam crosses the whole
   screen from the left edge, enters the glass and leaves the far face split into a
   spectrum that runs on to the right edge, which is the name of the studio in one picture.
   It is worked out like real light, not drawn as a shape: each frame this script bends 16
   wavelengths through the two faces with Snell's law, using glass whose refractive index
   falls from violet to red (Cauchy's formula, with the dispersion turned up so the fan
   reads on a screen). The shader then only draws those 16 rays, the white beam, a faint
   reflection off the first face and the glass, all in linear light and graded to sRGB at
   the end, so the colours mix to white where the bands overlap at the exit, as they do.
   The canvas covers the whole hero (studio.css); the old square box cut the beam off.
   It replaced the ray-traced liquid glass on Dec 17, 2026 (that version is in git
   history, and in lab/ on the 3d-lab branch).
   The pointer turns the prism, which changes the angles and so the fan, and moves the
   beam. Press and hold in the hero to spread the spectrum wider (studio.css has the hint
   and the ring). It builds itself the first time it comes into view, only draws while
   on screen, lowers its resolution on a GPU that can't keep up, and leaves just the CSS
   glow behind where WebGL2 is not available. For reduced motion it moves at half pace
   and ignores the pointer rather than freezing, and the hold still works because it is
   the visitor's own action. */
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
uniform float uR;
uniform float uRot;
uniform vec2 uE;
uniform vec2 uIn;
uniform vec2 uRefl;
uniform float uSpread;
uniform vec4 uBand[16];
uniform vec3 uCol[16];
uniform vec3 uBlue;
uniform vec3 uSky;
out vec4 outColor;

float sdTri(vec2 p, float r) {
  const float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}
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
  float d = sdTri(q, uR);
  float px = uPx;
  float w0 = max(0.0045, 1.1 * px);
  float outside = smoothstep(-px, px, d);
  float inside = 1.0 - outside;
  vec3 col = vec3(0.0);

  // the white beam, from the left edge to the first face, with dust drifting in it
  vec2 bi = ray(p, uE, -uIn);
  float dust = 0.6 + 0.8 * noise(vec2(bi.y * 9.0 + uTime * 0.25, bi.x * 70.0));
  col += vec3(1.0) * (1.3 * exp(-sq(bi.x / w0)) + 0.10 * dust * exp(-bi.x / (w0 * 5.0)) + 0.006 * exp(-bi.x * 4.0)) * outside;

  // about four percent bounces off the first face
  vec2 br = ray(p, uE, uRefl);
  col += vec3(0.9, 0.95, 1.0) * (0.05 * exp(-sq(br.x / w0)) + 0.006 * exp(-br.x / (w0 * 5.0))) * step(0.0, br.y) * outside;

  // the 16 wavelengths: inside the glass from the entry point to the far face, then out
  vec3 fan = vec3(0.0), inner = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    vec4 b = uBand[i];
    if (dot(b.zw, b.zw) < 0.5) continue;
    vec2 o = ray(p, b.xy, b.zw);
    float along = max(o.y, 0.0);
    float w = w0 * 0.9 + along * uSpread * 1.15;
    // the light spreads, so it dims, but the eye forgives it: brighten by part of the spread
    float gain = pow(min(1.0 + along * uSpread * 15.0 / w0, 16.0), 0.85) / 16.0;
    float g = exp(-sq(o.x / w)) * step(0.0, o.y) + 0.025 * exp(-o.x / (w * 2.5));
    fan += uCol[i] * g * gain / (1.0 + along * 0.12);
    float si = sdSeg(p, uE, b.xy);
    inner += uCol[i] * (0.9 * exp(-sq(si / w0)) + 0.1 * exp(-si / (w0 * 4.0)));
  }
  col += fan * outside * (1.0 + 0.35 * uSplit);
  col += inner * (0.7 / 16.0) * inside;

  // the glass: a faint body, a thin rim lit from the beam's side, a bevel line, corner glints
  col += mix(uSky, vec3(1.0), 0.5) * inside * (0.0015 + 0.004 * smoothstep(0.0, 1.0, 0.5 - q.x / uR * 0.35 + q.y / uR * 0.35));
  float rim = exp(-abs(d) / (1.4 * px + 0.0015));
  float lit = 0.35 + 0.65 * max(0.0, dot(normalize(q + vec2(0.0, 1e-4)), vec2(-0.6, 0.8)));
  col += mix(uSky, vec3(1.0), 0.65) * rim * 0.5 * lit;
  col += vec3(0.7, 0.8, 1.0) * exp(-abs(d + 0.016) / (1.4 * px + 0.0015)) * 0.05 * inside;
  vec2 vt = vec2(0.0, 2.0 * uR / 1.7320508), vl = vec2(-uR, -uR / 1.7320508), vr = vec2(uR, -uR / 1.7320508);
  float glint = exp(-dot(q - vt, q - vt) / 0.00008) + exp(-dot(q - vl, q - vl) / 0.00008) + exp(-dot(q - vr, q - vr) / 0.00008);
  col += vec3(0.85, 0.92, 1.0) * glint * 0.4;

  // a soft glow where the light enters and leaves the glass, and a blue haze around it
  col += vec3(1.0) * 0.5 * exp(-dot(p - uE, p - uE) / sq(w0 * 3.5));
  vec2 xm = uBand[8].xy;
  col += vec3(1.0) * 0.35 * exp(-dot(p - xm, p - xm) / sq(w0 * 4.0)) * step(0.5, dot(uBand[8].zw, uBand[8].zw));
  col += uBlue * 0.012 * exp(-dot(q, q) / sq(uR * 1.6));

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

  // Where the light goes, in the shader's units (the short side of the canvas spans 2).
  // centre, half side r, turn, entry point along the first face (0 base .. 1 apex),
  // incoming angle in radians, and how much the dispersion is turned up.
  const trace = function (C, r, rot, f, angIn, boost, out) {
    const c = Math.cos(rot), s = Math.sin(rot), k = Math.sqrt(3);
    const at = function (x, y) { return [C[0] + c * x - s * y, C[1] + s * x + c * y]; };
    const T = at(0, 2 * r / k), BL = at(-r, -r / k), BR = at(r, -r / k);
    const nL = [c * -k / 2 - s * 0.5, s * -k / 2 + c * 0.5], nR = [c * k / 2 - s * 0.5, s * k / 2 + c * 0.5];
    const E = [BL[0] + (T[0] - BL[0]) * f, BL[1] + (T[1] - BL[1]) * f];
    const din = [Math.cos(angIn), Math.sin(angIn)];
    const dn = din[0] * nL[0] + din[1] * nL[1];
    out.E = E; out.din = din; out.refl = [din[0] - 2 * dn * nL[0], din[1] - 2 * dn * nL[1]];
    const face = [T[0] - BR[0], T[1] - BR[1]], faceLen2 = face[0] * face[0] + face[1] * face[1];
    let first = null, last = null, lit = 0;
    for (let i = 0; i < BANDS; i++) {
      const n = index(LAMBDA[i], boost);
      out.bands[i * 4] = out.bands[i * 4 + 1] = out.bands[i * 4 + 2] = out.bands[i * 4 + 3] = 0;
      const d1 = refract(din, nL, 1 / n);
      if (!d1) continue;
      const den = d1[0] * nR[0] + d1[1] * nR[1];
      if (den <= 1e-6) continue;
      const t = ((BR[0] - E[0]) * nR[0] + (BR[1] - E[1]) * nR[1]) / den;
      const X = [E[0] + d1[0] * t, E[1] + d1[1] * t];
      const u = ((X[0] - BR[0]) * face[0] + (X[1] - BR[1]) * face[1]) / faceLen2;
      if (u < 0 || u > 1) continue; // this colour hits the base instead
      const d2 = refract(d1, [-nR[0], -nR[1]], n);
      if (!d2) continue;
      const len = Math.hypot(d2[0], d2[1]);
      out.bands.set([X[0], X[1], d2[0] / len, d2[1] / len], i * 4);
      if (first === null) first = i;
      last = i; lit++;
    }
    // the angle between neighbouring colours, which sets how wide each band grows
    out.spread = 0;
    if (lit > 1) {
      const a = out.bands, i = first * 4, j = last * 4;
      out.spread = Math.acos(Math.min(1, a[i + 2] * a[j + 2] + a[i + 3] * a[j + 3])) / (last - first);
    }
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
  const narrow = matchMedia('(max-width: 1080px)'), phone = matchMedia('(max-width: 760px)');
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
      res: u('uRes'), time: u('uTime'), split: u('uSplit'), px: u('uPx'), c: u('uC'), r: u('uR'), rot: u('uRot'),
      e: u('uE'), dIn: u('uIn'), refl: u('uRefl'), spread: u('uSpread'), band: u('uBand')
    };
    gl.uniform3fv(u('uCol'), COLOURS);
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
    // Press and hold anywhere in the hero that isn't a control and the spectrum widens;
    // let go and it narrows again.
    const split = { v: 0, target: 0, shown: -1 };
    const ring = hero && hero.querySelector('.hold-ring');
    if (hero) {
      const release = function () { split.target = 0; hero.classList.remove('is-holding'); };
      hero.addEventListener('pointerdown', function (e) {
        if (e.button > 0 || e.target.closest('a, button, input, textarea, select, label, summary')) return;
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

      // Size and place the prism in CSS pixels, as the old square box did, then in shader
      // units. The canvas bleeds past the hero, so its centre is the hero's centre.
      const vw = window.innerWidth, vh = hero ? hero.clientHeight : ch;
      const pw = narrow.matches ? Math.min(1.28 * vw, 0.86 * vh) : Math.min(0.92 * vw, 0.96 * vh, 1000);
      const unit = Math.min(cw, ch) / 2;
      const r = 0.2 * pw / unit;
      const C = [0, (0.5 - (narrow.matches ? 0.40 : 0.48)) * vh / unit];
      const rot = -tilt.x * 0.1 + 0.035 * Math.sin(t * 0.25);
      trace(C, r, rot, 0.5 + 0.12 * tilt.y, 0.325 + 0.08 * tilt.y, 6 + 8 * sm, light);

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, w, h);
      gl.uniform1f(loc.time, t);
      gl.uniform1f(loc.split, sm);
      gl.uniform1f(loc.px, 2 / Math.min(w, h));
      gl.uniform2f(loc.c, C[0], C[1]);
      gl.uniform1f(loc.r, r);
      gl.uniform1f(loc.rot, rot);
      gl.uniform2f(loc.e, light.E[0], light.E[1]);
      gl.uniform2f(loc.dIn, light.din[0], light.din[1]);
      gl.uniform2f(loc.refl, light.refl[0], light.refl[1]);
      gl.uniform1f(loc.spread, light.spread);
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
