// Renders every service page from lib/services.js, then injects the derived
// bits back into south-africa.html and sitemap.xml between BUILD markers.
//
// Adding or changing a service is a change to lib/services.js and a re-run of
// this. Nothing is hand-maintained in two places, which is the whole reason
// this file exists: the package feature lists used to be, and they drifted far
// enough to promise clients an account manager that does not exist.
//
// Run: node build.mjs        (then commit the generated files)
// Check: node check-build.mjs (fails if the committed output is stale)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SERVICES, HOURS } from './lib/services.js';
import { PACKAGES } from './lib/packages.js';
import { USD_PACKAGES, USD_RETAINERS, USD_RETAINER_FROM } from './lib/pricing-usd.js';
import { INTL, HOURS_INTL } from './lib/services-intl.js';
import { WORK } from './lib/work.js';

// A free homepage concept means nothing on services that don't build a site.
const NO_CONCEPT_OFFER = new Set(['seo', 'video-editing', 'brand-identity']);

const SITE = 'https://www.prismaticsyntax.com';
const WA = '27650858437';
const EMAIL = 'info@prismaticsyntax.com';
const PHONE = '+27 65 085 8437';
// terms.html quotes every ZAR price exclusive of VAT, so each place a ZAR price is
// shown says so at the point of display rather than only in the small print.
const VAT_NOTE = 'Prices exclude VAT.';

/* ── icons ──────────────────────────────────────────────────────────────
   Lucide-style, 24x24, 1.75 stroke — the same set already inlined in
   south-africa.html, kept here once instead of per page. */
const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  link: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  pencil: '<path d="M13 21h8"/><path d="m15 5 4 4"/><path d="M18.4 2.6a2.17 2.17 0 0 1 3 3L6 21l-4 1 1-4Z"/>',
  smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  map: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  card: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.41 5.956-2.738 7.326"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  server: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  trending: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  type: '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
  check: '<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/>',
  video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m6.08 11-3.5 1.6a1 1 0 0 0 0 1.81l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9a1 1 0 0 0 0-1.83L17.9 11"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
};
const WA_PATH = '<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>';

const icon = (name, size = 20) => {
  const d = ICONS[name];
  if (!d) throw new Error(`unknown icon "${name}" — add it to ICONS in build.mjs`);
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" ${STROKE} aria-hidden="true">${d}</svg>`;
};
const waIcon = (size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${WA_PATH}</svg>`;

/* ── helpers ── */
const esc = s => String(s).replace(/&(?![a-zA-Z#0-9]+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const stripTags = s => String(s).replace(/<[^>]+>/g, '');
// Grouped by hand, not toLocaleString: Node's en-ZA locale separates thousands
// with a non-breaking space ("R8 500"), and every other price on this site is
// written "R8,500". A mismatch there reads as two different price lists.
const zar = n => 'R' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const waLink = msg => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;

// Every unset price, collected while rendering so the run can list them. A Set,
// because each figure renders on both its service page and the menu and one
// number to fill in should be reported once, not twice.
const tbc = new Set();
function price(p, { service, tier }, money = zar) {
  if (p && p.tbc) {
    tbc.add(`${service} → ${tier}`);
    return '<span class="tbc">PRICE_TBC</span>';
  }
  return money(p);
}
const usd = n => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/* ── the two audiences ──────────────────────────────────────────────────
   One template renders every service twice: for South African trades at
   /services/<slug> (ZAR, WhatsApp first, local geo tags) and for everyone else
   at /international/<slug> (USD, a call first, then email, then WhatsApp, the
   way the homepage at / does it). The international copy and prices are laid
   over the shared service by intlService(), from lib/services-intl.js. */
const ZA = {
  path: slug => `/services/${slug}`,
  money: zar,
  vat: ' ' + VAT_NOTE,
  htmlLang: 'en',
  locale: 'en_ZA',
  ogImage: 'og-image-south-africa-1200x630.png',
  ogAlt: 'Prismatic Syntax - Web Design South Africa',
  head: svc => `<meta name="keywords" content="${attr(svc.keywords)}">
<meta name="author" content="Prismatic Syntax">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<meta name="geo.region" content="ZA">
<meta name="geo.country" content="South Africa">
<meta name="geo.placename" content="Cape Town, Western Cape, South Africa">
<meta name="geo.position" content="-33.9249;18.4241">
<meta name="ICBM" content="-33.9249, 18.4241">`,
  provider: { '@type': 'LocalBusiness', '@id': `${SITE}/south-africa#business`, name: 'Prismatic Syntax' },
  areaServed: [
    { '@type': 'State', name: 'Western Cape' },
    { '@type': 'State', name: 'Gauteng' },
    { '@type': 'Country', name: 'South Africa' },
  ],
  home: '/south-africa',
  services: '/south-africa#services',
  hours: HOURS,
  heroCta: svc => `<a class="btn btn-primary" href="${attr(waLink(`Hi Kabelo, I'd like to talk about ${svc.name.toLowerCase()} for my business.`))}" target="_blank" rel="noopener noreferrer">${waIcon()} Chat on WhatsApp</a>`,
  tierCta: (svc, t) => `<a class="btn ${t.rec ? 'btn-primary' : 'btn-ghost'}" href="${attr(waLink(`Hi Kabelo, I'm interested in ${svc.name} (${t.name}).`))}" target="_blank" rel="noopener noreferrer">Enquire</a>`,
  closeCtas: svc => `<a class="btn btn-primary" href="${attr(waLink(`Hi Kabelo, I'd like to talk about ${svc.name.toLowerCase()} for my business.`))}" target="_blank" rel="noopener noreferrer">${waIcon()} Chat on WhatsApp</a>
        <a class="btn btn-ghost" href="mailto:${EMAIL}">Email instead</a>`,
  navCta: svc => `<a class="btn btn-nav" href="${attr(waLink(`Hi Kabelo, I'd like to talk about ${svc.name.toLowerCase()} for my business.`))}" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>`,
  floatCta: svc => `<a class="btn cta-float" href="${attr(waLink(`Hi Kabelo, I'd like to talk about ${svc.name.toLowerCase()} for my business.`))}" target="_blank" rel="noopener noreferrer" aria-hidden="true" tabindex="-1">${waIcon()} Chat on WhatsApp</a>`,
  footDesc: 'Modern web design for South African businesses that want to stand out and grow online. Packages from R8,500.',
  footContact: `<a href="mailto:${EMAIL}">${EMAIL}</a><br>
        <a href="tel:+27650858437">${PHONE}</a><br>
        Cape Town, South Africa<br>
        <span class="foot-hours">${HOURS}</span>`,
  company: [['Home', '/south-africa'], ['Services', '/south-africa#services'], ['Packages', '/south-africa#packages'],
            ['Blog', '/south-africa#blog'], ['Contact', '/south-africa#contact']],
  menu: {
    file: 'menu.html',
    currency: 'South African Rand',
    sub: 'Websites, and the work that keeps them earning, for South African trades and service businesses. Designed, built and looked after from Cape Town.',
    web: [`${SITE}/south-africa`, 'prismaticsyntax.com/south-africa'],
    desc: 'Prismatic Syntax service menu: web design, SEO, e-commerce, maintenance, booking systems, copywriting, video editing and brand identity, with pricing in ZAR.',
  },
};
const INTL_R = {
  path: slug => `/international/${slug}`,
  money: usd,
  vat: '',
  htmlLang: 'en-GB',
  locale: 'en_GB',
  ogImage: 'og-image-1200x630.png',
  ogAlt: 'Prismatic Syntax: custom websites, built by hand, yours to keep',
  head: () => `<meta name="author" content="Prismatic Syntax">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">`,
  provider: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Prismatic Syntax' },
  areaServed: [
    { '@type': 'Country', name: 'United Kingdom' },
    { '@type': 'Place', name: 'Europe' },
    { '@type': 'Place', name: 'North America' },
  ],
  home: '/',
  services: '/#services',
  hours: HOURS_INTL,
  // A call first, then email, then WhatsApp: the homepage's order. The form lives on /.
  heroCta: () => `<a class="btn btn-primary" href="/#contact">Request a call</a>`,
  // The tier rides along to the form on /, which preselects it and starts the message.
  tierCta: (svc, t) => `<a class="btn ${t.rec ? 'btn-primary' : 'btn-ghost'}" href="/?${attr(new URLSearchParams({ package: t.name, service: svc.name }).toString())}#contact">Request a call</a>`,
  closeCtas: svc => `<a class="btn btn-primary" href="/#contact">Request a call</a>
        <a class="btn btn-ghost" href="mailto:${EMAIL}">Email instead</a>
        <a class="btn btn-ghost" href="${attr(waLink(`Hi Kabelo, I'd like to talk about ${svc.name.toLowerCase()} for my business.`))}" target="_blank" rel="noopener noreferrer">${waIcon()} WhatsApp</a>`,
  navCta: () => `<a class="btn btn-nav" href="/#contact">Request a call</a>`,
  floatCta: () => `<a class="btn cta-float" href="/#contact" aria-hidden="true" tabindex="-1">Request a call</a>`,
  footDesc: 'Custom websites for service businesses. Built by hand, yours to keep.',
  footContact: `<a href="mailto:${EMAIL}">${EMAIL}</a><br>
        <a href="https://wa.me/${WA}" target="_blank" rel="noopener noreferrer">${PHONE}</a><br>
        <span class="foot-hours">${HOURS_INTL}</span>`,
  company: [['Home', '/'], ['Services', '/#services'], ['Packages', '/#packages'], ['Blog', '/#blog'], ['Contact', '/#contact']],
  menu: {
    file: 'international/menu.html',
    currency: 'US dollars',
    sub: 'Websites, and the work that keeps them earning, for service businesses in the UK, Europe and North America. One team for the site, the brand, the copy and the video.',
    web: [`${SITE}/`, 'prismaticsyntax.com'],
    desc: 'Prismatic Syntax service menu: web design, SEO, e-commerce, maintenance, booking systems, copywriting, video editing and brand identity, with pricing in USD.',
  },
};

// A service as the international pages show it: lib/services.js with
// lib/services-intl.js laid over it. Every override has to land on something
// that exists, so a renamed tier, item or question fails the build instead of
// quietly falling back to the rand copy.
function intlService(svc) {
  const o = INTL[svc.slug];
  const at = m => { throw new Error(`lib/services-intl.js, ${svc.slug}: ${m}`); };
  if (!o) at('no entry');
  const swap = s => s.replaceAll(HOURS, HOURS_INTL).replaceAll('once-off', 'one-off');
  for (const name of Object.keys(o.included || {})) if (!svc.included.some(i => i.name === name)) at(`no included item "${name}"`);
  for (const q of Object.keys(o.faqs || {})) if (!svc.faqs.some(f => f.q === q)) at(`no FAQ "${q}"`);
  for (const t of Object.keys({ ...o.pricing.prices, ...o.pricing.feats })) if (!svc.pricing.tiers.some(x => x.name === t)) at(`no tier "${t}"`);
  return {
    ...svc,
    metaTitle: o.metaTitle,
    metaDescription: o.metaDescription,
    hero: { ...svc.hero, lede: o.lede || svc.hero.lede },
    included: svc.included.map(i => ({ ...i, ...o.included?.[i.name] })),
    who: o.who || svc.who,
    pricing: {
      ...svc.pricing,
      lead: o.pricing.lead,
      note: o.pricing.note,
      tiers: svc.pricing.tiers.map(t => {
        if (!(t.name in o.pricing.prices)) at(`no USD price for "${t.name}"`);
        return { ...t, price: o.pricing.prices[t.name], period: swap(t.period), feats: o.pricing.feats?.[t.name] || t.feats };
      }),
    },
    faqs: svc.faqs.map(f => { const r = o.faqs?.[f.q] || f; return { q: r.q, a: swap(r.a) }; }),
  };
}

/* The wordmark the entry pages draw in their nav, inline so it takes the nav's colour
   as the nav flips between dark and light. Read from index.html so there is one copy. */
const LOGO_SVG = (readFileSync('index.html', 'utf8').match(/<a href="\/" class="logo"[^>]*>\s*(<svg[\s\S]*?<\/svg>)/) || [])[1];
if (!LOGO_SVG) throw new Error('index.html: the nav logo SVG is missing');

/* ── page template ── */
function renderPage(svc, all, R = ZA) {
  const url = `${SITE}${R.path(svc.slug)}`;
  // Each service exists once per audience; both versions name each other.
  const za = `${SITE}${ZA.path(svc.slug)}`, intl = `${SITE}${INTL_R.path(svc.slug)}`;
  const [before, hl, after] = svc.hero.h1;
  const h1Text = `${before}${hl}${after}`;
  const others = all.filter(s => s.slug !== svc.slug);

  const pad = i => String(i + 1).padStart(2, '0');
  const nn = pad(all.findIndex(s => s.slug === svc.slug));
  const discipline = (DISCIPLINES.find(d => d[2].includes(svc.slug)) || ['Studio'])[0];
  const longest = Math.max(...svc.nav.split(' ').map(w => w.length));
  const cheapest = svc.pricing.tiers.filter(t => !(t.price && t.price.tbc)).sort((a, b) => a.price - b.price)[0];
  const fromPrice = cheapest ? `${R.money(cheapest.price)}${cheapest.per ? `<small> /${cheapest.per}</small>` : ''}` : '';

  const included = svc.included.map((i, n) => `
        <li class="s-inc">
          <span class="s-inc-n">${pad(n)}</span>
          <span class="s-inc-ico">${i.icon === 'whatsapp' ? waIcon(22) : icon(i.icon, 22)}</span>
          <h3>${esc(i.name)}</h3>
          <p>${esc(i.desc)}</p>
        </li>`).join('');

  const who = svc.who.map(([lead, rest]) =>
    `        <li><strong>${esc(lead)}</strong> <span>${esc(rest)}</span></li>`).join('\n');

  const tiers = svc.pricing.tiers.map(t => `
        <div class="tier${t.rec ? ' rec' : ''}">
          <div class="tier-top"><div class="tier-name">${esc(t.name)}</div>${t.rec ? '<span class="tier-tag">Recommended</span>' : ''}</div>
          <div class="tier-price">${price(t.price, { service: svc.name, tier: t.name }, R.money)}${t.plus ? '+' : ''}${t.per ? `<span class="tier-per"> /${t.per}</span>` : ''}</div>
          <div class="tier-period">${esc(t.period)}</div>
          <p class="tier-desc">${esc(t.desc)}</p>
          <ul class="tier-feats">${t.feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
          ${R.tierCta(svc, t)}
        </div>`).join('');

  const faqs = svc.faqs.map(f => `
        <details class="faq-item-accordion"><summary class="faq-q-accordion">${esc(f.q)}</summary><div class="faq-a-accordion">${f.a}</div></details>`).join('');

  const otherLinks = others.map(s =>
    `        <a href="${R.path(s.slug)}"><span class="idx-n">${pad(all.indexOf(s))}</span><span class="idx-name">${esc(s.name)}</span><span class="idx-go" aria-hidden="true">→</span></a>`).join('\n');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        '@id': `${url}#service`,
        name: svc.name,
        description: svc.metaDescription,
        serviceType: svc.name,
        url,
        provider: R.provider,
        areaServed: R.areaServed,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}${R.home}` },
          { '@type': 'ListItem', position: 2, name: 'Services', item: `${SITE}${R.services}` },
          { '@type': 'ListItem', position: 3, name: svc.name, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: svc.faqs.map(f => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: stripTags(f.a) },
        })),
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="${R.htmlLang}" dir="ltr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover">
<title>${esc(svc.metaTitle)} | Prismatic Syntax</title>
<meta name="description" content="${attr(svc.metaDescription)}">
${R.head(svc)}
<meta name="theme-color" content="#05090d">
<meta name="color-scheme" content="only light">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="alternate icon" type="image/png" href="/brand/favicon-180.png">
<link rel="apple-touch-icon" href="/brand/favicon-180.png">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${intl}">
<link rel="alternate" hreflang="en-ZA" href="${za}">
<link rel="alternate" hreflang="x-default" href="${intl}">
<meta property="og:type" content="website">
<meta property="og:locale" content="${R.locale}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${attr(svc.metaTitle)}">
<meta property="og:description" content="${attr(svc.metaDescription)}">
<meta property="og:image" content="${SITE}/${R.ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${attr(R.ogAlt)}">
<meta property="og:site_name" content="Prismatic Syntax">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(svc.metaTitle)}">
<meta name="twitter:description" content="${attr(svc.metaDescription)}">
<meta name="twitter:image" content="${SITE}/${R.ogImage}">
<script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
</script>
<link rel="stylesheet" href="/theme.css">
<link rel="stylesheet" href="/studio.css">
<link rel="stylesheet" href="/service.css">
<script>document.documentElement.classList.add('js-ready');</script>
</head>
<body class="studio svc-page">

<a href="#main" class="skip-link">Skip to main content</a>

<header>
<nav aria-label="Main navigation">
  <a href="${R.home}" class="logo" aria-label="Prismatic Syntax - go to homepage">
    ${LOGO_SVG}
  </a>
  <ul class="nav-links">
    <li><a href="${R.home}">Home</a></li>
    <li class="nav-has-sub">
      <a href="${R.services}" class="active" aria-haspopup="true">Services</a>
      <ul class="nav-sub">
${all.map(s => `        <li><a href="${R.path(s.slug)}"${s.slug === svc.slug ? ' aria-current="page"' : ''}>${esc(s.nav)}</a></li>`).join('\n')}
        <li class="nav-sub-all"><a href="${R.services}">All services →</a></li>
      </ul>
    </li>
    <li><a href="${R.home}#packages">Packages</a></li>
    <li><a href="${R.home}#blog">Blog</a></li>
    <li><a href="${R.home}#contact">Contact</a></li>
  </ul>
  <div class="nav-actions">
    ${R === ZA ? `<a class="nav-region" href="${INTL_R.path(svc.slug)}">International →</a>` : ''}
    ${R.navCta(svc)}
  </div>
  <button class="hamburger" type="button" aria-label="Open menu" aria-controls="mobileMenu" aria-expanded="false"><span></span><span></span></button>
</nav>
</header>

<div class="mobile-menu" id="mobileMenu">
  <a class="mob-main" href="${R.home}"><span>01</span>Home</a>
  <a class="mob-main" href="${R.services}"><span>02</span>Services</a>
  <div class="mob-subs">
${all.map(s => `    <a class="mob-sub" href="${R.path(s.slug)}">${esc(s.nav)}</a>`).join('\n')}
  </div>
  <a class="mob-main" href="${R.home}#packages"><span>03</span>Packages</a>
  <a class="mob-main" href="${R.home}#blog"><span>04</span>Blog</a>
  <a class="mob-main" href="${R.home}#contact"><span>05</span>Contact</a>
</div>

<main id="main">

  <div class="hero s-hero">
    <p class="hero-word s-word" aria-hidden="true" style="--len:${longest}">${svc.nav.split(' ').map(w => `<span>${esc(w)}</span>`).join('')}</p>
    <div class="hero-media s-beam" aria-hidden="true"><i class="s-ray"></i><i class="s-fan"></i><svg class="s-prism" viewBox="0 0 100 88"><polygon points="50 2 98 86 2 86"/></svg></div>
    <div class="wrap hero-in">
      <ul class="hero-meta">
        <li><a href="${R.services}">Services</a> <span class="s-of">${nn} / ${pad(all.length - 1)}</span></li>
        <li>${esc(svc.hero.kicker)}</li>
        <li>${fromPrice ? `From <span class="s-from">${fromPrice}</span>` : esc(discipline)}</li>
      </ul>
      <h1>${esc(before)}<span class="hl">${esc(hl)}</span>${esc(after)}</h1>
      <div class="hero-foot">
        <p class="hero-sub">${esc(svc.hero.lede)}</p>
        <div class="hero-ctas">
          ${R.heroCta(svc)}
          <a class="link" href="#pricing">See pricing <span aria-hidden="true">↓</span></a>
        </div>
      </div>
    </div>
  </div>

  <div class="block" id="included">
    <div class="wrap">
      <div class="block-head s-head"><p class="lbl"><span>01</span>Included</p><h2 class="h2">What's included</h2><p class="block-note">Everything below is part of the work, not an upsell once you have started.</p></div>
      <ul class="s-incl">${included}
      </ul>
    </div>
  </div>

  <div class="block band-ink">
    <div class="wrap split">
      <div class="block-head"><p class="lbl"><span>02</span>Fit</p><h2 class="h2">Who it's for</h2></div>
      <ul class="s-who">
${who}
      </ul>
    </div>
  </div>

  <div class="block" id="pricing">
    <div class="wrap">
      <div class="block-head s-head"><p class="lbl"><span>03</span>Pricing</p><h2 class="h2">What it costs</h2><p class="block-note">${esc(svc.pricing.lead)}${R.vat}</p></div>
      <div class="s-tiers t${svc.pricing.cols}">${tiers}
      </div>
      <p class="fine">${svc.pricing.note ? svc.pricing.note + ' ' : ''}${NO_CONCEPT_OFFER.has(svc.slug) ? '' : "Not sure yet? We'll build your homepage concept free, and you owe nothing if you don't go ahead."}</p>
    </div>
  </div>

  <div class="block block-mist" id="faq">
    <div class="wrap split">
      <div class="block-head"><p class="lbl"><span>04</span>Questions</p><h2 class="h2">Questions about ${esc(svc.name.toLowerCase())}</h2></div>
      <div class="faq">${faqs}
      </div>
    </div>
  </div>

  <div class="block">
    <div class="wrap split">
      <div class="block-head"><p class="lbl"><span>05</span>More</p><h2 class="h2">Other things we do</h2><a class="link" href="${R.services}">All services <span aria-hidden="true">→</span></a></div>
      <div class="idx">
${otherLinks}
      </div>
    </div>
  </div>

  <div class="block band-ink closer s-closer">
    <div class="wrap">
      <p class="lbl"><span>06</span>Start</p>
      <h2 class="closer-line">Tell us what you need</h2>
      <p class="s-close-p">Send a message with what your business does and what you are trying to fix. We'll come back with a straight answer on whether we can help and what it would cost.</p>
      <div class="s-ctas">
        ${R.closeCtas(svc)}
      </div>
      <p class="s-hours">${R.hours}</p>
    </div>
  </div>

</main>

<footer>
  <div class="wrap">
    <div class="foot-top">
      <p class="lbl"><span>→</span>Say hello</p>
      <a class="foot-mail" href="mailto:${EMAIL}">${EMAIL}</a>
    </div>
    <div class="foot-cols">
      <div>
        <div class="foot-h">Studio</div>
        <ul class="foot-links">
${R.company.map(([label, href]) => `          <li><a href="${href}">${label}</a></li>`).join('\n')}
        </ul>
      </div>
      <div>
        <div class="foot-h">What we do</div>
        <ul class="foot-links">
${all.map(s => `          <li><a href="${R.path(s.slug)}">${esc(s.nav)}</a></li>`).join('\n')}
        </ul>
      </div>
      <div>
        <div class="foot-h">Contact</div>
        <p class="foot-hours foot-contact">
        ${R.footContact}
        </p>
      </div>
      <div>
        <div class="foot-h">Legal</div>
        <ul class="foot-links">
          <li><a href="/privacy">Privacy Policy</a></li>
          <li><a href="/terms">Terms of Service</a></li>
          <li><a href="/refund-policy">Refund Policy</a></li>
        </ul>
      </div>
    </div>
    <div class="foot-brand">
      <img class="logo-lockup" src="/brand/logo-on-dark.svg" alt="Prismatic Syntax" width="270" height="62">
      <p class="foot-desc">${esc(R.footDesc)}</p>
    </div>
  </div>
</footer>
<div class="foot-bottom">
  <div class="wrap">
    <p>© 2026 Prismatic Syntax. A full-stack creative agency.</p>
    <p><a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a> · <a href="/refund-policy">Refund Policy</a></p>
  </div>
</div>

${R.floatCta(svc)}
<script src="/home.js" defer></script>
<script src="/service.js" defer></script>
<script src="/studio.js" defer></script>
</body>
</html>
`;
}

/* ── printable service menu ─────────────────────────────────────────────
   A link Kabelo sends directly and a PDF he attaches to email. Not in the nav,
   and noindex: it is a document, not a landing page.

   Everything here stays live text. The logo is inlined as SVG markup rather
   than an <img>, because some engines rasterise a referenced SVG when printing
   and the whole point is that the PDF stays vector, editable and small. No
   raster background, no exported image, no web fonts beyond Inter Tight and Manrope. */
function renderMenu(all, R = ZA) {
  // Inlined, and the fixed width/height stripped so CSS can size it. Keeping
  // them would pin the mark at 274px in print.
  const logo = readFileSync('brand/logo.svg', 'utf8')
    .replace(/\s(width|height)="[^"]*"/g, '')
    .replace('<svg ', '<svg class="logo" ');

  const contact = `
      <div class="m-contact">
        <span><strong>WhatsApp</strong> <a href="https://wa.me/${WA}">${PHONE}</a></span>
        <span><strong>Email</strong> <a href="mailto:${EMAIL}">${EMAIL}</a></span>
        <span><strong>Web</strong> <a href="${R.menu.web[0]}">${R.menu.web[1]}</a></span>
      </div>`;

  const sections = all.map(svc => {
    const statement = svc.hero.h1.join('');
    const tiers = svc.pricing.tiers.map(t => `
          <div class="m-tier${t.rec ? ' rec' : ''}">
            <div class="m-tier-top">
              <span class="m-tier-name">${esc(t.name)}${t.rec ? '<span class="m-rec">Recommended</span>' : ''}</span>
              <span class="m-tier-price">${price(t.price, { service: svc.name, tier: t.name }, R.money)}${t.plus ? '+' : ''}${t.per ? `<span class="m-per">/${t.per}</span>` : ''}</span>
            </div>
            <div class="m-tier-period">${esc(t.period)}</div>
            <div class="m-tier-desc">${esc(t.desc)}</div>
            <div class="m-tier-feats">${t.feats.map(esc).join(' &middot; ')}</div>
          </div>`).join('');

    return `
    <section class="m-svc" id="${svc.slug}">
      <header class="m-svc-head">
        <div class="m-svc-kicker">${esc(svc.nav)}</div>
        <h2>${esc(statement)}</h2>
        <p class="m-svc-lede">${esc(svc.hero.lede)}</p>
      </header>

      <div class="m-incl">
        <h3>What's included</h3>
        <ul>${svc.included.map(i => `<li>${esc(i.name)}</li>`).join('')}</ul>
      </div>

      <div class="m-pricing">
        <h3>Pricing</h3>
        <p class="m-pricing-lead">${esc(svc.pricing.lead)}${R.vat}</p>
        ${tiers}
      </div>
${contact}
    </section>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="${R.htmlLang}" dir="ltr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Service Menu | Prismatic Syntax</title>
<meta name="description" content="${attr(R.menu.desc)}">
<meta name="robots" content="noindex, nofollow">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/brand/favicon-180.png">
<link rel="stylesheet" href="/theme.css">
<style>
/* Menu-only. Not in site.css: the eight service pages have no use for any of
   it, and print rules that nothing else shares are easier to reason about when
   they live next to the only document they format. */
*, *::before, *::after { margin:0; padding:0; box-sizing:border-box; }
body { font-family:var(--f-body); background:var(--paper); color:var(--text); line-height:1.5; -webkit-font-smoothing:antialiased; }
a { color:inherit; }
.sheet { max-width:820px; margin:0 auto; padding:32px 24px 64px; }

/* ── cover ── */
.m-cover { padding-bottom:28px; border-bottom:2px solid var(--text); }
.logo { width:230px; height:auto; display:block; }
.m-title { font-size:38px; font-weight:600; letter-spacing:-0.02em; line-height:1.05; margin-top:24px; }
.m-sub { font-size:15px; color:var(--grey); margin-top:10px; max-width:56ch; }
.m-assure { font-size:13.5px; color:var(--text); margin-top:18px; padding:14px 16px; background:var(--surface); border:1px solid var(--line); border-radius:0; max-width:62ch; }
.m-assure strong { font-weight:600; }
.m-note { font-size:12px; color:var(--grey); margin-top:14px; }
.m-index { list-style:none; columns:2; gap:24px; margin-top:22px; font-size:13.5px; }
.m-index li { padding:4px 0; break-inside:avoid; }
.m-index a { text-decoration:none; color:var(--grey); }
.m-index a:hover { color:var(--text); }

/* ── a service ── */
.m-svc { padding-top:34px; }
.m-svc-head { border-bottom:1px solid var(--line); padding-bottom:14px; }
.m-svc-kicker { font-size:10.5px; font-weight:600; letter-spacing:0.16em; text-transform:uppercase; color:var(--grey); }
.m-svc h2 { font-size:26px; font-weight:600; line-height:1.15; letter-spacing:-0.015em; margin-top:7px; max-width:24ch; }
.m-svc-lede { font-size:13.5px; color:var(--grey); margin-top:9px; max-width:70ch; }
.m-svc h3 { font-size:10.5px; font-weight:600; letter-spacing:0.16em; text-transform:uppercase; color:var(--grey); margin-bottom:10px; }

.m-incl { margin-top:20px; }
.m-incl ul { list-style:none; columns:2; gap:26px; }
.m-incl li { position:relative; padding:3px 0 3px 15px; font-size:13px; break-inside:avoid; }
.m-incl li::before { content:'✓'; position:absolute; left:0; font-size:11px; font-weight:700; }

.m-pricing { margin-top:22px; }
.m-pricing-lead { font-size:12.5px; color:var(--grey); margin:-4px 0 14px; max-width:74ch; }
.m-tier { padding:11px 0; border-top:1px solid var(--line); break-inside:avoid; }
.m-tier:last-of-type { border-bottom:1px solid var(--line); }
.m-tier-top { display:flex; align-items:baseline; justify-content:space-between; gap:16px; }
.m-tier-name { font-size:14px; font-weight:600; letter-spacing:0.02em; }
.m-title, .m-svc h2, .m-end h2 { font-family:var(--f-display); font-weight:700; letter-spacing:-0.02em; }
.m-rec { display:inline-block; margin-left:9px; font-size:8.5px; font-weight:700; letter-spacing:0.1em; text-transform:uppercase; background:var(--blue); color:var(--surface); padding:2px 7px; border-radius:0; vertical-align:1px; }
.m-tier-price { font-size:19px; font-weight:600; letter-spacing:-0.01em; white-space:nowrap; }
.m-per { font-size:11px; font-weight:500; color:var(--grey); }
.m-tier-period { font-size:11.5px; color:var(--grey); margin-top:1px; }
.m-tier-desc { font-size:12.5px; margin-top:5px; }
.m-tier-feats { font-size:11.5px; color:var(--grey); margin-top:4px; line-height:1.55; }

/* Unset price — deliberately loud so a draft cannot be sent as if it were final. */
.tbc { display:inline-block; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:11px; font-weight:700; letter-spacing:0.04em; border:1.5px dashed var(--text); border-radius:0; padding:2px 7px; }

.m-contact { display:flex; flex-wrap:wrap; gap:6px 22px; margin-top:20px; padding-top:12px; border-top:1px solid var(--line); font-size:11.5px; color:var(--grey); break-inside:avoid; }
.m-contact strong { color:var(--text); font-weight:600; }
.m-contact a { text-decoration:none; }

.m-end { margin-top:40px; padding:24px; background:var(--surface); border:1px solid var(--line); border-radius:0; }
.m-end h2 { font-size:22px; font-weight:600; }
.m-end p { font-size:13.5px; color:var(--grey); margin-top:8px; max-width:56ch; }
.m-end .m-contact { border-top:none; margin-top:14px; padding-top:0; font-size:13px; }

/* ── screen-only controls ── */
.bar { position:sticky; top:0; z-index:10; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; background:var(--paper); border-bottom:1px solid var(--line); padding:12px 24px; }
.bar p { font-size:12.5px; color:var(--grey); }
.bar-btn { font-family:inherit; font-size:14px; font-weight:600; background:var(--blue); color:var(--surface); border:none; border-radius:0; padding:11px 22px; cursor:pointer; }
.bar-btn:hover { background:var(--blue-dark); }

@media (max-width:560px) {
  .m-incl ul, .m-index { columns:1; }
  .m-title { font-size:30px; }
  .m-tier-top { flex-direction:column; gap:2px; }
}

/* ══════════ PRINT ══════════
   A4 portrait, one service per page. Everything that only makes sense on a
   screen is removed rather than hidden, so it cannot claim layout. */
@page { size: A4 portrait; margin: 14mm 15mm; }

@media print {
  .bar, .m-index { display:none !important; }

  html, body { background:#fff; }
  body { font-size:9.4pt; line-height:1.45; }
  .sheet { max-width:none; margin:0; padding:0; }

  /* Keep the hi-vis Recommended tag and the card fills — a PDF is the point
     here, and browsers drop background colour from print unless told. */
  * { -webkit-print-color-adjust:exact; print-color-adjust:exact; }

  /* Fill the cover sheet rather than stacking everything at the top and
     leaving two thirds of the page blank. min-height is the A4 content box
     (297mm less the 14mm margins); percentages are unreliable inside @page. */
  .m-cover { break-after:page; padding-bottom:0; border-bottom:none; display:flex; flex-direction:column; min-height:266mm; }
  .m-cover-mid { margin:auto 0; }
  .m-cover .m-contact { margin-top:0; }
  .logo { width:52mm; }
  .m-title { font-size:34pt; }
  .m-sub { font-size:11.5pt; margin-top:5mm; max-width:64ch; }
  .m-assure { font-size:9.5pt; margin-top:8mm; max-width:70ch; }

  /* One service per page. The last must not force a trailing blank sheet. */
  .m-svc { break-before:page; break-inside:auto; padding-top:0; }
  .m-svc h2 { font-size:19pt; max-width:30ch; }
  .m-svc-lede { font-size:9.4pt; }
  .m-svc h3 { font-size:7.5pt; }
  .m-incl li, .m-tier-desc { font-size:9pt; }
  .m-tier-feats, .m-tier-period, .m-contact { font-size:8.4pt; }
  .m-tier-price { font-size:15pt; }
  .m-tier-name { font-size:11pt; }

  /* A heading must never be the last thing on a page. */
  .m-svc-head, .m-incl, .m-pricing h3 + .m-pricing-lead { break-after:avoid; }
  h2, h3 { break-after:avoid; }

  /* No forced break: it is short, and on its own sheet it leaves a page that is
     one-sixth full at the end of a document that gets emailed. It sits under
     the last service when there is room and takes a page of its own only when
     there genuinely is not. */
  .m-end { break-before:auto; break-inside:avoid; border:none; background:none; padding:0; margin-top:7mm; }
  a { text-decoration:none; }
}
</style>
</head>
<body>

<div class="bar">
  <p>Service menu &middot; all prices in ${R.menu.currency}</p>
  <button class="bar-btn" onclick="window.print()">Save as PDF</button>
</div>

<div class="sheet">

  <header class="m-cover">
    ${logo}
    <div class="m-cover-mid">
      <h1 class="m-title">Service menu</h1>
      <p class="m-sub">${esc(R.menu.sub)}</p>
      <div class="m-assure"><strong>See your homepage design before you pay anything.</strong> After a quick call, we'll build your homepage concept free. If you don't want to go ahead after seeing it, you owe nothing.</div>
      <p class="m-note">All prices in ${R.menu.currency}. ${R.hours}.</p>
      <ul class="m-index">
${all.map(s => `        <li><a href="#${s.slug}">${esc(s.nav)}</a></li>`).join('\n')}
      </ul>
    </div>
${contact}
  </header>
${sections}

  <section class="m-end">
    <h2>Tell us what you need</h2>
    <p>Send a message with what your business does and what you are trying to fix. We'll come back with a straight answer on whether we can help and what it would cost.</p>
${contact}
    <p class="m-note">${R.hours}</p>
  </section>

</div>
</body>
</html>
`;
}

/* ── injection into hand-written files ──────────────────────────────────
   Everything between the markers is generated; everything outside is yours. */
function inject(text, key, body, file) {
  const open = `<!--BUILD:${key}-->`;
  const close = `<!--/BUILD:${key}-->`;
  const i = text.indexOf(open);
  const j = text.indexOf(close);
  if (i < 0 || j < 0) throw new Error(`${file}: missing ${open} … ${close} markers`);
  return text.slice(0, i + open.length) + '\n' + body + '\n' + text.slice(j);
}

// The Services view on /south-africa: one numbered row per service, as on /.
const pad2 = i => String(i + 1).padStart(2, '0');
const homeCards = SERVICES.map((s, i) => `        <a class="svc-row" href="${ZA.path(s.slug)}">` +
  `<span class="svc-n">${pad2(i)}</span>` +
  `<span class="svc-name">${esc(s.name)}</span>` +
  `<span class="svc-desc">${esc(s.cardDesc)}</span>` +
  `<span class="svc-tags">${s.cardList.slice(0, 3).map(esc).join(' · ')}</span>` +
  `<span class="svc-go" aria-hidden="true">→</span></a>`).join('\n');
// The home view's short index of services on /south-africa: names only.
// The home view's "What we do": the services grouped into the four disciplines of a
// full-stack creative agency (December 2026), brand first, so the page no longer reads
// as a web shop. Every service still links to its own page.
const DISCIPLINES = [
  ['Brand', 'A logo, colours and type that make you recognisable everywhere.', ['brand-identity']],
  ['Digital', 'Websites, online shops and booking, designed and built by hand.', ['web-design', 'ecommerce', 'booking-systems']],
  ['Content', 'Words and video that sound like you and answer what customers ask.', ['copywriting', 'video-editing']],
  ['Growth', 'Get found on Google, and keep everything running once it is live.', ['seo', 'maintenance']]
];
function disciplines(path) {
  return DISCIPLINES.map(([name, line, slugs], i) => `          <li class="disc-i"><span class="disc-n">${String(i + 1).padStart(2, '0')}</span><h3 class="disc-h">${name}</h3><p class="disc-d">${esc(line)}</p><ul class="disc-s">` +
    slugs.map(slug => { const s = SERVICES.find(x => x.slug === slug); if (!s) throw new Error(`no service ${slug}`); return `<li><a href="${path(slug)}">${esc(s.name)}<span aria-hidden="true">→</span></a></li>`; }).join('') +
    `</ul></li>`).join('\n');
}
const saHomeServices = disciplines(slug => ZA.path(slug));

const footerServices = SERVICES.map(s =>
  `          <li><a href="/services/${s.slug}">${esc(s.nav)}</a></li>`).join('\n');

/* Package features, baked into the package cards rather than rendered at
   runtime. They used to be filled in by JavaScript on load, which meant the
   packages page — the one that has to rank — shipped four empty <ul>s to the
   crawler and only grew its selling points on a second, queued render pass. */
const packageBlocks = Object.entries(PACKAGES).map(([name, pkg]) => {
  const label = f => Array.isArray(f) ? f[0] : f;
  const badge = f => Array.isArray(f) ? '<span class="p-feat-new">New</span>' : '';
  return [`feats-${name}`, pkg.features.map(f => `<li>${esc(label(f))}${badge(f)}</li>`).join('')];
});

// Desktop nav dropdown. Opened on hover and on :focus-within, so it is reachable
// by keyboard without any JS — the top-level Services link still switches to the
// in-page services view for anyone who just clicks it.
const navServices = SERVICES.map(s =>
  `      <li><a href="/services/${s.slug}">${esc(s.nav)}</a></li>`).join('\n');

// Mobile menu. The same links, as a labelled group under the Services entry.
const mobServices = SERVICES.map(s =>
  `    <a class="mob-sub" href="/services/${s.slug}">${esc(s.nav)}</a>`).join('\n');

// Bumped by hand when the service copy actually changes. Deliberately not
// new Date(): a lastmod that moves on every build tells crawlers the page
// changed when it did not, and they stop believing the field.
const SERVICES_LASTMOD = '2026-08-16';

const INTL_LASTMOD = '2026-11-15';

const sitemapEntries = [...SERVICES.map(s => [ZA.path(s.slug), SERVICES_LASTMOD]),
                        ...SERVICES.map(s => [INTL_R.path(s.slug), INTL_LASTMOD])].map(([path, lastmod]) => `  <url>
    <loc>${SITE}${path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>`).join('\n');

/* ── the international homepage ─────────────────────────────────────────
   index.html is the international studio page; everything written for South
   African trades lives on south-africa.html. Each service links to its
   international page at /international/<slug>, in USD, never to the rand one. */
const two = i => String(i + 1).padStart(2, '0');
// The Services view: one numbered row per service, in type, no icons or boxes.
const intlServices = SERVICES.map((s, i) => `        <a class="svc-row" href="${INTL_R.path(s.slug)}">` +
  `<span class="svc-n">${two(i)}</span>` +
  `<span class="svc-name">${esc(s.name)}</span>` +
  `<span class="svc-desc">${esc(s.cardDesc)}</span>` +
  `<span class="svc-tags">${s.cardList.slice(0, 3).map(esc).join(' · ')}</span>` +
  `<span class="svc-go" aria-hidden="true">→</span></a>`).join('\n');
// The home view's short index of services: names only.
const intlHomeServices = disciplines(slug => INTL_R.path(slug));
// The footer's Services column.
const intlNavServices = SERVICES.map(s => `        <li><a href="${INTL_R.path(s.slug)}">${esc(s.nav)}</a></li>`).join('\n');
const intlFootServices = SERVICES.map(s => `          <li><a href="${INTL_R.path(s.slug)}">${esc(s.nav)}</a></li>`).join('\n');
const intlMobServices = SERVICES.map(s => `    <a class="mob-sub" href="${INTL_R.path(s.slug)}">${esc(s.nav)}</a>`).join('\n');
// Three ways in on the home view, with the starting figures from lib/pricing-usd.js.
const intlPaths = `        <a class="way" href="#packages"><span class="way-n">01</span><span class="way-q">“We need to look the part”</span><span class="way-v">Make</span><span class="way-d">A new website and brand look, or a full redesign. From <strong>${usd(USD_PACKAGES.Starter)}</strong>.</span><span class="way-go" aria-hidden="true">→</span></a>
        <a class="way" href="#retainers"><span class="way-n">02</span><span class="way-q">“I already have a site”</span><span class="way-v">Maintain</span><span class="way-d">Hosting, backups and small changes, every month. From <strong>${usd(USD_RETAINER_FROM)}</strong> a month.</span><span class="way-go" aria-hidden="true">→</span></a>
        <a class="way" href="#services"><span class="way-n">03</span><span class="way-q">“I need more enquiries”</span><span class="way-v">Grow</span><span class="way-d">SEO, your Google profile, copy and video that bring in enquiries.</span><span class="way-go" aria-hidden="true">→</span></a>`;

// USD figures are Kabelo's to set in lib/pricing-usd.js, never converted from
// the rand sheet. Until every one is filled in, the section is one quote-on-call
// line: shipping no price beats shipping a converted or half-finished one.
const usdMissing = Object.entries(USD_PACKAGES).filter(([, v]) => v == null).map(([k]) => k);
// The full feature lists from lib/packages.js, New badges included, exactly as
// the ZAR package cards on /south-africa show them.
const homeFeats = name => Object.fromEntries(packageBlocks)[`feats-${name}`];
// The four retainers, from the maintenance tiers and priced from lib/pricing-usd.js.
const careTiers = intlService(SERVICES.find(s => s.slug === 'maintenance')).pricing.tiers;
const intlPricing = usdMissing.length
  ? `      <p class="lead quote-line">Every project is quoted after a short call.</p>
      <div><a class="btn" href="#contact">Get your free concept</a></div>`
  : `      <div class="pkgs">
${Object.entries(USD_PACKAGES).map(([name, price]) => {
  const tier = SERVICES.find(s => s.slug === 'web-design').pricing.tiers.find(x => x.name === name);
  return `        <article class="pkg${tier.rec ? ' is-rec' : ''}">` +
    `<div class="pkg-top"><h3 class="pkg-name">${esc(name)}</h3>${tier.rec ? '<span class="pkg-tag">Recommended</span>' : ''}</div>` +
    `<div class="p-amount">${usd(price)}${tier.plus ? '<span class="p-plus">+</span>' : ''}</div>` +
    `<div class="pkg-period">${esc(tier.period.replace('once-off', 'one-off'))}</div><p class="pkg-for">${esc(tier.desc)}</p>` +
    `<ul class="pkg-feats">${homeFeats(name)}</ul>` +
    // Each card names its own package in its call to action, so the enquiry arrives
    // already saying which tier it is about. data-package also preselects it in the form.
    `<a class="pkg-cta" href="#contact" data-package="${attr(name)}">Get a free concept for ${esc(name)} <span aria-hidden="true">→</span></a></article>`;
}).join('\n')}
      </div>
      <div class="care" id="retainers">
        <div class="care-head"><h3 class="care-h">After launch</h3><p class="care-sub">A monthly retainer from ${usd(USD_RETAINER_FROM)} covers hosting and keeps the site updated, backed up and secure. Each package has a matching plan, and you can cancel any time with 30 days' notice.</p></div>
${careTiers.map(t => `        <div class="care-row${t.rec ? ' is-rec' : ''}">` +
    `<div class="m-name">${esc(t.name)}</div><div class="m-price">${usd(USD_RETAINERS[t.name])}${t.plus ? '+' : ''}<span> /mo</span></div>` +
    `<div class="care-pair">${esc(t.period.replace(/^pairs/, 'Pairs'))}${t.rec ? '<span class="pkg-tag">Recommended</span>' : ''}</div>` +
    `<p class="care-desc">${esc(t.desc)}</p>` +
    `<ul class="care-feats">${t.feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` +
    `<a class="care-cta" href="#contact" data-package="${attr(t.name)}">Ask about ${esc(t.name)} <span aria-hidden="true">→</span></a></div>`).join('\n')}
      </div>
      <p class="fine">Every service is priced in full on its own page: <a href="${INTL_R.path('web-design')}">websites</a>, <a href="${INTL_R.path('maintenance')}">maintenance</a>, <a href="${INTL_R.path('seo')}">SEO</a>, <a href="${INTL_R.path('ecommerce')}">e-commerce</a>, <a href="${INTL_R.path('booking-systems')}">booking systems</a>, <a href="${INTL_R.path('copywriting')}">copywriting</a>, <a href="${INTL_R.path('video-editing')}">video</a> and <a href="${INTL_R.path('brand-identity')}">brand identity</a>.</p>`;


/* ── the client wall ── one list, laid out identically on both entry pages, so the
   two cannot drift apart. lib/work.js is the only place a business is named. */
const workWall = WORK.map(w =>
  `        <li class="work-item"><img src="/assets/work/${w.logo}" alt="${attr(w.name)}" loading="lazy"></li>`
).join('\n');

/* ── run ── */
export function build({ write = true } = {}) {
  tbc.clear();
  const out = new Map();

  for (const svc of SERVICES) out.set(`services/${svc.slug}.html`, renderPage(svc, SERVICES));
  for (const svc of SERVICES) out.set(`international/${svc.slug}.html`, renderPage(intlService(svc), SERVICES, INTL_R));
  out.set('menu.html', renderMenu(SERVICES));
  out.set(INTL_R.menu.file, renderMenu(SERVICES.map(intlService), INTL_R));

  let index = readFileSync('south-africa.html', 'utf8');
  index = inject(index, 'svc-grid', homeCards, 'south-africa.html');
  index = inject(index, 'work-wall-sa', workWall, 'south-africa.html');
  index = inject(index, 'sa-home-services', saHomeServices, 'south-africa.html');
  index = inject(index, 'foot-services', footerServices, 'south-africa.html');
  index = inject(index, 'nav-services', navServices, 'south-africa.html');
  index = inject(index, 'mob-services', mobServices, 'south-africa.html');
  for (const [key, body] of packageBlocks) index = inject(index, key, body, 'south-africa.html');
  out.set('south-africa.html', index);

  let intl = readFileSync('index.html', 'utf8');
  intl = inject(intl, 'intl-services', intlServices, 'index.html');
  intl = inject(intl, 'intl-home-services', intlHomeServices, 'index.html');
  intl = inject(intl, 'intl-foot-services', intlFootServices, 'index.html');
  intl = inject(intl, 'intl-nav-services', intlNavServices, 'index.html');
  intl = inject(intl, 'intl-mob-services', intlMobServices, 'index.html');
  intl = inject(intl, 'intl-paths', intlPaths, 'index.html');
  intl = inject(intl, 'work-wall', workWall, 'index.html');
  intl = inject(intl, 'intl-pricing', intlPricing, 'index.html');
  out.set('index.html', intl);


  let sitemap = readFileSync('sitemap.xml', 'utf8');
  sitemap = inject(sitemap, 'services', sitemapEntries, 'sitemap.xml');
  out.set('sitemap.xml', sitemap);

  if (write) {
    mkdirSync('services', { recursive: true });
    mkdirSync('international', { recursive: true });
    for (const [path, body] of out) writeFileSync(path, body);
  }
  return { out, tbc: [...tbc], usdMissing };
}

// pathToFileURL, not a template string: the repo path contains spaces, and a
// raw `file://${argv[1]}` never matches the percent-encoded import.meta.url.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { out, tbc, usdMissing } = build();
  for (const path of out.keys()) console.log('wrote', path);
  if (tbc.length) {
    console.log(`\n⚠  ${tbc.length} price placeholder${tbc.length === 1 ? '' : 's'} still to fill in before publishing:`);
    for (const t of tbc) console.log('   PRICE_TBC  ' + t);
    console.log('\n   Set them in lib/services.js, then re-run: node build.mjs');
  } else {
    console.log('\nno price placeholders outstanding');
  }
  if (usdMissing.length) console.log(`homepage pricing: no USD figure yet for ${usdMissing.join(', ')} (lib/pricing-usd.js), so it shows the quote-on-call line`);
}
