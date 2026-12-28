// Ludobot Live · page copy.
// The bot publishes facts only (data/snapshot.json, schema 1). Every word the
// page says about a strategy or an exit lives here, so copy changes never need
// a bot release. Keys are strategy ids and exit codes from the snapshot.
window.LB_COPY = {
    // kind: rules = code only; llm = a model decides; research = LLM research
    // loop; ensemble = several models vote. film: its narrated video in media/
    // (source: showcase/films/), filmTime: the length shown on the button.
    strategies: {
        'strat-fleet-impulse-15-v1': {
            title: 'Impulse Fleet', kind: 'rules', film: 'impulse-fleet', filmTime: '1:11',
            note: 'Watches 18 coins and trades an unusually sharp hourly move in the direction of the coin\'s trend. Every entry gets an exchange stop at once.',
            research: 'Tested on 18 coins over 2019–2026. Three exit variants compared on that history; the winner keeps a target on shorts only.',
        },
        'strat-fleet-impulse-15-paper-v1': {
            title: 'Impulse Fleet', kind: 'rules', film: 'impulse-fleet', filmTime: '1:11',
            note: 'Watches 18 coins and trades an unusually sharp hourly move in the direction of the coin\'s trend. The same rules as on real money, filled on paper at live prices.',
            research: 'Tested on 18 coins over 2019–2026. Three exit variants compared on that history; the winner keeps a target on shorts only.',
        },
        'strat-ant-specialist-v1': {
            title: 'ANT Specialist', kind: 'llm',
            note: 'An LLM trades one stock perp, Anthropic, inside the US session. It enters with a stop and a take-profit.',
        },
        'strat-nvda-specialist-v1': {
            title: 'NVDA Specialist', kind: 'llm',
            note: 'An LLM trades one stock, NVIDIA, inside the US session. It enters with a stop and a take-profit.',
            research: 'Every trade carries the prompt version that made it, so each prompt change is measured on its own trades.',
        },
        'strat-memory-relay-mu-v1': {
            title: 'Memory Relay', kind: 'rules', film: 'memory-relay', filmTime: '1:09',
            note: 'Seoul trades memory chips first; Micron catches up in New York. It trades the gap and is out by 11:00 New York time.',
            research: 'On history: +0.43R a trade over 176 trades. The pass rule for the 30-day live pilot was written before launch.',
        },
        'strat-fleet-impulse-short-v1': { kind: 'rules', note: 'The impulse fleet in short-only mode through the October slide.' },
        'strat-fleet-impulse-inv-v1': { kind: 'rules', note: 'Experiment: the impulse fleet with its signals inverted.' },
        'strat-research-loop-v1': { kind: 'research', note: 'An LLM proposes market hypotheses and tests each one live with a small size.' },
        'strat-1786877563936505695': { kind: 'research', note: 'Research loop, second version: claims are graded before money goes in.' },
        'strat-1786879579435440862': { kind: 'research', note: 'Research loop, second version: claims are graded before money goes in.' },
        'strat-mu-mini-arena-canary-v1': { kind: 'llm', note: 'A low-cost model trades Micron with a small size, as a canary for model quality.' },
        'strat-btc-mini-arena-canary-v1': { kind: 'llm', note: 'A low-cost model trades Bitcoin with a small size, as a canary for model quality.' },
        'strat-btc-specialist-v1': { kind: 'llm', note: 'An LLM specialist on one instrument: Bitcoin.' },
        'strat-eth-specialist-v1': { kind: 'llm', note: 'An LLM specialist on one instrument: Ether.' },
        'strat-gold-specialist-v1': { kind: 'llm', note: 'An LLM specialist on one instrument: gold.' },
        'strat-oil-specialist-v1': { kind: 'llm', note: 'An LLM specialist on one instrument: crude oil.' },
        'strat-1781324690407304450': { kind: 'llm', note: 'Early LLM agent: swing trades both ways on Bitcoin.' },
        'strat-eth-swing-ls-v1': { kind: 'llm', note: 'Early LLM agent: swing trades both ways on Ether.' },
        'strat-1782590903886517664': { kind: 'llm', note: 'Early LLM agent: fades stretched moves on Ether.' },
        'strat-1783208807626886961': { kind: 'llm', note: 'Early LLM agent with a free hand on Bitcoin.' },
        'strat-1783677549155545478': { kind: 'llm', note: 'Early LLM agent trading Micron inside the US session.' },
        'strat-1784747393587800509': { kind: 'llm', note: 'Early LLM agent trading the SpaceX perp inside the US session.' },
        'strat-eth-democracy-v2-live': { kind: 'ensemble', note: 'Several models score the same setup; the trade follows the vote.' },
    },
    // The ledger cannot tell a close by hand from a stop: it files both as
    // tp_sl. Minutes at which open trades were closed by hand, UTC.
    closedByHand: ['2026-12-27T07:55'],
    // Exit codes from the trade ledger. tp_sl is split by result on the page.
    exits: {
        tp: 'Take-profit',
        sl: 'Stop-loss',
        breakeven: 'Stop at entry',
        time_stop: 'Time stop',
        session_flatten: 'Session close',
        ledger_repair: 'Reconciled',
        horizon_elapsed: 'Horizon reached',
        breakeven_stop: 'Breakeven stop',
        trail_stop: 'Trailing stop',
        invalidation: 'Setup invalidated',
        max_hold: 'Time exit',
        discretionary_close: 'Closed by the model',
    },
};
