/* =========================================
   iIDEA — Custom Gaming Cursor System
   One cursor element, swapped per Barba namespace.
   RAF loop handles lerp + velocity rotation.
   CSS handles all looping animations.

   Visibility guarantee:
   drop-shadow(0 0 0.8px #000) on the SVG creates a tight
   dark halo around every element — cursor is legible on
   ANY background (white, black, colored, gradient).
   ========================================= */

(function () {
    'use strict';

    // ── Touch / coarse-pointer guard ─────────────────────────────────────────
    // Any coarse-pointer device (touch screen) should use the native cursor
    if (window.matchMedia('(pointer: coarse)').matches) return;

    // Add a class so CSS safely knows the custom cursor is active
    document.documentElement.classList.add('has-custom-cursor');

    // ── SVG definitions per page namespace ──────────────────────────────────
    // Stroke widths: minimum 1.0px for structure, 0.8px for accents
    // Opacities: minimum 0.5 for accent elements, 0.75+ for primary strokes
    // Color is per-page accent; dark shadow in CSS handles contrast on any bg

    const CURSORS = {

        // ── HOME — FPS Crosshair ─────────────────────────────────────────────
        // Classic mil-spec reticle: pulsing ring + gap crosshairs + hotspot dot
        home: {
            hoverScale: 1.40,
            svg: `<svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Breathing outer ring (CSS pulse) -->
  <circle class="c-ring" cx="21" cy="21" r="16"
          stroke="rgba(255,255,255,0.80)" stroke-width="1.0"/>
  <!-- Gap crosshairs — thick enough to read on any bg -->
  <line x1="21" y1="1"  x2="21" y2="11" stroke="currentColor" stroke-width="1.3"/>
  <line x1="21" y1="31" x2="21" y2="41" stroke="currentColor" stroke-width="1.3"/>
  <line x1="1"  y1="21" x2="11" y2="21" stroke="currentColor" stroke-width="1.3"/>
  <line x1="31" y1="21" x2="41" y2="21" stroke="currentColor" stroke-width="1.3"/>
  <!-- Corner accent ticks (distance gauges) -->
  <line x1="14" y1="4"  x2="14" y2="9"  stroke="rgba(255,255,255,0.60)" stroke-width="0.9"/>
  <line x1="28" y1="4"  x2="28" y2="9"  stroke="rgba(255,255,255,0.60)" stroke-width="0.9"/>
  <line x1="14" y1="33" x2="14" y2="38" stroke="rgba(255,255,255,0.60)" stroke-width="0.9"/>
  <line x1="28" y1="33" x2="28" y2="38" stroke="rgba(255,255,255,0.60)" stroke-width="0.9"/>
  <!-- Precision hotspot (tiny dot = exact click point) -->
  <circle cx="21" cy="21" r="1.8" fill="currentColor"/>
</svg>`
        },

        // ── ABOUT — Blueprint Compass ────────────────────────────────────────
        // Dashed drafting circle + needle that tracks movement direction
        about: {
            hoverScale: 1.25,
            hasNeedle: true,
            svg: `<svg width="46" height="46" viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Outer dashed blueprint ring -->
  <circle cx="23" cy="23" r="18"
          stroke="rgba(67,97,238,0.80)" stroke-width="1.1" stroke-dasharray="3.5 2.5"/>
  <!-- Inner precision ring -->
  <circle cx="23" cy="23" r="8"
          stroke="rgba(67,97,238,0.55)" stroke-width="0.9"/>
  <!-- Blueprint ruler lines -->
  <line x1="23" y1="2"  x2="23" y2="44" stroke="rgba(67,97,238,0.35)" stroke-width="0.7"/>
  <line x1="2"  y1="23" x2="44" y2="23" stroke="rgba(67,97,238,0.35)" stroke-width="0.7"/>
  <!-- Compass needle group — JS rotates to follow movement -->
  <g id="c-needle" style="transform-origin:23px 23px">
    <!-- North point (bright) -->
    <polygon points="23,5 25.5,23 23,41 20.5,23" fill="#4361ee"/>
    <!-- Cardinal tick: N -->
    <line x1="23" y1="4"  x2="23" y2="10" stroke="#4361ee" stroke-width="1.2"/>
    <!-- Cardinal ticks: S / W / E (dimmer) -->
    <line x1="23" y1="36" x2="23" y2="42" stroke="rgba(67,97,238,0.60)" stroke-width="0.9"/>
    <line x1="4"  y1="23" x2="10" y2="23" stroke="rgba(67,97,238,0.60)" stroke-width="0.9"/>
    <line x1="36" y1="23" x2="42" y2="23" stroke="rgba(67,97,238,0.60)" stroke-width="0.9"/>
  </g>
  <!-- Fixed center cap (drawn last, always on top) -->
  <circle cx="23" cy="23" r="3.2" fill="#4361ee"/>
  <circle cx="23" cy="23" r="1.4" fill="currentColor"/>
</svg>`
        },

        // ── PROGRAMS — Dual Hex Tech ─────────────────────────────────────────
        // Outer hex spins CW, inner CCW via CSS — vertex nodes + center orb
        programs: {
            hoverScale: 1.30,
            svg: `<svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Outer hexagon (CSS: gc-hex-cw) -->
  <g class="c-hex-outer">
    <polygon points="21,2 36,10.5 36,31.5 21,40 6,31.5 6,10.5"
             stroke="currentColor" stroke-width="1.2" fill="none"/>
    <!-- Vertex nodes — mark each corner -->
    <circle cx="21" cy="2"    r="1.2" fill="currentColor"/>
    <circle cx="36" cy="10.5" r="1.2" fill="currentColor"/>
    <circle cx="36" cy="31.5" r="1.2" fill="currentColor"/>
    <circle cx="21" cy="40"   r="1.2" fill="currentColor"/>
    <circle cx="6"  cy="31.5" r="1.2" fill="currentColor"/>
    <circle cx="6"  cy="10.5" r="1.2" fill="currentColor"/>
  </g>
  <!-- Inner hexagon (CSS: gc-hex-ccw) -->
  <g class="c-hex-inner">
    <polygon points="21,13 27.5,17 27.5,25 21,29 14.5,25 14.5,17"
             stroke="currentColor" stroke-width="1.0" fill="none"/>
  </g>
  <!-- Center orb -->
  <circle cx="21" cy="21" r="3.2" fill="currentColor"/>
  <circle cx="21" cy="21" r="1.3" fill="currentColor"/>
</svg>`
        },

        // ── INSTRUCTORS — Katana Blade ───────────────────────────────────────
        // Entire blade group rotates to align with movement velocity via JS.
        // Uses fill + thin dark stroke outline so it reads on light backgrounds
        // even without relying solely on the CSS drop-shadow.
        instructors: {
            hoverScale: 1.15,
            hasBlade: true,
            svg: `<svg width="52" height="52" viewBox="0 0 52 52" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Blade group — JS rotates this to follow velocity -->
  <g id="c-blade" style="transform-origin:26px 26px">
    <!-- Blade body: light steel + dark outline for contrast on any bg -->
    <polygon points="7,28 40,26.2 7,24"
             fill="#e8e8e8" stroke="#2a2a2a" stroke-width="0.5" stroke-linejoin="round"/>
    <!-- Tip / point -->
    <polygon points="40,26 47,26 40,23.5 40,28.5"
             fill="currentColor" stroke="#2a2a2a" stroke-width="0.4"/>
    <!-- Guard (cross-piece) -->
    <rect x="11" y="20" width="2.5" height="12" rx="0.5"
          fill="rgba(200,200,200,0.90)" stroke="#333" stroke-width="0.4"/>
    <!-- Handle grip -->
    <rect x="5" y="23.5" width="6" height="5" rx="1.2"
          fill="rgba(180,180,180,0.70)" stroke="#333" stroke-width="0.4"/>
    <!-- Handle wrap grooves -->
    <line x1="7"  y1="23.5" x2="7"  y2="28.5" stroke="#555" stroke-width="0.7"/>
    <line x1="9"  y1="23.5" x2="9"  y2="28.5" stroke="#555" stroke-width="0.7"/>
  </g>
  <!-- Pivot ring — stays fixed at cursor hotspot -->
  <circle cx="26" cy="26" r="2.2" fill="rgba(220,220,220,0.90)" stroke="#333" stroke-width="0.5"/>
</svg>`
        },

        // ── ADMISSIONS — Bullseye Target ─────────────────────────────────────
        // Outer ring CW, mid ring CCW via CSS — contracts on hover (lock-on feel)
        admissions: {
            hoverScale: 0.65,
            svg: `<svg width="46" height="46" viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Outer ring (CSS: gc-ring-cw) -->
  <circle class="c-ring-out" cx="23" cy="23" r="20"
          stroke="currentColor" stroke-width="1.0"/>
  <!-- Mid ring (CSS: gc-ring-ccw) -->
  <circle class="c-ring-mid" cx="23" cy="23" r="13"
          stroke="currentColor" stroke-width="1.1"/>
  <!-- Inner ring (static) -->
  <circle cx="23" cy="23" r="7"
          stroke="currentColor" stroke-width="1.3"/>
  <!-- Cardinal ticks (compass-point style) -->
  <line x1="23" y1="2"  x2="23" y2="8"  stroke="currentColor" stroke-width="1.1"/>
  <line x1="23" y1="38" x2="23" y2="44" stroke="currentColor" stroke-width="1.1"/>
  <line x1="2"  y1="23" x2="8"  y2="23" stroke="currentColor" stroke-width="1.1"/>
  <line x1="38" y1="23" x2="44" y2="23" stroke="currentColor" stroke-width="1.1"/>
  <!-- 45-degree intercardinal ticks -->
  <line x1="8"  y1="8"  x2="11" y2="11" stroke="currentColor" stroke-width="0.9"/>
  <line x1="38" y1="8"  x2="35" y2="11" stroke="currentColor" stroke-width="0.9"/>
  <line x1="8"  y1="38" x2="11" y2="35" stroke="currentColor" stroke-width="0.9"/>
  <line x1="38" y1="38" x2="35" y2="35" stroke="currentColor" stroke-width="0.9"/>
  <!-- Bullseye center -->
  <circle cx="23" cy="23" r="3.2" fill="currentColor"/>
  <circle cx="23" cy="23" r="1.3" fill="currentColor"/>
</svg>`
        },

        // ── CONTACT — Radar Sweep ────────────────────────────────────────────
        // Radar rings + sweep arm rotated by JS RAF + ping pulse via CSS
        contact: {
            hoverScale: 1.20,
            hasSweep: true,
            svg: `<svg width="46" height="46" viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Outer radar ring -->
  <circle cx="23" cy="23" r="20"
          stroke="rgba(16,185,129,0.65)" stroke-width="1.1"/>
  <!-- Mid ring -->
  <circle cx="23" cy="23" r="12"
          stroke="rgba(16,185,129,0.45)" stroke-width="0.9"/>
  <!-- Cross wires -->
  <line x1="23" y1="2"  x2="23" y2="44" stroke="rgba(16,185,129,0.30)" stroke-width="0.7"/>
  <line x1="2"  y1="23" x2="44" y2="23" stroke="rgba(16,185,129,0.30)" stroke-width="0.7"/>
  <!-- Sweep arm — JS rotates this group (transform-origin = center of SVG) -->
  <g id="c-sweep" style="transform-origin:23px 23px">
    <line x1="23" y1="23" x2="43" y2="23"
          stroke="rgba(16,185,129,0.95)" stroke-width="1.5"/>
    <!-- Sweep arc fill (fake cone with triangle) -->
    <path d="M23,23 L43,23 A20,20 0 0,0 35.1,5.9 Z"
          fill="rgba(16,185,129,0.10)"/>
  </g>
  <!-- Ping pulse (CSS) -->
  <circle class="c-ping" cx="23" cy="23" r="3.2" fill="rgba(16,185,129,0.95)"/>
  <circle cx="23" cy="23" r="1.3" fill="currentColor"/>
</svg>`
        }
    };

    // ── State ────────────────────────────────────────────────────────────────
    let mx = -300, my = -300;
    let cx = -300, cy = -300;
    let lastTx = -300, lastTy = -300;
    let cScale = 1, targetScale = 1;
    let _lastRafTime = 0;

    let bladeAngle = 0, bladeTarget = 0;
    let needleAngle = 0, needleTarget = 0;
    let sweepAngle = 0;

    // Cached DOM refs — updated in mountCursor, used in RAF tick
    // Avoids querySelector on every frame
    let cachedBlade = null;
    let cachedNeedle = null;
    let cachedSweep = null;

    let currentNs = '';
    let isHovering = false;
    let cursorEl = null;

    // ── Helpers ──────────────────────────────────────────────────────────────
    function lerp(a, b, t) { return a + (b - a) * t; }

    function isInteractive(el) {
        return !!el.closest('a, button, [role="button"], input, textarea, select, label');
    }

    // ── Mount cursor for a namespace ─────────────────────────────────────────
    function mountCursor(ns) {
        const cfg = CURSORS[ns] || CURSORS.home;
        cursorEl.className = 'gc-' + (CURSORS[ns] ? ns : 'home');
        cursorEl.innerHTML = cfg.svg;
        currentNs = ns;

        // Reset all angle state
        bladeAngle = bladeTarget = 0;
        needleAngle = needleTarget = 0;
        sweepAngle = 0;

        // Cache element refs — innerHTML is synchronous so refs exist immediately
        cachedBlade = cursorEl.querySelector('#c-blade');
        cachedNeedle = cursorEl.querySelector('#c-needle');
        cachedSweep = cursorEl.querySelector('#c-sweep');
    }

    // ── Public API: called from main.js afterEnter ───────────────────────────
    function setNamespace(ns) {
        if (!cursorEl) return;
        isHovering = false;
        targetScale = 1;
        cursorEl.classList.remove('gc-hover', 'gc-click');
        mountCursor(ns);
    }

    // ── Event listeners ──────────────────────────────────────────────────────
    function onMouseMove(e) {
        mx = e.clientX;
        my = e.clientY;
        // Apply position immediately at native mouse polling rate (up to 8000 Hz).
        // This bypasses the RAF scheduling latency entirely — cursor is always at the
        // real mouse position regardless of canvas frame rate or display Hz.
    }

    function onMouseOver(e) {
        if (isInteractive(e.target)) {
            isHovering = true;
            cursorEl.classList.add('gc-hover');
        }
    }

    function onMouseOut(e) {
        if (isInteractive(e.target)) {
            isHovering = false;
            cursorEl.classList.remove('gc-hover');
        }
    }

    function onMouseDown() { cursorEl.classList.add('gc-click'); }
    function onMouseUp() { cursorEl.classList.remove('gc-click'); }

    // Hide cursor when mouse leaves the browser viewport
    function onDocLeave(e) {
        if (e.relatedTarget === null) cursorEl.style.opacity = '0';
    }
    function onDocEnter() { cursorEl.style.opacity = '1'; }

    // ── Shared transform write ────────────────────────────────────────────────
    // Always uses mx/my (real mouse position) for translation.
    // cx/cy are kept only for inter-tick velocity (blade/needle direction).
    function applyTransform() {
        cursorEl.style.transform =
            `translate3d(${mx}px,${my}px,0) translate(-50%,-50%) scale(${cScale})`;
        lastTx = mx;
        lastTy = my;
    }

    // ── RAF loop ─────────────────────────────────────────────────────────────
    function tick(now) {
        // Delta-time normalised — frame-rate independent on any Hz monitor
        const delta = _lastRafTime ? Math.min((now - _lastRafTime) / 1000, 0.1) : 1 / 60;
        _lastRafTime = now;

        const LERP_SCALE = 1 - Math.pow(1 - 0.30, delta * 60);

        // Velocity = mouse displacement since last tick — used for blade/needle direction.
        // cx/cy hold the position from the previous tick (set to mx/my before this frame).
        const vx = mx - cx;
        const vy = my - cy;

        // Position: snap directly to mouse every tick.
        // onMouseMove already handles sub-tick updates at the native mouse polling rate,
        // so there is zero position lag regardless of frame rate or display Hz.
        cx = mx;
        cy = my;

        // Scale lerp — smooth hover grow/shrink animation
        const cfg = CURSORS[currentNs] || CURSORS.home;
        targetScale = isHovering ? cfg.hoverScale : 1;
        const prevScale = cScale;
        cScale = lerp(cScale, targetScale, LERP_SCALE);

        if (mx !== lastTx || my !== lastTy || Math.abs(cScale - prevScale) > 0.0005) {
            applyTransform();
        }

        // ── Instructors: blade angle follows velocity ──────────────────────
        if (cachedBlade) {
            const speed = Math.sqrt(vx * vx + vy * vy);
            if (speed > 0.5) bladeTarget = Math.atan2(vy, vx) * (180 / Math.PI);
            bladeAngle = lerp(bladeAngle, bladeTarget, 1 - Math.pow(1 - 0.25, delta * 60));
            cachedBlade.style.transform = `rotate(${bladeAngle}deg)`;
        }

        // ── About: compass needle tracks direction ─────────────────────────
        if (cachedNeedle) {
            const speed = Math.sqrt(vx * vx + vy * vy);
            if (speed > 0.3) needleTarget = Math.atan2(vy, vx) * (180 / Math.PI) - 90;
            needleAngle = lerp(needleAngle, needleTarget, 1 - Math.pow(1 - 0.08, delta * 60));
            cachedNeedle.style.transform = `rotate(${needleAngle}deg)`;
        }

        // ── Contact: radar sweep continuous rotation ───────────────────────
        if (cachedSweep) {
            sweepAngle = (sweepAngle + 120 * delta) % 360; // 120 deg/s regardless of Hz
            cachedSweep.style.transform = `rotate(${sweepAngle}deg)`;
        }

        requestAnimationFrame(tick);
    }

    // ── Init ─────────────────────────────────────────────────────────────────
    function init() {
        cursorEl = document.createElement('div');
        cursorEl.id = 'g-cursor';
        document.body.appendChild(cursorEl);

        const container = document.querySelector('[data-barba-namespace]');
        const initNs = container ? container.getAttribute('data-barba-namespace') : 'home';
        mountCursor(initNs);

        cx = -300; cy = -300;   // start off-screen; snaps to mouse on first move

        document.addEventListener('mousemove', onMouseMove, { passive: true });
        document.addEventListener('mouseover', onMouseOver);
        document.addEventListener('mouseout', onMouseOut);
        document.addEventListener('mousedown', onMouseDown);
        document.addEventListener('mouseup', onMouseUp);
        document.addEventListener('mouseleave', onDocLeave);
        document.addEventListener('mouseenter', onDocEnter);

        requestAnimationFrame(tick);
    }

    // ── Expose ───────────────────────────────────────────────────────────────
    window.GCursor = { init, setNamespace };

})();
