/* DEV TINUADE — site behaviour.
   Sections: motion preference · header & menu · reveals · hero slider · scroll · work filter · contact brief.
   Everything degrades gracefully: without JS content is visible; prefers-reduced-motion
   removes autoplay and reveal animation. Only transform and opacity are animated. */
(() => {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Motion preference ---------- */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motionOn = () => !reduced.matches;
  const motionListeners = [];
  function syncMotion() {
    const off = !motionOn();
    root.classList.toggle('motion-off', off);
    motionListeners.forEach((fn) => fn(!off));
  }
  reduced.addEventListener?.('change', syncMotion);

  /* ---------- Header: scroll state, hide on scroll down, nav indicator ---------- */
  const header = $('[data-header]');
  let lastY = scrollY;
  function onScrollHeader() {
    if (!header) return;
    const y = scrollY;
    header.classList.toggle('is-scrolled', y > 8);
    const hide = y > lastY && y > 240 && !body.classList.contains('menu-open');
    header.classList.toggle('is-hidden', hide);
    lastY = y;
  }
  const nav = $('.nav');
  const indicator = $('.nav-indicator');
  function moveIndicator(link) {
    if (!indicator) return;
    if (!link) { indicator.classList.remove('is-on'); return; }
    indicator.style.width = link.offsetWidth + 'px';
    indicator.style.transform = `translateX(${link.offsetLeft}px)`;
    indicator.classList.add('is-on');
  }
  if (nav) {
    const current = $('a[aria-current=page]', nav);
    requestAnimationFrame(() => moveIndicator(current));
    $$('a', nav).forEach((a) => {
      a.addEventListener('mouseenter', () => moveIndicator(a));
      a.addEventListener('focus', () => moveIndicator(a));
    });
    nav.addEventListener('mouseleave', () => moveIndicator(current));
    addEventListener('resize', () => moveIndicator(current));
    document.fonts?.ready.then(() => moveIndicator(current));
  }

  /* Mobile menu */
  const menuBtn = $('.menu-btn');
  const menu = $('#site-menu');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    $('.sr-only', menuBtn).textContent = open ? 'Close menu' : 'Open menu';
    menu.setAttribute('aria-hidden', String(!open));
    menu.inert = !open;
    [$('main'), $('.site-footer')].forEach((el) => { if (el) el.inert = open; });
    if (open) { header?.classList.remove('is-hidden'); setTimeout(() => $('a', menu)?.focus({ preventScroll: true }), 300); }
  }
  if (menu) menu.inert = true;
  menuBtn?.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); } });
  $$('a', menu || document.createElement('div')).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  matchMedia('(min-width: 901px)').addEventListener?.('change', (e) => { if (e.matches && body.classList.contains('menu-open')) setMenu(false); });

  /* ---------- Managed content (window.SITE_CONTENT, published by the Operations Centre) ---------- */
  try {
    const SITE = window.SITE_CONTENT;
    if (SITE) {
      const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
      const safeHref = (u) => (typeof u === 'string' && (u.startsWith('https://') || u.startsWith('http://') || u.startsWith('/')) ? u : '#');
      const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
      const hostOf = (u) => { try { return new URL(u).host; } catch { return ''; } };
      const projectCard = (p) => {
        const url = safeHref(p.externalUrl || '#');
        const art = (p.artLines || []).map(esc).join('<br>');
        const img = p.image ? `<img class="pm-photo" src="${esc(safeHref(p.image))}" alt="" loading="lazy">` : '';
        return `<a class="project" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-cats="${esc((p.cats || []).join(' '))}" data-reveal>
<div class="project-media theme-${esc(p.theme || 'school')}">
${img}
<div class="pm-bar" aria-hidden="true"><span class="dots"><i></i><i></i><i></i></span><span class="pm-url">${esc(hostOf(url))}</span></div>
<div class="pm-body">
<span class="pm-cat">${esc(p.category || '')}</span>
<span class="pm-art">${art}</span>
<span class="pm-foot"><span>${esc(p.title)}</span><span>${esc(p.footLabel || 'Web experience')}</span></span>
</div>
<span class="pm-shape" aria-hidden="true"></span>
</div>
<div class="project-info">
<div><h3>${esc(p.title)}</h3><p>${esc(p.shortDescription || p.description || '')}</p></div>
<span class="project-go" aria-hidden="true">${arrow}</span>
</div>
<span class="sr-only">(opens in a new tab)</span>
</a>`;
      };
      const portfolio = Array.isArray(SITE.portfolio) ? SITE.portfolio : [];
      const workGrid = $('[data-projects]');
      if (workGrid && portfolio.length) {
        workGrid.innerHTML = portfolio.map(projectCard).join('');
        const counts = { all: portfolio.length, websites: 0, apps: 0, education: 0 };
        portfolio.forEach((p) => { (p.cats || []).forEach((c) => { if (c in counts) counts[c] += 1; }); });
        $$('[data-filter]').forEach((btn) => { const sup = $('sup', btn); if (sup && btn.dataset.filter in counts) sup.textContent = String(counts[btn.dataset.filter]); });
        const status = $('.filter-status');
        if (status) status.textContent = `Showing all ${portfolio.length} projects`;
      }
      const featuredGrid = $('[data-projects-featured]');
      if (featuredGrid && portfolio.length) {
        const featured = portfolio.filter((p) => p.featured);
        featuredGrid.innerHTML = (featured.length ? featured : portfolio.slice(0, 2)).map(projectCard).join('');
      }
      const services = Array.isArray(SITE.services) ? SITE.services : [];
      const homeList = $('[data-services-list]');
      if (homeList && services.length) {
        homeList.innerHTML = services.map((s) => `<li data-reveal><a href="/services/#${esc(s.slug)}"><span class="sl-title">${esc(s.homeTitle || s.title)}</span><span class="sl-desc">${esc(s.homeDescription || s.description || '')}</span><span class="sl-arrow" aria-hidden="true">${arrow}</span></a></li>`).join('');
      }
      const svcGrid = $('[data-services-grid]');
      if (svcGrid && services.length) {
        svcGrid.innerHTML = services.map((s) => `<article class="service-card" id="${esc(s.slug)}" data-reveal>
<div class="sc-top"><span class="sc-icon">${s.iconSvg || ''}</span></div>
<h2 class="sc-title">${esc(s.title)}</h2>
<p>${esc(s.description || '')}</p>
${(s.features || []).length ? `<ul class="tags">${s.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
<a class="sc-link" href="/contact/?service=${esc(s.ctaService || 'website')}"><span>${esc(s.ctaLabel || 'Start a project')}</span>${arrow}</a>
</article>`).join('');
      }
      const testimonials = Array.isArray(SITE.testimonials) ? SITE.testimonials : [];
      if (testimonials.length) {
        const section = document.createElement('section');
        section.className = 'section tint';
        section.innerHTML = `<div class="wrap"><div class="section-head"><div><p class="eyebrow" data-reveal>Kind words</p><h2 data-split>What clients say.</h2></div></div><div class="service-grid">${testimonials.map((t) => `<article class="service-card" data-reveal><p>“${esc(t.quote || '')}”</p><p><strong>${esc(t.authorName || '')}</strong>${t.authorRole ? ` · ${esc(t.authorRole)}` : ''}</p></article>`).join('')}</div></div>`;
        const cta = $('.cta-band');
        if (cta) cta.before(section);
        else $('main')?.append(section);
      }
      const announcements = Array.isArray(SITE.announcements) ? SITE.announcements : [];
      if (announcements.length && !$('.announce-bar')) {
        const bar = document.createElement('div');
        bar.className = 'announce-bar';
        bar.textContent = String(announcements[0].body || announcements[0].title || '');
        header?.prepend(bar);
      }
      const site = SITE.site || {};
      if (site.email) $$('a[href^="mailto:"]').forEach((a) => { a.href = `mailto:${site.email}`; if (a.textContent.includes('@')) a.textContent = site.email; });
      if (site.phone) $$('a[href^="tel:"]').forEach((a) => { a.href = `tel:${site.phone}`; });
      if (site.whatsapp) $$('a[href^="https://wa.me/"]').forEach((a) => { const q = a.href.includes('?') ? a.href.slice(a.href.indexOf('?')) : ''; a.href = site.whatsapp.replace(/\?.*$/, '') + q; });
      if (site.instagram) $$('a[href*="instagram.com"]').forEach((a) => { a.href = site.instagram; });
    }
  } catch { /* managed content is progressive enhancement — static HTML stays */ }

  /* ---------- Split text & reveals ---------- */
  function splitWords(el) {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const parts = child.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const w = document.createElement('span'); w.className = 'w';
            const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
            w.append(inner); frag.append(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') walk(child);
      });
    };
    walk(el);
  }
  $$('[data-split]').forEach(splitWords);

  // Small stagger only; never heavy.
  $$('[data-reveal]').forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.hasAttribute('data-reveal'));
    const idx = sibs.indexOf(el);
    if (idx > 0) el.style.setProperty('--delay', Math.min(idx * .04, .16) + 's');
  });

  const revealTargets = $$('[data-reveal], [data-split]');
  let revealObserver;
  function setupReveals(on) {
    revealObserver?.disconnect();
    if (!on || !('IntersectionObserver' in window)) { revealTargets.forEach((el) => el.classList.add('is-in')); return; }
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); revealObserver.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: .05 });
    revealTargets.forEach((el) => { if (!el.classList.contains('is-in')) revealObserver.observe(el); });
  }
  motionListeners.push(setupReveals);
  // Keyboard users must never tab into invisible content.
  document.addEventListener('focusin', (e) => { e.target.closest?.('[data-reveal]')?.classList.add('is-in'); });

  /* Counters (skip animation when reduced motion is on) */
  const counters = $$('[data-count]');
  if ('IntersectionObserver' in window) {
    const co = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      co.unobserve(en.target);
      if (!motionOn()) { en.target.textContent = en.target.dataset.count; return; }
      const el = en.target; const end = +el.dataset.count; const t0 = performance.now();
      const step = (now) => {
        const p = Math.max(0, Math.min(1, (now - t0) / 800));
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      el.textContent = '0';
      requestAnimationFrame(step);
    }), { threshold: .6 });
    counters.forEach((c) => co.observe(c));
  }

  /* ---------- Homepage hero slider (vanilla, accessible) ---------- */
  const slider = $('[data-slider]');
  if (slider) {
    const slides = $$('.hero-slide', slider);
    const dots = $$('.hero-dot', slider);
    const prevBtn = $('[data-slider-prev]', slider);
    const nextBtn = $('[data-slider-next]', slider);
    const status = $('[data-slider-status]', slider);
    const INTERVAL = 6500; // 6.5s per slide
    let index = 0;
    let timer = 0;
    let hovered = false;
    let focused = false;

    function syncA11y() {
      slides.forEach((s, i) => {
        const active = i === index;
        s.classList.toggle('is-active', active);
        s.setAttribute('aria-hidden', String(!active));
        if ('inert' in s) s.inert = !active;
      });
      dots.forEach((d, i) => {
        const active = i === index;
        d.classList.toggle('is-active', active);
        if (active) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
      });
    }

    function canAuto() { return !reduced.matches && !hovered && !focused && !document.hidden; }
    function stop() { clearInterval(timer); timer = 0; }
    function start() {
      if (timer || !canAuto()) return;
      timer = setInterval(() => { if (canAuto()) goTo(index + 1); }, INTERVAL);
    }
    function restart() { stop(); start(); }

    function goTo(next, announce = false) {
      const target = (next + slides.length) % slides.length;
      if (target === index) return;
      const previous = slides[index];
      previous.classList.remove('is-active');
      previous.classList.add('is-leaving');
      setTimeout(() => previous.classList.remove('is-leaving'), 650);
      index = target;
      slides[index].classList.remove('is-leaving');
      slides[index].classList.add('is-active');
      syncA11y();
      if (announce && status) {
        const name = $('.hs-kicker', slides[index])?.textContent || '';
        status.textContent = `Slide ${index + 1} of ${slides.length}${name ? ': ' + name : ''}`;
      }
      restart();
    }

    prevBtn?.addEventListener('click', () => goTo(index - 1, true));
    nextBtn?.addEventListener('click', () => goTo(index + 1, true));
    dots.forEach((dot, i) => dot.addEventListener('click', () => goTo(i, true)));

    // Pause on hover and keyboard focus; resume when both leave.
    slider.addEventListener('mouseenter', () => { hovered = true; stop(); });
    slider.addEventListener('mouseleave', () => { hovered = false; restart(); });
    slider.addEventListener('focusin', () => { focused = true; stop(); });
    slider.addEventListener('focusout', (e) => {
      if (!slider.contains(e.relatedTarget)) { focused = false; restart(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else restart(); });

    // Keyboard arrows when the slider has focus.
    slider.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1, true); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(index + 1, true); }
    });

    // Touch swipe.
    let startX = null, startY = null;
    slider.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; startX = t.clientX; startY = t.clientY;
    }, { passive: true });
    slider.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX; const dy = t.clientY - startY;
      startX = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) goTo(dx < 0 ? index + 1 : index - 1, true);
    }, { passive: true });

    // Reduced-motion setting changes stop/start autoplay without a reload.
    reduced.addEventListener?.('change', () => { stop(); restart(); });

    syncA11y();
    restart();
  }

  /* ---------- Scroll-linked: steps line, back-to-top ring ---------- */
  const stepsEls = $$('[data-steps]');
  const toTop = $('.to-top');
  const ring = $('.to-top .ring');
  const RING = 2 * Math.PI * 21;
  let scrollRaf = 0;
  function onScroll() {
    scrollRaf = 0;
    onScrollHeader();
    const vh = innerHeight;
    stepsEls.forEach((s) => {
      const r = s.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (vh * .75 - r.top) / (r.height + vh * .2)));
      s.style.setProperty('--progress', p.toFixed(3));
      const items = [...s.children];
      items.forEach((li, i) => li.classList.toggle('is-done', p >= (i / Math.max(1, items.length - 1)) * .98 - .001 && p > 0));
    });
    const max = document.documentElement.scrollHeight - vh;
    const prog = max > 0 ? scrollY / max : 0;
    if (ring) ring.style.strokeDashoffset = String(RING * (1 - prog));
    toTop?.classList.toggle('is-visible', scrollY > 600);
  }
  addEventListener('scroll', () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(onScroll); }, { passive: true });
  addEventListener('resize', onScroll);
  toTop?.addEventListener('click', () => { scrollTo({ top: 0, behavior: motionOn() ? 'smooth' : 'instant' }); $('.brand')?.focus({ preventScroll: true }); });

  /* ---------- Toast ---------- */
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); body.append(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2400);
  }

  /* Copy buttons */
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    const text = b.dataset.copy;
    try { await navigator.clipboard.writeText(text); toast(`Copied ${text}`); }
    catch { toast('Copy failed: please select the text instead'); }
  }));

  /* ---------- Work filter ---------- */
  const projectsWrap = $('[data-projects]');
  if (projectsWrap) {
    const cards = $$('.project', projectsWrap);
    const status = $('.filter-status');
    const labels = { all: 'all', websites: 'website', apps: 'portal & app', education: 'education' };
    $$('[data-filter]').forEach((btn) => btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      $$('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      let shownCount = 0;
      cards.forEach((card) => {
        const show = f === 'all' || card.dataset.cats.split(' ').includes(f);
        if (show) {
          shownCount++;
          if (card.hidden) { card.hidden = false; card.classList.add('is-hiding', 'is-in'); requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('is-hiding'))); }
        } else if (!card.hidden) {
          card.classList.add('is-hiding');
          setTimeout(() => { if (card.classList.contains('is-hiding')) card.hidden = true; }, motionOn() ? 250 : 0);
        }
      });
      status.textContent = f === 'all' ? `Showing all ${shownCount} projects` : `Showing ${shownCount} ${labels[f]} project${shownCount === 1 ? '' : 's'}`;
    }));
  }

  /* ---------- Contact: project brief builder ---------- */
  const brief = $('#brief');
  if (brief) {
    const NAMES = { website: 'A website', portal: 'A business portal', google: 'Google Business Profile', ads: 'Digital advertising', ai: 'An AI solution', unsure: 'Not sure yet' };
    const preview = $('#brief-preview-text');
    const note = $('.brief-note');
    const noteDefault = note.textContent;
    const progress = $('.brief-progress');
    const sets = $$('fieldset', brief);
    // Prefill from links such as /contact/?service=website or ?service=google,ads
    const pre = new URLSearchParams(location.search).get('service');
    if (pre) pre.split(',').forEach((v) => { const box = $(`input[name=service][value="${CSS.escape(v.trim())}"]`, brief); if (box) box.checked = true; });

    function compose() {
      const services = $$('input[name=service]:checked', brief).map((i) => NAMES[i.value]);
      const timeline = $('input[name=timeline]:checked', brief)?.value || '';
      const name = brief.elements.name.value.trim();
      const biz = brief.elements.business.value.trim();
      const msg = brief.elements.message.value.trim();
      const email = brief.elements.email.value.trim();
      const phone = brief.elements.phone.value.trim();
      const lines = ['Hi Michael, I’d like to discuss a project with DEV TINUADE.', ''];
      if (name) lines.push(`Name: ${name}`);
      if (biz) lines.push(`Business / project: ${biz}`);
      if (email) lines.push(`Email: ${email}`);
      if (phone) lines.push(`Phone: ${phone}`);
      if (services.length) lines.push(`I need: ${services.join(', ')}`);
      if (timeline) lines.push(`Timeline: ${timeline}`);
      if (msg) lines.push('', 'About the project:', msg);
      const done = [services.length > 0, !!timeline, !!(name || msg)];
      sets.forEach((s, i) => s.classList.toggle('is-done', done[i]));
      progress.style.setProperty('--p', done.filter(Boolean).length / 3);
      return { text: lines.join('\n'), services, name, biz, msg, email, phone, timeline };
    }
    const update = () => { preview.textContent = compose().text; };
    brief.addEventListener('input', update);
    brief.addEventListener('change', update);
    update();

    const say = (msg, kind = '') => {
      note.textContent = msg;
      note.classList.toggle('is-error', kind === 'error');
      note.classList.toggle('is-sent', kind === 'sent');
    };
    const complain = (msg, field) => {
      say(msg, 'error');
      brief.classList.remove('shake'); void brief.offsetWidth; brief.classList.add('shake');
      field?.focus();
    };

    // Sends the brief to the site's own mailbox (netlify/functions/enquiries.mjs),
    // which the private workspace collects from. The id makes a retry safe: it is stored once.
    let enquiryId = '';
    async function sendDirect(data, button) {
      const el = brief.elements;
      if (!data.name) return complain('Please add your name.', el.name);
      if (!data.email && !data.phone) return complain('Please add an email address or phone number so Michael can reply.', el.email);
      if (!el.email.checkValidity()) return complain('Please check your email address.', el.email);
      enquiryId ||= crypto.randomUUID();
      button.disabled = true;
      say('Sending…');
      try {
        const res = await fetch('/api/enquiries', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            id: enquiryId, name: data.name, business: data.biz, email: data.email, phone: data.phone,
            services: $$('input[name=service]:checked', brief).map((i) => i.value),
            timeline: data.timeline, message: data.msg, website_url: el.website_url.value, page: location.pathname,
          }),
          signal: AbortSignal.timeout(15000),
        });
        const out = await res.json().catch(() => ({}));
        if (res.status === 422) return complain(out.error, el[out.field]);
        if (res.status === 429) return complain('Too many attempts. Please wait a minute, or use WhatsApp or email instead.');
        if (res.status !== 201 || !out.ok) throw new Error('not accepted');
        enquiryId = '';
        brief.reset(); update();
        say('Thank you! Your enquiry has been sent. Michael will get back to you.', 'sent');
        toast('Enquiry sent');
      } catch {
        // Keep everything typed, and offer the routes that don't depend on our server.
        complain('I couldn’t send that just now. Your details are still here: please use WhatsApp or email instead.');
      } finally {
        button.disabled = false;
      }
    }

    brief.addEventListener('submit', (e) => {
      e.preventDefault();
      const via = e.submitter?.dataset.via || 'direct';
      const data = compose();
      if (!data.services.length && !data.msg) {
        complain('Pick at least one option or describe your project first.', $('input[name=service]', brief));
        return;
      }
      if (via === 'direct') { sendDirect(data, e.submitter || $('.brief-send', brief)); return; }
      say(noteDefault);
      const url = via === 'email'
        ? `mailto:tinuademichael@gmail.com?subject=${encodeURIComponent('Project enquiry — ' + (data.biz || data.name || 'DEV TINUADE'))}&body=${encodeURIComponent(data.text)}`
        : `https://wa.me/2349118064105?text=${encodeURIComponent(data.text)}`;
      if (via === 'email') location.href = url; else window.open(url, '_blank', 'noopener');
      toast(via === 'email' ? 'Opening your email app…' : 'Opening WhatsApp…');
    });
  }

  /* ---------- Boot ---------- */
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());
  syncMotion();
  onScroll();
  // Content reveals start on their own now that there is no intro screen.
  root.classList.add('is-ready');
})();
