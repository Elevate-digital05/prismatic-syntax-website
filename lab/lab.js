/* 3D lab: directions for the hero piece, side by side, plus a test that runs each
   one on this device and compares how smoothly it draws. Branch preview only: the page
   is noindex, not in the sitemap and not linked from the site.
   ?v=<id> shows one direction; "Run test" goes through all of them and ends on ?v=results. */
(function () {
  'use strict';

  const VARIANTS = [
    { id: 'liquid', name: 'Liquid glass (live now)', blurb: 'The current hero: ray-marched glass droplets, traced per pixel.' },
    { id: 'prism', name: 'Light through a prism', blurb: 'A clean glass prism. A white beam goes in and fans out as a spectrum. Hold to widen it.' },
    { id: 'particles', name: 'Particle prism', blurb: 'A prism made of 14,000 points of light. Hold and it breaks into a spinning spectral ring.' },
    { id: 'silk', name: 'Spectral silk', blurb: 'Flowing bands of light, like oil on water. Hold and the colour floods in.' },
    { id: 'crystal', name: 'Faceted crystal', blurb: 'A cut gem that bends the light. Hold and it shatters into shards that drift apart.' },
    // round two: playful, built for the reward of touching them (lab/play.js)
    { id: 'pop', round: 2, name: 'Glass bubbles', blurb: 'Glossy bubbles float in the hero. Tap one and it pops in a burst of colour.', hint: 'Tap to pop · hold to pull them in' },
    { id: 'trail', round: 2, name: 'Light painting', blurb: 'Your finger or cursor leaves a ribbon of rainbow light.', hint: 'Draw · hold to throw sparks' },
    { id: 'jelly', round: 2, name: 'Squishy blob', blurb: 'A soft glass blob that dents where you poke it and wobbles back.', hint: 'Poke it · hold to inflate, let go to splash' },
    { id: 'charge', round: 2, name: 'Charge & release', blurb: 'Hold to charge a core of light, let go and it fires a shockwave.', hint: 'Hold to charge · let go to fire' },
    { id: 'tiles', round: 2, name: 'Flip grid', blurb: 'A grid of glass tiles that flip to colour as you sweep across.', hint: 'Sweep across · tap for ripples' },
  ];
  const INK = [5 / 255, 9 / 255, 13 / 255], BLUE = [0, 70 / 255, 1], SKY = [111 / 255, 155 / 255, 1];
  const params = new URLSearchParams(location.search);
  const current = params.get('v') || 'pop';
  const solo = params.get('test') === '1';
  const bench = params.get('bench') === '1' || solo;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- page chrome ----------
  const bar = document.getElementById('bar');
  const main = document.getElementById('main');
  VARIANTS.concat([{ id: 'results', name: 'Results' }]).forEach(function (v) {
    const a = document.createElement('a');
    a.href = '?v=' + v.id;
    a.textContent = v.id === 'results' ? 'Results' : v.name.replace(' (live now)', '');
    if (v.id === current) a.className = 'on';
    bar.appendChild(a);
  });
  const run = document.createElement('button');
  run.className = 'run';
  run.textContent = bench ? 'Testing…' : 'Run test';
  run.addEventListener('click', function () {
    // test the round on screen, with the live hero alongside as the baseline
    const here = VARIANTS.find(v => v.id === current);
    const round = here && here.round ? here.round : 1;
    sessionStorage.setItem('labQueue', JSON.stringify(VARIANTS.filter(v => v.id === 'liquid' || (v.round || 1) === round).map(v => v.id)));
    sessionStorage.setItem('labResults', '[]');
    next();
  });
  bar.appendChild(run);

  function next() {
    const queue = JSON.parse(sessionStorage.getItem('labQueue') || '[]');
    const id = queue.shift();
    sessionStorage.setItem('labQueue', JSON.stringify(queue));
    location.href = id ? '?v=' + id + '&bench=1' : '?v=results';
  }

  if (current === 'results') { showResults(); return; }
  const variant = VARIANTS.find(v => v.id === current) || VARIANTS[1];

  main.innerHTML =
    '<section class="hero"><div class="stage"></div>' +
    '<div class="info"><span><strong>' + variant.name + '</strong><br>' + variant.blurb + '</span>' +
    '<span class="fps">— fps<br>' + (bench ? 'Test running, please don\'t touch' : (variant.hint || 'Click &amp; hold to split the light')) + '</span></div></section>' +
    '<div class="solo"><a class="cta" href="?v=' + variant.id + '&amp;test=1">' + (solo ? 'Testing this one…' : 'Test this one') + '</a><pre id="result"></pre></div>';
  const hero = main.querySelector('.hero');
  const stage = main.querySelector('.stage');
  const playful = !!(variant.round === 2 && window.LAB_PLAY);
  // drawing and poking need the finger, not the page scroll
  if (variant.round === 2) hero.style.touchAction = 'none';

  // raw pointer for the playful ones, in 0..1 of the stage, plus taps since last frame
  const P = { x: 0.5, y: 0.5, down: false, inside: false, taps: [] };
  const toStage = function (e) { const r = stage.getBoundingClientRect(); P.x = (e.clientX - r.left) / r.width; P.y = (e.clientY - r.top) / r.height; };
  hero.addEventListener('pointermove', function (e) { toStage(e); P.inside = true; });
  hero.addEventListener('pointerdown', function (e) { if (e.button > 0) return; toStage(e); P.inside = true; P.down = true; P.taps.push([P.x, P.y]); });
  window.addEventListener('pointerup', function () { P.down = false; });
  window.addEventListener('pointercancel', function () { P.down = false; P.inside = false; });
  hero.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') P.inside = false; });
  // during a test, a pretend finger circles the stage and taps every so often
  let nextTap = 0;
  const drive = function (t) {
    P.inside = true;
    P.x = 0.5 + 0.28 * Math.cos(t * 1.6);
    P.y = 0.5 + 0.28 * Math.sin(t * 2.1);
    P.down = input.target === 1;
    if (t > nextTap) { P.taps.push([P.x, P.y]); nextTap = t + 0.35; }
  };
  const fpsEl = main.querySelector('.fps');

  // ---------- shared input: pointer tilt and hold ----------
  const input = { x: 0, y: 0, tx: 0, ty: 0, hold: 0, target: 0 };
  hero.addEventListener('pointermove', function (e) {
    const r = stage.getBoundingClientRect();
    input.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    input.ty = Math.max(-1, Math.min(1, -((e.clientY - r.top) / r.height - 0.5) * 2));
  });
  hero.addEventListener('pointerleave', function () { input.tx = 0; input.ty = 0; });
  if (current !== 'liquid') {
    hero.addEventListener('pointerdown', function (e) { if (e.button === 0) input.target = 1; });
    window.addEventListener('pointerup', function () { input.target = 0; });
    window.addEventListener('pointercancel', function () { input.target = 0; });
    hero.addEventListener('contextmenu', function (e) { if (input.target) e.preventDefault(); });
  }
  const setHold = function (on) {
    if (current === 'liquid') {
      if (on) hero.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
      else window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    } else input.target = on ? 1 : 0;
  };
  const ease = function () {
    input.x += (input.tx - input.x) * 0.06;
    input.y += (input.ty - input.y) * 0.06;
    input.hold += (input.target - input.hold) * (input.target > input.hold ? 0.035 : 0.07);
    if (input.hold < 0.001) input.hold = 0;
    return input.hold * input.hold * (3 - 2 * input.hold);
  };

  // ---------- GL helpers ----------
  function context(canvas, antialias) {
    return canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: !!antialias, powerPreference: 'high-performance' });
  }
  function program(gl, vs, fs) {
    const make = function (type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader did not compile');
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'program did not link');
    gl.useProgram(p);
    return p;
  }
  // fixed budget per direction, no automatic lowering, so the test compares like with like
  function fit(gl, canvas, budget, maxDpr) {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(budget / (cw * ch || 1)));
    const w = Math.round(cw * scale), h = Math.round(ch * scale);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    return [canvas.width, canvas.height];
  }
  function attrib(gl, prog, name, data, size) {
    const loc = gl.getAttribLocation(prog, name);
    if (loc < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  }
  function fullscreen(gl, prog) {
    gl.bindVertexArray(gl.createVertexArray());
    attrib(gl, prog, 'aPos', new Float32Array([-1, -1, 3, -1, -1, 3]), 2);
  }
  function colours(gl, prog) {
    gl.uniform3fv(gl.getUniformLocation(prog, 'uInk'), INK);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uBlue'), BLUE);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uSky'), SKY);
  }
  const QUAD_VS = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
  const SPECTRUM = `
vec3 spectrum(float x) {
  return clamp(0.5 + 0.5 * cos(6.2831853 * (clamp(x, 0.0, 1.0) * 0.85 + vec3(0.0, 0.33, 0.67))), 0.0, 1.0);
}`;

  // ---------- direction: light through a prism (2D, analytic) ----------
  const PRISM_FS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime, uHold;
uniform vec2 uPtr;
uniform vec3 uInk, uBlue, uSky;
out vec4 outColor;
${SPECTRUM}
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
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y * 2.0;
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
  vec2 A = E - dirIn * 3.0;
  float beamOut = sdSeg(p, A, E);
  float beamIn = sdSeg(p, E, X);
  vec3 col = vec3(0.0);
  col += vec3(0.95, 0.97, 1.0) * (smoothstep(0.012, 0.0, beamOut) + 0.35 * exp(-beamOut * 22.0)) * step(0.0, d + 0.004);
  col += vec3(0.8, 0.88, 1.0) * (0.55 * smoothstep(0.014, 0.0, beamIn) + 0.2 * exp(-beamIn * 18.0)) * step(d, 0.0);

  vec2 dirOut = normalize(vec2(1.0, -0.5));
  vec2 q = p - X;
  float along = dot(q, dirOut);
  float ang = atan(dirOut.x * q.y - dirOut.y * q.x, along);
  float spread = mix(0.16, 0.58, uHold);
  float f = ang / spread + 0.5;
  float fan = smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.92, f) * step(0.0, along) * step(0.0, d);
  float len = length(q);
  float fade = exp(-len * (0.55 - 0.2 * uHold)) * smoothstep(0.0, 0.06, len);
  float sheen = 0.85 + 0.15 * sin(len * 28.0 - uTime * 2.5 + f * 6.0);
  col += spectrum(f) * fan * fade * sheen * (0.9 + 0.5 * uHold);

  // the glass itself: a faint body, a bright rim, a highlight running along the edges
  float inside = smoothstep(0.004, -0.004, d);
  float grad = 0.5 + 0.5 * (p.y / (2.0 * R));
  col += uBlue * inside * (0.08 + 0.08 * grad);
  float rim = exp(-abs(d) * 70.0);
  float run = 0.6 + 0.4 * sin(atan(p.y, p.x) * 3.0 + uTime * 0.8);
  col += mix(uSky, vec3(1.0), 0.4) * rim * 0.55 * run;
  col += uBlue * 0.16 * exp(-dot(p, p) * 2.2);

  col = clamp(col, 0.0, 1.0);
  outColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;
  function makePrism(canvas) {
    const gl = context(canvas, false);
    if (!gl) throw new Error('WebGL2 is not available');
    const prog = program(gl, QUAD_VS, PRISM_FS);
    fullscreen(gl, prog);
    colours(gl, prog);
    const u = n => gl.getUniformLocation(prog, n);
    const loc = { res: u('uRes'), time: u('uTime'), hold: u('uHold'), ptr: u('uPtr') };
    gl.clearColor(0, 0, 0, 0);
    return function (t, hold) {
      const [w, h] = fit(gl, canvas, 8e5, 2);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, w, h);
      gl.uniform1f(loc.time, t);
      gl.uniform1f(loc.hold, hold);
      gl.uniform2f(loc.ptr, input.x, input.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // ---------- direction: spectral silk (domain-warped noise) ----------
  const SILK_FS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime, uHold;
uniform vec2 uPtr;
uniform vec3 uInk, uBlue, uSky;
out vec4 outColor;
${SPECTRUM}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y * 2.0;
  vec2 p = uv * 1.5;
  float t = uTime * 0.08;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + 0.6 * t + uPtr * 0.4), fbm(p + 3.0 * q + vec2(8.3, 2.8) - 0.5 * t));
  float f = fbm(p + (2.5 + 1.5 * uHold) * r);
  float b = pow(abs(sin(f * 18.0 + uTime * 0.6)), mix(18.0, 6.0, uHold));
  vec3 col = mix(uBlue * 0.55, uSky, f) * (0.22 + 0.78 * b);
  col = mix(col, spectrum(fract(f * 2.0 + length(r))), uHold * 0.75 * b);
  col *= smoothstep(1.0, 0.25, length(uv));
  col = clamp(col, 0.0, 1.0);
  outColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;
  function makeSilk(canvas) {
    const gl = context(canvas, false);
    if (!gl) throw new Error('WebGL2 is not available');
    const prog = program(gl, QUAD_VS, SILK_FS);
    fullscreen(gl, prog);
    colours(gl, prog);
    const u = n => gl.getUniformLocation(prog, n);
    const loc = { res: u('uRes'), time: u('uTime'), hold: u('uHold'), ptr: u('uPtr') };
    gl.clearColor(0, 0, 0, 0);
    return function (t, hold) {
      const [w, h] = fit(gl, canvas, 4e5, 2);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, w, h);
      gl.uniform1f(loc.time, t);
      gl.uniform1f(loc.hold, hold);
      gl.uniform2f(loc.ptr, input.x, input.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // ---------- direction: particle prism ----------
  const PART_VS = `#version 300 es
in vec3 aA;
in vec3 aB;
in float aR;
uniform float uTime, uHold, uSize;
uniform vec2 uPtr;
uniform vec3 uBlue, uSky;
out vec3 vCol;
out float vA;
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
void main() {
  float h = smoothstep(0.0, 1.0, clamp(uHold * 1.3 - aR * 0.3, 0.0, 1.0));
  vec3 p = mix(aA, aB, h);
  p += 0.014 * vec3(sin(uTime * 1.3 + aR * 40.0), cos(uTime * 1.1 + aR * 31.0), sin(uTime * 0.9 + aR * 17.0));
  p = rotY(uTime * 0.22 + h * uTime * 0.3 + uPtr.x * 0.6) * rotX(0.32 - uPtr.y * 0.4) * p;
  float depth = 3.6 - p.z;
  gl_Position = vec4(p.xy * (2.4 / depth), 0.0, 1.0);
  gl_PointSize = uSize * (3.6 / depth) * (0.6 + 0.8 * aR);
  float ang = atan(aB.z, aB.x) / 6.2831853 + 0.5;
  vec3 spec = clamp(0.5 + 0.5 * cos(6.2831853 * (ang * 0.85 + vec3(0.0, 0.33, 0.67))), 0.0, 1.0);
  vCol = mix(mix(uBlue, uSky, aR), spec, h);
  vA = 0.35 + 0.65 * smoothstep(5.0, 2.6, depth);
}`;
  const PART_FS = `#version 300 es
precision mediump float;
in vec3 vCol;
in float vA;
out vec4 outColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = exp(-dot(c, c) * 18.0) * vA * 0.55;
  if (a < 0.01) discard;
  outColor = vec4(vCol * a, a);
}`;
  function makeParticles(canvas) {
    const gl = context(canvas, false);
    if (!gl) throw new Error('WebGL2 is not available');
    const prog = program(gl, PART_VS, PART_FS);
    colours(gl, prog);
    const N = 14000, A = new Float32Array(N * 3), B = new Float32Array(N * 3), Rn = new Float32Array(N);
    const r = 0.78, half = 0.55;
    const tri = [0, 1, 2].map(i => { const a = Math.PI / 2 + i * 2 * Math.PI / 3; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i < N; i++) {
      const k = Math.random();
      let x, y, z;
      if (k < 0.6) {
        // the nine edges carry most of the light so the shape reads at a glance
        const e = Math.floor(Math.random() * 9), t = Math.random();
        if (e < 6) { const pt = lerp(tri[e % 3], tri[(e + 1) % 3], t); x = pt[0]; y = pt[1]; z = e < 3 ? -half : half; }
        else { const pt = tri[e - 6]; x = pt[0]; y = pt[1]; z = -half + 2 * half * t; }
      } else if (k < 0.88) {
        const f = Math.floor(Math.random() * 3), pt = lerp(tri[f], tri[(f + 1) % 3], Math.random());
        x = pt[0]; y = pt[1]; z = -half + 2 * half * Math.random();
      } else {
        let u = Math.random(), v = Math.random();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        x = tri[0][0] + (tri[1][0] - tri[0][0]) * u + (tri[2][0] - tri[0][0]) * v;
        y = tri[0][1] + (tri[1][1] - tri[0][1]) * u + (tri[2][1] - tri[0][1]) * v;
        z = Math.random() < 0.5 ? -half : half;
      }
      A.set([x, y, z], i * 3);
      const rr = 0.55 + 0.75 * Math.sqrt(Math.random()), aa = Math.random() * Math.PI * 2;
      B.set([Math.cos(aa) * rr, (Math.random() - 0.5) * 0.18 * rr, Math.sin(aa) * rr], i * 3);
      Rn[i] = Math.random();
    }
    gl.bindVertexArray(gl.createVertexArray());
    attrib(gl, prog, 'aA', A, 3);
    attrib(gl, prog, 'aB', B, 3);
    attrib(gl, prog, 'aR', Rn, 1);
    const u = n => gl.getUniformLocation(prog, n);
    const loc = { time: u('uTime'), hold: u('uHold'), ptr: u('uPtr'), size: u('uSize') };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 0);
    return function (t, hold) {
      const [w] = fit(gl, canvas, 1.2e6, 2);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(loc.time, t);
      gl.uniform1f(loc.hold, hold);
      gl.uniform2f(loc.ptr, input.x, input.y);
      gl.uniform1f(loc.size, w / 330);
      gl.drawArrays(gl.POINTS, 0, N);
    };
  }

  // ---------- direction: faceted crystal (rasterised mesh) ----------
  const CRYSTAL_VS = `#version 300 es
in vec3 aPos;
in vec3 aCen;
in float aRnd;
in vec3 aBary;
uniform float uTime, uHold;
uniform vec2 uPtr;
out vec3 vW;
out vec3 vBary;
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
void main() {
  float h = uHold;
  vec3 dir = normalize(aCen);
  float spin = h * (aRnd - 0.5) * 3.0;
  vec3 p = aCen + rotY(spin) * rotX(spin * 0.7) * (aPos - aCen) + dir * h * (0.3 + 0.8 * aRnd);
  p = rotY(uTime * 0.18 + uPtr.x * 0.5) * rotX(0.15 - uPtr.y * 0.35) * p;
  vW = p;
  vBary = aBary;
  float depth = 4.2 - p.z;
  gl_Position = vec4(p.xy * 2.6, ((depth - 1.0) / 8.0 * 2.0 - 1.0) * depth, depth);
}`;
  const CRYSTAL_FS = `#version 300 es
precision highp float;
in vec3 vW;
in vec3 vBary;
uniform float uHold;
uniform vec3 uInk, uBlue, uSky;
out vec4 outColor;
vec3 studio(vec3 d) {
  float key = pow(max(dot(d, normalize(vec3(0.6, 0.7, 0.4))), 0.0), 24.0) * 2.2;
  float rim = pow(max(dot(d, normalize(vec3(-0.7, -0.2, 0.5))), 0.0), 6.0);
  float band = exp(-d.y * d.y * 25.0);
  return uInk + uBlue * 0.6 * rim + uSky * 0.35 * band + vec3(key);
}
void main() {
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 V = normalize(vec3(0.0, 0.0, 4.2) - vW);
  if (dot(n, V) < 0.0) n = -n;
  vec3 I = -V;
  float fr = 0.06 + 0.94 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 refl = studio(reflect(I, n));
  float spread = 0.03 + 0.09 * uHold;
  vec3 refr = vec3(studio(refract(I, n, 1.0 / (1.45 - spread))).r,
                   studio(refract(I, n, 1.0 / 1.45)).g,
                   studio(refract(I, n, 1.0 / (1.45 + spread))).b);
  vec3 col = mix(refr * vec3(0.75, 0.85, 1.0), refl, fr);
  float e = min(vBary.x, min(vBary.y, vBary.z));
  float edge = 1.0 - smoothstep(0.0, fwidth(e) * 1.5, e);
  col += uSky * edge * 0.6;
  col = min(col, vec3(1.0));
  float a = clamp(0.55 + fr * 0.45 + edge * 0.3, 0.0, 1.0);
  outColor = vec4(col * a, a);
}`;
  function makeCrystal(canvas) {
    const gl = context(canvas, true);
    if (!gl) throw new Error('WebGL2 is not available');
    const prog = program(gl, CRYSTAL_VS, CRYSTAL_FS);
    colours(gl, prog);
    // icosahedron, each face split in four, every corner nudged so the cut looks hand-made
    const g = (1 + Math.sqrt(5)) / 2;
    const V0 = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
    const F0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const norm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    const mid = (a, b) => norm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
    const shape = function (v) {
      const k = Math.sin(v[0] * 12.9898 + v[1] * 78.233 + v[2] * 37.719) * 43758.5453;
      const j = 1 + 0.14 * ((k - Math.floor(k)) - 0.5);
      return [v[0] * j * 0.72, v[1] * j * 0.9, v[2] * j * 0.72];
    };
    const faces = [];
    F0.forEach(function (f) {
      const a = norm(V0[f[0]]), b = norm(V0[f[1]]), c = norm(V0[f[2]]);
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      faces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    });
    const n = faces.length * 3;
    const P = new Float32Array(n * 3), C = new Float32Array(n * 3), Rd = new Float32Array(n), Bc = new Float32Array(n * 3);
    faces.forEach(function (f, i) {
      const t = f.map(shape);
      const cen = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3];
      const rnd = Math.random();
      t.forEach(function (v, k) {
        const at = i * 3 + k;
        P.set(v, at * 3);
        C.set(cen, at * 3);
        Rd[at] = rnd;
        Bc.set([k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0], at * 3);
      });
    });
    gl.bindVertexArray(gl.createVertexArray());
    attrib(gl, prog, 'aPos', P, 3);
    attrib(gl, prog, 'aCen', C, 3);
    attrib(gl, prog, 'aRnd', Rd, 1);
    attrib(gl, prog, 'aBary', Bc, 3);
    const u = nm => gl.getUniformLocation(prog, nm);
    const loc = { time: u('uTime'), hold: u('uHold'), ptr: u('uPtr') };
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    return function (t, hold) {
      fit(gl, canvas, 1.2e6, 2);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(loc.time, t);
      gl.uniform1f(loc.hold, hold);
      gl.uniform2f(loc.ptr, input.x, input.y);
      gl.drawArrays(gl.TRIANGLES, 0, n);
    };
  }

  // ---------- start the chosen direction ----------
  const canvas = document.createElement('canvas');
  let firstFrame = 0, failed = '';
  if (current === 'liquid') {
    // the real hero script, unchanged, on the same canvas class it uses on the site
    canvas.className = 'prism-canvas';
    stage.appendChild(canvas);
    const watch = function () { if (canvas.classList.contains('is-drawn')) firstFrame = performance.now(); else if (canvas.hidden) failed = 'did not start'; else requestAnimationFrame(watch); };
    requestAnimationFrame(watch);
    const s = document.createElement('script');
    s.src = '/prism.js';
    document.body.appendChild(s);
  } else {
    stage.appendChild(canvas);
    let draw = null;
    try {
      if (variant.round === 2) {
        if (!playful) throw new Error('play.js did not load');
        draw = window.LAB_PLAY[current](canvas, P, input);
      } else draw = { prism: makePrism, silk: makeSilk, particles: makeParticles, crystal: makeCrystal }[current](canvas);
    } catch (err) {
      failed = String(err.message || err).slice(0, 160);
      fpsEl.innerHTML = 'Did not start on this device<br>' + failed.replace(/</g, '&lt;');
    }
    if (draw) {
      const t0 = performance.now();
      let prev = t0;
      const loop = function (now) {
        const hold = ease();
        const t = (now - t0) / 1000 * (reduced ? 0.5 : 1);
        const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
        prev = now;
        if (bench && playful) drive(t);
        draw(t, hold, dt);
        P.taps.length = 0;
        if (!firstFrame) firstFrame = performance.now();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }

  // ---------- live fps readout, and the measurement itself ----------
  // Frame gaps are read from a separate requestAnimationFrame loop so every direction,
  // the current hero included, is measured the same way.
  let lastNow = 0, shown = 0, frames = 0;
  const deltas = [];
  let recording = false, recStart = 0, hidden = false;
  document.addEventListener('visibilitychange', function () { if (document.hidden) hidden = true; });
  const meter = function (now) {
    if (lastNow) {
      const dt = now - lastNow;
      frames++;
      if (recording) deltas.push([now - recStart, dt]);
      if (now - shown > 500) {
        if (!failed) fpsEl.firstChild.textContent = Math.round(frames * 1000 / (now - shown)) + ' fps';
        shown = now; frames = 0;
      }
    } else shown = now;
    lastNow = now;
    requestAnimationFrame(meter);
  };
  requestAnimationFrame(meter);

  if (bench) {
    const WARM = 1500, LEN = 6000;
    setTimeout(function () {
      recording = true;
      recStart = performance.now();
      setTimeout(function () { setHold(true); }, 3000);
      setTimeout(function () { setHold(false); }, 5000);
      setTimeout(function () {
        recording = false;
        const r = summarise();
        if (solo) { showSolo(r); return; }
        const results = JSON.parse(sessionStorage.getItem('labResults') || '[]');
        results.push(r);
        sessionStorage.setItem('labResults', JSON.stringify(results));
        next();
      }, LEN);
    }, WARM);
  }

  // one direction on its own: the result stays on this page, also as data-result for copying
  function showSolo(r) {
    const out = document.getElementById('result');
    const f1 = x => x.toFixed(1);
    out.textContent = variant.name + ': ' + (r.failed ? 'did not run (' + r.failed + ')' :
      Math.round(r.fps) + ' fps, held ' + Math.round(r.heldFps) + ' fps, typical frame ' + f1(r.median) + ' ms, slowest 5% ' + f1(r.p95) + ' ms, choppy ' + Math.round(r.choppy * 100) + '%, first frame ' + r.first + ' ms, canvas ' + r.px);
    out.setAttribute('data-result', JSON.stringify(r));
    main.querySelector('.solo .cta').textContent = 'Test again';
  }

  function summarise() {
    const all = deltas.map(d => d[1]);
    const held = deltas.filter(d => d[0] > 3200 && d[0] < 5000).map(d => d[1]);
    const pct = function (arr, q) { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
    const sum = all.reduce((a, b) => a + b, 0);
    return {
      id: current,
      failed: failed || (!firstFrame ? 'nothing drew' : ''),
      hidden: hidden,
      fps: sum ? all.length * 1000 / sum : 0,
      heldFps: held.length ? held.length * 1000 / held.reduce((a, b) => a + b, 0) : 0,
      median: pct(all, 0.5),
      p95: pct(all, 0.95),
      choppy: all.length ? all.filter(d => d > 20).length / all.length : 0,
      first: firstFrame ? Math.round(firstFrame) : 0,
      px: canvas.width + '×' + canvas.height,
    };
  }

  // ---------- results ----------
  function showResults() {
    const results = JSON.parse(sessionStorage.getItem('labResults') || '[]');
    const gpu = (function () {
      try {
        const gl = document.createElement('canvas').getContext('webgl');
        const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'not reported';
      } catch (e) { return 'not reported'; }
    })();
    const ok = results.filter(r => !r.failed);
    const best = ok.slice().sort((a, b) => (b.fps - a.fps) || (a.p95 - b.p95))[0];
    const name = id => (VARIANTS.find(v => v.id === id) || { name: id }).name;
    const f1 = x => x.toFixed(1);
    let rows = '';
    results.forEach(function (r) {
      rows += '<tr' + (best && r.id === best.id ? ' class="best"' : '') + '><td>' + name(r.id) + '</td>' +
        (r.failed ? '<td colspan="5">Did not run: ' + r.failed.replace(/</g, '&lt;') + '</td>' :
          '<td>' + Math.round(r.fps) + '</td><td>' + Math.round(r.heldFps) + '</td><td>' + f1(r.median) + '</td><td>' + f1(r.p95) + '</td><td>' + Math.round(r.choppy * 100) + '%</td>') +
        '</tr>';
    });
    const device = 'Screen ' + innerWidth + '×' + innerHeight + ' at ' + (devicePixelRatio || 1) + 'x · GPU ' + gpu;
    main.innerHTML = '<div class="panel"><h1>Test results</h1>' +
      (results.length ?
        '<p>Higher fps and lower frame times are better. Most screens stop at 60 fps (some at 120), so when two directions both hit the cap, the slowest-frames column shows which one has more room to spare.</p>' +
        '<table><thead><tr><th>Direction</th><th>Avg fps</th><th>Fps while held</th><th>Typical frame ms</th><th>Slowest 5% ms</th><th>Choppy frames</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<p class="note">' + device.replace(/</g, '&lt;') + '</p>' +
        '<button class="cta" id="copy">Copy results</button><button class="cta" id="again">Run again</button>' :
        '<p>No results yet. Press <b>Run test</b> at the top. It takes about 40 seconds and goes through each direction by itself. Leave the screen alone while it runs.</p>') +
      '</div>';
    const copy = document.getElementById('copy');
    if (copy) copy.addEventListener('click', function () {
      const text = results.map(r => name(r.id) + ': ' + (r.failed ? 'did not run (' + r.failed + ')' : Math.round(r.fps) + ' fps, held ' + Math.round(r.heldFps) + ', median ' + f1(r.median) + ' ms, slowest 5% ' + f1(r.p95) + ' ms, choppy ' + Math.round(r.choppy * 100) + '%, canvas ' + r.px + (r.hidden ? ', tab was hidden' : ''))).join('\n') + '\n' + device;
      navigator.clipboard.writeText(text).then(function () { copy.textContent = 'Copied'; }, function () { copy.textContent = 'Copy failed'; });
    });
    const again = document.getElementById('again');
    if (again) again.addEventListener('click', function () { run.click(); });
  }
})();
