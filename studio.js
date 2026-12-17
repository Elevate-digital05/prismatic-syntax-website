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
