/*
 * Scroll and motion enhancements for danielromeyn.com.
 * Every effect is progressive: without this script, or with
 * prefers-reduced-motion, the page shows the same content in its final state.
 */
(function () {
    'use strict';

    var root = document.documentElement;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var hasIO = 'IntersectionObserver' in window;
    root.classList.add('motion-ready');
    if (reduce) root.classList.add('reduce-motion');

    function $(sel, ctx) { return (ctx || document).querySelector(sel); }
    function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
    function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

    /* One rAF-throttled scroll/resize loop shared by every scroll-linked effect */
    var scrollHandlers = [];
    var ticking = false;
    function onScroll(fn) { scrollHandlers.push(fn); fn(); }
    function runScroll() { ticking = false; scrollHandlers.forEach(function (fn) { fn(); }); }
    function requestScroll() { if (!ticking) { ticking = true; window.requestAnimationFrame(runScroll); } }
    window.addEventListener('scroll', requestScroll, { passive: true });
    window.addEventListener('resize', requestScroll);

    /* Height of the sticky bars at the top of the page */
    function stickyOffset() {
        var h = 0;
        ['.site-header', '.section-nav', 'header'].forEach(function (s) {
            var el = $(s);
            if (el && /sticky|fixed/.test(getComputedStyle(el).position)) h = Math.max(h, el.getBoundingClientRect().bottom);
        });
        return h;
    }

    /* Mark elements once they scroll into view */
    function whenInView(els, cb, opts) {
        if (!els.length) return;
        if (!hasIO || reduce) { els.forEach(function (el) { cb(el, true); }); return; }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) { io.unobserve(e.target); cb(e.target, false); }
            });
        }, opts || { threshold: 0.35 });
        els.forEach(function (el) { io.observe(el); });
    }

    /* ── Counters ─────────────────────────────────────────────── */
    var NUM = /^([^0-9]*)([0-9][0-9,]*(?:\.[0-9]+)?)([^0-9]*)$/;
    var counters = [];

    function parseCount(text) {
        var m = NUM.exec(text.trim());
        if (!m) return null;
        var raw = m[2];
        var dec = raw.indexOf('.') > -1 ? raw.split('.')[1].length : 0;
        return { pre: m[1], value: parseFloat(raw.replace(/,/g, '')), dec: dec, comma: raw.indexOf(',') > -1 || parseFloat(raw.replace(/,/g, '')) >= 1000, post: m[3] };
    }
    function formatCount(p, v) {
        var s = v.toFixed(p.dec);
        if (p.comma) s = Number(s).toLocaleString('en-US', { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec });
        return p.pre + s + p.post;
    }
    function animateCount(c, from) {
        var p = parseCount(c.el.textContent);
        if (!p) return;
        if (c.raf) cancelAnimationFrame(c.raf);
        if (reduce) { c.shown = p.value; return; }
        var start = null, dur = from ? 700 : 1300;
        var origin = from || 0;
        c.el.setAttribute('aria-label', c.el.textContent.trim());
        function frame(t) {
            if (start === null) start = t;
            var k = clamp((t - start) / dur, 0, 1);
            c.shown = origin + (p.value - origin) * easeOut(k);
            c.el.textContent = formatCount(p, k === 1 ? p.value : c.shown);
            if (k < 1) c.raf = requestAnimationFrame(frame);
            else { c.raf = 0; c.el.removeAttribute('aria-label'); }
        }
        c.el.textContent = formatCount(p, origin);
        c.raf = requestAnimationFrame(frame);
    }

    var countEls = $$('[data-count], .hook-stat strong, .stat-block .number, .outcome-card .oc-num')
        .filter(function (el) { return parseCount(el.textContent); });
    countEls.forEach(function (el) { counters.push({ el: el, seen: false, shown: 0, raf: 0 }); });
    whenInView(countEls, function (el) {
        var c = counters.filter(function (x) { return x.el === el; })[0];
        c.seen = true;
        animateCount(c, 0);
    }, { threshold: 0.6 });

    /* ── Bars that grow into place ────────────────────────────── */
    var barEls = $$('.grade-bar, .mini-bars');
    whenInView(barEls, function (el) { el.classList.add('is-grown'); }, { threshold: 0.4 });

    /* Live data arrives after first paint: re-run counters and the weekly chart */
    document.addEventListener('livestats:rendered', function () {
        counters.forEach(function (c) {
            if (c.seen) animateCount(c, c.shown);
        });
        $$('.live-bars.is-grown').forEach(function (el) {
            if (reduce) return;
            el.classList.remove('is-grown');
            void el.offsetWidth;
            el.classList.add('is-grown');
        });
    });

    /* ── Section menu: active section + reading progress ──────── */
    var nav = $('.section-nav');
    if (nav) {
        var links = $$('a[href^="#"]', nav);
        var sections = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
        var bar = document.createElement('div');
        bar.className = 'section-progress';
        bar.setAttribute('aria-hidden', 'true');
        bar.innerHTML = '<span></span>';
        nav.appendChild(bar);
        var fill = bar.firstChild;
        var strip = $('.container', nav);
        var current = -1;
        onScroll(function () {
            var docH = document.documentElement.scrollHeight - window.innerHeight;
            fill.style.transform = 'scaleX(' + (docH > 0 ? clamp(window.pageYOffset / docH, 0, 1) : 0) + ')';
            var line = stickyOffset() + 60, idx = -1;
            sections.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= line) idx = i; });
            if (idx === current) return;
            current = idx;
            links.forEach(function (a, i) {
                a.classList.toggle('is-active', i === idx);
                if (i === idx) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
            });
            if (idx > -1 && strip) {
                var a = links[idx], left = a.offsetLeft - strip.offsetLeft;
                if (left < strip.scrollLeft || left + a.offsetWidth > strip.scrollLeft + strip.clientWidth) {
                    strip.scrollTo({ left: left - 16, behavior: reduce ? 'auto' : 'smooth' });
                }
            }
        });
    }

    /* ── Pinned phone: the interface timeline as scrollytelling ── */
    var evoStrip = $('.evo-strip');
    if (evoStrip && hasIO) {
        var steps = $$('.evo-step', evoStrip);
        var scrolly = document.createElement('div');
        scrolly.className = 'evo-scrolly';
        var stage = '<div class="evo-stage"><div class="evo-phone"><span class="evo-notch" aria-hidden="true"></span>';
        steps.forEach(function (s, i) {
            var img = $('img', s);
            stage += '<img src="' + img.getAttribute('src') + '" alt="' + img.getAttribute('alt').replace(/"/g, '&quot;') +
                '" loading="lazy" decoding="async"' + (i === 0 ? ' class="is-active"' : '') + '>';
        });
        stage += '</div><ol class="evo-dots" aria-hidden="true">' + steps.map(function (s, i) {
            return '<li' + (i === 0 ? ' class="is-active"' : '') + '></li>';
        }).join('') + '</ol></div>';
        var text = '<ol class="evo-steps">' + steps.map(function (s, i) {
            return '<li class="evo-text' + (s.classList.contains('is-today') ? ' is-today' : '') + (i === 0 ? ' is-active' : '') + '" data-index="' + i + '">' +
                $('.evo-era', s).outerHTML + $('h4', s).outerHTML + $('p', s).outerHTML + '</li>';
        }).join('') + '</ol>';
        scrolly.innerHTML = stage + text;
        evoStrip.parentNode.insertBefore(scrolly, evoStrip.nextSibling);

        var shots = $$('.evo-phone img', scrolly), dots = $$('.evo-dots li', scrolly), texts = $$('.evo-text', scrolly);
        var phone = $('.evo-phone', scrolly);
        function activate(i) {
            [shots, dots, texts].forEach(function (list) {
                list.forEach(function (el, j) { el.classList.toggle('is-active', j === i); });
            });
            phone.classList.toggle('is-today', texts[i].classList.contains('is-today'));
        }
        var tio = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) { if (e.isIntersecting) activate(+e.target.getAttribute('data-index')); });
        }, { rootMargin: '-45% 0px -45% 0px' });
        texts.forEach(function (t) { tio.observe(t); });
        root.classList.add('has-evo-scrolly');
    }

    /* ── The 48-hour pivot in 100 visitors ─────────────────────── */
    var pivot = $('[data-pivot]');
    if (pivot) {
        var grid = $('.pivot-dots', pivot);
        var caps = $$('.pivot-cap', pivot);
        // A fixed, scattered pick of 60 visitors who bounced
        var bounceSet = {};
        for (var i = 0; i < 60; i++) bounceSet[(i * 61 + 17) % 100] = true;
        var html = '';
        for (var d = 0; d < 100; d++) html += '<i class="' + (bounceSet[d] ? 'b' : 's') + '"></i>';
        grid.innerHTML = html;
        var dotEls = $$('i', grid);
        var bOrder = dotEls.filter(function (el) { return el.className === 'b'; });
        var sOrder = dotEls.filter(function (el) { return el.className === 's'; });

        function paint(p) {
            var shownCount = Math.round(clamp(p / 0.28, 0, 1) * 100);
            var goneCount = Math.round(clamp((p - 0.34) / 0.26, 0, 1) * 60);
            var litCount = Math.round(clamp((p - 0.66) / 0.22, 0, 1) * 40);
            dotEls.forEach(function (el, j) { el.classList.toggle('on', j < shownCount); });
            bOrder.forEach(function (el, j) { el.classList.toggle('gone', j < goneCount); });
            sOrder.forEach(function (el, j) { el.classList.toggle('lit', j < litCount); });
            var stage = p < 0.34 ? 0 : p < 0.66 ? 1 : 2;
            caps.forEach(function (c, j) { c.classList.toggle('is-active', j === stage); });
        }

        if (reduce || !hasIO) {
            pivot.classList.add('is-static');
            paint(1);
        } else {
            pivot.classList.add('is-scrolly');
            onScroll(function () {
                var r = pivot.getBoundingClientRect();
                var stick = $('.pivot-sticky', pivot).offsetHeight;
                var run = r.height - stick;
                paint(run > 0 ? clamp((stickyOffset() + 10 - r.top) / run, 0, 1) : 1);
            });
        }
    }

    /* ── Before / after slider ─────────────────────────────────── */
    $$('.ba-slider').forEach(function (fig) {
        var input = $('input[type="range"]', fig);
        if (!input) return;
        function set(v) { fig.style.setProperty('--pos', v + '%'); }
        input.addEventListener('input', function () { set(input.value); fig.classList.add('was-used'); });
        set(input.value);
        if (!reduce) {
            whenInView([fig], function () {
                if (fig.classList.contains('was-used')) return;
                var start = null;
                function peek(t) {
                    if (fig.classList.contains('was-used')) return;
                    if (start === null) start = t;
                    var k = clamp((t - start) / 1600, 0, 1);
                    var v = 50 + Math.sin(k * Math.PI * 2) * 22 * (1 - k);
                    set(v);
                    input.value = Math.round(v);
                    if (k < 1) requestAnimationFrame(peek);
                }
                requestAnimationFrame(peek);
            }, { threshold: 0.6 });
        }
    });

    /* ── Swipe carousels on phones (services, screenshot pairs): dots ── */
    function swipeDots(track, items, dotsEl, label) {
        if (!track || !dotsEl || items.length < 2) return;
        dotsEl.innerHTML = items.map(function (c, i) {
            return '<button type="button" aria-label="' + ('Show ' + (i + 1) + ' of ' + items.length + ': ' + label(c)).replace(/"/g, '&quot;') + '"></button>';
        }).join('');
        var btns = $$('button', dotsEl);
        btns.forEach(function (b, i) {
            b.addEventListener('click', function () {
                track.scrollTo({ left: items[i].offsetLeft - items[0].offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
            });
        });
        function update() {
            var step = items[1].offsetLeft - items[0].offsetLeft || 1;
            var best = clamp(Math.round(track.scrollLeft / step), 0, items.length - 1);
            if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) best = items.length - 1;
            if (track.scrollLeft <= 4) best = 0;
            btns.forEach(function (b, i) {
                b.classList.toggle('is-active', i === best);
                if (i === best) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
            });
        }
        track.addEventListener('scroll', function () { window.requestAnimationFrame(update); }, { passive: true });
        window.addEventListener('resize', update);
        update();
    }
    var svc = $('.services-grid');
    if (svc) swipeDots(svc, $$('.service-card', svc), $('.services-dots'), function (c) { return $('h3', c).textContent; });
    $$('.img-pair').forEach(function (pair) {
        var dots = pair.nextElementSibling;
        if (dots && dots.classList.contains('swipe-dots')) {
            swipeDots(pair, $$('.img-col', pair), dots, function (c) { var cap = $('.cap', c); return cap ? cap.textContent.split(':')[0] : 'screenshot'; });
        }
    });

    /* ── Career timeline that fills as you scroll ──────────────── */
    var career = $('[data-career]');
    if (career) {
        var items = $$('li', career);
        if (reduce || !hasIO) {
            career.classList.add('is-complete');
        } else {
            onScroll(function () {
                var r = career.getBoundingClientRect();
                var line = window.innerHeight * 0.62;
                var p = clamp((line - r.top) / r.height, 0, 1);
                career.style.setProperty('--ct-p', p.toFixed(3));
                items.forEach(function (li) {
                    li.classList.toggle('is-reached', li.getBoundingClientRect().top + 14 <= line);
                });
            });
        }
    }

    /* ── Page transition between the homepage and the case study ── */
    var CASE = /statverdict-case-study\.html$/;
    function isHome(path) { return /\/(index\.html)?$/.test(path); }
    function morphTargets() {
        return CASE.test(location.pathname)
            ? [$('.case-hero h1'), $('.case-hero .tag')]
            : [$('#featured-case-study h2'), $('#featured-case-study .tag')];
    }
    function nameTargets(on) {
        var names = ['sv-title', 'sv-tag'];
        morphTargets().forEach(function (el, i) { if (el) el.style.viewTransitionName = on ? names[i] : ''; });
    }
    function between(fromUrl, toUrl) {
        try {
            var a = new URL(fromUrl, location.href), b = new URL(toUrl, location.href);
            if (b.hash) return false;
            return (isHome(a.pathname) && CASE.test(b.pathname)) || (CASE.test(a.pathname) && isHome(b.pathname));
        } catch (e) { return false; }
    }
    window.addEventListener('pageswap', function (e) {
        if (!e.viewTransition || !e.activation || !e.activation.entry) return;
        if (between(location.href, e.activation.entry.url)) {
            nameTargets(true);
            e.viewTransition.finished.then(function () { nameTargets(false); });
        }
    });
    window.addEventListener('pagereveal', function (e) {
        if (!e.viewTransition) return;
        var from = window.navigation && navigation.activation && navigation.activation.from;
        if (from && between(from.url, location.href)) {
            nameTargets(true);
            e.viewTransition.finished.then(function () { nameTargets(false); });
        }
    });
})();
