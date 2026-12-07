// Strategy explainers: an animated "how it works" walkthrough per strategy,
// opened from the strategy detail header. Every strategy change updates its
// explainer (operator practice since 2026-10-23).
//
// A strategy's explainer registers itself in window.LudoExplainers[strategyID]:
//   { title, eyebrow, foot, scenes: [{ chapter, kicker, title, note, visual, lines }] }
// visual is static HTML/SVG authored in the explainer file. An element with
// data-line="N" stays hidden until narration line N starts; data-mark="N" only
// gains the .shown class then (to recolour something already visible).
// Narration lines carry words and whole numbers only: the browser voice reads
// symbols and decimals badly.
(function () {
    const registry = window.LudoExplainers = window.LudoExplainers || {};
    const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
    const soundKey = 'ludobot.explainer.sound';
    let player = null;

    function hasStrategyExplainer(id) {
        return Boolean(id && registry[id]);
    }

    function el(tag, cls, text) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = String(text);
        return e;
    }

    function pickVoice() {
        if (!synth) return null;
        const ru = synth.getVoices().filter(v => /^ru/i.test(v.lang));
        return ru.find(v => /Milena|Google|Yuri|Katya|Irina|Pavel|Svetlana|Dariya/i.test(v.name)) || ru[0] || null;
    }

    function readSoundPref() {
        try { return localStorage.getItem(soundKey) !== 'off'; } catch (e) { return true; }
    }

    function writeSoundPref(on) {
        try { localStorage.setItem(soundKey, on ? 'on' : 'off'); } catch (e) { /* storage blocked: keep the in-memory choice */ }
    }

    function buildDialog(x) {
        const overlay = el('div', 'xpl-overlay');
        overlay.innerHTML = `
            <div class="xpl-dialog" role="dialog" aria-modal="true" aria-labelledby="xplTitle">
                <header class="xpl-head">
                    <div class="xpl-head__text">
                        <span class="xpl-eyebrow"></span>
                        <h2 class="xpl-title" id="xplTitle"></h2>
                    </div>
                    <button type="button" class="ludo-button ludo-button--ghost xpl-close" data-xpl="close" aria-label="Закрыть">✕</button>
                </header>
                <div class="xpl-stage" aria-live="off"></div>
                <p class="xpl-sub" aria-live="polite"></p>
                <div class="xpl-controls">
                    <button type="button" class="ludo-button ludo-button--secondary" data-xpl="prev" aria-label="Предыдущая сцена"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg></button>
                    <button type="button" class="ludo-button ludo-button--primary" data-xpl="play"><svg viewBox="0 0 24 24" aria-hidden="true"></svg><span></span></button>
                    <button type="button" class="ludo-button ludo-button--secondary" data-xpl="next" aria-label="Следующая сцена"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg></button>
                    <button type="button" class="ludo-button ludo-button--ghost" data-xpl="sound" aria-pressed="false"></button>
                    <span class="xpl-where"></span>
                </div>
                <p class="xpl-voice-note"></p>
                <nav class="xpl-chapters" aria-label="Сцены"></nav>
                <details class="xpl-transcript"><summary>Весь текст</summary></details>
                <p class="xpl-foot"></p>
            </div>`;
        overlay.querySelector('.xpl-eyebrow').textContent = x.eyebrow || 'Как работает стратегия';
        overlay.querySelector('.xpl-title').textContent = x.title;
        overlay.querySelector('.xpl-foot').textContent = x.foot || '';
        const stage = overlay.querySelector('.xpl-stage');
        const transcript = overlay.querySelector('.xpl-transcript');
        x.scenes.forEach((sc, i) => {
            const s = el('section', 'xpl-scene');
            s.setAttribute('aria-label', sc.title);
            const t = el('div', 'xpl-txt');
            t.append(el('span', 'xpl-kicker', sc.kicker), el('h3', null, sc.title));
            if (sc.note) t.append(el('p', 'xpl-note', sc.note));
            const vis = el('div', 'xpl-vis');
            vis.innerHTML = sc.visual || '';
            s.append(t, vis);
            stage.append(s);
            transcript.append(el('h4', null, `${i + 1}. ${sc.title}`), el('p', null, sc.lines.join(' ')));
        });
        return overlay;
    }

    function openStrategyExplainer(id) {
        const x = registry[id];
        if (!x || player) return;
        const overlay = buildDialog(x);
        document.body.append(overlay);
        document.body.classList.add('xpl-open');

        const q = sel => overlay.querySelector(sel);
        const stage = q('.xpl-stage');
        const scenes = [...overlay.querySelectorAll('.xpl-scene')];
        const sub = q('.xpl-sub');
        const where = q('.xpl-where');
        const playBtn = q('[data-xpl="play"]');
        const soundBtn = q('[data-xpl="sound"]');
        const voiceNote = q('.xpl-voice-note');
        const chapters = q('.xpl-chapters');
        const lines = x.scenes.map(sc => sc.lines);
        let idx = 0, line = 0, playing = false, finished = false, gen = 0, timer = null;
        let sound = Boolean(synth) && readSoundPref();
        let voice = pickVoice();
        if (synth) synth.onvoiceschanged = () => { voice = pickVoice(); };

        x.scenes.forEach((sc, i) => {
            const b = el('button');
            b.type = 'button';
            const seg = el('span', 'seg');
            seg.append(el('i'));
            b.append(seg, el('span', null, sc.chapter));
            b.setAttribute('aria-label', `Сцена ${i + 1}: ${sc.chapter}`);
            b.addEventListener('click', () => start(i));
            chapters.append(b);
        });
        const chapBtns = [...chapters.children];

        function reveal(n) {
            scenes[idx].querySelectorAll('[data-line], [data-mark]').forEach(e => {
                const at = Number(e.dataset.line ?? e.dataset.mark);
                if (at <= n) e.classList.add('shown');
            });
        }

        function showScene(i) {
            scenes.forEach((s, k) => {
                s.classList.toggle('on', k === i);
                s.querySelectorAll('.shown').forEach(e => e.classList.remove('shown'));
            });
            chapBtns.forEach((b, k) => {
                b.classList.toggle('done', k < i);
                b.setAttribute('aria-current', k === i ? 'true' : 'false');
            });
            where.textContent = `${i + 1} из ${scenes.length}`;
        }

        function setSeg() {
            chapBtns[idx].querySelector('i').style.width = `${Math.round(line / lines[idx].length * 100)}%`;
        }

        function ui() {
            const label = playing ? 'Пауза' : (finished ? 'Сначала' : 'Смотреть');
            playBtn.querySelector('span').textContent = label;
            playBtn.setAttribute('aria-label', label);
            playBtn.querySelector('svg').innerHTML = playing ? '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>' : '<path d="M7 5v14l12-7z"/>';
            soundBtn.setAttribute('aria-pressed', String(sound));
            soundBtn.textContent = sound ? 'Озвучка: вкл' : 'Озвучка: выкл';
            stage.classList.toggle('paused', !playing);
        }

        function stopTimers() {
            gen++;
            clearTimeout(timer);
            if (synth) synth.cancel();
        }

        function finish() {
            playing = false;
            finished = true;
            chapBtns.forEach(b => b.classList.add('done'));
            ui();
        }

        function start(i) {
            stopTimers();
            finished = false;
            chapBtns.forEach(b => { b.querySelector('i').style.width = ''; });
            idx = i;
            line = 0;
            playing = true;
            showScene(i);
            ui();
            step(gen);
        }

        function step(g) {
            if (g !== gen) return;
            const L = lines[idx];
            setSeg();
            if (line >= L.length) {
                timer = setTimeout(() => {
                    if (g !== gen) return;
                    if (idx < scenes.length - 1) start(idx + 1); else finish();
                }, 1200);
                return;
            }
            reveal(line);
            const text = L[line];
            sub.textContent = text;
            const next = () => {
                if (g !== gen) return;
                line++;
                timer = setTimeout(() => step(g), 250);
            };
            voice = voice || pickVoice();
            if (sound && synth && voice) {
                const u = new SpeechSynthesisUtterance(text);
                u.voice = voice;
                u.lang = voice.lang;
                u.rate = 1;
                let done = false;
                // Some browsers never fire onend; the safety timer keeps the show moving.
                const safety = setTimeout(() => { if (!done) { done = true; next(); } }, text.length * 120 + 5000);
                u.onend = u.onerror = () => {
                    if (done) return;
                    done = true;
                    clearTimeout(safety);
                    next();
                };
                synth.speak(u);
            } else {
                timer = setTimeout(next, Math.max(3000, text.length * 75));
            }
        }

        function pause() { stopTimers(); playing = false; ui(); }
        function resume() {
            if (finished) { start(0); return; }
            playing = true;
            ui();
            step(++gen);
        }

        function toggleSound() {
            if (!synth) { voiceNote.textContent = 'Этот браузер не умеет синтез речи. Ролик идёт с субтитрами.'; return; }
            voice = voice || pickVoice();
            if (!sound && !voice) { voiceNote.textContent = 'В этом браузере нет русского голоса. Ролик идёт с субтитрами.'; return; }
            sound = !sound;
            writeSoundPref(sound);
            ui();
            if (playing) { stopTimers(); step(gen); }
        }

        function onKey(e) {
            if (e.key === 'Escape') { e.preventDefault(); closeStrategyExplainer(); return; }
            if (e.target.closest('button, summary, a')) return;
            if (e.code === 'Space') { e.preventDefault(); if (playing) pause(); else resume(); }
            if (e.code === 'ArrowRight') start(Math.min(scenes.length - 1, idx + 1));
            if (e.code === 'ArrowLeft') start(Math.max(0, idx - 1));
        }

        function onVisibility() { if (document.hidden && playing) pause(); }

        overlay.addEventListener('click', e => {
            if (e.target === overlay) { closeStrategyExplainer(); return; }
            const action = e.target.closest('[data-xpl]')?.dataset.xpl;
            if (action === 'close') closeStrategyExplainer();
            if (action === 'play') { if (playing) pause(); else resume(); }
            if (action === 'prev') start(Math.max(0, idx - 1));
            if (action === 'next') start(Math.min(scenes.length - 1, idx + 1));
            if (action === 'sound') toggleSound();
        });
        document.addEventListener('keydown', onKey);
        document.addEventListener('visibilitychange', onVisibility);

        player = {
            overlay,
            returnFocus: document.activeElement,
            stop() {
                stopTimers();
                if (synth) synth.onvoiceschanged = null;
                document.removeEventListener('keydown', onKey);
                document.removeEventListener('visibilitychange', onVisibility);
            },
        };
        q('[data-xpl="close"]').focus();
        start(0);
    }

    function closeStrategyExplainer() {
        if (!player) return;
        const { overlay, returnFocus } = player;
        player.stop();
        player = null;
        overlay.remove();
        document.body.classList.remove('xpl-open');
        if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
    }

    window.hasStrategyExplainer = hasStrategyExplainer;
    window.openStrategyExplainer = openStrategyExplainer;
    window.closeStrategyExplainer = closeStrategyExplainer;
})();
