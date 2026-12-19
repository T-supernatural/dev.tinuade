#!/usr/bin/env node
/**
 * Generates public/assets/content.js (window.SITE_CONTENT), static article
 * pages under public/articles/, and sitemap.xml entries from content/*.json.
 *
 * content/*.json is the published output of the Devtinuaade Workspace
 * (Operations Centre) publisher — edit content there, not by hand here.
 * Runs automatically before `npm run build` (prebuild).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (name, fallback) => {
  const p = path.join(root, 'content', name);
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
};

const sortKey = (e) => [e.sortOrder ?? 0, e.slug ?? ''];
const byTime = (a, b) => String(a.publishedAt ?? '').localeCompare(String(b.publishedAt ?? '')) || sortKey(a)[0] - sortKey(b)[0] || String(a.slug).localeCompare(String(b.slug));

const portfolio = [...readJson('portfolio.json', [])].sort((a, b) => sortKey(a)[0] - sortKey(b)[0]);
const services = [...readJson('services.json', [])].sort((a, b) => sortKey(a)[0] - sortKey(b)[0]);
const articles = [...readJson('articles.json', [])]
  .filter((a) => a && a.slug && a.title)
  .sort((a, b) => byTime(b, a));
const announcements = [...readJson('announcements.json', [])].sort((a, b) => byTime(b, a));
const testimonials = [...readJson('testimonials.json', [])].sort((a, b) => sortKey(a)[0] - sortKey(b)[0]);
const site = readJson('site.json', {}) || {};

const SITE_URL = 'https://devtinuade.netlify.app';
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

// --- public/assets/content.js -------------------------------------------------
fs.mkdirSync(path.join(root, 'public/assets'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'public/assets/content.js'),
  `window.SITE_CONTENT = ${JSON.stringify({ portfolio, services, articles, announcements, testimonials, site })};
`
);

// --- Article pages ------------------------------------------------------------
const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

function shell({ title, description, canonical, ogImage, noindex, body, page }) {
  const og = ogImage ? `${SITE_URL}${ogImage.startsWith('/') ? ogImage : `/${ogImage}`}` : `${SITE_URL}/og-image.png`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0f3d91">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="canonical" href="${esc(canonical)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="article">
<meta property="og:site_name" content="DEV TINUADE">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(og)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Instrument+Serif:ital@0;1&family=Manrope:wght@500;600;700;800&display=swap">
<link rel="stylesheet" href="/assets/style.css?v=7">
<script>(function(d){d.documentElement.classList.add('js')})(document)</script>
<script src="/assets/content.js" defer></script>
<script defer src="/assets/app.js?v=7"></script>
</head>
<body data-page="${esc(page)}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header" data-header>
<div class="wrap header-inner">
<a href="/" class="brand" aria-label="DEV TINUADE home"><img src="/assets/logo.png" alt="DEV TINUADE" width="908" height="378"></a>
<nav class="nav" aria-label="Main navigation"><span class="nav-indicator" aria-hidden="true"></span><a href="/">Home</a><a href="/services/">Services</a><a href="/work/">Work</a><a href="/about/">About</a></nav>
<div class="header-actions">
<a class="btn btn-dark btn-small header-cta" href="/contact/"><span>Let’s talk</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a>
<button class="menu-btn" type="button" aria-controls="site-menu" aria-expanded="false"><span class="sr-only">Open menu</span><i></i><i></i></button>
</div>
</div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
<div class="wrap">
<div class="footer-top">
<div class="footer-lead" data-reveal>
<p class="eyebrow light">Your next chapter starts here</p>
<h2 class="footer-title">Have a project in mind?<br><a href="/contact/" class="footer-cta">Let’s talk <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a></h2>
</div>
<div class="footer-cols" data-reveal>
<div><h3>Pages</h3><a href="/">Home</a><a href="/services/">Services</a><a href="/work/">Work</a><a href="/about/">About</a><a href="/contact/">Contact</a></div>
<div><h3>Contact</h3>${site.email ? `<a href="mailto:${esc(site.email)}">Email</a>` : ''}${site.phone ? `<a href="tel:${esc(site.phone)}">Call</a>` : ''}${site.whatsapp ? `<a href="${esc(site.whatsapp)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}</div>
<div><h3>Social</h3>${site.instagram ? `<a href="${esc(site.instagram)}" target="_blank" rel="noopener noreferrer">Instagram</a>` : ''}${site.address ? `<p class="footer-place">${esc(site.address).replaceAll('\n', '<br>')}</p>` : ''}</div>
</div>
</div>
<p class="footer-word" aria-hidden="true">DEV TINUADE</p>
<div class="footer-bottom">
<span>© <span id="year">2026</span> DEV TINUADE. Helping businesses grow online.</span>
</div>
</div>
</footer>
<button class="to-top" type="button" aria-label="Back to top"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="ring-bg" cx="24" cy="24" r="21"/><circle class="ring" cx="24" cy="24" r="21"/></svg><span aria-hidden="true">↑</span></button>
</body>
</html>
`;
}

function inlineMd(text) {
  return esc(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function bodyHtml(md) {
  const blocks = String(md ?? '').split(/\n{2,}/);
  return blocks
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return '';
      if (lines.every((l) => l.startsWith('- '))) {
        return `<ul>${lines.map((l) => `<li>${inlineMd(l.slice(2))}</li>`).join('')}</ul>`;
      }
      if (lines.length === 1 && lines[0].startsWith('## ')) return `<h2>${inlineMd(lines[0].slice(3))}</h2>`;
      return `<p>${inlineMd(lines.join(' '))}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

const articlesDir = path.join(root, 'public/articles');
fs.rmSync(articlesDir, { recursive: true, force: true });
fs.mkdirSync(articlesDir, { recursive: true });

for (const a of articles) {
  const seo = a.seo ?? {};
  const slug = String(a.slug).replace(/[^a-z0-9-]/gi, '');
  if (!slug) continue;
  const date = a.publishedAt ? new Date(a.publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const body = `
<section class="section pt-0">
<div class="wrap" style="max-width:760px">
<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/articles/">Articles</a><span aria-hidden="true">/</span><span aria-current="page">${esc(a.title)}</span></nav>
<h1>${esc(a.title)}</h1>
${date || a.author ? `<p class="page-lead">${[date, a.author].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
${a.image ? `<img src="${esc(a.image)}" alt="" style="width:100%;border-radius:16px;margin:16px 0">` : ''}
<article class="article-body">
${bodyHtml(a.body)}
</article>
<div class="center-row" style="margin-top:32px"><a class="btn btn-dark" href="/contact/"><span>Talk about your project</span>${arrow}</a></div>
</div>
</section>`;
  fs.mkdirSync(path.join(articlesDir, slug), { recursive: true });
  fs.writeFileSync(
    path.join(articlesDir, slug, 'index.html'),
    shell({
      title: seo.title ?? `${a.title} — DEV TINUADE`,
      description: seo.description ?? a.excerpt ?? '',
      canonical: seo.canonical ?? `${SITE_URL}/articles/${slug}/`,
      ogImage: seo.ogImage ?? a.image ?? null,
      noindex: Boolean(seo.noindex),
      body,
      page: 'articles',
    })
  );
}

const indexBody = `
<section class="section pt-0">
<div class="wrap">
<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">Articles</span></nav>
<h1>Notes on building<br><span class="muted">for the web.</span></h1>
<p class="page-lead">Practical ideas on websites, portals, visibility and AI — written between projects.</p>
${
  articles.length
    ? `<div class="service-grid">${articles
        .map(
          (a) =>
            `<article class="service-card"><h2 class="sc-title"><a href="/articles/${esc(String(a.slug).replace(/[^a-z0-9-]/gi, ''))}/">${esc(a.title)}</a></h2><p>${esc(a.excerpt ?? '')}</p><a class="sc-link" href="/articles/${esc(String(a.slug).replace(/[^a-z0-9-]/gi, ''))}/"><span>Read article</span>${arrow}</a></article>`
        )
        .join('')}</div>`
    : '<p>New articles are on the way. In the meantime, the <a href="/services/">services page</a> explains what I can build for you.</p>'
}
</div>
</section>`;
fs.writeFileSync(
  path.join(articlesDir, 'index.html'),
  shell({ title: 'Articles — DEV TINUADE', description: 'Practical ideas on websites, portals, visibility and AI from DEV TINUADE.', canonical: `${SITE_URL}/articles/`, ogImage: null, noindex: false, body: indexBody, page: 'articles' })
);

// --- Sitemap ------------------------------------------------------------------
const urls = ['', 'services/', 'work/', 'about/', 'contact/', 'articles/', ...articles.map((a) => `articles/${String(a.slug).replace(/[^a-z0-9-]/gi, '')}/`)];
fs.writeFileSync(
  path.join(root, 'public/sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE_URL}/${u}</loc></url>`).join('\n')}\n</urlset>\n`
);

console.log(`Generated content: ${portfolio.length} portfolio, ${services.length} services, ${articles.length} articles, ${announcements.length} announcements, ${testimonials.length} testimonials.`);
