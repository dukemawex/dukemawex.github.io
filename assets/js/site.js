'use strict';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const smooth = () => reduceMotion.matches ? 'auto' : 'smooth';

if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
  }), {threshold: .08});
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
} else {
  document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
}

document.querySelectorAll('.media img').forEach(img => {
  const ok = () => img.closest('.media').classList.add('ok');
  const missing = () => (img.closest('picture') || img).remove();
  if (img.complete) { img.naturalWidth ? ok() : missing(); return; }
  img.addEventListener('load', ok, {once: true});
  img.addEventListener('error', missing, {once: true});
});

const links = [...document.querySelectorAll('.navlinks a')];
const navBox = document.querySelector('.navlinks');
const hashLinks = links.filter(a => a.getAttribute('href').startsWith('#') && a.getAttribute('href').length > 1);
const byId = Object.fromEntries(hashLinks.map(a => [a.getAttribute('href').slice(1), a]));
const setCurrent = (id) => {
  hashLinks.forEach(a => a.removeAttribute('aria-current'));
  const a = byId[id];
  if (!a) return;
  a.setAttribute('aria-current', 'true');
  if (navBox.scrollWidth > navBox.clientWidth) {
    const target = a.offsetLeft - (navBox.clientWidth - a.offsetWidth) / 2;
    navBox.scrollTo({left: target, behavior: smooth()});
  }
};
if ('IntersectionObserver' in window) {
  const spy = new IntersectionObserver((entries) => entries.forEach(e => { if (e.isIntersecting) setCurrent(e.target.id); }), {rootMargin: '-40% 0px -55% 0px'});
  Object.keys(byId).forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });
  const top = document.getElementById('top');
  if (top) new IntersectionObserver((entries) => entries.forEach(e => { if (e.isIntersecting) setCurrent(null); }), {rootMargin: '-40% 0px -55% 0px'}).observe(top);
}

const clamps = [...document.querySelectorAll('.tl-b .clamp')];
clamps.forEach(p => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'more';
  b.textContent = 'Read more';
  b.setAttribute('aria-expanded', 'false');
  b.addEventListener('click', () => {
    const open = p.classList.toggle('open');
    b.setAttribute('aria-expanded', String(open));
    b.textContent = open ? 'Show less' : 'Read more';
  });
  p.after(b);
});
const checkClamps = () => clamps.forEach(p => {
  if (p.classList.contains('open')) return;
  p.nextElementSibling.classList.toggle('on', p.scrollHeight > p.clientHeight + 1);
});
(document.fonts ? document.fonts.ready : Promise.resolve()).then(checkClamps);
let resizeTimer;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(checkClamps, 150); });

const toastEl = document.querySelector('.toast');
let toastTimer;
const toast = (msg) => {
  toastEl.querySelector('span').textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
};
const copy = async (text, msg) => {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), {value: text});
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.append(ta);
    ta.select();
    try { document.execCommand('copy'); } finally { ta.remove(); }
  }
  toast(msg);
};
document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copy, b.dataset.toast || 'Copied')));

if (!reduceMotion.matches) {
  document.querySelectorAll('.stat b').forEach((b, i) => {
    const m = b.textContent.match(/^(\d+)(.*)$/);
    if (!m) return;
    const end = +m[1], suffix = m[2], final = b.textContent;
    b.setAttribute('aria-label', final);
    const start = performance.now() + 150 + i * 110, duration = 1000;
    b.textContent = '0' + suffix;
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - start) / duration));
      b.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suffix;
      if (k < 1) requestAnimationFrame(step); else b.textContent = final;
    };
    requestAnimationFrame(step);
  });
}

const heroBg = document.getElementById('top');
const heroText = document.querySelector('.hero-text');
const scene = document.querySelector('.portrait .scene');
let heroTick = false;
const onHeroScroll = () => {
  if (reduceMotion.matches || heroTick || !heroText || !scene) return;
  heroTick = true;
  requestAnimationFrame(() => {
    const y = Math.min(scrollY, 900);
    heroText.style.setProperty('--py', `${(y * -.025).toFixed(2)}px`);
    scene.style.setProperty('--sy', `${(y * .045).toFixed(2)}px`);
    heroTick = false;
  });
};
addEventListener('scroll', onHeroScroll, {passive: true});
onHeroScroll();
if (heroBg && scene) {
  heroBg.addEventListener('pointermove', (e) => {
    if (!finePointer.matches || reduceMotion.matches) return;
    const r = heroBg.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    scene.style.setProperty('--mx', `${(x * 24).toFixed(2)}px`);
    scene.style.setProperty('--my', `${(y * 18).toFixed(2)}px`);
  });
  heroBg.addEventListener('pointerleave', () => { scene.style.removeProperty('--mx'); scene.style.removeProperty('--my'); });
}

const portraitFrame = document.querySelector('.portrait .frame');
if (portraitFrame) {
  portraitFrame.addEventListener('pointermove', (e) => {
    if (!finePointer.matches || reduceMotion.matches) return;
    const r = portraitFrame.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    portraitFrame.style.setProperty('--ry', (x * 14).toFixed(2) + 'deg');
    portraitFrame.style.setProperty('--rx', (-y * 14).toFixed(2) + 'deg');
  });
  portraitFrame.addEventListener('pointerleave', () => { portraitFrame.style.removeProperty('--rx'); portraitFrame.style.removeProperty('--ry'); });
}

const cards = [...document.querySelectorAll('.pcard[data-cat]')];
cards.forEach(card => {
  const shine = document.createElement('span');
  shine.className = 'shine';
  shine.setAttribute('aria-hidden', 'true');
  card.append(shine);
  card.addEventListener('pointermove', (e) => {
    if (!finePointer.matches) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    if (reduceMotion.matches || card.classList.contains('rise')) return;
    card.classList.add('tilt');
    card.style.transform = `perspective(1100px) rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateZ(14px)`;
    card.style.setProperty('--sx', (100 - (x + .5) * 100).toFixed(1) + '%');
  });
  card.addEventListener('pointerleave', () => { card.classList.remove('tilt'); card.style.transform = ''; });
});

const chips = [...document.querySelectorAll('.filters .chip')];
const filterStatus = document.getElementById('filter-status');
const inCat = (card, f) => f === 'all' || card.dataset.cat.split(' ').includes(f);
chips.forEach(c => { c.querySelector('.n').textContent = cards.filter(card => inCat(card, c.dataset.f)).length; });
const applyFilter = (f) => {
  chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.f === f)));
  let shown = 0;
  cards.forEach(card => {
    const on = inCat(card, f);
    card.classList.remove('pop');
    card.hidden = !on;
    if (on) { shown++; void card.offsetWidth; card.classList.add('pop'); }
  });
  document.querySelectorAll('.work').forEach(g => g.classList.toggle('is-empty', !g.querySelector('.pcard:not([hidden])')));
  const label = chips.find(c => c.dataset.f === f)?.firstChild.textContent.trim() || f;
  filterStatus.textContent = f === 'all' ? `Showing all ${shown} projects` : `Showing ${shown} ${label} project${shown === 1 ? '' : 's'}`;
};
chips.forEach(c => c.addEventListener('click', () => applyFilter(c.dataset.f)));

const COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
document.querySelectorAll('.pub').forEach(pub => {
  const yr = pub.closest('.pub-year').querySelector('.yr').textContent.trim();
  const year = /^\d{4}$/.test(yr) ? yr : 'n.d.';
  const title = pub.querySelector('h4').textContent.trim();
  const auth = pub.querySelector('.auth').textContent.trim();
  const doi = pub.querySelector('a.doi');
  let venue = pub.querySelector('.meta').textContent.trim().replace(new RegExp('[,\\s]*' + year + '$'), '');
  if (doi) venue = doi.href;
  const cite = `${auth} (${year}). ${title}. ${venue}.`.replace(/\.\.$/, '.');
  const tools = document.createElement('div');
  tools.className = 'pub-tools';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn';
  button.innerHTML = COPY_ICON + 'Copy citation';
  button.setAttribute('aria-label', 'Copy citation: ' + title);
  button.addEventListener('click', () => copy(cite, 'Citation copied'));
  tools.append(button);
  pub.append(tools);
});

const pal = document.getElementById('palette');
const palQ = document.getElementById('pal-q');
const palList = document.getElementById('pal-list');
const palOpenBtn = document.getElementById('pal-open');
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
document.getElementById('pal-kbd').textContent = isMac ? '⌘K' : 'Ctrl K';
const IC = {
  sec: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  proj: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8"/></svg>',
  pub: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h12l4 4v12H4z"/><path d="M8 12h8M8 16h6"/></svg>',
  write: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h12l4 4v12H4z"/><path d="M8 12h8M8 16h6"/></svg>',
  act: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>'
};
const goTo = (el) => el.scrollIntoView({behavior: smooth(), block: 'start'});
const esc = (t) => String(t).replace(/[<&>"]/g, c => ({'<': '&lt;', '&': '&amp;', '>': '&gt;', '"': '&quot;'}[c]));
const items = [];
[['top', 'Home'], ...hashLinks.map(a => [a.getAttribute('href').slice(1), a.textContent.trim()]), ['education', 'Education'], ['leadership', 'Community'], ['credentials', 'Recognition']]
  .forEach(([id, label]) => { const el = document.getElementById(id); if (el) items.push({g: 'Sections', label, hint: 'Section', ic: IC.sec, run: () => goTo(el)}); });
cards.forEach(card => {
  const a = card.querySelector('h3 a');
  items.push({g: 'Projects', label: a.textContent.trim(), hint: card.querySelector('.tag').textContent.trim(), kw: card.querySelector('p').textContent, ic: IC.proj, run: () => openProject(card)});
});
document.querySelectorAll('.pub').forEach(pub => {
  items.push({g: 'Research', label: pub.querySelector('h4').textContent.trim(), hint: pub.closest('.pub-year').querySelector('.yr').textContent.replace('Undated', '').trim(), kw: pub.querySelector('.auth').textContent, ic: IC.pub,
    run: () => { pub.scrollIntoView({behavior: smooth(), block: 'center'}); pub.classList.remove('flash'); void pub.offsetWidth; pub.classList.add('flash'); }});
});
document.querySelectorAll('.post-card').forEach(post => {
  const a = post.querySelector('h2 a, h3 a');
  if (!a) return;
  items.push({g: 'Writing', label: a.textContent.trim(), hint: post.querySelector('.tag')?.textContent.trim() || 'Article', kw: post.querySelector('p:not(.tag)')?.textContent || '', ic: IC.write, run: () => { location.href = a.href; }});
});
items.push(
  {g: 'Actions', label: 'Copy email address', hint: 'Email', ic: IC.act, run: () => copy('duke.emmanueleffiom@gmail.com', 'Email address copied')},
  {g: 'Actions', label: 'Send an email', hint: 'Email', ic: IC.link, run: () => { location.href = 'mailto:duke.emmanueleffiom@gmail.com'; }},
  ...[...document.querySelectorAll('.links a[href^="http"]')].map(a => ({g: 'Actions', label: 'Open ' + a.textContent.trim(), hint: new URL(a.href).hostname.replace('www.', ''), ic: IC.link, run: () => { location.href = a.href; }}))
);
let results = [], sel = 0;
const render = () => {
  const q = palQ.value.trim().toLowerCase();
  results = !q ? items.filter(i => i.g !== 'Research') : items.map(i => {
    const label = i.label.toLowerCase(), keywords = (i.kw || '').toLowerCase() + ' ' + (i.hint || '').toLowerCase();
    const score = label.startsWith(q) ? 0 : label.includes(q) ? 1 : keywords.includes(q) ? 2 : -1;
    return {i, score};
  }).filter(x => x.score >= 0).sort((a, b) => a.score - b.score).map(x => x.i);
  sel = Math.min(sel, Math.max(0, results.length - 1));
  if (!results.length) {
    palList.innerHTML = `<li class="pal-empty" role="presentation">No results for “${esc(palQ.value)}”</li>`;
    palQ.removeAttribute('aria-activedescendant');
    return;
  }
  let html = '', last = '';
  const order = ['Sections', 'Projects', 'Research', 'Writing', 'Actions'];
  results.sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g));
  results.forEach((r, n) => {
    if (r.g !== last) { html += `<li class="pal-group" role="presentation">${r.g}</li>`; last = r.g; }
    html += `<li class="pal-item" role="option" id="pal-${n}" data-n="${n}" aria-selected="${n === sel}"><span class="ic" aria-hidden="true">${r.ic}</span><span class="lb">${esc(r.label)}</span><span class="ht">${esc(r.hint || '')}</span></li>`;
  });
  palList.innerHTML = html;
  palQ.setAttribute('aria-activedescendant', 'pal-' + sel);
};
const highlight = (n) => {
  if (!results.length) return;
  sel = (n + results.length) % results.length;
  palList.querySelectorAll('.pal-item').forEach(li => li.setAttribute('aria-selected', String(+li.dataset.n === sel)));
  palQ.setAttribute('aria-activedescendant', 'pal-' + sel);
  palList.querySelector(`#pal-${sel}`)?.scrollIntoView({block: 'nearest'});
};
const runSel = (n = sel) => { const r = results[n]; if (!r) return; pal.close(); setTimeout(r.run, 30); };
const openPal = () => { if (pal.open) return; palQ.value = ''; sel = 0; render(); pal.showModal(); palQ.focus(); };
palOpenBtn.addEventListener('click', openPal);
palQ.addEventListener('input', () => { sel = 0; render(); });
palQ.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); highlight(sel + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(sel - 1); }
  else if (e.key === 'Enter') { e.preventDefault(); runSel(); }
  else if (e.key === 'Escape') { e.preventDefault(); pal.close(); }
});
palList.addEventListener('click', (e) => { const li = e.target.closest('.pal-item'); if (li) runSel(+li.dataset.n); });
palList.addEventListener('pointermove', (e) => { const li = e.target.closest('.pal-item'); if (li && +li.dataset.n !== sel) highlight(+li.dataset.n); });
pal.addEventListener('click', (e) => { if (e.target === pal) pal.close(); });
pal.addEventListener('close', () => palOpenBtn.focus({preventScroll: true}));
addEventListener('keydown', (e) => {
  const active = document.activeElement;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(active?.tagName || '') || active?.isContentEditable;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.open ? pal.close() : openPal(); }
  else if (e.key === '/' && !typing && !pal.open) { e.preventDefault(); openPal(); }
});

[['.work', '.pcard'], ['.ruled', ':scope > div'], ['.tline', '.tl'], ['.pubs', '.pub'], ['.posts', '.post-card']].forEach(([groupSelector, itemSelector]) => {
  document.querySelectorAll(groupSelector).forEach(group => group.querySelectorAll(itemSelector).forEach((el, i) => {
    el.classList.add('rise');
    el.style.setProperty('--i', Math.min(i, 8));
  }));
});
const settle = (sec) => setTimeout(() => sec.querySelectorAll('.rise').forEach(el => { el.classList.remove('rise'); el.style.removeProperty('--i'); }), 1700);
document.querySelectorAll('.reveal').forEach(sec => {
  if (sec.classList.contains('in')) { settle(sec); return; }
  const mo = new MutationObserver(() => { if (sec.classList.contains('in')) { mo.disconnect(); settle(sec); } });
  mo.observe(sec, {attributes: true, attributeFilter: ['class']});
});

const pm = document.getElementById('pmodal');
const pmBox = pm.querySelector('.pm');
const pmMedia = pm.querySelector('.pm-media');
const pmLink = document.getElementById('pm-link');
let pmCard = null, pmReturn = null;
const visibleCards = () => cards.filter(c => !c.hidden);
const fillProject = (card) => {
  pmCard = card;
  const a = card.querySelector('h3 a');
  const media = card.querySelector('.media').cloneNode(true);
  media.querySelectorAll('.dev-hint').forEach(n => n.remove());
  media.removeAttribute('aria-hidden');
  media.querySelectorAll('img').forEach(img => { img.loading = 'eager'; });
  pmMedia.replaceChildren(media);
  document.getElementById('pm-tag').textContent = card.querySelector('.tag').textContent;
  document.getElementById('pm-title').textContent = a.textContent;
  document.getElementById('pm-desc').textContent = card.querySelector('p').textContent;
  pmLink.href = a.href;
  pmLink.firstChild.textContent = /github\.com/.test(a.href) ? 'View on GitHub ' : 'Visit site ';
  const list = visibleCards();
  document.getElementById('pm-count').textContent = `${list.indexOf(card) + 1} / ${list.length}`;
};
function openProject(card) {
  pmReturn = document.activeElement;
  fillProject(card);
  if (!pm.open) pm.showModal();
  pm.querySelector('.pm-x').focus();
}
const stepProject = (d) => {
  const list = visibleCards();
  if (!pmCard || list.length < 2) return;
  fillProject(list[(list.indexOf(pmCard) + d + list.length) % list.length]);
  pmBox.style.setProperty('--dir', (d > 0 ? 14 : -14) + 'deg');
  pmBox.classList.remove('swap');
  void pmBox.offsetWidth;
  pmBox.classList.add('swap');
};
cards.forEach(card => card.querySelector('h3 a').addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  openProject(card);
}));
pm.querySelector('.pm-x').addEventListener('click', () => pm.close());
document.getElementById('pm-prev').addEventListener('click', () => stepProject(-1));
document.getElementById('pm-next').addEventListener('click', () => stepProject(1));
pm.addEventListener('click', (e) => { if (e.target === pm) pm.close(); });
pm.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { e.preventDefault(); stepProject(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); stepProject(-1); }
});
pm.addEventListener('close', () => { if (pmReturn?.focus) pmReturn.focus({preventScroll: true}); });
let touchX = null;
pmBox.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, {passive: true});
pmBox.addEventListener('touchend', (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 60) stepProject(dx < 0 ? 1 : -1);
}, {passive: true});
