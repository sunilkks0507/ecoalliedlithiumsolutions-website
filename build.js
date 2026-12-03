#!/usr/bin/env node
/*
 * Static site generator for ecoalliedlithiumsolutions.com
 * No dependencies: `node build.js` reads src/ and writes dist/.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'dist');

const readJSON = f => JSON.parse(fs.readFileSync(path.join(SRC, 'data', f), 'utf8'));
const site = readJSON('site.json');
const products = readJSON('products.json');
const posts = readJSON('posts.json').sort((a, b) => b.date.localeCompare(a.date));
const faq = readJSON('faq.json');
const YEAR = new Date().getFullYear();
// Sub-path the site is served from, e.g. "/ecoalliedlithiumsolutions-website" on GitHub Pages
// project sites. Empty when served from the domain root (custom domain, Cloudflare Pages).
const BASE = (process.env.BASE_PATH || '').replace(/\/+$/, '');

/* ---------- helpers ---------- */
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inr = n => '₹' + Number(n).toLocaleString('en-IN');
const pctOff = p => (p.price && p.mrp && p.mrp > p.price) ? Math.round((1 - p.price / p.mrp) * 100) : 0;
const abs = u => site.url + u;
const postUrl = p => { const [y, m, d] = p.date.slice(0, 10).split('-'); return `/${y}/${m}/${d}/${p.slug}/`; };
const productUrl = p => `/product/${p.slug}/`;
const fmtDate = d => new Date(d.replace(' ', 'T')).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const waLink = text => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
const addr = site.address;
const addrInline = `${addr.line1}, ${addr.line2}, ${addr.city} – ${addr.postalCode}`;

function write(rel, content) {
  const f = path.join(OUT, rel);
  if (BASE && rel.endsWith('.html')) {
    // prefix root-relative links (not protocol-relative //) with the base path
    content = content
      .replace(/\b(href|src|action|data-src)="\/(?!\/)/g, `$1="${BASE}/`)
      .replace(/url\('\/(?!\/)/g, `url('${BASE}/`)
      .replace(/"url":"\//g, `"url":"${BASE}/`);
  }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
}
function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
}
const hash = f => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex').slice(0, 8);

/* image dimensions (PNG / JPEG) so the browser can reserve space and avoid layout shift */
const dimCache = {};
function dims(rel) {
  if (dimCache[rel]) return dimCache[rel];
  const f = path.join(SRC, 'images', rel);
  let w = 0, h = 0;
  try {
    const b = fs.readFileSync(f);
    if (b[0] === 0x89 && b[1] === 0x50) { w = b.readUInt32BE(16); h = b.readUInt32BE(20); }
    else if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1], len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; }
        i += 2 + len;
      }
    }
  } catch (e) { console.warn('missing image', rel); }
  return (dimCache[rel] = { w, h });
}
function img(rel, alt, { cls = '', lazy = true, sizes = '' } = {}) {
  const { w, h } = dims(rel);
  return `<img src="/images/${rel}" alt="${esc(alt)}"${w ? ` width="${w}" height="${h}"` : ''}${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}${cls ? ` class="${cls}"` : ''}${sizes ? ` sizes="${sizes}"` : ''}>`;
}

/* ---------- icons (inline SVG, no icon font) ---------- */
const I = {
  whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.43 9.43 0 0 1-4.8-1.32l-.35-.2-3.57.93.96-3.48-.23-.36A9.4 9.4 0 0 1 2.6 12.04C2.6 6.83 6.84 2.6 12.06 2.6c2.52 0 4.9.99 6.68 2.77a9.37 9.37 0 0 1 2.76 6.68c0 5.21-4.24 9.45-9.45 9.45m8.04-17.49A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.7l6.1-1.6a11.33 11.33 0 0 0 5.37 1.37h.01c6.26 0 11.36-5.1 11.37-11.36 0-3.03-1.18-5.89-3.33-8.03"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 4H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 4-8 5-8-5V6l8 5 8-5z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7m0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m1 10.4 3.5 2.1-.8 1.3L11 13V7h2z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10m0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4M17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4M21.9 7c-.1-1.6-.4-3-1.6-4.2S17.6 1.2 16 1.1C14.4 1 9.6 1 8 1.1 6.4 1.2 5 1.5 3.8 2.7S2.2 5.4 2.1 7C2 8.6 2 13.4 2.1 15c.1 1.6.4 3 1.6 4.2s2.6 1.5 4.2 1.6c1.6.1 6.4.1 8 0 1.6-.1 3-.4 4.2-1.6s1.5-2.6 1.6-4.2c.1-1.6.1-6.4.2-8m-2.1 10.8a3.3 3.3 0 0 1-1.8 1.8c-1.3.5-4.3.4-5.8.4s-4.5.1-5.8-.4a3.3 3.3 0 0 1-1.8-1.8c-.5-1.3-.4-4.3-.4-5.8s-.1-4.5.4-5.8A3.3 3.3 0 0 1 6.2 4.4c1.3-.5 4.3-.4 5.8-.4s4.5-.1 5.8.4a3.3 3.3 0 0 1 1.8 1.8c.5 1.3.4 4.3.4 5.8s.1 4.5-.4 5.8"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8M9.6 15.6V8.4l6.2 3.6z"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1 3 5v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V5zm-2 16-4-4 1.4-1.4 2.6 2.6 6.6-6.6L18 9z"/></svg>',
  support: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1a9 9 0 0 0-9 9v7a3 3 0 0 0 3 3h3v-8H5v-2a7 7 0 0 1 14 0v2h-4v8h4v1h-7v2h6a3 3 0 0 0 3-3V10a9 9 0 0 0-9-9"/></svg>',
  award: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-4 12.7V23l4-2 4 2v-8.3A7 7 0 0 0 12 2m0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10"/></svg>',
  handshake: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.2 5.3 9.4 8.1a1 1 0 0 0 0 1.4 1 1 0 0 0 1.4 0l2-2 5.6 5.6 2.6-2.6-4.2-4.2a3 3 0 0 0-4.2 0zM2 11l4.6 4.6 1.4-1.4 1.6 1.6a1 1 0 0 0 1.4 0l.1-.1 1 1a1 1 0 0 0 1.4 0l.4-.4.6.6a1 1 0 0 0 1.4 0l1.4-1.4-5.6-5.6-1.3 1.3a3 3 0 0 1-4.2-4.2L8.6 4.8 6.4 2.6z"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17 8C8 10 5.9 16.2 3.8 21.3l1.9.7.9-2.3c.5.2 1 .3 1.4.3C19 20 22 3 22 3c-1 2-8 2.3-13 3.3S2 11.5 2 13.5s1.8 3.8 1.8 3.8C7 8 17 8 17 8"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 4 10.6 5.4l5.6 5.6H4v2h12.2l-5.6 5.6L12 20l8-8z"/></svg>',
  truck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 8h-3V4H3a2 2 0 0 0-2 2v11h2a3 3 0 0 0 6 0h6a3 3 0 0 0 6 0h2v-5zM6 18.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m13.5-9 2 2.5H17V9.5zM18 18.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3"/></svg>',
  tool: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9a6 6 0 0 0-6.7-1.2L9.3 5.7 6.5 8.5 2.5 4.6A6 6 0 0 0 3.8 11.3a6 6 0 0 0 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l1.5-1.5c.4-.4.4-1.1 0-1.4"/></svg>',
};

/* ---------- assets ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
const cssV = hash(path.join(SRC, 'assets', 'style.css'));
const jsV = hash(path.join(SRC, 'assets', 'main.js'));

/* ---------- layout ---------- */
const NAV = [
  ['/', 'Home'], ['/about/', 'About Us'], ['/products/', 'Products'],
  ['/blog/', 'Blog'], ['/faq/', 'FAQ'], ['/contact/', 'Contact Us'],
];

const localBusinessLD = {
  '@context': 'https://schema.org',
  '@type': 'Store',
  '@id': site.url + '/#business',
  name: site.name,
  alternateName: site.shortName,
  url: site.url + '/',
  logo: abs('/images/2025/09/cropped-Logo-for-White-BG.png'),
  image: abs('/images/2025/09/about-us-01.jpg'),
  description: site.description,
  telephone: site.phone,
  email: site.email,
  priceRange: '₹₹',
  address: {
    '@type': 'PostalAddress',
    streetAddress: `${addr.line1}, ${addr.line2}`,
    addressLocality: addr.city, addressRegion: addr.region, postalCode: addr.postalCode, addressCountry: addr.country,
  },
  openingHours: site.hours.map(h => h.schema),
  sameAs: Object.values(site.social),
  paymentAccepted: 'Cash, Credit Card, Debit Card, UPI',
  currenciesAccepted: 'INR',
};

function layout({ title, description, url, body, image, ld = [], active = '', bodyClass = '' }) {
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} – ${site.tagline}`;
  const desc = description || site.description;
  const ogImage = abs('/images/' + (image || '2025/09/about-us-01.jpg'));
  const ldBlocks = [localBusinessLD, ...ld].map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
  const nav = NAV.map(([href, label]) => `<li><a href="${href}"${active === href ? ' aria-current="page"' : ''}>${label}</a></li>`).join('');
  return `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${abs(url)}">
<meta name="theme-color" content="#0b0f0c">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${abs(url)}">
<meta property="og:image" content="${ogImage}">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/images/2025/09/cropped-Logo-for-White-BG.png" type="image/png">
<link rel="apple-touch-icon" href="/images/2025/09/cropped-Logo-for-White-BG.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/assets/style.css?v=${cssV}">
${ldBlocks}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
<div class="topbar">
  <div class="wrap topbar__in">
    <a href="tel:${site.phone}">${I.phone}<span>${site.phoneDisplay}</span></a>
    <a href="mailto:${site.email}" class="hide-sm">${I.mail}<span>${site.email}</span></a>
    <span class="topbar__hours hide-sm">${I.clock}<span>Tue–Sun 11am–8pm · Mon 11am–2pm</span></span>
  </div>
</div>
<header class="header">
  <div class="wrap header__in">
    <a href="/" class="logo" aria-label="${esc(site.name)} – home">
      <img src="/images/2025/09/EALS-Logo.png" alt="${esc(site.name)}" width="1412" height="388">
    </a>
    <button class="nav-toggle" aria-expanded="false" aria-controls="nav" aria-label="Open menu">${I.menu}</button>
    <nav id="nav" class="nav" aria-label="Main">
      <ul>${nav}</ul>
      <a class="btn btn--sm btn--wa" href="${waLink('Hi EALS, I would like to know more about your lithium UPS products.')}" target="_blank" rel="noopener">${I.whatsapp}<span>WhatsApp</span></a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<div class="perks" aria-label="Why buy from us">
  <div class="perks__track">${[...site.perks, ...site.perks].map((p, i) => `<span${i >= site.perks.length ? ' aria-hidden="true"' : ''}>${esc(p)}</span>`).join('')}</div>
</div>
<footer class="footer">
  <div class="wrap footer__grid">
    <div>
      <img class="footer__logo" src="/images/2025/09/EALS-Logo.png" alt="${esc(site.name)}" width="1412" height="388" loading="lazy">
      <p>Pune's one-stop shop for lithium-ion UPS, inverter batteries and energy storage. Switch to Lithium, switch to the future.</p>
      <div class="social">
        <a href="${site.social.instagram}" target="_blank" rel="noopener" aria-label="Instagram">${I.instagram}</a>
        <a href="${site.social.youtube}" target="_blank" rel="noopener" aria-label="YouTube">${I.youtube}</a>
        <a href="https://wa.me/${site.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp">${I.whatsapp}</a>
      </div>
    </div>
    <div>
      <h2 class="footer__h">Quick Links</h2>
      <ul class="footer__links">${NAV.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join('')}</ul>
    </div>
    <div>
      <h2 class="footer__h">Contact</h2>
      <ul class="footer__contact">
        <li>${I.pin}<span>${esc(addrInline)}</span></li>
        <li>${I.phone}<a href="tel:${site.phone}">${site.phoneDisplay}</a></li>
        <li>${I.mail}<a href="mailto:${site.email}">${site.email}</a></li>
      </ul>
    </div>
    <div>
      <h2 class="footer__h">Business Hours</h2>
      <ul class="footer__hours">${site.hours.map(h => `<li><strong>${esc(h.days)}</strong><span>${esc(h.time)}</span></li>`).join('')}</ul>
    </div>
  </div>
  <div class="footer__bottom wrap">
    <span>© 2025–${YEAR} ${esc(site.name)}. All rights reserved.</span>
    <span>*Free installation within serviceable areas.</span>
  </div>
</footer>
<a class="wa-float" href="${waLink('Hi EALS, I have a question about lithium UPS.')}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${I.whatsapp}</a>
<script src="/assets/main.js?v=${jsV}" defer></script>
</body>
</html>`;
}

/* ---------- components ---------- */
function priceBlock(p, big = false) {
  if (!p.price) return `<div class="price${big ? ' price--big' : ''}"><span class="price__now price__now--ask">Price on request</span></div>`;
  const off = pctOff(p);
  return `<div class="price${big ? ' price--big' : ''}"><span class="price__now">${inr(p.price)}</span>${p.mrp && off ? `<s class="price__mrp" aria-label="MRP">${inr(p.mrp)}</s><span class="price__off">${off}% off</span>` : ''}</div>`;
}
function productImage(p, opts) {
  if (p.images.length) return img(p.images[0], `${p.name} – ${p.rating}`, opts);
  return `<div class="ph-img" role="img" aria-label="${esc(p.name)}"><span>${esc(p.model)}</span><small>Image coming soon</small></div>`;
}
function productCard(p) {
  const msg = `Hi EALS, I'm interested in the ${p.name}${p.price ? ` (${inr(p.price)})` : ''}. Please share details.`;
  return `<article class="card pcard" data-type="${esc(p.type)}" data-price="${p.price || 9e9}" data-watts="${parseInt(p.watts) || 0}">
  <a href="${productUrl(p)}" class="pcard__img">${productImage(p)}${pctOff(p) ? `<span class="badge badge--sale">${pctOff(p)}% off</span>` : ''}</a>
  <div class="pcard__body">
    <div class="pcard__meta"><span class="tag">${esc(p.type)}</span><span class="tag tag--ghost">${esc(p.rating)}</span></div>
    <h3 class="pcard__title"><a href="${productUrl(p)}">${esc(p.name)}</a></h3>
    <ul class="pcard__specs">
      ${p.watts ? `<li><b>${esc(p.watts)}</b> output</li>` : ''}
      ${p.battery ? `<li><b>${esc(p.battery.replace(/\s*\(.*\)/, ''))}</b> battery</li>` : ''}
      ${p.warrantyBattery ? `<li><b>${esc(p.warrantyBattery.replace(/\s*\(.*\)/, '').replace(' Months', ' mo'))}</b> battery warranty</li>` : ''}
    </ul>
    ${priceBlock(p)}
    <div class="pcard__cta">
      <a class="btn btn--ghost btn--sm" href="${productUrl(p)}">Details</a>
      <a class="btn btn--wa btn--sm" href="${waLink(msg)}" target="_blank" rel="noopener">${I.whatsapp}<span>Enquire</span></a>
    </div>
  </div>
</article>`;
}
function pageHero(title, sub, crumbs = []) {
  return `<section class="phero"><div class="wrap">
  ${crumbs.length ? `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a>${crumbs.map(([h, l]) => h ? ` / <a href="${h}">${esc(l)}</a>` : ` / <span aria-current="page">${esc(l)}</span>`).join('')}</nav>` : ''}
  <h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}
</div></section>`;
}
function breadcrumbLD(items) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([u, n], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: abs(u) })) };
}
const ctaBand = (h = 'Not sure which model you need?', p = 'Tell us what you want to run during a power cut. We will recommend the right lithium UPS, free of charge.') => `
<section class="ctaband"><div class="wrap ctaband__in">
  <div><h2>${esc(h)}</h2><p>${esc(p)}</p></div>
  <div class="ctaband__btns">
    <a class="btn btn--wa" href="${waLink('Hi EALS, please help me choose the right lithium UPS.')}" target="_blank" rel="noopener">${I.whatsapp}<span>Chat on WhatsApp</span></a>
    <a class="btn btn--light" href="tel:${site.phone}">${I.phone}<span>${site.phoneDisplay}</span></a>
  </div>
</div></section>`;

/* ---------- pages ---------- */
const pages = [];
const page = (url, html) => { pages.push(url); write(url === '/404' ? '404.html' : path.join(url, 'index.html'), html); };

/* Home */
(() => {
  const featured = products.filter(p => p.price).slice(0, 6);
  const body = `
<section class="hero">
  <div class="hero__bg" style="background-image:url('/images/2025/10/Product-Page.jpg')"></div>
  <div class="wrap hero__in">
    <div class="hero__copy">
      <p class="eyebrow">Eco Allied Lithium Solutions · Pune</p>
      <h1>Next-Gen Energy: <span class="hl">Customized Lithium Power</span></h1>
      <p class="lead">Lithium-ion UPS and inverter batteries for homes, shops and offices. They are maintenance-free, charge fast and last up to 10+ years. All brands and types of lithium batteries are available under one roof.</p>
      <div class="hero__cta">
        <a class="btn btn--primary" href="/products/">View products ${I.arrow}</a>
        <a class="btn btn--wa" href="${waLink('Hi EALS, I would like a quote for a lithium UPS.')}" target="_blank" rel="noopener">${I.whatsapp}<span>Get a quote</span></a>
      </div>
      <ul class="hero__ticks">
        <li>${I.check}Free installation*</li><li>${I.check}Cash on delivery</li><li>${I.check}All-India service</li>
      </ul>
    </div>
    <div class="hero__art">${img('2025/09/3.png', 'Lithium-ion battery cell', { lazy: false })}</div>
  </div>
</section>

<section class="stats"><div class="wrap stats__grid">
  <div><b data-count="500">500</b><span>sq.ft. stocking space</span></div>
  <div><b data-count="25">25</b><span>cities with service</span></div>
  <div><b data-count="2000">2,000</b><span>partners</span></div>
  <div><b data-count="10000">10,000</b><span>energy experts in our network</span></div>
</div></section>

<section class="section"><div class="wrap split">
  <div class="split__media">${img('2025/09/Home-Solutions.jpg', 'Home with solar panels, lithium battery storage and EV charging')}</div>
  <div class="split__copy">
    <p class="eyebrow">Shaping Tomorrow's Energy Solutions</p>
    <h2>Power up your future with Eco Allied</h2>
    <p>We are pioneers in the market, offering a comprehensive selection of all brands and types of lithium batteries in a single location, catering to all your lithium requirements.</p>
    <p>From EV and e-rickshaw batteries to solar energy storage and Battery Energy Storage Systems (BESS), our products are engineered for sustainability, durability and superior performance, with longer life cycles, faster charging and consistent power output.</p>
    <a class="btn btn--ghost" href="/about/">More about us ${I.arrow}</a>
  </div>
</div></section>

<section class="section section--tint"><div class="wrap">
  <div class="section__head">
    <div><p class="eyebrow">Basukey Lithium UPS</p><h2>Popular models</h2></div>
    <a class="link-arrow" href="/products/">See all ${products.length} models ${I.arrow}</a>
  </div>
  <div class="grid grid--3">${featured.map(productCard).join('')}</div>
</div></section>

<section class="section"><div class="wrap">
  <div class="section__head section__head--center">
    <div><p class="eyebrow">Why EALS</p><h2>Innovating the Future of Energy</h2>
    <p class="muted">Driven by quality, integrity and customer trust, we are advancing energy storage solutions that power progress and enable a sustainable future.</p></div>
  </div>
  <div class="grid grid--4 features">
    <div class="feature">${I.shield}<h3>AIS-Certified Power</h3><p>Certified lithium systems with built-in BMS protection against overcharge, short circuit and overheating.</p></div>
    <div class="feature">${I.support}<h3>Reliable Support</h3><p>Free installation*, WhatsApp support and all-India warranty service with no charge on parts or shipping.</p></div>
    <div class="feature">${I.award}<h3>Superior Quality</h3><p>2,500+ cycle batteries with up to 6-year battery warranty and 2-year UPS warranty.</p></div>
    <div class="feature">${I.handshake}<h3>Trusted by OEMs</h3><p>A network of 2,000+ partners relies on our lithium solutions for homes, businesses and industry.</p></div>
  </div>
</div></section>

<section class="section section--dark"><div class="wrap split split--rev">
  <div class="split__media">${img('2025/09/bike-with-battery.jpg', 'Electric two-wheeler powered by a lithium battery')}</div>
  <div class="split__copy">
    <p class="eyebrow">Smarter Power, Greener Planet</p>
    <h2>Why switch from lead-acid to lithium?</h2>
    <p>Our lithium-ion batteries are a cleaner, longer-lasting and more efficient alternative to traditional lead-acid batteries. They reduce environmental impact while delivering better performance.</p>
    <div class="table-wrap"><table class="cmp">
      <thead><tr><th></th><th>Lead-acid</th><th>Lithium-ion</th></tr></thead>
      <tbody>
        <tr><th>Lifespan</th><td>3–5 years</td><td class="good">10+ years</td></tr>
        <tr><th>Maintenance</th><td>Water top-ups</td><td class="good">Zero</td></tr>
        <tr><th>Charging</th><td>Slow</td><td class="good">Fast</td></tr>
        <tr><th>Size &amp; weight</th><td>Bulky</td><td class="good">Compact, light</td></tr>
        <tr><th>Safety</th><td>Acid leaks, gas</td><td class="good">Sealed, BMS-protected</td></tr>
      </tbody>
    </table></div>
    <a class="btn btn--primary" href="${postUrl(posts.find(p => /lead-acid/.test(p.slug)) || posts[0])}">Read the full comparison ${I.arrow}</a>
  </div>
</div></section>

<section class="section"><div class="wrap">
  <div class="section__head"><div><p class="eyebrow">From the blog</p><h2>Latest articles</h2></div><a class="link-arrow" href="/blog/">All articles ${I.arrow}</a></div>
  <div class="grid grid--3">${posts.map(postCard).join('')}</div>
</div></section>
${ctaBand()}`;
  page('/', layout({ url: '/', body, active: '/', bodyClass: 'home' }));
})();

function postCard(p) {
  return `<article class="card post">
  <a href="${postUrl(p)}" class="post__img">${img(p.image, p.title)}</a>
  <div class="post__body"><time datetime="${p.date.slice(0, 10)}">${fmtDate(p.date)}</time>
  <h3><a href="${postUrl(p)}">${esc(p.title)}</a></h3><p>${esc(p.excerpt)}</p>
  <a class="link-arrow" href="${postUrl(p)}">Read more ${I.arrow}</a></div>
</article>`;
}

/* About */
page('/about/', layout({
  url: '/about/', active: '/about/', title: 'About Us', image: '2025/09/about-us-01.jpg',
  description: 'Eco Allied Lithium Solutions builds and supplies advanced lithium-ion batteries for EVs, e-rickshaws, solar storage, UPS and BESS. Learn about our vision, mission and founder.',
  ld: [breadcrumbLD([['/', 'Home'], ['/about/', 'About Us']])],
  body: `${pageHero('About Us', 'Innovation and reliability, engineered into every lithium battery.', [[null, 'About Us']])}
<section class="section"><div class="wrap split">
  <div class="split__media">${img('2025/09/about-us-01.jpg', 'EALS lithium battery with wind and solar energy in the background')}</div>
  <div class="split__copy"><p class="eyebrow">What we do</p><h2>Smart Energy Solutions</h2>
  <p>At Eco Allied Lithium Solutions, we bring innovation and reliability together to create advanced lithium-ion batteries. From electric vehicles and e-rickshaws to solar storage and large-scale BESS, our solutions are engineered for efficiency, safety and long-lasting performance.</p></div>
</div></section>
<section class="section section--tint"><div class="wrap split split--rev">
  <div class="split__media">${img('2025/09/about-us-02.jpg', 'Sustainable lithium energy storage')}</div>
  <div class="split__copy"><p class="eyebrow">Why we exist</p><h2>Powering a Greener Future</h2>
  <p>We are committed to building a greener and more sustainable future by delivering eco-friendly energy solutions. Through continuous innovation and rigorous quality standards, we empower businesses, industries and households with dependable power that drives progress while protecting the planet.</p></div>
</div></section>
<section class="section"><div class="wrap grid grid--3 vmv">
  <div class="card vmv__item"><span class="vmv__icon">${I.bolt}</span><h3>Vision</h3><p>To power a sustainable future through advanced lithium energy solutions and lead the clean energy storage revolution, creating a world where energy is clean, limitless and accessible. By redefining energy storage, we aim to electrify industries, empower mobility and drive the transition toward a carbon-neutral planet.</p></div>
  <div class="card vmv__item"><span class="vmv__icon">${I.leaf}</span><h3>Mission</h3><p>To design and deliver high-performance lithium batteries that accelerate the clean energy revolution while meeting today's energy demands. We work with partners and customers to electrify transportation, decarbonize energy systems and provide scalable, reliable battery solutions, accessibly, efficiently and ethically.</p></div>
  <div class="card vmv__item"><span class="vmv__icon">${I.shield}</span><h3>Core Values</h3><p>Innovation, integrity, safety and customer focus guide everything we do. We explore new technologies, uphold ethical responsibility and engineer every product for reliability, durability and safety, delivering solutions that are intuitive, adaptable and designed with empathy for people and the planet.</p></div>
</div></section>
<section class="section section--dark"><div class="wrap leader">
  <p class="eyebrow">Our visionary leader</p>
  <h2>Chandrashekar Shetty</h2>
  <p class="leader__role">Founder · B.Com (Finance), MBA (Operations)</p>
  <p>The visionary behind Eco Allied Lithium Solutions recognised the urgent need for sustainable, high-performance energy solutions. Driven by a passion for innovation and a commitment to environmental responsibility, the founder combined deep industry knowledge with creative thinking to build a company that redefines energy storage. That forward-looking approach and dedication to clean technology have shaped Eco Allied into a trusted name in lithium-ion battery solutions for industries, businesses and households.</p>
  <blockquote>“Progress is achieved by taking consistent steps forward, and success is built on the courage to keep moving, even in the face of challenges.”</blockquote>
</div></section>
${ctaBand('Ready to switch to lithium?', 'Visit our store in Wakad, Pune or talk to us on WhatsApp. We deliver and install across India.')}`,
}));

/* Products listing */
(() => {
  const types = [...new Set(products.map(p => p.type))];
  const appliances = [
    ['LED bulb / tube light', 15, 4], ['Ceiling fan', 75, 2], ['Wi-Fi router', 15, 1], ['LED TV', 100, 0],
    ['Desktop computer', 200, 0], ['Laptop', 65, 0], ['CCTV system (4 cams + DVR)', 60, 0], ['Refrigerator', 250, 0],
    ['Printer / POS machine', 150, 0], ['Water purifier', 60, 0], ['Mixer / grinder', 500, 0], ['Air cooler', 200, 0],
  ];
  const chooserData = products.map(p => ({ slug: p.slug, name: p.name, watts: parseInt(p.watts) || 0, price: p.price, rating: p.rating, url: productUrl(p) }));
  const body = `${pageHero('Lithium UPS & Battery Collection', 'Basukey inbuilt and external lithium UPS systems from 500 VA to 10 kVA, with prices and full specifications.', [[null, 'Products']])}
<section class="section section--tight"><div class="wrap">
  <div class="toolbar">
    <div class="chips" role="group" aria-label="Filter by type">
      <button class="chip is-active" data-filter="all" aria-pressed="true">All (${products.length})</button>
      ${types.map(t => `<button class="chip" data-filter="${esc(t)}" aria-pressed="false">${esc(t)} (${products.filter(p => p.type === t).length})</button>`).join('')}
    </div>
    <label class="sort">Sort by
      <select id="sort"><option value="watts">Capacity: low to high</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select>
    </label>
  </div>
  <p class="muted small typehelp"><b>Inbuilt</b> models have the lithium battery built into a single wall-mountable unit. <b>External</b> combos pair a UPS with a separate lithium battery cabinet for higher loads.</p>
  <div class="grid grid--3" id="plist">${products.map(productCard).join('')}</div>
</div></section>

<section class="section section--tint" id="chooser"><div class="wrap">
  <div class="section__head"><div><p class="eyebrow">Product chooser</p><h2>Which model do I need?</h2>
  <p class="muted">Select what you want to run during a power cut. We'll add up the load and suggest models with about 20% headroom.</p></div></div>
  <div class="chooser">
    <form class="chooser__list" id="chooserForm">
      ${appliances.map(([n, w, q], i) => `<div class="appl"><label for="ap${i}">${esc(n)} <small>~${w}W</small></label><input id="ap${i}" type="number" min="0" max="50" value="${q}" data-w="${w}" inputmode="numeric" aria-label="Quantity of ${esc(n)}"></div>`).join('')}
    </form>
    <div class="chooser__result" aria-live="polite">
      <p class="chooser__load">Estimated load: <b id="load">0</b> W</p>
      <div id="reco"></div>
      <p class="small muted">Wattages are typical values. Backup time depends on battery capacity and actual usage. Call us for an exact sizing.</p>
    </div>
  </div>
  <script type="application/json" id="chooserData">${JSON.stringify(chooserData).replace(/</g, '\\u003c')}</script>
</div></section>

<section class="section"><div class="wrap">
  <div class="section__head"><div><p class="eyebrow">Compare</p><h2>All models at a glance</h2></div></div>
  <div class="table-wrap"><table class="spec-table compare">
    <thead><tr><th>Model</th><th>Type</th><th>Rating</th><th>Output</th><th>Battery</th><th>Voltage</th><th>Battery warranty</th><th>UPS warranty</th><th>Price</th></tr></thead>
    <tbody>${products.map(p => `<tr><th><a href="${productUrl(p)}">${esc(p.model)}</a></th><td>${esc(p.type)}</td><td>${esc(p.rating)}</td><td>${esc(p.watts || '–')}</td><td>${esc(p.battery || '–')}</td><td>${esc(p.voltage || '–')}</td><td>${esc((p.warrantyBattery || '–').replace(/\s*\(.*\)/, ''))}</td><td>${esc((p.warrantyUps || '–').replace(/\s*\(.*\)/, ''))}</td><td>${p.price ? inr(p.price) : 'On request'}</td></tr>`).join('')}</tbody>
  </table></div>
</div></section>
${ctaBand()}`;
  page('/products/', layout({
    url: '/products/', active: '/products/', title: 'Lithium UPS Products & Prices', image: '2025/10/Bd1000.png',
    description: `Compare ${products.length} Basukey lithium UPS models (500 VA – 10 kVA): prices, wattage, battery capacity and warranty. COD, free installation and all-India service from EALS, Pune.`,
    ld: [breadcrumbLD([['/', 'Home'], ['/products/', 'Products']]), {
      '@context': 'https://schema.org', '@type': 'ItemList',
      itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(productUrl(p)), name: p.name })),
    }],
    body,
  }));
})();

/* Product detail pages */
const PROTECTIONS = ['Overcharge protection', 'Deep-discharge protection', 'Cell balancing', 'Short-circuit protection', 'Over-current protection', 'Reverse-polarity protection', 'Over-temperature protection'];
for (const p of products) {
  const msg = `Hi EALS, I'm interested in the ${p.name}${p.price ? ` (${inr(p.price)})` : ''}. Please share details.`;
  const specs = [
    ['Model', p.model], ['Type', p.type === 'Inbuilt' ? 'Inbuilt (battery inside UPS)' : 'External (UPS + battery cabinet)'], ['Rating', p.rating],
    ['Output (watt capacity)', p.watts], ['Battery capacity', p.battery], ['DC voltage', p.voltage], ['Battery energy', p.energy],
    ['Battery type', p.batteryType], ['Life cycle', p.cycles], ['Battery warranty', p.warrantyBattery], ['UPS warranty', p.warrantyUps],
  ].filter(([, v]) => v);
  const related = products.filter(x => x.slug !== p.slug && x.type === p.type).slice(0, 3);
  const gallery = p.images.length > 1 ? `<div class="gallery__thumbs" role="list">${p.images.map((im, i) => `<button role="listitem" class="gallery__thumb${i === 0 ? ' is-active' : ''}" data-src="/images/${im}" aria-label="Show image ${i + 1}">${img(im, '')}</button>`).join('')}</div>` : '';
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.model, mpn: p.model,
    brand: { '@type': 'Brand', name: 'Basukey' }, category: 'Lithium UPS / Inverter',
    description: p.intro, url: abs(productUrl(p)),
    ...(p.images.length ? { image: p.images.map(im => abs('/images/' + im)) } : {}),
    additionalProperty: specs.map(([n, v]) => ({ '@type': 'PropertyValue', name: n, value: v })),
    ...(p.price ? { offers: { '@type': 'Offer', price: p.price, priceCurrency: 'INR', availability: 'https://schema.org/InStock', url: abs(productUrl(p)), seller: { '@id': site.url + '/#business' } } } : {}),
  };
  const body = `
<section class="pdp"><div class="wrap">
  <nav class="crumbs crumbs--dark" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/products/">Products</a> / <span aria-current="page">${esc(p.model)}</span></nav>
  <div class="pdp__grid">
    <div class="gallery">
      <div class="gallery__main">${productImage(p, { lazy: false })}${pctOff(p) ? `<span class="badge badge--sale">${pctOff(p)}% off</span>` : ''}</div>
      ${gallery}
    </div>
    <div class="pdp__info">
      <div class="pcard__meta"><span class="tag">${esc(p.type)}</span><span class="tag tag--ghost">${esc(p.rating)}</span><span class="tag tag--ok">In stock</span></div>
      <h1>${esc(p.name)}</h1>
      ${priceBlock(p, true)}
      <p class="pdp__intro">${esc(p.intro)}</p>
      <ul class="keyspecs">
        ${p.watts ? `<li>${I.bolt}<span><b>${esc(p.watts)}</b>Output</span></li>` : ''}
        ${p.battery ? `<li>${I.leaf}<span><b>${esc(p.battery.replace(/\s*\(.*\)/, ''))}</b>Battery</span></li>` : ''}
        ${p.cycles ? `<li>${I.award}<span><b>${esc(p.cycles.replace(' cycles', ''))}</b>Cycles</span></li>` : ''}
        ${p.warrantyBattery ? `<li>${I.shield}<span><b>${esc(p.warrantyBattery.replace(/\s*\(.*\)/, '').replace(' Months', ' mo'))}</b>Battery warranty</span></li>` : ''}
      </ul>
      <div class="pdp__cta">
        <a class="btn btn--wa btn--lg" href="${waLink(msg)}" target="_blank" rel="noopener">${I.whatsapp}<span>Enquire on WhatsApp</span></a>
        <a class="btn btn--ghost btn--lg" href="tel:${site.phone}">${I.phone}<span>Call ${site.phoneDisplay}</span></a>
      </div>
      <ul class="pdp__perks">
        <li>${I.truck}Dispatch in 24 hrs · delivery in 3–5 days</li>
        <li>${I.tool}Free installation*</li>
        <li>${I.check}Cash on delivery · all major cards</li>
        <li>${I.support}All-India warranty service</li>
      </ul>
    </div>
  </div>
</div></section>

<section class="section section--tight"><div class="wrap pdp__details">
  <div>
    <h2>Specifications</h2>
    <div class="table-wrap"><table class="spec-table"><tbody>${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>
    ${p.wattsNote ? `<p class="muted small">${esc(p.wattsNote)}</p>` : ''}
  </div>
  <div>
    ${p.why.length ? `<h2>Why choose ${esc(p.model)}?</h2><ul class="ticks">${p.why.map(w => `<li>${I.check}<span>${esc(w)}</span></li>`).join('')}</ul>` : ''}
    ${p.idealFor.length ? `<h2>Ideal for</h2><ul class="pills">${p.idealFor.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    <h2>Built-in protections</h2>
    <ul class="pills pills--soft">${PROTECTIONS.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
  </div>
</div></section>

${related.length ? `<section class="section section--tint"><div class="wrap">
  <div class="section__head"><div><h2>Related models</h2></div><a class="link-arrow" href="/products/">All products ${I.arrow}</a></div>
  <div class="grid grid--3">${related.map(productCard).join('')}</div>
</div></section>` : ''}
${ctaBand()}`;
  page(productUrl(p), layout({
    url: productUrl(p), active: '/products/', title: `${p.name} (${p.rating}${p.watts ? ', ' + p.watts : ''})${p.price ? ' – ' + inr(p.price) : ''}`,
    description: `${p.name}: ${[p.watts && p.watts + ' output', p.battery && p.battery + ' battery', p.warrantyBattery && p.warrantyBattery + ' battery warranty'].filter(Boolean).join(', ')}. ${p.price ? 'Price ' + inr(p.price) + '. ' : ''}COD & free installation from EALS, Pune.`,
    image: p.images[0], ld: [ld, breadcrumbLD([['/', 'Home'], ['/products/', 'Products'], [productUrl(p), p.model]])], body,
  }));
}

/* Blog index & posts */
page('/blog/', layout({
  url: '/blog/', active: '/blog/', title: 'Blog', description: 'Guides and news on lithium-ion batteries, inverters, home battery systems and clean energy from Eco Allied Lithium Solutions.',
  ld: [breadcrumbLD([['/', 'Home'], ['/blog/', 'Blog']])],
  body: `${pageHero('Blog', 'Guides on lithium batteries, home backup and clean energy.', [[null, 'Blog']])}
<section class="section"><div class="wrap grid grid--3">${posts.map(postCard).join('')}</div></section>${ctaBand()}`,
}));
for (const p of posts) {
  const others = posts.filter(x => x !== p);
  page(postUrl(p), layout({
    url: postUrl(p), active: '/blog/', title: p.title, description: p.excerpt, image: p.image,
    ld: [{
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, datePublished: p.date.replace(' ', 'T') + '+05:30',
      image: abs('/images/' + p.image), mainEntityOfPage: abs(postUrl(p)),
      author: { '@type': 'Organization', name: site.name }, publisher: { '@id': site.url + '/#business' },
    }, breadcrumbLD([['/', 'Home'], ['/blog/', 'Blog'], [postUrl(p), p.title]])],
    body: `<article class="article">
  <header class="article__head wrap wrap--narrow">
    <nav class="crumbs crumbs--dark" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/blog/">Blog</a></nav>
    <h1>${esc(p.title)}</h1>
    <p class="muted"><time datetime="${p.date.slice(0, 10)}">${fmtDate(p.date)}</time> · ${esc(site.name)}</p>
  </header>
  <div class="wrap wrap--narrow">
    <div class="article__img">${img(p.image, p.title, { lazy: false })}</div>
    <div class="prose">${p.content}</div>
    <div class="article__cta card">
      <h2>Looking for a lithium UPS?</h2>
      <p>See prices and specifications for every model, or ask us directly.</p>
      <div class="ctaband__btns"><a class="btn btn--primary" href="/products/">View products ${I.arrow}</a><a class="btn btn--wa" href="${waLink('Hi EALS, I read your blog and have a question.')}" target="_blank" rel="noopener">${I.whatsapp}<span>WhatsApp us</span></a></div>
    </div>
  </div>
</article>
<section class="section section--tint"><div class="wrap"><h2>More articles</h2><div class="grid grid--3">${others.map(postCard).join('')}</div></div></section>`,
  }));
}

/* FAQ */
page('/faq/', layout({
  url: '/faq/', active: '/faq/', title: 'FAQ – Lithium Batteries, Orders & Warranty',
  description: 'Answers about lithium-ion UPS batteries: safety, life cycle, charging, warranty, delivery, returns and choosing the right capacity.',
  ld: [breadcrumbLD([['/', 'Home'], ['/faq/', 'FAQ']]), {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.flatMap(g => g.items).map(it => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a } })),
  }],
  body: `${pageHero("Got Questions? We've Got Answers", 'Everything you need to know about lithium batteries, ordering, delivery and warranty.', [[null, 'FAQ']])}
<section class="section"><div class="wrap wrap--narrow">
  <nav class="chips faq-jump" aria-label="FAQ topics">${faq.map((g, i) => `<a class="chip" href="#faq-${i}">${esc(g.group)}</a>`).join('')}</nav>
  ${faq.map((g, i) => `<h2 id="faq-${i}" class="faq__group">${esc(g.group)}</h2>
  <div class="faq">${g.items.map(it => `<details><summary>${esc(it.q)}</summary><div class="faq__a">${it.a}</div></details>`).join('')}</div>`).join('')}
</div></section>
${ctaBand('Still have a question?', 'Our team is happy to help. Call or WhatsApp us during business hours.')}`,
}));

/* Contact */
page('/contact/', layout({
  url: '/contact/', active: '/contact/', title: 'Contact Us',
  description: `Contact Eco Allied Lithium Solutions, ${addr.line2}, Pune. Call ${site.phoneDisplay}, WhatsApp us or request a call-back and free product catalogue.`,
  ld: [breadcrumbLD([['/', 'Home'], ['/contact/', 'Contact Us']])],
  body: `${pageHero('Contact Us', "Wherever you are, our service has a presence nearby. We'll help you build reliable backup power.", [[null, 'Contact Us']])}
<section class="section"><div class="wrap contact">
  <div class="card contact__form">
    <h2>Request a call-back</h2>
    <p class="muted">Share your details for a call-back and a free product catalogue.</p>
    <form id="enquiry" ${site.formEndpoint ? `action="${esc(site.formEndpoint)}" method="POST"` : ''} data-wa="${site.whatsapp}" novalidate>
      ${site.formAccessKey ? `<input type="hidden" name="access_key" value="${esc(site.formAccessKey)}">` : ''}
      <input type="hidden" name="subject" value="New enquiry from ecoalliedlithiumsolutions.com">
      <input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="field"><label for="f-name">Name</label><input id="f-name" name="name" required autocomplete="name"></div>
      <div class="field-row">
        <div class="field"><label for="f-phone">Phone</label><input id="f-phone" name="phone" type="tel" required autocomplete="tel" pattern="[0-9+ -]{10,15}" placeholder="+91"></div>
        <div class="field"><label for="f-email">Email <small>(optional)</small></label><input id="f-email" name="email" type="email" autocomplete="email"></div>
      </div>
      <div class="field"><label for="f-product">Interested in</label><select id="f-product" name="product"><option value="">Not sure yet. Please advise</option>${products.map(p => `<option>${esc(p.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="f-msg">Message</label><textarea id="f-msg" name="message" rows="4" placeholder="What would you like to power during a power cut?"></textarea></div>
      <button class="btn btn--primary btn--lg" type="submit">${site.formEndpoint ? 'Send enquiry' : `${I.whatsapp}<span>Send via WhatsApp</span>`}</button>
      <p class="form-status" role="status" aria-live="polite"></p>
    </form>
  </div>
  <div class="contact__info">
    <div class="card info">
      <h2>Our store</h2>
      <ul class="footer__contact info__list">
        <li>${I.pin}<span>${esc(addrInline)}</span></li>
        <li>${I.phone}<a href="tel:${site.phone}">${site.phoneDisplay}</a></li>
        <li>${I.whatsapp}<a href="https://wa.me/${site.whatsapp}" target="_blank" rel="noopener">WhatsApp ${site.phoneDisplay}</a></li>
        <li>${I.mail}<a href="mailto:${site.email}">${site.email}</a></li>
      </ul>
      <h3>Business hours</h3>
      <ul class="footer__hours">${site.hours.map(h => `<li><strong>${esc(h.days)}</strong><span>${esc(h.time)}</span></li>`).join('')}</ul>
      <a class="btn btn--ghost" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery)}" target="_blank" rel="noopener">${I.pin}<span>Get directions</span></a>
    </div>
    <div class="map"><iframe title="Map to Eco Allied Lithium Solutions" src="https://maps.google.com/maps?q=${encodeURIComponent(site.mapQuery)}&z=15&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
  </div>
</div></section>`,
}));

/* 404 */
page('/404', layout({
  url: '/404/', title: 'Page not found',
  body: `${pageHero('Page not found', "The page you're looking for has moved or no longer exists.")}
<section class="section"><div class="wrap center"><p>Try one of these instead:</p><div class="ctaband__btns center-row">
<a class="btn btn--primary" href="/products/">Browse products</a><a class="btn btn--ghost" href="/">Go to homepage</a><a class="btn btn--wa" href="https://wa.me/${site.whatsapp}" target="_blank" rel="noopener">${I.whatsapp}<span>WhatsApp us</span></a></div></div></section>`,
}).replace('<link rel="canonical"', '<meta name="robots" content="noindex"><link rel="canonical"'));

/* ---------- SEO + hosting files ---------- */
const today = new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.filter(u => u !== '/404').map(u => `  <url><loc>${abs(u)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\n`);

// Redirect old WordPress / WooCommerce URLs so existing links and Google results keep working.
const redirects = [
  '# Old WordPress / WooCommerce URLs -> new static pages',
  '/home /  301', '/home/ /  301',
  '/shop /products/ 301', '/shop/* /products/ 301',
  '/cart /products/ 301', '/cart/* /products/ 301',
  '/checkout /contact/ 301', '/checkout/* /contact/ 301',
  '/my-account /contact/ 301', '/my-account/* /contact/ 301',
  '/product-category/* /products/ 301', '/product-tag/* /products/ 301',
  '/category/* /blog/ 301', '/author/* /blog/ 301', '/blog/page/* /blog/ 301',
  '/feed /blog/ 301', '/feed/* /blog/ 301', '/comments/feed/* /blog/ 301',
  '/product /products/ 301', '/product/ /products/ 301',
  ...products.flatMap(p => p.oldSlugs.flatMap(s => [`/product/${s} ${productUrl(p)} 301`, `/product/${s}/ ${productUrl(p)} 301`])),
  '/wp-content/uploads/* /images/:splat 301',
  '/wp-admin/* / 302', '/wp-login.php / 302',
].join('\n') + '\n';
write('_redirects', redirects);

// Hosts without _redirects support (GitHub Pages) get small HTML redirect pages for the exact old URLs.
const stub = to => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Redirecting…</title>
<meta name="robots" content="noindex"><link rel="canonical" href="${abs(to)}">
<meta http-equiv="refresh" content="0; url=${BASE}${to}"></head>
<body><p>This page has moved to <a href="${to}">${abs(to)}</a>.</p></body></html>`;
const stubs = { '/home/': '/', '/shop/': '/products/', '/cart/': '/products/', '/checkout/': '/contact/', '/my-account/': '/contact/', '/product/': '/products/' };
products.forEach(p => p.oldSlugs.forEach(s => { stubs[`/product/${s}/`] = productUrl(p); }));
for (const [from, to] of Object.entries(stubs)) {
  const f = path.join(from, 'index.html');
  if (!fs.existsSync(path.join(OUT, f))) write(f, stub(to));
}
write('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/images/*
  Cache-Control: public, max-age=2592000
`);

/* ---------- static assets ---------- */
copyDir(path.join(SRC, 'assets'), path.join(OUT, 'assets'));
copyDir(path.join(SRC, 'images'), path.join(OUT, 'images'));

console.log(`Built ${pages.length} pages into dist/`);
