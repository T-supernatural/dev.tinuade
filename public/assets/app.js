/* DEV TINUADE — site behaviour.
   Sections: preferences · sound · loader · header & menu · reveals · interactions · page features.
   Every effect degrades gracefully: without JS the content is fully visible, and
   reduced-motion or a user pause turns animation off site-wide. */
(() => {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- Motion preference ---------- */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = store.get('dt-motion') === 'paused';
  const motionOn = () => !reduced.matches && !userPaused;
  const motionListeners = [];
  function syncMotion() {
    const off = !motionOn();
    root.classList.toggle('motion-off', off);
    $$('[data-motion-toggle]').forEach((b) => {
      b.disabled = reduced.matches;
      b.setAttribute('aria-pressed', String(off));
      b.textContent = reduced.matches ? 'Reduced motion on' : off ? 'Resume motion' : 'Pause motion';
    });
    motionListeners.forEach((fn) => fn(!off));
  }
  $$('[data-motion-toggle]').forEach((b) => b.addEventListener('click', () => {
    userPaused = !userPaused;
    store.set('dt-motion', userPaused ? 'paused' : 'on');
    syncMotion();
    sound.tick();
  }));
  reduced.addEventListener?.('change', syncMotion);

  /* ---------- Sound (Web Audio, synthesised: no files to download) ---------- */
  const sound = {
    on: store.get('dt-sound') === 'on',
    ctx: null, master: null, pad: null,
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = .5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, at, dur, type = 'sine', gain = .08) {
      const c = this.ctx; const o = c.createOscillator(); const g = c.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(gain, at + .02);
      g.gain.exponentialRampToValueAtTime(.0001, at + dur);
      o.connect(g).connect(this.master); o.start(at); o.stop(at + dur + .05);
    },
    tick() {
      if (!this.on || !this.ensure()) return;
      this.tone(1320, this.ctx.currentTime, .06, 'sine', .025);
    },
    startPad() {
      if (!this.on || !this.ensure() || this.pad) return;
      const c = this.ctx; const now = c.currentTime;
      const out = c.createGain(); const lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, now); lp.frequency.linearRampToValueAtTime(1400, now + 3.5);
      out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(.06, now + 1.4);
      lp.connect(out).connect(this.master);
      const oscs = [110, 164.81, 220.5, 329.63].map((f, i) => {
        const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i - 1.5) * 6;
        o.connect(lp); o.start(now); return o;
      });
      this.pad = { out, oscs };
    },
    stopPad() {
      if (!this.pad || !this.ctx) return;
      const { out, oscs } = this.pad; const now = this.ctx.currentTime;
      out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.linearRampToValueAtTime(0, now + .8);
      oscs.forEach((o) => o.stop(now + .9));
      this.pad = null;
    },
    chime() {
      if (!this.on || !this.ensure()) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone(f, t + i * .09, 1.6, 'sine', .07);
        this.tone(f * 2, t + i * .09, .5, 'triangle', .015);
      });
    },
    whoosh() {
      if (!this.on || !this.ensure()) return;
      const c = this.ctx; const len = c.sampleRate * .7; const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(); const bp = c.createBiquadFilter(); const g = c.createGain(); const t = c.currentTime;
      bp.type = 'bandpass'; bp.Q.value = .8; bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(3000, t + .6);
      g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .7);
      src.buffer = buf; src.connect(bp).connect(g).connect(this.master); src.start(t);
    },
  };
  function syncSound() {
    $$('[data-sound-toggle]').forEach((b) => {
      b.setAttribute('aria-pressed', String(sound.on));
      b.classList.toggle('sound-on', sound.on);
      const label = $('[data-sound-label]', b);
      if (label) label.textContent = sound.on ? 'Sound on' : 'Sound off';
    });
  }
  $$('[data-sound-toggle]').forEach((b) => b.addEventListener('click', () => {
    sound.on = !sound.on;
    store.set('dt-sound', sound.on ? 'on' : 'off');
    syncSound();
    if (sound.on) {
      sound.ensure(); sound.tick();
      if (root.classList.contains('intro-pending') && !loaderState.finishing) sound.startPad();
    } else sound.stopPad();
  }));

  /* ---------- Multimedia loader ---------- */
  const loader = $('#loader');
  const loaderState = { run: 0, finishing: false };
  const ready = () => root.classList.add('is-ready');

  function particleField(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return { stop() {}, converge() {} };
    let w, h, dpr, raf, pts = [], pull = 0;
    function size() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(110, (w * h) / 14000));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .5, vy: (Math.random() - .5) * .5, r: Math.random() * 1.6 + .6 }));
    }
    size();
    addEventListener('resize', size);
    const link = 130;
    function frame() {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      for (const p of pts) {
        if (pull) { p.vx += (cx - p.x) * .0009 * pull; p.vy += (cy - p.y) * .0009 * pull; p.vx *= .94; p.vy *= .94; }
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
      }
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j]; const dx = a.x - b.x, dy = a.y - b.y; const d = dx * dx + dy * dy;
          if (d < link * link) {
            ctx.strokeStyle = `rgba(116,167,255,${(1 - Math.sqrt(d) / link) * .35})`;
            ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(214,228,255,.85)';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return {
      converge() { pull = 1; },
      stop() { cancelAnimationFrame(raf); removeEventListener('resize', size); ctx.clearRect(0, 0, w, h); },
    };
  }

  // Real loading signals: fonts, window load and the logo image.
  function loadTasks() {
    const tasks = [
      document.fonts?.ready ?? Promise.resolve(),
      document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true })),
      ...$$('img', loader).map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())),
    ];
    const state = { done: 0, total: tasks.length };
    tasks.forEach((t) => t.then(() => { state.done++; }));
    return state;
  }

  function runLoader({ explicit = false } = {}) {
    if (!loader) { ready(); return; }
    const run = ++loaderState.run;
    loaderState.finishing = false;
    const calm = !motionOn() && !explicit;
    root.classList.add('intro-pending');
    root.classList.remove('intro-seen', 'is-ready');
    loader.className = 'loader' + (calm ? ' is-calm' : '');
    const outside = [$('.site-header'), $('main'), $('.site-footer'), $('.to-top')].filter(Boolean);
    outside.forEach((el) => { el.inert = true; });
    const count = $('.loader-count b', loader), bar = $('.loader-track span', loader), track = $('.loader-track', loader), phaseEl = $('.loader-phase', loader), skip = $('.loader-skip', loader);
    const field = calm ? null : particleField($('.loader-canvas', loader));
    const tasks = loadTasks();
    const minTime = calm ? 900 : 3600;
    const maxTime = calm ? 4000 : 8000;
    const phases = ['Shaping the idea', 'Designing the experience', 'Bringing it to life', 'Your next chapter is ready'];
    let shown = 0, lastPhase = -1, raf;
    const start = performance.now();
    skip.focus({ preventScroll: true });
    if (explicit) scrollTo({ top: 0, behavior: 'instant' });

    const timers = [];
    if (!calm) {
      requestAnimationFrame(() => loader.classList.add('act-1'));
      sound.startPad();
      timers.push(setTimeout(() => { field?.converge(); }, 1100));
      timers.push(setTimeout(() => { loader.classList.add('act-2'); sound.whoosh(); }, 1750));
    }

    function tick(now) {
      if (run !== loaderState.run) return;
      const elapsed = now - start;
      const timeP = Math.min(1, elapsed / minTime);
      const loadP = tasks.done / tasks.total;
      // Never run ahead of real loading, but don't hang forever on a slow asset.
      const target = elapsed > maxTime ? 1 : Math.min(timeP, .35 + loadP * .65);
      shown += (target - shown) * .12;
      if (target === 1 && shown > .995) shown = 1;
      const pct = Math.round(shown * 100);
      count.textContent = String(pct).padStart(3, '0');
      bar.style.transform = `scaleX(${shown})`;
      track.setAttribute('aria-valuenow', String(pct));
      const ph = shown >= 1 ? 3 : shown < .3 ? 0 : shown < .7 ? 1 : 2;
      if (ph !== lastPhase) { phaseEl.textContent = phases[ph]; lastPhase = ph; }
      if (shown >= 1) { finish(); return; }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    function finish() {
      if (run !== loaderState.run || loaderState.finishing) return;
      loaderState.finishing = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      count.textContent = '100'; bar.style.transform = 'scaleX(1)';
      phaseEl.textContent = phases[3];
      loader.classList.add('act-1', 'act-2');
      sound.chime(); sound.stopPad();
      const hold = calm ? 150 : 450;
      setTimeout(() => {
        if (run !== loaderState.run) return;
        loader.classList.add('exit-in');
        setTimeout(() => {
          if (run !== loaderState.run) return;
          loader.classList.add('exit-out');
          outside.forEach((el) => { el.inert = false; });
          ready();
          field?.stop();
          setTimeout(() => {
            if (run !== loaderState.run) return;
            root.classList.remove('intro-pending');
            root.classList.add('intro-seen');
            loader.className = 'loader';
            try { sessionStorage.setItem('dt-intro-seen', '1'); } catch { /* ignore */ }
            if (explicit) $('[data-replay]')?.focus({ preventScroll: true });
            document.removeEventListener('keydown', keys);
          }, calm ? 400 : 1000);
        }, calm ? 0 : 600);
      }, hold);
    }
    loaderState.skip = () => {
      // Skipping jumps straight to the exit, regardless of load progress.
      shown = 1; finish();
    };
    function keys(e) {
      if (e.key === 'Escape') { e.preventDefault(); loaderState.skip(); }
      if (e.key === 'Tab') {
        const f = $$('button', loader); const i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    }
    if (loaderState.keys) document.removeEventListener('keydown', loaderState.keys);
    loaderState.keys = keys;
    document.addEventListener('keydown', keys);
  }
  $('.loader-skip')?.addEventListener('click', () => loaderState.skip?.());
  $$('[data-replay]').forEach((b) => b.addEventListener('click', () => runLoader({ explicit: true })));

  /* ---------- Header: scroll state, hide on scroll down, nav indicator ---------- */
  const header = $('[data-header]');
  let lastY = scrollY;
  function onScrollHeader() {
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
    if (open) { header.classList.remove('is-hidden'); setTimeout(() => $('a', menu)?.focus({ preventScroll: true }), 300); }
    sound.tick();
  }
  if (menu) menu.inert = true;
  menuBtn?.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); } });
  $$('a', menu || document.createElement('div')).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  matchMedia('(min-width: 901px)').addEventListener?.('change', (e) => { if (e.matches && body.classList.contains('menu-open')) setMenu(false); });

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

  // Stagger siblings that reveal together.
  $$('[data-reveal]').forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.hasAttribute('data-reveal'));
    const idx = sibs.indexOf(el);
    if (idx > 0) el.style.setProperty('--delay', Math.min(idx * .08, .4) + 's');
  });

  const revealTargets = $$('[data-reveal], [data-split]');
  let revealObserver;
  function setupReveals(on) {
    revealObserver?.disconnect();
    if (!on || !('IntersectionObserver' in window)) { revealTargets.forEach((el) => el.classList.add('is-in')); return; }
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); revealObserver.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    revealTargets.forEach((el) => { if (!el.classList.contains('is-in')) revealObserver.observe(el); });
  }
  motionListeners.push(setupReveals);
  // Keyboard users must never tab into invisible content.
  document.addEventListener('focusin', (e) => { e.target.closest?.('[data-reveal]')?.classList.add('is-in'); });

  /* Counters */
  const counters = $$('[data-count]');
  if ('IntersectionObserver' in window) {
    const co = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      co.unobserve(en.target);
      if (!motionOn()) return;
      const el = en.target; const end = +el.dataset.count; const t0 = performance.now() + (root.classList.contains('is-ready') ? 0 : 600);
      const step = (now) => {
        const p = Math.max(0, Math.min(1, (now - t0) / 1400));
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      el.textContent = '0';
      requestAnimationFrame(step);
    }), { threshold: .6 });
    counters.forEach((c) => co.observe(c));
  }

  /* Hero rotator */
  const rotWords = $$('.rot-word');
  let rotTimer;
  function setupRotator(on) {
    clearInterval(rotTimer);
    if (!on || rotWords.length < 2) return;
    let i = rotWords.findIndex((w) => w.classList.contains('is-active'));
    rotTimer = setInterval(() => {
      if (document.hidden) return;
      const cur = rotWords[i]; i = (i + 1) % rotWords.length; const nxt = rotWords[i];
      cur.classList.remove('is-active'); cur.classList.add('is-leaving');
      nxt.classList.remove('is-leaving'); nxt.classList.add('is-active');
      setTimeout(() => cur.classList.remove('is-leaving'), 900);
    }, 2600);
  }
  motionListeners.push(setupRotator);

  /* ---------- Pointer interactions (fine pointers only) ---------- */
  function pointerFx() {
    // Tilt: sets --px/--py (-0.5..0.5) which CSS turns into rotation and parallax.
    $$('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        if (!motionOn()) return;
        const r = el.getBoundingClientRect();
        el.classList.add('is-tilting');
        el.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5).toFixed(3));
        el.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5).toFixed(3));
      });
      el.addEventListener('pointerleave', () => { el.classList.remove('is-tilting'); el.style.setProperty('--px', 0); el.style.setProperty('--py', 0); });
    });
    // Spotlight follows the cursor inside cards.
    $$('[data-spotlight]').forEach((el) => el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', e.clientX - r.left + 'px');
      el.style.setProperty('--my', e.clientY - r.top + 'px');
    }));
    // Magnetic buttons drift toward the pointer.
    $$('[data-magnetic]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        if (!motionOn()) return;
        const r = el.getBoundingClientRect();
        el.style.translate = `${(e.clientX - r.left - r.width / 2) * .22}px ${(e.clientY - r.top - r.height / 2) * .3}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = ''; });
    });
    // Cursor follower with contextual label.
    const cursor = document.createElement('div');
    cursor.className = 'cursor'; cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = '<span class="cursor-label"></span>';
    body.append(cursor);
    const label = $('.cursor-label', cursor);
    let x = -100, y = -100, cx = -100, cy = -100, raf = 0;
    const loop = () => {
      cx += (x - cx) * .2; cy += (y - cy) * .2;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > .1 ? requestAnimationFrame(loop) : 0;
    };
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !motionOn()) { cursor.classList.remove('is-on'); return; }
      x = e.clientX; y = e.clientY;
      cursor.classList.add('is-on');
      if (!raf) raf = requestAnimationFrame(loop);
      const t = e.target.closest?.('a, button, label, [data-cursor]');
      const lab = t?.closest('[data-cursor]')?.dataset.cursor;
      cursor.classList.toggle('has-label', !!lab);
      cursor.classList.toggle('is-link', !!t && !lab);
      if (lab) label.textContent = lab;
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
  }
  if (finePointer.matches) pointerFx();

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
    try { await navigator.clipboard.writeText(text); toast(`Copied ${text}`); sound.tick(); }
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
      sound.tick();
      let shownCount = 0;
      cards.forEach((card) => {
        const show = f === 'all' || card.dataset.cats.split(' ').includes(f);
        if (show) {
          shownCount++;
          if (card.hidden) { card.hidden = false; card.classList.add('is-hiding', 'is-in'); requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('is-hiding'))); }
        } else if (!card.hidden) {
          card.classList.add('is-hiding');
          setTimeout(() => { if (card.classList.contains('is-hiding')) card.hidden = true; }, motionOn() ? 350 : 0);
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
    brief.addEventListener('change', (e) => { update(); if (e.target.matches('input[type=checkbox], input[type=radio]')) sound.tick(); });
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
            timeline: data.timeline, message: data.msg, website_url: el.website_url.value,
          }),
          signal: AbortSignal.timeout(15000),
        });
        const out = await res.json().catch(() => ({}));
        if (res.status === 422) return complain(out.error, el[out.field]);
        if (res.status === 429) return complain('Too many attempts. Please wait a minute, or use WhatsApp or email below.');
        if (res.status !== 201 || !out.ok) throw new Error('not accepted');
        enquiryId = '';
        brief.reset(); update();
        say('Thank you! Your enquiry has been sent. Michael will get back to you.', 'sent');
        sound.chime(); toast('Enquiry sent');
      } catch {
        // Keep everything typed, and offer the routes that don't depend on our server.
        complain('We couldn’t send that just now. Your details are still here: please use WhatsApp or email instead.');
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
      sound.chime();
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
  syncSound();
  syncMotion();
  onScroll();
  if (root.classList.contains('intro-pending')) runLoader();
  else ready();
})();
