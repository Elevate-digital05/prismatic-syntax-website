/* 3D lab, round two: playful directions built for the reward of touching them.
   Each is plain canvas 2D (no shaders), so it runs wherever a canvas does.
   Every factory takes (canvas, P, input): P is the pointer in 0..1 of the stage with
   down/inside flags and a list of taps; input.target is 1 while held.
   It returns draw(t, hold, dt). */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const rand = (a, b) => a + Math.random() * (b - a);
  const backOut = function (x) { if (x >= 1) return 1; const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const buzz = function (pattern) { if (navigator.vibrate) { try { navigator.vibrate(pattern); } catch (e) { /* some browsers refuse without a gesture */ } } };

  // as sharp as the screen, capped at 2x and about a million pixels
  function fit(canvas) {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1e6 / (cw * ch || 1)));
    const w = Math.round(cw * scale), h = Math.round(ch * scale);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    return [canvas.width, canvas.height];
  }
  function ctx2d(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas is not available');
    return ctx;
  }
  // sparks shared by several directions: position, velocity, hue, life, size
  function Sparks() {
    const list = [];
    return {
      add: function (x, y, vx, vy, hue, life, size, grav) { if (list.length < 900) list.push({ x, y, vx, vy, hue, life, age: 0, size, grav: grav || 0 }); },
      step: function (dt, drag) {
        for (let i = list.length - 1; i >= 0; i--) {
          const s = list[i];
          s.age += dt;
          if (s.age >= s.life) { list.splice(i, 1); continue; }
          const k = Math.exp(-(drag || 1.5) * dt);
          s.vx *= k; s.vy = s.vy * k + s.grav * dt;
          s.x += s.vx * dt; s.y += s.vy * dt;
        }
      },
      draw: function (ctx, W, H, U) {
        ctx.globalCompositeOperation = 'lighter';
        for (const s of list) {
          const a = 1 - s.age / s.life;
          ctx.fillStyle = 'hsla(' + s.hue + ',95%,' + (55 + 25 * a) + '%,' + a + ')';
          const r = s.size * U * (0.4 + 0.6 * a);
          ctx.beginPath(); ctx.arc(s.x * W, s.y * H, r, 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      },
      get count() { return list.length; },
    };
  }

  // ---------- glass bubbles: tap to pop, hold to pull them in ----------
  function pop(canvas, P, input) {
    const ctx = ctx2d(canvas);
    const sparks = Sparks(), rings = [];
    const orbs = [];
    let popped = 0, label = 0;
    const place = function (o, t, first) {
      o.r = rand(0.045, 0.085); o.x = rand(0.15, 0.85); o.y = rand(0.15, 0.85);
      o.vx = 0; o.vy = 0; o.hue = rand(190, 330); o.ph = rand(0, TAU);
      o.born = first ? t - rand(0, 0.6) : t + rand(0.4, 1.2); o.dead = false;
    };
    for (let i = 0; i < 13; i++) { const o = {}; place(o, 0, true); orbs.push(o); }
    const burst = function (o, t) {
      o.dead = true; popped++; label = t;
      for (let i = 0; i < 38; i++) {
        const a = rand(0, TAU), v = rand(0.25, 0.9);
        sparks.add(o.x, o.y, Math.cos(a) * v, Math.sin(a) * v, o.hue + rand(-70, 70), rand(0.6, 1.1), rand(0.004, 0.009), 0.7);
      }
      rings.push({ x: o.x, y: o.y, r: o.r, t0: t, hue: o.hue });
      buzz(8);
      place(o, t, false);
    };
    return function (t, hold, dt) {
      const [W, H] = fit(canvas), U = Math.min(W, H);
      // taps pop whatever bubble they land on
      while (P.taps.length) {
        const [tx, ty] = P.taps.shift();
        for (const o of orbs) if (!o.dead && t > o.born && Math.hypot(tx - o.x, (ty - o.y) * H / W) < o.r * 1.1) { burst(o, t); break; }
      }
      for (const o of orbs) {
        if (t < o.born) continue;
        o.dead = false;
        // drift, keep clear of the pointer, or gather to it while held
        o.vx += Math.cos(t * 0.7 + o.ph) * 0.03 * dt;
        o.vy += Math.sin(t * 0.9 + o.ph) * 0.03 * dt;
        if (P.inside) {
          const dx = P.x - o.x, dy = P.y - o.y, d = Math.hypot(dx, dy) + 1e-4;
          if (hold > 0.05) { o.vx += dx / d * 2.5 * hold * dt; o.vy += dy / d * 2.5 * hold * dt; }
          else if (d < 0.16) { o.vx -= dx / d * 1.2 * dt; o.vy -= dy / d * 1.2 * dt; }
        }
        for (const b of orbs) {
          if (b === o || t < b.born) continue;
          const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) + 1e-4, min = o.r + b.r;
          if (d < min) { o.vx += dx / d * (min - d) * 40 * dt; o.vy += dy / d * (min - d) * 40 * dt; }
        }
        const k = Math.exp(-1.6 * dt);
        o.vx *= k; o.vy *= k;
        o.x += o.vx * dt; o.y += o.vy * dt;
        if (o.x < o.r) { o.x = o.r; o.vx = Math.abs(o.vx); } if (o.x > 1 - o.r) { o.x = 1 - o.r; o.vx = -Math.abs(o.vx); }
        if (o.y < o.r) { o.y = o.r; o.vy = Math.abs(o.vy); } if (o.y > 1 - o.r) { o.y = 1 - o.r; o.vy = -Math.abs(o.vy); }
      }
      sparks.step(dt, 1.8);

      ctx.clearRect(0, 0, W, H);
      for (let i = rings.length - 1; i >= 0; i--) {
        const g = rings[i], a = (t - g.t0) / 0.5;
        if (a >= 1) { rings.splice(i, 1); continue; }
        ctx.strokeStyle = 'hsla(' + g.hue + ',100%,80%,' + (1 - a) + ')';
        ctx.lineWidth = U * 0.006 * (1 - a);
        ctx.beginPath(); ctx.arc(g.x * W, g.y * H, (g.r + a * 0.12) * U, 0, TAU); ctx.stroke();
      }
      for (const o of orbs) {
        if (t < o.born) continue;
        const R = o.r * U * backOut(clamp((t - o.born) / 0.55, 0, 1)) * (1 + 0.03 * Math.sin(t * 3 + o.ph));
        if (R <= 1) continue;
        const x = o.x * W, y = o.y * H, hue = o.hue + 40 * Math.sin(t * 0.6 + o.ph);
        const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.04, x, y, R);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.22, 'hsla(' + hue + ',90%,72%,0.55)');
        g.addColorStop(0.78, 'hsla(' + (hue + 50) + ',90%,55%,0.16)');
        g.addColorStop(1, 'hsla(' + (hue - 30) + ',100%,75%,0.55)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'hsla(' + hue + ',100%,85%,0.5)';
        ctx.lineWidth = Math.max(1, R * 0.04);
        ctx.stroke();
      }
      sparks.draw(ctx, W, H, U);
      if (popped) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.45 * Math.max(0, 1 - (t - label) * 2)) + ')';
        ctx.font = '600 ' + Math.round(U * 0.032 * (1 + 0.25 * Math.max(0, 1 - (t - label) * 4))) + 'px "Inter Tight", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(popped + ' popped', U * 0.04, U * 0.07);
      }
    };
  }

  // ---------- light painting: draw with light, hold to throw sparks ----------
  function trail(canvas, P, input) {
    const ctx = ctx2d(canvas);
    const sparks = Sparks();
    const pts = [];
    const LIFE = 1.2;
    let lastTarget = 0;
    return function (t, hold, dt) {
      const [W, H] = fit(canvas), U = Math.min(W, H);
      // nobody drawing: a pen draws a slow figure of its own so the stage is never empty
      const x = P.inside ? P.x : 0.5 + 0.32 * Math.sin(t * 1.3);
      const y = P.inside ? P.y : 0.5 + 0.3 * Math.sin(t * 1.9 + 1);
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(x - last.x, y - last.y) > 0.002) pts.push({ x, y, t });
      while (pts.length && t - pts[0].t > LIFE) pts.shift();
      const hue = (t * 160) % 360;
      if (input.target) for (let i = 0; i < 3; i++) { const a = rand(0, TAU), v = rand(0.1, 0.5); sparks.add(x, y, Math.cos(a) * v, Math.sin(a) * v, hue + rand(-40, 40), rand(0.4, 0.9), rand(0.003, 0.007), 0.4); }
      // let go after a hold and the whole line bursts
      if (lastTarget && !input.target) {
        for (let i = 0; i < pts.length; i += 2) { const p = pts[i], a = rand(0, TAU), v = rand(0.1, 0.6); sparks.add(p.x, p.y, Math.cos(a) * v, Math.sin(a) * v, (p.t * 160) % 360, rand(0.5, 1.1), rand(0.004, 0.008), 0.5); }
        buzz(12);
      }
      lastTarget = input.target;
      sparks.step(dt, 1.4);

      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], age = clamp((t - b.t) / LIFE, 0, 1);
          const w = (1 - age) * U * 0.022 * (1 + hold * 1.4);
          ctx.strokeStyle = 'hsla(' + ((b.t * 160) % 360) + ',95%,' + (pass ? 70 : 60) + '%,' + (pass ? 0.9 * (1 - age) : 0.14 * (1 - age)) + ')';
          ctx.lineWidth = pass ? w : w * 3.2;
          ctx.beginPath(); ctx.moveTo(a.x * W, a.y * H); ctx.lineTo(b.x * W, b.y * H); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      sparks.draw(ctx, W, H, U);
    };
  }

  // ---------- squishy blob: poke it, hold to inflate, let go to splash ----------
  function jelly(canvas, P, input) {
    const ctx = ctx2d(canvas);
    const N = 28;
    const pts = [];
    for (let i = 0; i < N; i++) pts.push({ a: i / N * TAU, x: 0.5, y: 0.5, vx: 0, vy: 0 });
    const c = { x: 0.5, y: 0.5, vx: 0, vy: 0 };
    const drops = [];
    let lastTarget = 0, held = 0;
    return function (t, hold, dt) {
      const [W, H] = fit(canvas), U = Math.min(W, H);
      const sx = U / W, sy = U / H;
      // the blob leans towards the pointer but stays near the middle
      const tx = 0.5 + (P.inside ? (P.x - 0.5) * 0.35 : 0.05 * Math.sin(t * 0.7));
      const ty = 0.5 + (P.inside ? (P.y - 0.5) * 0.35 : 0.05 * Math.sin(t * 0.9));
      c.vx += (tx - c.x) * 30 * dt; c.vy += (ty - c.y) * 30 * dt;
      const kc = Math.exp(-6 * dt); c.vx *= kc; c.vy *= kc;
      c.x += c.vx * dt; c.y += c.vy * dt;
      const R = 0.2 * (1 + 0.35 * hold) * (1 + 0.02 * Math.sin(t * 2.2));
      held = input.target ? held + dt : held;
      for (let i = 0; i < N; i++) {
        const p = pts[i], prev = pts[(i + N - 1) % N], next = pts[(i + 1) % N];
        const wob = 1 + 0.025 * Math.sin(t * 3 + p.a * 3);
        const rx = c.x + Math.cos(p.a) * R * wob * sx, ry = c.y + Math.sin(p.a) * R * wob * sy;
        let fx = (rx - p.x) * 120 + ((prev.x + next.x) / 2 - p.x) * 40;
        let fy = (ry - p.y) * 120 + ((prev.y + next.y) / 2 - p.y) * 40;
        // a fingertip pushes the skin in where it touches
        if (P.inside) {
          const dx = (p.x - P.x) / sx, dy = (p.y - P.y) / sy, d = Math.hypot(dx, dy);
          if (d < 0.1) { const push = (0.1 - d) * 900; fx += dx / (d + 1e-4) * push * sx; fy += dy / (d + 1e-4) * push * sy; }
        }
        p.vx = (p.vx + fx * dt) * Math.exp(-8 * dt);
        p.vy = (p.vy + fy * dt) * Math.exp(-8 * dt);
      }
      for (const p of pts) { p.x += p.vx * dt; p.y += p.vy * dt; }
      // let go after a proper hold: droplets fly off and fall back in
      if (lastTarget && !input.target && held > 0.4) {
        for (let i = 0; i < 12; i++) {
          const p = pts[Math.floor(rand(0, N))], a = Math.atan2(p.y - c.y, p.x - c.x) + rand(-0.4, 0.4), v = rand(0.5, 1.1);
          drops.push({ x: p.x, y: p.y, vx: Math.cos(a) * v * sx, vy: Math.sin(a) * v * sy, r: rand(0.015, 0.035), hue: rand(200, 320), age: 0 });
        }
        for (const p of pts) { p.vx += (p.x - c.x) * 6; p.vy += (p.y - c.y) * 6; }
        buzz([10, 40, 10]);
      }
      if (!input.target) held = 0;
      lastTarget = input.target;
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.age += dt;
        d.vx += (c.x - d.x) * 9 * dt; d.vy += (c.y - d.y) * 9 * dt;
        d.vx *= Math.exp(-1.5 * dt); d.vy *= Math.exp(-1.5 * dt);
        d.x += d.vx * dt; d.y += d.vy * dt;
        if (d.age > 0.35 && Math.hypot((d.x - c.x) / sx, (d.y - c.y) / sy) < R * 0.9) {
          // merging back in gives the skin a little kick
          for (const p of pts) { p.vx += (p.x - c.x) * 1.2; p.vy += (p.y - c.y) * 1.2; }
          drops.splice(i, 1);
        }
      }

      ctx.clearRect(0, 0, W, H);
      const cx = c.x * W, cy = c.y * H, RU = R * U;
      const glow = ctx.createRadialGradient(cx, cy, RU * 0.5, cx, cy, RU * 1.9);
      glow.addColorStop(0, 'rgba(0,70,255,0.35)'); glow.addColorStop(1, 'rgba(0,70,255,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const p = pts[i % N], q = pts[(i + 1) % N];
        const mx = (p.x + q.x) / 2 * W, my = (p.y + q.y) / 2 * H;
        if (i === 0) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(p.x * W, p.y * H, mx, my);
      }
      ctx.closePath();
      const body = ctx.createRadialGradient(cx - RU * 0.3, cy - RU * 0.35, RU * 0.05, cx, cy, RU * 1.15);
      body.addColorStop(0, 'rgba(235,242,255,0.95)');
      body.addColorStop(0.3, 'rgba(111,155,255,0.9)');
      body.addColorStop(1, 'rgba(0,50,200,0.85)');
      ctx.fillStyle = body; ctx.fill();
      if (ctx.createConicGradient) {
        const rim = ctx.createConicGradient(t * 0.8, cx, cy);
        for (let k = 0; k <= 6; k++) rim.addColorStop(k / 6, 'hsl(' + (k * 60) + ',95%,70%)');
        ctx.strokeStyle = rim;
      } else ctx.strokeStyle = 'rgba(180,205,255,0.9)';
      ctx.lineWidth = U * (0.006 + 0.006 * hold);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(cx - RU * 0.35, cy - RU * 0.45, RU * 0.22, RU * 0.1, -0.6, 0, TAU); ctx.fill();
      for (const d of drops) {
        const x = d.x * W, y = d.y * H, r = d.r * U;
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'hsla(' + d.hue + ',90%,60%,0.9)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
    };
  }

  // ---------- charge and release: hold to build it up, let go to fire ----------
  function charge(canvas, P, input) {
    const ctx = ctx2d(canvas);
    const sparks = Sparks(), inflow = [], waves = [];
    let level = 0, flash = 0, full = false, shown = 0, shownAt = -9;
    return function (t, hold, dt) {
      const [W, H] = fit(canvas), U = Math.min(W, H);
      if (input.target) {
        level = Math.min(1, level + dt / 1.4);
        if (level >= 1 && !full) { full = true; buzz([20, 30, 20]); }
        for (let i = 0; i < 1 + level * 5; i++) { const a = rand(0, TAU); inflow.push({ a, r: rand(0.35, 0.5), v: rand(0.3, 0.6) * (0.6 + level), hue: 210 + level * 300 + rand(-30, 30) }); }
      } else if (level > 0.04) {
        // fire: a shockwave and a burst sized by how long it was held
        const n = Math.round(60 + 240 * level);
        for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(0.2, 0.5 + 1.3 * level); sparks.add(0.5, 0.5, Math.cos(a) * v * U / W, Math.sin(a) * v * U / H, rand(0, 360), rand(0.8, 1.5), rand(0.004, 0.01), 0.15); }
        waves.push({ t0: t, p: level });
        flash = 0.5 * level; shown = level; shownAt = t;
        buzz(Math.round(10 + 30 * level));
        level = 0; full = false; inflow.length = 0;
      } else level = 0;
      for (let i = inflow.length - 1; i >= 0; i--) { const f = inflow[i]; f.r -= f.v * dt; if (f.r < 0.05) inflow.splice(i, 1); }
      sparks.step(dt, 1.2);
      flash *= Math.exp(-5 * dt);

      ctx.clearRect(0, 0, W, H);
      const shake = level > 0.9 ? (Math.random() - 0.5) * U * 0.006 : 0;
      const cx = W / 2 + shake, cy = H / 2 + shake;
      if (flash > 0.01) { ctx.fillStyle = 'rgba(200,220,255,' + flash + ')'; ctx.fillRect(0, 0, W, H); }
      const hue = 210 + level * 300;
      for (let k = 0; k < 3; k++) {
        const r = (0.13 + 0.07 * k + 0.008 * Math.sin(t * 2 + k)) * (1 - 0.5 * level) * U;
        ctx.strokeStyle = 'hsla(' + (hue + k * 30) + ',90%,70%,' + (0.22 + 0.5 * level) + ')';
        ctx.lineWidth = U * (0.003 + 0.004 * level);
        ctx.setLineDash([U * 0.02, U * 0.015]);
        ctx.lineDashOffset = -t * U * (0.05 + 0.4 * level) * (k % 2 ? 1 : -1);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalCompositeOperation = 'lighter';
      for (const f of inflow) {
        ctx.fillStyle = 'hsla(' + f.hue + ',95%,70%,' + clamp(1 - f.r * 1.5, 0.2, 1) + ')';
        ctx.beginPath(); ctx.arc(cx + Math.cos(f.a) * f.r * U, cy + Math.sin(f.a) * f.r * U, U * 0.004, 0, TAU); ctx.fill();
      }
      const R = U * 0.06 * (1 + 0.6 * level) * (1 + 0.04 * Math.sin(t * (3 + 12 * level)));
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.4);
      core.addColorStop(0, 'rgba(255,255,255,1)');
      core.addColorStop(0.3, 'hsla(' + hue + ',95%,65%,0.9)');
      core.addColorStop(1, 'hsla(' + hue + ',95%,50%,0)');
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, R * 2.4, 0, TAU); ctx.fill();
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i], a = (t - w.t0) / 0.9;
        if (a >= 1) { waves.splice(i, 1); continue; }
        ctx.strokeStyle = 'hsla(' + (200 + a * 160) + ',95%,75%,' + (1 - a) + ')';
        ctx.lineWidth = U * 0.02 * (1 - a) * (0.4 + w.p);
        ctx.beginPath(); ctx.arc(cx, cy, U * (0.06 + a * 0.6 * (0.5 + w.p)), 0, TAU); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      sparks.draw(ctx, W, H, U);
      if (t - shownAt < 1.4) {
        ctx.fillStyle = 'rgba(255,255,255,' + clamp(1.4 - (t - shownAt), 0, 1) + ')';
        ctx.font = '600 ' + Math.round(U * 0.04) + 'px "Inter Tight", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Power ' + Math.round(shown * 100) + '%', W / 2, H * 0.82);
      }
    };
  }

  // ---------- flip grid: sweep across, tap for ripples ----------
  function tiles(canvas, P, input) {
    const ctx = ctx2d(canvas);
    const N = 12, cells = [], ripples = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) cells.push({ x: (i + 0.5) / N, y: (j + 0.5) / N, f: 0, until: 0, hue: 220 });
    let nextAuto = 1, nextHold = 0;
    const flip = function (c, t, hue) { c.until = t + 1.4; c.hue = hue; };
    return function (t, hold, dt) {
      const [W, H] = fit(canvas), U = Math.min(W, H);
      while (P.taps.length) { const [x, y] = P.taps.shift(); ripples.push({ x, y, t0: t, hue: rand(0, 360) }); buzz(6); }
      if (input.target && t > nextHold && P.inside) { ripples.push({ x: P.x, y: P.y, t0: t, hue: (t * 90) % 360 }); nextHold = t + 0.25; }
      if (!P.inside && t > nextAuto) { ripples.push({ x: rand(0.2, 0.8), y: rand(0.2, 0.8), t0: t, hue: rand(0, 360) }); nextAuto = t + 2.4; }
      for (let i = ripples.length - 1; i >= 0; i--) if (t - ripples[i].t0 > 2) ripples.splice(i, 1);
      for (const c of cells) {
        if (P.inside && Math.hypot(c.x - P.x, c.y - P.y) < 0.09) flip(c, t, (c.x * 200 + c.y * 160 + t * 40) % 360);
        for (const r of ripples) { const d = Math.hypot(c.x - r.x, c.y - r.y); if (Math.abs(d - (t - r.t0) * 0.55) < 0.03) flip(c, t, (r.hue + d * 300) % 360); }
        const target = t < c.until ? 1 : 0;
        c.f = target ? Math.min(1, c.f + dt * 5) : Math.max(0, c.f - dt * 2.5);
      }

      ctx.clearRect(0, 0, W, H);
      const cw = W / N, ch = H / N, gap = Math.min(cw, ch) * 0.12, rad = Math.min(cw, ch) * 0.18;
      for (const c of cells) {
        const sy = Math.abs(Math.cos(c.f * Math.PI));
        const w = cw - gap, h = (ch - gap) * Math.max(0.04, sy);
        const x = c.x * W - w / 2, y = c.y * H - h / 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(rad, h / 2)); else ctx.rect(x, y, w, h);
        if (c.f > 0.5) {
          ctx.fillStyle = 'hsl(' + c.hue + ',90%,' + (55 + 10 * sy) + '%)';
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,' + (0.04 + 0.04 * sy) + ')';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.1)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    };
  }

  window.LAB_PLAY = { pop, trail, jelly, charge, tiles };
})();
