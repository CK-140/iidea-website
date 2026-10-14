/* mediaPage.js — iIDEA Media (videos, podcast trailers and creator insights)
 *   1. MediaBgCanvas   — single fixed 2D canvas behind both media pages:
 *                        smoke/fog sprites + giant rotating HUD ring + embers.
 *                        Scroll-reactive, theme-aware (game-mode / light).
 *   2. initMediaPage   — timeline listing: data-driven cards with author chips,
 *                        topic × author × year filters, scroll-drawn spine +
 *                        travelling orb, clip-path thumb reveals, magnetic pills.
 *   3. initArticlePage — article view from ?post=<slug>: hero image / YouTube
 *                        facade, sticky recent-posts sidebar, author card,
 *                        reading progress, per-post SEO injection.
 *
 * Performance notes (mirrors homeCanvas.js approach):
 *   - All gradients, fog and ring artwork pre-rendered offscreen; the hot loop
 *     is drawImage + fillRect only. Zero shadowBlur, zero per-frame allocation.
 *   - DPR capped (1.25 desktop / 1 mobile), 30 fps cap on mobile.
 *   - RAF returns early when canvas is hidden; loop fully destroyed on leave.
 *   - prefers-reduced-motion → one static draw, no loop, no hide-then-reveal
 *     animations (main.js freezes the GSAP global timeline in that mode).
 */
(function () {
    'use strict';

    const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SITE = 'https://iidea.co.in/';

    const TOPIC_META = {
        industry: { label: 'INDUSTRY',        action: 'READ ARTICLE' },
        guidance: { label: 'CAREER GUIDANCE', action: 'READ ARTICLE' },
        craft:    { label: 'DESIGN CRAFT',    action: 'READ ARTICLE' },
        news:     { label: 'INSTITUTE NEWS',  action: 'READ ARTICLE' },
    };

    const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    function fmtDate(iso) {
        const [y, m, d] = iso.split('-').map(Number);
        return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`;
    }

    function getPosts() {
        return (window.MEDIA_POSTS || []).slice()
            .sort((a, b) => (b.uploadDate || b.date).localeCompare(a.uploadDate || a.date));
    }

    function getAuthor(post) {
        const A = window.MEDIA_AUTHORS || {};
        return A[post.author] || A['iidea-editorial'] ||
            { name: 'iIDEA', role: '', photo: null, bio: '', linkedin: '', page: 'about.html' };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // MediaBgCanvas v2 — fog + rotating HUD ring + embers
    // ─────────────────────────────────────────────────────────────────────────

    const PALETTES = {
        dark: {
            bgTop: '#04060f', bgBot: '#090d1d',
            dot: 'rgba(255,255,255,0.04)',
            comp: 'lighter',
            fogA: 0.14, ringA: 0.26, embA: 0.55,
            fogTints: [[0, 255, 204], [150, 80, 255], [70, 110, 255]],
            ring: '0,255,204',
            vig: 'rgba(0,0,0,0.55)',
        },
        light: {
            bgTop: '#f8f9ff', bgBot: '#e9edfb',
            dot: 'rgba(15,23,42,0.05)',
            comp: 'source-over',
            fogA: 0.10, ringA: 0.16, embA: 0.45,
            fogTints: [[67, 97, 238], [124, 58, 237], [90, 130, 245]],
            ring: '67,97,238',
            vig: 'rgba(30,46,122,0.10)',
        },
    };

    class MediaBgCanvas {
        constructor(canvas, opts = {}) {
            this.cv = canvas;
            this.ctx = canvas.getContext('2d', { alpha: false });
            this.calm = !!opts.calm;            // article pages: quieter scene
            this.isMobile = window.innerWidth < 768;
            this.dpr = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1 : 1.25);
            this.raf = null;
            this._lastT = 0;
            this.t0 = performance.now();
            this.scrollP = 0;
            this.scrollV = 0;
            this._lastY = window.scrollY;
            this._theme = '';
            this._fogs = [];                    // sprite instances {spr, baseX, baseY, depth, drift, scale}
            this._embers = [];

            this._resize = this._onResize.bind(this);
            this._loop = this._loop.bind(this);
            window.addEventListener('resize', this._resize);

            this._onResize();
            if (REDUCED) { this._drawStatic(); return; }
            this.raf = requestAnimationFrame(this._loop);
        }

        _pal() {
            return document.body.classList.contains('game-mode') ? PALETTES.dark : PALETTES.light;
        }

        _onResize() {
            if (document.body.classList.contains('menu-open')) return;
            this.isMobile = window.innerWidth < 768;
            this.W = window.innerWidth;
            this.H = window.innerHeight;
            this.cv.width = this.W * this.dpr;
            this.cv.height = this.H * this.dpr;
            this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            this._theme = '';                   // force rebuild on next frame
            if (REDUCED) this._drawStatic();
        }

        _offscreen(w, h) {
            return (typeof OffscreenCanvas !== 'undefined')
                ? new OffscreenCanvas(w, h)
                : Object.assign(document.createElement('canvas'), { width: w, height: h });
        }

        // Pre-render: bg gradient + dot grid + vignette, fog sprites, ring sprites
        _rebuildStatic() {
            const pal = this._pal();
            const W = this.W, H = this.H;

            // ── Base ──
            const bg = this._offscreen(W, H);
            const bctx = bg.getContext('2d');
            const g = bctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, pal.bgTop);
            g.addColorStop(1, pal.bgBot);
            bctx.fillStyle = g;
            bctx.fillRect(0, 0, W, H);
            bctx.fillStyle = pal.dot;
            const step = 46;
            for (let x = step / 2; x < W; x += step)
                for (let y = step / 2; y < H; y += step)
                    bctx.fillRect(x, y, 1.3, 1.3);
            // Edge vignette baked into the base — zero per-frame cost
            const vg = bctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
            vg.addColorStop(0, 'rgba(0,0,0,0)');
            vg.addColorStop(1, pal.vig);
            bctx.fillStyle = vg;
            bctx.fillRect(0, 0, W, H);
            this._bg = bg;

            // ── Fog sprites: irregular smoke silhouettes from stamped radials ──
            const FOG_N = this.calm
                ? (this.isMobile ? 1 : 2)
                : (this.isMobile ? 2 : 3);
            const SZ = 512;
            this._fogs = [];
            // Deterministic pseudo-random so the scene is stable across rebuilds
            let seed = 7;
            const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            for (let i = 0; i < FOG_N; i++) {
                const spr = this._offscreen(SZ, SZ);
                const sc = spr.getContext('2d');
                const [r, gg, b] = pal.fogTints[i % pal.fogTints.length];
                for (let k = 0; k < 9; k++) {
                    const px = SZ * (0.25 + rnd() * 0.5);
                    const py = SZ * (0.3 + rnd() * 0.4);
                    const rad = SZ * (0.12 + rnd() * 0.22);
                    const rg = sc.createRadialGradient(px, py, 0, px, py, rad);
                    rg.addColorStop(0, `rgba(${r},${gg},${b},${0.10 + rnd() * 0.10})`);
                    rg.addColorStop(1, `rgba(${r},${gg},${b},0)`);
                    sc.fillStyle = rg;
                    sc.fillRect(0, 0, SZ, SZ);
                }
                this._fogs.push({
                    spr,
                    baseX: W * (0.1 + rnd() * 0.8),
                    baseY: H * (0.2 + rnd() * 0.6),
                    depth: 0.25 + i * 0.3,             // scroll parallax factor
                    driftS: 0.00006 + rnd() * 0.00007, // horizontal sway speed
                    ph: rnd() * Math.PI * 2,
                    scale: (this.isMobile ? 1.6 : 2.4) + rnd() * 0.8,
                });
            }

            // ── HUD ring sprites (Hellblade rune-ring, iIDEA visual language) ──
            const RS = Math.min(1024, Math.min(W, H) * 0.85) | 0;
            const half = RS / 2, rc = pal.ring;

            const outer = this._offscreen(RS, RS);
            const oc = outer.getContext('2d');
            oc.translate(half, half);
            // Main dashed circle
            oc.strokeStyle = `rgba(${rc},0.55)`;
            oc.lineWidth = 1.5;
            oc.setLineDash([12, 9]);
            oc.beginPath(); oc.arc(0, 0, half * 0.94, 0, Math.PI * 2); oc.stroke();
            // 24 tick marks
            oc.setLineDash([]);
            oc.strokeStyle = `rgba(${rc},0.7)`;
            oc.lineWidth = 2;
            for (let i = 0; i < 24; i++) {
                const a = (i / 24) * Math.PI * 2;
                const long = i % 6 === 0;
                const r1 = half * (long ? 0.84 : 0.88), r2 = half * 0.93;
                oc.beginPath();
                oc.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
                oc.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
                oc.stroke();
            }
            // Crosshair stubs at the cardinal points
            oc.lineWidth = 1.5;
            oc.strokeStyle = `rgba(${rc},0.5)`;
            for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI * 2;
                oc.beginPath();
                oc.moveTo(Math.cos(a) * half * 0.98, Math.sin(a) * half * 0.98);
                oc.lineTo(Math.cos(a) * half * 0.999, Math.sin(a) * half * 0.999);
                oc.stroke();
            }
            // Faint outer halo circle
            oc.strokeStyle = `rgba(${rc},0.14)`;
            oc.lineWidth = 1;
            oc.beginPath(); oc.arc(0, 0, half * 0.999, 0, Math.PI * 2); oc.stroke();
            this._ringOuter = outer;

            const inner = this._offscreen(RS, RS);
            const ic = inner.getContext('2d');
            ic.translate(half, half);
            ic.strokeStyle = `rgba(${rc},0.40)`;
            ic.lineWidth = 1.2;
            ic.setLineDash([5, 14]);
            ic.beginPath(); ic.arc(0, 0, half * 0.64, 0, Math.PI * 2); ic.stroke();
            ic.setLineDash([]);
            ic.strokeStyle = `rgba(${rc},0.22)`;
            ic.beginPath(); ic.arc(0, 0, half * 0.52, 0, Math.PI * 2); ic.stroke();
            // Centre reticle
            ic.strokeStyle = `rgba(${rc},0.45)`;
            ic.lineWidth = 1;
            ic.beginPath(); ic.moveTo(-half * 0.06, 0); ic.lineTo(half * 0.06, 0); ic.stroke();
            ic.beginPath(); ic.moveTo(0, -half * 0.06); ic.lineTo(0, half * 0.06); ic.stroke();
            ic.beginPath(); ic.arc(0, 0, half * 0.025, 0, Math.PI * 2); ic.stroke();
            this._ringInner = inner;
            this._ringSize = RS;

            // ── Ember fill styles ──
            const [er, eg, eb] = pal.fogTints[0];
            this._emberFs = `rgba(${er},${eg},${eb},${pal.embA})`;
            if (!this._embers.length) this._spawnEmbers();

            this._palCache = pal;
        }

        _spawnEmbers() {
            const n = this.calm
                ? (this.isMobile ? 12 : 22)
                : (this.isMobile ? 22 : 48);
            this._embers = Array.from({ length: n }, () => this._ember(true));
        }

        _ember(anyY) {
            return {
                x: Math.random() * this.W,
                y: anyY ? Math.random() * this.H : this.H + 8,
                vy: 0.25 + Math.random() * 0.55,
                drift: (Math.random() - 0.5) * 0.25,
                r: 0.7 + Math.random() * 1.5,
                tw: Math.random() * Math.PI * 2,
            };
        }

        _drawScene(t, p, vKick) {
            const ctx = this.ctx, W = this.W, H = this.H;
            const pal = this._palCache;

            ctx.drawImage(this._bg, 0, 0, W, H);

            // Fog — drift + scroll parallax
            ctx.save();
            ctx.globalCompositeOperation = pal.comp;
            ctx.globalAlpha = pal.fogA;
            for (const f of this._fogs) {
                const sz = 512 * f.scale;
                const x = f.baseX + Math.sin(t * f.driftS + f.ph) * W * 0.08 - sz / 2;
                const y = f.baseY - p * H * f.depth - sz / 2;
                // Wrap vertically so fog never fully scrolls away
                const wy = ((y % (H + sz)) + (H + sz)) % (H + sz) - sz;
                ctx.drawImage(f.spr, x, wy, sz, sz);
            }
            ctx.restore();

            // HUD ring — slow rotation + scroll-driven angle, counter-rotating inner
            const RS = this._ringSize;
            const cx = W / 2, cy = H * 0.46 + p * H * 0.10;
            const baseA = pal.ringA * (1 + Math.min(0.4, Math.abs(vKick) * 0.02));
            ctx.save();
            ctx.globalAlpha = baseA;
            ctx.translate(cx, cy);
            ctx.rotate(t * 0.00006 + p * Math.PI * 0.45);
            ctx.drawImage(this._ringOuter, -RS / 2, -RS / 2);
            ctx.rotate(-(t * 0.00014 + p * Math.PI * 0.9));
            ctx.drawImage(this._ringInner, -RS / 2, -RS / 2);
            ctx.restore();
        }

        _drawStatic() {
            this._rebuildStatic();
            this._drawScene(0, 0.25, 0);
        }

        _loop(now) {
            this.raf = requestAnimationFrame(this._loop);
            if (this.cv.style.display === 'none') return;          // GPU idle when hidden
            const budget = this.isMobile ? 33 : 0;
            if (now - this._lastT < budget) return;
            const dt = this._lastT ? Math.min((now - this._lastT) / 16.67, 4) : 1;
            this._lastT = now;

            // Theme can flip at runtime (toggle button) — rebuild lazily
            const theme = document.body.classList.contains('game-mode') ? 'd' : 'l';
            if (theme !== this._theme) { this._theme = theme; this._rebuildStatic(); }

            // Smoothed scroll progress + velocity
            const doc = document.documentElement;
            const max = Math.max(1, doc.scrollHeight - innerHeight);
            const tgt = Math.min(1, Math.max(0, scrollY / max));
            this.scrollP += (tgt - this.scrollP) * (1 - Math.pow(0.88, dt));
            const v = scrollY - this._lastY;
            this._lastY = scrollY;
            this.scrollV += (v - this.scrollV) * 0.12;
            const vKick = Math.max(-18, Math.min(18, this.scrollV * 0.55));

            this._drawScene(now, this.scrollP, vKick);

            // Embers — rise, twinkle, streak with scroll velocity
            const ctx = this.ctx, W = this.W, H = this.H;
            ctx.fillStyle = this._emberFs;
            for (const e of this._embers) {
                e.y -= (e.vy * dt) + vKick * 0.04 * e.vy;
                e.x += e.drift * dt;
                e.tw += 0.04 * dt;
                if (e.y < -10 || e.x < -10 || e.x > W + 10) Object.assign(e, this._ember(false));
                if (e.y > H + 20) e.y = -8;
                ctx.globalAlpha = 0.35 + Math.sin(e.tw) * 0.3;
                const streak = Math.abs(vKick) > 4 ? Math.min(10, Math.abs(vKick) * 0.5) : 0;
                ctx.fillRect(e.x, e.y, e.r, e.r + streak);
            }
            ctx.globalAlpha = 1;
        }

        destroy() {
            if (this.raf) cancelAnimationFrame(this.raf);
            this.raf = null;
            window.removeEventListener('resize', this._resize);
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Shared helpers
    // ─────────────────────────────────────────────────────────────────────────

    function pushCleanup(fn) {
        if (!window.__cleanupRegistry) window.__cleanupRegistry = [];
        window.__cleanupRegistry.push(fn);
    }

    function startCanvas(container, opts) {
        const cv = container.querySelector('.media-bg-canvas');
        if (!cv) return null;
        const engine = new MediaBgCanvas(cv, opts);
        pushCleanup(() => engine.destroy());
        return engine;
    }

    // ── SEO head-tag manager ─────────────────────────────────────────────────
    // Injects tags marked data-media-seo; idempotent; removal + restoration of
    // the page's own meta description is registered in the cleanup registry,
    // which Barba's leave() hook drains before every navigation.
    // Replace page-owned metadata during Barba navigation, restoring the host
    // page's metadata on leave. Avoid duplicate canonicals and Open Graph tags.
    function applyMediaSeo(tags) {
        document.head.querySelectorAll('[data-media-seo]').forEach(el => el.remove());
        const detached = [];
        tags.forEach(t => {
            let selector = null;
            if (t.tag === 'meta') {
                const key = t.attrs.name ? 'name' : 'property';
                selector = `meta[${key}="${t.attrs[key]}"]`;
            } else if (t.tag === 'link') selector = `link[rel="${t.attrs.rel}"]`;
            else if (t.tag === 'script') selector = 'script[type="application/ld+json"]';
            if (selector) document.head.querySelectorAll(selector).forEach(el => {
                if (!el.hasAttribute('data-media-seo')) { detached.push(el); el.remove(); }
            });
            const el = document.createElement(t.tag);
            Object.entries(t.attrs || {}).forEach(([k, v]) => el.setAttribute(k, v));
            if (t.text) el.textContent = t.text;
            el.setAttribute('data-media-seo', '1');
            document.head.appendChild(el);
        });
        pushCleanup(() => {
            document.head.querySelectorAll('[data-media-seo]').forEach(el => el.remove());
            detached.forEach(el => document.head.appendChild(el));
        });
    }

    function escapeHTML(value) {
        return String(value || '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }
    function postHref(post) { return post.url || `article.html?post=${encodeURIComponent(post.slug)}`; }
    function authorJsonLd(author) {
        return {
            '@type': author.organization ? 'Organization' : 'Person',
            name: author.name,
            url: /^https?:/.test(author.page) ? author.page : SITE + author.page,
            sameAs: [/^https?:/.test(author.page) ? author.page : author.social || author.linkedin].filter(Boolean),
        };
    }
    function videoJsonLd(post) {
        const video = {
            '@type': 'VideoObject', '@id': SITE + postHref(post) + '#video',
            name: post.title, description: post.excerpt,
            thumbnailUrl: [SITE + (post.media.poster || post.media.src)],
            uploadDate: post.uploadDate || post.date,
            duration: `PT${post.seconds}S`, inLanguage: post.language || 'en',
            url: SITE + postHref(post), sameAs: post.sourceUrl,
            author: authorJsonLd(getAuthor(post)), transcript: post.transcriptText,
        };
        if (post.media.type === 'youtube') video.embedUrl = `https://www.youtube.com/embed/${post.media.id}`;
        else video.contentUrl = SITE + post.media.src;
        return video;
    }
    function seoTags(post) {
        const url = SITE + (post ? postHref(post) : 'media.html');
        const title = post ? `${post.title} | iIDEA Media` : 'iIDEA Media | Game Design Videos, Podcasts and Creator Insights';
        const description = post ? post.excerpt : 'Watch iIDEA podcast trailers, game development insights and gaming creator commentary. Explore summaries and transcripts from the original videos.';
        const image = SITE + (post ? post.media.poster || post.media.src : 'assets/images/media/beyond-the-game-logo-v2.webp');
        const tags = [
            {tag:'link',attrs:{rel:'canonical',href:url}},
            {tag:'meta',attrs:{name:'description',content:description}},
            {tag:'meta',attrs:{name:'robots',content:'index, follow'}},
            ...Object.entries({'og:type':post?'article':'website','og:title':title,'og:description':description,'og:url':url,'og:image':image,'og:image:width':'1280','og:image:height':'720','og:image:alt':post?post.media.alt:'Beyond the Game, the iIDEA podcast series','og:site_name':'iIDEA','og:locale':'en_IN'}).map(([property,content])=>({tag:'meta',attrs:{property,content}})),
            ...Object.entries({'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:image':image,'twitter:image:alt':post?post.media.alt:'Beyond the Game, the iIDEA podcast series'}).map(([name,content])=>({tag:'meta',attrs:{name,content}})),
        ];
        const crumbs = [{'@type':'ListItem',position:1,name:'Home',item:SITE},{'@type':'ListItem',position:2,name:'Media',item:SITE+'media.html'}];
        let graph;
        if (post) {
            const video = videoJsonLd(post);
            crumbs.push({'@type':'ListItem',position:3,name:post.title,item:url});
            graph = [{'@type':'Article',headline:post.title,description:post.excerpt,image,datePublished:post.uploadDate||post.date,dateModified:'2026-10-03',author:authorJsonLd(getAuthor(post)),publisher:{'@type':'Organization',name:'iIDEA',url:SITE},mainEntityOfPage:url,video:{'@id':video['@id']}},video];
            tags.push({tag:'meta',attrs:{property:'article:published_time',content:post.uploadDate||post.date}});
        } else {
            graph = [{'@type':'CollectionPage',name:'iIDEA Media',url,description,mainEntity:{'@type':'ItemList',itemListElement:getPosts().map((p,i)=>({'@type':'ListItem',position:i+1,url:SITE+postHref(p),name:p.title}))}}];
        }
        graph.push({'@type':'BreadcrumbList',itemListElement:crumbs});
        tags.push({tag:'script',attrs:{type:'application/ld+json'},text:JSON.stringify({'@context':'https://schema.org','@graph':graph})});
        return tags;
    }
    function cardHTML(post, side, idx) {
        const meta = TOPIC_META[post.topic] || TOPIC_META.news;
        const author = getAuthor(post);
        const url = escapeHTML(postHref(post));
        return `<article class="mt-card" data-side="${side % 2 ? 'right' : 'left'}">
            <span class="mt-node" aria-hidden="true"></span>
            <div class="mt-tilt">
                <a class="mt-watch" href="${escapeHTML(post.sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Watch ${escapeHTML(post.title)} on ${post.platform} (opens in a new tab)">${thumbHTML(post, idx)}</a>
                <div class="mt-info">
                    <div class="mt-meta">
                        <span class="mt-cat mt-cat--${post.topic}">${post.archived ? 'ARCHIVED CAMPAIGN' : meta.label}</span>
                        <span class="mt-date">${fmtDate(post.date)}</span>
                        <span class="mt-dur">${post.duration}</span>
                    </div>
                    <h3 class="mt-title"><a href="${url}">${escapeHTML(post.title)}</a></h3>
                    <p class="mt-excerpt">${escapeHTML(post.excerpt)}</p>
                    <span class="mt-author">${avatarHTML(author, 22)}<span>${escapeHTML(author.name.toUpperCase())}</span></span>
                    <div class="mt-action-row">
                        <a class="mt-action" href="${escapeHTML(post.sourceUrl)}" target="_blank" rel="noopener noreferrer">WATCH ${post.platform === 'Instagram' ? 'REEL' : 'SHORT'} <span class="mt-arrow">↗</span></a>
                        <a class="mt-action" href="${url}">TRANSCRIPT <span class="mt-arrow">→</span></a>
                    </div>
                </div>
            </div>
        </article>`;
    }
    function authorHTML(post) {
        const author = getAuthor(post);
        const external = /^https?:/.test(author.page);
        return `<div class="ma-author-photo">${avatarHTML(author,84)}</div>
            <div class="ma-author-info">
                <span class="ma-author-label">${author.organization ? 'FROM' : 'FEATURED CREATOR'}</span>
                <h3>${escapeHTML(author.name)}</h3>
                <span class="ma-author-role">${escapeHTML(author.role)}</span>
                <p>${escapeHTML(author.bio)}</p>
                <div class="ma-author-links">
                    <a href="${escapeHTML(author.page)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHTML(author.pageLabel || 'MEET THE INSTRUCTORS')} →</a>
                    <a href="${escapeHTML(author.social)}" target="_blank" rel="noopener noreferrer">${escapeHTML(author.socialLabel)} ↗</a>
                </div>
            </div>`;
    }
    function metaHTML(post) {
        const author = getAuthor(post), meta = TOPIC_META[post.topic] || TOPIC_META.news;
        return `<span class="mt-cat mt-cat--${post.topic}">${post.archived ? 'ARCHIVED CAMPAIGN' : meta.label}</span>
            <span class="ma-meta-author">${avatarHTML(author,24)}<span>${escapeHTML(author.name.toUpperCase())}</span></span>
            <span class="mt-date">${fmtDate(post.date)}</span><span class="mt-dur">${post.duration}</span>`;
    }

    // ── Avatar / thumb markup ────────────────────────────────────────────────

    function avatarHTML(author, size) {
        if (author.photo) {
            return `<img class="m-avatar" src="${author.photo}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`;
        }
        const initial = author.organization ? 'i' : escapeHTML(author.name.charAt(0));
        return `<span class="m-avatar m-avatar--mono" style="width:${size}px;height:${size}px" aria-hidden="true">${initial}</span>`;
    }

    function thumbHTML(post, idx) {
        const meta = TOPIC_META[post.topic] || TOPIC_META.news;
        const src = post.media && (post.media.poster || (post.media.type === 'image' && post.media.src));
        if (src) {
            return `<div class="mt-thumb">
                <img src="${escapeHTML(src)}" alt="${escapeHTML(post.media.alt || post.title)}" width="1280" height="720" loading="lazy" decoding="async">
            </div>`;
        }
        const v = idx % 4;
        const num = String(idx + 1).padStart(2, '0');
        return `<div class="mt-thumb mt-poster mt-poster--v${v}">
            <span class="mt-poster-num" aria-hidden="true">${num}</span>
            <span class="mt-poster-cat" aria-hidden="true">${meta.label}</span>
        </div>`;
    }

    // ── Scramble-in text (custom — ScrambleText is a paid GSAP plugin) ──────
    const SCRAMBLE_CHARS = '#@/\\<>+=_';
    function scrambleIn(el) {
        if (REDUCED || !el || el._scrambled) return;
        el._scrambled = true;
        const original = el.textContent;
        const dur = 700, t0 = performance.now();
        const tick = () => {
            const p = Math.min(1, (performance.now() - t0) / dur);
            const settled = Math.floor(original.length * p);
            let out = original.slice(0, settled);
            for (let i = settled; i < original.length; i++) {
                out += original[i] === ' ' ? ' '
                    : SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
            }
            el.textContent = out;
            if (p >= 1) gsap.ticker.remove(tick);
        };
        gsap.ticker.add(tick);
        pushCleanup(() => { gsap.ticker.remove(tick); el.textContent = original; });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. Listing page — window.initMediaPage(container)
    // ─────────────────────────────────────────────────────────────────────────

    window.initMediaPage = function (container) {
        if (!container || container._mediaInited) return;
        container._mediaInited = true;
        gsap.registerPlugin(ScrollTrigger);

        const posts = getPosts();
        const listEl = container.querySelector('#media-timeline-list');
        const tlSection = container.querySelector('.mp-timeline');
        const spineProg = container.querySelector('.mp-spine-progress');
        const orb = container.querySelector('.mp-spine-orb');
        const countEl = container.querySelector('#mp-count');
        const emptyEl = container.querySelector('.mp-empty');
        if (!listEl) return;

        startCanvas(container, { calm: false });

        // ── Build year + author pills from data ─────────────────────────────
        const years = [...new Set(posts.map(p => p.date.slice(0, 4)))].sort().reverse();
        const yearWrap = container.querySelector('#mp-year-pills');
        if (yearWrap) {
            yearWrap.innerHTML = `<span class="mp-pill-label">YEAR</span>`
                + `<button class="mp-pill mp-pill--year is-active" data-year="all">ALL</button>`
                + years.map(y => `<button class="mp-pill mp-pill--year" data-year="${y}">${y}</button>`).join('');
        }
        const authorWrap = container.querySelector('#mp-author-pills');
        if (authorWrap) {
            const used = [...new Set(posts.map(p => p.author))];
            authorWrap.innerHTML = `<span class="mp-pill-label">CREATOR</span>`
                + `<button class="mp-pill is-active" data-author="all">ALL</button>`
                + used.map(k => {
                    const a = (window.MEDIA_AUTHORS || {})[k];
                    if (!a) return '';
                    const last = (k === 'gamers-ecg' ? a.name : a.name.split(' ').pop()).toUpperCase();
                    return `<button class="mp-pill mp-pill--author" data-author="${k}">${avatarHTML(a, 20)}<span>${last}</span></button>`;
                }).join('');
        }

        let curTopic = 'all', curAuthor = 'all', curYear = 'all';
        let cardTriggers = [];

        function visiblePosts() {
            return posts.filter(p =>
                (curTopic === 'all' || p.topic === curTopic) &&
                (curAuthor === 'all' || p.author === curAuthor) &&
                (curYear === 'all' || p.date.slice(0, 4) === curYear));
        }

        // ── Render timeline cards + ghost year markers ──────────────────────
        function render() {
            const vis = visiblePosts();
            let html = '', side = 0, lastYear = '';
            vis.forEach(post => {
                const y = post.date.slice(0, 4);
                if (y !== lastYear) {
                    lastYear = y;
                    html += `<div class="mt-year" aria-hidden="true"><span>${y}</span></div>`;
                }
                html += cardHTML(post, side, posts.indexOf(post));
                side++;
            });
            listEl.innerHTML = html;
            if (emptyEl) emptyEl.style.display = vis.length ? 'none' : '';
            if (countEl) {
                const yy = vis.map(p => p.date.slice(0, 4));
                const lo = Math.min(...yy), hi = Math.max(...yy);
                const range = lo === hi ? lo : `${lo} to ${hi}`;
                countEl.textContent = vis.length
                    ? `${String(vis.length).padStart(2, '0')} ${vis.length === 1 ? 'ENTRY' : 'ENTRIES'} // ${range}`
                    : 'NO SIGNAL';
            }
        }

        // ── Card reveal animations (rebuilt after every filter render) ──────
        // GSAP only animates the outer .mt-card (x/y/alpha); the ±1.5deg base
        // rotation lives in CSS on the inner .mt-tilt, so transforms never clash.
        function revealCard(card, immediate) {
            const thumb = card.querySelector('.mt-thumb');
            const fromLeft = card.dataset.side === 'left';
            card.classList.add('is-live');
            gsap.to(card, {
                autoAlpha: 1, y: 0, x: 0,
                duration: immediate ? 0.55 : 0.85, ease: 'power3.out',
            });
            if (thumb) {
                gsap.fromTo(thumb,
                    { clipPath: fromLeft ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)' },
                    { clipPath: 'inset(0 0% 0 0%)', duration: 0.9, ease: 'power3.inOut', clearProps: 'clipPath' });
            }
        }

        function bindReveals(staggerInViewport) {
            cardTriggers.forEach(st => st.kill());
            cardTriggers = [];
            if (REDUCED) return;

            const cards = [...listEl.querySelectorAll('.mt-card')];
            const yearsEls = listEl.querySelectorAll('.mt-year');
            if (yearsEls.length) gsap.set(yearsEls, { autoAlpha: 0 });

            let inViewDelay = 0;
            cards.forEach(card => {
                gsap.set(card, { autoAlpha: 0, y: 56, x: card.dataset.side === 'right' ? 40 : -40 });
                const inView = card.getBoundingClientRect().top < innerHeight * 0.95;
                if (staggerInViewport && inView) {
                    // Already on screen after a filter — reveal now, staggered
                    gsap.delayedCall(inViewDelay, () => revealCard(card, true));
                    inViewDelay += 0.07;
                } else {
                    cardTriggers.push(ScrollTrigger.create({
                        trigger: card, start: 'top 88%',
                        onEnter: () => revealCard(card, false),
                        // Reset below the viewport so the reveal replays on the
                        // next pass — keeps the journey alive scrolling back up
                        onLeaveBack: () => gsap.set(card, { autoAlpha: 0, y: 56, x: card.dataset.side === 'right' ? 40 : -40 }),
                    }));
                }
            });
            yearsEls.forEach(el => {
                cardTriggers.push(ScrollTrigger.create({
                    trigger: el, start: 'top 92%',
                    onEnter: () => gsap.to(el, { autoAlpha: 1, duration: 1.1, ease: 'power2.out' }),
                    onLeaveBack: () => gsap.set(el, { autoAlpha: 0 }),
                }));
            });
            requestAnimationFrame(() => ScrollTrigger.refresh());
        }

        // ── Spine line + travelling orb (scrubbed) ──────────────────────────
        if (!REDUCED && tlSection && spineProg && orb) {
            gsap.fromTo(spineProg, { scaleY: 0 }, {
                scaleY: 1, ease: 'none',
                scrollTrigger: { trigger: tlSection, start: 'top 72%', end: 'bottom 78%', scrub: 0.5 },
            });
            gsap.fromTo(orb, { y: 0 }, {
                y: () => {
                    const spine = container.querySelector('.mp-spine');
                    return spine ? spine.offsetHeight - 14 : 0;
                },
                ease: 'none',
                scrollTrigger: {
                    trigger: tlSection, start: 'top 72%', end: 'bottom 78%',
                    scrub: 0.5, invalidateOnRefresh: true,
                },
            });
        } else if (spineProg) {
            spineProg.style.transform = 'scaleY(1)';
        }

        // ── Filter pills ─────────────────────────────────────────────────────
        const filterBar = container.querySelector('.mp-filters');

        function onPill(e) {
            const btn = e.target.closest('.mp-pill');
            if (!btn) return;
            const group = btn.closest('.mp-pill-group');
            group.querySelectorAll('.mp-pill').forEach(b => b.classList.remove('is-active'));
            btn.classList.add('is-active');
            if (btn.dataset.cat) curTopic = btn.dataset.cat;
            if (btn.dataset.author) curAuthor = btn.dataset.author;
            if (btn.dataset.year) curYear = btn.dataset.year;

            if (REDUCED) { render(); return; }
            const oldCards = listEl.querySelectorAll('.mt-card, .mt-year');
            if (!oldCards.length) { render(); bindReveals(true); return; }
            gsap.to(oldCards, {
                autoAlpha: 0, y: 16, duration: 0.18, stagger: 0.02, ease: 'power2.in',
                onComplete: () => { render(); bindReveals(true); },
            });
        }
        if (filterBar) filterBar.addEventListener('click', onPill);
        pushCleanup(() => { if (filterBar) filterBar.removeEventListener('click', onPill); });

        // ── Magnetic pills (desktop pointers only) ──────────────────────────
        const MAGNETIC = window.matchMedia('(min-width: 1025px) and (hover: hover)').matches && !REDUCED;
        if (MAGNETIC && filterBar) {
            const qt = new WeakMap();
            const getQ = pill => {
                let q = qt.get(pill);
                if (!q) {
                    q = {
                        x: gsap.quickTo(pill, 'x', { duration: 0.3, ease: 'power3.out' }),
                        y: gsap.quickTo(pill, 'y', { duration: 0.3, ease: 'power3.out' }),
                    };
                    qt.set(pill, q);
                }
                return q;
            };
            let lastPill = null;
            const onMove = e => {
                const pill = e.target.closest('.mp-pill');
                if (lastPill && lastPill !== pill) {
                    const q0 = getQ(lastPill); q0.x(0); q0.y(0);
                }
                lastPill = pill;
                if (!pill) return;
                const r = pill.getBoundingClientRect();
                const q = getQ(pill);
                q.x(Math.max(-6, Math.min(6, (e.clientX - r.left - r.width / 2) * 0.25)));
                q.y(Math.max(-6, Math.min(6, (e.clientY - r.top - r.height / 2) * 0.35)));
            };
            const onLeave = () => {
                if (lastPill) { const q = getQ(lastPill); q.x(0); q.y(0); lastPill = null; }
            };
            filterBar.addEventListener('pointermove', onMove, { passive: true });
            filterBar.addEventListener('pointerleave', onLeave, { passive: true });
            pushCleanup(() => {
                filterBar.removeEventListener('pointermove', onMove);
                filterBar.removeEventListener('pointerleave', onLeave);
            });
        }

        // ── Hero intro + scramble labels ─────────────────────────────────────
        const heroTitle = container.querySelector('.mp-hero-title');
        if (heroTitle && !REDUCED) {
            heroTitle.innerHTML = heroTitle.textContent.trim().split('')
                .map(c => `<span class="mp-ch"><span>${c === ' ' ? '&nbsp;' : c}</span></span>`).join('');
            const intro = gsap.timeline({ delay: 0.15 });
            intro.from(heroTitle.querySelectorAll('.mp-ch > span'),
                    { yPercent: 115, duration: 0.9, stagger: 0.045, ease: 'power4.out' })
                .from(container.querySelectorAll('.mp-hero-sub, .mp-hero-intro, #mp-count'),
                    { autoAlpha: 0, y: 18, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, '-=0.45')
                .from(container.querySelectorAll('.mp-pill-group'),
                    { autoAlpha: 0, y: 14, duration: 0.5, stagger: 0.1, ease: 'power2.out' }, '-=0.3');
            scrambleIn(container.querySelector('.mp-hero-eyebrow'));
            container.querySelectorAll('.mp-pill-label').forEach(scrambleIn);
        }

        document.title = 'iIDEA Media | Game Design Videos, Podcasts and Creator Insights';
        applyMediaSeo(seoTags(null));

        render();
        bindReveals(false);
        pushCleanup(() => { cardTriggers.forEach(st => st.kill()); cardTriggers = []; });
    };

    // ─────────────────────────────────────────────────────────────────────────
    // 3. Article page — window.initArticlePage(container)
    // ─────────────────────────────────────────────────────────────────────────

    function recentHTML(post, posts) {
        const recent = posts.filter(p => p.slug !== post.slug).slice(0, 5);
        return `<div class="ma-side-inner">
                <div class="ma-side-label">RECENT POSTS</div>
                ${recent.map(p => {
                    const m2 = TOPIC_META[p.topic] || TOPIC_META.news;
                    return `<a class="ma-side-row" href="${postHref(p)}">
                        <div class="ma-side-thumb">${thumbHTML(p, posts.indexOf(p))}</div>
                        <div class="ma-side-txt">
                            <span class="ma-side-cat">${p.archived ? 'ARCHIVED CAMPAIGN' : m2.label}</span>
                            <span class="ma-side-title">${p.title}</span>
                            <span class="mt-date">${fmtDate(p.date)}</span>
                        </div>
                    </a>`;
                }).join('')}
            </div>`;
    }

    function moreHTML(post, posts) {
        const others = posts.filter(p => p.slug !== post.slug).slice(0, 3);
        return others.map(p => {
                const m2 = TOPIC_META[p.topic] || TOPIC_META.news;
                return `<a class="ma-more-card" href="${postHref(p)}">
                    ${thumbHTML(p, posts.indexOf(p))}
                    <div>
                        <span class="mt-cat mt-cat--${p.topic}">${p.archived ? 'ARCHIVED CAMPAIGN' : m2.label}</span>
                        <h4>${p.title}</h4>
                        <span class="mt-date">${fmtDate(p.date)}</span>
                    </div>
                </a>`;
            }).join('');
    }

    function heroMediaHTML(post) {
        const m = post.media || {};
        if (m.type === 'video' && m.src) {
            return `<video class="ma-yt-iframe ma-local-video" controls playsinline preload="none" poster="${escapeHTML(m.poster)}" aria-label="${escapeHTML(post.title)}">
                <source src="${escapeHTML(m.src)}" type="video/mp4">
                ${m.captions ? `<track kind="captions" src="${escapeHTML(m.captions)}" srclang="${post.language}" label="${post.language === 'hi' ? 'Hindi / Hinglish' : 'English'}">` : ''}
                <a href="${escapeHTML(post.sourceUrl)}">Watch on Instagram</a>
            </video>`;
        }
        if (m.type === 'youtube' && m.id) {
            return `<button class="ma-yt-facade" data-yt="${m.id}" aria-label="Play ${escapeHTML(post.title)}">
                <img class="ma-hero-img" src="${escapeHTML(m.poster)}" alt="${escapeHTML(m.alt || post.title)}" width="1280" height="720" decoding="async">
                <span class="ma-play"><span class="ma-play-tri"></span></span>
                <span class="ma-play-hint">${escapeHTML(m.playLabel || 'PLAY VIDEO')}</span>
            </button>`;
        }
        return `<img class="ma-hero-img" src="${escapeHTML(m.src)}" alt="${escapeHTML(m.alt || post.title)}" decoding="async">`;
    }

    window.initArticlePage = function (container) {
        if (!container || container._mediaInited) return;
        container._mediaInited = true;
        gsap.registerPlugin(ScrollTrigger);

        const posts = getPosts();
        const slug = container.dataset.post || new URLSearchParams(window.location.search).get('post');
        const post = posts.find(p => p.slug === slug) || null;

        const heroWrap = container.querySelector('#ma-hero-media');
        const metaEl = container.querySelector('#ma-meta');
        const titleEl = container.querySelector('#ma-title');
        const bodyEl = container.querySelector('#ma-body');
        const authorEl = container.querySelector('#ma-author');
        const sideEl = container.querySelector('#ma-side');
        const moreEl = container.querySelector('#ma-more');
        const progress = container.querySelector('.ma-progress');

        startCanvas(container, { calm: true });

        if (!post) {
            if (titleEl) titleEl.textContent = 'TRANSMISSION NOT FOUND';
            if (bodyEl) bodyEl.innerHTML =
                `<p>The post you are looking for doesn't exist or was moved.</p>
                 <p><a href="media.html">← Back to all media</a></p>`;
            if (heroWrap) heroWrap.innerHTML = `<div class="ma-hero-img ma-poster-art"></div>`;
            document.title = 'Not Found | iIDEA Media';
            applyMediaSeo([{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } }], null);
            return;
        }

        const meta = TOPIC_META[post.topic] || TOPIC_META.news;
        const author = getAuthor(post);
        document.title = `${post.title} | iIDEA Media`;

        if (heroWrap) heroWrap.innerHTML = heroMediaHTML(post);
        if (metaEl) metaEl.innerHTML = metaHTML(post);
        if (titleEl) titleEl.textContent = post.title;
        if (bodyEl) bodyEl.innerHTML = post.body;
        if (authorEl) authorEl.innerHTML = authorHTML(post);
        pushCleanup(() => {
            if (heroWrap) heroWrap.querySelectorAll('video').forEach(video => video.pause());
        });

        // ── Sticky sidebar: recent posts rail (desktop) ─────────────────────
        if (sideEl) {
            sideEl.innerHTML = recentHTML(post, posts);
            scrambleIn(sideEl.querySelector('.ma-side-label'));
        }

        // ── More transmissions (mobile related-posts grid) ──────────────────
        if (moreEl) {
            moreEl.innerHTML = moreHTML(post, posts);
        }

        // ── YouTube facade → real iframe on demand ──────────────────────────
        function onPlay(e) {
            const btn = e.target.closest('.ma-yt-facade');
            if (!btn) return;
            const id = btn.dataset.yt;
            if (!id) return;
            const frame = document.createElement('iframe');
            frame.className = 'ma-yt-iframe';
            frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
            frame.title = post.title;
            frame.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture';
            frame.allowFullscreen = true;
            btn.replaceWith(frame);
        }
        if (heroWrap) heroWrap.addEventListener('click', onPlay);
        pushCleanup(() => { if (heroWrap) heroWrap.removeEventListener('click', onPlay); });

        applyMediaSeo(seoTags(post));

        // ── Reading progress bar + reveals ──────────────────────────────────
        if (!REDUCED) {
            if (progress) {
                gsap.fromTo(progress, { scaleX: 0 }, {
                    scaleX: 1, ease: 'none',
                    scrollTrigger: {
                        trigger: container.querySelector('.ma-article'),
                        start: 'top top', end: 'bottom bottom', scrub: 0.4,
                    },
                });
            }
            const intro = gsap.timeline({ delay: 0.1 });
            if (heroWrap) intro.from(heroWrap, { autoAlpha: 0, scale: 1.04, duration: 1.0, ease: 'power3.out' });
            intro.from([metaEl, titleEl].filter(Boolean),
                { autoAlpha: 0, y: 26, duration: 0.7, stagger: 0.1, ease: 'power3.out' }, '-=0.55');

            const blocks = bodyEl ? bodyEl.children : [];
            if (blocks.length) {
                gsap.set(blocks, { autoAlpha: 0, y: 30 });
                ScrollTrigger.batch(blocks, {
                    start: 'top 90%',
                    // §5.2 journey convention: reverse on scroll-up too (was once:true).
                    onEnter: els => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.07, ease: 'power2.out', overwrite: true }),
                    onLeaveBack: els => gsap.to(els, { autoAlpha: 0, y: 30, duration: 0.4, overwrite: true }),
                });
            }
            [authorEl, moreEl && moreEl.parentElement].filter(Boolean).forEach(el => {
                gsap.set(el, { autoAlpha: 0, y: 36 });
                ScrollTrigger.create({
                    trigger: el, start: 'top 92%',
                    // §5.2 journey convention: reverse on scroll-up too (was once:true).
                    onEnter: () => gsap.to(el, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power2.out', overwrite: true }),
                    onLeaveBack: () => gsap.to(el, { autoAlpha: 0, y: 36, duration: 0.4, overwrite: true }),
                });
            });
            if (sideEl) {
                const rows = sideEl.querySelectorAll('.ma-side-row');
                if (rows.length) {
                    gsap.set(rows, { autoAlpha: 0, x: 24 });
                    gsap.to(rows, { autoAlpha: 1, x: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out', delay: 0.5 });
                }
            }
            // Slow Ken Burns on image heroes
            const heroImg = heroWrap && heroWrap.querySelector('.ma-hero-img');
            if (heroImg && post.media && post.media.type === 'image') {
                gsap.to(heroImg, {
                    scale: 1.08, ease: 'none',
                    scrollTrigger: {
                        trigger: heroWrap, start: 'top top', end: 'bottom top', scrub: 0.6,
                    },
                });
            }
        }
    };
}());
