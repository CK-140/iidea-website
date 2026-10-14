/**
 * majesticCanvas.js — Shape-Shifting GPU Canvas (Persistent WebGL Engine)
 *
 * Architecture:
 *  - Persistent Context: WebGLRenderer, scene, camera, and shaders are initialized ONCE.
 *  - Course switches seamlessly update page-specific scroll bounds and content reveals.
 *  - 0% Background Overhead: RAF loop is paused and canvas hidden on non-course pages.
 *  - Soft alpha shading (no glsl discard) and pixel-ratio caps ensure high-performance on low-end devices.
 */

(function () {
    'use strict';

    /* ── Helpers ─────────────────────────────────────────────────────────── */
    const smoothstep = (a, b, x) => {
        const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
    };
    const lerp = (a, b, t) => a + (b - a) * t;

    // Shared state module variables for persistent rendering & optimization
    let _uniforms = null;
    let _raf = null;
    let _running = false;
    let _scene = null;
    let _camera = null;
    let _renderer = null;
    let _gridMat = null;
    let _themeObserver = null;
    let _onMouseMoveRef = null;
    let _onScrollRef = null;
    let _onResizeRef = null;
    let _visualViewportRef = null;

    // Persisted animation & input coordinates
    let tMx = 0, tMy = 0, sMx = 0, sMy = 0;
    let tMaster = 0, sMaster = 0;
    let lastScrollY = 0, scrollVel = 0;
    let sectionWas = -1;
    let lastPulseT = 0;
    let nextPulseIn = 4;
    let numSec = 5;
    let clock = null;
    let lastFrameTime = 0;
    const frameInterval = 1000 / 60; // Throttle to 60 FPS max

    const camStates = [
        { z: 600, x:   0, y:  40 },
        { z: 480, x:   0, y:  10 },
        { z: 420, x: 130, y:   0 },
        { z: 400, x: -80, y: -10 },
        { z: 200, x:   0, y:   0 },
    ];

    function destroy() {
        // Optimization: Do NOT discard WebGL context, renderer, scene, or particles!
        // Just stop the loop and remove the page-specific scroll listener.
        _running = false;
        if (_raf) {
            cancelAnimationFrame(_raf);
            _raf = null;
        }

        // Remove page-specific scroll listener
        if (_onScrollRef) {
            window.removeEventListener('scroll', _onScrollRef);
            _onScrollRef = null;
        }

        // Hide the canvas element to consume 0% rendering overhead
        const canvas = document.getElementById('majestic-canvas');
        if (canvas) {
            canvas.style.display = 'none';
        }
    }

    function fullDispose() {
        destroy();

        if (_onMouseMoveRef) {
            document.removeEventListener('mousemove', _onMouseMoveRef);
            _onMouseMoveRef = null;
        }
        if (_onResizeRef) {
            window.removeEventListener('resize', _onResizeRef);
            if (window.visualViewport && _visualViewportRef) {
                window.visualViewport.removeEventListener('resize', _visualViewportRef);
            }
            _onResizeRef = null;
            _visualViewportRef = null;
        }

        if (_themeObserver) {
            _themeObserver.disconnect();
            _themeObserver = null;
        }

        if (_scene) {
            _scene.traverse((object) => {
                if (object.geometry) object.geometry.dispose();
                if (object.material) {
                    if (Array.isArray(object.material)) {
                        object.material.forEach(m => { if (typeof m.dispose === 'function') m.dispose(); });
                    } else {
                        if (typeof object.material.dispose === 'function') object.material.dispose();
                    }
                }
            });
            _scene = null;
        }

        if (_renderer) {
            _renderer.dispose();
            _renderer = null;
        }

        _camera = null;
        _gridMat = null;
        _uniforms = null;
        clock = null;
    }

    function initWebGL(canvas) {
        if (_renderer) return;

        const isDark = () => document.body.classList.contains('game-mode');

        /* ── Renderer (Optimized for low-end devices) ────────────────────── */
        const renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: false,
            powerPreference: 'high-performance',
        });
        // Limit pixel ratio to 1.3 max (vastly reduces pixel shading overhead on high-DPI screens)
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.3));
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        _renderer = renderer;

        const scene  = new THREE.Scene();
        _scene = scene;
        
        const camera = new THREE.PerspectiveCamera(
            55, window.innerWidth / window.innerHeight, 1, 3000
        );
        camera.position.set(0, 0, 600);
        _camera = camera;

        /* ── Static Seed Geometry ───────────────────────────────────────── */
        const COUNT  = 4000;
        const seeds  = new Float32Array(COUNT * 3);
        const phases = new Float32Array(COUNT);

        for (let i = 0; i < COUNT; i++) {
            seeds[i * 3]     = Math.random();
            seeds[i * 3 + 1] = Math.random();
            seeds[i * 3 + 2] = Math.random();
            phases[i]        = Math.random();
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
        geo.setAttribute('aSeed',    new THREE.BufferAttribute(seeds,  3));
        geo.setAttribute('aPhase',   new THREE.BufferAttribute(phases, 1));

        /* ── Uniforms ───────────────────────────────────────────────────── */
        const dark0 = isDark();
        _uniforms = {
            uTime:   { value: 0 },
            uMaster: { value: 0 },
            uPulse:  { value: 0 },
            uRipple: { value: 0 },
            uSpeed:  { value: 1 },
            uC1: { value: new THREE.Color(dark0 ? 0x00ffcc : 0x4361ee) },
            uC2: { value: new THREE.Color(dark0 ? 0xaa00ff : 0x7c3aed) },
            uC3: { value: new THREE.Color(dark0 ? 0xff3399 : 0xff5500) },
        };
        const uniforms = _uniforms;

        /* ── Vertex Shader ──────────────────────────────────────────────── */
        const vertexShader = /* glsl */`
            attribute vec3  aSeed;
            attribute float aPhase;

            uniform float uTime;
            uniform float uMaster;
            uniform float uPulse;
            uniform float uRipple;
            uniform float uSpeed;

            varying float vAlpha;
            varying float vColorT;

            const float PI     = 3.14159265358979;
            const float TWO_PI = 6.28318530717959;

            vec3 shapeStreams(vec3 s, float ph, float t) {
                float x = (s.x - 0.5) * 900.0;
                float y = -300.0 + mod(
                    s.y * 680.0 + t * 55.0 * (0.45 + s.z * 0.7),
                    720.0
                );
                float z = (s.z - 0.5) * 700.0;
                x += sin(t * 1.3 + s.y * 9.0) * 32.0;
                z += cos(t * 0.9 + s.x * 7.0) * 20.0;
                return vec3(x, y, z);
            }

            vec3 shapeTorus(vec3 s, float ph, float t) {
                float a  = ph * TWO_PI + t * 0.28;
                float R  = 200.0 + s.z * 90.0;
                float r  = 18.0  + s.y * 45.0;
                float a2 = s.x   * TWO_PI + t * 0.9;
                float x  = (R + r * cos(a2)) * cos(a);
                float y  = r * sin(a2);
                float z  = (R + r * cos(a2)) * sin(a);
                return vec3(x, y, z);
            }

            vec3 shapeHelix(vec3 s, float ph, float t) {
                float strand = step(0.5, s.x);
                float rise   = (s.y - 0.5) * 520.0;
                float a      = s.y * TWO_PI * 4.5 + strand * PI + t * 0.38;
                float radius = 75.0 + s.z * 22.0;
                return vec3(cos(a) * radius, rise, sin(a) * radius);
            }

            vec3 shapeSpiral(vec3 s, float ph, float t) {
                float arm = step(0.5, s.z);
                float dir = arm * 2.0 - 1.0;
                float r   = s.y * 360.0;
                float a   = s.y * TWO_PI * 3.0 * dir + t * (0.22 + 0.28 * arm);
                return vec3(cos(a) * r, (s.x - 0.5) * 160.0, sin(a) * r);
            }

            vec3 shapeTunnel(vec3 s, float ph, float t) {
                float a  = ph * TWO_PI;
                float r  = 55.0 + s.y * 165.0;
                float z  = mod(s.x * 1400.0 + t * 270.0 * (0.5 + s.z * 0.6), 1400.0) - 700.0;
                return vec3(cos(a) * r, sin(a) * r, z);
            }

            void main() {
                float t = uTime * uSpeed;

                vec3 s0 = shapeStreams(aSeed, aPhase, t);
                vec3 s1 = shapeTorus  (aSeed, aPhase, t);
                vec3 s2 = shapeHelix  (aSeed, aPhase, t);
                vec3 s3 = shapeSpiral (aSeed, aPhase, t);
                vec3 s4 = shapeTunnel (aSeed, aPhase, t);

                float w01 = smoothstep(0.0, 1.0, clamp(uMaster - 0.0, 0.0, 1.0));
                float w12 = smoothstep(0.0, 1.0, clamp(uMaster - 1.0, 0.0, 1.0));
                float w23 = smoothstep(0.0, 1.0, clamp(uMaster - 2.0, 0.0, 1.0));
                float w34 = smoothstep(0.0, 1.0, clamp(uMaster - 3.0, 0.0, 1.0));

                vec3 pos = s0;
                pos = mix(pos, s1, w01);
                pos = mix(pos, s2, w12);
                pos = mix(pos, s3, w23);
                pos = mix(pos, s4, w34);

                pos *= 1.0 + uPulse * 0.18;

                float distFromCenter = length(pos);
                float rippleRing     = uRipple * 650.0;
                float rippleGap      = abs(distFromCenter - rippleRing);
                float rippleStr      = smoothstep(120.0, 0.0, rippleGap) * uRipple;
                pos += normalize(pos + vec3(0.001)) * rippleStr * 110.0;

                float cyclePos    = fract((s0.y + 300.0) / 720.0);
                float streamAlpha = sin(cyclePos * PI) * 0.7 + 0.1;
                float baseAlpha   = 0.25 + aSeed.x * 0.6;
                vAlpha   = mix(streamAlpha, baseAlpha, w01);

                vColorT  = (w01 + w12 + w23 + w34) * 0.25;

                vec4 mv = modelViewMatrix * vec4(pos, 1.0);
                gl_PointSize = clamp(500.0 / -mv.z, 0.5, 6.0);
                gl_Position  = projectionMatrix * mv;
            }
        `;

        /* ── Fragment Shader (Highly optimized: no discard keyword) ─────── */
        const fragmentShader = /* glsl */`
            uniform vec3  uC1;
            uniform vec3  uC2;
            uniform vec3  uC3;
            uniform float uRipple;

            varying float vAlpha;
            varying float vColorT;

            void main() {
                float d = length(gl_PointCoord - 0.5);
                // Soft alpha mask (completely avoids GPU 'discard' keyword to enable early-Z optimization)
                float alphaMask = smoothstep(0.5, 0.35, d);
                float a = alphaMask * vAlpha;

                vec3  col = mix(uC1, uC2, clamp(vColorT * 2.0,       0.0, 1.0));
                col       = mix(col, uC3, clamp(vColorT * 2.0 - 1.0, 0.0, 1.0));

                col *= 1.0 + uRipple * 2.5;

                gl_FragColor = vec4(col, a);
            }
        `;

        const mat = new THREE.ShaderMaterial({
            uniforms,
            vertexShader,
            fragmentShader,
            transparent: true,
            depthWrite:  false,
            blending:    THREE.AdditiveBlending,
        });

        scene.add(new THREE.Points(geo, mat));

        /* ── Grid ───────────────────────────────────────────────────────── */
        const grid    = new THREE.GridHelper(1600, 38);
        const gridMat = new THREE.LineBasicMaterial({
            color:       dark0 ? 0x00ffcc : 0x4361ee,
            transparent: true,
            opacity:     dark0 ? 0.06 : 0.04,
        });
        grid.material   = gridMat;
        grid.position.y = -165;
        scene.add(grid);
        _gridMat = gridMat;

        /* ── Input tracking ─────────────────────────────────────────────── */
        function onMouseMove(e) {
            tMx = (e.clientX / window.innerWidth  - 0.5) * 2;
            tMy = (e.clientY / window.innerHeight - 0.5) * 2;
        }
        document.addEventListener('mousemove', onMouseMove, { passive: true });
        _onMouseMoveRef = onMouseMove;

        clock = new THREE.Clock();

        /* ── Resize ─────────────────────────────────────────────────────── */
        function onResize() {
            if (!_camera || !_renderer) return;
            const w = window.innerWidth;
            const h = window.innerHeight;
            _camera.aspect = w / h;
            _camera.updateProjectionMatrix();
            _renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.3));
            _renderer.setSize(w, h, false);
        }
        window.addEventListener('resize', onResize);
        _onResizeRef = onResize;

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', onResize);
            _visualViewportRef = onResize;
        }

        /* ── Theme watcher ──────────────────────────────────────────────── */
        const themeObserver = new MutationObserver(() => {
            const dark = isDark();
            _uniforms.uC1.value.setHex(dark ? 0x00ffcc : 0x4361ee);
            _uniforms.uC2.value.setHex(dark ? 0xaa00ff : 0x7c3aed);
            _uniforms.uC3.value.setHex(dark ? 0xff3399 : 0xff5500);
            if (_gridMat) {
                _gridMat.color.setHex(dark ? 0x00ffcc : 0x4361ee);
                _gridMat.opacity = dark ? 0.06 : 0.04;
            }
        });
        themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        _themeObserver = themeObserver;
    }

    /* ── RAF loop (Optimized and throttled to 60 FPS) ────────────────── */
    function tick(timestamp) {
        if (!_running) return;
        _raf = requestAnimationFrame(tick);

        // Throttle FPS
        if (!timestamp) timestamp = performance.now();
        const elapsed = timestamp - lastFrameTime;
        if (elapsed < frameInterval) return;
        lastFrameTime = timestamp - (elapsed % frameInterval);

        const canvas = document.getElementById('majestic-canvas');
        if (!canvas || canvas.style.display === 'none') return;
        
        const t = clock.getElapsedTime();

        /* Smooth movement calculations */
        sMaster += (tMaster - sMaster) * 0.05;
        sMx     += (tMx     - sMx)     * 0.05;
        sMy     += (tMy     - sMy)     * 0.05;

        /* Scroll-velocity streak */
        const targetSpeed = 1 + Math.min(scrollVel * 0.025, 2.8);
        _uniforms.uSpeed.value = lerp(_uniforms.uSpeed.value, targetSpeed, 0.1);
        scrollVel *= 0.82;

        /* Heartbeat trigger */
        if (t - lastPulseT > nextPulseIn && window.gsap) {
            lastPulseT  = t;
            nextPulseIn = 4 + Math.random() * 4;
            gsap.fromTo(_uniforms.uPulse, { value: 0 }, {
                value: 1, duration: 0.35, ease: 'power2.out',
                onComplete: () => gsap.to(_uniforms.uPulse, {
                    value: 0, duration: 0.8, ease: 'power2.in'
                })
            });
        }

        /* Section-boundary shockwave */
        const secNow = Math.floor(sMaster + 0.5);
        if (secNow !== sectionWas) {
            sectionWas = secNow;
            if (window.gsap && secNow > 0) {
                gsap.fromTo(_uniforms.uRipple, { value: 0 }, {
                    value: 1, duration: 0.25, ease: 'power2.out',
                    onComplete: () => gsap.to(_uniforms.uRipple, {
                        value: 0, duration: 0.75, ease: 'expo.in'
                    })
                });
            }
        }

        /* Update shaders time & master scroll uniforms */
        _uniforms.uTime.value   = t;
        _uniforms.uMaster.value = sMaster;

        /* Camera interpolation state */
        const sLo  = Math.min(Math.floor(sMaster), camStates.length - 1);
        const sHi  = Math.min(sLo + 1,             camStates.length - 1);
        const sf   = smoothstep(0, 1, sMaster - sLo);
        const cLo  = camStates[sLo];
        const cHi  = camStates[sHi];

        const tZ = lerp(cLo.z, cHi.z, sf);
        const tX = lerp(cLo.x, cHi.x, sf);
        const tY = lerp(cLo.y, cHi.y, sf);

        _camera.position.x = tX + sMx * 55 + Math.sin(t * 0.14) * 6;
        _camera.position.y = tY + sMy * -22 + Math.sin(t * 0.19) * 9;
        _camera.position.z = tZ;
        _camera.lookAt(sMx * -28, sMy * -14, 0);

        _renderer.render(_scene, _camera);
    }

    function init(container = document) {
        const canvas = document.getElementById('majestic-canvas');
        if (!canvas) return;

        // Show the canvas element
        canvas.style.display = 'block';

        // Initialize WebGL context if missing
        if (!_renderer) {
            initWebGL(canvas);
        }

        // Stop any running loop first
        _running = false;
        if (_raf) {
            cancelAnimationFrame(_raf);
            _raf = null;
        }

        // Clean up previous page-specific listeners
        if (_onScrollRef) {
            window.removeEventListener('scroll', _onScrollRef);
            _onScrollRef = null;
        }

        /* Scroll → masterProgress (0–4) */
        const sections = Array.from(container.querySelectorAll('.majestic-panel'));
        numSec = sections.length || 5;

        // Reset scroll calculations for the new page
        tMaster = 0;
        sMaster = 0;
        lastScrollY = window.scrollY;
        scrollVel = 0;

        function onScroll() {
            const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
            tMaster  = maxScroll > 0
                ? Math.min(window.scrollY / maxScroll * (numSec - 1), numSec - 1)
                : 0;
            scrollVel = Math.abs(window.scrollY - lastScrollY);
            lastScrollY = window.scrollY;
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        _onScrollRef = onScroll;

        // Sync initial position
        onScroll();

        // Start the rendering loop
        _running = true;
        tick();

        // Bind content reveals for the incoming page container
        initContentReveals(container);
    }

    /* ── Content Reveals (GSAP + ScrollTrigger) ─────────────────────── */
    // Tracked so each (re)bind kills its own prior triggers — MajesticCanvas
    // lives OUTSIDE Barba (§4.8); although Barba's leave() kills all
    // ScrollTriggers between pages, this guarantees no stacking on any re-bind.
    let _revealTriggers = [];

    function initContentReveals(container = document) {
        if (!_uniforms) return;
        if (!window.gsap || !window.ScrollTrigger) return;
        gsap.registerPlugin(ScrollTrigger);

        // Kill any triggers from a previous bind before creating fresh ones.
        _revealTriggers.forEach(t => t.kill());
        _revealTriggers = [];

        // §5.2: reveals replay BOTH directions — onEnter plays, onLeaveBack
        // resets to the pre-reveal state (no more once:true). resetFn restores
        // the exact gsap.set start state for the section's elements.
        function syncReveal(triggerEl, animFn, resetFn) {
            const st = ScrollTrigger.create({
                trigger: triggerEl,
                start:   'top 68%',
                onEnter: () => {
                    gsap.fromTo(_uniforms.uRipple, { value: 0 }, {
                        value: 1, duration: 0.3, ease: 'power3.out', overwrite: true,
                        onComplete: () => gsap.to(_uniforms.uRipple, {
                            value: 0, duration: 0.9, ease: 'expo.in'
                        })
                    });
                    gsap.delayedCall(0.08, animFn);
                },
                onLeaveBack: resetFn || null
            });
            _revealTriggers.push(st);
        }

        /* ── § 2 Overview ── */
        const s2container = container.querySelector('#phase-2 .course-container');
        if (s2container) {
            gsap.set(s2container, { opacity: 0, clipPath: 'circle(0% at 50% 50%)' });

            syncReveal('#phase-2', () => {
                gsap.to(s2container, {
                    opacity:  1,
                    clipPath: 'circle(130% at 50% 50%)',
                    duration: 1.3,
                    ease:     'power3.out',
                });
            }, () => gsap.set(s2container, { opacity: 0, clipPath: 'circle(0% at 50% 50%)' }));
        }

        /* ── § 3 Curriculum ── */
        // Two shapes live here. B.Sc./B.Des. use the tabbed year structure
        // (.curriculum-years) added 2026-08-26; M.Des./PGDP still run the original
        // flat 4-box grid. When tabs are present the reveal animates the .cur-tabs
        // and .cur-panels WRAPPERS and never the individual .glass-module-card —
        // a card inside an unselected (display:none) panel would otherwise be left
        // parked at opacity 0 and stay invisible when its tab is later clicked.
        const s3tag     = container.querySelector('#phase-3 .course-tag');
        const s3heading = container.querySelector('#phase-3 .course-section-heading');
        const s3years   = container.querySelector('#phase-3 .curriculum-years');
        const s3tabs    = container.querySelector('#phase-3 .cur-tabs');
        const s3panels  = container.querySelector('#phase-3 .cur-panels');
        // PGDP / M.Des semester view adds a constant-faculty block above the tabs
        // and cross-cutting blocks below them; both are absent on B.Sc./B.Des.
        const s3core    = container.querySelector('#phase-3 .cur-core');
        const s3extra   = container.querySelector('#phase-3 .cur-extra');
        const s3cards   = s3years ? [] : container.querySelectorAll('#phase-3 .glass-module-card');

        const cardOrigins = [
            { x: -150, y:  120, rotationY: -20 },
            { x:  150, y:  120, rotationY:  20 },
            { x: -150, y: -120, rotationY: -20 },
            { x:  150, y: -120, rotationY:  20 },
        ];

        function s3Reset() {
            if (s3tag)     gsap.set(s3tag,     { opacity: 0, y: 25 });
            if (s3heading) gsap.set(s3heading, { opacity: 0, rotationX: 28, y: 40, transformPerspective: 900 });
            if (s3core)    gsap.set(s3core,    { opacity: 0, y: 25 });
            if (s3tabs)    gsap.set(s3tabs,    { opacity: 0, y: 30 });
            if (s3panels)  gsap.set(s3panels,  { opacity: 0, y: 45 });
            if (s3extra)   gsap.set(s3extra,   { opacity: 0, y: 45 });
            s3cards.forEach((card, i) => {
                const o = cardOrigins[i] || cardOrigins[0];
                gsap.set(card, { opacity: 0, x: o.x, y: o.y, scale: 0.75, rotationY: o.rotationY, transformPerspective: 900 });
            });
        }
        s3Reset();

        syncReveal('#phase-3', () => {
            if (s3tag) gsap.to(s3tag, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' });
            if (s3heading) gsap.to(s3heading, { opacity: 1, rotationX: 0, y: 0, duration: 0.9, delay: 0.1, ease: 'power3.out' });

            if (s3core) gsap.to(s3core, {
                opacity: 1, y: 0, duration: 0.7, delay: 0.2, ease: 'power3.out',
            });
            if (s3tabs) gsap.to(s3tabs, {
                opacity: 1, y: 0, duration: 0.7, delay: s3core ? 0.34 : 0.25, ease: 'power3.out',
            });
            if (s3panels) gsap.to(s3panels, {
                opacity: 1, y: 0, duration: 0.85, delay: s3core ? 0.48 : 0.4, ease: 'power3.out',
            });
            if (s3extra) gsap.to(s3extra, {
                opacity: 1, y: 0, duration: 0.85, delay: 0.6, ease: 'power3.out',
            });

            s3cards.forEach((card, i) => {
                gsap.to(card, {
                    opacity: 1, x: 0, y: 0, scale: 1, rotationY: 0,
                    duration: 0.85,
                    delay:    0.2 + i * 0.1,
                    ease:     'back.out(1.3)',
                });
            });
        }, s3Reset);

        /* ── § 4 Faculty & Testimonials ── */
        const s4left  = container.querySelector('#phase-4 .faculty-side');
        const s4right = container.querySelector('#phase-4 .testimonial-side');

        if (s4left)  gsap.set(s4left,  { opacity: 0, x: -130, rotationY: -18, transformPerspective: 1000 });
        if (s4right) gsap.set(s4right, { opacity: 0, x:  130, rotationY:  18, transformPerspective: 1000 });

        syncReveal('#phase-4', () => {
            if (s4left) gsap.to(s4left, {
                opacity: 1, x: 0, rotationY: 0,
                duration: 1.1, ease: 'power3.out',
            });
            if (s4right) gsap.to(s4right, {
                opacity: 1, x: 0, rotationY: 0,
                duration: 1.1, delay: 0.12, ease: 'power3.out',
            });
        }, () => {
            if (s4left)  gsap.set(s4left,  { opacity: 0, x: -130, rotationY: -18, transformPerspective: 1000 });
            if (s4right) gsap.set(s4right, { opacity: 0, x:  130, rotationY:  18, transformPerspective: 1000 });
        });

        /* ── § 5 CTA ── */
        const s5container = container.querySelector('#phase-5 .course-container');
        const s5ctaBox    = container.querySelector('#phase-5 .course-cta-box');
        const s5grid      = container.querySelectorAll('#phase-5 .glass-panel');

        if (s5container) gsap.set(s5container, { opacity: 0 });
        if (s5ctaBox)    gsap.set(s5ctaBox,    { opacity: 0, scale: 1.18 });
        s5grid.forEach(p => gsap.set(p, { opacity: 0, y: 40 }));

        syncReveal('#phase-5', () => {
            if (s5container) gsap.to(s5container, { opacity: 1, duration: 0.4, ease: 'power2.out' });

            s5grid.forEach((p, i) => {
                gsap.to(p, { opacity: 1, y: 0, duration: 0.7, delay: 0.15 + i * 0.12, ease: 'power3.out' });
            });

            if (s5ctaBox) {
                gsap.to(s5ctaBox, {
                    opacity: 1, scale: 1,
                    duration: 0.9,
                    delay: 0.45,
                    ease: 'expo.out',
                    onStart: () => {
                        gsap.fromTo(s5ctaBox, { filter: 'brightness(2.5)' }, {
                            filter: 'brightness(1)', duration: 0.6, ease: 'power2.in'
                        });
                    }
                });
            }
        }, () => {
            if (s5container) gsap.set(s5container, { opacity: 0 });
            if (s5ctaBox)    gsap.set(s5ctaBox,    { opacity: 0, scale: 1.18 });
            s5grid.forEach(p => gsap.set(p, { opacity: 0, y: 40 }));
        });
    }

    window.MajesticCanvas = { init, initContentReveals, destroy, fullDispose };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    /* ── Fast-scroll warp speed streak ── */
    let warpCooldown = false;
    let warpLastY = window.scrollY;
    window.addEventListener('scroll', () => {
        const currentY = window.scrollY;
        const delta    = Math.abs(currentY - warpLastY);
        warpLastY      = currentY;
        if (warpCooldown || !_uniforms || delta <= 90) return;
        warpCooldown = true;
        gsap.to(_uniforms.uSpeed, {
            value: 5.5, duration: 0.12, ease: 'power3.in',
            onComplete: () => {
                gsap.to(_uniforms.uSpeed, {
                    value: 1, duration: 1.2, ease: 'power2.out',
                    onComplete: () => { warpCooldown = false; }
                });
            }
        });
    }, { passive: true });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => init(document));
    } else {
        init(document);
    }
}());
