# dukemawex.github.io

Personal site for Emmanuel Effiom Duke (Emmanuel Duke): AI engineer, mechanical engineer, researcher and product builder behind
AxiosPay, Transly, Teger AI and TwinForge. Live at [duker.me](https://duker.me).

Static site served by GitHub Pages from the default branch. **No build step**: `index.html` (home),
`about/index.html` (biography), article pages and the speaking page share `assets/css/site.css` and
`assets/js/base.js`.

Sections: Projects, About, Experience, Education, Community (leadership), How I help, Research & publications,
Writing, Credentials, Speaking and Contact.

## Writing (articles)

Articles live in `content/articles/<slug>.html`: a `<!--meta {…} -->` JSON header (headline, description,
date, tags, source repo, optional figure) followed by the body HTML. To add or edit one:

```sh
# 1. write content/articles/my-post.html (copy an existing one); add the slug to ORDER in scripts/build-articles.mjs
npm run articles   # writes articles/…/index.html, articles/index.html, homepage Writing and Research lists, sitemap.xml, llms.txt and feed.xml
npm test           # fails if generated files are stale
```

Commit the generated files: GitHub Pages serves them as-is. Every article must cite the public repository it is
based on (`source`), and the static checks enforce it.

## Research & publications

Publication entries live in `content/publications.json` and sync from the public ORCID record. The weekly workflow
runs the same commands shown below; run them manually when updating the record:

```sh
npm run sync:publications
npm run articles
npm test
```

The generator updates the homepage and About publication lists plus the homepage `ScholarlyArticle` JSON-LD.

| Path | Purpose |
|---|---|
| `index.html` | Home: content, metadata, JSON-LD, CSP |
| `articles/` | Generated article pages + index (don't edit by hand) |
| `content/articles/` | Article sources (not published) |
| `content/publications.json` | Publication source data synced from ORCID (not published directly) |
| `scripts/build-articles.mjs` | Generator for articles, homepage Writing and Research lists, publication JSON-LD, feed, sitemap and llms.txt |
| `about/index.html` | Full biography, with BreadcrumbList JSON-LD. Its Person JSON-LD must stay identical to the homepage's (tests check) |
| `talks/empowering-with-integrity/` | Keynote page, slides and event metadata |
| `assets/css/site.css` | Shared styles and interactive 3D-style presentation |
| `assets/js/base.js` | Shared: theme toggle, mobile menu, reading progress, back to top and writing-card tilt |
| `assets/js/site.js` | Home only: nav highlight, filters, search palette, parallax, project popup and citation copy |
| `assets/photos/` | Portrait and project screenshots — see [its README](assets/photos/README.md) |
| `assets/og/og-default.jpg` | 1200×630 social sharing image |
| `favicon.*`, `apple-touch-icon.png`, `assets/icons/`, `site.webmanifest` | Icons and manifest |
| `robots.txt`, `sitemap.xml`, `llms.txt` | Crawling and discovery |
| `404.html` | Not-found page (noindex) |
| `_config.yml` | Keeps tooling out of the published Pages output |
| `scripts/`, `tests/`, `package.json` | Local tooling only (not published) |
| `docs/SEO-AND-DEPLOYMENT.md` | Audit, search-console setup and deployment checklist |

## Checks

```sh
npm install
npm test            # generated-file freshness + static SEO/link checks + HTML validation + Chromium/axe checks
```

`npm run browser` uses Chromium at `/opt/pw-browsers/...`; set `PW_CHROMIUM=/path/to/chrome` elsewhere.
Set `SHOTS=/tmp/site-shots` when running the browser check to capture light/dark screenshots at phone, tablet and
desktop widths.

Visual releases use `?v=ui2` on shared CSS/JS URLs. Bump that query in `index.html`, `about/index.html`,
`talks/empowering-with-integrity/index.html`, and `scripts/build-articles.mjs`, then run `npm run articles` so
returning browsers fetch the new assets.

**When you edit the inline `<script>` in `<head>`** (it's the same on the home, about and speaking pages), its CSP
hash changes. `npm run check` prints the new `sha256-…` value; paste it into the `Content-Security-Policy` meta tag
on those pages. Generated article pages inherit the homepage script and CSP when `npm run articles` runs.
