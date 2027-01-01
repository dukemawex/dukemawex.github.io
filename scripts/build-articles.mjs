import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://duker.me';
const FULL = 'Emmanuel Effiom Duke';
const EMAIL = 'duke.emmanueleffiom@gmail.com';
const UPDATED = '2027-01-01';
const ORDER = ['ai-outlook-jetbrains', 'tiny-aya-earth-nigerian-safety', 'metaculus-forecasting-bot', 'llm-knowledge-cutoff-probe', 'designing-teger-ai', 'secret-loyalties-audit', 'spd-real-transformer', 'spd-mechanism-clustering', 'deception-feature-universality', 'reward-generalization-early-warning'];
const HOME_LIMIT = 3;

const read = (f) => readFileSync(path.join(root, f), 'utf8');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const one = (re, s, what) => { const m = s.match(re); if (!m) throw new Error(`index.html: could not find ${what}`); return m[1] ?? m[0]; };
const dt = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T09:00:00+01:00` : d);
const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const home = read('index.html');
const csp = one(/<meta http-equiv="Content-Security-Policy"[^>]*\/>/, home, 'CSP');
const headScript = one(/<script>\n[\s\S]*?<\/script>/, home, 'head script');
const homeGraph = JSON.parse(one(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, home, 'JSON-LD'))['@graph'];
const shared = homeGraph.filter((n) => ['WebSite', 'Person'].includes(n['@type']) || n['@id'] === `${SITE}/#portrait`);
const PERSON = `${SITE}/#person`, WEBSITE = `${SITE}/#website`;

const all = readdirSync(path.join(root, 'content/articles')).filter((f) => f.endsWith('.html')).map((f) => {
  const raw = read(`content/articles/${f}`);
  const m = raw.match(/^<!--meta\n([\s\S]*?)\n-->\n([\s\S]*)$/);
  if (!m) throw new Error(`${f}: missing <!--meta … --> header`);
  const meta = JSON.parse(m[1]);
  if (meta.slug + '.html' !== f) throw new Error(`${f}: slug "${meta.slug}" must match the file name`);
  const required = meta.external ? ['headline', 'description', 'date', 'tags'] : ['headline', 'description', 'date', 'tags', 'source'];
  for (const k of required) if (!meta[k]) throw new Error(`${f}: missing ${k}`);
  if (meta.external && !/^https:\/\//.test(meta.external.url || '')) throw new Error(`${f}: external.url must be https`);
  const body = m[2].trim();
  const words = body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return { ...meta, body, words, minutes: Math.max(1, Math.round(words / 220)), url: `${SITE}/articles/${meta.slug}/`, path: `/articles/${meta.slug}/` };
});
const elsewhere = all.filter((a) => a.external).sort((a, b) => b.date.localeCompare(a.date));
const articles = all.filter((a) => !a.external);
for (const a of articles) if (!ORDER.includes(a.slug)) throw new Error(`add "${a.slug}" to ORDER`);
articles.sort((a, b) => ORDER.indexOf(a.slug) - ORDER.indexOf(b.slug));

const pubs = JSON.parse(read('content/publications.json')).publications;
const isMe = (n) => /\bDuke$/.test(n.trim());
const doiLink = (p) => p.doi ? `<a class="doi" href="https://doi.org/${esc(p.doi)}">doi.org/${esc(p.doi)}</a>` : '';
const pubYears = [...new Set(pubs.map((p) => p.year))].sort((a, b) => (b || '0').localeCompare(a || '0'));
const pubsBlock = `<div class="pubs">
${pubYears.map((y) => `      <div class="pub-year">
        <div class="yr">${y || '<span aria-hidden="true">—</span><span class="sr-only">Undated</span>'}</div>
        <div class="pub-list">
${pubs.filter((p) => p.year === y).map((p) => `          <article class="pub">
            <h4>${esc(p.title)}</h4>
            <div class="meta">${esc(p.venue)}${p.venue && p.doi ? ' · ' : ''}${doiLink(p)}</div>
            <div class="auth">${esc(p.authors)}</div>
          </article>`).join('\n')}
        </div>
      </div>`).join('\n')}
    </div>`;
const pubsList = (indent) => `<ul>
${pubYears.flatMap((y) => pubs.filter((p) => p.year === y)).map((p) => {
  const co = p.authors.split(',').map((x) => x.trim()).filter((x) => x && !isMe(x));
  const parts = [co.length ? `with ${co.length > 1 ? co.slice(0, -1).join(', ') + ' and ' + co.at(-1) : co[0]}` : '', [p.venue, p.year && !(p.venue || '').includes(p.year) && `(${p.year})`].filter(Boolean).join(' ')].filter(Boolean);
  return `${indent}  <li><em>${esc(p.title)}</em>${parts.length ? ', ' + parts.map(esc).join(', ') : ''}${p.doi ? `. ${doiLink(p)}` : ''}.</li>`;
}).join('\n')}
${indent}</ul>`;
const scholarlyLd = pubs.map((p, i) => ({
  '@type': 'ScholarlyArticle',
  '@id': p.doi ? `https://doi.org/${p.doi}` : `${SITE}/#publication-${i + 1}`,
  name: p.title,
  author: p.authors.split(',').map((x) => x.trim()).filter(Boolean).map((n) => (isMe(n) ? { '@id': PERSON } : { '@type': 'Person', name: n })),
  ...(p.year ? { datePublished: p.year } : {}),
  ...(p.venue ? { isPartOf: { '@type': 'CreativeWork', name: p.venue } } : {}),
  ...(p.doi ? { url: `https://doi.org/${p.doi}`, sameAs: `https://doi.org/${p.doi}` } : {}),
  inLanguage: 'en',
}));
const replaceBetween = (src, name, content, where) => {
  const re = new RegExp(`<!--${name}:START[\\s\\S]*?<!--${name}:END-->`);
  if (!re.test(src)) throw new Error(`${where}: missing <!--${name}:START--> … <!--${name}:END--> markers`);
  return src.replace(re, `<!--${name}:START (generated by scripts/build-articles.mjs from content/publications.json)-->\n${content}\n<!--${name}:END-->`);
};

const ICON_SUN = '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICON_MOON = '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>';
const nav = (current) => {
  const items = [['/', 'Home'], ['/about/', 'About'], ['/#projects', 'Projects'], ['/#publications', 'Research'], ['/articles/', 'Writing'], ['/talks/empowering-with-integrity/', 'Speaking'], ['#contact', 'Contact']];
  return `<nav aria-label="Primary">
  <div class="wrap">
    <a class="brand" href="/" aria-label="${FULL}, home">Emmanuel <span>Duke</span></a>
    <div class="navlinks" id="navlinks">
${items.map(([h, l]) => `      <a href="${h}"${h === current ? ' aria-current="page"' : ''}>${l}</a>`).join('\n')}
    </div>
    <button class="kbtn menu-btn js-only" type="button" id="menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="navlinks"><span class="bars"></span></button>
    <button class="kbtn theme-btn js-only" type="button" id="theme-btn" aria-label="Switch to dark theme"><span class="tb-in">${ICON_SUN}${ICON_MOON}</span></button>
  </div>
  <div class="progress" aria-hidden="true"></div>
</nav>`;
};
const footer = `<footer>
  <section class="wrap" id="contact" aria-labelledby="contact-h">
    <p class="kicker">Contact</p>
    <h2 class="h2 contact-h" id="contact-h">Work with Emmanuel.</h2>
    <p class="contact-lede">For partnerships, product work, research collaboration or speaking, email <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>
    <div class="links">
      <a href="https://github.com/dukemawex" rel="me">GitHub</a>
      <a href="https://www.linkedin.com/in/emmanuel-duke-a5723320b/" rel="me">LinkedIn</a>
      <a href="https://x.com/starduke001" rel="me">X</a>
      <a href="https://www.metaculus.com/accounts/profile/162515/" rel="me">Metaculus — stardukeza</a>
      <a href="https://www.metaculus.com/accounts/profile/190782/" rel="me">Metaculus — bots</a>
      <a href="https://scholar.google.com/citations?user=Y8si5ZgAAAAJ&amp;hl=en" rel="me">Scholar</a>
      <a href="https://sciprofiles.com/profile/EmmanuelDuke" rel="me">SciProfiles</a>
      <a href="https://orcid.org/0009-0009-9311-2792" rel="me">ORCID</a>
    </div>
    <p class="legal">© <span id="yr">2027</span> ${FULL} · <a href="https://duker.me/">duker.me</a></p>
  </section>
</footer>`;
const toTop = `<button class="to-top js-only" type="button" aria-label="Back to top"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg></button>`;
const crumbs = (trail) => `<nav class="crumbs" aria-label="Breadcrumb">
    <ol>${trail.map(([href, name], i) => i === trail.length - 1 ? `<li><span aria-current="page">${esc(name)}</span></li>` : `<li><a href="${href}">${esc(name)}</a></li>`).join('')}</ol>
  </nav>`;
const breadcrumbLd = (url, trail) => ({
  '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`,
  itemListElement: trail.map(([href, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + href })),
});
const authorBox = `<aside class="author-box" aria-labelledby="author-h">
      <picture>
        <source type="image/webp" srcset="/assets/photos/headshot-480.webp" />
        <img src="/assets/photos/headshot-960.jpg" width="960" height="1200" loading="lazy" decoding="async" alt="${FULL}, smiling, in a light grey collared shirt" />
      </picture>
      <div>
        <h2 id="author-h">About the author</h2>
        <p><a href="/about/" rel="author">${FULL}</a> is an AI engineer, mechanical engineer, researcher and product builder. <a href="/#projects">Explore selected projects</a> or <a href="/articles/">read his technical writing</a>.</p>
      </div>
    </aside>`;
const externalCard = (a, level = 2) => `<article class="post-card external">
        <p class="tag">${esc(a.tags[0])} · <time datetime="${a.date.slice(0, 4)}">${esc(a.displayDate || fmtDate(a.date))}</time> · ${esc(a.external.site)}</p>
        <h${level}><a href="${a.external.url}">${esc(a.headline)}</a></h${level}>
        <p>${esc(a.description)}</p>
        <span class="go" aria-hidden="true">Read on ${esc(a.external.site)} ↗</span>
      </article>`;
const card = (a, level = 3) => `<article class="post-card">
        <p class="tag">${esc(a.tags[0])} · <time datetime="${a.date}">${fmtDate(a.date)}</time> · ${a.minutes} min read</p>
        <h${level}><a href="${a.path}">${esc(a.headline)}</a></h${level}>
        <p>${esc(a.description)}</p>
        <span class="go" aria-hidden="true">Read →</span>
      </article>`;

const page = ({ url, title, description, ogType, extraMeta = '', graph, body, current, og }) => {
  const ogImg = (og && og.src) ? (og.src.startsWith('http') ? og.src : SITE + og.src) : `${SITE}/assets/og/og-default.jpg`;
  const ogW = (og && og.width) || 1200;
  const ogH = (og && og.height) || 630;
  const ogAlt = (og && og.alt) || `${FULL} — AI Engineer, Researcher and Product Builder`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<meta name="author" content="${FULL}" />
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
<link rel="canonical" href="${url}" />
<meta name="referrer" content="strict-origin-when-cross-origin" />
<meta name="google-site-verification" content="lE10BDYKiFZ8STzbZvydxXbBWUG9R9Ro71nIDRB_L50" />
${csp}

<meta property="og:type" content="${ogType}" />
<meta property="og:site_name" content="${FULL}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${ogImg}" />
<meta property="og:image:width" content="${ogW}" />
<meta property="og:image:height" content="${ogH}" />
<meta property="og:image:alt" content="${esc(ogAlt)}" />
<meta property="og:locale" content="en_US" />
${extraMeta}<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:site" content="@starduke001" />
<meta name="twitter:creator" content="@starduke001" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${ogImg}" />
<meta name="twitter:image:alt" content="${esc(ogAlt)}" />

<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<link rel="alternate" type="application/atom+xml" title="Writing by ${FULL}" href="/feed.xml" />
<meta name="theme-color" content="#f6f8fc" />

<script type="application/ld+json">
${JSON.stringify({ '@context': 'https://schema.org', '@graph': [...shared, ...graph] }, null, 2)}
</script>

<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400..900&amp;family=Newsreader:ital,opsz,wght@0,6..72,400..500;1,6..72,400..500&amp;display=swap" rel="stylesheet" />
${headScript}
<link rel="stylesheet" href="/assets/css/site.css?v=ui2" />
</head>
<body>
<!-- Generated by scripts/build-articles.mjs from content/articles/ — edit the source, then run \`npm run articles\`. -->

${nav(current)}

${body}

${footer}

${toTop}
<script src="/assets/js/base.js?v=ui2" defer></script>
</body>
</html>
`;
};

const out = new Map();

for (const a of articles) {
  const trail = [['/', 'Home'], ['/articles/', 'Writing'], [a.path, a.headline]];
  const others = articles.filter((x) => x !== a).slice(0, 3);
  const img = a.image;
  const figure = img ? `
    <figure class="post-figure${img.width / img.height > 2 ? ' wide' : ''}">
      <div class="fig-scroll" tabindex="0" role="region" aria-label="Figure: scrolls sideways on small screens">
        <picture>
          ${img.webp ? `<source type="image/webp" srcset="${img.webp}" />` : ''}
          <img src="${img.src}" width="${img.width}" height="${img.height}" decoding="async" alt="${esc(img.alt)}" />
        </picture>
      </div>
      ${a.figcaption ? `<figcaption>${esc(a.figcaption)}</figcaption>` : ''}
    </figure>` : '';
  const og = a.og || null;
  const ogAbs = og ? SITE + og.src : (img ? SITE + img.src : `${SITE}/assets/og/og-default.jpg`);
  const posting = {
    '@type': 'BlogPosting', '@id': `${a.url}#article`, headline: a.headline, description: a.description,
    url: a.url, mainEntityOfPage: a.url, datePublished: dt(a.date), dateModified: dt(a.dateModified || a.date),
    author: {
      '@id': PERSON,
      '@type': 'Person',
      name: FULL,
      url: `${SITE}/`,
      sameAs: ['https://github.com/dukemawex', 'https://huggingface.co/duke01', 'https://x.com/starduke001', 'https://www.linkedin.com/in/emmanuel-duke-a5723320b/', 'https://www.metaculus.com/accounts/profile/162515/', 'https://www.metaculus.com/accounts/profile/190782/'],
    },
    publisher: { '@id': PERSON }, isPartOf: { '@id': WEBSITE },
    image: ogAbs,
    keywords: (a.keywords || a.tags).join(', '),
    isBasedOn: a.source.url, wordCount: a.words, inLanguage: 'en',
  };
  const faqBlock = (a.faq && a.faq.length) ? `
    <section class="faq" id="faq" aria-labelledby="faq-h">
      <h2 id="faq-h">Questions</h2>
${a.faq.map((x, i) => `      <h3 id="faq-q${i + 1}">${esc(x.q)}</h3>
      <p>${esc(x.a)}</p>`).join('\n')}
    </section>` : '';
  const ld = [
    posting,
    breadcrumbLd(a.url, trail),
    ...((a.faq && a.faq.length) ? [{
      '@type': 'FAQPage', '@id': `${a.url}#faq`, url: a.url,
      mainEntity: a.faq.map((x, i) => ({
        '@type': 'Question', '@id': `${a.url}#faq-q${i + 1}`, name: x.q,
        acceptedAnswer: { '@type': 'Answer', text: x.a },
      })),
    }] : []),
  ];
  const extraMeta = `<meta property="article:published_time" content="${a.date}" />
<meta property="article:author" content="${SITE}/about/" />
${a.tags.map((t) => `<meta property="article:tag" content="${esc(t)}" />`).join('\n')}
`;
  out.set(`articles/${a.slug}/index.html`, page({
    url: a.url, title: `${a.headline} | ${FULL}`, description: a.description, ogType: 'article', extraMeta, graph: ld, current: '/articles/', og,
    body: `<main class="wrap bio post">
  ${crumbs(trail)}

  <article class="post-article">
    <header class="post-head">
      <p class="kicker">${a.tags.map(esc).join(' · ')}</p>
      <h1>${esc(a.headline)}</h1>
      <p class="post-dek">${esc(a.description)}</p>
      <p class="byline">By <a href="/about/" rel="author">${FULL}</a> · <time datetime="${a.date}">${fmtDate(a.date)}</time> · ${a.minutes} min read</p>
    </header>
${figure}
    <div class="prose">
${a.body.split('\n').map((l) => (l ? '      ' + l : l)).join('\n')}
${faqBlock}
    </div>

    <p class="source-box">Code, data and full results: <a href="${a.source.url}">${esc(a.source.label)}</a> on GitHub.</p>

    ${authorBox}
  </article>

  <section class="more-posts" aria-labelledby="more-h">
    <h2 id="more-h">More writing</h2>
    <div class="posts">
      ${others.map((x) => card(x)).join('\n      ')}
    </div>
    <p><a href="/articles/">All articles →</a></p>
  </section>
</main>`,
  }));
}

{
  const url = `${SITE}/articles/`, trail = [['/', 'Home'], ['/articles/', 'Writing']];
  const title = `Writing by ${FULL} | Articles`;
  const description = `Articles by ${FULL} on AI engineering, cybersecurity, product development, forecasting and model evaluation.`;
  const ld = [
    {
      '@type': 'CollectionPage', '@id': `${url}#page`, url, name: title, description, isPartOf: { '@id': WEBSITE },
      author: { '@id': PERSON }, breadcrumb: { '@id': `${url}#breadcrumb` }, inLanguage: 'en', dateModified: dt(UPDATED),
      mainEntity: { '@type': 'ItemList', itemListElement: articles.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: a.url, name: a.headline })) },
    },
    breadcrumbLd(url, trail),
  ];
  out.set('articles/index.html', page({
    url, title, description, ogType: 'website', graph: ld, current: '/articles/',
    body: `<main class="wrap bio">
  ${crumbs(trail)}

  <header class="bio-head single">
    <div>
      <p class="kicker">Writing</p>
      <h1>Writing by ${FULL}</h1>
      <p class="bio-lede">Technical notes on AI engineering, cybersecurity, product development, forecasting and model evaluation, written from my own work with negative results included. I'm ${FULL}, an AI engineer, researcher and product builder. <a href="/#projects">Explore my four selected projects</a>.</p>
    </div>
  </header>

  <section class="post-index" aria-label="All articles">
    <div class="posts">
      ${articles.map((a) => card(a, 2)).join('\n      ')}
    </div>
  </section>${elsewhere.length ? `

  <section class="post-index elsewhere" aria-labelledby="elsewhere-h">
    <h2 id="elsewhere-h" class="subh">Earlier writing, published elsewhere</h2>
    <div class="posts">
      ${elsewhere.map((a) => externalCard(a, 3)).join('\n      ')}
    </div>
  </section>` : ''}
</main>`,
  }));
}

{
  let homeOut = replaceBetween(home, 'PUBLICATIONS', '    ' + pubsBlock, 'index.html');
  {
    const ldRe = /(<script type="application\/ld\+json">\n)([\s\S]*?)(\n<\/script>)/;
    const graph = JSON.parse(homeOut.match(ldRe)[2]);
    graph['@graph'] = [...graph['@graph'].filter((n) => n['@type'] !== 'ScholarlyArticle'), ...scholarlyLd];
    homeOut = homeOut.replace(ldRe, (_, start, __, end) => start + JSON.stringify(graph, null, 2) + end);
  }
  const block = `<!--ARTICLES:START (generated by scripts/build-articles.mjs)-->
    <div class="posts">
      ${articles.slice(0, HOME_LIMIT).map((a) => card(a)).join('\n      ')}
    </div>
    <!--ARTICLES:END-->`;
  const articleRe = /<!--ARTICLES:START[\s\S]*?<!--ARTICLES:END-->/;
  if (!articleRe.test(home)) throw new Error('index.html: missing <!--ARTICLES:START--> … <!--ARTICLES:END--> markers');
  out.set('index.html', homeOut.replace(articleRe, block));
}

out.set('about/index.html', replaceBetween(read('about/index.html'), 'PUBLICATIONS', '      ' + pubsList('      '), 'about/index.html'));

{
  const imgTags = (e) => {
    const imgs = e.images || (e.image ? [e.image] : []);
    return imgs.map((img) => `\n    <image:image><image:loc>${img}</image:loc></image:image>`).join('');
  };
  const entries = [
    { loc: `${SITE}/`, image: `${SITE}/assets/photos/portrait.jpg` },
    { loc: `${SITE}/about/`, image: `${SITE}/assets/photos/headshot-960.jpg` },
    { loc: `${SITE}/articles/` },
    ...articles.map((a) => ({ loc: a.url, lastmod: a.dateModified || a.date, image: a.image && SITE + a.image.src })),
    { loc: `${SITE}/talks/empowering-with-integrity/`, lastmod: UPDATED, images: [`${SITE}/assets/photos/keynote-ilorin-01.jpg`, `${SITE}/assets/talks/empowering-with-integrity/slide-01.jpg`] },
    { loc: `${SITE}/speaking/emmanuel-duke-empowering-with-integrity-slides.pdf`, lastmod: UPDATED },
  ];
  out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.map((e) => `  <url>
    <loc>${e.loc}</loc>
    <lastmod>${e.lastmod || UPDATED}</lastmod>${imgTags(e)}
  </url>`).join('\n')}
</urlset>
`);
}

{
  const llms = read('llms.txt');
  const re = /<!--ARTICLES:START-->[\s\S]*?<!--ARTICLES:END-->/;
  if (!re.test(llms)) throw new Error('llms.txt: missing article markers');
  const lines = [...articles.map((a) => `- [${a.headline}](${a.url}): ${a.description}`), ...elsewhere.map((a) => `- [${a.headline}](${a.external.url}) (${a.displayDate || a.date}, ${a.external.site}): ${a.description}`)];
  out.set('llms.txt', llms.replace(re, `<!--ARTICLES:START-->\n${lines.join('\n')}\n<!--ARTICLES:END-->`));
}

{
  const abs = (html) => html.replace(/(href|src)="\//g, `$1="${SITE}/`);
  const updated = articles.map((a) => a.dateModified || a.date).sort().pop();
  out.set('feed.xml', `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">
  <title>Writing by ${FULL}</title>
  <subtitle>Articles on AI engineering, cybersecurity, product development, forecasting and model evaluation.</subtitle>
  <id>${SITE}/articles/</id>
  <link rel="self" type="application/atom+xml" href="${SITE}/feed.xml" />
  <link rel="alternate" type="text/html" href="${SITE}/articles/" />
  <updated>${updated}T00:00:00Z</updated>
  <author><name>${FULL}</name><uri>${SITE}/</uri></author>
  <icon>${SITE}/favicon.svg</icon>
${articles.map((a) => `  <entry>
    <title>${esc(a.headline)}</title>
    <id>${a.url}</id>
    <link rel="alternate" type="text/html" href="${a.url}" />
    <published>${a.date}T00:00:00Z</published>
    <updated>${a.dateModified || a.date}T00:00:00Z</updated>
    <author><name>${FULL}</name><uri>${SITE}/about/</uri></author>
${a.tags.map((t) => `    <category term="${esc(t)}" />`).join('\n')}
    <summary>${esc(a.description)}</summary>
    <content type="html">${esc(abs(a.body) + `<p>Source: <a href="${a.source.url}">${a.source.label}</a></p>`)}</content>
  </entry>`).join('\n')}
</feed>
`);
}

const stale = [];
for (const [f, content] of out) {
  const p = path.join(root, f);
  const current = existsSync(p) ? readFileSync(p, 'utf8') : null;
  if (current === content) continue;
  if (process.argv.includes('--check')) { stale.push(f); continue; }
  mkdirSync(path.dirname(p), { recursive: true });
  writeFileSync(p, content);
  console.log('wrote', f);
}
if (stale.length) { console.error('✗ generated files are out of date — run `npm run articles`:\n  ' + stale.join('\n  ')); process.exit(1); }
console.log(`✓ articles: ${articles.length} posts + ${elsewhere.length} external${process.argv.includes('--check') ? ', generated files up to date' : ''}`);
