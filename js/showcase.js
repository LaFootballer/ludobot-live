// Ludobot Live, public page. Renders two files and reloads them every 10 minutes:
//   data/snapshot.json  live facts the bot publishes itself (schema 1, see
//                       docs/spec-showcase-exporter-v1.md);
//   data/about.json     repository facts, built when the page is published.
// Words about strategies and exits come from js/copy.js. Every value from a
// file is text: it is escaped before it joins markup.
{
    const REFRESH_MS = 10 * 60 * 1000;
    // The bot pushes at least every 30 min even when nothing changed; past this
    // age the page says "Snapshot" instead of "Live".
    const STALE_MIN = 45;
    const OCT_1 = Date.UTC(2026, 9, 1);
    const TAPE_SHORT = 8;
    const PILOT_TRADES = 10;
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const KIND = {
        rules: ['Code · no model', 'accent'],
        llm: ['LLM', 'neutral'],
        hybrid: ['Code + LLM', 'neutral'],
        research: ['LLM research loop', 'neutral'],
        ensemble: ['Several models vote', 'neutral'],
    };
    const SERIES = [
        { key: 'spx', name: 'S&P 500', color: 'var(--lb-series-spx)', width: 1.5 },
        { key: 'btc', name: 'Bitcoin', color: 'var(--lb-series-btc)', width: 2 },
        { key: 'after_ai', name: 'After AI costs', color: 'var(--lb-series-bot)', width: 1.5, dash: '5 4', opacity: 0.55 },
        { key: 'bot', name: 'Ludobot', color: 'var(--lb-series-bot)', width: 3 },
    ];
    const LEGEND_ORDER = ['bot', 'after_ai', 'btc', 'spx'];
    const MEDIA_V = '2026-12-08'; // bump when a video is recorded again
    const ARROW = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="var(--lb-accent)"><path d="M7 5v14l12-7z"/></svg>';

    const $ = (id) => document.getElementById(id);
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const minus = (s) => s.replace(/-/g, '−');
    const pct = (v, d = 1) => v == null ? '—' : minus(`${v > 0 ? '+' : ''}${v.toFixed(d)}%`);
    const rr = (v, d = 2) => v == null ? '—' : minus(`${v > 0 ? '+' : ''}${v.toFixed(d)}R`);
    const toneCls = (v) => v > 0 ? 'lb-gain' : v < 0 ? 'lb-loss' : '';
    const int = (v) => Number(v).toLocaleString('en-US');
    const day = (s) => `${Number(s.slice(8, 10))} ${MONTHS[Number(s.slice(5, 7)) - 1]}`;
    const stamp = (s) => s ? `${day(s)} ${s.slice(11, 16)}` : '—';
    const market = (a) => String(a || '').replace(/^xyz:/, '');
    const cap = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

    const COPY = window.LB_COPY || { strategies: {}, exits: {} };
    let data = null;
    let about = null;
    let range = 'all';
    let tapeAll = false;
    let book = null; // 'paper' or 'real'; null until the reader picks one

    function bind(values) {
        document.querySelectorAll('[data-bind]').forEach((el) => {
            if (el.dataset.bind in values) el.textContent = values[el.dataset.bind];
        });
        document.querySelectorAll('[data-bind-html]').forEach((el) => {
            if (el.dataset.bindHtml in values) el.innerHTML = values[el.dataset.bindHtml];
        });
    }

    // Paper is what the dry-run strategies do now. The bot sends it apart from
    // every real-money field, and the page never adds the two together.
    const paperBlock = () => data.paper || null;
    const liveCount = () => data.strategies.filter((x) => x.live).length;
    const paperCount = () => data.strategies.filter((x) => x.paper).length;
    const onlyPaper = () => liveCount() === 0 && paperCount() > 0;
    const shownBook = () => paperBlock() ? (book || (onlyPaper() ? 'paper' : 'real')) : 'real';
    // The day the last real trade closed: nothing real has traded since.
    const pausedSince = () => data.trades.length ? day(data.trades[0].closed) : '';

    function exitLabel(t) {
        if (shownBook() === 'real' && (COPY.closedByHand || []).includes(t.closed)) return 'Closed by hand';
        if (t.exit !== 'tp_sl') return COPY.exits[t.exit] || 'Other';
        if (t.r > 0.5) return 'Take-profit';
        if (t.r < -0.5) return 'Stop-loss';
        return 'Stop at entry';
    }

    // Change of every series from the last point before `from` to the latest.
    function windowFrom(from) {
        const pts = data.curve;
        let base = pts[0];
        pts.forEach((p) => { if (p.t < from) base = p; });
        const last = pts[pts.length - 1];
        const out = {};
        SERIES.forEach((s) => { out[s.key] = (last[s.key] / base[s.key] - 1) * 100; });
        return out;
    }

    // Strategy facts from the bot joined with the page's words about it.
    function strategies() {
        return data.strategies.map((x) => ({
            ...x,
            ...(COPY.strategies[x.id] || {}),
            win_rate: x.trades ? x.wins / x.trades * 100 : null,
        }));
    }

    function renderText() {
        const sum = data.summary;
        const ts = data.trade_stats;
        const e = (about && about.engineering) || {};
        const ideas = about ? int(about.hypotheses_tested) : '—';
        const o = windowFrom(OCT_1);
        const d30 = windowFrom(data.curve[data.curve.length - 1].t - 30 * 86400000);
        const updated = data.generated_at;
        const since = data.live_since;
        const ageMin = Math.round((Date.now() - new Date(updated).getTime()) / 60000);
        const live = ageMin <= STALE_MIN;
        const risk = data.risk_per_trade_pct;
        const cents = data.ai.cost_per_decision_cents;
        const paperOnly = onlyPaper();
        $('livePill').dataset.state = live ? 'live' : 'stale';
        bind({
            pill: live && paperOnly
                ? `Trading on paper now · real money paused since ${pausedSince()}`
                : live
                ? `Live on real money · Hyperliquid · since ${MONTHS_LONG[Number(since.slice(5, 7)) - 1]} ${since.slice(0, 4)}`
                : `Snapshot · ${stamp(updated)} UTC`,
            'hero.bot': `<span class="${o.bot < 0 ? 'lb-loss' : 'lb-gain'}">${esc(pct(o.bot))}</span>`,
            'hero.btc': pct(o.btc),
            'hero.since': paperOnly ? 'Real money, since 1 October 2026' : 'Since 1 October 2026',
            'hero.alltime': `${paperOnly ? 'Real money, all time' : 'All time'}: Ludobot ${pct(sum.bot_pct)} · after AI costs ${pct(sum.after_ai_pct)} · Bitcoin ${pct(sum.btc_pct)} · S&P 500 ${pct(sum.spx_pct)}`,
            'chart.title': paperOnly ? 'Real-money account vs market' : 'Account vs market',
            asof: paperOnly
                ? `No real trades since ${pausedSince()}: the strategies run on paper. Updated ${stamp(updated)} UTC`
                : `Updated ${stamp(updated)} UTC · refreshes every 10 min`,
            's.30d': pct(d30.bot),
            's.30d.note': `Bitcoin ${pct(d30.btc)}`,
            's.dd': `${sum.max_drawdown_pct.toFixed(1)}%`,
            's.dd.note': `Hard stop at ${sum.drawdown_limit_pct}% · now ${sum.drawdown_now_pct.toFixed(1)}% below the peak`,
            's.trades': int(ts.trades),
            's.trades.note': `${ts.win_rate.toFixed(1)}% won`,
            's.risk': risk ? `${risk.toFixed(2)}%` : '—',
            'trades.stats': shownBook() === 'paper' ? paperStats() : `Wins average <span class="lb-gain">${esc(rr(ts.avg_win_r))}</span>, losses <span class="lb-loss">${esc(rr(-ts.avg_loss_r))}</span>. ${esc(ts.win_rate.toFixed(1))}% of trades won.`,
            'c.ideas': ideas,
            'c.built': int(data.strategies_built),
            'c.live': int(paperOnly ? paperCount() : liveCount()),
            'c.live.label': paperOnly ? 'trade on paper today' : 'trade live today',
            'how.risk': risk ? `${risk.toFixed(2)}%` : '0.25%',
            'how.ddlimit': `${sum.drawdown_limit_pct}%`,
            'how.cents': cents == null ? '—' : `${cents.toFixed(1)}¢`,
            'how.releases': e.releases ? int(e.releases) : '—',
            'how.tests': e.test_funcs ? int(e.test_funcs) : '—',
            'how.ideas': ideas,
            foot: `Updated ${stamp(updated)} UTC · service ${data.status.version} · the page reloads its data every 10 minutes.`,
        });
    }

    // Chart --------------------------------------------------------------
    const svg = $('chartSvg');
    const tip = $('chartTip');
    let geom = null;

    function rangePoints() {
        const pts = data.curve;
        const last = pts[pts.length - 1].t;
        let from = pts[0].t;
        if (range === 'oct') from = Date.UTC(2026, 8, 30, 23, 59);
        if (range === '30d') from = last - 30 * 86400000;
        let start = 0;
        pts.forEach((p, i) => { if (p.t <= from) start = i; });
        const base = pts[start];
        return pts.slice(start).map((p) => {
            const o = { t: p.t };
            SERIES.forEach((s) => { o[s.key] = p[s.key] / base[s.key] * 100; });
            return o;
        });
    }

    function niceStep(span) {
        const raw = span / 5;
        const mag = 10 ** Math.floor(Math.log10(raw));
        return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    }

    function drawChart() {
        if (!data) return;
        const W = svg.clientWidth;
        const H = svg.clientHeight;
        if (!W || !H) return;
        const pts = rangePoints();
        const narrow = W < 520;
        const M = { l: 0, r: 4, t: 8, b: 30 };
        let lo = Infinity;
        let hi = -Infinity;
        pts.forEach((p) => SERIES.forEach((s) => { lo = Math.min(lo, p[s.key]); hi = Math.max(hi, p[s.key]); }));
        const step = niceStep(hi - lo || 1);
        lo = Math.floor(lo / step) * step;
        hi = Math.ceil(hi / step) * step;
        const t0 = pts[0].t;
        const t1 = pts[pts.length - 1].t;
        const x = (t) => M.l + (t - t0) / (t1 - t0 || 1) * (W - M.l - M.r);
        const y = (v) => M.t + (hi - v) / (hi - lo) * (H - M.t - M.b);
        let out = '';
        for (let v = lo; v <= hi + 1e-9; v += step) {
            const yy = y(v).toFixed(1);
            const base = Math.abs(v - 100) < 1e-9;
            out += `<line x1="${M.l}" x2="${W - M.r}" y1="${yy}" y2="${yy}" stroke="var(--lb-chart-grid)" stroke-width="1"${base ? '' : ' stroke-dasharray="3 4"'}/>`;
            out += `<text x="-10" y="${yy}" dy="4" text-anchor="end">${Math.round(v)}</text>`;
        }
        const dayMs = 86400000;
        const ticks = [];
        const d0 = new Date(t0);
        if (t1 - t0 > 70 * dayMs) {
            let m = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1));
            while (m.getTime() <= t1) { ticks.push([m.getTime(), MONTHS[m.getUTCMonth()]]); m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1)); }
        } else {
            for (let t = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate() + 1); t <= t1; t += 7 * dayMs) {
                const td = new Date(t);
                ticks.push([t, `${td.getUTCDate()} ${MONTHS[td.getUTCMonth()]}`]);
            }
        }
        ticks.filter((_, i) => !narrow || i % 2 === 0).forEach(([t, label]) => {
            out += `<text x="${x(t).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(label)}</text>`;
        });
        const oct = Date.UTC(2026, 9, 1);
        if (range === 'all' && oct > t0 && oct < t1) {
            const ox = x(oct).toFixed(1);
            out += `<line x1="${ox}" x2="${ox}" y1="${M.t}" y2="${H - M.b}" stroke="var(--lb-text-subtle)" stroke-width="1" stroke-dasharray="2 4"/>`;
            out += `<text x="${(Number(ox) + 8).toFixed(1)}" y="${M.t + 12}">1 Oct</text>`;
        }
        SERIES.forEach((s) => {
            const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p[s.key]).toFixed(1)}`).join('');
            out += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="${s.width}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}${s.opacity ? ` stroke-opacity="${s.opacity}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
        });
        out += `<line id="chartCross" y1="${M.t}" y2="${H - M.b}" stroke="var(--lb-text-subtle)" stroke-width="1" visibility="hidden"/>`;
        out += `<g id="chartDots" visibility="hidden">${SERIES.map((s) => `<circle r="4" fill="${s.color}" stroke="var(--lb-surface)" stroke-width="2" data-k="${s.key}"/>`).join('')}</g>`;
        svg.innerHTML = out;
        geom = { pts, x, y, M, W };
        const last = pts[pts.length - 1];
        const byKey = Object.fromEntries(SERIES.map((s) => [s.key, s]));
        $('legend').innerHTML = LEGEND_ORDER.map((k) => {
            const s = byKey[k];
            return `<li style="color:${s.color}"><i class="${s.dash ? 'is-dash' : ''}" aria-hidden="true"></i><span style="color:var(--lb-text-2)">${esc(s.name)}</span> <b>${esc(pct(last[k] - 100))}</b></li>`;
        }).join('');
    }

    function onMove(ev) {
        if (!geom) return;
        const rect = svg.getBoundingClientRect();
        const px = ev.clientX - rect.left;
        const { pts, x, y, W } = geom;
        let best = pts[0];
        pts.forEach((p) => { if (Math.abs(x(p.t) - px) < Math.abs(x(best.t) - px)) best = p; });
        const cx = x(best.t);
        const cross = $('chartCross');
        cross.setAttribute('x1', cx);
        cross.setAttribute('x2', cx);
        cross.setAttribute('visibility', 'visible');
        const dots = $('chartDots');
        dots.setAttribute('visibility', 'visible');
        dots.querySelectorAll('circle').forEach((c) => { c.setAttribute('cx', cx); c.setAttribute('cy', y(best[c.dataset.k])); });
        const dt = new Date(best.t);
        tip.innerHTML = `<b>${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}</b>` +
            LEGEND_ORDER.map((k) => `<span>${esc(SERIES.find((s) => s.key === k).name)}<strong>${esc(pct(best[k] - 100))}</strong></span>`).join('');
        tip.hidden = false;
        const left = cx + 16 + tip.offsetWidth > W ? cx - 16 - tip.offsetWidth : cx + 16;
        tip.style.left = `${Math.max(0, left)}px`;
        tip.style.top = '8px';
    }

    function onLeave() {
        tip.hidden = true;
        const cross = $('chartCross');
        if (cross) cross.setAttribute('visibility', 'hidden');
        const dots = $('chartDots');
        if (dots) dots.setAttribute('visibility', 'hidden');
    }

    // Trades -------------------------------------------------------------
    function paperStats() {
        const p = paperBlock();
        const won = p.closed ? ` ${esc((p.wins / p.closed * 100).toFixed(1))}% won, <span class="${toneCls(p.sum_r)}">${esc(rr(p.sum_r, 1))}</span> in total.` : '';
        return `Paper trades run the same rules on real prices, with fees counted and no money at risk. Since ${esc(day(p.since))}: ${esc(int(p.closed))} closed, ${esc(int(p.open.length))} open.${won}`;
    }

    const strategyTitle = (id) => (COPY.strategies[id] || {}).title || (data.strategies.find((x) => x.id === id) || {}).name || '';

    function openRow(t) {
        return `<tr class="is-open">
            <td class="is-time">Open since ${esc(stamp(t.opened))}</td>
            <td class="is-key">${esc(market(t.asset))}</td>
            <td>${esc(cap(t.side))}</td>
            <td class="lb-muted">In progress</td>
            <td class="is-num ${toneCls(t.r_now)}">${t.r_now == null ? '—' : `${esc(rr(t.r_now))}<span class="tape__now"> now</span>`}</td></tr>`;
    }

    function renderTape() {
        const paper = shownBook() === 'paper';
        const closed = paper ? paperBlock().trades : data.trades;
        const open = paper ? paperBlock().open : [];
        const rows = tapeAll ? closed : closed.slice(0, TAPE_SHORT);
        $('book').hidden = !paperBlock();
        $('book').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.book === shownBook())));
        $('tape').tBodies[0].innerHTML = open.map(openRow).join('') + rows.map((t) => `<tr title="${esc(strategyTitle(t.strategy_id))}">
            <td class="is-time">${esc(stamp(t.closed))}</td>
            <td class="is-key">${esc(market(t.asset))}</td>
            <td>${esc(cap(t.side))}</td>
            <td class="lb-muted">${esc(exitLabel(t))}</td>
            <td class="is-num ${toneCls(t.r)}">${esc(rr(t.r))}</td></tr>`).join('');
        const btn = $('tapeMore');
        btn.hidden = closed.length <= TAPE_SHORT;
        btn.textContent = tapeAll ? 'Show fewer' : `Show the last ${closed.length} ${paper ? 'paper' : 'real'} trades`;
        btn.setAttribute('aria-expanded', String(tapeAll));
    }

    // Strategies ---------------------------------------------------------
    function kindBadge(kind) {
        const [label, tone] = KIND[kind] || [kind, 'neutral'];
        return `<span class="lb-badge lb-badge--${tone}">${esc(label)}</span>`;
    }

    function renderStrategies() {
        const all = strategies();
        const running = all.filter((x) => x.live || x.paper);
        $('stratCards').innerHTML = running.map((x) => {
            const n = x.paper ? x.paper_trades || 0 : x.trades;
            const wins = x.paper ? x.paper_wins || 0 : x.wins;
            const sumR = x.paper ? x.paper_sum_r || 0 : x.sum_r;
            const stats = [
                [int(n), x.paper ? 'paper trades' : 'trades'],
                n < PILOT_TRADES ? ['pilot', 'too early to judge'] : [`${(wins / n * 100).toFixed(1)}%`, 'won'],
                [rr(sumR, 1), 'result'],
            ];
            if (x.paper && x.paper_open) stats.push([int(x.paper_open), 'open now']);
            const before = x.paper && x.trades > 0
                ? `<p class="strat-card__research"><em>On real money before · </em>${esc(int(x.trades))} trades, ${esc(rr(x.sum_r, 1))}</p>` : '';
            const text = String(x.note || '');
            const explain = x.film
                ? `<button type="button" class="lb-btn lb-btn--sm" data-film-id="${esc(x.film)}" data-film-title="${esc(x.title || x.name)}">${ARROW}Watch how it works <span class="lb-btn__note">· ${esc(x.filmTime)}</span></button>`
                : '<p class="strat-card__soon">Video in progress</p>';
            return `<article class="lb-card lb-card--lg strat-card">
                <div class="strat-card__badges">${x.paper ? '<span class="lb-badge lb-badge--paper">On paper</span>' : ''}${x.kind ? kindBadge(x.kind) : ''}</div>
                <h3 class="lb-h3">${esc(x.title || x.name)}</h3>
                <p class="strat-card__text">${esc(text)}</p>
                ${x.research ? `<p class="strat-card__research"><em>Research · </em>${esc(x.research)}</p>` : ''}
                ${before}
                <div class="strat-card__stats">${stats.map(([v, l]) => `<div><b>${esc(v)}</b>${esc(l)}</div>`).join('')}</div>
                ${explain}
            </article>`;
        }).join('');

        const retired = all.filter((x) => !x.live && !x.paper && x.trades > 0);
        bind({ 'retired.summary': `Strategies not trading now, with their real-money results (${retired.length})` });
        $('retired').tBodies[0].innerHTML = retired.map((x) => `<tr>
            <td class="is-key">${esc(x.title || x.name)}</td>
            <td class="lb-muted">${esc((KIND[x.kind] || ['—'])[0])}</td>
            <td class="is-num">${esc(int(x.trades))}</td>
            <td class="is-num">${esc(x.win_rate.toFixed(0))}%</td>
            <td class="is-time">${esc(day(x.first))} – ${esc(day(x.last))}</td>
            <td class="is-num ${toneCls(x.sum_r)}">${esc(rr(x.sum_r, 1))}</td></tr>`).join('');
    }

    // Engineering --------------------------------------------------------
    function renderEngine() {
        const e = (about && about.engineering) || {};
        const num = (v) => v == null ? '—' : int(v);
        const figs = [
            [num(e.commits), e.first_commit ? `commits since ${day(e.first_commit)}` : 'commits'],
            [num(e.releases), 'tagged releases'],
            [e.go_loc ? `${Math.round(e.go_loc / 1000)}k` : '—', 'lines of Go'],
            [num(e.test_funcs), 'automated tests'],
            [num(e.specs), 'written specs'],
            [data.status.version, 'running now'],
        ];
        $('engFigs').innerHTML = figs.map(([v, l]) => `<div class="lb-card lb-stat"><span class="lb-stat__value">${esc(v)}</span><span class="lb-stat__label">${esc(l)}</span></div>`).join('');
    }

    function render() {
        renderText();
        drawChart();
        renderTape();
        renderStrategies();
        renderEngine();
    }

    async function load() {
        try {
            const [res, aboutRes] = await Promise.all([
                fetch('data/snapshot.json', { cache: 'no-store' }),
                fetch('data/about.json', { cache: 'no-store' }).catch(() => null),
            ]);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const next = await res.json();
            if (next.schema !== 1) throw new Error(`snapshot schema ${next.schema}`);
            if (aboutRes && aboutRes.ok) about = await aboutRes.json();
            data = next;
            render();
        } catch (err) {
            $('livePill').dataset.state = 'stale';
            bind({ pill: data ? 'Showing the last data; refresh failed' : 'Live data unavailable right now' });
        }
    }

    $('range').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-range]');
        if (!b) return;
        range = b.dataset.range;
        $('range').querySelectorAll('button').forEach((t) => t.setAttribute('aria-pressed', String(t === b)));
        onLeave();
        drawChart();
    });
    $('book').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-book]');
        if (!b || !data) return;
        book = b.dataset.book;
        tapeAll = false;
        renderText();
        renderTape();
    });
    $('tapeMore').addEventListener('click', () => { tapeAll = !tapeAll; renderTape(); });
    $('stratCards').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-film-id]');
        if (b) openFilm(b.dataset.filmId, b.dataset.filmTitle);
    });
    // The strategy videos share one dialog; the file loads only when it is opened.
    const filmBox = $('filmBox');
    const filmVideo = filmBox.querySelector('video');
    // Counts an event when the visit counter has loaded; an ad blocker may stop it.
    const hit = (path, title) => { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title, event: true }); };
    let filmNow = null;
    function openFilm(id, title) {
        filmNow = { id, title };
        hit(`video-${id}`, `Video opened: ${title}`);
        $('filmBoxTitle').textContent = `${title}: how it works`;
        filmVideo.poster = `media/${id}.jpg?v=${MEDIA_V}`;
        filmVideo.src = `media/${id}.mp4?v=${MEDIA_V}`;
        filmBox.showModal();
        filmVideo.play().catch(() => {}); // the player's own controls stay
    }
    filmVideo.addEventListener('ended', () => hit(`video-${filmNow.id}-end`, `Video watched to the end: ${filmNow.title}`));
    filmBox.addEventListener('close', () => { filmVideo.pause(); filmVideo.removeAttribute('src'); filmVideo.load(); });
    filmBox.addEventListener('click', (ev) => { if (ev.target === filmBox || ev.target.closest('[data-film-close]')) filmBox.close(); });
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerleave', onLeave);
    new ResizeObserver(() => drawChart()).observe(svg);
    const nav = $('nav');
    const onScroll = () => { if (window.scrollY > 8) nav.dataset.scrolled = ''; else delete nav.dataset.scrolled; };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    load();
    setInterval(load, REFRESH_MS);
    setInterval(() => { if (data) renderText(); }, 60000);
}
