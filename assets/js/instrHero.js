/* =====================================================
   iIDEA — Instructor Hero: Procedural Canvas Engine
   Grid · Nodes · Particles · Radar · Mouse Influence
   ===================================================== */

(function () {
    'use strict';

    const IS_MOBILE = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;
    const REDUCED  = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ── CONFIG ────────────────────────────────────────────────────────────────
    const CFG = IS_MOBILE ? {
        nodes:       35,
        particles:   12,
        connectionR: 0,      // no links on mobile
        gridH:       8,
        gridV:       6,
        radar:       false,
        dprCap:      1.5,
        fps:         40
    } : {
        nodes:       55,         // Optimized from 110 to reduce connection loops by 4x
        particles:   25,         // Optimized from 40
        connectionR: 110,        // Optimized from 140 to draw fewer line segments
        gridH:       14,
        gridV:       12,
        radar:       true,
        dprCap:      1.4,        // Optimized from 2.0 to halve pixel overhead on high-DPI screens
        fps:         60
    };

    // ── STATE ─────────────────────────────────────────────────────────────────
    let canvas, ctx, W, H;
    let nodes = [], particles = [];
    let radarAngle = 0;
    let mxRaw = 0, myRaw = 0;      // raw target
    let mxS = 0,   myS = 0;        // smoothed (lerped each frame)
    let rafId = null, isRunning = false;
    let lastTs = 0, globalT = 0;
    const frameMs = 1000 / CFG.fps;
    const lerp = (a, b, k) => a + (b - a) * k;

    // ── RESIZE ────────────────────────────────────────────────────────────────
    function resize() {
        if (!canvas) return;
        W = window.innerWidth;
        H = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, CFG.dprCap);
        canvas.width  = W * dpr;
        canvas.height = H * dpr;
        canvas.style.width  = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        spawnAll();
    }

    // ── SPAWN ─────────────────────────────────────────────────────────────────
    function spawnAll() {
        nodes = Array.from({ length: CFG.nodes }, () => ({
            x:  Math.random() * W,
            y:  Math.random() * H,
            vx: (Math.random() - .5) * .28,
            vy: (Math.random() - .5) * .28,
            r:  Math.random() * 2 + .7,
            op: Math.random() * .38 + .10,
            pp: Math.random() * Math.PI * 2,
            ps: Math.random() * .0008 + .0006
        }));
        particles = Array.from({ length: CFG.particles }, () => ({
            x:  Math.random() * W,
            y:  Math.random() * H,
            vx: (Math.random() - .5) * .10,
            vy: (Math.random() - .5) * .10,
            r:  Math.random() * .9 + .3,
            op: Math.random() * .16 + .04
        }));
    }

    // ── DRAW PERSPECTIVE GRID ─────────────────────────────────────────────────
    function drawGrid() {
        const vpX  = W * .5;
        const vpY  = H * .44;
        const drift = (globalT * .000022) % 1;

        ctx.save();

        // Horizontal lines
        for (let i = 0; i <= CFG.gridH; i++) {
            const raw = ((i / CFG.gridH) + drift) % 1;
            const tt  = Math.pow(raw, .38);          // perspective easing
            const y   = vpY + (H - vpY) * tt;
            if (y < vpY) continue;
            const spread = tt * W * .72;
            const alpha  = tt * .13;

            ctx.strokeStyle = `rgba(67,97,238,${alpha})`;
            ctx.lineWidth   = .7;
            ctx.beginPath();
            ctx.moveTo(vpX - spread, y);
            ctx.lineTo(vpX + spread, y);
            ctx.stroke();

            // Glow dot at vanishing-point intersection (every 3rd line)
            if (alpha > .07 && i % 3 === 0) {
                const g = ctx.createRadialGradient(vpX, y, 0, vpX, y, 5);
                g.addColorStop(0, `rgba(67,97,238,${alpha * 1.6})`);
                g.addColorStop(1, 'rgba(67,97,238,0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(vpX, y, 5, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Vertical lines radiating from vanishing point
        for (let i = 0; i <= CFG.gridV; i++) {
            const tt      = i / CFG.gridV;
            const xBottom = W * .04 + tt * W * .92;
            const isCentre = Math.abs(tt - .5) < .15;
            ctx.strokeStyle = `rgba(67,97,238,${.05 + (isCentre ? .025 : 0)})`;
            ctx.lineWidth   = .5;
            ctx.beginPath();
            ctx.moveTo(vpX, vpY);
            ctx.lineTo(xBottom, H + 10);
            ctx.stroke();
        }

        ctx.restore();
    }

    // ── DRAW NODES & CONNECTIONS ──────────────────────────────────────────────
    function drawNodes() {
        // Connections (desktop only)
        if (CFG.connectionR > 0) {
            const r2 = CFG.connectionR * CFG.connectionR;
            ctx.save();
            ctx.lineWidth = .45;
            for (let i = 0; i < nodes.length; i++) {
                for (let j = i + 1; j < nodes.length; j++) {
                    const a = nodes[i], b = nodes[j];
                    const dx = b.x - a.x, dy = b.y - a.y;
                    const dSq = dx * dx + dy * dy;
                    if (dSq < r2) {
                        const pct = 1 - Math.sqrt(dSq) / CFG.connectionR;
                        ctx.strokeStyle = `rgba(67,97,238,${pct * .10})`;
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(b.x, b.y);
                        ctx.stroke();
                    }
                }
            }
            ctx.restore();
        }

        // Nodes
        nodes.forEach(n => {
            const pulse = Math.sin(globalT * n.ps + n.pp) * .5 + .5;
            const dx   = n.x - mxS, dy = n.y - myS;
            const glow = IS_MOBILE ? 0 : Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 180);
            const op   = Math.min(.88, n.op + glow * .5);
            const rad  = n.r * (1 + pulse * .4 + glow * 1.1);

            // Glow aura when near cursor
            if (glow > .08) {
                const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, rad * 5);
                g.addColorStop(0, `rgba(67,97,238,${glow * .18})`);
                g.addColorStop(1, 'rgba(67,97,238,0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(n.x, n.y, rad * 5, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.fillStyle = `rgba(67,97,238,${op})`;
            ctx.beginPath();
            ctx.arc(n.x, n.y, rad, 0, Math.PI * 2);
            ctx.fill();
        });

        // Particles (subtle purple dust)
        particles.forEach(p => {
            ctx.globalAlpha = p.op;
            ctx.fillStyle   = 'rgba(114,9,183,1)';
            ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); // Optimization: fillRect is 10x faster than arc pathing
        });
        ctx.globalAlpha = 1;
    }

    // ── PHYSICS UPDATE ────────────────────────────────────────────────────────
    function physics() {
        mxS = lerp(mxS, mxRaw, .05);
        myS = lerp(myS, myRaw, .05);

        nodes.forEach(n => {
            // Subtle cursor attraction (desktop only)
            if (!IS_MOBILE) {
                const dx = mxS - n.x, dy = myS - n.y;
                const d  = Math.sqrt(dx * dx + dy * dy);
                if (d < 220 && d > 0) {
                    const f = .012 / d;
                    n.vx += dx * f;
                    n.vy += dy * f;
                }
            }
            // Velocity cap + damping
            const spd = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
            if (spd > .8) { n.vx = n.vx / spd * .8; n.vy = n.vy / spd * .8; }
            n.vx *= .984; n.vy *= .984;
            n.x  += n.vx;  n.y  += n.vy;
            // Wrap
            if (n.x < -20) n.x = W + 20; else if (n.x > W + 20) n.x = -20;
            if (n.y < -20) n.y = H + 20; else if (n.y > H + 20) n.y = -20;
        });

        particles.forEach(p => {
            p.x += p.vx; p.y += p.vy;
            if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
            if (p.y < -10) p.y = H + 10; else if (p.y > H + 10) p.y = -10;
        });
    }

    // ── RADAR SWEEP ───────────────────────────────────────────────────────────
    function drawRadar() {
        if (!CFG.radar) return;
        radarAngle += .011;
        const cx = W - 82, cy = 146, r = 48;

        ctx.save();
        ctx.translate(cx, cy);

        // Rings
        ctx.strokeStyle = 'rgba(67,97,238,.22)';
        ctx.lineWidth   = 1;
        ctx.beginPath(); ctx.arc(0, 0, r,        0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(67,97,238,.10)';
        ctx.beginPath(); ctx.arc(0, 0, r * .55,  0, Math.PI * 2); ctx.stroke();

        // Cross-hairs
        ctx.strokeStyle = 'rgba(67,97,238,.10)';
        ctx.lineWidth   = .6;
        ctx.beginPath();
        ctx.moveTo(-r, 0); ctx.lineTo(r,  0);
        ctx.moveTo(0, -r); ctx.lineTo(0,  r);
        ctx.stroke();

        // Sweep sector + line
        ctx.rotate(radarAngle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, -Math.PI / 5, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(67,97,238,.10)';
        ctx.fill();

        ctx.strokeStyle = 'rgba(67,97,238,.65)';
        ctx.lineWidth   = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();

        ctx.restore();
    }

    // ── MAIN LOOP ─────────────────────────────────────────────────────────────
    function tick(ts) {
        if (!isRunning) return;
        const dt = ts - lastTs;
        if (dt >= frameMs) {
            lastTs   = ts - (dt % frameMs);
            globalT  = ts;
            ctx.clearRect(0, 0, W, H);
            physics();
            drawGrid();
            drawNodes();
            if (CFG.radar) drawRadar();
        }
        rafId = requestAnimationFrame(tick);
    }

    // ── VISIBILITY PAUSE (tab hidden OR hero scrolled off-screen) ─────────────
    let inView = true;
    let io = null;
    function updateRunning() {
        const shouldRun = inView && !document.hidden && !!canvas;
        if (shouldRun && !isRunning) {
            isRunning = true;
            rafId = requestAnimationFrame(tick);
        } else if (!shouldRun && isRunning) {
            isRunning = false;
            cancelAnimationFrame(rafId);
        }
    }
    function onVisibility() { updateRunning(); }

    // ── PUBLIC API ────────────────────────────────────────────────────────────
    window.InstrHeroEngine = {
        init(canvasEl) {
            if (REDUCED) return;
            canvas = canvasEl;
            ctx    = canvas.getContext('2d');
            resize();

            window.addEventListener('resize', resize, { passive: true });
            document.addEventListener('visibilitychange', onVisibility);

            // §5.4 + perf: pause the canvas loop AND the SVG HUD spin when the
            // hero scrolls out of view (not just when the tab is hidden).
            const heroSection = canvas.closest('.instr-hero-section');
            if ('IntersectionObserver' in window && heroSection) {
                io = new IntersectionObserver((entries) => {
                    inView = entries[0].isIntersecting;
                    heroSection.classList.toggle('instr-hero-paused', !inView);
                    updateRunning();
                }, { threshold: 0 });
                io.observe(heroSection);
            }

            if (!IS_MOBILE) {
                document.addEventListener('mousemove', e => {
                    mxRaw = e.clientX;
                    myRaw = e.clientY;
                }, { passive: true });
            }

            isRunning = true;
            rafId = requestAnimationFrame(tick);
        },

        destroy() {
            isRunning = false;
            cancelAnimationFrame(rafId);
            if (io) { io.disconnect(); io = null; }
            window.removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', onVisibility);
            canvas = null;
            ctx    = null;
        }
    };
})();
