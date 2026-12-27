/* =====================================================================
 * مُذكّر — core.js
 * الأساسيات: البحث في الأذكار العامة وعرضها، التنقل بين الصفحات، مؤشر شريط التنقل، والوضع الغامر (Immersive) المشترك.
 * يُحمَّل بالترتيب من index.html؛ الأجزاء تتشارك المتغيرات العامة فيما بينها.
 * ===================================================================== */

// تطبيع النص العربي للبحث (إزالة التشكيل وتوحيد الحروف)
function normalizeArabic(str) {
    return String(str)
        .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/\s+/g, ' ')
        .trim();
}

// توليد الأذكار العامة ديناميكياً وعرضها
function renderGeneralAdhkar(filterText = '') {
    const container = document.getElementById('adhkar-list');
    if (!container) return;

    container.innerHTML = '';
    const query = normalizeArabic(filterText);
    const proofs = typeof GENERAL_ADHKAR_PROOFS !== 'undefined' ? GENERAL_ADHKAR_PROOFS : [];
    const filtered = GENERAL_ADHKAR_LIST.map((text, i) => ({ text, proof: proofs[i] })).filter(item => !query || normalizeArabic(item.text).includes(query));

    if (!filtered.length) {
        const empty = document.createElement('p');
        empty.className = 'adhkar-empty';
        empty.textContent = 'لا توجد أذكار مطابقة لبحثك.';
        container.appendChild(empty);
        return;
    }

    filtered.forEach(({ text, proof }, index) => {
        const article = document.createElement('article');

        const num = document.createElement('span');
        num.textContent = index + 1;

        const p = document.createElement('div');
        p.className = 'adhkar-body';
        const line = document.createElement('p');
        line.textContent = text;
        p.append(line);
        if (proof) {
            const det = document.createElement('details');
            det.className = 'proof';
            const sum = document.createElement('summary');
            sum.textContent = 'الدليل';
            const body = document.createElement('div');
            const src = document.createElement('small');
            src.textContent = proof[1]; // الإصدار 27: أرقام الأحاديث بالإنجليزي متل باقي التطبيق
            body.append(document.createTextNode(proof[0]), src);
            det.append(sum, body);
            p.append(det);
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'copy-button';
        btn.setAttribute('aria-label', 'نسخ الذكر');
        btn.textContent = '⧉';
        btn.addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(text); } catch (e) { return; }
            btn.classList.add('copied');
            btn.textContent = '✓ تم';
            setTimeout(() => {
                btn.classList.remove('copied');
                btn.textContent = '⧉';
            }, 1500);
        });

        // «صنع بطاقة» من هالذكر (cards.js)، متل زر البطاقة بعارض الأذكار
        const acts = document.createElement('div');
        acts.className = 'adhkar-acts';
        acts.append(btn);
        if (typeof Cards !== 'undefined') {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'copy-button gen-card';
            card.setAttribute('aria-label', 'صنع بطاقة من هالذكر');
            card.title = 'صنع بطاقة';
            card.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M6 16l3.5-3.5 3 3 2-2 3.5 3.5"/><path d="M14.5 6.8a1.6 1.6 0 1 1-1.4 2.4"/></svg>';
            card.addEventListener('click', () => Cards.open({ kind: text.includes('﴿') ? 'ayah' : 'dhikr', text, ref: '' }));
            acts.append(card);
        }

        article.append(num, p, acts);
        // الإصدار 28 «سطور مختصرة» (الورشة): السطر بيبين أول الذكر، وكبسة عليه بتفتحو كامل مع الدليل
        article.classList.add('is-short');
        article.tabIndex = 0;
        article.setAttribute('aria-expanded', 'false');
        const flip = () => { const open = article.classList.toggle('open'); article.setAttribute('aria-expanded', String(open)); };
        article.addEventListener('click', e => { if (!e.target.closest('button, a, summary, details')) flip(); });
        article.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === article) { e.preventDefault(); flip(); } });
        container.appendChild(article);
    });
}

// مؤشر منزلق خلف القسم النشط في شريط التنقل
function updateNavPill(instant = false) {
    const pill = document.getElementById('nav-pill');
    const link = document.querySelector('.side-link.active');
    if (!pill || !link) return;
    if (instant) pill.style.transition = 'none';
    pill.style.width = link.offsetWidth + 'px';
    pill.style.height = link.offsetHeight + 'px';
    pill.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop}px)`;
    pill.classList.add('ready');
    if (instant) { void pill.offsetWidth; pill.style.transition = ''; }
}
addEventListener('resize', () => updateNavPill(true));

// ---------- الهزّة (الإصدار 39، شكوى: «الهزّة مو شغّالة» بالمسبحة والأذكار) ----------
// - كانت مربوطة بمفتاح الصوت القديم: يلي كان مطفّي الصوت انطفتلو الهزّة. صار إلها مفتاح جديد (شغّالة أول مرة).
// - 12 جزء من الثانية قصيرة كتير، أغلب الجوالات ما بتحسّها: أقل شي 35.
// - الآيفون ما فيه navigator.vibrate: منكبس «مفتاح» مخفي (input switch) وسفاري بيعطي نقرة خفيفة (iOS 18 وطالع).
const Haptic = (() => {
    const KEY = 'mudhakkir-vibrate';
    // الإصدار 40 (شكوى: «اشتغلت بس مو عند الكل»): 35 كانت ضعيفة عالجوالات يلي محرّكها صغير، فصارت 45. وكل نبضة بتقول إذا فعلًا انبعتت
    const PAT = { tap: 45, done: [80, 50, 150], end: [100, 60, 100, 60, 260] };
    let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
    const canVibrate = () => typeof navigator.vibrate === 'function';
    // الآيفون بس (الآيباد ما فيه محرّك هزّة). مفتاح <input switch> دخل سفاري بـ iOS 17.4؛ أقدم منها ما في طريقة أبدًا
    const iosVer = () => { const m = /OS (\d+)[_.](\d+)/.exec(navigator.userAgent); return m ? [Number(m[1]), Number(m[2])] : null; };
    const isIphone = () => /iPhone/.test(navigator.userAgent);
    const iosOk = () => { const v = iosVer(); return !v || v[0] > 17 || (v[0] === 17 && v[1] >= 4); };
    // الطريقة المعروفة: مفتاح جديد كل مرة (display:none بالـ head) وبنكبس عليه من جوّا حدث لمس. الإصدار 40: كنت أعيد استعمال نفس المفتاح بحجم 1px شفاف
    function iosTick() {
        const label = document.createElement('label');
        label.setAttribute('aria-hidden', 'true'); label.style.display = 'none';
        const sw = document.createElement('input'); sw.type = 'checkbox'; sw.setAttribute('switch', '');
        label.append(sw); document.head.append(label);
        try { label.click(); } catch (e) {}
        label.remove();
    }
    // بيرجّع true إذا الجهاز قبل النبضة (أندرويد: ناتج vibrate(). آيفون 17.4+: ما في طريقة نعرف فعلًا، فمنفترض إنها اشتغلت)
    function buzz(kind = 'tap') {
        if (!on) return false;
        try {
            if (canVibrate()) return navigator.vibrate(PAT[kind] || PAT.tap) !== false;
            if (!isIphone() || !iosOk()) return false;
            iosTick(); if (kind !== 'tap') setTimeout(iosTick, 140);
            return true;
        } catch (e) { return false; }
    }
    function set(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {} }
    // الكبسة الصريحة على «الاهتزاز» (تجربة): إذا ما اهتزّ بنقول للمستخدم ليش بدل ما يضل ساكت
    function test() {
        if (!on) return;
        if (buzz('tap')) return;
        if (typeof Toast === 'undefined') return;
        Toast.show(canVibrate() ? 'المتصفح منع الاهتزاز هلّق. جرّب كبسة ثانية'
            : isIphone() ? 'الاهتزاز بالآيفون بيحتاج iOS 17.4 أو أحدث' : 'جهازك أو متصفحك ما بيدعم الاهتزاز من التطبيقات');
    }
    return { buzz, set, test, get on() { return on; } };
})();

// الإصدار 39: سفاري الآيفون بيتجاهل user-scalable=no ← منمنع حركة التكبير بإصبعين نفسها
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));

// صفحة «القرآن» (الإصدار 12): تبويبا «الورد اليومي» و«المصحف»، والتبويب الأخير محفوظ
// إ3: الشاشة ما بتطفي وقت القراءة (المصحف، وضع التركيز، الورد). كل جزء بيطلب بسبب خاص فيه،
// والقفل بيتحرّر إذا ما في ولا سبب، أو الصفحة مخفية، أو ما في ولا لمسة من 10 دقايق (حتى ما تخلص البطارية).
const KeepAwake = (() => {
    const reasons = new Set(), IDLE_MS = 10 * 60 * 1000;
    let lock = null, busy = false, last = Date.now();
    async function sync() {
        if (!('wakeLock' in navigator) || busy) return;
        const want = reasons.size > 0 && document.visibilityState === 'visible' && Date.now() - last < IDLE_MS;
        busy = true;
        try {
            if (want && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
            else if (!want && lock) { const l = lock; lock = null; await l.release(); }
        } catch (e) { lock = null; }
        busy = false;
    }
    const touch = () => { const idle = Date.now() - last >= IDLE_MS; last = Date.now(); if (idle || (!lock && reasons.size)) sync(); };
    ['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, touch, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', sync);
    setInterval(() => { if (lock && Date.now() - last >= IDLE_MS) sync(); }, 30000);
    return { on: r => { reasons.add(r); last = Date.now(); sync(); }, off: r => { reasons.delete(r); sync(); }, set: (r, v) => (v ? reasons.add(r) : reasons.delete(r), sync()) };
})();
// الورد: الشاشة شغّالة طول ما صفحة القرآن مفتوحة
function syncWirdAwake() {
    KeepAwake.set('wird', !!document.getElementById('page-quran')?.classList.contains('active-page'));
}

// صفحة القرآن (ق3، الإصدار 15): بلا تبويبات. «الورد» = ورد اليوم بنفس الصفحة، و«المصحف» = زر «افتح المصحف».
// بنضل نقبل show('wird' | 'mushaf') للروابط القديمة (المساعد، إشعار الكهف): بنمرّر للمكان المطلوب.
const QuranTabs = (() => {
    function show(tab = 'wird') {
        syncWirdAwake();
        const target = tab === 'mushaf' ? document.getElementById('reader-enter') : document.getElementById('q-continue');
        const page = document.getElementById('page-quran');
        if (!target || !page || !page.classList.contains('active-page')) return;
        // الإصدار 38-ب: «ورد الآن» (إشعار الورد، الرئيسية) بيفتح المصحف على صفحة الورد بدل آية بآية
        if (tab === 'wird-now' && typeof Wird !== 'undefined' && Wird.openReader) { setTimeout(() => Wird.openReader(), 150); return; }
        if (tab === 'mushaf' || tab === 'wird-now') setTimeout(() => target.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 120);
    }
    function init() { syncWirdAwake(); }
    return { init, show, get: () => 'wird' };
})();

// 1. Navigation SPA
const PAGE_ORDER = ['home', 'adhkar', 'quran', 'prayer', 'tasbih', 'my-adhkar', 'make', 'cards', 'video', 'feedback', 'settings'];
// صفحات قديمة صارت جزء من صفحة القرآن: «القراءة الحرة» = زر «افتح المصحف» (روابط المساعد وإشعار الكهف القديمة تبقى شغّالة)
const PAGE_ALIAS = { 'free-reading': ['quran', 'mushaf'], wird: ['quran', 'wird'] };
// صفحات جوّا قسم: الرابط تبع القسم بالقائمة بيضل مفعّل عليها (الإصدار 35: «صنع بطاقة» جوّا «اصنع»، والملاحظات إلها رابط لحالها)
const NAV_PARENT = { dev: 'settings', cards: 'make', video: 'make' };
function navigateTo(pageId, tab) {
    if (PAGE_ALIAS[pageId]) [pageId, tab] = PAGE_ALIAS[pageId];
    const current = document.querySelector('.page-view.active-page');
    const from = current ? current.id.replace('page-', '') : null;
    const swap = () => {
        document.querySelectorAll('.page-view').forEach(p => p.classList.remove('active-page'));
        const targetPage = document.getElementById('page-' + pageId);
        if (targetPage) targetPage.classList.add('active-page');

        const navId = NAV_PARENT[pageId] || pageId;
        document.querySelectorAll('.side-link').forEach(link => {
            if (link.getAttribute('data-target') === navId) link.classList.add('active');
            else link.classList.remove('active');
        });
        updateNavPill();
        syncWirdAwake();
        if (pageId === 'make' && typeof MakePage !== 'undefined') setTimeout(MakePage.paint, 60);
        // الإصدار 36: صنع الفيديو بيتجهّز أول ما تنفتح صفحتو، وبيوقف إذا طلعت منها
        if (typeof VideoMaker !== 'undefined') { if (pageId === 'video') setTimeout(VideoMaker.show, 60); else if (from === 'video') VideoMaker.hide(); }
        // الصلاة: الصفحة بتتحمّل أول ما تنفتح، والبوصلة بتوقف لما تطلع منها، وسطر الرئيسية بيتحدّث لما ترجعلها
        if (typeof Prayer !== 'undefined') Prayer.onNav(pageId, from);
        window.scrollTo({ top: 0, behavior: 'auto' });
        if (pageId === 'quran' && tab) QuranTabs.show(tab);
    };
    // الإصدار 39 (شكوى: «كل ما فوت على صفحة بيعمل تأثير كأنو ريستارت للبطاقات»): الصفحة بتطلع دغري،
    // بلا انزلاق ولا تلاشي ولا بطاقات بتطلع ورا بعض. التطبيق بيحس أثبت وأسرع.
    swap();
}

document.querySelectorAll('[data-target]').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-target'), btn.dataset.tab));
});

// القائمة (الإصدار 35، معرض القائمة: ق1 درج من الجنب، ز1 الزر فوق أول السطر) بدل الشريط تحت.
// الدرج هو نفس .sidebar (فروابطو وتفعيلها بـ navigateTo متل ما هي)، والزر ☰ بيفتحو.
// بيتسكّر بكبسة رابط، أو عالخلفية، أو Esc، أو زر الرجوع بالجوال (منحط خطوة بالتاريخ وقت يفتح).
const Menu = (() => {
    const btn = document.getElementById('menu-btn'), scrim = document.getElementById('menu-scrim'), panel = document.getElementById('app-menu');
    if (!btn || !panel) return { open() {}, close() {} };
    let pushed = false;
    const isOpen = () => document.body.classList.contains('menu-open');
    function open() {
        if (isOpen()) return;
        document.body.classList.add('menu-open'); btn.setAttribute('aria-expanded', 'true'); scrim.hidden = false;
        try { history.pushState({ ...(history.state || {}), menu: 1 }, ''); pushed = true; } catch (e) {}
        setTimeout(() => (panel.querySelector('.side-link.active') || panel.querySelector('.side-link'))?.focus({ preventScroll: true }), 60);
    }
    function close(fromPop = false) {
        if (!isOpen()) return;
        document.body.classList.remove('menu-open'); btn.setAttribute('aria-expanded', 'false');
        setTimeout(() => { if (!isOpen()) scrim.hidden = true; }, 250);
        if (pushed && !fromPop) { pushed = false; try { history.back(); } catch (e) {} }
        pushed = false;
    }
    btn.addEventListener('click', () => (isOpen() ? close() : open()));
    scrim.addEventListener('click', () => close());
    panel.addEventListener('click', e => { if (e.target.closest('[data-target]')) close(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { close(); btn.focus(); } });
    addEventListener('popstate', () => { if (isOpen()) close(true); });
    return { open, close };
})();

// «مشاركة التطبيق» بالقائمة: بيسكّر الدرج وبيفتح المشاركة، وإن ما توفّرت بينسخ الرابط
document.getElementById('menu-share')?.addEventListener('click', async () => {
    Menu.close();
    const url = typeof SITE_URL !== 'undefined' ? SITE_URL : location.origin;
    const text = 'مُذكّر — القرآن والأذكار والتذكير بمكان واحد، مجاني وبلا إعلانات 🤍';
    try {
        if (!navigator.share) throw new Error('no-share');
        await navigator.share({ title: 'مُذكّر', text, url });
    } catch (e) {
        if (e && e.name === 'AbortError') return;
        try { await navigator.clipboard.writeText(text + '\n' + url); Toast.show('انتسخ رابط التطبيق ✓'); }
        catch (e2) { Toast.show(url); }
    }
});

// «ⓘ الحقوق محفوظة» تحت معاينة البطاقة والفيديو
document.addEventListener('click', e => {
    if (!e.target.closest('[data-rights]')) return;
    Toast.show('الخلفيات المرسومة من تصميم مُذكّر، ومقاطع الطبيعة من Pexels، والتلاوات من EveryAyah وmp3quran. للاستعمال الشخصي والمشاركة، مو للبيع.', 6000);
});

// «اصنع» (ص1): معاينة البطاقة من رسمات «صنع بطاقة» نفسها، و«فيديو» بيفتح صنع الفيديو (الإصدار 36، video.js)
const MakePage = (() => {
    function paint() {
        const cv = document.getElementById('mk-card-art');
        if (!cv || typeof CardArt === 'undefined' || cv.dataset.done) return;
        try {
            const x = cv.getContext('2d'), dark = document.body.classList.contains('dark-mode');
            const st = CardArt.draw(x, cv.width, cv.height, dark ? 'stars' : 'emerald', 7, dark ? 'dark' : 'light');
            CardArt.text(x, cv.width, cv.height, { kind: 'ayah', text: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', ref: 'الرعد 28' }, { kind: 'square', layout: 'center', style: st });
            cv.dataset.done = '1';
        } catch (e) {}
    }
    return { paint };
})();

// الوضع الغامر: يخفي شريط التنقل، والضغط على الشاشة يُظهر الأدوات أو يخفيها، وزر الرجوع في الجوال يغلقه
const Immersive = (() => {
    const stack = [];
    let ignorePops = 0; // إشارات رجوع صادرة منا (عند الإغلاق بالزر) لا من المستخدم
    const INTERACTIVE = 'button, a, input, select, textarea, label, summary, details > div';
    function schedule(e) {
        clearTimeout(e.timer);
        if (e.hideAfter) e.timer = setTimeout(() => e.root.classList.add('chrome-hidden'), e.hideAfter);
    }
    function enter(root, { onClose, hideAfter = 2800 } = {}) {
        if (stack.some(x => x.root === root)) return;
        const e = { root, onClose, hideAfter, timer: 0 };
        stack.push(e);
        document.body.classList.add('immersive');
        root.classList.remove('chrome-hidden');
        schedule(e);
        try { history.pushState({ mdkImmersive: true }, ''); } catch (err) {}
    }
    function exit(root, fromPop = false) {
        const i = stack.findIndex(x => x.root === root); if (i < 0) return;
        const [e] = stack.splice(i, 1);
        clearTimeout(e.timer);
        root.classList.remove('chrome-hidden');
        if (!stack.length) document.body.classList.remove('immersive');
        // نرجع خطوة في السجل بأنفسنا، ونتجاهل إشارة الرجوع الناتجة عنها حتى لا تغلق وضعًا فُتح بعدها مباشرة
        if (!fromPop) { try { if (history.state && history.state.mdkImmersive) { ignorePops++; history.back(); } } catch (err) {} }
    }
    function show(root) { const e = stack.find(x => x.root === root); if (!e) return; root.classList.remove('chrome-hidden'); schedule(e); }
    function toggle(root) {
        const e = stack.find(x => x.root === root); if (!e) return;
        if (root.classList.toggle('chrome-hidden')) clearTimeout(e.timer); else schedule(e);
    }
    // ضغطة على مساحة فارغة = إظهار/إخفاء الأدوات؛ الضغط على زر يُبقيها ظاهرة
    function bindTap(root, area, isSwipe = () => false) {
        area.addEventListener('click', ev => {
            if (isSwipe()) return;
            if (ev.target.closest(INTERACTIVE)) return show(root);
            toggle(root);
        });
        root.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') show(root); }, { passive: true });
    }
    addEventListener('popstate', () => {
        if (ignorePops > 0) { ignorePops--; return; }
        const e = stack[stack.length - 1];
        if (e && e.onClose) e.onClose(true);
    });
    return { enter, exit, show, toggle, bindTap, isOpen: root => stack.some(x => x.root === root) };
})();
