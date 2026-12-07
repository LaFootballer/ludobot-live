// How Memory Relay MU v1 (strat-memory-relay-mu-v1) works. Describes binary v0.25.0:
// code-only Seoul→New York relay on xyz:MU (docs/spec-memory-relay-v1.md).
// Update this file with every change to the strategy (see web/js/explainer.js).
(function () {
    // The day on one line: Seoul session, the thin night of the perp, the US session, the trade.
    const X0 = 30, X1 = 400, px = h => X0 + (X1 - X0) * h / 24;
    const dayClock = `<svg class="xpl-diag" viewBox="0 0 420 200" role="img" aria-label="Сутки: торги в Сеуле, вход в 7 утра по UTC, открытие США, выход в 11 по Нью-Йорку">
        <g data-line="0">
            <line x1="${X0}" x2="${X1}" y1="150" y2="150" class="dash s-flat"/>
            ${[0, 6, 12, 18, 24].map(h => `<text x="${px(h)}" y="172" class="t-fg" text-anchor="middle">${String(h % 24).padStart(2, '0')}:00</text>`).join('')}
            <text x="${(X0 + X1) / 2}" y="192" class="t-fg" text-anchor="middle">время UTC</text>
        </g>
        <g data-line="1">
            <rect x="${px(0)}" y="40" width="${px(6.5) - px(0)}" height="26" rx="5" class="f-acc"/>
            <text x="${px(3.25)}" y="32" class="t-acc" text-anchor="middle">Сеул: SK Hynix, Samsung</text>
        </g>
        <g data-line="2">
            <rect x="${px(14.5)}" y="40" width="${px(21) - px(14.5)}" height="26" rx="5" class="f-flat"/>
            <text x="${px(17.75)}" y="32" class="t-fg" text-anchor="middle">Нью-Йорк: Micron</text>
        </g>
        <g data-line="3">
            <rect x="${px(7)}" y="96" width="${px(16) - px(7)}" height="22" rx="11" class="f-good xpl-pop"/>
            <text x="${px(11.5)}" y="88" class="t-good" text-anchor="middle">сделка около 9 часов</text>
            <line x1="${px(7)}" x2="${px(7)}" y1="74" y2="150" class="dash s-good"/>
            <line x1="${px(16)}" x2="${px(16)}" y1="74" y2="150" class="dash s-good"/>
            <text x="${px(7)}" y="140" class="t-good" text-anchor="middle">вход 07:00</text>
            <text x="${px(16)}" y="140" class="t-good" text-anchor="middle">11:00 NY</text>
        </g>
    </svg>`;

    // The signal: Korea's move against MU's over the same hours, and the gap.
    const C = 150, K = 18; // centre x, px per 1%
    const bar = (v, y, cls, label) => {
        const w = Math.abs(v) * K, x = v >= 0 ? C : C - w;
        return `<rect x="${x}" y="${y}" width="${w}" height="22" rx="4" class="${cls}"/>`
            + `<text x="${C - 8}" y="${y + 16}" class="t-fg" text-anchor="end">${label}</text>`;
    };
    const gapSVG = `<svg class="xpl-diag" viewBox="0 0 420 170" role="img" aria-label="Корея выросла на 4 процента, MU на половину процента, разрыв три с половиной процента">
        <line x1="${C}" x2="${C}" y1="10" y2="150" class="dash s-flat"/>
        <g data-line="1">${bar(4.2, 20, 'f-acc', 'Корея')}<text x="${C + 4.2 * K + 8}" y="36" class="t-acc">+4,22%</text></g>
        <g data-line="2">${bar(0.6, 60, 'f-flat', 'MU')}<text x="${C + 0.6 * K + 8}" y="76" class="t-fg">+0,61%</text></g>
        <g data-line="3">
            <line x1="${C + 0.6 * K}" x2="${C + 4.2 * K}" y1="118" y2="118" class="ln s-good"/>
            <line x1="${C + 0.6 * K}" x2="${C + 0.6 * K}" y1="110" y2="126" class="ln s-good"/>
            <line x1="${C + 4.2 * K}" x2="${C + 4.2 * K}" y1="110" y2="126" class="ln s-good"/>
            <text x="${C + 2.4 * K}" y="146" class="t-good" text-anchor="middle">разрыв +3,61% → лонг</text>
        </g>
    </svg>`;

    // Exit: the stop, or the clock at 11:00 New York.
    function exitSVG(label, pts, tone) {
        const d = pts.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
        const [ex, ey] = pts[pts.length - 1];
        return `<svg class="xpl-diag" viewBox="0 0 150 120" role="img" aria-label="${label}">
            <line x1="0" x2="150" y1="60" y2="60" class="dash s-acc"/>
            <line x1="0" x2="150" y1="100" y2="100" class="dash s-bad"/>
            <line x1="132" x2="132" y1="8" y2="112" class="dash s-fg"/>
            <path d="${d}" class="ln s-${tone} xpl-draw" pathLength="1"/>
            <circle cx="${ex}" cy="${ey}" r="5" class="f-${tone} xpl-pop" style="--d:1.4s"/>
        </svg>`;
    }
    const exitPanels = `<div class="xpl-panels" style="--cols:3">
        <div class="xpl-panel good" data-line="1"><strong class="xpl-good">прибыль</strong><span>MU догнал Корею к 11:00</span>
            ${exitSVG('Цена растёт и закрывается по времени в плюсе', [[4, 60], [30, 54], [56, 46], [82, 38], [108, 30], [132, 26]], 'good')}</div>
        <div class="xpl-panel" data-line="2"><strong>около нуля</strong><span>догонять было нечего</span>
            ${exitSVG('Цена стоит на месте и закрывается по времени около нуля', [[4, 60], [30, 66], [56, 56], [82, 64], [108, 58], [132, 61]], 'fg')}</div>
        <div class="xpl-panel bad" data-line="3"><strong class="xpl-bad">−1 ставка</strong><span>цена ушла против, стоп</span>
            ${exitSVG('Цена падает до стопа', [[4, 60], [26, 68], [48, 80], [70, 92], [86, 100]], 'bad')}</div>
    </div>
    <div class="xpl-legend" data-line="1">
        <span><i class="warn dashed"></i>вход</span><span><i class="bad dashed"></i>стоп</span><span><i class="flat dashed"></i>11:00 New York</span>
    </div>`;

    window.LudoExplainers = window.LudoExplainers || {};
    window.LudoExplainers['strat-memory-relay-mu-v1'] = {
        title: 'Memory Relay MU v1',
        foot: 'Описывает бинарь v0.25.0: precycle_setup_gate memory_relay, лидеры xyz:SKHX и xyz:SMSN, порог 0,5σ за 20 будних дней, стоп 2 ATR(1 ч), выход max_hold 9 ч. Спека docs/spec-memory-relay-v1.md, исследование research/memory (H1, H6, H7). Эксплейнер создан 25.11.2026.',
        scenes: [
            {
                chapter: 'Суть', kicker: 'Суть за полминуты', title: 'Сеул бежит первым, Нью-Йорк догоняет',
                note: 'Пилот: только xyz:MU, 30 торговых дней. Вход и выход считает код, без языковой модели.',
                visual: dayClock,
                lines: [
                    'Акции памяти торгуются за сутки дважды.',
                    'Сначала в Сеуле. Там торгуют SK Hynix и Samsung, пока Америка спит.',
                    'Потом в Нью-Йорке. Там торгуют Micron.',
                    'Перп Micron ночью отстаёт от Кореи. Бот входит в семь утра по UTC и держит сделку до одиннадцати по Нью-Йорку, пока Micron догоняет.',
                ],
            },
            {
                chapter: 'Сигнал', kicker: 'Сигнал', title: 'Разрыв: насколько Корея ушла дальше MU',
                note: 'Ход за корейскую сессию: от 00:00 до 07:00 UTC. Корея — среднее SK Hynix и Samsung (перпы xyz:SKHX и xyz:SMSN).',
                visual: gapSVG,
                lines: [
                    'В семь утра по UTC бот сравнивает два движения за корейскую сессию.',
                    'Первое — сколько прошли SK Hynix и Samsung.',
                    'Второе — сколько за те же часы прошёл перп Micron.',
                    'Разница между ними — это разрыв. Бот входит в сторону Кореи: Корея выше — лонг, ниже — шорт.',
                ],
            },
            {
                chapter: 'Порог', kicker: 'Порог', title: 'Только заметный разрыв',
                note: 'σ — разброс разрыва за 20 прошлых будних дней. На истории разрыв меньше половины σ давал ноль, от половины до двух σ — 60% прибыльных сделок.',
                visual: `<div class="xpl-tiles" style="--cols:3">
                        <div class="xpl-tile xpl-r" data-line="1"><b>20 дней</b><span>обычный разброс разрыва</span></div>
                        <div class="xpl-tile xpl-r" data-line="2"><b class="xpl-good">≥ 0,5σ</b><span>разрыв больше половины обычного</span></div>
                        <div class="xpl-tile xpl-r" data-line="3"><b class="xpl-warn">&gt; 2σ</b><span>шок: следим отдельно</span></div>
                    </div>`,
                lines: [
                    'Не каждый разрыв даёт сделку.',
                    'Бот сравнивает разрыв с обычным разбросом за двадцать прошлых будних дней.',
                    'Сделка открывается, только если разрыв больше половины обычного. Мелкие разрывы на истории ничего не давали.',
                    'Самые резкие дни, больше двух обычных, на истории работали хуже. Их мало, поэтому правило для них решим по пилоту.',
                ],
            },
            {
                chapter: 'Ставка', kicker: 'Размер сделки', title: 'Риск как у NVDA',
                note: 'Ставка (R) — убыток, если сработал стоп. Тот же риск на сделку, что у NVDA Specialist.',
                visual: `<div class="xpl-tiles" style="--cols:3">
                        <div class="xpl-tile xpl-r" data-line="1"><b>2 × ATR 1 ч</b><span>расстояние до стопа</span></div>
                        <div class="xpl-tile xpl-r" data-line="2"><b>0,25%</b><span>капитала стоит стоп</span></div>
                        <div class="xpl-tile xpl-r" data-line="3"><b>≤ 3×</b><span>плечо, у позиции есть потолок</span></div>
                    </div>`,
                lines: [
                    'Перед входом бот ставит стоп на бирже.',
                    'Расстояние до стопа — два обычных часовых хода цены.',
                    'Размер позиции бот подбирает так, чтобы стоп стоил четверть процента капитала. Это тот же риск, что у стратегии NVDA.',
                ],
            },
            {
                chapter: 'Выход', kicker: 'Выход', title: 'В 11:00 по Нью-Йорку или по стопу',
                note: 'Тейка нет. max_hold_hours 9: вход ~07:02 UTC → выход ~11:02 New York (зимнее время).',
                visual: exitPanels,
                lines: [
                    'Тейка нет. У сделки два выхода.',
                    'Первый — время. В одиннадцать по Нью-Йорку бот закрывает сделку по рынку. К этому часу Micron обычно уже догнал Корею.',
                    'Иногда догонять нечего. Тогда сделка закрывается около нуля.',
                    'Второй — стоп. Если цена ушла против, стоп забирает одну ставку.',
                ],
            },
            {
                chapter: 'Пропуски', kicker: 'Когда бот не торгует', title: 'Нет Кореи, нет Америки — нет сделки',
                note: 'Любая нехватка данных — тоже пропуск. Список праздников заканчивается 12.03.2027: дальше бот не торгует, пока список не продлят.',
                visual: `<div class="xpl-chips">
                    <div class="xpl-chip neutral xpl-r" data-line="1"><b>Выходные и праздники.</b> Корейские и американские: в эти дни эстафеты нет.</div>
                    <div class="xpl-chip neutral xpl-r" data-line="2"><b>Утро после отчёта Micron.</b> Гэп на отчёте в четыре раза больше обычного дня.</div>
                    <div class="xpl-chip neutral xpl-r" data-line="3"><b>Поздний цикл.</b> После 07:30 UTC вход не открывается: догон уже начался.</div>
                    <div class="xpl-chip neutral xpl-r" data-line="4"><b>Смена времени в США.</b> Если выход не попадает на 11:00 New York, бот стоит.</div>
                </div>`,
                lines: [
                    'Бот не торгует, когда эстафеты нет.',
                    'В выходные и праздники Кореи и Америки.',
                    'Утром после отчёта Micron: такие дни слишком непредсказуемы.',
                    'Если цикл опоздал больше чем на полчаса — бот пропускает день.',
                    'И если из-за смены времени выход не попадает на одиннадцать утра по Нью-Йорку. Тогда бот ждёт, пока оператор не поправит настройку.',
                ],
            },
            {
                chapter: 'Пилот', kicker: 'Проверка', title: 'Тридцать торговых дней',
                note: 'Критерий записан до запуска. На истории: +0,43R на сделку, 176 сделок за 148 дней. Вживую жду около половины.',
                visual: `<div class="xpl-tiles" style="--cols:3">
                        <div class="xpl-tile xpl-r" data-line="1"><b class="xpl-good">≥ +0,1R</b><span>держим, проверяем слой тренда</span></div>
                        <div class="xpl-tile xpl-r" data-line="2"><b class="xpl-warn">0…+0,1R</b><span>ещё 30 дней</span></div>
                        <div class="xpl-tile xpl-r" data-line="3"><b class="xpl-bad">&lt; 0 или −6R</b><span>пауза и разбор</span></div>
                    </div>`,
                lines: [
                    'Это пилот на тридцать торговых дней.',
                    'Если средняя сделка приносит хотя бы одну десятую ставки, стратегия остаётся, и мы проверяем следующий слой: тренд с удержанием через ночь.',
                    'Если результат между нулём и одной десятой — смотрим ещё тридцать дней.',
                    'Если результат ниже нуля или просадка больше шести ставок — пауза и разбор.',
                ],
            },
            {
                chapter: 'Итог', kicker: 'Главное в одной фразе', title: 'Корея ушла — Micron догонит — одна ставка риска',
                note: 'Включает и выключает стратегию оператор.',
                visual: `<div class="xpl-tiles" style="--cols:1">
                        <div class="xpl-tile xpl-r" data-line="1"><b class="xpl-warn">07:00 UTC</b><span>разрыв Кореи и MU больше половины обычного</span></div>
                        <div class="xpl-tile xpl-r" data-line="2"><b class="xpl-good">Сделка</b><span>в сторону Кореи, стоп 2 ATR, без тейка</span></div>
                        <div class="xpl-tile xpl-r" data-line="3"><b>11:00 NY</b><span>выход по времени или раньше по стопу</span></div>
                    </div>
                    <div class="xpl-stamp xpl-warn" data-line="4">код, без модели</div>`,
                lines: [
                    'Итак, главное.',
                    'В семь утра по UTC бот смотрит, насколько Корея ушла дальше Micron.',
                    'Если разрыв заметный, бот входит в сторону Кореи со стопом и без тейка.',
                    'В одиннадцать по Нью-Йорку он выходит по времени, если стоп не сработал раньше.',
                    'Все решения принимает код, без языковой модели.',
                ],
            },
        ],
    };
})();
