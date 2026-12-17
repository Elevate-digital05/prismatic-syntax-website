/* The hero's prisms, drawn live in WebGL. Since the evening of Dec 17, 2026 the hero is the
   prism field (buildField, further down): a floor of triangular columns that rises and falls
   like a sea, lifts into a glowing blue hill under the cursor and sends a wave out from a
   click or tap. Adding ?hero=pile to the address brings back the prism pile described next,
   so the two can be compared.
   The prism pile: glossy 3D prisms you can push around.
   Studied from the Awwwards agency winners in December 2026 (Lusion's tumbling studio
   objects most of all): what grips on those sites is real-feeling objects that answer
   your hand, not a picture that plays by itself.
   Around thirty rounded triangular prisms, the shape in the studio's name, in the brand's
   blue, ink and white, with a few iridescent ones that throw colour like a prism does.
   They hang in a cluster in front of the giant wordmark (studio.css), each with its own
   weight and spin, held together by a soft spring and bumping off one another. The mouse
   pushes them aside as it passes, a finger drags through them on a phone, and a click or a
   tap scatters the whole pile, which then falls back together. Scrolling lifts the cluster
   away as the hero leaves.
   Lit like a studio shot without any image files: a soft box overhead, a cool strip light
   on the left and a warm one on the right, all worked out in the shader, in linear light,
   and graded to sRGB at the end.
   It replaced the prism beam on Dec 17, 2026 (git history, and the earlier directions are
   on the 3d-lab branch). Plain WebGL 1, so it runs on older phones too. It builds itself
   the first time it comes into view, only draws while on screen, lowers its resolution on
   a GPU that can't keep up, and leaves the CSS glow behind where WebGL is not available.
   For reduced motion the pile starts settled and only moves when the visitor taps it. */
(function () {
  const canvases = document.querySelectorAll('.prism-canvas');
  if (!canvases.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = matchMedia('(max-width: 760px)');

  // ---------- the shape: a triangular prism with rounded corners and bevelled ends ----------
  const mesh = function (CS = 8, BS = 6) {
    const R = 1, RC = 0.3, H = 0.5, RB = 0.2;
    const out = [];
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + k * 2 * Math.PI / 3;
      // each corner is an arc around a point set in from the tip by 2 x its radius
      const cx = Math.cos(a) * (R - 2 * RC), cy = Math.sin(a) * (R - 2 * RC);
      for (let s = 0; s <= CS; s++) {
        const t = a - Math.PI / 3 + s / CS * 2 * Math.PI / 3;
        out.push([cx + Math.cos(t) * RC, cy + Math.sin(t) * RC, Math.cos(t), Math.sin(t)]);
      }
    }
    const M = out.length, verts = [], idx = [];
    // rings round the outline: the front bevel, then the back bevel mirrored
    const rings = [];
    for (let b = 0; b <= BS; b++) rings.push([b / BS * Math.PI / 2, 1]);
    for (let b = BS; b >= 0; b--) rings.push([b / BS * Math.PI / 2, -1]);
    rings.forEach(function (ring) {
      const sa = Math.sin(ring[0]), ca = Math.cos(ring[0]), side = ring[1];
      out.forEach(function (o) {
        const inset = RB - RB * sa;
        verts.push(o[0] - o[2] * inset, o[1] - o[3] * inset, side * (H - RB + RB * ca), o[2] * sa, o[3] * sa, side * ca);
      });
    });
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < M; i++) {
        const a = r * M + i, b = r * M + (i + 1) % M, c = a + M, d = b + M;
        idx.push(a, b, c, b, d, c);
      }
    }
    // flat caps on both ends, fanned from the middle
    [[0, 1], [(rings.length - 1) * M, -1]].forEach(function (cap) {
      const centre = verts.length / 6;
      verts.push(0, 0, cap[1] * H, 0, 0, cap[1]);
      for (let i = 0; i < M; i++) idx.push(centre, cap[0] + i, cap[0] + (i + 1) % M);
    });
    return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
  };

  const VERTEX = `
attribute vec3 aPos;
attribute vec3 aNrm;
uniform mat4 uProj;
uniform mat3 uRot;
uniform vec3 uPos;
uniform vec3 uScale;
uniform vec3 uCam;
varying vec3 vN;
varying vec3 vW;
void main() {
  vec3 p = uRot * (aPos * uScale) + uPos;
  vW = p;
  vN = uRot * (aNrm / uScale);
  gl_Position = uProj * vec4(p - uCam, 1.0);
}`;

  const FRAGMENT = `
precision highp float;
varying vec3 vN;
varying vec3 vW;
uniform vec3 uCam;
uniform vec3 uBase;
uniform float uRough;
uniform float uIri;
uniform float uAO;
uniform vec3 uFog;
uniform float uFogNear;

// the studio the prisms are reflecting: dark and a little blue, one big soft box overhead,
// a cool strip light on the left, a warm one on the right and a blue bounce off the floor
vec3 env(vec3 d, float r) {
  float s = 0.04 + r * 0.45;
  vec3 c = mix(vec3(0.004, 0.006, 0.014), vec3(0.05, 0.07, 0.16), smoothstep(-0.6, 0.9, d.y));
  c += vec3(0.12, 0.14, 0.2) * smoothstep(0.25, 0.0, abs(d.y - 0.05)) * 0.6;
  float top = smoothstep(0.62 - s, 0.7 + s, d.y) * smoothstep(0.62 + s, 0.38 - s, abs(d.x + 0.12));
  c += vec3(1.7) * top;
  float left = smoothstep(0.84 - s, 0.92, -d.x) * smoothstep(0.7 + s, 0.28 - s, abs(d.y - 0.12));
  c += vec3(0.35, 0.55, 1.5) * left;
  float right = smoothstep(0.86 - s, 0.94, d.x) * smoothstep(0.55 + s, 0.18 - s, abs(d.y - 0.25));
  c += vec3(1.25, 1.15, 1.0) * right;
  c += vec3(0.0, 0.025, 0.22) * smoothstep(-0.1, -0.85, d.y);
  return c;
}

void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(uCam - vW);
  float nv = dot(n, v);
  if (nv < 0.0) { n = -n; nv = -nv; }
  vec3 r = reflect(-v, n);
  float fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
  vec3 L = normalize(vec3(-0.45, 0.8, 0.55));
  vec3 base = uBase;
  // a thin film: the colour slides round the spectrum with the viewing angle
  if (uIri > 0.5) {
    vec3 ph = vec3(0.0, 0.33, 0.67) + (1.0 - nv) * 0.9 + dot(n, vec3(0.3, 0.5, 0.2)) * 0.25 + 0.55;
    base = 0.5 + 0.5 * cos(6.2832 * ph);
    base = mix(vec3(0.55, 0.6, 0.75), base * base, 0.55);
  }
  vec3 hemi = mix(vec3(0.03, 0.05, 0.12), vec3(0.32, 0.34, 0.4), 0.5 + 0.5 * n.y);
  float key = max(dot(n, L), 0.0);
  float fill = max(dot(n, normalize(vec3(0.8, 0.1, 0.6))), 0.0);
  vec3 col = base * (key * vec3(1.0, 0.97, 0.92) + fill * vec3(0.25, 0.3, 0.45) + hemi) * uAO;
  vec3 refl = env(r, uRough);
  col += refl * (uIri > 0.5 ? mix(vec3(fr), base, 0.35) * 1.2 + 0.08 : vec3(fr)) * mix(1.0, uAO, 0.5);
  float hl = pow(max(dot(n, normalize(L + v)), 0.0), mix(160.0, 24.0, uRough));
  col += vec3(1.0, 0.98, 0.95) * hl * (1.0 - uRough) * 1.3;
  // further back, fade into the hero's own colour for depth
  col = mix(col, uFog, smoothstep(uFogNear, uFogNear + 9.0, distance(vW, uCam)) * 0.85);
  col = 1.0 - exp(-col * 1.15);
  gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;

  // materials in linear light: the brand blue (#0046ff), gloss ink, soft white and the film
  const MATERIALS = [
    { base: [0.0, 0.0595, 1.0], rough: 0.18, iri: 0, share: 0.4 },
    { base: [0.006, 0.007, 0.011], rough: 0.12, iri: 0, share: 0.24 },
    { base: [0.86, 0.88, 0.93], rough: 0.28, iri: 0, share: 0.24 },
    { base: [1, 1, 1], rough: 0.1, iri: 1, share: 0.12 }
  ];
  const FOG = [0.0025, 0.0035, 0.009];

  // a small seeded random, so the pile has the same make-up on every load
  const rng = function (seed) {
    return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  };

  const buildPile = function (canvas, seed) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) { canvas.hidden = true; return null; }
    const shader = function (type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = shader(gl.VERTEX_SHADER, VERTEX), fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (vs && fs) { gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); }
    if (!vs || !fs || !gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.hidden = true; return null; }
    gl.useProgram(program);
    canvas.addEventListener('webglcontextlost', function () { canvas.hidden = true; });

    const shape = mesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, shape.verts, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.idx, gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos'), aNrm = gl.getAttribLocation(program, 'aNrm');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aNrm);
    gl.vertexAttribPointer(aNrm, 3, gl.FLOAT, false, 24, 12);
    const u = name => gl.getUniformLocation(program, name);
    const loc = {
      proj: u('uProj'), rot: u('uRot'), pos: u('uPos'), scale: u('uScale'), cam: u('uCam'),
      base: u('uBase'), rough: u('uRough'), iri: u('uIri'), ao: u('uAO'), fog: u('uFog'), fogNear: u('uFogNear')
    };
    gl.uniform3fv(loc.fog, FOG);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    // ---------- the bodies ----------
    const rand = rng(1234567 + seed);
    const small = narrow.matches;
    const count = small ? 18 : 30;
    const bodies = [];
    let mi = 0, acc = 0;
    for (let i = 0; i < count; i++) {
      // hand out the materials by share, then shuffle the order below
      acc += 1;
      while (mi < MATERIALS.length - 1 && acc > MATERIALS.slice(0, mi + 1).reduce((s, m) => s + m.share, 0) * count) mi++;
      const s = (0.5 + rand() * 0.42) * (small ? 0.9 : 1);
      const len = 0.6 + rand() * 0.6;
      const th = rand() * Math.PI * 2, ph = Math.acos(rand() * 2 - 1);
      const far = 10 + rand() * 4;
      bodies.push({
        p: [Math.sin(ph) * Math.cos(th) * far, Math.sin(ph) * Math.sin(th) * far, Math.cos(ph) * far * 0.5],
        v: [0, 0, 0],
        q: [rand() - 0.5, rand() - 0.5, rand() - 0.5, rand() - 0.5],
        w: [(rand() - 0.5) * 2, (rand() - 0.5) * 2, (rand() - 0.5) * 2],
        spin: [(rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5],
        s: s, len: len, r: s * Math.max(0.88, 0.5 * len + 0.32), m: MATERIALS[mi], ao: 1
      });
    }
    for (let i = bodies.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1)), m = bodies[i].m;
      bodies[i].m = bodies[j].m; bodies[j].m = m;
    }
    bodies.forEach(b => { const l = Math.hypot(...b.q); b.q = b.q.map(x => x / l); });

    // ---------- the pointer ----------
    const hero = canvas.closest('.hero') || canvas;
    const ptr = { on: false, x: 0, y: 0, lx: 0, ly: 0, down: 0, dx: 0, dy: 0, burst: null };
    const toNdc = function (e) {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
    };
    const isControl = e => e.target && e.target.closest && e.target.closest('a, button, input, textarea, select, label, summary');
    hero.addEventListener('pointermove', function (e) {
      // a mouse pushes as it passes; a finger only while it is down
      if (e.pointerType !== 'mouse' && !ptr.down) return;
      if (reduced && e.pointerType === 'mouse') return;
      const n = toNdc(e);
      if (!ptr.on) { ptr.lx = n[0]; ptr.ly = n[1]; }
      ptr.x = n[0]; ptr.y = n[1]; ptr.on = true;
    });
    hero.addEventListener('pointerleave', function () { ptr.on = false; });
    hero.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || isControl(e)) return;
      const n = toNdc(e);
      ptr.down = performance.now(); ptr.dx = e.clientX; ptr.dy = e.clientY;
      ptr.x = ptr.lx = n[0]; ptr.y = ptr.ly = n[1];
      ptr.on = !reduced;
      hero.classList.add('is-holding');
    });
    const up = function (e) {
      if (!ptr.down) return;
      // a quick press that barely moved is a tap: scatter the pile from that point
      if (e.type === 'pointerup' && performance.now() - ptr.down < 320 && Math.hypot(e.clientX - ptr.dx, e.clientY - ptr.dy) < 12) {
        ptr.burst = toNdc(e);
        hero.classList.add('is-apart');
      }
      ptr.down = 0;
      if (e.pointerType !== 'mouse') ptr.on = false;
      hero.classList.remove('is-holding');
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    // ---------- the simulation ----------
    const sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
    const dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
    const FOV = 30 * Math.PI / 180, TAN = Math.tan(FOV / 2);
    const cam = [0, 0, small ? 19 : 14];
    let aspect = 1;
    const ray = function (ndc) {
      const d = [ndc[0] * TAN * aspect, ndc[1] * TAN, -1], l = Math.hypot(d[0], d[1], d[2]);
      return [d[0] / l, d[1] / l, d[2] / l];
    };

    const step = function (dt, t, lift) {
      const C = small
        ? [0, 1.3 + lift * 6, -lift * 5]
        : [1.9 + Math.sin(t * 0.21) * 0.3, 0.55 + Math.sin(t * 0.33) * 0.22 + lift * 5, -lift * 5];
      const k = 3.2 * (1 - lift * 0.5), damp = Math.exp(-2.3 * dt);
      // pointer: push everything off the line under it, plus a share of how fast it moved
      let pd = null, pv = null;
      if (ptr.on) {
        pd = ray([ptr.x, ptr.y]);
        const span = cam[2] * TAN;
        pv = [(ptr.x - ptr.lx) * span * aspect / Math.max(dt, 0.008), (ptr.y - ptr.ly) * span / Math.max(dt, 0.008)];
      }
      ptr.lx = ptr.x; ptr.ly = ptr.y;
      let burstAt = null;
      if (ptr.burst) {
        const d = ray(ptr.burst), tz = -cam[2] / d[2];
        burstAt = [cam[0] + d[0] * tz, cam[1] + d[1] * tz, 0];
        ptr.burst = null;
      }
      for (const b of bodies) {
        for (let a = 0; a < 3; a++) b.v[a] = b.v[a] * damp - k * (b.p[a] - C[a]) * dt;
        if (pd) {
          const o = sub(b.p, cam), tt = dot(o, pd);
          const off = [o[0] - pd[0] * tt, o[1] - pd[1] * tt, o[2] - pd[2] * tt];
          const d = Math.hypot(off[0], off[1], off[2]), reach = 2.1 + b.r;
          if (d < reach && d > 1e-4) {
            const f = (1 - d / reach) * (1 - d / reach);
            for (let a = 0; a < 3; a++) b.v[a] += off[a] / d * f * 46 * dt;
            b.v[0] += pv[0] * f * 0.12 * dt * 60 * 0.1; b.v[1] += pv[1] * f * 0.12 * dt * 60 * 0.1;
            b.w[0] += (rand() - 0.5) * f * 60 * dt; b.w[1] += (rand() - 0.5) * f * 60 * dt;
          }
        }
        if (burstAt) {
          const o = sub(b.p, burstAt), d = Math.hypot(o[0], o[1], o[2]) || 1;
          const f = 15 * Math.exp(-d * 0.22) + 3;
          for (let a = 0; a < 3; a++) b.v[a] += o[a] / d * f + (rand() - 0.5) * 3;
          for (let a = 0; a < 3; a++) b.w[a] += (rand() - 0.5) * 14;
        }
      }
      // bump off each other; two passes keep the pile from sinking into itself
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < bodies.length; i++) {
          const A = bodies[i];
          for (let j = i + 1; j < bodies.length; j++) {
            const B = bodies[j], o = sub(A.p, B.p), min = A.r + B.r;
            const d2 = dot(o, o);
            if (d2 >= min * min || d2 < 1e-8) continue;
            const d = Math.sqrt(d2), n = [o[0] / d, o[1] / d, o[2] / d], push = (min - d) * 0.5;
            for (let a = 0; a < 3; a++) { A.p[a] += n[a] * push; B.p[a] -= n[a] * push; }
            const rv = sub(A.v, B.v), vn = dot(rv, n);
            if (vn < 0) {
              const imp = -1.35 * vn * 0.5;
              for (let a = 0; a < 3; a++) { A.v[a] += n[a] * imp; B.v[a] -= n[a] * imp; }
              // a glancing knock sets them turning
              const tan = [rv[1] * n[2] - rv[2] * n[1], rv[2] * n[0] - rv[0] * n[2], rv[0] * n[1] - rv[1] * n[0]];
              for (let a = 0; a < 3; a++) { A.w[a] += tan[a] * 0.25; B.w[a] -= tan[a] * 0.25; }
            }
          }
        }
      }
      const wdamp = Math.exp(-1.6 * dt);
      for (const b of bodies) {
        for (let a = 0; a < 3; a++) {
          b.p[a] += b.v[a] * dt;
          b.w[a] = b.spin[a] + (b.w[a] - b.spin[a]) * wdamp;
        }
        // turn by the angular velocity: q += 0.5 * (w, 0) * q
        const q = b.q, w = b.w;
        const qx = q[0] + 0.5 * dt * (w[0] * q[3] + w[1] * q[2] - w[2] * q[1]);
        const qy = q[1] + 0.5 * dt * (w[1] * q[3] + w[2] * q[0] - w[0] * q[2]);
        const qz = q[2] + 0.5 * dt * (w[2] * q[3] + w[0] * q[1] - w[1] * q[0]);
        const qw = q[3] - 0.5 * dt * (w[0] * q[0] + w[1] * q[1] + w[2] * q[2]);
        const l = Math.hypot(qx, qy, qz, qw);
        b.q = [qx / l, qy / l, qz / l, qw / l];
      }
      // a body deep in the pile gets less light
      for (const b of bodies) {
        let near = 0;
        for (const o of bodies) {
          if (o === b) continue;
          const d = Math.hypot(b.p[0] - o.p[0], b.p[1] - o.p[1], b.p[2] - o.p[2]);
          if (d < (b.r + o.r) * 1.3) near += 1 - d / ((b.r + o.r) * 1.3);
        }
        b.ao += (Math.max(0.5, 1 - near * 0.11) - b.ao) * 0.2;
      }
    };

    // reduced motion: start with the pile already settled
    if (reduced) for (let i = 0; i < 400; i++) step(1 / 60, i / 60, 0);

    const proj = new Float32Array(16), rot = new Float32Array(9);
    const perspective = function () {
      const f = 1 / TAN, near = 1, far = 60;
      proj.fill(0);
      proj[0] = f / aspect; proj[5] = f;
      proj[10] = (far + near) / (near - far); proj[11] = -1;
      proj[14] = 2 * far * near / (near - far);
    };

    const start = performance.now();
    let quality = 1, slow = 0, last = 0, simT = 0, apart = 0;
    // ponytail: quality only ever steps down; a GPU that struggled once keeps the lighter load
    return function (now, visible) {
      if (last && now - start > 2000) slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && quality > 0.45) { quality = Math.max(0.45, quality * 0.75); slow = 0; }
      const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
      last = visible ? now : 0;
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.6e6 / (cw * ch || 1))) * quality;
      const w = Math.round(cw * scale), h = Math.round(ch * scale);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      aspect = w / h;

      // how far the hero has scrolled away, 0 to 1
      const hr = hero.getBoundingClientRect();
      const lift = Math.min(1, Math.max(0, -hr.top / (hr.height || 1)));
      simT += dt * (reduced ? 0.3 : 1);
      // two half steps a frame keep fast knocks from passing straight through
      step(dt / 2, simT, lift);
      step(dt / 2, simT, lift);
      if (hero.classList.contains('is-apart') && (apart += dt) > 1.6) { hero.classList.remove('is-apart'); apart = 0; }

      perspective();
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(loc.proj, false, proj);
      gl.uniform3fv(loc.cam, cam);
      gl.uniform1f(loc.fogNear, cam[2] - 2);
      for (const b of bodies) {
        const x = b.q[0], y = b.q[1], z = b.q[2], qw = b.q[3];
        rot[0] = 1 - 2 * (y * y + z * z); rot[1] = 2 * (x * y + z * qw); rot[2] = 2 * (x * z - y * qw);
        rot[3] = 2 * (x * y - z * qw); rot[4] = 1 - 2 * (x * x + z * z); rot[5] = 2 * (y * z + x * qw);
        rot[6] = 2 * (x * z + y * qw); rot[7] = 2 * (y * z - x * qw); rot[8] = 1 - 2 * (x * x + y * y);
        gl.uniformMatrix3fv(loc.rot, false, rot);
        gl.uniform3fv(loc.pos, b.p);
        gl.uniform3f(loc.scale, b.s, b.s, b.s * b.len);
        gl.uniform3fv(loc.base, b.m.base);
        gl.uniform1f(loc.rough, b.m.rough);
        gl.uniform1f(loc.iri, b.m.iri);
        gl.uniform1f(loc.ao, b.ao);
        gl.drawElements(gl.TRIANGLES, shape.idx.length, gl.UNSIGNED_SHORT, 0);
      }
      canvas.classList.add('is-drawn');
    };
  };


  // ---------- the prism field (Dec 17, 2026, evening) ----------
  // A floor of triangular columns, tiled edge to edge the way triangles tile, that moves like
  // water: a long swell rolls in towards the viewer, the cursor (or, when no one is pointing,
  // a slow drifting point) holds up a mound that leaves a wake as it moves, and a click or a
  // tap drops in like a stone, throwing up a splash and rings that spread, cross and fade.
  // The columns the pointer stirs up light up in the brand blue on their tops. The ripples are
  // a real wave simulation over the grid, run on the CPU (a few thousand cells is cheap). Every column is
  // one instanced draw, and all the movement is worked out on the GPU from a few numbers,
  // so it stays cheap even with a couple of thousand prisms.
  const FIELD_VERTEX = `
attribute vec3 aPos;
attribute vec3 aNrm;
attribute vec4 aInst;
attribute float aMat;
attribute float aH;
uniform mat4 uVP;
uniform float uT;
uniform float uSc;
uniform float uLift;
varying vec3 vN;
varying vec3 vW;
varying vec3 vBase;
varying float vRough;
varying float vIri;
varying float vGlow;
// one train of swell rolling in towards the viewer: deep-water speed (longer waves travel
// faster) and crests a little sharper than the troughs, as on real water
float swell(vec2 c, vec2 dir, float k, float a) {
  float th = dot(c, normalize(dir)) * k - sqrt(9.8 * k) * 0.42 * uT;
  return a * (2.0 * pow(0.5 + 0.5 * cos(th), 1.7) - 0.75);
}
void main() {
  vec2 c = aInst.xy;
  float sw = swell(c, vec2(0.18, 1.0), 0.42, 0.42) + swell(c, vec2(-0.5, 1.0), 0.75, 0.2) + swell(c, vec2(0.75, 1.0), 1.4, 0.07);
  float h = sw + aH;
  // what the pointer stirs up glows; the swell only catches a little light on its crests
  vGlow = clamp(smoothstep(0.3, 1.5, aH + sw * 0.35) + 0.18 * smoothstep(0.45, 0.85, sw), 0.0, 1.0);
  h -= uLift * 4.0;
  float fs = aInst.z > 0.5 ? -1.0 : 1.0;
  float y = aPos.z > 0.0 ? h - (0.5 - aPos.z) * uSc : -7.0 + (aPos.z + 0.5) * uSc;
  vec3 p = vec3(c.x + aPos.x * fs * uSc, y, c.y - aPos.y * fs * uSc);
  vW = p;
  vN = vec3(aNrm.x * fs, aNrm.z, -aNrm.y * fs);
  vIri = 0.0;
  if (aMat < 0.5) { vBase = vec3(0.012, 0.014, 0.022); vRough = 0.1; }
  else if (aMat < 1.5) { vBase = vec3(0.0, 0.0595, 1.0); vRough = 0.18; }
  else if (aMat < 2.5) { vBase = vec3(0.86, 0.88, 0.93); vRough = 0.3; }
  else { vBase = vec3(1.0); vRough = 0.1; vIri = 1.0; }
  gl_Position = uVP * vec4(p, 1.0);
}`;

  const FIELD_FRAGMENT = `
precision highp float;
varying vec3 vN;
varying vec3 vW;
varying vec3 vBase;
varying float vRough;
varying float vIri;
varying float vGlow;
uniform vec3 uCam;
uniform vec2 uFogR;
uniform vec2 uRes;
uniform float uNarrow;

vec3 env(vec3 d, float r) {
  float s = 0.04 + r * 0.45;
  vec3 c = mix(vec3(0.004, 0.006, 0.014), vec3(0.05, 0.07, 0.16), smoothstep(-0.6, 0.9, d.y));
  c += vec3(0.12, 0.14, 0.2) * smoothstep(0.25, 0.0, abs(d.y - 0.05)) * 0.6;
  float top = smoothstep(0.62 - s, 0.7 + s, d.y) * smoothstep(0.62 + s, 0.38 - s, abs(d.x + 0.12));
  c += vec3(1.7) * top;
  float left = smoothstep(0.84 - s, 0.92, -d.x) * smoothstep(0.7 + s, 0.28 - s, abs(d.y - 0.12));
  c += vec3(0.35, 0.55, 1.5) * left;
  float right = smoothstep(0.86 - s, 0.94, d.x) * smoothstep(0.55 + s, 0.18 - s, abs(d.y - 0.25));
  c += vec3(1.25, 1.15, 1.0) * right;
  c += vec3(0.0, 0.025, 0.22) * smoothstep(-0.1, -0.85, d.y);
  return c;
}

void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(uCam - vW);
  float nv = dot(n, v);
  if (nv < 0.0) { n = -n; nv = -nv; }
  vec3 r = reflect(-v, n);
  float fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
  vec3 L = normalize(vec3(-0.45, 0.8, 0.55));
  vec3 base = vBase;
  if (vIri > 0.5) {
    vec3 ph = vec3(0.0, 0.33, 0.67) + (1.0 - nv) * 0.9 + dot(n, vec3(0.3, 0.5, 0.2)) * 0.25 + vW.x * 0.05 + 0.55;
    base = 0.5 + 0.5 * cos(6.2832 * ph);
    base = mix(vec3(0.55, 0.6, 0.75), base * base, 0.55);
  }
  vec3 hemi = mix(vec3(0.03, 0.05, 0.12), vec3(0.32, 0.34, 0.4), 0.5 + 0.5 * n.y);
  float key = max(dot(n, L), 0.0);
  float fill = max(dot(n, normalize(vec3(0.8, 0.1, 0.6))), 0.0);
  // columns low in the field sit in each other's shadow
  float ao = mix(0.35, 1.0, smoothstep(-1.2, 0.4, vW.y));
  vec3 col = base * (key * vec3(1.0, 0.97, 0.92) + fill * vec3(0.25, 0.3, 0.45) + hemi) * ao;
  col += env(r, vRough) * (vIri > 0.5 ? mix(vec3(fr), base, 0.35) * 1.2 + 0.08 : vec3(fr)) * mix(1.0, ao, 0.6);
  float hl = pow(max(dot(n, normalize(L + v)), 0.0), mix(160.0, 24.0, vRough));
  col += vec3(1.0, 0.98, 0.95) * hl * (1.0 - vRough) * 1.3 * ao;
  // the tops of the columns that rise highest light up in the brand blue
  float cap = smoothstep(0.7, 0.95, n.y);
  col += mix(vec3(0.08, 0.38, 2.8), base * 1.8, vIri) * vGlow * cap;
  col += vec3(0.0, 0.1, 0.8) * vGlow * (1.0 - cap) * (0.3 + 0.5 * smoothstep(-1.0, 1.5, vW.y));
  col = 1.0 - exp(-col * 1.15);
  // fade into the hero towards the horizon, and away from the words
  float a = 1.0 - smoothstep(uFogR.x, uFogR.y, distance(vW, uCam));
  vec2 uv = gl_FragCoord.xy / uRes;
  float words = uNarrow > 0.5
    ? smoothstep(0.26, 0.5, uv.y)
    : 1.0 - 0.6 * (1.0 - smoothstep(0.3, 0.62, uv.x)) * (1.0 - smoothstep(0.3, 0.6, uv.y));
  a *= words;
  gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)) * a, a);
}`;

  const buildField = function (canvas, seed) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) { canvas.hidden = true; return null; }
    const inst = gl.getExtension('ANGLE_instanced_arrays');
    if (!inst) return buildPile(canvas, seed);
    const shader = function (type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = shader(gl.VERTEX_SHADER, FIELD_VERTEX), fs = shader(gl.FRAGMENT_SHADER, FIELD_FRAGMENT);
    const program = gl.createProgram();
    if (vs && fs) { gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); }
    if (!vs || !fs || !gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.hidden = true; return null; }
    gl.useProgram(program);
    canvas.addEventListener('webglcontextlost', function () { canvas.hidden = true; });

    const small = narrow.matches;
    const shape = mesh(4, 3);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, shape.verts, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.idx, gl.STATIC_DRAW);
    const A = name => gl.getAttribLocation(program, name);
    const aPos = A('aPos'), aNrm = A('aNrm'), aInst = A('aInst'), aMat = A('aMat'), aH = A('aH');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aNrm);
    gl.vertexAttribPointer(aNrm, 3, gl.FLOAT, false, 24, 12);
    const u = name => gl.getUniformLocation(program, name);
    const loc = { vp: u('uVP'), t: u('uT'), sc: u('uSc'), lift: u('uLift'), cam: u('uCam'), fog: u('uFogR'), res: u('uRes'), narrow: u('uNarrow') };

    // the floor: triangles side S, alternately pointing back and forward, edge to edge
    const S = small ? 1.05 : 0.95, RH = S * Math.sqrt(3) / 2;
    gl.uniform1f(loc.sc, S / Math.sqrt(3) * 0.97);
    gl.uniform1f(loc.narrow, small ? 1 : 0);
    const eye = small ? [0, 13, 10] : [0, 10.5, 11];
    const look = small ? [0, 0, -3.2] : [0.6, 0, -2.6];
    gl.uniform3fv(loc.cam, eye);
    gl.uniform2f(loc.fog, small ? 16.5 : 14.5, small ? 24 : 19.5);

    // view and projection
    const FOV = (small ? 40 : 32) * Math.PI / 180, TAN = Math.tan(FOV / 2);
    const fwd = [look[0] - eye[0], look[1] - eye[1], look[2] - eye[2]];
    let l = Math.hypot(...fwd); fwd.forEach((x, i) => (fwd[i] = x / l));
    const right = [-fwd[2], 0, fwd[0]]; l = Math.hypot(...right); right.forEach((x, i) => (right[i] = x / l));
    const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
    const vp = new Float32Array(16);
    let aspect = 0;
    const makeVP = function () {
      const f = 1 / TAN, near = 1, far = 60, P = [f / aspect, f, (far + near) / (near - far), 2 * far * near / (near - far)];
      const V = [right, up, fwd.map(x => -x)];
      const t = V.map(r => -(r[0] * eye[0] + r[1] * eye[1] + r[2] * eye[2]));
      // column-major P * V
      for (let c = 0; c < 3; c++) {
        vp[c * 4 + 0] = P[0] * V[0][c]; vp[c * 4 + 1] = P[1] * V[1][c];
        vp[c * 4 + 2] = P[2] * V[2][c]; vp[c * 4 + 3] = -V[2][c];
      }
      vp[12] = P[0] * t[0]; vp[13] = P[1] * t[1]; vp[14] = P[2] * t[2] + P[3]; vp[15] = -t[2];
    };
    const onScreen = function (x, y, z, m) {
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
      const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      return cw > 0.5 && Math.abs(cx / cw) < 1 + m && cy / cw < 1 + m && cy / cw > -1 - m * 2;
    };

    // The water: every column is one cell of a wave simulation on the triangle grid. A cell
    // is pulled towards the level of its three edge neighbours, so a push travels outward as
    // a ring, spreads, crosses other rings and dies away, the way ripples do on a pond.
    const instBuf = gl.createBuffer(), hBuf = gl.createBuffer();
    let count = 0, cx = null, cz = null, nb = null, edge = null, hh = null, vv = null;
    const layout = function () {
      const rand = rng(7654321 + seed), data = [], cells = [], at = new Map();
      for (let j = -40; j < 14; j++) {
        for (let i = -60; i <= 60; i++) {
          const down = (i + j) & 1, x = i * S / 2, z = j * RH + (down ? RH / 3 : 2 * RH / 3);
          const pick = rand(), sd = rand();
          if (!onScreen(x, 0, z, 0.35) && !onScreen(x, 2.5, z, 0.35) && !onScreen(x, -1.5, z, 0.35)) continue;
          at.set(i + ',' + j, cells.length);
          cells.push([i, j, down]);
          data.push(x, z, down, sd, pick < 0.93 ? 0 : pick < 0.98 ? 1 : 3);
        }
      }
      count = cells.length;
      cx = new Float32Array(count); cz = new Float32Array(count);
      nb = new Int32Array(count * 3); edge = new Uint8Array(count);
      hh = new Float32Array(count); vv = new Float32Array(count);
      cells.forEach(function (c, n) {
        cx[n] = data[n * 5]; cz[n] = data[n * 5 + 1];
        // left, right, and across the flat side: the row behind for a forward-pointing
        // triangle, the row in front for one pointing back
        const keys = [(c[0] - 1) + ',' + c[1], (c[0] + 1) + ',' + c[1], c[0] + ',' + (c[1] + (c[2] ? -1 : 1))];
        keys.forEach(function (k, m) {
          const o = at.has(k) ? at.get(k) : -1;
          nb[n * 3 + m] = o;
          if (o < 0) edge[n] = 1;
        });
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aInst);
      gl.vertexAttribPointer(aInst, 4, gl.FLOAT, false, 20, 0);
      inst.vertexAttribDivisorANGLE(aInst, 1);
      gl.enableVertexAttribArray(aMat);
      gl.vertexAttribPointer(aMat, 1, gl.FLOAT, false, 20, 16);
      inst.vertexAttribDivisorANGLE(aMat, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, hBuf);
      gl.bufferData(gl.ARRAY_BUFFER, hh, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aH);
      gl.vertexAttribPointer(aH, 1, gl.FLOAT, false, 4, 0);
      inst.vertexAttribDivisorANGLE(aH, 1);
    };
    // wave speed about 5 units a second across cells about 0.55 apart
    const SPACE = S / Math.sqrt(3), C2 = 26 / (SPACE * SPACE);
    const simulate = function (dt, hx, hz, hs, splash) {
      for (let n = 0; n < count; n++) {
        const x = cx[n] - hx, z = cz[n] - hz, d2 = x * x + z * z;
        let f = 0;
        for (let m = 0; m < 3; m++) { const o = nb[n * 3 + m]; f += (o < 0 ? 0 : hh[o]) - hh[n]; }
        let a = C2 * f - 0.35 * hh[n];
        // under the pointer the water is held up in a mound; moving it leaves a wake
        if (hs > 0.01 && d2 < 16) a += (hs * 2.3 * Math.exp(-d2 / 3.2) - hh[n]) * 34 * Math.exp(-d2 / 2.2);
        vv[n] = (vv[n] + a * dt) * (edge[n] ? 0.9 : 1 - 0.45 * dt);
        if (splash) { const sx = cx[n] - splash[0], sz = cz[n] - splash[1]; vv[n] += splash[2] * Math.exp(-(sx * sx + sz * sz) / 0.7); }
      }
      for (let n = 0; n < count; n++) hh[n] += vv[n] * dt;
    };
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);

    // ---------- the pointer ----------
    const hero = canvas.closest('.hero') || canvas;
    const ptr = { on: false, x: 0, y: 0, down: 0, dx: 0, dy: 0, tap: null, moved: 0 };
    const toNdc = function (e) {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
    };
    const isControl = e => e.target && e.target.closest && e.target.closest('a, button, input, textarea, select, label, summary');
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' && !ptr.down) return;
      if (reduced && e.pointerType === 'mouse') return;
      const n = toNdc(e);
      if (ptr.on) ptr.moved += Math.hypot(n[0] - ptr.x, n[1] - ptr.y);
      ptr.x = n[0]; ptr.y = n[1]; ptr.on = true;
    });
    hero.addEventListener('pointerleave', function () { ptr.on = false; });
    hero.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || isControl(e)) return;
      const n = toNdc(e);
      ptr.down = performance.now(); ptr.dx = e.clientX; ptr.dy = e.clientY;
      ptr.x = n[0]; ptr.y = n[1]; ptr.on = !reduced;
    });
    const release = function (e) {
      if (!ptr.down) return;
      // a quick press that barely moved is a tap: send a wave out from that spot
      if (e.type === 'pointerup' && performance.now() - ptr.down < 320 && Math.hypot(e.clientX - ptr.dx, e.clientY - ptr.dy) < 12) {
        ptr.tap = toNdc(e);
        hero.classList.add('is-apart');
      }
      ptr.down = 0;
      if (e.pointerType !== 'mouse') ptr.on = false;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    // where a point on the screen lands on the floor
    const floor = function (ndc) {
      const d = [0, 0, 0];
      for (let a = 0; a < 3; a++) d[a] = fwd[a] + right[a] * ndc[0] * TAN * aspect + up[a] * ndc[1] * TAN;
      if (d[1] > -0.02) d[1] = -0.02;
      const t = (0.4 - eye[1]) / d[1];
      return [eye[0] + d[0] * t, eye[2] + d[2] * t];
    };

    const hill = { x: 0, z: 0, s: 0 };
    const start = performance.now();
    let quality = 1, slow = 0, last = 0, simT = 0, apart = 0;
    return function (now, visible) {
      if (last && now - start > 2000) slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && quality > 0.45) { quality = Math.max(0.45, quality * 0.75); slow = 0; }
      const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
      last = visible ? now : 0;
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.6e6 / (cw * ch || 1))) * quality;
      const w = Math.round(cw * scale), h = Math.round(ch * scale);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      if (Math.abs(w / h - aspect) > 0.01) { aspect = w / h; makeVP(); layout(); }

      simT += dt * (reduced ? 0.3 : 1);
      // the hill follows the pointer, or wanders slowly when no one is pointing
      let tx, tz, ts;
      if (ptr.on) {
        const p = floor([ptr.x, ptr.y]);
        tx = p[0]; tz = p[1]; ts = 1 + Math.min(ptr.moved * 3, 0.5);
      } else {
        tx = (small ? 2.2 : 4.5) * Math.sin(simT * 0.23) + (small ? 0 : 2);
        tz = -3 + 2.6 * Math.sin(simT * 0.31 + 1.3);
        ts = reduced ? 0 : 0.75;
      }
      ptr.moved *= Math.exp(-dt * 4);
      const kf = 1 - Math.exp(-dt * (ptr.on ? 7 : 1.5));
      hill.x += (tx - hill.x) * kf; hill.z += (tz - hill.z) * kf; hill.s += (ts - hill.s) * (1 - Math.exp(-dt * 3));
      let splash = null;
      if (ptr.tap) {
        // a tap drops into the water like a stone: a sharp kick, then rings
        const p = floor(ptr.tap);
        splash = [p[0], p[1], reduced ? 12 : 25];
        ptr.tap = null;
      }
      // fixed small steps keep the water stable whatever the frame rate
      const steps = Math.max(1, Math.round(dt * (reduced ? 0.4 : 1) / (1 / 180)));
      const sdt = dt * (reduced ? 0.4 : 1) / steps;
      for (let k = 0; k < steps; k++) simulate(sdt, hill.x, hill.z, hill.s, k === 0 ? splash : null);
      gl.bindBuffer(gl.ARRAY_BUFFER, hBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, hh);
      if (hero.classList.contains('is-apart') && (apart += dt) > 1.6) { hero.classList.remove('is-apart'); apart = 0; }
      const hr = hero.getBoundingClientRect();
      const lift = Math.min(1, Math.max(0, -hr.top / (hr.height || 1)));

      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(loc.vp, false, vp);
      gl.uniform1f(loc.t, simT);
      gl.uniform1f(loc.lift, lift);
      gl.uniform2f(loc.res, w, h);
      inst.drawElementsInstancedANGLE(gl.TRIANGLES, shape.idx.length, gl.UNSIGNED_SHORT, 0, count);
      canvas.classList.add('is-drawn');
    };
  };

  // The field is the hero; ?hero=pile on the address brings back the prism pile to compare.
  const pile = typeof location !== 'undefined' && /[?&]hero=pile\b/.test(location.search);
  const build = pile ? buildPile : buildField;
  if (pile) {
    const fine = document.querySelector('.hero-hold .h-fine'), touch = document.querySelector('.hero-hold .h-touch');
    if (fine) fine.innerHTML = 'Move to push them<br>Click to scatter';
    if (touch) touch.innerHTML = 'Tap the prisms<br>to scatter them';
  }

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
