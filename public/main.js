/* =====================================================
   Sri Balaji Industries – main.js v3
   ===================================================== */
document.documentElement.classList.add('js');

/* ── Year + years-of-experience (founded 2002) ─────── */
const thisYear = new Date().getFullYear();
const yearEl = document.getElementById('copyrightYear');
if (yearEl) yearEl.textContent = thisYear;
document.querySelectorAll('.js-years').forEach(el => {
  const years = thisYear - 2002;
  el.textContent = years;
  if (el.dataset.target) el.dataset.target = years;
});

/* ── Header: border/shadow once the page scrolls ───── */
const header = document.querySelector('.site-header');
if (header) {
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ── Mobile menu ───────────────────────────────────── */
const menuBtn = document.querySelector('.menu-toggle');
const nav = document.getElementById('site-nav');

function setMenu(open) {
  if (!menuBtn || !nav) return;
  nav.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}

if (menuBtn && nav) {
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !nav.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', e => { if (e.matches) setMenu(false); });
}

/* ── Active nav link while scrolling ───────────────── */
const navLinks = document.querySelectorAll('.site-nav ul a');
const sections = ['#home', ...[...navLinks].map(a => a.getAttribute('href'))]
  .map(sel => document.querySelector(sel)).filter(Boolean);

if ('IntersectionObserver' in window && sections.length) {
  const spy = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => spy.observe(s));
}

/* ── Reveal on scroll + counters ───────────────────── */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function animateCounter(el) {
  const target = parseInt(el.dataset.target, 10);
  if (!target || reduceMotion) return;
  const duration = 1600;
  const start = performance.now();
  const step = now => {
    const p = Math.min((now - start) / duration, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

if ('IntersectionObserver' in window) {
  const revealer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal').forEach(el => revealer.observe(el));

  const counterObs = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.querySelectorAll('.counter').forEach(animateCounter);
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.4 });
  const stats = document.querySelector('.stats');
  if (stats) counterObs.observe(stats);
} else {
  document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
}

/* ── Contact form ──────────────────────────────────── */
function showFieldError(fieldId, msg) {
  const input = document.getElementById(fieldId);
  const err = document.getElementById(fieldId + 'Error');
  if (err) { err.textContent = msg; err.style.display = msg ? 'block' : 'none'; }
  if (input) {
    if (msg) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', fieldId + 'Error'); }
    else input.removeAttribute('aria-invalid');
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

const contactForm = document.getElementById('contactForm');
const formStatus = document.getElementById('formStatus');

if (contactForm) {
  contactForm.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target;
    const submitBtn = document.getElementById('submitBtn');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoad = submitBtn.querySelector('.btn-loading');

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const subject = form.subject.value.trim();
    const message = form.message.value.trim();

    const errors = {
      name: name ? '' : 'Please enter your name.',
      email: isValidEmail(email) ? '' : 'Please enter a valid email address.',
      subject: subject ? '' : 'Please enter a subject.',
      message: message.length >= 10 ? '' : 'Please write a bit more detail (at least 10 characters).',
    };
    Object.entries(errors).forEach(([id, msg]) => showFieldError(id, msg));
    const firstBad = Object.keys(errors).find(k => errors[k]);
    if (firstBad) { document.getElementById(firstBad).focus(); return; }

    btnText.style.display = 'none';
    btnLoad.style.display = 'inline-flex';
    submitBtn.disabled = true;
    formStatus.hidden = true;
    formStatus.className = 'form-status';

    const payload = {
      name, email, subject, message,
      phone: form.phone.value.trim(),
      company: form.company.value.trim(),
      honeypot: form.honeypot.value,
    };

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = response.headers.get('content-type') || '';
      const result = contentType.includes('application/json')
        ? await response.json()
        : { error: 'The mail service returned an unexpected response. Please try again or contact us by phone.' };

      if (!response.ok) throw new Error(result.error || 'Failed to send message.');

      formStatus.textContent = result.message;
      formStatus.classList.add('form-status--success');
      form.reset();
    } catch (err) {
      formStatus.textContent = err.message || 'Something went wrong. Please call us or try again.';
      formStatus.classList.add('form-status--error');
    } finally {
      formStatus.hidden = false;
      formStatus.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      btnText.style.display = 'inline-flex';
      btnLoad.style.display = 'none';
      submitBtn.disabled = false;
    }
  });
}

/* ── 3D tilt on cards and photos (mouse/trackpad only) ── */
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

if (finePointer && !reduceMotion) {
  document.querySelectorAll('[data-tilt]').forEach(el => {
    const max = parseFloat(el.dataset.tilt) || 8;
    let frame = 0;

    el.classList.add('tilt');
    if (!el.querySelector('.tilt-glare')) {
      const glare = document.createElement('span');
      glare.className = 'tilt-glare';
      glare.setAttribute('aria-hidden', 'true');
      el.appendChild(glare);
    }

    el.addEventListener('pointerenter', () => el.classList.add('tilting'));
    el.addEventListener('pointermove', e => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--rx', ((0.5 - py) * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--ry', ((px - 0.5) * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
    });
    el.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      el.classList.remove('tilting');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    });
  });
}

// ── Ticker: auto-scrolls, and can be dragged or swiped by hand ──
(() => {
  const marquee = document.querySelector('.marquee');
  const track = marquee && marquee.querySelector('.marquee-track');
  if (!track) return;
  marquee.classList.add('marquee--js');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let half = track.scrollWidth / 2;
  let x = 0, vel = 0, last = performance.now();
  let moved = false, mouse = false, dragging = false, startX = 0, startY = 0, lastX = 0, lastT = 0, decided = false, horizontal = false;
  const autoSpeed = () => (reduced ? 0 : half / 48); // px per second, same pace as before

  const wrap = () => { if (half > 0) { x %= half; if (x > 0) x -= half; } };

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!dragging) {
      // momentum fades back into the gentle auto-scroll
      vel += (-autoSpeed() - vel) * Math.min(1, dt * 2.5);
      x += vel * dt;
    }
    wrap();
    track.style.transform = `translate3d(${x}px,0,0)`;
    requestAnimationFrame(frame);
  }
  vel = -autoSpeed();
  requestAnimationFrame(frame);
  addEventListener('resize', () => { half = track.scrollWidth / 2; });
  document.fonts && document.fonts.ready.then(() => { half = track.scrollWidth / 2; });

  marquee.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true; decided = false; horizontal = false; moved = false; mouse = e.pointerType === 'mouse';
    startX = lastX = e.clientX; startY = e.clientY; lastT = performance.now(); vel = 0;
  });
  marquee.addEventListener('pointermove', e => {
    if (!dragging) return;
    if (!decided) {
      const dx = Math.abs(e.clientX - startX), dy = Math.abs(e.clientY - startY);
      if (dx < 6 && dy < 6) return;
      decided = true; horizontal = mouse || dx > dy; moved = true;
      if (!horizontal) { dragging = false; return; } // vertical swipe: let the page scroll
      try { marquee.setPointerCapture(e.pointerId); } catch (_) {}
      marquee.classList.add('is-dragging');
    }
    const now = performance.now(), d = e.clientX - lastX;
    x += d;
    vel = d / Math.max(0.008, (now - lastT) / 1000);
    lastX = e.clientX; lastT = now;
  });
  const end = () => {
    if (!dragging) return;
    dragging = false; marquee.classList.remove('is-dragging');
    if (performance.now() - lastT > 80) vel = 0; // finger stopped before lifting
    vel = Math.max(-2500, Math.min(2500, vel));
  };
  marquee.addEventListener('pointerup', end);
  // a tap opens the product; a drag only moves the ticker
  marquee.addEventListener('click', e => {
    e.preventDefault();
    if (moved) { moved = false; return; }
    const link = e.target.closest('a[href^="#"]');
    const target = link && document.querySelector(link.hash);
    if (!target) return;
    target.classList.add('in'); // show it now; ignore its fade-in offset when measuring
    const shift = new DOMMatrix(getComputedStyle(target).transform).m42 || 0;
    const header = document.querySelector('.site-header');
    const y = target.getBoundingClientRect().top + window.scrollY - shift - (header ? header.offsetHeight : 0) - 12;
    window.scrollTo({ top: Math.max(0, y), behavior: reduced ? 'auto' : 'smooth' });
    history.replaceState(null, '', link.hash);
  }, true);
  marquee.addEventListener('pointercancel', end);
})();

// ── Mobile bar: match the colour of the section behind it ──
(() => {
  const bar = document.querySelector('.mobile-bar');
  if (!bar) return;
  const zones = [
    ['.story', 'dark'], ['.supply', 'dark'], ['.cta-inner', 'gold'], ['.marquee', 'dark'], ['.site-footer', 'dark'],
  ].map(([sel, tone]) => [document.querySelector(sel), tone]).filter(([el]) => el);
  let ticking = false;
  function update() {
    ticking = false;
    if (getComputedStyle(bar).display === 'none') return;
    const y = window.innerHeight - bar.offsetHeight / 2;
    let tone = 'light';
    for (const [el, t] of zones) {
      const r = el.getBoundingClientRect();
      if (r.top <= y && r.bottom >= y) { tone = t; break; }
    }
    if (bar.dataset.tone !== tone) bar.dataset.tone = tone;
  }
  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', req);
  update();
})();
