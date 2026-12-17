/* The prism: light through glass, drawn live in WebGL, not an image.
   A clean glass prism sits in the hero. A white beam comes in from the left, crosses
   the glass and leaves the far face fanned out as a spectrum, which is the name of the
   studio in one picture. It is a flat, analytic drawing (a triangle distance, two line
   glows and an angle-mapped fan), a few dozen sums a pixel, so phones draw it easily.
   It replaced the ray-traced liquid glass on Dec 17, 2026 (that version is in git
   history, and in lab/ on the 3d-lab branch).
   The pointer tips the prism and moves the beam. Press and hold in the hero to widen
   the spectrum (studio.css has the hint and the ring). It builds itself the first time
   it comes into view, only draws while on screen, lowers its resolution on a GPU that
   can't keep up, and leaves just the CSS glow behind where WebGL2 is not available.
   For reduced motion it moves at half pace and ignores the pointer rather than
   freezing, and the hold still works because it is the visitor's own action. */
(function () {
  const canvases = document.querySelectorAll('.prism-canvas');
  if (!canvases.length) return;

  const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSplit;
uniform vec2 uPtr;
uniform vec3 uBlue;
uniform vec3 uSky;
out vec4 outColor;

vec3 spectrum(float x) {
  return clamp(0.5 + 0.5 * cos(6.2831853 * (clamp(x, 0.0, 1.0) * 0.85 + vec3(0.0, 0.33, 0.67))), 0.0, 1.0);
}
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
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y) * 2.0;
  float rot = -uPtr.x * 0.12 + 0.04 * sin(uTime * 0.3);
  float c = cos(rot), s = sin(rot);
  p = mat2(c, -s, s, c) * p;
  p.y -= 0.04;

  const float R = 0.46;
  vec2 top = vec2(0.0, 2.0 * R / 1.7320508), bl = vec2(-R, -R / 1.7320508), br = vec2(R, -R / 1.7320508);
  float d = sdTri(p, R);

  // white beam in, straight across inside, spectrum out
  vec2 E = mix(bl, top, 0.42 + 0.08 * uPtr.y);
  vec2 X = mix(br, top, 0.38);
  vec2 dirIn = normalize(vec2(1.0, 0.34 + 0.2 * uPtr.y));
  float beamOut = sdSeg(p, E - dirIn * 3.0, E);
  float beamIn = sdSeg(p, E, X);
  vec3 col = vec3(0.0);
  col += vec3(0.95, 0.97, 1.0) * (smoothstep(0.012, 0.0, beamOut) + 0.35 * exp(-beamOut * 22.0)) * step(0.0, d + 0.004);
  col += vec3(0.8, 0.88, 1.0) * (0.55 * smoothstep(0.014, 0.0, beamIn) + 0.2 * exp(-beamIn * 18.0)) * step(d, 0.0);

  vec2 dirOut = normalize(vec2(1.0, -0.5));
  vec2 q = p - X;
  float along = dot(q, dirOut);
  float ang = atan(dirOut.x * q.y - dirOut.y * q.x, along);
  float f = ang / mix(0.16, 0.58, uSplit) + 0.5;
  float fan = smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.92, f) * step(0.0, along) * step(0.0, d);
  float len = length(q);
  float fade = exp(-len * (0.55 - 0.2 * uSplit)) * smoothstep(0.0, 0.06, len);
  float sheen = 0.85 + 0.15 * sin(len * 28.0 - uTime * 2.5 + f * 6.0);
  col += spectrum(f) * fan * fade * sheen * (0.9 + 0.5 * uSplit);

  // the glass itself: a faint body, a bright rim, a highlight running along the edges
  float inside = smoothstep(0.004, -0.004, d);
  col += uBlue * inside * (0.08 + 0.08 * (0.5 + 0.5 * p.y / (2.0 * R)));
  float rim = exp(-abs(d) * 70.0);
  col += mix(uSky, vec3(1.0), 0.4) * rim * 0.55 * (0.6 + 0.4 * sin(atan(p.y, p.x) * 3.0 + uTime * 0.8));
  col += uBlue * 0.16 * exp(-dot(p, p) * 2.2);

  col = clamp(col, 0.0, 1.0);
  outColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;

  // the tokens straight from theme.css, in sRGB like the rest of the page
  const css = getComputedStyle(document.documentElement);
  const token = function (name) {
    const hex = css.getPropertyValue(name).trim().replace('#', '');
    const n = parseInt(hex.length === 3 ? hex.replace(/./g, '$&$&') : hex, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return v / 255; });
  };
  const BLUE = token('--blue'), SKY = token('--blue-light');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    const loc = { res: u('uRes'), time: u('uTime'), split: u('uSplit'), ptr: u('uPtr') };
    gl.uniform3fv(u('uBlue'), BLUE);
    gl.uniform3fv(u('uSky'), SKY);
    gl.clearColor(0, 0, 0, 0);

    // the pointer tips the prism and lifts or drops the beam, in -1..1 across the hero
    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    const hero = canvas.closest('.hero');
    if (hero && !reduced) {
      hero.addEventListener('pointermove', function (e) {
        const r = hero.getBoundingClientRect();
        tilt.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        tilt.ty = -((e.clientY - r.top) / r.height - 0.5) * 2;
      });
      hero.addEventListener('pointerleave', function () { tilt.tx = 0; tilt.ty = 0; });
    }
    // Press and hold anywhere in the hero that isn't a control and the spectrum widens;
    // let go and it narrows again.
    const split = { v: 0, target: 0, shown: -1 };
    const ring = hero && hero.querySelector('.hold-ring');
    if (hero) {
      const release = function () { split.target = 0; hero.classList.remove('is-holding'); };
      hero.addEventListener('pointerdown', function (e) {
        if (e.button > 0 || e.target.closest('a, button, input, textarea, select, label, summary')) return;
        split.target = 1;
        hero.classList.add('is-holding');
      });
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      hero.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') release(); });
      // a long press on a phone would otherwise open the text menu
      hero.addEventListener('contextmenu', function (e) { if (split.target) e.preventDefault(); });
    }

    // ponytail: quality only ever steps down; a GPU that struggled once keeps the lighter load
    let quality = 1, slow = 0, last = 0;
    return function (now, visible) {
      // frames slower than ~40fps, once the page has finished loading, count against the GPU
      if (last && now - start > 2000) slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && quality > 0.4) { quality = Math.max(0.4, quality * 0.75); slow = 0; }
      last = visible ? now : 0;
      const t = (now - start) / 1000 * (reduced ? 0.5 : 1) + offset;
      // as sharp as the screen, within a budget of about 800,000 pixels
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8e5 / (cw * ch || 1))) * quality;
      const w = Math.round(cw * scale), h = Math.round(ch * scale);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }

      tilt.x += (tilt.tx - tilt.x) * 0.06;
      tilt.y += (tilt.ty - tilt.y) * 0.06;
      // widens slowly while held, springs back faster on release
      split.v += (split.target - split.v) * (split.target > split.v ? 0.035 : 0.07);
      if (split.v < 0.001) split.v = 0;
      const s = split.v * split.v * (3 - 2 * split.v);
      if (ring && Math.abs(split.v - split.shown) > 0.004) {
        split.shown = split.v;
        ring.style.setProperty('--hold', split.v.toFixed(3));
        // not .is-split: theme.css blurs any .is-split that has not sharpened in yet
        hero.classList.toggle('is-apart', split.v > 0.6);
      }

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, w, h);
      gl.uniform1f(loc.time, t);
      gl.uniform1f(loc.split, s);
      gl.uniform2f(loc.ptr, tilt.x, tilt.y);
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
