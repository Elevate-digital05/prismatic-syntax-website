# Prismatic Syntax

Static site plus one function that mails the contact form. No framework, one dependency
(`nodemailer`, used only by that function). Two entry pages share one stylesheet
(`studio.css`), the hero motion (`home.js`) and the hero's live WebGL prism, the
logo's own shard splitting light (`prism.js`):

- `index.html` is the international homepage. English only, no rand prices, no
  currency or language switch. Like `/south-africa` it is five views in one file
  (Home, Services, Packages, Blog, Contact), switched by a hash router that also
  sends anchors inside a view (`/#retainers`, `/#faq`, the older `/#pricing`) to
  the right one. Contact offers a call first, then email, then WhatsApp.
- `south-africa.html` (`/south-africa`) is the site for South African trades and
  service businesses, and was the homepage until September 2026. Via
  `showPage()` it is also the services / packages / blog / contact views, with
  the ZAR prices.

Alongside them are the generated service pages, the blog posts, three legal pages
and `404.html`, which Vercel shows for any address that does not exist. The service pages and blog posts still speak to South African trades, so
they link back to `/south-africa`, not the homepage. Deployed on Vercel, which
serves the extensionless URLs (`cleanUrls`).

## Service pages are generated

`lib/services.js` is the single source of truth for every service line. From it,
`build.mjs` writes `services/*.html` and injects the derived bits between
`<!--BUILD:…-->` markers: into `south-africa.html` (the service grid, the nav
dropdown, the mobile menu group and the footer links), into `index.html` (the
homepage's services list, deliberately without links or prices) and into
`sitemap.xml`. Everything outside those markers is hand-written and safe to
edit.

`lib/packages.js` does the same for the four website packages: `build.mjs` bakes
each feature list into the package cards, so a crawler reads them in the HTML
rather than after a script runs. They were hand-written in two places once and drifted far
enough to sell an account manager who did not exist.

Every service also has an international page at `/international/<slug>`, in USD,
rendered from the same `lib/services.js` entry with `lib/services-intl.js` laid
over it (the USD tier prices, and only the copy that names South Africa, rands,
EFTs or Paystack). The homepage's service rows link there, never to the rand
pages, and the two versions of each page name each other in hreflang.
The international blog posts are hand-written at `/international/blog/<slug>`
and listed in the Blog view on `/` (`/international/blog` redirects there); the posts under `/blog/` stay South African. The
service pages' "Request a call" buttons send `?package=…&service=…` to the form
on `/`, which preselects the package or retainer and starts the message.

The homepage's prices are separate and in USD: `lib/pricing-usd.js` holds the
packages and the four retainers, and the international service pages are held to it. They are set
by hand, never converted from the rand sheet, because at the exchange rate the
ZAR prices read as offshore template work to a UK or US buyer. While any figure
is `TBD`, `build.mjs` renders "Every project is quoted after a short call."
instead of a price sheet and says so in its output.

```
node build.mjs
```

Run it after any edit to `lib/services.js`, and **commit the generated files** —
Vercel serves them as-is and does not run this. The run prints every unset
`PRICE_TBC` so a placeholder cannot be published by accident.

To add or change a service, edit `lib/services.js` and re-run. Nothing else
needs touching: the page, the homepage card, the nav entry, the footer link, the
sitemap entry and the printable menu all come from that one object.

## The printable menu

`/menu` is generated from the same data, in rand; `/international/menu` is the
same document in USD, from the international versions of each service. It is deliberately **not in the nav**
and carries `noindex` — it is a link you send directly and a PDF you attach to
email, not a landing page.

Printing: open `/menu`, hit **Save as PDF** (or Cmd-P), and choose "Save as
PDF". It is set up for A4 portrait with one service per page; the toolbar and
the contents list do not print. The current 8 services come to 9 pages at about
500KB, with Inter Tight and Manrope embedded and the logo as vector — no raster anywhere, so it
stays sharp at any zoom and small enough to attach.

`check-build.mjs` fails if the menu ever grows a raster image, loses the A4 page
rule, drops a service's contact block, or gets linked from the nav.

## Running it locally

```
node dev-server.mjs
```

Serves the repo on http://localhost:4321, resolving URLs the way Vercel does —
it reads `cleanUrls`, `trailingSlash` and the redirects straight out of
`vercel.json` rather than restating them. It also sends the site-wide headers
from `vercel.json`, so the security headers can be tested before a push, and it
only listens on this machine and refuses hidden files like `.git` and
`.env.local`, because it serves straight out of the repo.

Use this rather than `python -m http.server`, which has no concept of clean
URLs: under it every extensionless link on the site (`/services/web-design`,
`/blog/whatsapp-marketing-website`, `/menu`) 404s locally while working fine in
production, so links can only be checked by reading their href instead of
clicking them.

## Domains

`www.prismaticsyntax.com` is the canonical host everywhere: canonical tags,
`og:url` and the sitemap. `vercel.json` carries host rules so nothing needs a
code change on launch day:

- Every `*.vercel.app` host gets `X-Robots-Tag: noindex, nofollow`, so the
  preview URL stays out of Google while the real domain is not live. It never
  applies to prismaticsyntax.com, so there is no tag to remember to remove.
- `prismaticsyntax.com` (apex) 301s to `www`.
- `elevatedigitals.co.za` 301s to `www`: `/services/*`, `/blog/*`, the legal
  pages and `/menu` keep their path, everything else goes to `/south-africa`. This
  only takes effect once that domain is added to this Vercel project.

`dev-server.mjs` matches redirects by exact path, so it ignores these host rules.

## Security headers

`vercel.json` sends a Content-Security-Policy on every page: scripts and styles
only from this site (inline allowed, because the pages use inline handlers), plus
Whop's analytics host, fonts only from this site, form posts only to this site,
and no framing by other sites. **Adding a third-party script, embed, font, image host or form endpoint
means adding it to that policy first**, or browsers silently block it; a booking
calendar embed is the next thing that will need it. `.vercelignore` keeps build
scripts, `lib/`, `tools/` and `.claude/` out of the deployment, because Vercel
serves every file it uploads. Both contact forms carry a hidden `_gotcha`
honeypot, so bots that fill every field are dropped.

## Contact forms

Both forms post to `api/enquiry.js`, a Vercel function that mails the enquiry straight to
info@prismaticsyntax.com over iCloud's outgoing mail server, with the visitor's address as
reply-to. If the mail does not go, the visitor sees the email and WhatsApp fallback. It needs two
environment variables in the Vercel project, and a redeploy after they change:

- `MAIL_USER`: the full iCloud Mail address of the mailbox that sends.
- `MAIL_PASSWORD`: an app-specific password made at account.apple.com, never the Apple Account
  password. Changing the Apple Account password cancels it, and the forms stop sending until a
  new one is set.

`dev-server.mjs` does not run the function, so a form sent locally shows the fallback.

## Checks

Run these before pushing. They exist because each one has already caught a live bug.

```
node check-prices.mjs      # the rand package and retainer cards match lib/pricing.js
node check-menu-scroll.mjs # tapping a mobile menu link lands at the top of the new page
node check-packages.mjs    # package cards render the features in lib/packages.js
node check-build.mjs       # generated pages are current, and keep the promises we can keep
node check-enquiry.mjs     # the contact form handler (run `npm install` once first)
```

`check-build.mjs` also resolves every internal link against the real filesystem
using `vercel.json`'s rules, so a link that goes nowhere fails here rather than
in front of a visitor.

`check-build.mjs` is the one that guards the copy: every service page must carry
the POPIA legal links, the free-concept offer, a WhatsApp CTA and the real
support hours, must not invent social proof, and must not price anything at a
figure that is not published elsewhere on the site.

It also holds the homepage to the international brief. Outside the one FAQ that
says where the studio is based and the link to `/south-africa` in the footer, the
homepage may not mention South Africa, Cape Town, Johannesburg or Paystack, show
a rand figure, carry the geo or keywords tags, or name SAST without `(UTC+2)`.
Contact must offer a call, then email, then WhatsApp; `/south-africa` must keep
its geo tags, `en_ZA` locale and its own canonical; and the vercel.app host must
stay noindexed.

Both entry pages are also held to the September 2026 decluttering: no scroll
reveals that slide content in, no cycling words, only the hero headline carries the blue highlight, the homepage
FAQ stays at six questions or fewer, and each FAQ's structured data lists exactly
the questions on the page.

The two entry pages also carry matching hreflang tags (`en` and `x-default` for
the homepage, `en-ZA` for `/south-africa`), and the service pages and blog posts,
which are written for South African trades, never link to the homepage. The way
across is "International →" in the nav of `/south-africa`, and "South Africa →" in
the footer of the homepage. It left the homepage's nav in December 2026, because
it showed overseas buyers the same packages at about a quarter of the price.

## Analytics

Visits are counted with Whop's analytics, and only for visitors who agree.
`home.js` shows a small notice on the first scroll of a visit (never over the hero) and loads Whop's script only
after **Allow**. **No thanks**, or a browser sending Global Privacy Control,
means it never loads. The answer is kept in the browser's localStorage under
`ps-analytics`, not a cookie, and the "Change your analytics choice" button on
`/privacy` asks again. `check-build.mjs` fails if a page loads Whop directly, if
the consent check goes, or if the privacy policy stops naming Whop. Whop's host,
`t.whop.tw`, is in the CSP's `script-src`, `connect-src` and `img-src`; if Whop
starts calling another host, add it there too.

## Motion

One signature moment and quiet support for it. Nothing slides in, nothing loops except
the prism, and the prism only draws while it is on screen.

- **The light switches on** (`prism.js` with `studio.css`): on the first sight of an entry
  page the beam crosses above the headline and uncovers it, meets the glass, the spectrum
  opens, and the four discipline rules draw in band order. About 1.5s, once: `home.js`
  marks the hero `.entered`, so coming back to Home does not replay it. The service pages
  play the same order in CSS. Change a time in one file and the other has to follow.
- **Headings** (every `h2` on the entry and service pages): split into letters by
  `home.js`, each arriving as the heading sharpens out of a blur. The heading keeps its
  words as its `aria-label`.
- **Lists that mean something**: the discipline cards draw their band, and one light runs
  through the four process steps, because they happen in turn.
- **Pages and views** (`theme.css`): the next page, or the next view of an entry page,
  opens out of a slit at the angle of the logo's shards (`--slant`), while the nav holds
  still. A link to a place already on the page glides to it. A browser without view
  transitions changes at once.
- **The phone menu** drops along the same slant; closing is quicker than opening.
- **FAQ answers** ease open through `::details-content`; elsewhere they open at once.
- **Feedback**: buttons press in, arrows nudge, and hover styles apply only where there is
  a real pointer, so a tap never leaves one stuck.

Reduced motion keeps the fades and colour changes and drops everything that travels.
Easing tokens are in `theme.css`: `--ease`, `--ease-slow` and `--ease-soft`.

## Payments

The site takes no payments. Clients are invoiced directly and pay by EFT: a 50%
deposit once they approve the concept, the balance before launch, and retainers
monthly. `tools/invoice.html` is the invoice. Paystack was removed in September
2026, and `check-build.mjs` fails if a checkout or payment API comes back.

## Brand

`theme.css` holds every colour, and the corner and glass tokens, as custom properties; `home.css`, `site.css` (service pages) and `article.css` (blog, legal and 404 pages, no glass) build on it. Nothing else in the repo
should carry a literal colour value. `/brand` holds the logo files, favicons and
the menu art. The link previews sit at the root. `brand/README.md` is the source of truth for usage.

## Tools

`tools/invoice.html` — fillable, printable invoice. Not deployed (see
`.vercelignore`); open it locally at http://localhost:4321/tools/invoice.
