/*
 * Live Stat Verdict usage stats.
 *
 * Pulls aggregate totals from Stat Verdict's Supabase project through the
 * public `portfolio_stats` function (totals only, no player data). Every
 * element with a data-live attribute already holds a fallback value in the
 * HTML, so the page still reads correctly if this request fails.
 */
(function () {
    'use strict';

    var ENDPOINT = 'https://jqdqriptnduhynqzusqk.supabase.co/rest/v1/rpc/portfolio_stats';
    // Publishable key: safe to ship in a web page; it can only call what the
    // database explicitly exposes to anonymous visitors.
    var KEY = 'sb_publishable_pejGyXjILGrbjtKVaVFifw_9y8A8n0r';

    if (!document.querySelector('[data-live], [data-live-chart], [data-live-status]')) return;

    var fmt = function (n) { return Number(n).toLocaleString('en-US'); };
    var pct = function (part, whole) { return whole ? Math.round((100 * part) / whole) : 0; };
    var cap = function (s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };
    var day = function (iso, opts) {
        var p = iso.split('-');
        return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, opts));
    };
    var esc = function (s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    };

    function derive(d) {
        var g = d.grades || {}, v = d.verdicts || {}, dec = d.decisions || {}, t = d.scan_types || {};
        var verdictTotal = (v.keep || 0) + (v.salvage || 0) + (v.craft || 0);
        var logged = (dec.kept || 0) + (dec.salvaged || 0) + (dec.crafted || 0);
        var attempts = d.scans + d.failed_scans;
        var change = function (now, before) {
            if (!before) return '';
            var c = Math.round((100 * (now - before)) / before);
            return (c < 0 ? 'down ' : 'up ') + Math.abs(c) + '%';
        };
        return {
            'scans': fmt(d.scans),
            'players': fmt(d.players),
            'new-players': fmt(d.new_players),
            'repeat-players': fmt(d.repeat_players),
            'lifetime-scans': fmt(d.lifetime.scans),
            'lifetime-players': fmt(d.lifetime.players),
            'completion': pct(d.scans, attempts) + '%',
            'failed': fmt(d.failed_scans),
            'attempts': fmt(attempts),
            'warned-pct': pct(d.warned_scans, d.scans) + '%',
            'decision-pct': pct(logged, d.scans) + '%',
            'build-pct': pct(d.build_picked, d.scans) + '%',
            'top-grades-pct': pct((g.S || 0) + (g.A || 0), d.scans) + '%',
            'grade-S': fmt(g.S || 0), 'grade-A': fmt(g.A || 0), 'grade-B': fmt(g.B || 0),
            'grade-C': fmt(g.C || 0), 'grade-D': fmt(g.D || 0),
            'keep-pct': pct(v.keep || 0, verdictTotal) + '%',
            'salvage-pct': pct(v.salvage || 0, verdictTotal) + '%',
            'kept': fmt(dec.kept || 0), 'salvaged': fmt(dec.salvaged || 0), 'crafted': fmt(dec.crafted || 0),
            'compare-pct': pct(t.comparison || 0, d.scans) + '%',
            'single-pct': pct(t.single || 0, d.scans) + '%',
            'top-classes': (d.top_classes || []).map(function (c) { return cap(c['class']) + ' ' + fmt(c.scans); }).join(', '),
            'top8-share': (d.top8_share || 0) + '%',
            'max-player': fmt(d.max_by_one_player || 0),
            'scans-change': change(d.scans, d.prev.scans),
            'players-change': change(d.players, d.prev.players),
            'prev-scans': fmt(d.prev.scans),
            'prev-players': fmt(d.prev.players),
            'window': day(d.window.start, { month: 'short', day: 'numeric' }) + ' – ' +
                      day(d.window.end, { month: 'short', day: 'numeric', year: 'numeric' }),
            'days': d.window.days
        };
    }

    function setFlex(name, value) {
        document.querySelectorAll('[data-live-flex="' + name + '"]').forEach(function (el) {
            el.style.flex = String(Math.max(value, 0));
            el.hidden = value <= 0;
        });
    }

    function renderWeekly(weeks) {
        document.querySelectorAll('[data-live-chart="weekly-players"]').forEach(function (el) {
            if (!weeks || !weeks.length) return;
            var max = Math.max.apply(null, weeks.map(function (w) { return w.players; })) || 1;
            var last = weeks.length - 1;
            el.innerHTML = weeks.map(function (w, i) {
                var label = day(w.week, { month: 'short', day: 'numeric' }) + (i === last ? '*' : '');
                return '<div class="mb' + (i === last ? ' partial' : '') + '">' +
                    '<span style="height:' + Math.max(4, Math.round((100 * w.players) / max)) + '%"></span>' +
                    '<em>' + esc(w.players) + '</em><small>' + esc(label) + '</small></div>';
            }).join('');
            el.setAttribute('aria-label', 'Players per week: ' + weeks.map(function (w) {
                return day(w.week, { month: 'short', day: 'numeric' }) + ' ' + w.players;
            }).join(', '));
        });
    }

    function render(d) {
        var vals = derive(d);
        document.querySelectorAll('[data-live]').forEach(function (el) {
            var v = vals[el.getAttribute('data-live')];
            if (v !== undefined && v !== '') el.textContent = v;
        });
        var g = d.grades || {}, v = d.verdicts || {};
        ['S', 'A', 'B', 'C', 'D'].forEach(function (k) { setFlex('grade-' + k, g[k] || 0); });
        setFlex('keep', v.keep || 0);
        setFlex('salvage', v.salvage || 0);
        renderWeekly(d.weekly);

        var updated = new Date(d.generated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        document.querySelectorAll('[data-live-status]').forEach(function (el) {
            el.classList.add('is-live');
            el.textContent = 'Live · updated ' + updated;
        });
        try { document.dispatchEvent(new CustomEvent('livestats:rendered')); } catch (e) { /* old browsers */ }
    }

    var controller = 'AbortController' in window ? new AbortController() : null;
    var timer = controller && setTimeout(function () { controller.abort(); }, 8000);

    fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'apikey': KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_days: 30 }),
        signal: controller ? controller.signal : undefined
    })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) { if (d && typeof d.scans === 'number') render(d); })
        .catch(function () { /* keep the snapshot values already in the HTML */ })
        .then(function () { if (timer) clearTimeout(timer); });
})();
