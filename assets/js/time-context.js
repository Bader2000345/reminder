/* =====================================================================
 * مُذكّر — time-context.js
 * التحية والأذكار الذكية حسب الوقت (صباح / مساء / نوم).
 * يُحمَّل بالترتيب من index.html؛ الأجزاء تتشارك المتغيرات العامة فيما بينها.
 * ===================================================================== */

// ===== التحية والأذكار الذكية حسب الوقت =====
const TimeContext = (() => {
    const greetingFor = hour => (hour >= 5 && hour < 12 ? 'صباح الخير' : 'مساء الخير');
    const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const SLOTS = {
        morning: { title: 'أذكار الصباح', desc: 'ابدأ يومك بذكرٍ يشرح الصدر ويمنحك سكينة.', ctx: 'فترة الصباح', icon: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>') },
        evening: { title: 'أذكار المساء', desc: 'اختم يومك بذكرٍ هادئ يملأ القلب طمأنينة.', ctx: 'فترة المساء', icon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>') },
        sleep: { title: 'أذكار النوم', desc: 'حصّن نفسك قبل النوم بآية الكرسي والمعوّذات وأدعية النبي ﷺ.', ctx: 'قبل النوم', icon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M16 4h3l-3 3h3"/>') }
    };
    const slotFor = h => (h >= 21 || h < 3) ? 'sleep' : (h >= 15 || h < 4) ? 'evening' : 'morning';
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    let slot = 'morning';
    function render() {
        const now = new Date(); slot = slotFor(now.getHours());
        const s = SLOTS[slot];
        setText('home-date-label', now.toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }));
        setText('smart-title', s.title);
        setText('smart-description', s.desc);
        setText('smart-time-context', s.ctx);
        const icon = document.getElementById('smart-icon'); if (icon) icon.innerHTML = s.icon;
        const action = document.getElementById('smart-action');
        if (action) action.innerHTML = `فتح ${s.title} <span>←</span>`;
        orderShelf(now.getHours());
    }
    // ذ3 (الإصدار 15): رفّ «حسب وقتك» بالأذكار: يلي وقتها هلّق أول وحدة وعليها «الآن»، والباقي بترتيب اليوم
    const DAY_ORDER = ['wake', 'morning', 'evening', 'sleep'];
    let shelfFor = '';
    function orderShelf(h) {
        const shelf = document.getElementById('time-shelf'); if (!shelf) return;
        const now = h >= 4 && h < 6 ? 'wake' : slotFor(h);
        if (shelfFor === now) return;
        shelfFor = now;
        const i = DAY_ORDER.indexOf(now), order = [...DAY_ORDER.slice(i), ...DAY_ORDER.slice(0, i)];
        order.forEach(k => {
            const card = shelf.querySelector(`[data-slot="${k}"]`); if (!card) return;
            shelf.append(card);
            card.classList.toggle('is-now', k === now);
            if (k === now) card.setAttribute('aria-current', 'time'); else card.removeAttribute('aria-current');
        });
    }
    function init() {
        const action = document.getElementById('smart-action');
        if (action) { action.removeAttribute('data-target'); action.classList.remove('nav-btn'); action.addEventListener('click', () => AdhkarViewer.open(slot)); }
        render();
        setInterval(render, 60000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
    }
    return { init };
})();

// ===== ذكر قصير عشوائي بأعلى الرئيسية بدل التحية (الإصدار 38) =====
// بيتغيّر كل ما انعرضت الرئيسية أو رجع التطبيق للواجهة، وبالضغط عليه؛ وما بيكرّر نفس الذكر مرتين ورا بعض
const HomeDhikr = (() => {
    let last = '';
    const pool = () => {
        const all = typeof GENERAL_ADHKAR_LIST !== 'undefined' && Array.isArray(GENERAL_ADHKAR_LIST) ? GENERAL_ADHKAR_LIST.filter(t => typeof t === 'string' && t.trim()) : [];
        const short = all.filter(t => t.length <= 90);
        return short.length ? short : all;
    };
    function next() {
        const el = document.getElementById('home-dhikr'); if (!el) return;
        const list = pool(); if (!list.length) return;
        let t = last, n = 0;
        while ((t === last || !t) && n++ < 12) t = list[Math.floor(Math.random() * list.length)];
        last = t;
        el.textContent = t;
        fit(el);
    }
    // الإصدار 39: مكان الذكر طولو ثابت (CSS)؛ إذا الذكر أطول من 3 سطور منصغّر الخط شوي شوي لحتى يساع
    function fit(el) {
        el.style.fontSize = '';
        const base = parseFloat(getComputedStyle(el).fontSize) || 24;
        let fs = base;
        while (el.scrollHeight > el.clientHeight + 1 && fs > 15) { fs -= 1; el.style.fontSize = fs + 'px'; }
    }
    function init() {
        const el = document.getElementById('home-dhikr'); if (!el) return;
        next();
        el.addEventListener('click', next);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') next(); });
        let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => fit(el), 150); });
        const page = document.getElementById('page-home');
        if (page) {
            let was = page.classList.contains('active-page');
            new MutationObserver(() => { const now = page.classList.contains('active-page'); if (now && !was) next(); was = now; }).observe(page, { attributes: true, attributeFilter: ['class'] });
        }
    }
    return { init, next };
})();

// ===== اسمك في التحية (ويناديك به المساعد) =====
const UserName = (() => {
    const KEY = 'mudhakkir-name';
    const $ = id => document.getElementById(id);
    const get = () => { try { return (localStorage.getItem(KEY) || '').trim(); } catch (e) { return ''; } };
    function paint() {
        const name = get();
        if ($('greeting-name')) { $('greeting-name').textContent = name; $('greeting-name-wrap').hidden = !name; }
        if ($('name-input') && document.activeElement !== $('name-input')) $('name-input').value = name;
        if ($('name-status')) $('name-status').textContent = name ? `أهلًا ${name} — يظهر اسمك في التحية ويناديك به المساعد` : 'يظهر في التحية بالرئيسية، ويناديك به المساعد';
    }
    function set(v) {
        v = String(v || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
        try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) {}
        paint();
        return v;
    }
    function init() {
        paint();
        $('name-form')?.addEventListener('submit', e => {
            e.preventDefault();
            const v = set($('name-input').value);
            $('name-input').blur();
            Toast.show(v ? `أهلًا ${v}، تم حفظ اسمك` : 'تم حذف الاسم من التحية');
        });
        // الضغط على الاسم في التحية يفتح تعديله
        $('greeting-name')?.addEventListener('click', () => {
            navigateTo('settings');
            setTimeout(() => { $('name-input')?.focus({ preventScroll: true }); $('name-setting')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 350);
        });
    }
    return { init, get, set };
})();

// ===== تذكير الجمعة: سورة الكهف والصلاة على النبي ﷺ =====
// يُرسل للسيرفر كتذكير عادي (الجمعة 9:00 بتوقيت الجهاز) فيصل حتى والتطبيق مغلق
const FridayReminder = (() => {
    const KEY = 'mudhakkir-friday', SINCE = 'mudhakkir-friday-since';
    const KAHF_PAGE = 293;
    const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    const isOn = () => read(KEY) !== '0';
    const isFriday = (d = new Date()) => d.getDay() === 5;
    function since() {
        let s = Number(read(SINCE));
        if (!s) { s = Date.now(); write(SINCE, String(s)); }
        return s;
    }
    // بنفس شكل التذكيرات الشخصية (يقرؤه sw.js و PushSync)
    function entries() {
        if (!isOn()) return [];
        return [{
            id: 'friday', on: true, title: 'يوم الجمعة 🕌',
            text: 'لا تنسَ قراءة سورة الكهف، وأكثِر من الصلاة على النبي ﷺ. اللهم صلِّ وسلم على نبينا محمد.',
            time: '09:00', repeat: 'days', days: [5], date: '', since: since(), url: './?open=kahf'
        }];
    }
    // الكهف من صفحة 293 لـ 304؛ بنحفظ آخر صفحة وقف عندها اليوم، وبنخبّي البطاقة إذا علّمها «قرأتها»
    const KAHF_LAST = 304, POS = 'mudhakkir-kahf-pos', DONE = 'mudhakkir-kahf-done';
    const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const savedPage = () => {
        try { const p = JSON.parse(read(POS) || 'null'); const n = p && p.day === dayKey() ? Number(p.page) : 0; return n > KAHF_PAGE && n <= KAHF_LAST ? n : 0; } catch (e) { return 0; }
    };
    const isDone = () => read(DONE) === dayKey();
    function paintCard() {
        const card = document.getElementById('friday-card');
        if (card) card.hidden = !(isOn() && isFriday() && !isDone());
        const b = document.getElementById('friday-read');
        if (b) b.textContent = savedPage() ? 'كمّل الكهف' : 'اقرأ الكهف';
    }
    function openKahf() {
        navigateTo('quran');
        const p = savedPage();
        if (typeof Reader !== 'undefined' && Reader.openAt) {
            if (p) { Reader.openAt(p); Toast.show('كمّلنا من وين وقفت'); }
            else Reader.openAt(KAHF_PAGE, '18:1', true);
        }
    }
    function watchReader() {
        if (typeof Reader === 'undefined' || !Reader.onPage) return;
        Reader.onPage(pages => {
            if (!isFriday()) return;
            const inKahf = pages.filter(n => n >= KAHF_PAGE && n <= KAHF_LAST);
            if (!inKahf.length) return;
            write(POS, JSON.stringify({ day: dayKey(), page: Math.max(...inKahf) }));
            paintCard();
        });
    }
    function init() {
        const sw = document.getElementById('friday-switch');
        if (sw) {
            sw.checked = isOn();
            sw.addEventListener('change', async () => {
                write(KEY, sw.checked ? '1' : '0');
                if (sw.checked) { write(SINCE, String(Date.now())); await Notifier.ensurePermission(); }
                paintCard();
                syncNotifications();
                Toast.show(sw.checked ? 'سيصلك تذكير الجمعة صباح كل جمعة بإذن الله' : 'تم إيقاف تذكير الجمعة');
            });
        }
        document.getElementById('friday-read')?.addEventListener('click', openKahf);
        document.getElementById('friday-done')?.addEventListener('click', () => { write(DONE, dayKey()); paintCard(); Toast.show('تقبّل الله منك، قراءة مباركة 🤍'); });
        watchReader();
        // من إشعار الجمعة: ?open=kahf (فتح جديد) أو رسالة من sw.js (التطبيق مفتوح)
        const params = new URLSearchParams(location.search);
        if (params.get('open') === 'kahf') { history.replaceState(history.state, '', location.pathname); setTimeout(openKahf, 400); }
        if (SW_OK) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'mdk-open-kahf') openKahf(); });
        paintCard();
        setInterval(paintCard, 10 * 60 * 1000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') paintCard(); });
    }
    return { init, entries, openKahf, isOn };
})();
