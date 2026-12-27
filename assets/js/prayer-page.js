/* =====================================================================
 * مُذكّر — prayer-page.js
 * صفحة «الصلاة»: مواقيت اليوم، القبلة، والإعدادات (بلوحة من تحت). بيتحمّل بس لما تنفتح الصفحة (prayer.js ← load).
 * الحساب من prayer-times.js، والمدن من prayer-cities.js، والحفظ من prayer.js.
 *
 * القبلة: شاشة كاملة بكبسة «حدّد القبلة» (الجوال مسطّح عالأرض). الحسّاس بيوقف لما تسكّرها أو يصير التطبيق بالخلفية.
 *   آيفون: webkitCompassHeading (بعد إذن بكبسة). أندرويد: deviceorientationabsolute. ما منستعمل alpha النسبية أبدًا، لأنها ما بتعرف وين الشمال.
 *   الحسّاس بيعطي الشمال المغناطيسي وبيتأثر بالمعادن، فمنقول «تقريبي» وما منعطي دقة مو موجودة.
 * ===================================================================== */
const PrayerPage = (() => {
    const T = PrayerTimes, { L, en, name, time, left } = Prayer;
    const root = document.getElementById('prayer-root');
    const MIN = 6e4, NUM = n => String(n);
    // عنصر بسيط: h('div', 'class', نص أو أولاد، خصائص)
    function h(tag, cls, kids, attrs) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (attrs) for (const k in attrs) { if (attrs[k] === true) e.setAttribute(k, ''); else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]); }
        if (kids != null) e.append(...[].concat(kids).filter(x => x != null));
        return e;
    }
    // نص بلغتين جاهز (أسماء وأرقام): ما بدنا القاموس يلمسو
    const own = (tag, cls, text) => h(tag, cls, text, { 'data-no-i18n': true });
    const button = (cls, text, fn, attrs) => { const b = h('button', cls, text, { type: 'button', ...attrs }); b.addEventListener('click', fn); return b; };
    const icon = d => { const s = h('span', 'pr-ic', null, { 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`; return s; };
    const PIN = '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>', GEAR = '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>';
    const methodName = k => L(...PrayerCities.METHOD_NAMES[k]);
    let ui = null, shown = false, stateKey = '';

    // ===================== المواقيت =====================
    const noon = w => new Date(w.y, w.m - 1, w.d, 12);
    function placeText(c) { return c.place || L('موقعك الحالي', 'Your location'); }

    function renderSetup() {
        const msg = h('p', 'pr-msg', null, { role: 'status' });
        const go = button('primary-button', 'حدّد موقعي', () => locate(go, msg));
        root.replaceChildren(h('section', 'pr-card pr-setup', [
            icon(PIN), h('h2', '', 'وين بدك المواقيت؟'),
            h('p', '', 'من موقعك مباشرة، أو اختار بلدك ومدينتك.'),
            h('div', 'pr-acts', [go, button('ghost-button', 'اختار المدينة', () => openSettings('manual'))]),
            msg, h('p', 'pr-note', 'موقعك بيضل على جهازك، وما بينبعت لحدا.')
        ]));
        ui = null;
    }

    const ARC = { cx: 160, cy: 92, rx: 142, ry: 78 };
    const onArc = f => { const a = Math.PI * f, s = en ? -1 : 1; return [ARC.cx + s * ARC.rx * Math.cos(a), ARC.cy - ARC.ry * Math.sin(a)]; };
    function arc() {
        const [x0, y0] = onArc(0), [x1] = onArc(1), d = `M${x0} ${y0}A${ARC.rx} ${ARC.ry} 0 0 ${en ? 1 : 0} ${x1} ${y0}`;
        const box = h('div', 'pr-arc', null, { 'aria-hidden': 'true' });
        box.innerHTML = `<svg viewBox="0 0 320 104"><path class="a-line" d="${d}"/><path class="a-done" pathLength="100" d="${d}"/><circle class="a-tick" r="3"/><circle class="a-tick" r="3"/><g class="a-sun"><circle class="a-halo" r="15"/><circle class="a-body" r="8"/><circle class="a-bite" r="7"/></g></svg>`;
        return box;
    }

    function renderTimes(c) {
        const w = T.wall(Date.now(), c.tz), g = noon(w), hj = Hijri.today(g);
        ui = { rows: {} };
        ui.arc = arc();
        ui.next = own('h2', 'pr-next'); ui.left = own('p', 'pr-left'); ui.at = own('span', 'pr-at');
        const greg = g.toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        const hero = h('section', 'pr-card pr-hero', [
            h('p', 'pr-date', [h('span', '', greg), hj ? h('span', '', hj.text) : null]),
            ui.arc, h('div', 'pr-now', [h('small', '', 'الصلاة الجاية'), h('div', 'pr-now-l', [ui.next, ui.at]), ui.left])
        ]);
        const place = button('pr-place', [icon(PIN), h('span', 'pr-place-t', [own('b', '', placeText(c)), own('small', '', methodName(c.method) + (c.asr === 'hanafi' ? L(' · العصر حنفي', ' · Hanafi Asr') : ''))]), h('em', '', 'الإعدادات')], () => openSettings(), { 'aria-haspopup': 'dialog' });
        ui.list = h('ol', 'pr-list');
        T.KEYS.concat('tomorrow').forEach(k => {
            const li = h('li', 'pr-row' + (k === 'sunrise' ? ' is-sun' : ''), [own('span', 'pr-n', k === 'tomorrow' ? L('فجر بكرا', 'Fajr tomorrow') : name(k)), own('b', 'pr-t', '')]);
            ui.rows[k] = li; ui.list.append(li);
        });
        ui.note = h('p', 'pr-note');
        const times = h('section', 'pr-card pr-times', [place, ui.list, ui.note], { 'aria-label': 'مواقيت اليوم' });
        root.replaceChildren(h('div', 'pr-grid', [h('div', 'pr-col', [hero, times]), Qibla.build(c)]));
        paintTimes(c);
    }

    function paintTimes(c) {
        const now = Date.now(), s = T.now(c, now), n = s.next, d = s.today;
        const isTomorrow = n.day === 1;
        ui.next.textContent = isTomorrow && n.key === 'fajr' ? L('فجر بكرا', 'Fajr tomorrow') : name(n.key);
        ui.at.textContent = time(n.at, c.tz); ui.left.textContent = left(n.at - now);
        T.KEYS.forEach(k => {
            // n.day = -1: عشاء مبارح يلي إجا بعد نص الليل (صيف الشمال)
            const li = ui.rows[k], isNext = n.day < 1 && n.key === k, at = isNext ? n.at : d[k];
            li.lastChild.textContent = time(at, c.tz);
            li.classList.toggle('is-next', isNext); li.classList.toggle('is-past', at <= now);
            if (isNext) li.setAttribute('aria-current', 'time'); else li.removeAttribute('aria-current');
        });
        const tm = ui.rows.tomorrow; tm.hidden = !(isTomorrow && n.key === 'fajr'); tm.classList.add('is-next');
        if (!tm.hidden) tm.lastChild.textContent = time(n.at, c.tz);
        // الشمس (أو القمر بالليل) على القوس: من الشروق للمغرب، ومن المغرب للشروق
        let a = d.sunrise, b = d.maghrib, night = false;
        if (now < a) { night = true; b = a; a = T.day(c, T.shift(s.wall, -1)).maghrib; } else if (now >= b) { night = true; a = b; b = T.day(c, T.shift(s.wall, 1)).sunrise; }
        const f = Math.min(1, Math.max(0, (now - a) / (b - a))), [x, y] = onArc(f), svg = ui.arc;
        svg.classList.toggle('is-night', night);
        svg.querySelector('.a-sun').setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        svg.querySelector('.a-done').setAttribute('stroke-dasharray', `${(f * 100).toFixed(1)} 200`);
        svg.querySelectorAll('.a-tick').forEach((t, i) => { const [tx, ty] = onArc((d[i ? 'asr' : 'dhuhr'] - d.sunrise) / (d.maghrib - d.sunrise)); t.setAttribute('cx', tx.toFixed(1)); t.setAttribute('cy', ty.toFixed(1)); });
        // ملاحظة وحدة، الأهم أول
        const l = Prayer.loc();
        ui.note.textContent = d.polar ? 'الشمس هالفترة ما بتشرق أو ما بتغيب عندك، فالمواقيت محسوبة على خط عرض 45. اسأل أقرب مسجد.'
            : c.mode === 'auto' && l && l.tz !== Prayer.zone() ? 'توقيت جهازك تغيّر. حدّث موقعك من الإعدادات.'
            : d.estimated ? 'الشفق هالفترة ما بيغيب كليًا عندك، فالفجر والعشاء تقدير. الأفضل تتبع جدول مسجدك.'
            : 'المواقيت حساب فلكي، وممكن تفرق دقيقة أو دقيقتين عن مسجدك. فيك تعدّلها من الإعدادات.';
        stateKey = [s.wall.y, s.wall.m, s.wall.d].join('-');
    }

    function render() {
        const c = Prayer.config();
        if (!c) { renderSetup(); return; }
        try { renderTimes(c); } catch (e) { console.warn('prayer', e); renderSetup(); }
    }
    function tick() {
        const c = Prayer.config();
        if (!shown || !c || !ui) return;
        const w = T.wall(Date.now(), c.tz);
        if ([w.y, w.m, w.d].join('-') !== stateKey) render(); else paintTimes(c);
    }

    // ===================== الموقع =====================
    async function locate(btn, msg) {
        const label = btn.textContent;
        btn.disabled = true; btn.textContent = 'عم نحدّد موقعك…'; msg.textContent = '';
        try { await Prayer.locate(); Toast.show('تم تحديد موقعك'); return true; }
        catch (e) {
            msg.textContent = e && e.code === 1 ? 'إذن الموقع مسكّر. افتحو من إعدادات المتصفح أو الجوال، أو اختار مدينتك.'
                : e && e.code === 3 ? 'طوّل تحديد الموقع. جرّب مرة تانية، أو اختار مدينتك.' : 'ما قدرنا نحدّد موقعك. جرّب مرة تانية، أو اختار مدينتك.';
            return false;
        } finally { btn.disabled = false; btn.textContent = label; }
    }

    // ===================== القبلة =====================
    const DIRS = [['الشمال', 'north'], ['الشمال الشرقي', 'northeast'], ['الشرق', 'east'], ['الجنوب الشرقي', 'southeast'], ['الجنوب', 'south'], ['الجنوب الغربي', 'southwest'], ['الغرب', 'west'], ['الشمال الغربي', 'northwest']];
    // بالصفحة: الدرجة وزر. البوصلة نفسها شاشة كاملة: الجوال مسطّح عالأرض، والسهم بيأشّر عالقبلة الحقيقية كيف ما كان راسو
    const Qibla = (() => {
        let el = null, bearing = 0, info = '', near = false;
        let on = false, turn = 0, target = null, frame = 0, wait = 0, hold = 0, wake = null;
        let flat = true, poor = false, ref = null, locked = false, buzzed = false;
        const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)');
        const norm = d => ((d % 360) + 540) % 360 - 180; // أقصر فرق: −180..180
        const canSense = () => touch.matches && typeof DeviceOrientationEvent !== 'undefined';
        const nearText = () => L('إنت قريب من الحرم، والاتجاه محسوب من وسط المدينة. حدّد موقعك من الإعدادات ليطلع أدق.', 'You are close to the Haram and this direction is from the city centre. Use your location in the settings for a better one.');

        function dial() {
            const d = h('div', 'pr-dial', null, { role: 'img', 'aria-label': info, 'data-no-i18n': true });
            const ticks = Array.from({ length: 36 }, (_, i) => `<path d="M100 ${i % 9 ? 16 : 14}V22" transform="rotate(${i * 10} 100 100)"/>`).join('');
            const letters = [L('ش', 'N'), L('ق', 'E'), L('ج', 'S'), L('غ', 'W')].map((t, i) => { const a = i * Math.PI / 2; return `<text x="${100 + 66 * Math.sin(a)}" y="${100 - 66 * Math.cos(a)}"${i ? '' : ' class="d-north"'}>${t}</text>`; }).join('');
            d.innerHTML = `<svg viewBox="-6 -6 212 212"><circle class="d-face" cx="100" cy="100" r="92"/><g class="d-rose"><g class="d-ticks">${ticks}</g><g class="d-letters">${letters}</g><g class="d-needle" transform="rotate(${bearing.toFixed(1)} 100 100)"><path class="d-arrow" d="M100 28l19 38h-12v36H93V66H81z"/><g transform="translate(100 10)"><rect class="d-kaaba" x="-10" y="-10" width="20" height="20" rx="3"/><path class="d-band" d="M-10 -4H10"/></g></g></g><circle class="d-hub" cx="100" cy="100" r="6"/></svg><i class="d-mark"></i>`;
            return d;
        }

        // بطاقة الصفحة
        function build(c) {
            bearing = T.qibla(c.lat, c.lon);
            const km = Math.round(T.distanceKm(c.lat, c.lon)), deg = Math.round(bearing) % 360, dir = L(...DIRS[Math.round(bearing / 45) % 8]);
            info = L(`القبلة على ${deg} درجة من الشمال، باتجاه ${dir}`, `Qibla is ${deg} degrees from north, ${dir}`);
            near = c.mode === 'manual' && km < 25;
            const live = canSense();
            return h('section', 'pr-card pr-qibla', [
                h('h2', '', 'القبلة'),
                live ? own('p', 'pr-q-lead', L('حطّ الجوال عالأرض، ومنأشّرلك على القبلة', 'Lay the phone on the floor and we’ll point to the Qibla')) : dial(),
                live ? button('primary-button', L('حدّد القبلة', 'Find the Qibla'), open, { 'data-no-i18n': true }) : null,
                own('p', 'pr-q-deg', [h('b', '', NUM(deg) + '°'), L(` من الشمال، باتجاه ${dir}`, ` from north, ${dir}`)]),
                own('p', 'pr-q-km', L(`المسافة للكعبة ${km.toLocaleString('en-US')} كم`, `${km.toLocaleString('en-US')} km to the Kaaba`)),
                near ? own('p', 'pr-note', nearText()) : live ? null : own('p', 'pr-note', L('ما في بوصلة بهالجهاز. الرسمة: الشمال لفوق، والسهم على القبلة.', 'No compass on this device. In the drawing north is up and the arrow points to the Qibla.'))
            ], { 'aria-label': 'القبلة' });
        }

        // ---------- الشاشة الكاملة ----------
        function open() {
            if (el) return;
            const opener = document.activeElement;
            const root = h('div', 'qb', null, { role: 'dialog', 'aria-modal': 'true', 'aria-label': L('تحديد القبلة', 'Find the Qibla'), 'data-no-i18n': true });
            el = { root, opener, dial: dial(), status: h('p', 'qb-status', null, { role: 'status' }), sub: h('p', 'qb-sub'), last: '' };
            const x = button('qb-x', '×', () => close(), { 'aria-label': L('إغلاق', 'Close') });
            root.append(x,
                h('p', 'qb-step', L('حطّ الجوال عالأرض، والشاشة لفوق', 'Lay the phone flat on the floor, screen up')),
                el.dial, el.status, el.sub,
                h('p', 'qb-note', near ? nearText() : L('بعّدو عن الحديد والمغناطيس والشاحن. أرض الباطون فيها حديد وممكن تلخبط البوصلة، فجرّب بمكانين. الاتجاه تقريبي.', 'Keep it away from metal, magnets and chargers. Steel inside concrete floors can disturb the compass, so try two spots. The direction is approximate.')));
            root.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
            document.body.append(root);
            Immersive.enter(root, { hideAfter: 0, onClose: close }); // زر الرجوع بالجوال بيسكّرها
            x.focus({ preventScroll: true });
            start();
        }
        function close(fromPop) {
            if (!el) return;
            const { root, opener } = el;
            on = false; halt(); el = null;
            Immersive.exit(root, fromPop === true);
            root.remove();
            if (opener && opener.isConnected) opener.focus({ preventScroll: true });
        }
        function say(status, sub) {
            if (el.last === status + sub) return;
            el.last = status + sub; el.status.textContent = status; el.sub.textContent = sub || '';
        }

        // ---------- الحسّاس ----------
        function onEvent(e) {
            let head = null, bad = false;
            if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) {
                head = e.webkitCompassHeading; bad = e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 25;
            } else if ((e.type === 'deviceorientationabsolute' || e.absolute === true) && typeof e.alpha === 'number') head = 360 - e.alpha;
            if (head === null || isNaN(head) || !el) return;
            // الشاشة مقلوبة بالعرض: فوق الشاشة مو فوق الجوال
            head += Number((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0);
            flat = Math.abs(e.beta || 0) < 25 && Math.abs(e.gamma || 0) < 25;
            poor = bad;
            if (target === null) { turn = head; clearTimeout(wait); wait = 0; el.root.classList.add('is-live'); }
            target = head;
            // «ثبتت»: مسطّح وما تحرّك أكتر من 4 درجات لثانية ونص. الحسّاس بيبطّل يبعت وهو ساكن، فالمؤقّت هو يلي بيقرّر
            if (!flat || poor || ref === null || Math.abs(norm(head - ref)) > 4) { clearTimeout(hold); hold = 0; locked = false; ref = head; }
            if (flat && !poor && !hold && !locked) hold = setTimeout(lock, 1500);
            draw();
        }
        function lock() {
            hold = 0; if (!on || !el) return;
            locked = true;
            if (!buzzed) { buzzed = true; Haptic.buzz('done'); }
            draw();
        }
        function draw() { if (!frame) frame = requestAnimationFrame(paint); }
        function paint() {
            frame = 0;
            if (!on || !el || target === null) return;
            const gap = norm(target - turn);
            turn += calm.matches || Math.abs(gap) < .4 ? gap : gap * .2; // تنعيم، وبلا لفّة كاملة بين 359 و0
            el.dial.querySelector('.d-rose').style.transform = `rotate(${(-turn).toFixed(1)}deg)`;
            // الحروف بتضل واقفة: منلفّ كل حرف عكس الوردة حوالين حالو
            el.dial.querySelectorAll('.d-letters text').forEach(t => t.setAttribute('transform', `rotate(${turn.toFixed(1)} ${t.getAttribute('x')} ${t.getAttribute('y')})`));
            el.root.classList.toggle('is-lock', locked);
            el.root.classList.toggle('is-tilt', !flat);
            if (!flat) say(L('حطّو مسطّح عالأرض', 'Lay it flat on the floor'), '');
            else if (poor) say(L('البوصلة بدها معايرة', 'The compass needs calibrating'), L('ارفعو وحرّكو بالهوا متل رقم 8، ورجّعو عالأرض', 'Lift it, move it in a figure 8, then lay it down again'));
            else if (locked) say(L('القبلة باتجاه السهم', 'The arrow points to the Qibla'), Math.abs(norm(bearing - target)) <= 5
                ? L('وراس الجوال عليها كمان', 'The top of the phone faces it too') : L('وقّف ووجهك لنفس اتجاه السهم', 'Stand facing the way the arrow points'));
            else say(L('خلّيه ثابت ثانيتين…', 'Hold it still for a moment…'), '');
            if (Math.abs(norm(target - turn)) > .05) draw();
        }
        function listen(add) {
            const f = add ? 'addEventListener' : 'removeEventListener';
            window[f]('deviceorientationabsolute', onEvent); window[f]('deviceorientation', onEvent);
        }
        // الشاشة ما تطفي والجوال عالأرض
        async function keepAwake() {
            try { const w = await navigator.wakeLock.request('screen'); if (on) wake = w; else w.release(); } catch (e) {}
        }
        async function start() {
            on = true; flat = true; poor = false; buzzed = false; locked = false; ref = null; target = null; turn = 0;
            const mine = el;
            say(L('عم نقرا البوصلة…', 'Reading the compass…'), '');
            if (typeof DeviceOrientationEvent.requestPermission === 'function') {
                let r = 'denied';
                // true = مع المغناطيس: كروم ما بيبعت deviceorientationabsolute بلاه (آيفون بيتجاهلها)
                try { r = await DeviceOrientationEvent.requestPermission(true); } catch (e) {}
                if (el !== mine) return;
                if (r !== 'granted') { on = false; say(L('ما في إذن للبوصلة', 'No compass permission'), L('اسمح بحسّاسات الحركة من إعدادات الموقع، أو سكّر التطبيق وافتحو وجرّب', 'Allow motion sensors in the site settings, or close the app, open it again and retry')); return; }
            }
            listen(true); keepAwake();
            wait = setTimeout(() => {
                on = false; halt();
                if (el === mine) say(L('ما لقينا بوصلة بهالجوال', 'No compass found on this phone'), info + L('. بالرسمة: الشمال لفوق.', '. In the drawing north is up.'));
            }, 3000);
        }
        function halt() {
            listen(false); clearTimeout(wait); clearTimeout(hold); wait = hold = 0; cancelAnimationFrame(frame); frame = 0;
            target = null; ref = null; locked = false;
            if (wake) { wake.release().catch(() => {}); wake = null; }
        }
        // التطبيق بالخلفية: منوقّف الحسّاس، ومنرجّعو لما يرجع (الإذن بيضل)
        function visibility() { if (!on) return; if (document.hidden) halt(); else { listen(true); keepAwake(); } }
        return { build, close, visibility };
    })();

    // ===================== الإعدادات =====================
    function segmented(label, opts, cur, fn) {
        const box = h('div', 'segmented pr-seg', null, { role: 'group', 'aria-label': label });
        opts.forEach(([v, text]) => box.append(button(v === cur ? 'active' : '', text, () => {
            box.querySelectorAll('button').forEach((b, i) => { const a = opts[i][0] === v; b.classList.toggle('active', a); b.setAttribute('aria-pressed', String(a)); });
            fn(v);
        }, { 'aria-pressed': String(v === cur) })));
        return box;
    }
    // قائمة أسماء (بلدان، مدن، طرق): النصوص جاهزة بلغتين
    function select(label, items, cur, fn, blank) {
        const s = h('select', '', null, { 'data-no-i18n': true });
        if (blank) s.append(h('option', '', blank, { value: '', disabled: true }));
        items.forEach(([v, text]) => s.append(h('option', '', text, { value: v })));
        s.value = cur == null ? '' : cur;
        s.addEventListener('change', () => fn(s.value));
        return h('label', 'pr-field', [h('span', '', label), s]);
    }
    const byName = (a, b) => L(a.ar, a.en).localeCompare(L(b.ar, b.en), en ? 'en' : 'ar');

    function openSettings(want) {
        const box = h('div', 'pr-set'); let mode = want || Prayer.conf().mode || 'auto', country = null;
        const offsetsUsed = () => Object.values(Prayer.conf().offsets || {}).some(Boolean);

        function placePart() {
            const conf = Prayer.conf();
            if (mode === 'auto') {
                const c = conf.mode === 'auto' ? Prayer.config() : null, msg = h('p', 'pr-msg', null, { role: 'status' });
                const b = button('primary-button', c ? 'حدّث موقعي' : 'حدّد موقعي', async () => { if (await locate(b, msg)) draw(); });
                return [c ? h('p', 'pr-line2', [icon(PIN), own('b', '', placeText(c))]) : null, b, msg,
                    h('p', 'pr-note', 'موقعك بيضل على جهازك، وما بينبعت لحدا. وبيتجدّد لحالو إذا سافرت، بشرط يضل الإذن مفتوح.')];
            }
            const saved = conf.mode === 'manual' ? conf.country : null;
            if (!country) country = saved || (PrayerCities.countryForZone(Prayer.zone()) || PrayerCities.COUNTRIES[0]).id;
            const C = PrayerCities.COUNTRIES.find(x => x.id === country) || PrayerCities.COUNTRIES[0], cities = C.cities.slice(1).sort(byName);
            cities.unshift(C.cities[0]);
            const cur = saved === C.id ? conf.en : null;
            return [
                select('البلد', PrayerCities.COUNTRIES.map(x => [x.id, L(x.ar, x.en)]), C.id, v => { country = v; draw('select', 0); }),
                select('المدينة', cities.map(x => [x.en, L(x.ar, x.en)]), cur, v => {
                    const x = C.cities.find(y => y.en === v), patch = { mode: 'manual', country: C.id, ar: x.ar, en: x.en, lat: x.lat, lon: x.lon, tz: x.tz, base: C.method };
                    // بلد جديد: طريقتو، والفروقات كانت لمسجد ببلد تاني
                    const l = Prayer.loc(), was = conf.mode === 'auto' ? l && l.country : conf.country;
                    if (was !== C.id) { if (conf.method || offsetsUsed()) Toast.show('رجعت طريقة الحساب وفرق الدقايق للأصل، لأن البلد تغيّر', 4500); patch.method = null; patch.offsets = {}; }
                    Prayer.save(patch); draw('select', 1);
                }, L('اختار مدينتك', 'Choose your city')),
                h('p', 'pr-note', 'المواقيت بتطلع بتوقيت المدينة يلي بتختارها.')
            ];
        }
        function methodPart() {
            const c = Prayer.config(); if (!c) return [];
            const conf = Prayer.conf(), M = T.METHODS[c.method];
            const about = L(`الفجر ${M.fajr}° · العشاء ${M.ishaMin ? M.ishaMin + ' دقيقة بعد المغرب' + (M.ramadanMin ? '، وبرمضان ' + M.ramadanMin : '') : M.isha + '°'}`,
                `Fajr ${M.fajr}° · Isha ${M.ishaMin ? M.ishaMin + ' min after Maghrib' + (M.ramadanMin ? ', ' + M.ramadanMin + ' in Ramadan' : '') : M.isha + '°'}`);
            const items = [['', L('حسب البلد: ', 'By country: ') + methodName(c.base)]].concat(Object.keys(PrayerCities.METHOD_NAMES).map(k => [k, methodName(k)]));
            const out = [
                h('h4', '', 'طريقة الحساب'),
                select('الجهة', items, conf.method || '', v => { Prayer.save({ method: v || null }); draw('select', mode === 'manual' ? 2 : 0); }),
                own('p', 'pr-note', about),
                own('h4', '', name('asr')),
                segmented('مذهب العصر', [['standard', 'الجمهور'], ['hanafi', 'الحنفي']], c.asr, v => Prayer.save({ asr: v })),
                h('p', 'pr-note', 'الجمهور: الشافعي والمالكي والحنبلي.')
            ];
            if (Math.abs(c.lat) >= 48) out.push(h('h4', '', 'الفجر والعشاء بالصيف'),
                select('لما ما يغيب الشفق', [['angle', L('حسب الزاوية', 'By angle')], ['seventh', L('سبع الليل', 'One seventh of the night')], ['middle', L('نص الليل', 'Middle of the night')]], c.highLat, v => Prayer.save({ highLat: v })));
            // فرق الدقايق
            const rows = T.PRAYERS.map(k => {
                const val = own('output', ''), get = () => (Prayer.conf().offsets || {})[k] || 0;
                const show = () => { const n = get(); val.textContent = '\u200e' + (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + L(' د', ' min'); };
                const step = d => () => { Prayer.save({ offsets: { ...(Prayer.conf().offsets || {}), [k]: Math.max(-30, Math.min(30, get() + d)) } }); show(); };
                show();
                return h('div', 'pr-off', [own('span', '', name(k)), button('', '−', step(-1), { 'aria-label': L('نقّص دقيقة: ', 'One minute less: ') + name(k), 'data-no-i18n': true }), val, button('', '+', step(1), { 'aria-label': L('زيد دقيقة: ', 'One minute more: ') + name(k), 'data-no-i18n': true })]);
            });
            const det = h('details', 'pr-offs', [h('summary', '', 'عدّل بالدقايق على مسجدك'), ...rows]);
            det.open = offsetsUsed();
            out.push(det);
            return out;
        }
        function draw(focus, i) {
            box.replaceChildren(
                segmented('المكان', [['auto', 'تلقائي من موقعي'], ['manual', 'اختار المدينة']], mode, v => { mode = v; draw('.pr-seg button', v === 'auto' ? 0 : 1); }),
                h('div', 'pr-part', placePart()), h('div', 'pr-part', methodPart())
            );
            if (focus) box.querySelectorAll(focus)[i]?.focus({ preventScroll: true });
        }
        draw();
        QSheet.open('إعدادات الصلاة', box);
    }

    return {
        show() { shown = true; render(); }, hide() { shown = false; Qibla.close(); }, render() { if (shown) render(); }, tick,
        openSettings: () => openSettings(), visibility() { Qibla.visibility(); }
    };
})();
