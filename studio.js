/* The entry pages' trailing cursor ring (studio.css), on mouse screens only and not for
   reduced motion. One fixed element moved by transform, and only while it is catching up,
   so it costs nothing at rest. */
(function () {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ring = document.createElement('div');
  ring.className = 'cursor is-out';
  ring.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ring);
  let x = 0, y = 0, cx = 0, cy = 0, frame = 0, first = true;
  const step = function () {
    cx += (x - cx) * 0.22;
    cy += (y - cy) * 0.22;
    ring.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    frame = Math.abs(x - cx) + Math.abs(y - cy) > 0.2 ? requestAnimationFrame(step) : 0;
  };
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (first) { cx = x; cy = y; first = false; }
    ring.classList.remove('is-out');
    ring.classList.toggle('is-link', !!e.target.closest('a, button, summary, label, input, textarea, select'));
    if (!frame) frame = requestAnimationFrame(step);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { ring.classList.add('is-out'); });
  addEventListener('pointerdown', function (e) { if (e.target.closest('.hero.is-holding')) ring.classList.add('is-hold'); });
  addEventListener('pointerup', function () { ring.classList.remove('is-hold'); });
})();
