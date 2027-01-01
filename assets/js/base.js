'use strict';
(() => {
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const themeBtn = document.getElementById('theme-btn');
  const syncTheme = () => {
    if (!themeBtn) return;
    const dark = root.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#0b0f16' : '#f6f8fc');
  };
  if (themeBtn) {
    syncTheme();
    themeBtn.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      const apply = () => { root.dataset.theme = next; syncTheme(); try { localStorage.setItem('theme', next); } catch {} };
      if (!document.startViewTransition || reduceMotion.matches) { apply(); return; }
      const r = themeBtn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.startViewTransition(apply).ready.then(() => {
        root.animate({clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`]}, {
          duration: 650,
          easing: 'cubic-bezier(.4,0,.2,1)',
          pseudoElement: '::view-transition-new(root)'
        });
      });
    });
  }

  const navBox = document.getElementById('navlinks');
  const menuBtn = document.getElementById('menu-btn');
  if (navBox && menuBtn) {
    const links = [...navBox.querySelectorAll('a')];
    links.forEach((a, i) => a.style.setProperty('--n', i));
    const setMenu = (open) => { navBox.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open)); };
    menuBtn.addEventListener('click', () => setMenu(!navBox.classList.contains('open')));
    links.forEach(a => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('click', (e) => { if (navBox.classList.contains('open') && !e.target.closest('#navlinks, #menu-btn')) setMenu(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && navBox.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
  }

  const progress = document.querySelector('nav[aria-label="Primary"] .progress');
  const toTop = document.querySelector('.to-top');
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (progress) progress.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
      if (toTop) toTop.classList.toggle('show', scrollY > innerHeight * 1.2);
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, {passive: true});
  onScroll();
  if (toTop) toTop.addEventListener('click', () => {
    scrollTo({top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth'});
    document.querySelector('.brand')?.focus({preventScroll: true});
  });

  document.querySelectorAll('.post-card').forEach((card) => {
    const shine = document.createElement('span');
    shine.className = 'shine';
    shine.setAttribute('aria-hidden', 'true');
    card.append(shine);
    card.addEventListener('pointermove', (e) => {
      if (!finePointer.matches || reduceMotion.matches) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.classList.add('tilt');
      card.style.transform = `perspective(1000px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateZ(8px)`;
      card.style.setProperty('--sx', (100 - (x + .5) * 100).toFixed(1) + '%');
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
    card.addEventListener('pointerleave', () => { card.classList.remove('tilt'); card.style.transform = ''; });
  });
})();
