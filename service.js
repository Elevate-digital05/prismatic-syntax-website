/* The service pages' menu, nav background and phone call to action (studio.css, service.css).
   The heading reveal, the nav's tone, back to top and the consent notice come from /home.js,
   and the cursor ring and the dock from /studio.js, as on the entry pages. */
(function () {
  const menu = document.getElementById('mobileMenu');
  const burger = document.querySelector('.hamburger');
  if (menu && burger) {
    const setMenu = function (open) {
      menu.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    menu.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); }
    });
  }

  const nav = document.querySelector('nav');
  const onScroll = function () { nav.classList.toggle('scrolled', scrollY > 20); };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Phones: once the hero's buttons have scrolled away, the main call to action floats at
     the bottom until the closing block, which carries the same buttons, is on screen. */
  const float = document.querySelector('.cta-float');
  const heroCtas = document.querySelector('.hero-ctas'), closer = document.querySelector('.s-closer');
  if (float && heroCtas && closer) {
    const seen = new Map([[heroCtas, true], [closer, false]]);
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen.set(e.target, e.isIntersecting); });
      float.classList.toggle('is-shown', !seen.get(heroCtas) && !seen.get(closer));
    }).observe(heroCtas);
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen.set(e.target, e.isIntersecting); });
      float.classList.toggle('is-shown', !seen.get(heroCtas) && !seen.get(closer));
    }).observe(closer);
  }
})();
