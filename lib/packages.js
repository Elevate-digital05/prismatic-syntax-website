// The website packages, once: all four on /south-africa, the first three (no Premium)
// on the USD pages. build.mjs bakes the feature lists into the
// package cards on /south-africa (and five of each into the homepage's USD
// cards), so a crawler sees them in the HTML source rather than only after
// JavaScript runs. They were once written out by hand in two places and had
// drifted far enough to promise clients an account manager that does not exist.
//
// A feature is a string, or [label, 'new'] to carry the "New" badge.

export const PACKAGES = {
  Starter: {
    features: [
      '3–5 pages',
      'Custom brand colours & typography',
      'Mobile-responsive design',
      'WhatsApp chat integration',
      'Professional contact form',
      ['Google Business Profile setup', 'new'],
      'Basic on-page SEO',
      '1 round of revisions',
    ],
  },
  Business: {
    features: [
      'Everything in Starter',
      '6–8 pages',
      ['Copywriting for 3 pages', 'new'],
      'Full on-page SEO',
      'Google Maps + Analytics',
      ['Speed tuning, so pages load fast on phones', 'new'],
      'Priority support: same-day reply on weekdays',
      '2 rounds of revisions',
    ],
  },
  Pro: {
    features: [
      'Everything in Business',
      'Up to 12 pages',
      'E-commerce or booking system',
      ['Payment gateway setup', 'new'],
      ['Full copywriting', 'new'],
      'Blog setup + training',
      'Direct access to the people doing the work',
      '3 rounds of revisions',
    ],
  },
  Premium: {
    features: [
      ['Discovery & strategy workshop', 'new'],
      'Unlimited pages',
      'Custom features, connected to the tools you already use',
      'A full search strategy for Google',
      '4 rounds of revisions',
      'Direct line to the partners throughout',
      'Priority support: same-day reply on weekdays',
    ],
  },
};
