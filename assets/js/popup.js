/* ============================================================
   iIDEA — Apply Now Popup
   popup.js  ·  Fully self-contained
   ============================================================ */

(function () {
  'use strict';

  /* ── Faculty Data ────────────────────────────────────────── */
  const FACULTY = [
    { role: 'Programming', name: 'Arnav Sanghavi', title: 'Technical Designer / Programmer', studio: 'Coalition Studios', game: 'Gears of War Series' },
    { role: 'Design', name: 'William Gauthier', title: 'Game Designer', studio: 'Gameloft', game: 'Ketchapp · Gameloft Titles' },
    { role: 'Programming', name: 'Abhishek Sagi', title: 'Technical Director', studio: 'Hangar 13', game: 'Mafia Series' },
    { role: 'Design', name: 'Alexandre Ultré', title: 'Founder / Designer / Producer', studio: 'Nereus Games', game: 'Original IP' },
    { role: 'Art', name: 'Maahi Likhari', title: 'Sr. Technical Artist', studio: '2K Interactive', game: 'Hogwarts Legacy · Halo Infinite · Skate' },
    { role: 'Design', name: 'Jonathan Beaulieu', title: 'Cinematic Designer', studio: 'EA Sports', game: 'FIFA' },
    { role: 'Programming', name: 'Yashmanyu Bharij', title: 'Technical Artist', studio: 'Raven Software', game: 'COD: Black Ops 6' },
    { role: 'Art', name: 'Seigris Park', title: 'UI / Concept Artist', studio: '2K Interactive', game: 'Star Wars Zero Company' },
    { role: 'Art', name: 'Nikhil Kedige', title: 'Environment Art Lead', studio: 'Playground Games', game: 'Forza' },
  ];

  function buildFacultyCards() {
    return FACULTY.map((f, i) => `
      <label class="apu-faculty-card" data-index="${i}">
        <input class="apu-faculty-cb" type="checkbox" name="faculty" value="${f.name}" aria-label="Select ${f.name}">
        <div class="apu-faculty-check"><svg viewBox="0 0 12 10" fill="none"><path d="M1 5l3.5 3.5L11 1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <span class="apu-faculty-role">${f.role}</span>
        <span class="apu-faculty-name">${f.name}</span>
        <span class="apu-faculty-meta">${f.title} · ${f.studio}</span>
        <span class="apu-faculty-game">◈ ${f.game}</span>
      </label>
    `).join('');
  }

  function buildChips(items) {
    return items.map(item => `<button type="button" class="apu-chip" data-value="${item}">${item}</button>`).join('');
  }

  /* ── HTML Template ───────────────────────────────────────── */
  const POPUP_HTML = `
<div id="apply-popup" class="apu-root" role="dialog" aria-modal="true" aria-labelledby="apu-title" hidden>
  <div class="apu-backdrop" id="apu-backdrop"></div>
  <div class="apu-card" id="apu-card">

    <!-- Canvas background -->
    <canvas class="apu-canvas" id="apu-canvas" aria-hidden="true"></canvas>

    <!-- Header -->
    <div class="apu-header">
      <div class="apu-header-left">
        <span class="apu-badge">◈ INTEREST SHOWCASE</span>
        <h2 class="apu-title" id="apu-title">Apply to iIDEA</h2>
        <p class="apu-subtitle">Tell us a bit about yourself and we'll be in touch.</p>
      </div>
      <button class="apu-close" id="apu-close" aria-label="Close popup">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      </button>
    </div>

    <!-- Progress -->
    <div class="apu-progress" aria-label="Form progress">
      <div class="apu-progress-track">
        <div class="apu-progress-fill" id="apu-progress-fill"></div>
      </div>
      <div class="apu-step-dots">
        <button class="apu-dot apu-dot--active" data-step="0" aria-label="Step 1: Basic Info">
          <span class="apu-dot-num">1</span>
          <span class="apu-dot-label">Basic Info</span>
        </button>
        <button class="apu-dot" data-step="1" aria-label="Step 2: Interests">
          <span class="apu-dot-num">2</span>
          <span class="apu-dot-label">Interests</span>
        </button>
        <button class="apu-dot" data-step="2" aria-label="Step 3: Final">
          <span class="apu-dot-num">3</span>
          <span class="apu-dot-label">Final</span>
        </button>
      </div>
    </div>

    <!-- Steps container -->
    <div class="apu-steps-wrapper" id="apu-steps-wrapper">

      <!-- ── Step 1: Basic Information ──────────────────────── -->
      <div class="apu-step apu-step--active" data-step-index="0">
        <h3 class="apu-step-title">Basic Information</h3>

        <div class="apu-field">
          <label class="apu-label" for="apu-name">Full Name <span class="apu-req">*</span></label>
          <div class="apu-input-wrap">
            <svg class="apu-field-icon" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="7" r="3" stroke="currentColor" stroke-width="1.5"/><path d="M3 17c0-3.866 3.134-7 7-7s7 3.134 7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            <input class="apu-input" id="apu-name" name="fullName" type="text" placeholder="e.g. Aarav Sharma" autocomplete="name" required>
          </div>
          <span class="apu-err" id="apu-name-err"></span>
        </div>

        <div class="apu-field">
          <label class="apu-label" for="apu-mobile">Mobile Number <span class="apu-req">*</span></label>
          <p class="apu-hint">Preferably available on WhatsApp.</p>
          <div class="apu-input-wrap">
            <svg class="apu-field-icon" viewBox="0 0 20 20" fill="none"><rect x="5" y="2" width="10" height="16" rx="2" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="15.5" r="0.75" fill="currentColor"/></svg>
            <input class="apu-input" id="apu-mobile" name="mobile" type="tel" placeholder="+91 98765 43210" autocomplete="tel" required>
          </div>
          <span class="apu-err" id="apu-mobile-err"></span>
        </div>

        <div class="apu-field">
          <label class="apu-label" for="apu-email">Email ID <span class="apu-req">*</span></label>
          <div class="apu-input-wrap">
            <svg class="apu-field-icon" viewBox="0 0 20 20" fill="none"><rect x="2" y="5" width="16" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M2 7l8 5 8-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            <input class="apu-input" id="apu-email" name="email" type="email" placeholder="you@example.com" autocomplete="email" required>
          </div>
          <span class="apu-err" id="apu-email-err"></span>
        </div>

        <div class="apu-field">
          <label class="apu-label" for="apu-city">City <span class="apu-req">*</span></label>
          <div class="apu-input-wrap">
            <svg class="apu-field-icon" viewBox="0 0 20 20" fill="none"><path d="M10 2a6 6 0 016 6c0 4-6 10-6 10S4 12 4 8a6 6 0 016-6z" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="8" r="2" stroke="currentColor" stroke-width="1.5"/></svg>
            <input class="apu-input" id="apu-city" name="city" type="text" placeholder="e.g. Indore" autocomplete="address-level2" required>
          </div>
          <span class="apu-err" id="apu-city-err"></span>
        </div>

        <div class="apu-field">
          <label class="apu-label" for="apu-qual">Current Qualification <span class="apu-req">*</span></label>
          <div class="apu-input-wrap apu-select-wrap">
            <svg class="apu-field-icon" viewBox="0 0 20 20" fill="none"><path d="M3 7l7-4 7 4-7 4-7-4z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 11l7 4 7-4M3 15l7 4 7-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <select class="apu-input apu-select" id="apu-qual" name="qualification" required>
              <option value="" disabled selected>Select your qualification</option>
              <option>Currently in 10th Grade</option>
              <option>Currently in 12th Grade</option>
              <option>12th Pass / Intermediate</option>
              <option>Diploma</option>
              <option>Bachelor's Degree (ongoing)</option>
              <option>Bachelor's Degree (completed)</option>
              <option>Master's Degree</option>
              <option>Other</option>
            </select>
            <svg class="apu-select-arrow" viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          </div>
          <span class="apu-err" id="apu-qual-err"></span>
        </div>

        <div class="apu-nav">
          <span></span>
          <button class="apu-btn apu-btn--primary" id="step0-next">Next Step <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
        <p class="apu-aside">Just want the prospectus? <a href="assets/docs/iIDEA-Prospectus-2026-27.pdf" download>Download the PDF</a></p>
      </div>

      <!-- ── Step 2: Session & Interests ────────────────────── -->
      <div class="apu-step" data-step-index="1">
        <h3 class="apu-step-title">Live Session & Interests</h3>

        <!-- Faculty (Temporarily commented out per client request) -->
        <!--
        <div class="apu-field">
          <label class="apu-label">Preferred Faculty for 1-on-1 Session <span class="apu-req">*</span></label>
          <p class="apu-hint">Choose as many as you like.</p>
          <div class="apu-faculty-grid" id="apu-faculty-grid">
            ${buildFacultyCards()}
          </div>
          <span class="apu-err" id="apu-faculty-err"></span>
        </div>
        -->

        <!-- Interested Field -->
        <div class="apu-field">
          <label class="apu-label">Interested Field <span class="apu-req">*</span></label>
          <div class="apu-chips" id="apu-field-chips" data-multi="true">
            ${buildChips(['Environment Art','Concept Art','Character Art','Game Design','Cinematic Design','Technical Art','Level Design','Gameplay Programming','Multiplayer Programming'])}
          </div>
          <span class="apu-err" id="apu-field-err"></span>
        </div>

        <!-- Referral Code -->
        <div class="apu-field">
          <label class="apu-label" for="apu-referral">Referral Code</label>
          <div class="apu-input-wrap">
            <input class="apu-input" id="apu-referral" name="referralCode" type="text" placeholder="Enter referral code (if any)">
          </div>
        </div>

        <div class="apu-nav">
          <button class="apu-btn apu-btn--ghost" id="step1-back"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M13 8H3M7 12L3 8l4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg> Back</button>
          <button class="apu-btn apu-btn--primary" id="step1-next">Next Step <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
      </div>

      <!-- ── Step 3: Additional Info ─────────────────────────── -->
      <div class="apu-step" data-step-index="2">
        <h3 class="apu-step-title">Almost There!</h3>
        <p class="apu-step-sub">These are optional but help us serve you better.</p>

        <div class="apu-field">
          <label class="apu-label" for="apu-motivation">What motivates you to learn Game Design / VFX / Animation?</label>
          <textarea class="apu-input apu-textarea" id="apu-motivation" name="motivation" rows="3" placeholder="Share your story or inspiration…"></textarea>
        </div>

        <div class="apu-field">
          <label class="apu-label">Where did you hear about us?</label>
          <div class="apu-chips" id="apu-source-chips" data-multi="false">
            ${buildChips(['Event Booth','Social Media','Friends / Family','School / College','Other'])}
          </div>
        </div>

        <div class="apu-nav">
          <button class="apu-btn apu-btn--ghost" id="step2-back"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M13 8H3M7 12L3 8l4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg> Back</button>
          <button class="apu-btn apu-btn--submit" id="apu-submit">
            <span class="apu-submit-text">Submit Application</span>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 8h12M10 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
        <span class="apu-err apu-submit-err" id="apu-submit-err" role="alert" aria-live="polite"></span>
      </div>

      <!-- ── Success Screen ─────────────────────────────────── -->
      <div class="apu-step apu-success" data-step-index="3" hidden>
        <div class="apu-success-inner">
          <div class="apu-success-icon" aria-hidden="true">
            <svg class="apu-checkmark" viewBox="0 0 52 52">
              <circle class="apu-checkmark-circle" cx="26" cy="26" r="25" fill="none"/>
              <path class="apu-checkmark-path" fill="none" d="M14 27l8 8 16-16"/>
            </svg>
          </div>
          <h3 class="apu-success-title">Application Received</h3>
          <p class="apu-success-msg">Thank you for your interest in iIDEA. Our team will reach out within <strong>2 to 3 working days</strong> to schedule your sessions.</p>
          <div class="apu-confetti" aria-hidden="true" id="apu-confetti"></div>
          <div class="apu-success-actions">
            <a class="apu-btn apu-btn--primary apu-success-dl" href="assets/docs/iIDEA-Prospectus-2026-27.pdf" download>
              <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M3 13h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Download Prospectus</span>
            </a>
            <button class="apu-btn apu-btn--ghost apu-success-close" id="apu-success-close">Close</button>
          </div>
        </div>
      </div>

    </div><!-- /.apu-steps-wrapper -->
  </div><!-- /.apu-card -->
</div><!-- /#apply-popup -->
`;



  /* ── Canvas Particle Animation ───────────────────────────── */
  class PopupCanvas {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.nodes = [];
      this.mouse = { x: -9999, y: -9999 };
      this.raf = null;
      this.isGameMode = document.body.classList.contains('game-mode');
      this.resize();
      this.spawn();
      this.bindEvents();
      this.tick();
    }

    get palette() {
      return this.isGameMode
        ? { node: 'rgba(0,255,204,NODE_A)', line: 'rgba(0,255,204,LINE_A)', glow: '#00ffcc' }
        : { node: 'rgba(67,97,238,NODE_A)', line: 'rgba(67,97,238,LINE_A)', glow: '#4361ee' };
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = this.canvas.offsetWidth;
      const h = this.canvas.offsetHeight;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.W = w;
      this.H = h;
    }

    spawn() {
      const count = window.innerWidth < 480 ? 35 : 55;
      this.nodes = Array.from({ length: count }, () => ({
        x: Math.random() * this.W,
        y: Math.random() * this.H,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() * 1.8 + 0.8,
        a: Math.random() * 0.6 + 0.4,
      }));
    }

    bindEvents() {
      const card = document.getElementById('apu-card');
      if (card) {
        card.addEventListener('mousemove', e => {
          const rect = this.canvas.getBoundingClientRect();
          this.mouse.x = e.clientX - rect.left;
          this.mouse.y = e.clientY - rect.top;
        });
        card.addEventListener('mouseleave', () => { this.mouse.x = -9999; this.mouse.y = -9999; });
        card.addEventListener('touchmove', e => {
          const rect = this.canvas.getBoundingClientRect();
          const t = e.touches[0];
          this.mouse.x = t.clientX - rect.left;
          this.mouse.y = t.clientY - rect.top;
        }, { passive: true });
      }
      window.addEventListener('themeChanged', e => {
        this.isGameMode = e.detail.isGameMode;
      });
      this.ro = new ResizeObserver(() => { this.resize(); this.spawn(); });
      this.ro.observe(this.canvas);
    }

    tick() {
      const ctx = this.ctx;
      const W = this.W, H = this.H;
      const pal = this.palette;
      const CONNECT_DIST = 110;
      const REPEL_DIST = 90;

      ctx.clearRect(0, 0, W, H);

      // Move
      for (const n of this.nodes) {
        const dx = n.x - this.mouse.x;
        const dy = n.y - this.mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < REPEL_DIST && dist > 0) {
          const force = (REPEL_DIST - dist) / REPEL_DIST * 0.8;
          n.vx += (dx / dist) * force;
          n.vy += (dy / dist) * force;
        }
        n.vx *= 0.985;
        n.vy *= 0.985;
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0) { n.x = 0; n.vx *= -1; }
        if (n.x > W) { n.x = W; n.vx *= -1; }
        if (n.y < 0) { n.y = 0; n.vy *= -1; }
        if (n.y > H) { n.y = H; n.vy *= -1; }
      }

      // Lines
      for (let i = 0; i < this.nodes.length; i++) {
        for (let j = i + 1; j < this.nodes.length; j++) {
          const a = this.nodes[i], b = this.nodes[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < CONNECT_DIST) {
            const alpha = (1 - d / CONNECT_DIST) * 0.22;
            ctx.beginPath();
            ctx.strokeStyle = pal.line.replace('LINE_A', alpha.toFixed(3));
            ctx.lineWidth = 0.8;
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Nodes
      for (const n of this.nodes) {
        const nodeAlpha = n.a * 0.75;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = pal.node.replace('NODE_A', nodeAlpha.toFixed(3));
        ctx.fill();
      }

      this.raf = requestAnimationFrame(() => this.tick());
    }

    destroy() {
      if (this.raf) cancelAnimationFrame(this.raf);
      if (this.ro) { this.ro.disconnect(); this.ro = null; }
    }
  }

  /* ── Popup Controller ────────────────────────────────────── */
  let popupCanvas = null;
  let currentStep = 0;
  const TOTAL_STEPS = 3;

  function injectPopup() {
    if (document.getElementById('apply-popup')) return;
    const div = document.createElement('div');
    div.innerHTML = POPUP_HTML;
    document.body.appendChild(div.firstElementChild);
    bindPopupEvents();
  }

  function bindPopupEvents() {
    document.getElementById('apu-backdrop').addEventListener('click', closePopup);
    document.getElementById('apu-close').addEventListener('click', closePopup);
    document.getElementById('apu-success-close').addEventListener('click', closePopup);
    document.getElementById('step0-next').addEventListener('click', () => tryAdvance(0));
    document.getElementById('step1-back').addEventListener('click', () => goToStep(0));
    document.getElementById('step1-next').addEventListener('click', () => tryAdvance(1));
    document.getElementById('step2-back').addEventListener('click', () => goToStep(1));
    document.getElementById('apu-submit').addEventListener('click', submitForm);

    // Chips
    document.querySelectorAll('.apu-chips').forEach(group => {
      const multi = group.dataset.multi === 'true';
      group.addEventListener('click', e => {
        const chip = e.target.closest('.apu-chip');
        if (!chip) return;
        if (multi) {
          chip.classList.toggle('apu-chip--active');
        } else {
          group.querySelectorAll('.apu-chip').forEach(c => c.classList.remove('apu-chip--active'));
          chip.classList.add('apu-chip--active');
        }
        // Clear related error
        const errMap = {
          'apu-field-chips': 'apu-field-err',
          'apu-mode-chips': 'apu-mode-err',
        };
        const errId = errMap[group.id];
        if (errId) setErr(errId, '');
      });
    });

    // Faculty cards
    document.querySelectorAll('.apu-faculty-card').forEach(card => {
      card.addEventListener('change', () => {
        card.classList.toggle('apu-faculty-card--checked', card.querySelector('input').checked);
        setErr('apu-faculty-err', '');
      });
    });

    // Escape
    document.addEventListener('keydown', onKeyDown);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && !document.getElementById('apply-popup').hidden) {
      closePopup();
    }
  }

  /* ── Open / Close ────────────────────────────────────────── */
  function openPopup() {
    injectPopup();
    const popup = document.getElementById('apply-popup');
    popup.hidden = false;
    // Force reflow for animation
    popup.getBoundingClientRect();
    popup.classList.add('apu-root--open');
    document.body.classList.add('apu-body-lock');
    currentStep = 0;
    showStep(0);

    // Init canvas
    const canvas = document.getElementById('apu-canvas');
    if (canvas && !popupCanvas) {
      popupCanvas = new PopupCanvas(canvas);
    } else if (popupCanvas) {
      popupCanvas.isGameMode = document.body.classList.contains('game-mode');
    }

    // Focus first field
    setTimeout(() => {
      const first = document.getElementById('apu-name');
      if (first) first.focus();
    }, 350);
  }

  function closePopup() {
    const popup = document.getElementById('apply-popup');
    if (!popup) return;
    popup.classList.remove('apu-root--open');
    popup.classList.add('apu-root--closing');
    document.body.classList.remove('apu-body-lock');
    setTimeout(() => {
      popup.hidden = true;
      popup.classList.remove('apu-root--closing');
      // Reset form
      resetForm();
    }, 350);
  }

  function resetForm() {
    currentStep = 0;
    showStep(0);
    // Clear inputs
    ['apu-name','apu-mobile','apu-email','apu-city','apu-motivation','apu-referral'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const qual = document.getElementById('apu-qual');
    if (qual) qual.value = '';
    document.querySelectorAll('.apu-faculty-cb').forEach(cb => {
      cb.checked = false;
      cb.closest('.apu-faculty-card').classList.remove('apu-faculty-card--checked');
    });
    document.querySelectorAll('.apu-chip').forEach(c => c.classList.remove('apu-chip--active'));
    clearAllErrors();
    // Hide success
    const successStep = document.querySelector('.apu-success');
    if (successStep) successStep.hidden = true;
    updateProgress(0);
  }

  /* ── Step navigation ─────────────────────────────────────── */
  function showStep(idx) {
    const steps = document.querySelectorAll('.apu-step[data-step-index]');
    steps.forEach(s => {
      s.classList.remove('apu-step--active', 'apu-step--prev');
      if (parseInt(s.dataset.stepIndex) === idx) s.classList.add('apu-step--active');
      if (parseInt(s.dataset.stepIndex) < idx) s.classList.add('apu-step--prev');
    });
    // Dots
    document.querySelectorAll('.apu-dot').forEach(d => {
      const n = parseInt(d.dataset.step);
      d.classList.toggle('apu-dot--active', n === idx);
      d.classList.toggle('apu-dot--done', n < idx);
    });
    updateProgress(idx);
    currentStep = idx;

    // Scroll card to top
    const wrapper = document.getElementById('apu-steps-wrapper');
    if (wrapper) wrapper.scrollTop = 0;
  }

  function goToStep(idx) {
    showStep(idx);
  }

  function updateProgress(idx) {
    showSubmitError('');
    const fill = document.getElementById('apu-progress-fill');
    if (fill) fill.style.transform = `scaleX(${idx / (TOTAL_STEPS - 1)})`;
  }

  /* ── Validation ──────────────────────────────────────────── */
  function setErr(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    // Style parent field
    const input = el.previousElementSibling || el.closest('.apu-field')?.querySelector('.apu-input');
    if (msg) {
      el.closest('.apu-field')?.classList.add('apu-field--error');
    } else {
      el.closest('.apu-field')?.classList.remove('apu-field--error');
    }
  }

  function clearAllErrors() {
    document.querySelectorAll('.apu-err').forEach(e => { e.textContent = ''; });
    document.querySelectorAll('.apu-field--error').forEach(f => f.classList.remove('apu-field--error'));
  }

  function validateStep0() {
    let ok = true;
    const name = document.getElementById('apu-name').value.trim();
    const mobile = document.getElementById('apu-mobile').value.trim();
    const email = document.getElementById('apu-email').value.trim();
    const city = document.getElementById('apu-city').value.trim();
    const qual = document.getElementById('apu-qual').value;

    if (!name) { setErr('apu-name-err', 'Full name is required.'); ok = false; }
    else setErr('apu-name-err', '');

    if (!mobile || !/^\+?[\d\s\-()]{7,15}$/.test(mobile)) { setErr('apu-mobile-err', 'Enter a valid mobile number.'); ok = false; }
    else setErr('apu-mobile-err', '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('apu-email-err', 'Enter a valid email address.'); ok = false; }
    else setErr('apu-email-err', '');

    if (!city) { setErr('apu-city-err', 'City is required.'); ok = false; }
    else setErr('apu-city-err', '');

    if (!qual) { setErr('apu-qual-err', 'Please select your qualification.'); ok = false; }
    else setErr('apu-qual-err', '');

    return ok;
  }

  function validateStep1() {
    let ok = true;

    const fieldChip = document.querySelector('#apu-field-chips .apu-chip--active');
    if (!fieldChip) { setErr('apu-field-err', 'Please select at least one field.'); ok = false; }
    else setErr('apu-field-err', '');

    return ok;
  }

  function tryAdvance(fromStep) {
    if (fromStep === 0 && !validateStep0()) return;
    if (fromStep === 1 && !validateStep1()) return;
    showStep(fromStep + 1);
  }

  /* ── Submit ──────────────────────────────────────────────── */
  function collectData() {
    const faculty = [...document.querySelectorAll('.apu-faculty-cb:checked')].map(c => c.value);
    const fields = [...document.querySelectorAll('#apu-field-chips .apu-chip--active')].map(c => c.dataset.value);
    const source = document.querySelector('#apu-source-chips .apu-chip--active')?.dataset.value || '';
    const referralCode = document.getElementById('apu-referral')?.value.trim() || '';
    return {
      timestamp: new Date().toISOString(),
      fullName: document.getElementById('apu-name').value.trim(),
      mobile: document.getElementById('apu-mobile').value.trim(),
      email: document.getElementById('apu-email').value.trim(),
      city: document.getElementById('apu-city').value.trim(),
      qualification: document.getElementById('apu-qual').value,
      faculty,
      interestedFields: fields,
      referralCode: referralCode,
      motivation: document.getElementById('apu-motivation').value.trim(),
      heardFrom: source,
    };
  }

  function submitForm() {
    const btn = document.getElementById('apu-submit');
    btn.disabled = true;
    btn.querySelector('.apu-submit-text').textContent = 'Submitting…';

    const data = collectData();
    data.access_key = '4f8dbc2c-3fcb-4438-b39b-71404cd8b0a3';
    data.from_name = 'iIDEA Apply Popup';
    data.subject = 'New Student Application Received - iIDEA Website';

    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
      .then(res => res.json())
      .then(response => {
         if (response.success) {
            showSuccessScreen();
         } else {
            showSubmitError(response.message || 'The form could not be sent. Please try again.');
         }
      })
      .catch(err => {
         console.error('Submission error:', err);
         showSubmitError('We could not send your application. Check your connection and try again.');
      })
      .finally(() => {
         btn.disabled = false;
         btn.querySelector('.apu-submit-text').textContent = 'Submit Application';
      });
  }

  function showSubmitError(msg) {
    const el = document.getElementById('apu-submit-err');
    if (el) el.textContent = msg;
  }

  function showSuccessScreen() {
    // Hide steps 0-2
    document.querySelectorAll('.apu-step:not(.apu-success)').forEach(s => {
      s.classList.remove('apu-step--active');
    });
    const success = document.querySelector('.apu-success');
    success.hidden = false;
    success.classList.add('apu-step--active');
    updateProgress(2);
    // Hide dots
    document.querySelector('.apu-progress').style.visibility = 'hidden';
    // Confetti
    launchConfetti();
  }

  /* ── Confetti ────────────────────────────────────────────── */
  function launchConfetti() {
    const container = document.getElementById('apu-confetti');
    if (!container) return;
    container.innerHTML = '';
    const colors = document.body.classList.contains('game-mode')
      ? ['#00ffcc','#ff00ff','#fff','#00ccff']
      : ['#4361ee','#7209b7','#f59e0b','#22c55e'];
    for (let i = 0; i < 48; i++) {
      const p = document.createElement('div');
      p.className = 'apu-confetti-piece';
      p.style.cssText = `
        left:${Math.random()*100}%;
        background:${colors[Math.floor(Math.random()*colors.length)]};
        width:${Math.random()*8+4}px;
        height:${Math.random()*8+4}px;
        border-radius:${Math.random()>0.5?'50%':'2px'};
        animation-delay:${Math.random()*0.8}s;
        animation-duration:${Math.random()*1.2+1.4}s;
      `;
      container.appendChild(p);
    }
  }

  /* ── Wire all "Apply Now" triggers (Robust Event Delegation for Barba SPA) ── */
  function wireApplyTriggers() {
    document.addEventListener('click', e => {
      // 1. Match closest element with data-apply-trigger, data-open-apply, .btn-apply, .apply-now-btn
      const trigger = e.target.closest('[data-apply-trigger], [data-open-apply], .btn-apply, .apply-now-btn, .custom-glow');
      if (trigger && (trigger.matches('button, a, div, span') || trigger.textContent.trim().toUpperCase().includes('APPLY'))) {
        // If it's a link to contact.html or apply button, open popup modal
        const href = trigger.getAttribute('href');
        if (!href || href === '#' || href === 'contact.html' || trigger.hasAttribute('data-apply-trigger') || trigger.classList.contains('btn-apply')) {
          e.preventDefault();
          openPopup();
          return;
        }
      }

      // 2. Match any anchor or button tag that says "Apply Now" or "Start Application"
      const btn = e.target.closest('a, button');
      if (btn) {
        const text = (btn.textContent || '').trim();
        if (/apply\s*now|start\s*(your\s*)?application/i.test(text)) {
          e.preventDefault();
          openPopup();
        }
      }
    });
  }

  /* ── Expose globally ─────────────────────────────────────── */
  window.openApplyPopup = openPopup;
  window.closeApplyPopup = closePopup;

  /* ── Init ────────────────────────────────────────────────── */
  function init() {
    wireApplyTriggers();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
