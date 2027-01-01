import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8');
const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };
const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];
const FULL = 'Emmanuel Effiom Duke';

const PAGES = [
  { file: 'index.html', url: 'https://duker.me/', kind: 'profile', title: 'Emmanuel Effiom Duke | AI Engineer, Researcher &amp; Product Builder' },
  { file: 'about/index.html', url: 'https://duker.me/about/', kind: 'profile', title: null },
  { file: 'articles/index.html', url: 'https://duker.me/articles/', kind: 'collection', title: null },
  ...readdirSync(path.join(root, 'articles'), { withFileTypes: true }).filter((d) => d.isDirectory())
    .map((d) => ({ file: `articles/${d.name}/index.html`, url: `https://duker.me/articles/${d.name}/`, kind: 'article', title: null })),
];
PAGES.push({ file: 'talks/empowering-with-integrity/index.html', url: 'https://duker.me/talks/empowering-with-integrity/', kind: 'talk', title: 'Emmanuel Effiom Duke | AI ethics keynote speaker' });

const sourceArticles = readdirSync(path.join(root, 'content/articles')).filter((f) => f.endsWith('.html')).map((f) => {
  const raw = read(`content/articles/${f}`);
  const match = raw.match(/^<!--meta\n([\s\S]*?)\n-->/);
  if (!match) throw new Error(`${f}: missing metadata`);
  return JSON.parse(match[1]);
});
const localSourceCount = sourceArticles.filter((a) => !a.external).length;
ok(PAGES.filter((p) => p.kind === 'article').length === localSourceCount, `expected all ${localSourceCount} local write-ups to have generated pages`);

const allIds = {};
const persons = [];

for (const pg of PAGES) {
  const html = read(pg.file);
  const at = (m) => `${pg.file}: ${m}`;
  const meta = (key) => { const m = html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`)); return m && m[1]; };
  const local = (r) => path.join(root, r.startsWith('/') ? r.slice(1) : path.join(path.dirname(pg.file), r));

  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  if (pg.title) ok(title === pg.title, at(`title is "${title}", want "${pg.title}"`));
  const titleText = title.replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ');
  ok(title.includes(FULL) && titleText.length <= 65, at(`title must contain "${FULL}" and be ≤65 chars (${title.length})`));
  const desc = meta('description') || '';
  ok(desc.length >= 70 && desc.length <= 160, at(`meta description length ${desc.length} (want 70–160)`));
  if (pg.kind !== 'article') ok(desc.includes(FULL), at('meta description should name the person in full'));
  else ok(meta('author') === FULL, at('article must declare the author in full'));
  ok(html.includes(`<link rel="canonical" href="${pg.url}" />`), at(`canonical must be ${pg.url}`));
  ok(html.includes('href="/assets/css/site.css?v=ui2"'), at('versioned stylesheet missing'));
  ok(html.includes('src="/assets/js/base.js?v=ui2"'), at('versioned base script missing'));
  if (pg.file === 'index.html') ok(html.includes('src="/assets/js/site.js?v=ui2"'), at('versioned homepage script missing'));
  ok((html.match(/rel="canonical"/g) || []).length === 1, at('exactly one canonical'));
  ok(/^index, follow/.test(meta('robots') || '') && !/noindex/i.test(html), at('page must be indexable (no noindex)'));
  for (const k of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type', 'twitter:card', 'twitter:title', 'twitter:image']) ok(meta(k), at(`missing ${k}`));
  ok(meta('og:url') === pg.url, at('og:url must equal the canonical URL'));
  for (const k of ['og:image', 'twitter:image']) {
    const u = meta(k) || '';
    ok(u.startsWith('https://duker.me/') && existsSync(path.join(root, u.replace('https://duker.me/', ''))), at(`${k} must be an absolute duker.me URL to an existing file`));
  }

  const body = html.slice(html.indexOf('<body'));
  const h1 = (body.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1] || '';
  if (pg.kind === 'article') ok(/class="byline">By <a href="\/about\/" rel="author">Emmanuel Effiom Duke<\/a>/.test(body), at('article byline must credit the author in full'));
  else ok(h1.replace(/<[^>]+>/g, ' ').includes(FULL), at('h1 must contain "Emmanuel Effiom Duke"'));
  const text = body.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  ok((text.match(new RegExp(FULL, 'g')) || []).length >= 3, at(`"${FULL}" should appear at least 3 times in visible text`));

  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  ok(ld.length === 1, at('expected one JSON-LD block'));
  let graph = [];
  try { graph = JSON.parse(ld[0][1])['@graph']; } catch (e) { fails.push(at('JSON-LD does not parse: ' + e.message)); }
  const types = graph.map((n) => n['@type']);
  const KIND_TYPE = { profile: 'ProfilePage', collection: 'CollectionPage', article: 'BlogPosting', talk: 'WebPage' };
  for (const t of ['WebSite', 'Person', KIND_TYPE[pg.kind]]) ok(types.includes(t), at(`JSON-LD missing ${t}`));
  if (pg.file !== 'index.html') ok(types.includes('BreadcrumbList'), at('JSON-LD missing BreadcrumbList'));
  const ids = new Set(graph.map((n) => n['@id']));
  JSON.stringify(graph).replace(/\{"@id":"([^"]+)"\}/g, (_, id) => { ok(ids.has(id), at(`JSON-LD dangling reference ${id}`)); return ''; });
  if (pg.kind === 'profile') {
    const profile = graph.find((n) => n['@type'] === 'ProfilePage') || {};
    ok(profile.url === pg.url && profile.mainEntity?.['@id'] === 'https://duker.me/#person', at('ProfilePage must use the canonical URL and point at the Person'));
  }
  if (pg.kind === 'article') {
    const post = graph.find((n) => n['@type'] === 'BlogPosting') || {};
    ok(post.url === pg.url && post.mainEntityOfPage === pg.url, at('BlogPosting url/mainEntityOfPage must be canonical'));
    ok(post.author?.['@id'] === 'https://duker.me/#person', at('BlogPosting author must be the Person'));
    ok(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(post.datePublished || ''), at('BlogPosting datePublished must be an ISO 8601 datetime with timezone'));
    ok(!post.dateModified || /T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(post.dateModified), at('BlogPosting dateModified must be an ISO 8601 datetime'));
    ok(post.headline && post.headline.length <= 110, at('BlogPosting headline missing or too long'));
    ok(/^https:\/\/github\.com\/dukemawex\//.test(post.isBasedOn || ''), at('article must cite its source repository (isBasedOn)'));
    ok(html.includes(`href="${post.isBasedOn}"`), at('source repository must be linked visibly'));
    ok(existsSync(path.join(root, (post.image || '').replace('https://duker.me/', ''))), at('BlogPosting image must exist'));
  }
  if (pg.kind === 'talk') {
    const wp = graph.find((n) => n['@type'] === 'WebPage') || {};
    ok(wp.url === pg.url, at('talk WebPage url must be canonical'));
    ok(types.includes('Event'), at('talk page JSON-LD missing Event'));
    ok(types.includes('PresentationDigitalDocument'), at('talk page JSON-LD missing PresentationDigitalDocument'));
    const ev = graph.find((n) => n['@type'] === 'Event') || {};
    ok(ev.startDate === '2026-11-04' && ev.performer?.['@id'] === 'https://duker.me/#person', at('Event startDate/performer'));
    const doc = graph.find((n) => n['@type'] === 'PresentationDigitalDocument') || {};
    ok(doc.encodingFormat === 'application/pdf' && doc.url && existsSync(path.join(root, doc.url.replace('https://duker.me/', ''))), at('PresentationDigitalDocument PDF must exist'));
  }
  if (pg.kind === 'collection') {
    const col = graph.find((n) => n['@type'] === 'CollectionPage') || {};
    const listed = (col.mainEntity?.itemListElement || []).map((i) => i.url);
    const expected = PAGES.filter((p) => p.kind === 'article').map((p) => p.url);
    ok(listed.length === expected.length && expected.every((u) => listed.includes(u)), at('CollectionPage ItemList must list every article'));
    for (const u of expected) ok(html.includes(`href="${u.replace('https://duker.me', '')}"`), at(`articles index must link ${u}`));
  }

  const person = graph.find((n) => n['@type'] === 'Person') || {};
  persons.push(JSON.stringify(person));
  ok(person.name === FULL, at(`Person.name must be "${FULL}"`));
  ok(person.alternateName === 'Emmanuel Duke', at('Person.alternateName must be "Emmanuel Duke"'));
  const site = graph.find((n) => n['@type'] === 'WebSite') || {};
  ok(site.name === FULL && site.url === 'https://duker.me/', at('WebSite name/url'));
  ok(Array.isArray(person.sameAs) && person.sameAs.every((u) => u.startsWith('https://')), at('Person.sameAs must be https URLs'));
  for (const u of person.sameAs || []) ok(html.includes(u.split('?')[0]), at(`sameAs ${u} is not linked visibly on the page`));
  const crumbs = graph.find((n) => n['@type'] === 'BreadcrumbList');
  if (crumbs) crumbs.itemListElement.forEach((c, i) => ok(c.position === i + 1 && c.item.startsWith('https://duker.me/'), at('breadcrumb positions/URLs')));

  const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
  ok(csp, at('missing CSP meta'));
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const h = createHash('sha256').update(m[1]).digest('base64');
    ok(csp.includes(`'sha256-${h}'`), at(`inline script hash not in CSP: sha256-${h}`));
  }
  ok(!/\son[a-z]+="/i.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), at('inline event handler attributes are blocked by the CSP'));

  const refs = [...html.matchAll(/\s(src|href|srcset)="([^"]+)"/g)].flatMap((m) => m[1] === 'srcset' ? m[2].split(',').map((s) => s.trim().split(/\s+/)[0]) : [m[2]]);
  for (const r of refs) {
    if (/^(https?:|mailto:|data:|#)/.test(r)) continue;
    const clean = r.split('#')[0].split('?')[0];
    const f = clean.endsWith('/') ? clean + 'index.html' : clean;
    ok(existsSync(local(f)), at(`missing local file: ${r}`));
  }

  const idList = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  allIds[pg.url] = idList;
  const dupes = idList.filter((v, i) => idList.indexOf(v) !== i);
  ok(!dupes.length, at(`duplicate ids: ${dupes}`));
  for (const m of html.matchAll(/href="#([^"]+)"/g)) ok(idList.includes(m[1]), at(`broken in-page anchor #${m[1]}`));
  const hs = [...body.matchAll(/<h([1-6])[\s>]/g)].map((m) => +m[1]);
  ok(hs.filter((h) => h === 1).length === 1, at('expected exactly one h1'));
  hs.forEach((h, i) => { if (i && h > hs[i - 1] + 1) fails.push(at(`heading level skips from h${hs[i - 1]} to h${h}`)); });
  for (const m of body.matchAll(/<img\b[^>]*>/g)) {
    const t = m[0], alt = attr(t, 'alt');
    ok(alt !== undefined, at(`img without alt: ${t.slice(0, 80)}`));
    ok(attr(t, 'width') && attr(t, 'height'), at(`img without width/height: ${t.slice(0, 80)}`));
    if (/portrait|headshot/.test(t)) ok(alt && alt.includes(FULL), at(`photo alt text should name ${FULL}: ${t.slice(0, 80)}`));
  }
  for (const m of html.matchAll(/href="(http:[^"]+)"/g)) fails.push(at(`insecure link ${m[1]}`));
  ok(!/(api[_-]?key|secret|token|password)\s*[:=]/i.test(html), at('possible secret'));
}

ok(new Set(persons).size === 1, 'Person JSON-LD must be identical on every page');
for (const pg of PAGES) {
  for (const m of read(pg.file).matchAll(/href="\/(?:about\/)?#([^"]+)"/g)) {
    const target = m[0].includes('/about/#') ? 'https://duker.me/about/' : 'https://duker.me/';
    ok(allIds[target].includes(m[1]), `${pg.file}: link to missing anchor ${m[0]}`);
  }
}
ok(read('index.html').includes('href="/about/"'), 'homepage must link to the About page');
ok(read('index.html').includes('href="/articles/"'), 'homepage must link to the articles index');
for (const m of read('404.html').matchAll(/href="\/#([^"]+)"/g)) ok(allIds['https://duker.me/'].includes(m[1]), `404 links to missing anchor #${m[1]}`);
ok(!/photoOk|photoMissing/.test(read('assets/js/site.js')), 'stale photo handlers referenced');

const home = read('index.html');
const about = read('about/index.html');
const projectSection = (home.match(/<section class="reveal" id="projects"[\s\S]*?<\/section>/) || [])[0] || '';
ok((projectSection.match(/<article class="pcard"/g) || []).length === 4, 'homepage must contain exactly four project cards');
for (const name of ['AxiosPay', 'Transly', 'Teger AI', 'TwinForge']) ok(projectSection.includes(`<h3><a href=`) && projectSection.includes(`>${name}</a></h3>`), `project card missing: ${name}`);
for (const name of ['Cropie', 'SPD Mechanism', 'GeoDrill', 'LandChain', 'FarmVoice', 'SoilIQ', 'mechinterp', 'Reward-Generalization', 'Deception Feature', 'Tiny Aya']) ok(!projectSection.includes(name), `removed project still listed: ${name}`);
ok((home.match(/Jun 2026 – 31 Dec 2026/g) || []).length === 2, 'homepage must show the Upskill end date in Experience and Community');
ok(about.includes('Jun 2026 – 31 Dec 2026'), 'About page must show the Upskill end date');
ok(!/Jun 2026 – Present/.test(home + about), 'Upskill role must not remain current');
ok(home.includes('id="publications"') && about.includes('id="h-research"'), 'research/publication sections must be retained');
ok(!existsSync(path.join(root, 'expertise')), 'obsolete expertise pages must be removed');
ok(existsSync(path.join(root, 'content/publications.json')), 'publication source must be retained');
ok(read('package.json').includes('sync:publications'), 'publication sync script must be retained');
ok(existsSync(path.join(root, 'scripts/sync-publications.mjs')), 'publication sync implementation must be retained');
ok(existsSync(path.join(root, '.github/workflows/sync-publications.yml')), 'publication sync workflow must be retained');

const pubs = JSON.parse(read('content/publications.json')).publications;
const escapeHtml = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
for (const f of ['index.html', 'about/index.html']) for (const p of pubs) ok(read(f).includes(escapeHtml(p.title)), `${f}: publication missing: ${p.title}`);
for (const p of pubs.filter((p) => p.doi)) ok(home.includes(`href="https://doi.org/${p.doi}"`), `index.html: DOI link missing for ${p.doi}`);
const homeGraph = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
ok(homeGraph.filter((n) => n['@type'] === 'ScholarlyArticle').length === pubs.length, 'homepage needs one ScholarlyArticle per publication');
ok(homeGraph.filter((n) => n['@type'] === 'ScholarlyArticle').every((n) => n.author.some((a) => a['@id'] === 'https://duker.me/#person')), 'every ScholarlyArticle must credit the Person');
for (const f of ['index.html', 'about/index.html', 'talks/empowering-with-integrity/index.html', 'articles/index.html']) {
  for (const u of ['https://scholar.google.com/citations?user=Y8si5ZgAAAAJ', 'https://sciprofiles.com/profile/EmmanuelDuke', 'https://orcid.org/0009-0009-9311-2792', 'https://www.metaculus.com/accounts/profile/162515/', 'https://www.metaculus.com/accounts/profile/190782/']) ok(read(f).includes(u), `${f}: profile link missing: ${u}`);
}

for (const u of ['https://www.metaculus.com/accounts/profile/162515/', 'https://www.metaculus.com/accounts/profile/190782/']) ok(JSON.parse(persons[0]).sameAs.includes(u), `Person sameAs missing Metaculus profile: ${u}`);

for (const f of ['articles/ai-outlook-jetbrains/index.html', 'articles/metaculus-forecasting-bot/index.html']) {
  for (const u of ['https://www.metaculus.com/accounts/profile/162515/', 'https://www.metaculus.com/accounts/profile/190782/']) ok(read(f).includes(`href="${u}"`), `${f}: contextual Metaculus link missing: ${u}`);
}
ok(read('articles/llm-knowledge-cutoff-probe/index.html').includes(`href="https://www.metaculus.com/accounts/profile/190782/"`), 'knowledge-cutoff write-up: contextual Metaculus bots link missing');
ok(read('feed.xml').includes('https://www.metaculus.com/accounts/profile/162515/') && read('feed.xml').includes('https://www.metaculus.com/accounts/profile/190782/'), 'feed.xml: contextual Metaculus links missing');

const publishedFiles = [...PAGES.map((p) => p.file), '404.html', 'feed.xml', 'llms.txt', 'site.webmanifest'];
for (const f of publishedFiles) {
  const html = read(f);
  ok(!/Dukers|dukersltd/i.test(html), `${f}: removed company reference remains`);
  ok(!/\bfounder\s+of\b/i.test(html), `${f}: removed founder reference remains`);
  ok(!/\/expertise\//.test(html), `${f}: obsolete expertise link remains`);
  ok(!html.includes('https://www.metaculus.com/accounts/profile/stardukeza/'), `${f}: outdated Metaculus vanity URL remains`);
}

const robots = read('robots.txt');
ok(/User-agent: \*\s+Allow: \//.test(robots) && !/^Disallow: \/\s*$/m.test(robots), 'robots.txt must allow crawling');
ok(robots.includes('Sitemap: https://duker.me/sitemap.xml'), 'robots.txt must reference the sitemap');
const sm = read('sitemap.xml');
ok(/^<\?xml version="1.0" encoding="UTF-8"\?>/.test(sm) && sm.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'), 'sitemap header/namespace');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
ok(PAGES.every((p) => locs.includes(p.url)), `sitemap must include every canonical page (${PAGES.length} pages, ${locs.length} locs)`);
const extraLocs = locs.filter((u) => !PAGES.some((p) => p.url === u));
ok(extraLocs.every((u) => u.endsWith('.pdf') && existsSync(path.join(root, u.replace('https://duker.me/', '')))), `extra sitemap locs must be existing PDFs: ${extraLocs}`);
ok(locs.includes('https://duker.me/speaking/emmanuel-duke-empowering-with-integrity-slides.pdf'), 'sitemap must include the keynote slides PDF');
for (const m of sm.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) ok(/^\d{4}-\d{2}-\d{2}$/.test(m[1]), `bad lastmod ${m[1]}`);
for (const m of sm.matchAll(/<image:loc>https:\/\/duker\.me\/([^<]+)<\/image:loc>/g)) ok(existsSync(path.join(root, m[1])), `sitemap image missing ${m[1]}`);
const man = JSON.parse(read('site.webmanifest'));
for (const i of man.icons) ok(existsSync(path.join(root, i.src.replace(/^\//, ''))), `manifest icon missing ${i.src}`);
ok(/<meta name="robots" content="noindex/.test(read('404.html')), '404 must be noindex');
ok(read('CNAME').trim() === 'duker.me', 'CNAME must be duker.me');

const feed = read('feed.xml');
const articleUrls = PAGES.filter((p) => p.kind === 'article').map((p) => p.url);
const entryIds = [...feed.matchAll(/<entry>[\s\S]*?<id>([^<]+)<\/id>/g)].map((m) => m[1]);
ok(entryIds.length === articleUrls.length && articleUrls.every((u) => entryIds.includes(u)), `feed.xml must have one entry per article (${entryIds.length} vs ${articleUrls.length})`);
ok(!/(href|src)=&quot;\//.test(feed), 'feed.xml content must use absolute links');
ok(robots.includes('Sitemap: https://duker.me/feed.xml'), 'robots.txt must list feed.xml');
for (const pg of PAGES) ok(read(pg.file).includes('<link rel="alternate" type="application/atom+xml"'), `${pg.file}: missing feed link`);

const wf = read('.github/workflows/indexnow.yml');
const key = (wf.match(/KEY: ([0-9a-f]{32})/) || [])[1];
ok(key && existsSync(path.join(root, `${key}.txt`)) && read(`${key}.txt`) === key, 'IndexNow key file must exist at /<key>.txt with the key as its only content');

for (const f of ['index.html', 'about/index.html']) {
  const h = read(f);
  for (const u of JSON.parse(persons[0]).sameAs) ok(new RegExp(`href="${u.split('?')[0].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}[^"]*" rel="me"`).test(h), `${f}: profile link ${u} needs rel="me"`);
}

if (fails.length) { console.error(fails.map((f) => '✗ ' + f).join('\n')); process.exit(1); }
console.log(`✓ static checks passed (${PAGES.length} pages, four projects, all write-ups, retained publications, sitemap, robots, structured data, CSP)`);
