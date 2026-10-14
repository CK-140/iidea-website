/**
 * site.js — iIDEA Master Enhancement Script
 * Layers progressive enhancements on top of the existing GSAP/Barba stack.
 * All features degrade gracefully — nothing here breaks the core experience.
 *
 * Features:
 *  1. JS-ready flag (enables CSS animations, disables fallback visibility rules)
 *  2. Scroll progress bar
 *  3. Scroll-to-top button
 *  4. IntersectionObserver scroll reveals ([data-reveal], [data-reveal-stagger])
 *  5. Animated stat counters (data-target attribute)
 *  6. Form UX: char counter, phone formatting, captcha generation
 *  7. Smooth anchor links
 *  8. Lazy image reveal
 */

(function () {
  'use strict';

  /* ── 1. JS-READY FLAG ───────────────────────────────────────────────────
   * Mark document.body with .js-ready BEFORE any GSAP fromTo() runs.
   * This lets CSS show content by default, then GSAP takes over smoothly.
   * We add it synchronously so there's no layout flash.
   */
  document.body.classList.add('js-ready');

  /* ── Mark loader as GSAP-controlled (disables CSS-only auto-dismiss) ── */
  function markLoaderControlled() {
    const loader = document.getElementById('site-loader');
    if (loader) loader.classList.add('gsap-controlled');
  }
  // Try immediately, also on DOMContentLoaded (loader is injected there)
  markLoaderControlled();
  document.addEventListener('DOMContentLoaded', markLoaderControlled);

  /* ── 2. SCROLL PROGRESS BAR ─────────────────────────────────────────── */
  function initScrollProgress() {
    const bar = document.createElement('div');
    bar.id = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.prepend(bar);

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const scrolled = window.scrollY;
        const total    = document.documentElement.scrollHeight - window.innerHeight;
        const pct      = total > 0 ? (scrolled / total) * 100 : 0;
        bar.style.transform = 'scaleX(' + (pct / 100).toFixed(4) + ')';
        ticking = false;
      });
    }, { passive: true });
  }

  /* ── 3. SCROLL-TO-TOP BUTTON ────────────────────────────────────────── */
  function initScrollToTop() {
    const btn = document.createElement('button');
    btn.id = 'scroll-top-btn';
    btn.setAttribute('aria-label', 'Scroll to top');
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
           stroke="currentColor" stroke-width="2.5"
           stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="18 15 12 9 6 15"></polyline>
      </svg>`;
    document.body.appendChild(btn);

    let visible = false;
    const THRESHOLD = 400;

    window.addEventListener('scroll', () => {
      const shouldShow = window.scrollY > THRESHOLD;
      if (shouldShow !== visible) {
        visible = shouldShow;
        btn.classList.toggle('visible', visible);
      }
    }, { passive: true });

    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ── 4. INTERSECTION OBSERVER — SCROLL REVEALS ──────────────────────── */
  function initScrollReveals(root) {
    const container = root || document;

    /* Respect prefers-reduced-motion */
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      container.querySelectorAll('[data-reveal], [data-reveal-stagger]').forEach(el => {
        el.classList.add('is-visible');
      });
      return;
    }

    const options = { threshold: 0.1, rootMargin: '0px 0px -48px 0px' };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, options);

    container.querySelectorAll('[data-reveal], [data-reveal-stagger]').forEach(el => {
      observer.observe(el);
    });
  }

  /* ── 5. ANIMATED STAT COUNTERS ──────────────────────────────────────── */
  function initCounters(root) {
    const container = root || document;

    // Support both .stat-number (contact/about) and .prog-stat-num (programs)
    const counters = container.querySelectorAll(
      '[data-target].stat-number, [data-target].prog-stat-num, .stat-number[data-target]'
    );

    if (!counters.length) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);

        const el     = entry.target;
        const target = parseInt(el.dataset.target, 10) || 0;
        const suffix = el.nextElementSibling?.classList.contains('stat-suffix') ||
                       el.nextElementSibling?.classList.contains('prog-stat-suffix')
                         ? '' : '';

        if (prefersReduced) {
          el.textContent = target;
          return;
        }

        const duration = 1800;
        const start    = performance.now();
        const from     = 0;

        function step(now) {
          const elapsed  = Math.min(now - start, duration);
          const progress = elapsed / duration;
          // Ease out quart
          const eased    = 1 - Math.pow(1 - progress, 4);
          const current  = Math.round(from + (target - from) * eased);
          el.textContent = current;
          if (elapsed < duration) requestAnimationFrame(step);
          else el.textContent = target;
        }

        requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });

    counters.forEach(el => observer.observe(el));
  }

  /* ── 6. CONTACT FORM UX ─────────────────────────────────────────────── */
  function initContactForm(root) {
    const container = root || document;
    const form      = container.querySelector('#contact-form');
    if (!form) return;

    /* Honeypot spam field — should always be empty */
    const honeypot = container.querySelector('#cf-website');

    /* Phone number auto-format (Indian style: +91 XXXXX XXXXX) */
    const phoneInput = container.querySelector('#cf-phone');
    if (phoneInput) {
      phoneInput.addEventListener('input', () => {
        let digits = phoneInput.value.replace(/\D/g, '').slice(0, 10);
        if (digits.length > 5) {
          digits = digits.slice(0, 5) + ' ' + digits.slice(5);
        }
        phoneInput.value = digits;
      });
    }

    /* Textarea character counter */
    const textarea = container.querySelector('#cf-message');
    if (textarea) {
      const MAX = 500;
      const counter = document.createElement('span');
      counter.className = 'char-counter';
      counter.style.cssText = `
        display: block;
        text-align: right;
        font-size: 0.72rem;
        color: var(--text-muted);
        margin-top: 4px;
        font-family: var(--font-body);
      `;
      counter.textContent = `0 / ${MAX}`;
      textarea.parentNode.appendChild(counter);

      textarea.addEventListener('input', () => {
        const len = textarea.value.length;
        counter.textContent = `${len} / ${MAX}`;
        counter.style.color = len > MAX * 0.9 ? 'var(--error)' : 'var(--text-muted)';
        if (len > MAX) textarea.value = textarea.value.slice(0, MAX);
      });
    }

    /* Form submission with validation */
    const submitBtn = container.querySelector('#submit-btn');
    const successEl = container.querySelector('#form-success');

    function showError(fieldId, msg) {
      const errEl = container.querySelector(`#err-${fieldId}`);
      if (errEl) {
        errEl.textContent = msg;
        errEl.style.display = 'block';
      }
    }

    function clearErrors() {
      container.querySelectorAll('.field-error').forEach(el => {
        el.textContent = '';
        el.style.display = '';
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearErrors();

      let valid = true;

      const name  = container.querySelector('#cf-name')?.value.trim();
      const email = container.querySelector('#cf-email')?.value.trim();
      const interest = container.querySelector('#cf-interest')?.value;
      const message  = container.querySelector('#cf-message')?.value.trim();
      if (!name || name.length < 2) {
        showError('name', 'Please enter your full name.');
        valid = false;
      }

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showError('email', 'Please enter a valid email address.');
        valid = false;
      }

      if (!interest) {
        showError('interest', 'Please select an area of interest.');
        valid = false;
      }

      if (!message || message.length < 10) {
        showError('message', 'Please write at least 10 characters.');
        valid = false;
      }

      /* Honeypot check — bots fill hidden fields, humans don't */
      if (honeypot && honeypot.value !== '') {
        /* Silently reject spam — don't alert the bot */
        return;
      }

      if (!valid) return;

      setStatus('');
      if (submitBtn) {
        submitBtn.disabled = true;
        const btnSpan = submitBtn.querySelector('span');
        if (btnSpan) btnSpan.textContent = 'SENDING...';
      }

      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: new FormData(form)
      })
        .then(res => res.json())
        .then(response => {
            if (response.success) {
                form.reset();
                if (submitBtn) {
                    submitBtn.disabled = false;
                    const btnSpan = submitBtn.querySelector('span');
                    if (btnSpan) btnSpan.textContent = 'SEND MESSAGE';
                }
                showThankyouModal();
            } else {
                setStatus(response.message || 'The message could not be sent. Please try again.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    const btnSpan = submitBtn.querySelector('span');
                    if (btnSpan) btnSpan.textContent = 'SEND MESSAGE';
                }
            }
        })
        .catch(err => {
            console.error('Submission error:', err);
            setStatus('We could not send your message. Check your connection and try again.');
            if (submitBtn) {
                submitBtn.disabled = false;
                const btnSpan = submitBtn.querySelector('span');
                if (btnSpan) btnSpan.textContent = 'SEND MESSAGE';
            }
        });
    });

    function setStatus(msg) {
      const el = container.querySelector('#cf-status');
      if (el) el.textContent = msg;
    }

    function showThankyouModal() {
      const overlay = container.querySelector('#cf-thankyou-overlay');
      if (!overlay) return;

      const panel    = overlay.querySelector('.cf-thankyou-panel');
      const tag      = overlay.querySelector('.cf-ty-tag');
      const heading  = overlay.querySelector('.cf-ty-heading');
      const sub      = overlay.querySelector('.cf-ty-sub');
      const dots     = overlay.querySelectorAll('.cf-ty-dots span');
      const closeBtn = overlay.querySelector('.cf-ty-close');
      const circle   = overlay.querySelector('.cf-ty-circle');
      const tick     = overlay.querySelector('.cf-ty-tick');

      const circleLen = 2 * Math.PI * 34;
      const tickLen   = 52;

      gsap.set(overlay, { autoAlpha: 0 });
      gsap.set(panel,   { scale: 0.82, autoAlpha: 0, y: 24 });
      gsap.set([tag, heading, sub, closeBtn], { autoAlpha: 0, y: 14 });
      if (dots.length) gsap.set(dots, { autoAlpha: 0, scale: 0 });
      gsap.set(circle,  { strokeDasharray: circleLen, strokeDashoffset: circleLen });
      gsap.set(tick,    { strokeDasharray: tickLen,   strokeDashoffset: tickLen });

      overlay.classList.add('is-visible');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      const tyTl = gsap.timeline()
        .to(overlay,  { autoAlpha: 1, duration: 0.35, ease: 'power2.out' })
        .to(panel,    { scale: 1, autoAlpha: 1, y: 0, duration: 0.45, ease: 'back.out(1.4)' }, '-=0.15')
        .to(circle,   { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' }, '-=0.2')
        .to(tick,     { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out' }, '-=0.25')
        .to(tag,      { autoAlpha: 1, y: 0, duration: 0.3,  ease: 'power2.out' }, '-=0.1')
        .to(heading,  { autoAlpha: 1, y: 0, duration: 0.4,  ease: 'power2.out' }, '-=0.2')
        .to(sub,      { autoAlpha: 1, y: 0, duration: 0.3,  ease: 'power2.out' }, '-=0.15');
      if (dots.length) tyTl.to(dots, { autoAlpha: 1, scale: 1, duration: 0.3, stagger: 0.08, ease: 'back.out(2)' }, '-=0.1');
      tyTl.to(closeBtn, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' }, '-=0.05');

      function closeModal() {
        document.body.style.overflow = '';
        overlay.classList.remove('is-visible');
        overlay.setAttribute('aria-hidden', 'true');
        gsap.to(overlay, { autoAlpha: 0, duration: 0.25, ease: 'power2.in' });
      }

      closeBtn.addEventListener('click', closeModal, { once: true });
      overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); }, { once: true });

      if (!window.__cleanupRegistry) window.__cleanupRegistry = [];
      window.__cleanupRegistry.push(() => { document.body.style.overflow = ''; });
    }
  }

  /* ── 7. SMOOTH ANCHOR LINKS ─────────────────────────────────────────── */
  function initSmoothAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach(link => {
      link.addEventListener('click', (e) => {
        const id  = link.getAttribute('href').slice(1);
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ── 8. LAZY IMAGE REVEAL ───────────────────────────────────────────── */
  function initLazyImages(root) {
    const container = root || document;
    const images    = container.querySelectorAll('img[loading="lazy"]');
    if (!images.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.complete) {
            img.classList.add('is-loaded');
          } else {
            img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
          }
          observer.unobserve(img);
        }
      });
    }, { rootMargin: '200px' });

    images.forEach(img => observer.observe(img));
  }

  /* ── 9. HEADER SHRINK ON SCROLL ─────────────────────────────────────── */
  function initHeaderShrink() {
    const header = document.querySelector('.site-header');
    if (!header) return;

    let lastY = 0;
    let ticking = false;

    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        // Hide header when scrolling down fast, show when scrolling up
        if (y > lastY + 8 && y > 120) {
          header.style.transform = 'translateY(-100%)';
          header.style.transition = 'transform 0.35s ease';
        } else if (y < lastY - 4) {
          header.style.transform = 'translateY(0)';
        }
        lastY = y;
        ticking = false;
      });
    }, { passive: true });
  }

  /* ── INIT ON DOM READY ──────────────────────────────────────────────── */
  function init(root) {
    initScrollReveals(root);
    initCounters(root);
    initContactForm(root);
    initLazyImages(root);
    if (!root) {
      // These only need to run once globally
      initScrollProgress();
      initScrollToTop();
      initSmoothAnchors();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init());
  } else {
    init();
  }

  /* ── BARBA.JS INTEGRATION ───────────────────────────────────────────── */
  // Re-run per-page inits after Barba page transitions
  document.addEventListener('barba:after', (e) => {
    const container = e.detail?.next?.container ||
                      document.querySelector('[data-barba="container"]');
    if (container) {
      initScrollReveals(container);
      initCounters(container);
      initContactForm(container);
      initLazyImages(container);
      initSmoothAnchors();
    }
  });

})();
