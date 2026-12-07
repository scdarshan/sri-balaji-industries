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
