/* One real trade, replayed · the moving picture under the hero.
 *
 * The trade: Impulse Fleet, Bitcoin short, 4-5 December 2026, UTC. Entry, stop,
 * target and exit are the ledger's; the candles are Hyperliquid's 15-minute BTC
 * candles from 17:00 to 13:00. Nothing here is drawn by hand. The chart shows no
 * prices: the shape and the result in R tell the story.
 *
 * render(t) is a pure function of the clock, so pause, replay and the reduced
 * motion view (last frame, no autoplay) need no extra state.
 */
(function () {
    'use strict';

    const BARS = [ // open, high, low, close
        [50684,50806,50445,50713], [50717,50773,50428,50542], [50542,50603,50307,50350], [50349,50414,50076,50166], [50165,50260,49333,49773],
        [49772,50088,49441,49728], [49736,50020,49592,49595], [49592,49751,48902,48988], [48987,49710,48874,49668], [49659,49669,49282,49481],
        [49481,49559,49099,49170], [49163,49218,48624,48776], [48776,48867,48182,48475], [48480,48498,47705,47732], [47736,48990,47484,48104],
        [48103,48894,47913,48801], [48802,48890,48284,48400], [48402,48673,47830,48016], [48016,48487,47845,48202], [48201,48284,47884,48074],
        [48073,48809,47898,48393], [48385,48402,48027,48154], [48154,48357,46960,47425], [47425,47441,44547,46019], [46020,46115,41717,43825],
        [43842,45385,43818,44832], [44832,46160,44763,45853], [45854,45858,45018,45499], [45500,45945,44500,44773], [44770,45552,44664,45236],
        [45237,45298,44406,44551], [44552,44899,43917,43980], [43980,44848,43733,44551], [44552,44803,44014,44130], [44134,44340,43400,43761],
        [43761,43996,43084,43392], [43393,44899,43150,44800], [44800,45029,43959,44160], [44161,44172,43321,43475], [43478,44232,43438,44038],
        [44029,44318,43628,44112], [44110,44600,43885,44437], [44438,44603,44000,44169], [44169,44484,44018,44134], [44134,44842,44011,44755],
        [44755,44930,44336,44874], [44875,44906,44566,44627], [44631,44637,44341,44572], [44572,45065,44518,44744], [44745,45270,44697,45072],
        [45077,45083,44459,44488], [44489,44624,44197,44305], [44307,44835,44215,44740], [44741,45043,44638,44811], [44812,44900,44568,44641],
        [44637,45191,44591,44967], [44958,45062,44793,44871], [44871,45125,44843,45113], [45114,45312,44828,44929], [44929,45046,44703,44849],
        [44850,44974,44650,44970], [44971,45103,44830,45090], [45091,45253,44978,45250], [45251,45409,45090,45214], [45214,45255,45010,45041],
        [45041,45063,44368,44590], [44581,44671,44423,44537], [44535,44587,44252,44351], [44351,44951,44350,44777], [44777,44921,43592,43651],
        [43640,44867,41922,44407], [44407,44700,42911,44120], [44120,44442,43617,44099], [44100,44260,43721,43967], [43964,44323,43775,43809],
        [43811,43883,42901,43468], [43468,43468,42514,42701], [42701,42971,41922,42092], [42092,42743,41766,42539], [42538,42611,41173,41298],
    ];
    const TRADE = { entry: 45728, stop: 49720, target: 41687, exit: 41601, r: 1.03 };
    const PRE = 20;       // bars before the impulse hour
    const ENTRY = 24;     // the impulse hour is bars 20-23; the entry opens bar 24
    const TIMES = [[4, '18:00'], [ENTRY, '23:00'], [44, '04:00'], [64, '09:00']];

    // The clock, in ms: context, impulse hour, entry, stop and target, the wait, the result.
    const T = { pre: 2000, impulse: 4000, entry: 6200, guard: 8600, wait: 14000, end: 18500 };

    const MARKS = [0, T.impulse, T.entry, T.wait, T.end]; // where each step starts

    const root = document.getElementById('film');
    if (!root) return;
    const svg = root.querySelector('svg');
    const readout = root.querySelector('[data-film="r"]');
    const button = root.querySelector('[data-film="toggle"]');
    const steps = [...root.querySelectorAll('[data-film="steps"] > li')];
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

    const NS = 'http://www.w3.org/2000/svg';
    const make = (parent, tag, attrs, text) => {
        const el = document.createElementNS(NS, tag);
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        if (text) el.textContent = text;
        parent.appendChild(el);
        return el;
    };
    const span = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    const signed = (r) => `${r < 0 ? '\u2212' : '+'}${Math.abs(r).toFixed(2)}R`;

    let g = null;
    function build() {
        const w = Math.max(280, svg.parentElement.clientWidth);
        const small = w < 520;
        const h = small ? 280 : 380;
        const m = { top: 20, right: small ? 12 : 20, bottom: 30, left: small ? 4 : 8 };
        const hi = Math.max(...BARS.map((b) => b[1]));
        const lo = Math.min(...BARS.map((b) => b[2]));
        const slot = (w - m.left - m.right) / BARS.length;
        const x = (i) => m.left + slot * i;
        const y = (p) => m.top + (hi - p) / (hi - lo) * (h - m.top - m.bottom);
        const right = w - m.right;
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        svg.setAttribute('width', w);
        svg.setAttribute('height', h);
        svg.replaceChildren();

        TIMES.forEach(([i, label]) => make(svg, 'text', { class: 'film__time', x: x(i), y: h - 8, 'text-anchor': 'middle' }, label));
        const band = make(svg, 'rect', { class: 'film__band', x: x(PRE), y: m.top, width: slot * (ENTRY - PRE), height: h - m.top - m.bottom, rx: 6 });
        const gain = make(svg, 'path', { class: 'film__gain' });
        const line = (cls, price) => make(svg, 'line', { class: `film__line ${cls}`, x1: x(ENTRY), x2: x(ENTRY), y1: y(price), y2: y(price) });
        const stop = line('film__line--stop', TRADE.stop);
        const target = line('film__line--target', TRADE.target);
        const entry = line('film__line--entry', TRADE.entry);
        const bars = BARS.map(([o, hiP, loP, c], i) => {
            const bar = make(svg, 'g', { class: `film__bar${c < o ? ' film__bar--down' : ''}${i >= PRE && i < ENTRY ? ' film__bar--impulse' : ''}` });
            const cx = x(i) + slot / 2;
            const bw = Math.max(1.5, slot * 0.62);
            make(bar, 'line', { x1: cx, x2: cx, y1: y(hiP), y2: y(loP) });
            make(bar, 'rect', { x: cx - bw / 2, y: y(Math.max(o, c)), width: bw, height: Math.max(1, Math.abs(y(o) - y(c))) });
            return bar;
        });
        const tag = (cls, price, dy, text) => make(svg, 'text', { class: `film__tag ${cls}`, x: right, y: y(price) + dy, 'text-anchor': 'end' }, text);
        const drop = make(svg, 'text', { class: 'film__tag film__tag--drop', x: x(PRE) - 8, y: y(46600), 'text-anchor': 'end' }, small ? '\u22124.3% in 1 h' : '\u22124.3% in one hour');
        const stopTag = tag('film__tag--stop', TRADE.stop, -8, 'Stop');
        const entryTag = tag('', TRADE.entry, -8, 'Sold short here');
        const targetTag = tag('film__tag--target', TRADE.target, 18, 'Target');
        const dotIn = make(svg, 'circle', { class: 'film__dot', cx: x(ENTRY), cy: y(TRADE.entry), r: 5 });
        const ring = make(svg, 'circle', { class: 'film__ring', cx: right, cy: y(TRADE.exit), r: 6 });
        const dotOut = make(svg, 'circle', { class: 'film__dot film__dot--out', cx: right, cy: y(TRADE.exit), r: 6 });
        g = { x, y, slot, right, bars, band, gain, stop, target, entry, drop, stopTag, entryTag, targetTag, dotIn, dotOut, ring };
    }

    function render(t) {
        const n = t < T.pre ? PRE / 2 * (1 + span(t, 0, T.pre))
            : t < T.guard ? PRE + (ENTRY - PRE) * span(t, T.pre, T.impulse - 400)
                : ENTRY + (BARS.length - ENTRY) * span(t, T.guard, T.wait);
        const shown = Math.floor(n + 1e-6);
        const show = (el, v) => el.setAttribute('opacity', v.toFixed(3));
        g.bars.forEach((bar, i) => show(bar, i < shown ? 1 : 0));

        const impulse = span(t, T.pre, T.pre + 500);
        show(g.band, impulse * (1 - 0.6 * span(t, T.entry, T.guard)));
        show(g.drop, span(t, T.impulse - 700, T.impulse - 200) * (1 - span(t, T.entry, T.entry + 600)));

        const inTrade = span(t, T.impulse, T.impulse + 500);
        show(g.dotIn, inTrade);
        show(g.entry, inTrade);
        g.entry.setAttribute('x2', g.x(ENTRY) + (g.right - g.x(ENTRY)) * ease(span(t, T.impulse, T.impulse + 1200)));
        show(g.entryTag, span(t, T.impulse + 700, T.impulse + 1200));

        const guard = span(t, T.entry, T.entry + 400);
        const reach = g.x(ENTRY) + (g.right - g.x(ENTRY)) * ease(span(t, T.entry, T.entry + 1200));
        [g.stop, g.target].forEach((el) => { show(el, guard); el.setAttribute('x2', reach); });
        [g.stopTag, g.targetTag].forEach((el) => show(el, span(t, T.entry + 700, T.entry + 1200)));

        const done = t >= T.wait;
        let path = '';
        let r = 0;
        if (shown > ENTRY) {
            const pts = BARS.slice(ENTRY, shown).map((b, i) => [g.x(ENTRY + i) + g.slot / 2, g.y(b[3])]);
            if (done) pts.push([g.right, g.y(TRADE.exit)]);
            path = `M${g.x(ENTRY)} ${g.y(TRADE.entry)}${pts.map((p) => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')}L${pts[pts.length - 1][0].toFixed(1)} ${g.y(TRADE.entry)}Z`;
            r = (TRADE.entry - BARS[shown - 1][3]) / (TRADE.stop - TRADE.entry);
        }
        g.gain.setAttribute('d', path);
        readout.textContent = done ? signed(TRADE.r) : shown > ENTRY ? signed(r) : t >= T.impulse ? '0.00R' : '\u2014';
        root.dataset.done = done ? 'true' : 'false';

        show(g.dotOut, done ? 1 : 0);
        const pulse = span(t, T.wait, T.wait + 900);
        g.ring.setAttribute('r', 6 + 22 * ease(pulse));
        show(g.ring, done ? 1 - pulse : 0);

        const at = t < T.impulse ? 0 : t < T.entry ? 1 : t < T.wait ? 2 : 3;
        steps.forEach((li, i) => {
            if (i === at) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
            li.dataset.past = i < at ? 'true' : 'false';
        });
        steps.forEach((li, i) => li.style.setProperty('--film-p', span(t, MARKS[i], MARKS[i + 1]).toFixed(3)));
    }

    let clock = 0;
    let last = 0;
    let raf = 0;
    let seen = false;
    let held = calm.matches; // the visitor paused it, or asked for no motion

    function frame(now) {
        clock += Math.min(250, now - last); // a throttled tab resumes where it was
        last = now;
        if (clock >= T.end) clock = 0;
        render(clock);
        raf = requestAnimationFrame(frame);
    }
    function sync() {
        const run = seen && !held;
        if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
        if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
        button.textContent = held ? 'Play' : 'Pause';
        button.setAttribute('aria-label', held ? 'Play the trade replay' : 'Pause the trade replay');
    }

    button.addEventListener('click', () => {
        held = !held;
        if (!held && clock >= T.end - 1) clock = 0;
        sync();
    });
    steps.forEach((li, i) => li.querySelector('button').addEventListener('click', () => {
        clock = calm.matches ? MARKS[i + 1] - 1 : MARKS[i];
        held = calm.matches;
        render(clock);
        sync();
    }));
    document.querySelectorAll('[data-film-play]').forEach((a) => a.addEventListener('click', () => { clock = 0; held = calm.matches; sync(); }));
    new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; sync(); }, { threshold: 0.25 }).observe(root);
    new ResizeObserver(() => { build(); render(clock); }).observe(svg.parentElement);

    if (held) clock = T.end - 1;
    build();
    render(clock);
    sync();
}());
