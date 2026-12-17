/* The entry pages' trailing cursor ring (studio.css), on mouse screens only and not for
   reduced motion. One fixed element moved by transform, and only while it is catching up,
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
  const ring = document.createElement('div');
  ring.className = 'cursor is-out';
  ring.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ring);
  let x = 0, y = 0, cx = 0, cy = 0, frame = 0, first = true, last = 0, target = null, out = true, link = false;
  const setOut = function (v) { if (out !== v) { out = v; ring.classList.toggle('is-out', v); } };
  const step = function (now) {
    frame = 0;
    const dt = last ? Math.min(now - last, 64) : 16;
    last = now;
    const k = 1 - Math.exp(-dt / 45);
    cx += (x - cx) * k;
    cy += (y - cy) * k;
    const d = window.devicePixelRatio || 1;
    ring.style.transform = 'translate3d(' + Math.round(cx * d) / d + 'px,' + Math.round(cy * d) / d + 'px,0)';
    if (target) {
      const l = !!target.closest('a, button, summary, label, input, textarea, select');
      if (l !== link) { link = l; ring.classList.toggle('is-link', l); }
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
    setOut(false);
    if (!frame) frame = requestAnimationFrame(step);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { setOut(true); });
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) setOut(true); });
  addEventListener('blur', function () { setOut(true); });
  addEventListener('pointerdown', function (e) { if (e.target.closest('.hero.is-holding')) ring.classList.add('is-hold'); });
  addEventListener('pointerup', function () { ring.classList.remove('is-hold'); });
})();

/* The agency look (December 17, 2026): the section rail and the dock.
   Each is built here from what the page already holds, so without JS the page keeps its
   top nav, and nothing here is needed to reach any content. */
(function () {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* The section rail: one mark per numbered home section, the current one drawn longer,
     on wide screens only (studio.css), from past the hero to the last section. */
  const home = document.getElementById('page-home');
  const heads = home ? [...home.querySelectorAll('.lbl')].filter(function (l) { return /^\d+$/.test((l.querySelector('span') || {}).textContent || ''); }) : [];
  let rail = null;
  if (heads.length > 2) {
    rail = document.createElement('div');
    rail.setAttribute('role', 'navigation');
    rail.className = 'rail';
    rail.setAttribute('aria-label', 'Sections on this page');
    const marks = heads.map(function (l, i) {
      const block = l.closest('.block');
      if (!block.id) block.id = 'section-' + (i + 1);
      const a = document.createElement('a');
      a.href = '#' + block.id;
      a.innerHTML = '<span></span>';
      a.firstChild.textContent = l.querySelector('span').textContent + ' ' + l.textContent.replace(/^\d+/, '').trim();
      a.addEventListener('click', function (e) { e.preventDefault(); block.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); });
      rail.appendChild(a);
      return [block, a];
    });
    document.body.appendChild(rail);
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        marks.forEach(function (m) { m[1].classList.toggle('is-on', m[0] === en.target); });
        rail.classList.toggle('on-dark', en.target.classList.contains('band-ink'));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    marks.forEach(function (m) { io.observe(m[0]); });
  }

  /* The dock: past the hero, the top nav slides away and the same links sit in a pill at
     the bottom of the screen, in reach. Wider than a phone only (studio.css); phones keep
     their menu and the floating call to action. */
  const navLinks = [...document.querySelectorAll('.nav-links > li > a')];
  const cta = document.querySelector('.nav-actions .btn-nav');
  let dock = null;
  if (navLinks.length) {
    dock = document.createElement('div');
    dock.setAttribute('role', 'navigation');
    dock.className = 'dock';
    dock.setAttribute('aria-label', 'Quick navigation');
    navLinks.forEach(function (a) {
      const c = a.cloneNode(true);
      c.removeAttribute('id');
      c.removeAttribute('aria-haspopup');
      c.removeAttribute('aria-current');
      dock.appendChild(c);
    });
    if (cta) { const c = cta.cloneNode(true); c.className = 'dock-cta'; dock.appendChild(c); }
    document.body.appendChild(dock);
  }
  const foot = document.querySelector('footer');
  let ticking = false;
  const update = function () {
    ticking = false;
    const past = scrollY > innerHeight * 0.85;
    const atFoot = foot && foot.getBoundingClientRect().top < innerHeight * 0.75;
    const onHome = home && home.classList.contains('active');
    if (dock) {
      dock.classList.toggle('is-shown', past);
      document.body.classList.toggle('is-docked', past);
      dock.querySelectorAll('a:not(.dock-cta)').forEach(function (a, i) { a.classList.toggle('active', navLinks[i].classList.contains('active')); });
    }
    if (rail) rail.classList.toggle('is-shown', past && !atFoot && onHome);
  };
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('hashchange', update);
  addEventListener('popstate', update);
  document.addEventListener('click', function () { setTimeout(update, 60); });
  update();
})();
