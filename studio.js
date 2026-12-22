/* The trailing cursor ring over the entry pages' hero (studio.css), where pressing pulls the
   light apart, on mouse screens only and not for reduced motion. One fixed element moved by translate, and only while it is catching up,
   so it costs nothing at rest.
   Dec 17, 2026, for Windows: gaming mice and many Windows laptops send pointer events up to
   1000 times a second, so the events now only note where the pointer is and everything else
   waits for the next frame. The ring catches up in a set time whatever the screen's refresh
   rate (it used to trail further behind on 60 Hz screens), lands on whole device pixels so
   its 1px edge stays sharp at 125% and 150% display scaling, and hides when the pointer
   leaves the window or the window loses focus, which Windows browsers don't always report
   as a pointerleave. */
(function () {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hero = document.querySelector('.hero:has(.prism-canvas)');
  if (!hero) return;
  const ring = document.createElement('div');
  ring.className = 'cursor is-out';
  ring.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ring);
  let x = 0, y = 0, cx = 0, cy = 0, frame = 0, first = true, last = 0, target = null, out = true;
  const setOut = function (v) { if (out !== v) { out = v; ring.classList.toggle('is-out', v); } };
  const step = function (now) {
    frame = 0;
    const dt = last ? Math.min(now - last, 64) : 16;
    last = now;
    const k = 1 - Math.exp(-dt / 45);
    cx += (x - cx) * k;
    cy += (y - cy) * k;
    const d = window.devicePixelRatio || 1;
    // translate, not transform: the scale in studio.css multiplies a transform's distance too,
    // which threw the ring across the screen whenever it grew
    ring.style.translate = Math.round(cx * d) / d + 'px ' + Math.round(cy * d) / d + 'px';
    if (target) {
      setOut(!hero.contains(target) || !!target.closest('a, button'));
      target = null;
    }
    if (Math.abs(x - cx) + Math.abs(y - cy) > 0.3) frame = requestAnimationFrame(step);
    else last = 0;
  };
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    target = e.target && e.target.closest ? e.target : null;
    if (first) { cx = x; cy = y; first = false; }
    if (!frame) frame = requestAnimationFrame(step);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { setOut(true); });
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) setOut(true); });
  addEventListener('blur', function () { setOut(true); });
  addEventListener('pointerdown', function (e) { if (e.target.closest('.hero.is-holding')) ring.classList.add('is-hold'); });
  addEventListener('pointerup', function () { ring.classList.remove('is-hold'); });
})();
