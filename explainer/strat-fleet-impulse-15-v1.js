// How Impulse Fleet FR — direct v1 (strat-fleet-impulse-15-v1) works. Describes binary v0.24.4:
// impulse up → long at once, no take-profit (the stop trails); impulse down → short at once,
// take-profit 1.05R (take_profit_side "short", docs/spec-fleet-take-profit-side-v1.md).
// Update this file with every change to the strategy (see web/js/explainer.js).
(function () {
    const COINS = ['BTC', 'ETH', 'ZEC', 'SOL', 'XRP', 'NEAR', 'ENA', 'ARB', 'TAO', 'DOGE', 'kPEPE', 'SUI', 'LINK', 'WLD', 'AAVE', 'UNI', 'AVAX', 'HYPE'];

    const coinGrid = COINS.map(c => c === 'SUI'
        ? '<span class="xpl-coin is-hot" data-mark="1">▲ SUI</span>'
        : c === 'AVAX' ? '<span class="xpl-coin is-short" data-mark="2">▼ AVAX</span>'
        : `<span class="xpl-coin">${c}</span>`).join('');

    // One hourly candle for a diagram: x, open y, close y (SVG y grows down).
    function candle(x, o, c) {
        const top = Math.min(o, c), h = Math.max(3, Math.abs(o - c));
        const tone = c < o ? 'f-good' : 'f-bad';
        return `<line x1="${x + 6}" x2="${x + 6}" y1="${top - 5}" y2="${top + h + 5}" class="s-flat" stroke-width="1.5"/>`
            + `<rect x="${x}" y="${top}" width="12" height="${h}" rx="2" class="${tone}"/>`;
    }

    const small = [[120, 112], [112, 118], [118, 110], [110, 116], [116, 108], [108, 114], [114, 120], [120, 113], [113, 117], [117, 111], [111, 115], [115, 110]];
    const vols = [10, 14, 9, 12, 11, 15, 10, 13, 12, 9, 14, 11];
    const impulseSVG = `<svg class="xpl-diag" viewBox="0 0 420 240" role="img" aria-label="Обычные часовые свечи, одна большая свеча-импульс и её объём">
        <g data-line="0">${small.map(([o, c], i) => candle(16 + i * 24, o, c)).join('')}</g>
        <g data-line="1">
            <line x1="290" x2="352" y1="91" y2="91" class="dash s-acc"/>
            <text x="356" y="95" class="t-acc">1,5 хода</text>
            <g class="xpl-pop">${candle(316, 112, 40)}</g>
        </g>
        <g data-line="2">
            ${vols.map((h, i) => `<rect x="${16 + i * 24}" y="${228 - h}" width="12" height="${h}" rx="1" class="f-flat"/>`).join('')}
            <rect x="316" y="176" width="12" height="52" rx="1" class="f-acc xpl-pop"/>
            <line x1="10" x2="352" y1="199" y2="199" class="dash s-acc"/>
            <text x="356" y="203" class="t-acc">2,5× объём</text>
        </g>
        <g data-line="3">
            <line x1="334" x2="334" y1="22" y2="232" class="dash s-fg"/>
            <text x="190" y="16" class="t-fg">конец часа → решение</text>
        </g>
    </svg>`;

    // One side of the rule: the impulse candle and the trade in its direction.
    function sideSVG(label, up) {
        const flat = up ? 'M10 100 L28 96 L46 102 L64 98' : 'M10 40 L28 44 L46 38 L64 42';
        const body = up ? candle(74, 98, 50) : candle(74, 42, 92);
        const after = up ? 'M94 50 L122 40 L150 30 L190 16' : 'M94 92 L122 102 L150 110 L190 120';
        const tone = up ? 'good' : 'bad';
        const end = up ? [190, 16] : [190, 120];
        return `<svg class="xpl-diag" viewBox="0 0 200 130" role="img" aria-label="${label}">
            <path d="${flat}" class="ln s-flat"/>${body}
            <path d="${after}" class="ln s-${tone} xpl-draw" pathLength="1" style="--d:.5s"/>
            <circle cx="${end[0]}" cy="${end[1]}" r="5" class="f-${tone} xpl-pop" style="--d:1.6s"/>
        </svg>`;
    }

    // Exit chart for a short: stop above the entry, +1 stake and the take below it.
    const S = { stop: 22, entry: 62, plus1: 100, take: 110 };
    function shortExitSVG(label, points, tone) {
        const pts = points.map(([x, y]) => [Math.round(x * 0.7), y]);
        const end = pts[pts.length - 1];
        return `<svg class="xpl-diag" viewBox="0 0 140 120" role="img" aria-label="${label}">
            <line x1="0" x2="140" y1="${S.stop}" y2="${S.stop}" class="dash s-bad"/>
            <line x1="0" x2="140" y1="${S.entry}" y2="${S.entry}" class="solid s-acc"/>
            <line x1="0" x2="140" y1="${S.plus1}" y2="${S.plus1}" class="dash s-flat"/>
            <line x1="0" x2="140" y1="${S.take}" y2="${S.take}" class="dash s-good"/>
            <path d="M${pts.map(p => p.join(' ')).join(' L')}" class="ln ${tone} xpl-draw" pathLength="1" style="--dur:1.6s"/>
            <circle cx="${end[0]}" cy="${end[1]}" r="5" class="${tone.replace('s-', 'f-')} xpl-pop" style="--d:1.6s"/>
        </svg>`;
    }

    // Exit chart for a long: no target; the stop below the entry moves to the
    // entry at +1 stake and then follows the best close. 16 px = 1 stake,
    // the trail (3 ATR4h = 1.67 stakes) 27 px below the best close.
    const L = { stop: 106, entry: 90, plus1: 74 };
    function longExitSVG(label, points, stopPath, tone) {
        const end = points[points.length - 1];
        return `<svg class="xpl-diag" viewBox="0 0 140 120" role="img" aria-label="${label}">
            <line x1="0" x2="140" y1="${L.entry}" y2="${L.entry}" class="solid s-acc"/>
            <line x1="0" x2="140" y1="${L.plus1}" y2="${L.plus1}" class="dash s-flat"/>
            <path d="M${stopPath.map(p => p.join(' ')).join(' L')}" class="dash s-bad"/>
            <path d="M${points.map(p => p.join(' ')).join(' L')}" class="ln ${tone} xpl-draw" pathLength="1" style="--dur:1.6s"/>
            <circle cx="${end[0]}" cy="${end[1]}" r="5" class="${tone.replace('s-', 'f-')} xpl-pop" style="--d:1.6s"/>
        </svg>`;
    }

    const shortPanels = `<div class="xpl-panels" style="--cols:3">
        <div class="xpl-panel bad" data-line="1"><strong class="xpl-bad">−1 ставка</strong><span>цена дошла до стопа</span>
            ${shortExitSVG('Цена идёт вверх до стопа', [[8, 62], [30, 58], [52, 66], [74, 50], [96, 44], [118, 52], [140, 34], [162, 30], [184, 22]], 's-bad')}</div>
        <div class="xpl-panel good" data-line="2"><strong class="xpl-good">+1,05 ставки</strong><span>цена дошла до тейка</span>
            ${shortExitSVG('Цена падает до тейка', [[8, 62], [30, 66], [52, 58], [74, 76], [96, 84], [118, 80], [140, 98], [162, 104], [184, 110]], 's-good')}</div>
        <div class="xpl-panel" data-line="3"><strong>≈ 0</strong><span>стоп уже на входе</span>
            ${shortExitSVG('Цена падает на одну ставку и возвращается ко входу', [[8, 62], [30, 70], [52, 64], [74, 82], [96, 92], [112, 100], [130, 90], [150, 78], [168, 70], [184, 62]], 's-fg')}</div>
    </div>
    <div class="xpl-legend" data-line="1">
        <span><i class="bad dashed"></i>стоп</span><span><i class="warn"></i>вход</span>
        <span><i class="flat dashed"></i>+1 ставка: стоп → на вход</span><span><i class="good dashed"></i>тейк</span>
    </div>`;

    const longPanels = `<div class="xpl-panels" style="--cols:3">
        <div class="xpl-panel bad" data-line="1"><strong class="xpl-bad">−1 ставка</strong><span>цена дошла до стопа</span>
            ${longExitSVG('Цена падает до стопа', [[4, 90], [24, 93], [44, 86], [64, 96], [84, 99], [104, 102], [124, 106]], [[0, 106], [140, 106]], 's-bad')}</div>
        <div class="xpl-panel" data-line="2"><strong>≈ 0</strong><span>стоп уже на входе</span>
            ${longExitSVG('Цена растёт на одну ставку и возвращается ко входу', [[4, 90], [24, 84], [44, 78], [64, 72], [84, 78], [104, 84], [124, 90]], [[0, 106], [60, 106], [60, 90], [140, 90]], 's-fg')}</div>
        <div class="xpl-panel good" data-line="3"><strong class="xpl-good">+3 ставки</strong><span>стоп идёт следом за ценой</span>
            ${longExitSVG('Цена долго растёт, стоп идёт за ней и закрывает сделку с большой прибылью', [[4, 90], [18, 82], [32, 72], [46, 58], [60, 44], [74, 30], [88, 18], [102, 10], [116, 24], [130, 37]], [[0, 106], [32, 106], [32, 90], [46, 90], [46, 85], [60, 85], [60, 71], [74, 71], [74, 57], [88, 57], [88, 45], [102, 45], [102, 37], [140, 37]], 's-good')}</div>
    <div class="xpl-legend" data-line="1">
        <span><i class="bad dashed"></i>стоп</span><span><i class="warn"></i>вход</span><span><i class="flat dashed"></i>+1 ставка: стоп → на вход</span>
    </div>`;

    window.LudoExplainers = window.LudoExplainers || {};
    window.LudoExplainers['strat-fleet-impulse-15-v1'] = {
        title: 'Impulse Fleet FR — direct v1',
        foot: 'Описывает бинарь v0.24.4: прямой флот, тейк 1,05 ставки только у шортов (take_profit_side: short), лонги без тейка, без повторного входа на свече выхода (fleet_skip_exit_candle). Реестр гипотез №97, №109. Эксплейнер обновлён 06.11.2026.',
        scenes: [
            {
                chapter: 'Суть', kicker: 'Суть за полминуты', title: 'Резкий час — сделка по ходу движения',
                note: '18 монет. Импульс вверх — лонг, импульс вниз — шорт. Вход и выход считает код, без языковой модели.',
                visual: `<div class="xpl-coins">${coinGrid}</div>
                    <div class="xpl-tiles" data-line="2">
                        <div class="xpl-tile xpl-r"><b class="xpl-good">▲ SUI: лонг</b><span>без тейка, стоп идёт за ценой</span></div>
                        <div class="xpl-tile xpl-r" style="--d:.3s"><b class="xpl-bad">▼ AVAX: шорт</b><span>тейк 1,05 ставки</span></div>
                    </div>`,
                lines: [
                    'Эта стратегия торгует восемнадцать монет на бирже Хайперликвид.',
                    'Каждый час бот ищет на этих монетах необычно резкую свечу. Такую свечу мы называем импульсом.',
                    'Бот идёт по ходу импульса. На импульс вверх он открывает лонг, на импульс вниз — шорт.',
                    'Риск каждой сделки ограничен одной ставкой. Шорт забирает прибыль чуть больше одной ставки. Лонг цели не имеет и держится, пока цена растёт.',
                ],
            },
            {
                chapter: 'Импульс', kicker: 'Сигнал', title: 'Импульс — час, непохожий на обычные',
                note: 'Обычный ход — средний размах 14 прошлых часовых свечей (ATR). Средний объём — за 24 часа.',
                visual: impulseSVG,
                lines: [
                    'Импульс — это час, который сильно отличается от обычных часов.',
                    'Первое условие. Тело свечи больше полутора обычных часовых ходов.',
                    'Второе условие. Объём за этот час в два с половиной раза больше среднего объёма за прошлые сутки.',
                    'Бот смотрит только на закрытые свечи. Решение приходит сразу после конца часа.',
                ],
            },
            {
                chapter: 'Фильтры', kicker: 'Фильтры', title: 'Импульс засчитывается только по тренду',
                note: 'Средняя — за 1200 часов, около 50 дней. Фандинг — за 90 дней.',
                visual: `<div class="xpl-chips">
                    <div class="xpl-chip good xpl-r" data-line="1"><b>Тренд.</b> Импульс вверх — только выше средней за 50 дней. Импульс вниз — только ниже неё.</div>
                    <div class="xpl-chip good xpl-r" data-line="2"><b>Будни.</b> Свечи субботы и воскресенья (UTC) пропускаем.</div>
                    <div class="xpl-chip good xpl-r" data-line="3"><b>Фандинг.</b> Пропуск, если фандинг в крайних 20% за 90 дней в сторону импульса: толпа уже там.</div>
                </div>`,
                lines: [
                    'Не каждый импульс становится сигналом. Бот проверяет ещё три условия.',
                    'Тренд. Лонг только если цена выше своей средней за пятьдесят дней. Шорт только если цена ниже неё. Так бот входит по тренду монеты.',
                    'Будни. Свечи субботы и воскресенья бот пропускает.',
                    'Фандинг. Если толпа уже стоит в сторону импульса, бот пропускает сигнал.',
                ],
            },
            {
                chapter: 'Сторона', kicker: 'Главное правило', title: 'Вверх — лонг, вниз — шорт, сразу',
                note: 'Оба входа — по рынку сразу после закрытия часа.',
                visual: `<div class="xpl-panels">
                    <div class="xpl-panel good" data-line="1"><strong>Импульс вверх</strong><span>лонг по ходу движения</span>${sideSVG('Зелёная свеча вверх и лонг по ходу движения', true)}</div>
                    <div class="xpl-panel bad" data-line="2"><strong>Импульс вниз</strong><span>шорт по ходу движения</span>${sideSVG('Красная свеча вниз и шорт по ходу движения', false)}</div>
                </div>`,
                lines: [
                    'Главное правило простое: бот продолжает импульс.',
                    'Импульс вверх — лонг. Лонг зарабатывает, когда цена растёт.',
                    'Импульс вниз — шорт. Шорт зарабатывает, когда цена падает.',
                ],
            },
            {
                chapter: 'Ставка', kicker: 'Размер сделки', title: 'Одна ставка — четверть процента капитала',
                note: 'Ставка (R) — убыток, если сработал стоп. Потолок позиции иногда делает ставку меньше 0,25%.',
                visual: `<div class="xpl-tiles" style="--cols:3">
                        <div class="xpl-tile xpl-r" data-line="1"><b>1,8 × ATR 4 ч</b><span>расстояние до стопа</span></div>
                        <div class="xpl-tile xpl-r" data-line="2"><b>0,25%</b><span>капитала стоит стоп</span></div>
                        <div class="xpl-tile xpl-r" data-line="3"><b>≤ 2×</b><span>плечо, у позиции есть потолок</span></div>
                    </div>`,
                lines: [
                    'Перед входом бот ставит стоп. У лонга стоп ниже цены входа, у шорта — выше.',
                    'Расстояние до стопа — почти два обычных хода цены за четыре часа. Это расстояние мы называем одной ставкой.',
                    'Размер позиции бот подбирает так, чтобы стоп стоил четверть процента капитала. У позиции есть потолок, плечо не больше двух.',
                ],
            },
            {
                chapter: 'Выход шорта', kicker: 'Выход шорта', title: 'Шорт: стоп, тейк или ноль',
                note: 'Стоп и тейк стоят на бирже с момента входа. Когда цена прошла одну ставку в нашу сторону, стоп переезжает на вход.',
                visual: shortPanels,
                lines: [
                    'У шорта три выхода.',
                    'Первый. Цена пошла вверх до стопа. Убыток — одна ставка.',
                    'Второй. Цена упала чуть больше чем на одну ставку. Срабатывает тейк, и бот забирает прибыль.',
                    'Третий. Цена упала на одну ставку и вернулась. Стоп к этому моменту уже на входе. Сделка закрывается около нуля.',
                ],
            },
            {
                chapter: 'Выход лонга', kicker: 'Выход лонга', title: 'Лонг: тейка нет, стоп идёт за ценой',
                note: 'После +1 ставки стоп на входе, дальше он держится в 3 ATR 4 ч ниже лучшего часового закрытия. Лимит — 14 дней.',
                visual: longPanels,
                lines: [
                    'У лонга тейка нет.',
                    'Если цена сразу пошла вниз, стоп забирает одну ставку.',
                    'Когда цена прошла одну ставку вверх, стоп переезжает на вход. Если цена вернулась, сделка закрывается около нуля.',
                    'Если рост продолжается, стоп идёт следом за ценой. Он закрывает сделку только на откате, когда прибыль уже большая.',
                    'Если за четырнадцать дней стоп не сработал, бот закрывает сделку по рынку.',
                ],
            },
            {
                chapter: 'Почему', kicker: 'Почему тейк только у шортов', title: 'Лонги кормят редкие длинные ходы',
                note: 'История 2019–2026, 18 монет, годовой рост при просадке 20%: тейк только у шортов +71% и +34%, тейк у всех +48% и +15%, без тейка +51% и +23%.',
                visual: `<div class="xpl-tiles" style="--cols:3">
                        <div class="xpl-tile xpl-r" data-line="1"><b class="xpl-good">+71% / +34%</b><span>тейк только у шортов (2019–22 / 2023–26)</span></div>
                        <div class="xpl-tile xpl-r" data-line="2"><b class="xpl-warn">+48% / +15%</b><span>тейк у всех: лонги теряют длинные ходы</span></div>
                        <div class="xpl-tile xpl-r" data-line="3"><b>+51% / +23%</b><span>без тейка: шорты дольше держат место</span></div>
                    </div>`,
                lines: [
                    'Почему тейк только у шортов?',
                    'Лонги зарабатывают на редких длинных ростах. Тейк срезал бы именно их.',
                    'Шорт с тейком закрывается раньше. Он освобождает монету и место для новой сделки и снижает просадку.',
                    'В истории с две тысячи девятнадцатого года такой флот рос быстрее всех вариантов. Но в октябре этого года лонги теряли: этот флот выигрывает не каждый месяц.',
                ],
            },
            {
                chapter: 'Лимиты', kicker: 'Лимиты', title: 'Не больше двенадцати позиций',
                note: 'Лимиты флота: 12 позиций всего и 8 в одну сторону. Монета с открытой позицией — даже чужой — не торгуется.',
                visual: `<div class="xpl-chips">
                    <div class="xpl-chip neutral xpl-r" data-line="1"><b>Одна позиция на монету.</b> Пока она открыта, новые импульсы этой монеты пропускаем.</div>
                    <div class="xpl-chip neutral xpl-r" data-line="2"><b>12 всего, 8 в одну сторону.</b> Первыми входят самые сильные импульсы часа.</div>
                    <div class="xpl-chip neutral xpl-r" data-line="3"><b>Без повторного входа на свече выхода.</b> Сделка закрылась внутри импульса — этот импульс пропускаем.</div>
                </div>`,
                lines: [
                    'Флот следит, чтобы ставок не было слишком много.',
                    'На одной монете только одна позиция. Пока она открыта, новые импульсы этой монеты бот пропускает.',
                    'Всего открыто не больше двенадцати позиций и не больше восьми в одну сторону. Если в один час сработало много монет, первыми входят самые сильные импульсы.',
                    'Если сделка по монете закрылась внутри той же свечи, что дала сигнал, бот этот сигнал пропускает. Так он не заходит второй раз в уже прошедшее движение.',
                ],
            },
            {
                chapter: 'Итог', kicker: 'Главное в одной фразе', title: 'Резкий час — сделка по ходу — одна ставка риска',
                note: 'Включает и выключает стратегию оператор.',
                visual: `<div class="xpl-tiles" style="--cols:1">
                        <div class="xpl-tile xpl-r" data-line="1"><b class="xpl-warn">Сигнал</b><span>резкий час по тренду монеты</span></div>
                        <div class="xpl-tile xpl-r" data-line="2"><b class="xpl-good">Лонг</b><span>на импульс вверх, без тейка, стоп идёт за ценой</span></div>
                        <div class="xpl-tile xpl-r" data-line="3"><b class="xpl-bad">Шорт</b><span>на импульс вниз, тейк 1,05 ставки</span></div>
                    </div>
                    <div class="xpl-stamp xpl-warn" data-line="4">код, без модели</div>`,
                lines: [
                    'Итак, главное.',
                    'Бот ловит необычно резкий час на одной из восемнадцати монет, по тренду этой монеты.',
                    'На импульс вверх — лонг без тейка. Стоп идёт за ценой.',
                    'На импульс вниз — шорт с тейком чуть больше одной ставки.',
                    'Все решения принимает код, без языковой модели.',
                ],
            },
        ],
    };
})();
