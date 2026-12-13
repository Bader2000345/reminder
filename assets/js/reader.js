/* =====================================================================
 * مُذكّر — reader.js
 * المصحف بملء الشاشة (الإصدار ١٦، معرض ٩: م١ ب٣ ل١ ن٢ ش٢ — متل تطبيق آية):
 *   - العرضين: «مصحف المدينة» (mushaf.js، متل الطبعة بالضبط) و«نصي» (كل آية بسطرها وبينهن فاصل رفيع)
 *   - الصفحة بملء الشاشة بلا مربع: فوق السورة والساعة والجزء، وتحت ربع الحزب ورقم الصفحة
 *   - صفحة وحدة أو صفحتين متقابلتين متل المصحف المفتوح (تلقائي: صفحتين عالشاشة العريضة)
 *   - فوق: إغلاق، البحث، العلامات، و«تنسيق المصحف». تحت: «شريط الصفحات» بعرض الشاشة بثلاث أنماط
 *     (الصفحات، شريط التمرير، الفواصل) — الضغط المطوّل عليه بيغيّر النمط، والضغط على الرقم بيفتح «الانتقال»
 *   - الأدوات بتختفي بعد لحظات وبتطلع بضغطة عالصفحة. التقليب بالسحب أو الأسهم، مع «قلب ورقة خفيف»
 *   - الضغط المطوّل على آية بيفتح أدواتها (التفسير، النسخ، المشاركة، العلامات…)
 * يعتمد على mushaf.js و quran-tools.js (QSheet, Tajweed, AyahSheet, QuranMarks, QuranSearch, AyahStore).
 * ===================================================================== */

// 5. وضع القراءة (ملء الشاشة)
const Reader = (() => {
    const $ = id => document.getElementById(id);
    const KEY = 'mudhakkir-reader', TOTAL = 604;
    // flow (الإصدار 39): «عرضي» صفحة صفحة بالسحب لليمين والشمال، أو «لتحت» الصفحات ورا بعض بتمرير متواصل
    const st = { page: 1, mode: 'mushaf', spread: 'auto', pager: 'pages', theme: 'auto', size: 30, font: 'amiri', tajweed: false, warm: 'auto', flow: 'pages' };
    try { Object.assign(st, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
    // الإصدار ١٥: العرض الأساسي صار «مصحف المدينة» (متل الطبعة). يلي كان على النصي بينقل له مرة وحدة، وبيقدر يرجع من «تنسيق المصحف»
    if (st.v !== 16) { if (st.mode === 'text') st.mode = 'mushaf'; st.v = 16; }
    // «مصوّر» انشال: بقي مصحف المدينة والنصي
    if (!['mushaf', 'text'].includes(st.mode)) st.mode = 'mushaf';
    if (!['auto', 'one', 'two'].includes(st.spread)) st.spread = 'auto';
    if (!['pages', 'slide', 'marks'].includes(st.pager)) st.pager = 'pages';
    // الإصدار 39: الأساسي «لتحت» (متل «آية»، وأسهل لمّا الورد بيفتح المصحف). يلي بيختار «عرضي» بيضل عليه
    if (st.v39 !== 1 || !['pages', 'scroll'].includes(st.flow)) { st.flow = 'scroll'; st.v39 = 1; }
    // الإصدار 43: التطبيق انسكّر والمصحف مفتوح على صفحة (الورد مثلًا) بلا ما يقلّب؟ منرجّع علامتو القديمة (شوف openAt)
    if (st.bm) { const b = parseInt(st.bm, 10); if (b >= 1 && b <= TOTAL) st.page = b; delete st.bm; }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
    const root = $('reader'), stage = $('reader-stage');
    const ar = n => Number(n).toLocaleString('ar-EG');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let token = 0, usedFs = false, current = null, pendingFlash = null, suppressTap = false, turnDir = 0, clockTimer = 0;
    const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; };
    const msg = t => el('p', 'rd-msg', t);
    // الإصدار 42: أقصى عدد صفحات/صفوف محجوزة بالمصحف (الفاضية رخيصة، فالرقم أكبر من قبل وقص الصفحات صار نادر)
    const KEEP_MAX = 13;
    // سجل صغير بالذاكرة (آخر 300 حدث بس، بلا أي شي يطلع من الجهاز): لما حدا يبلّغ «المصحف عم يتحرك لحالو» بيضغط «نسخ تقرير المشكلة» من «تنسيق المصحف»
    // وبيبعتلنا النص، ومنعرف مين حرّك الشاشة ومتى
    const DBG = [], dbgT0 = performance.now();
    const dbg = (...a) => { DBG.push(Math.round(performance.now() - dbgT0) + ' ' + a.join(' ')); if (DBG.length > 300) DBG.shift(); };
    try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.duration > 200) dbg('LONGTASK', Math.round(e.duration)); })).observe({ type: 'longtask' }); } catch (e) {}
    // معاينة «تنسيق المصحف» (البسملة بصيغة التجويد)
    const PREVIEW_TAJWEED = 'بِسْمِ [h:1[ٱ]للَّهِ [h:2[ٱ][l[ل]رَّحْمَ[n[ـٰ]نِ [h:3[ٱ][l[ل]رَّح[p[ِي]مِ';

    // حجم الخط (النصي): يُطبَّق فورًا دون إعادة تحميل الصفحة، مع الحفاظ على موضع القراءة
    const sizeMax = () => (innerWidth < 700 ? 46 : 56);
    function setSize(n) {
        st.size = Math.max(18, Math.min(sizeMax(), Math.round(n)));
        save();
        $('rd-size-val').textContent = st.size.toLocaleString('ar-EG');
        paintPreview();
        const bodies = stage.querySelectorAll('.tp-body');
        if (!bodies.length) return;
        const ratio = stage.scrollHeight > stage.clientHeight ? stage.scrollTop / (stage.scrollHeight - stage.clientHeight) : 0;
        bodies.forEach(b => { b.style.fontSize = st.size + 'px'; });
        stage.scrollTop = ratio * (stage.scrollHeight - stage.clientHeight);
    }

    // ---------- صفحة وحدة أو صفحتين متقابلتين متل المصحف المفتوح ----------
    // «تلقائي»: صفحتين لما الشاشة عريضة (كمبيوتر، تابلت بالعرض)، وصفحة وحدة عالجوال
    const isScroll = () => st.flow === 'scroll';
    // الجوال بالعرض (5 كانون الأول: «لما الجوال يقلب بالعرض بدي صفحتين») ← صفحتين جنب بعض بالوضعين
    const phoneLand = () => stage.clientHeight < 560 && stage.clientWidth > stage.clientHeight * 1.2;
    const isSpread = () => st.spread === 'two' || (st.spread === 'auto' && (phoneLand() || (!isScroll() && stage.clientWidth >= 900 && stage.clientWidth > stage.clientHeight * 1.2)));
    // الصفحة بتاخد العرض كلو والخط بيكبر، وبتنزل لتحت لتكمّلها: بـ«رأسي» دايمًا، وبالجوال بالعرض
    // (عاللابتوب بـ«أفقي» الصفحة بتضل بطول الشاشة — شكوى «المصحف عاللابتوب خرب»)
    const fitWide = () => isScroll() || (stage.clientHeight < 560 && stage.clientWidth > stage.clientHeight * 1.05);
    // عرض الصفحة بـ«رأسي»: بتعبّي عرض الجوال؛ عالشاشات العريضة بعرض كتاب، مو بعرض الشاشة كلها
    // (5 كانون الأول «المصحف بعيد»: قبل كانت تتصغّر على قد طول الشاشة كمان، فيطلع فراغ عالجنبين)
    const FLOW_MAX_W = 580;
    const flowW = c => Math.min(c.clientWidth, FLOW_MAX_W);
    // الصفحة الفردية يمين والزوجية شمال (متل المصحف: ١ و٢ متقابلتين)
    function spreadOf(n) {
        if (!isSpread()) return [n];
        const a = n % 2 ? n : n - 1;
        return a + 1 <= TOTAL ? [a, a + 1] : [a];
    }
    let shownSpread = [1];
    // مصحف المدينة: الكلام بياخد عرض الصفحة والسطور بتتوزّع على طولها؛ والصفحتين بنفس الحجم ونفس عرض السطور
    function fitMushaf() {
        const wide = fitWide();
        // «يمين ويسار»: كل خانة لحالها، وبعدين منرجّع الصفحة الحالية لمكانها
        if (hflow) {
            stage.dataset.fit = wide ? 'w' : '';
            hItems().forEach(x => { if (x._ready) fitHItem(x); });
            hAlign(hItemOf(shownSpread[0]));
            return;
        }
        // «رأسي»: كل سطر لحالو، ومنرجّع مكان القراية بعد ما يتغيّر الحجم
        if (flow) {
            stage.dataset.fit = 'w';
            const keep = rowOf(shownSpread[0]), y0 = keep ? keep.getBoundingClientRect().top : 0;
            rowItems().forEach(fitRow);
            updateSnap();
            if (keep) stage.scrollTop += keep.getBoundingClientRect().top - y0;
            return;
        }
        const cards = [...stage.querySelectorAll('.qp:not(.qp-skeleton)')];
        if (!cards.length) return;
        stage.dataset.fit = wide ? 'w' : '';
        fitCards(cards, wide);
    }
    // الصفحة أو الصفحتين المتقابلتين: نفس الحجم ونفس عرض السطور
    function fitCards(cards, wide) {
        if (wide) {
            // كل صفحة بعرضها؛ والصفحتين جنب بعض بنفس الخط (الأصغر بيناتهن)
            const sizes = cards.map(c => Mushaf.fit(c, flowW(c), 0, true));
            if (cards.length > 1) { const fs = Math.min(...sizes); cards.forEach(c => Mushaf.fit(c, flowW(c), fs, true)); }
            return;
        }
        const sizes = cards.map(c => Mushaf.fit(c, c.clientWidth));
        if (cards.length > 1) {
            const fs = Math.min(...sizes);
            cards.forEach(c => Mushaf.fit(c, c.clientWidth, fs));
            const w = Math.max(...cards.map(c => parseFloat(c.style.getPropertyValue('--qw')) || 0));
            cards.forEach(c => { c.style.setProperty('--qw', w + 'px'); Mushaf.paintBanners(c); });
        }
    }
    const refit = () => { if (root.hidden) return; if ((flow && vBusyMoving()) || (hflow && hBusyMoving())) { refitSoon(250); return; } if (st.mode === 'mushaf') fitMushaf(); else { Mushaf.paintBanners(stage); if (hflow) hAlign(hItemOf(shownSpread[0])); } };
    let fitTimer = 0;
    const refitSoon = (ms = 120) => { clearTimeout(fitTimer); fitTimer = setTimeout(refit, ms); };

    function paintPreview() {
        const p = $('lay-preview'); if (!p) return;
        p.dataset.font = st.font;
        p.style.fontSize = Math.min(st.size, 34) + 'px';
        p.classList.toggle('has-tajweed', st.tajweed);
        p.innerHTML = st.tajweed ? Tajweed.toHtml(Tajweed.parse(PREVIEW_TAJWEED)) : 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
    }
    const activate = (sel, attr, val) => document.querySelectorAll(sel).forEach(b => b.classList.toggle('active', b.dataset[attr] === val));
    function applyTheme() {
        // «تلقائي» يتبع مظهر التطبيق نفسه (فاتح/داكن/حسب الجهاز/حسب الشمس)
        const dark = st.theme === 'dark' || (st.theme === 'auto' && document.body.classList.contains('dark-mode'));
        root.dataset.theme = st.theme === 'sepia' ? 'sepia' : dark ? 'dark' : 'light';
        // الإضاءة الدافئة: بالليل (حسب وقت الشمس) أو دائمًا
        const night = typeof Atmosphere !== 'undefined' && Atmosphere.phaseAt() === 'night';
        root.toggleAttribute('data-warm', st.warm === 'on' || (st.warm === 'auto' && night));
        document.querySelectorAll('#reader-warm [data-warm]').forEach(b => b.classList.toggle('active', b.dataset.warm === st.warm));
        activate('[data-rt]', 'rt', st.theme);
        activate('#reader-mode [data-mode]', 'mode', st.mode);
        activate('#reader-font [data-font]', 'font', st.font);
        activate('#reader-spread [data-spread]', 'spread', st.spread);
        activate('#reader-pager [data-pager]', 'pager', st.pager);
        activate('#reader-flow [data-flow]', 'flow', st.flow);
        root.dataset.flow = st.flow;
        // الخط وحجمه والتجويد بالعرض النصي بس
        $('lay-text-only').hidden = st.mode !== 'text';
        $('lay-mushaf-note').hidden = st.mode !== 'mushaf';
        $('rd-tajweed').checked = !!st.tajweed;
        paintPreview();
        // إطار اسم السورة بألوان المظهر الجديد
        if (!root.hidden) Mushaf.paintBanners(stage);
    }

    const getPage = n => QuranData.getPage(n);

    // شكل الآيات المعلَّمة (علامة، تمييز، ملاحظة) — بالنصي الآية عنصر واحد، وبمصحف المدينة كل كلمة لحالها
    function paintMarks() {
        const memo = new Map();
        stage.querySelectorAll('.ayah, .qw').forEach(sp => {
            const k = sp.dataset.k;
            if (!memo.has(k)) memo.set(k, { c: AyahStore.color(k), bm: AyahStore.isBookmarked(k), note: !!AyahStore.note(k) });
            const m = memo.get(k);
            sp.classList.toggle('is-bm', m.bm);
            sp.classList.toggle('has-note', m.note);
            ['gold', 'green', 'blue', 'rose'].forEach(x => sp.classList.toggle('hl-' + x, m.c === x));
        });
    }
    function flash(key) {
        const all = stage.querySelectorAll(`.ayah[data-k="${key}"], .qw[data-k="${key}"]`);
        if (!all.length) return;
        markIntent();
        all[0].scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        all.forEach(sp => sp.classList.add('is-flash'));
        setTimeout(() => all.forEach(sp => sp.classList.remove('is-flash')), 2800);
    }

    // ح٥ «قلب ورقة خفيف»: الصفحة بتنفتح من عند الكعب (التالية من اليمين، السابقة من الشمال)
    function animateTurn(node) {
        const d = turnDir; turnDir = 0;
        if (!d || reduceMotion.matches) return;
        node.classList.add(d > 0 ? 'turn-next' : 'turn-prev');
        // بس حركة الغلاف نفسه (مو حركات الكلمات جوّاه)، ومع احتياط إذا ما وصل animationend (نافذة مخفية مثلًا)
        const done = () => { clearTimeout(t); node.classList.remove('turn-next', 'turn-prev'); node.removeEventListener('animationend', end); };
        const end = e => { if (e.target === node) done(); };
        const t = setTimeout(done, 600);
        node.addEventListener('animationend', end);
    }

    // الصفحة (أو الصفحتين) داخل غلاف واحد بيتحرّك مع التقليب
    function show(nodes, pages) {
        const wrap = el('div', 'rd-spread' + (pages.length > 1 ? ' is-two' : ''));
        wrap.append(...nodes);
        stage.replaceChildren(wrap);
        stage.dataset.mode = st.mode;
        stage.dataset.flow = '';
        flow = null; hflow = null;
        animateTurn(wrap);
        return wrap;
    }
    // هيكل تحميل بشكل الصفحة بدل نص «جارٍ التحميل»
    function skeleton(pages) {
        show(pages.map(() => {
            const sk = el('div', st.mode === 'mushaf' ? 'qp qp-skeleton' : 'tp tp-skeleton'); sk.setAttribute('aria-label', 'جارٍ تحميل الصفحة');
            for (let i = 0; i < (st.mode === 'mushaf' ? 15 : 9); i++) sk.append(el('i', 'sk-line'));
            return sk;
        }), pages);
    }

    const pageListeners = []; // مين بدّه يعرف الصفحة المعروضة (الكهف)

    // ---------- «رأسي» (الإصدار 39): الصفحات ورا بعض لتحت متل «آية» ----------
    // كل سطر = صفحة، أو صفحتين متقابلتين لما يكون الجوال بالعرض. منحمّل سطر قبل وسطر بعد، وأكتر شي 9 سطور.
    // ملاحظات 5 كانون الأول: الصفحة بتعبّي العرض (بلا ما تتصغّر على قد طول الشاشة)، والفراغ بين الصفحات صغير،
    // والتمرير بيوقف عند أول كل صفحة (scroll-snap) فما بيهرب. الصفحة الحالية بتتغيّر بس لما يوقف التمرير،
    // فشريط الصفحات ما بيقدّم وبيرجع إذا سحب شوي ورجع.
    let flow = null, flowFrame = 0, vLastScroll = 0, vIdle = 0;
    async function makePage(n) {
        if (st.mode === 'mushaf') { try { return await Mushaf.page(n); } catch (e) { /* أول مرة بلا نت: النص */ } }
        const [ayahs, tj] = await Promise.all([getPage(n), st.tajweed ? Tajweed.getPage(n).catch(() => null) : null]);
        return textPage(n, ayahs, tj);
    }
    const rowItems = () => (flow ? [...flow.box.children] : []);
    function rowOf(n) { return rowItems().find(r => r._pages.includes(n)) || null; }
    function fitRow(row) {
        const cards = [...row.querySelectorAll('.qp:not(.qp-skeleton)')];
        if (cards.length) fitCards(cards, true); else Mushaf.paintBanners(row);
    }
    // مكان السطر جوّا التمرير (من فوق المصحف)
    const rowTop = row => stage.scrollTop + row.getBoundingClientRect().top - stage.getBoundingClientRect().top;
    // الوقوف عند أول كل صفحة: بس إذا الصفحة على قد الشاشة تقريبًا (الجوال بالطول)
    function updateSnap() {
        const r = flow && rowOf(shownSpread[0]);
        stage.dataset.snap = r && r.offsetHeight <= stage.clientHeight * 1.1 ? '1' : '';
    }
    // ---------- صفوف «محجوزة» (الإصدار 41) ----------
    // الصف بيتبني فورًا بلا شبكة (هيكل تحميل بقد الصفحة) وبيتعبّى بمكانو لما تنحمّل صفحتو. قبل كان الصف ما بينضاف إلا بعد ما تنحمّل صفحتو،
    // فالقلبات السريعة أو النت البطيء كانت توصل لطريق مسدود: التطبيق يرسم المصحف من الأول وترجع لورا، وأحيانًا تضل الشاشة فاضية (شكوى 7 كانون الأول)
    let rowH = 0; // طول آخر صفحة انرسمت، لنحجز فيه الصفحات الجاية
    function skeletonCard(flowy = true) {
        const sk = el('div', st.mode === 'mushaf' ? 'qp qp-skeleton' + (flowy ? ' is-flow' : '') : 'tp tp-skeleton'); sk.setAttribute('aria-label', 'جارٍ تحميل الصفحة');
        for (let i = 0; i < (st.mode === 'mushaf' ? 15 : 9); i++) sk.append(el('i', 'sk-line'));
        return sk;
    }
    function makeShell(pages) {
        const row = el('div', 'rd-row is-pending' + (pages.length > 1 ? ' is-two' : ''));
        row.dataset.page = pages[0]; row._pages = pages;
        row.style.minHeight = (rowH || Math.max(200, Math.round(stage.clientHeight * .96))) + 'px';
        row.append(...pages.map(() => skeletonCard(true)));
        return row;
    }
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const inputPending = () => { try { return !!navigator.scheduling?.isInputPending?.({ includeContinuous: true }); } catch (e) { return false; } };
    const rowOnScreen = row => { const r = row.getBoundingClientRect(), s = stage.getBoundingClientRect(); return r.bottom > s.top + 40 && r.top < s.bottom - 40; };
    // التنزيل: الأقرب للصفحة يلي عالشاشة أول، وصفحتين مرة وحدة. أما الرسم والضبط فبيستنّوا لحتى يوقف التمرير (شوف applyRow)
    function pumpFill() {
        const f = flow; if (!f || root.hidden) return;
        const rows = rowItems(), li = Math.max(0, rows.indexOf(rowAtLine() || rowOf(shownSpread[0])));
        // (_nodes/_err: انجلبت وبتستنى توقف الحركة لترسم؛ لازم ما نعيد جلبها، وإلا بتدور loadRow ← applyRow ← pumpFill بلا وقفة وبتجمّد الصفحة. مراجعة Opus 7 كانون الأول)
        const todo = rows.filter(r => !r._ready && !r._loading && !r._failed && !r._nodes && !r._err)
            .sort((a, b) => Math.abs(rows.indexOf(a) - li) - Math.abs(rows.indexOf(b) - li) || rows.indexOf(b) - rows.indexOf(a));
        for (const r of todo) { if (f.loading >= 2) break; loadRow(f, r); }
    }
    // التحميل ما بيعلّق للأبد: بعد ١٥ ثانية بنعتبرو فشل (زر إعادة المحاولة)، وإلا بيضل الصف هيكل وبيمسك واحد من التحميلين المسموحين
    function loadPages(pages) {
        let t; const lim = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), 15000); });
        return Promise.race([Promise.all(pages.map(makePage)), lim]).finally(() => clearTimeout(t));
    }
    async function loadRow(f, row) {
        row._loading = true; f.loading++;
        try { row._nodes = await loadPages(row._pages); row._err = false; }
        catch (e) { row._nodes = null; row._err = true; }
        row._loading = false; f.loading--;
        if (flow === f) { applyRow(f, row); pumpFill(); }
    }
    // نفس الغلاف بتتبدّل محتوياتو (ما منبدّل الغلاف نفسو): المتصفح بيتذكّر الصفحة يلي وقف عندها، وتبديل العنصر بيخلّيه يرجع لصفحة قديمة
    async function applyRow(f, row) {
        // الرسم دايمًا بعد ما يوقف التمرير، حتى لو الصف عالشاشة: أي تغيير بالصفحات وهي عم تمشي بيخلّي المتصفح «يعيد الوقوف» عند أقرب صفحة
        // لمكانها هلق، وإذا لسا ما عدّيت نصها بيرجّعك للقديمة (لقيتها 7 كانون الأول بتتبّع قلبة سريعة والصف يلي قدّام عم يتعبّى). ضبط الصفحة أول مرة بياخد ربع ثانية كمان
        // (inputPending: إصبع نزل بس المتصفح لسا ما سلّمنا حدثو لأنو الخيط مشغول، فنحن ما منعرف إنو في لمس)
        for (let k = 0; ; k++) {
            while (flow === f && row.isConnected && !root.hidden && (vBusyMoving() || inputPending())) await sleep(60);
            if (flow !== f || !row.isConnected || root.hidden || row._ready) return;
            // الإصدار 43: القلبة بتتثبّت قبل أي تعبئة. التعبئة على الجوال البطيء كانت تاخد الدور من مؤقّت التثبيت ثواني (رقم الصفحة يتأخر،
            // وإذا سكّر بهالوقت ما تنحفظ صفحتو)
            const at = rowAtLine();
            if (k > 2 || !at || at._pages[0] === shownSpread[0]) break;
            clearTimeout(vIdle); vSettle();
        }
        if (row._err) { failRow(f, row); return; }
        const nodes = row._nodes; row._nodes = null;
        if (!nodes) return;
        holdPlace(() => {
            row.replaceChildren(...nodes);
            row.classList.remove('is-pending', 'is-failed'); row.style.minHeight = '';
            fitRow(row);
        });
        row._ready = true;
        if (row.previousElementSibling && !row._pages.some(p => p <= 2)) rowH = row.offsetHeight; // (أول صف بلا فاصل فوقو، فطولو أقصر شوي)
        rowReady(row);
    }
    function rowReady(row) {
        updateSnap();
        if (row === rowOf(shownSpread[0])) {
            stage.dataset.mode = row.querySelector('.qp') ? 'mushaf' : 'text';
            current = { n: shownSpread[0], pages: shownSpread, s: Number(row.firstElementChild.dataset.surah) || QuranData.surahAtPage(shownSpread[0]) };
            paintPager(shownSpread, current.s);
        }
        paintMarks(); paintPlaying();
        // الإضاءة المنتظرة (فتح سورة الكهف، آية اليوم…): لما يجهز الصف يلي فيه الآية
        if (pendingFlash && row.querySelector(`.ayah[data-k="${pendingFlash}"], .qw[data-k="${pendingFlash}"]`)) {
            const k = pendingFlash; pendingFlash = null; requestAnimationFrame(() => flash(k)); setTimeout(() => flash(k), 120);
        }
    }
    // فشل التحميل بيضل داخل الصف الواحد (مو بيبدّل المصحف كلو برسالة): ضغطة أو رجوع النت أو إعادة تلقائية
    function failRow(f, row) {
        row._failed = true; row.classList.remove('is-pending'); row.classList.add('is-failed');
        const b = el('button', 'rd-retry', 'تعذر تحميل هالصفحة. اضغط لإعادة المحاولة'); b.type = 'button';
        b.addEventListener('click', () => retryRow(f, row));
        row.replaceChildren(b);
        row._tries = (row._tries || 0) + 1;
        if (row._tries <= 3) setTimeout(() => retryRow(f, row), 3000 * row._tries);
    }
    function retryRow(f, row) {
        if (flow !== f || !row.isConnected || !row._failed) return;
        row._failed = false; row._err = false; row.classList.remove('is-failed'); row.classList.add('is-pending');
        row.replaceChildren(...row._pages.map(() => skeletonCard(true)));
        pumpFill();
    }
    addEventListener('online', () => { if (flow) rowItems().forEach(r => retryRow(flow, r)); if (hflow) hItems().forEach(x => hRetry(hflow, x)); });
    function appendShell() {
        const f = flow, last = f.box.lastElementChild, n = last._pages[last._pages.length - 1] + 1;
        if (n > TOTAL) return false;
        f.box.append(makeShell(spreadOf(n))); return true;
    }
    function prependShell() {
        const f = flow, first = f.box.firstElementChild, n = first._pages[0] - 1;
        if (n < 1) return false;
        dbg('PREPEND-V', n);
        f.box.prepend(makeShell(spreadOf(n))); return true;
    }
    // صفوف محجوزة بعد الصفحة يلي عالشاشة هلق (مو بعد آخر صفحة انحفظت): ٤ وقت ما يكون المصحف واقف، وما بتنقص عن ١ وهو عم يمشي
    // (الزيادة تحت ما بتحرّك شي، بس هي كمان تغيير بالصفحات، فوقت الحركة بنكتفي بالضروري عشان ما نوصل لطريق مسدود)
    function ensureAhead(want = 4) {
        const f = flow; if (!f) return;
        const live = rowAtLine() || rowOf(shownSpread[0]);
        for (let g = 0; g < 8; g++) {
            const rows = rowItems(), i = rows.indexOf(live);
            if (i >= 0 && rows.length - 1 - i >= want) break;
            if (!appendShell()) break;
        }
    }
    // «قريب» = نخلّي صف للصفحة موجود بالحجز بدل ما نعيد رسم المصحف كلو (القلبة السريعة، التلاوة…). البعيد (الانتقال، الفواصل) بيعيد الرسم
    function reachRow(n) {
        const f = flow; if (!f) return null;
        const first = f.box.firstElementChild._pages[0], last = lastRowPage();
        if (n > last && n - last <= 6) { for (let g = 0; g < 8 && !rowOf(n) && appendShell(); g++); }
        else if (n < first && first - n <= 4) holdPlace(() => { for (let g = 0; g < 6 && !rowOf(n) && prependShell(); g++); });
        const row = rowOf(n); if (row) pumpFill();
        return row;
    }
    function renderFlow() {
        ++token; dbg('RENDER-V', st.page); forgetIntent(); // الصفحة المطلوبة انعرضت: الضغطة يلي فتحت المصحف مو «نيّة» لتحريك بعدها
        const pages = spreadOf(st.page);
        shownSpread = pages; current = { n: pages[0], pages, s: QuranData.surahAtPage(pages[0]) };
        pageListeners.forEach(fn => { try { fn(pages); } catch (e) {} });
        paintPager(pages, current.s);
        turnDir = 0; rowH = 0;
        const box = el('div', 'rd-flow'), row = makeShell(pages);
        row.style.minHeight = Math.max(200, stage.clientHeight - 10) + 'px';
        box.append(row);
        stage.replaceChildren(box);
        hflow = null;
        stage.dataset.mode = st.mode === 'mushaf' ? 'mushaf' : 'text';
        stage.dataset.fit = 'w'; stage.dataset.flow = '1';
        flow = { box, loading: 0 };
        stage.scrollTop = 0;
        updateSnap();
        ensureAhead(); pumpFill();
        growFlow(-1);
        const next = pages[pages.length - 1] + 1;
        if (next <= TOTAL) { if (st.mode === 'mushaf') Mushaf.prefetch(next + 3); else getPage(next + 3).catch(() => {}); }
    }
    // اللمس: الإصبع نازل. إذا ضاع touchend (مثلًا الصفحة يلي لمسناها انشالت) ما منضل نظنو نازل أكتر من ثانية ونص
    let hTouching = false, touchAt = 0;
    const touchBusy = () => hTouching && performance.now() - touchAt < 1500;
    // OPUS-PATCH: «نيّة المستخدم» = آخر لمس/عجلة/مفتاح/goTo. الحركة بلا نيّة (المتصفح أو كودنا) ما بتغيّر الصفحة ولا بتكبّر الحجز
    // النيّة بتضل صالحة ٢.٥ ثانية من آخر لمسة، وإذا الجوال بطيء وتأخّرت التعبئة فبتضل (حتى ٨ ثواني) لحد ما تنثبّت الصفحة (commit) مرة
    let intentAt = 0, intentOpen = false, lastInputLog = 0;
    const markIntent = () => { intentAt = performance.now(); intentOpen = true; };
    const hasIntent = () => { if (hTouching) return true; const d = performance.now() - intentAt; return d < 2500 || (intentOpen && d < 8000); };
    const closeIntent = () => { intentOpen = false; };
    // الإصدار 43: «مين حرّك الصفحة يلي عالشاشة؟» منسجّلها لحظة ما تتغيّر الصفحة عالخط، مو بوقت التثبيت: الجوال البطيء بعد قلب سريع كان
    // يضل يعبّي الصفحات ٨–١٢ ثانية قبل ما يثبّت، فكانت «النيّة» تنتهي ويعتبر القلبة حركة لحالها ويرجّعك لأول صفحة (شكوى 10 كانون الأول: «عم يرجعني»)
    let lineItem = null, lineByUser = false;
    const noteLine = it => { if (it !== lineItem) { lineItem = it; lineByUser = hasIntent(); } };
    const movedByUser = it => (it === lineItem ? lineByUser : hasIntent());
    const forgetIntent = () => { intentOpen = false; intentAt = -1e9; lineItem = null; lineByUser = false; };
    ['touchstart', 'touchend', 'wheel', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'keydown'].forEach(t => addEventListener(t, e => {
        markIntent();
        // (الإصدار 44) لمس أو عجلة = المستخدم ممكن يحرّك الشريط بإيدو، فيلي عالشاشة هلق هو المعتمد (الأسهم ما بتحرّكو لحالها، هي بتنادي goTo)
        if (t === 'touchstart' || t === 'pointerdown' || t === 'mousedown' || t === 'wheel') hGuard = null;
        const n = performance.now(); if (n - lastInputLog > 300) { lastInputLog = n; dbg('INPUT', e.type); }
    }, { passive: true, capture: true }));
    // مصحف عم يتحرك لحالو وكل مرة منرجّعو = رجفة: أقصى ٣ ترجيعات بـ٢ ثانية، وبعدها منقبل مكانو الجديد (أحسن من الرجفة)
    let revertTimes = [], noIntentLogAt = 0;
    function revertOk() {
        const n = performance.now(); revertTimes = revertTimes.filter(t => n - t < 2000);
        if (revertTimes.length >= 3) { dbg('REVERT-CAP accept'); return false; }
        revertTimes.push(n); return true;
    }
    addEventListener('resize', () => dbg('RESIZE', innerWidth + 'x' + innerHeight));
    if (window.visualViewport) visualViewport.addEventListener('resize', () => dbg('VVIEWPORT', Math.round(visualViewport.width) + 'x' + Math.round(visualViewport.height)));
    // «لسا عم يمشي؟» منقيس مكان التمرير نفسو ومنقارنو بمكانو وقت آخر حدث scroll، مو بس وقت آخر حدث:
    // الجوال البطيء بيتأخر بإرسال الأحداث والصفحة لسا بتمشي، فكنّا نظنها وقفت ونغيّر بالصفحات وهي عم تتحرك (شكوى 7 كانون الأول)
    // (المكان وقت آخر حدث بيتسجّل بـonFlowScroll/onHScroll؛ إذا اختلف عن مكانو هلق = في حركة لسا ما وصل حدثها)
    let vLastTop = 0;
    // (إذا اختلف المكان وما وصل أي حدث من نص ثانية تقريبًا فالفرق مو حركة، منعتبرو واقف)
    function vMoving() {
        const now = performance.now(), top = stage.scrollTop;
        if (now - vLastScroll < 160) return true;
        if (Math.abs(top - vLastTop) > .5) { if (now - vLastScroll < 700) return true; vLastTop = top; }
        return false;
    }
    // التمرير واقف = ما في إصبع، ومكانو ثابت، وما وصل حدث scroll من 160 جزء من الثانية
    const vBusyMoving = () => touchBusy() || vMoving();
    async function vSettled(f) {
        while (flow === f && vBusyMoving()) await new Promise(r => setTimeout(r, 90));
    }
    // الزيادة فوق بتزيح الصفحات، فبتستنّى لحتى يوقف التمرير (والمكان بيتثبّت)؛ الزيادة تحت بتصير فورًا (ensureAhead)
    async function growFlow(dir) {
        const f = flow; if (!f) return false;
        if (dir > 0) { const ok = appendShell(); pumpFill(); return ok; }
        await vSettled(f);
        if (flow !== f) return false;
        let ok = false;
        holdPlace(() => { ok = prependShell(); });
        pumpFill();
        return ok;
    }
    // أي تغيير بالصفحات (زيادة، شيل، إعادة ضبط) ممكن يخلّي المتصفح يرجّع التمرير لصفحة قديمة: هو بيتذكّر «آخر صفحة وقف عندها»
    // وبيرجع لها لما يتغيّر ترتيب الصفحات (لقيتها 7 كانون الأول: بعد القلبة بثانية الصفحة الجديدة بتنزاد فيرجع المصحف لحالو للصفحة يلي قبلها،
    // وبيتحفظ مكانها غلط). فمنثبّت السطر يلي عالشاشة بمكانو بعد كل تغيير
    function holdPlace(change) {
        const keep = rowAtLine(), y0 = keep ? keep.getBoundingClientRect().top : 0;
        change();
        if (keep && keep.isConnected) { const d = keep.getBoundingClientRect().top - y0; if (Math.abs(d) >= 1) { dbg('HOLD-V', Math.round(d)); stage.scrollTop += d; } }
    }
    // ونخلّي المتصفح ينسى الصفحة القديمة: منطفّي الوقوف عند الصفحات لحظة ونشغّلو (إحنا واقفين بالضبط عالصفحة، فما بتتحرك)
    function resnap() {
        const s = stage.dataset.snap;
        if (s !== '1') return;
        dbg('RESNAP-V');
        stage.dataset.snap = ''; void stage.offsetHeight; stage.dataset.snap = s;
    }
    // قلبة لازم تكمل والمتصفح عم يرجّعنا بحركة الوقوف تبعو: منطفّي الوقوف ونمرّر بحركتنا، وبيرجع يشتغل لما يوقف التمرير (vSettle)
    function repairTo(row) {
        stage.dataset.snap = '';
        stage.scrollTo({ top: rowTop(row), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        setTimeout(() => { if (flow && !vBusyMoving()) updateSnap(); }, 900);
    }
    function trimFlow() {
        const f = flow; if (!f) return;
        const keepRow = rowOf(shownSpread[0]) || rowAtLine();
        holdPlace(() => {
            while (f.box.children.length > KEEP_MAX) {
                dbg('TRIM-V', f.box.children.length);
                const rows = rowItems(), i = rows.indexOf(keepRow);
                // منشيل من الجهة الأبعد عن الصفحة الحالية
                (i > rows.length - 1 - i ? rows[0] : rows[rows.length - 1]).remove();
            }
        });
    }
    // وقت التمرير ما منبني ولا منضبط أي صفحة (ضبط الصفحة أول مرة بياخد ربع ثانية، وهي عم تتحرك كان يوقّف الحركة بنص الطريق
    // وتتأخر القلبة). الصفحات الجاية بتنبني لما يوقف التمرير (vSettle)
    let vAheadAt = 0;
    function onFlowScroll() {
        if (!flow || root.hidden) return;
        const now = performance.now();
        vLastScroll = now; vLastTop = stage.scrollTop;
        const line = rowAtLine(); noteLine(line);
        if (!hasIntent() && now - noIntentLogAt > 250) { noIntentLogAt = now; dbg('SCROLL-NOINTENT-V', Math.round(vLastTop), 'row', (line || {})._pages?.[0]); }
        // وهي عم تمشي: بس إذا ما ضل أي صف قدّامها (طريق مسدود)، ومو أكتر من مرة كل ١٢٠ جزء من الثانية
        if (now - vAheadAt > 120 && hasIntent()) { vAheadAt = now; ensureAhead(1); pumpFill(); }
        clearTimeout(vIdle); vIdle = setTimeout(vSettle, 160);
    }
    // السطر يلي مغطّي نص الشاشة (أو الأقرب إذا النص وقع بالفراغ بين صفحتين)
    function rowAtLine() {
        const sr = stage.getBoundingClientRect(), mid = sr.top + stage.clientHeight * .45, rows = rowItems();
        const hit = rows.find(r => { const b = r.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; });
        if (hit) return hit;
        return rows.reduce((a, r) => { const b = r.getBoundingClientRect(), d = Math.min(Math.abs(b.top - mid), Math.abs(b.bottom - mid)); return !a || d < a.d ? { r, d } : a; }, null)?.r || null;
    }
    const lastRowPage = () => { const r = flow && flow.box.lastElementChild; return r ? r._pages[r._pages.length - 1] : TOTAL; };
    function vSettle() {
        if (!flow || root.hidden) return;
        if (vBusyMoving()) { clearTimeout(vIdle); vIdle = setTimeout(vSettle, 120); return; }
        const row = rowAtLine();
        let moved = false;
        if (row && row._pages[0] !== shownSpread[0]) {
            const home = rowOf(shownSpread[0]);
            if (!movedByUser(row) && home && revertOk()) { dbg('REVERT-V', row._pages[0], '->', shownSpread[0], 'since-input', Math.round(performance.now() - intentAt)); stage.scrollTo({ top: rowTop(home) }); closeIntent(); return; } // OPUS-PATCH: تحرّك لحالو → رجّعو
            flowPageChanged(row); moved = true;
        }
        updateSnap(); if (hasIntent() || moved) resnap();
        ensureAhead();
        if (stage.scrollTop < stage.clientHeight * .6) growFlow(-1);
        trimFlow();
        pumpFill();
    }
    function flowPageChanged(row) {
        const prev = shownSpread, pages = row._pages;
        dbg('COMMIT-V', pages.join('+'), 'from', prev.join('+'), hasIntent() ? 'intent' : 'NO-INTENT');
        delete st.bm; st.page = pages[0]; save(); updateResume(); closeIntent();
        shownSpread = pages;
        current = { n: pages[0], pages, s: Number(row.firstElementChild.dataset.surah) || QuranData.surahAtPage(pages[0]) };
        paintPager(pages, current.s, true);
        pageListeners.forEach(fn => { try { fn(pages); } catch (e) {} });
        paintPlaying();
        // نزل للصفحة الجاية = خلّص يلي قبلها (تقدّم الورد)
        advanceFrom(prev, pages);
        const next = pages[pages.length - 1] + 1;
        if (st.mode === 'mushaf') Mushaf.prefetch(next + 3); // الصفوف المحجوزة (٣ قدّام) بتنزّل لحالها، وهي الرابعة
    }
    stage.addEventListener('scroll', onFlowScroll, { passive: true });

    // ---------- «يمين ويسار» (شكوى ٣٨: متل «آية») ----------
    // الصفحات لاصقة ببعض بالعرض وبتمشي مع الإصبع وبتوقف عالصفحة (scroll-snap)، مو قلبة بعد ما يخلص السحب.
    // كل خانة = صفحة (أو صفحتين متقابلتين عالشاشة العريضة). منحمّل خانة قبل وخانة بعد، وأكتر شي 7 خانات.
    // الإصدار 43: كل الخانات (604 صفحة، أو 302 صفحتين متقابلتين) بتنبني مرة وحدة وما بتنزاد ولا بتنشال أبدًا؛ بس محتواها بيتعبّى وبيفضى.
    // فيديو الآيفون (11 كانون الأول): فتح عـ236 ومشي لحالو لـ248، وعـ283 لـ295، والصفحة بتعلق بين صفحتين وقت القلب السريع.
    // Safari ما بيتعامل مع زيادة/شيل خانات بشريط يمين-لشمال وعم يمشي متل كروم، فشلنا السبب من أصلو: القائمة ثابتة،
    // والشريط نفسو «شمال-يمين» والخانات بالمقلوب (604 عالشمال و1 عاليمين)، فالصفحة الجاية دايمًا عالشمال متل المصحف بدون تمرير يمين-لشمال
    let hflow = null;
    const H_KEEP = 6; // الخانات المعبّاية حوالين الصفحة يلي عالشاشة؛ الأبعد بتفضى (مكانها بيضل)
    const hItems = () => (hflow ? hflow.items : []); // بترتيب الصفحات (مو ترتيب الشاشة)
    function hItemOf(n) { return (hflow && hflow.byPage.get(n)) || null; }
    // الإصدار 44 (فيديو الآيفون 13 كانون الأول): كل نقلة كانت تنعمل مرتين — فتح عـ275 وصل لـ549، وعـ580 لـ604، والجمعة (+3) وصلت للتغابن (+6).
    // Safari بيرجّع مكان التمرير القديم شوي بعد ما نحرّكو (التمرير عندو بعملية تانية)، فإذا انطلبت نفس النقلة مرتين قبل ما يتحدّث المكان
    // (التأكد بعد فريمين، تغيير القياس، الشريط) كانت «حرّك كذا لقدّام» تنضاف فوق بعضها. هلق منحط المكان نفسو (رقم ثابت) مو «حرّك كذا»،
    // فإذا انطلب مرتين بيضل نفس المكان. مكان الخانة جوّا الشريط ما بيتغيّر مع التمرير (الفرق بينها وبين أول خانة)
    function hLeftOf(it) { const b = hflow && hflow.box, a = b && b.firstElementChild; return a && it ? it.offsetLeft - a.offsetLeft : 0; }
    // وبما إنو Safari ممكن يضل يعطينا المكان القديم شوي بعد ما نحط الصفحة، منتذكّر وين حطّيناها: لحد ما يبيّن هالمكان عالشاشة
    // (أو يلمس المستخدم، أو تمرق ثانية ونص) أي صفحة تانية منقراها منعتبرها قراية قديمة، فما منحفظها ولا منرجّع ولا منفضّي الصفحات حوالينا
    let hGuard = null;
    function hGuarded(at) {
        const g = hGuard; if (!g) return false;
        if (!hflow || !g.it.isConnected || performance.now() > g.until || at === g.it) { hGuard = null; return false; }
        return true;
    }
    const hGuardTo = it => { hGuard = it ? { it, until: performance.now() + 1500 } : null; };
    // الخانة يلي المستخدم عليها: يلي عالشاشة، إلا إذا لسا ما بيّن المكان يلي حطّيناه
    function hHere() { const at = hItemAtLine(); return hGuarded(at) ? hGuard.it : (at || hItemOf(shownSpread[0])); }
    // منحط الخانة عالشاشة والوقوف مطفي، وبعدين منرجّعو (فالمتصفح ما بيتذكّر خانة قديمة)، وبعد فريمين منتأكد إنها هي يلي عالشاشة
    function hPlace(it, why, left = 2) {
        const b = hflow && hflow.box; if (!b || !it || !b.clientWidth) return;
        hGuardTo(it);
        b.style.scrollSnapType = 'none';
        const x = hLeftOf(it);
        if (Math.abs(b.scrollLeft - x) >= 1) b.scrollLeft = x;
        void b.offsetWidth;
        b.style.scrollSnapType = '';
        hVerify(it, why, left);
    }
    function hVerify(it, why, left = 2) {
        const f = hflow, mark = intentAt;
        requestAnimationFrame(() => requestAnimationFrame(() => {
            if (hflow !== f || root.hidden || !it.isConnected || touchBusy() || hDrag || intentAt !== mark) return; // المستخدم لمس: منتركو
            const at = hItemAtLine();
            if (at === it) return;
            dbg('ALIGN-FIX', why, at ? at._pages[0] : '-', '->', it._pages[0]);
            if (left > 0) hPlace(it, why, left - 1);
        }));
    }
    // منحرّك الشريط لتصير الخانة بالضبط عالشاشة (بالفرق بين المكانين، فما بيهمنا اتجاه الصفحة يمين لشمال)
    function hAlign(it, smooth = false) {
        if (!hflow || !it || !hflow.box.clientWidth) return;
        const b = hflow.box, x = hLeftOf(it), d = x - b.scrollLeft; // (الإصدار 44: مكان ثابت، مو «حرّك كذا»، شوف hLeftOf)
        if (Math.abs(d) < 1) return;
        dbg('HALIGN', Math.round(d), smooth ? 'smooth' : 'auto');
        // أكتر من صفحة: «scroll-snap-stop: always» بيوقّف الحركة البرمجية عند أول صفحة (لقيتها مراجعة 9 كانون الأول)، فمنطفّي الوقوف لحظة ونرجّعو
        const here = hItemAtLine();
        if (!here || Math.abs(it._i - here._i) >= 2) {
            hGuardTo(it);
            b.style.scrollSnapType = 'none'; b.scrollLeft = x;
            setTimeout(() => { if (hflow && hflow.box === b) { b.style.scrollSnapType = ''; hVerify(it, 'jump'); } }, 80);
            return;
        }
        hGuardTo(it);
        b.scrollTo({ left: x, behavior: smooth && !reduceMotion.matches ? 'smooth' : 'auto' });
    }
    function fitHItem(it) {
        const cards = [...it.querySelectorAll('.qp:not(.qp-skeleton)')];
        if (cards.length) fitCards(cards, fitWide()); else Mushaf.paintBanners(it);
    }
    // الإصدار 41: نفس «الصفوف المحجوزة» بـ«رأسي» (شوف makeShell): الخانة بتنبني فورًا بلا شبكة وبتتعبّى بمكانها لما تنحمّل صفحتها.
    // هون الخانة دايمًا بنفس قياس الشاشة، فالتعبئة ما بتغيّر أماكن الوقوف أبدًا
    // (الإصدار 43: الخانة الفاضية بلا عناصر؛ شكل «جارٍ التحميل» من الـCSS: .is-empty، فما في شاشة سودا وقت القلب السريع)
    function makeHShell(pages) {
        const it = el('div', 'rd-spread is-pending is-empty' + (pages.length > 1 ? ' is-two' : ''));
        it.dataset.page = pages[0]; it._pages = pages;
        return it;
    }
    // بنحمّل بس حوالين الصفحة يلي عالشاشة: وحدة ورا و٣ قدّام، الأقرب أول
    function hPump() {
        const f = hflow; if (!f || root.hidden) return;
        const items = f.items, at = hHere(); if (!at) return;
        const li = at._i, todo = [];
        for (let i = Math.max(0, li - 1); i <= Math.min(items.length - 1, li + 3); i++) {
            const x = items[i];
            if (!x._ready && !x._loading && !x._failed && !x._nodes && !x._err) todo.push(x);
        }
        todo.sort((a, b) => Math.abs(a._i - li) - Math.abs(b._i - li) || b._i - a._i);
        for (const x of todo) { if (f.loading >= 2) break; hLoad(f, x); }
    }
    // خانة بعيدة: منفضّيها (مكانها وقياسها بيضلّوا متل ما هنّي)
    function hEmpty(x) {
        x._ready = false; x._nodes = null; x._err = false; x._failed = false; x._tries = 0;
        x.replaceChildren(); x.classList.remove('is-failed'); x.classList.add('is-pending', 'is-empty');
    }
    async function hLoad(f, it) {
        it._loading = true; f.loading++;
        try { it._nodes = await loadPages(it._pages); it._err = false; }
        catch (e) { it._nodes = null; it._err = true; }
        it._loading = false; f.loading--;
        if (hflow === f) { hApply(f, it); hPump(); }
    }
    async function hApply(f, it) {
        for (let k = 0; ; k++) {
            while (hflow === f && it.isConnected && !root.hidden && (hBusyMoving() || inputPending())) await sleep(60);
            if (hflow !== f || !it.isConnected || root.hidden || it._ready) return;
            const at = hItemAtLine(); // الإصدار 43: القلبة بتتثبّت قبل أي تعبئة (شوف applyRow)
            if (k > 2 || !at || at._pages[0] === shownSpread[0]) break;
            clearTimeout(hIdle); hSettle();
        }
        // صارت بعيدة عن الشاشة وهي عم تنحمّل (قلب سريع): ما منعبّيها
        const here = hHere();
        if (here && Math.abs(it._i - here._i) > H_KEEP) { it._nodes = null; it._err = false; return; }
        if (it._err) { hFail(f, it); return; }
        const nodes = it._nodes; it._nodes = null;
        if (!nodes) return;
        it.replaceChildren(...nodes);
        it.classList.remove('is-pending', 'is-failed', 'is-empty');
        fitHItem(it);
        it._ready = true;
        hItemReady(it);
    }
    function hItemReady(it) {
        if (it === hItemOf(shownSpread[0])) {
            stage.dataset.mode = it.querySelector('.qp') ? 'mushaf' : 'text';
            current = { n: shownSpread[0], pages: shownSpread, s: Number(it.firstElementChild?.dataset.surah) || QuranData.surahAtPage(shownSpread[0]) };
            paintPager(shownSpread, current.s);
        }
        paintMarks(); paintPlaying();
        if (pendingFlash && it.querySelector(`.ayah[data-k="${pendingFlash}"], .qw[data-k="${pendingFlash}"]`)) {
            const k = pendingFlash; pendingFlash = null; requestAnimationFrame(() => flash(k)); setTimeout(() => flash(k), 120);
        }
    }
    function hFail(f, it) {
        it._failed = true; it.classList.remove('is-pending', 'is-empty'); it.classList.add('is-failed');
        const b = el('button', 'rd-retry', 'تعذر تحميل هالصفحة. اضغط لإعادة المحاولة'); b.type = 'button';
        b.addEventListener('click', () => hRetry(f, it));
        it.replaceChildren(b);
        it._tries = (it._tries || 0) + 1;
        if (it._tries <= 3) setTimeout(() => hRetry(f, it), 3000 * it._tries);
    }
    function hRetry(f, it) {
        if (hflow !== f || !it.isConnected || !it._failed) return;
        it._failed = false; it._err = false; it.classList.remove('is-failed'); it.classList.add('is-pending', 'is-empty');
        it.replaceChildren();
        hPump();
    }
    // (الإصدار 43: كل الخانات موجودة من الأول، فما في «حجز» قدّام ولا زيادة ولا شيل)
    function hEnsure() {}
    function hReach(n) {
        const it = hItemOf(n); if (it) hPump();
        return it;
    }
    // الخانات البعيدة (أكتر من H_KEEP عن يلي عالشاشة) بتفضى بس، ما بتنشال
    function hTrim() {
        const f = hflow; if (!f) return;
        const at = hHere(); if (!at) return;
        for (const x of f.items) {
            if (Math.abs(x._i - at._i) <= H_KEEP || x._loading) continue;
            if (x._ready || x._failed || x._nodes || x._err || x.firstChild) hEmpty(x);
        }
    }
    function renderH() {
        ++token; dbg('RENDER-H', st.page); forgetIntent();
        const pages = spreadOf(st.page);
        shownSpread = pages; current = { n: pages[0], pages, s: QuranData.surahAtPage(pages[0]) };
        pageListeners.forEach(fn => { try { fn(pages); } catch (e) {} });
        paintPager(pages, current.s);
        turnDir = 0;
        const t0 = performance.now();
        const box = el('div', 'rd-hflow'), items = [], byPage = new Map();
        for (let p = 1; p <= TOTAL;) {
            const sp = spreadOf(p), it = makeHShell(sp);
            it._i = items.length; items.push(it); sp.forEach(q => byPage.set(q, it));
            p = sp[sp.length - 1] + 1;
        }
        for (let i = items.length - 1; i >= 0; i--) box.append(items[i]); // 604 عالشمال و1 عاليمين (الشريط «شمال-يمين»)
        box.style.scrollSnapType = 'none'; // الوقوف مطفي لحد ما نحط الصفحة عالشاشة (hPlace)
        stage.replaceChildren(box);
        flow = null;
        stage.dataset.mode = st.mode === 'mushaf' ? 'mushaf' : 'text';
        stage.dataset.flow = 'x'; stage.scrollTop = 0;
        hflow = { box, loading: 0, items, byPage };
        box.addEventListener('scroll', onHScroll, { passive: true });
        stage.dataset.fit = fitWide() ? 'w' : '';
        hPlace(byPage.get(pages[0]), 'open');
        dbg('SLOTS', items.length, Math.round(performance.now() - t0) + 'ms');
        hPump();
        const next = pages[pages.length - 1] + 1;
        if (next <= TOTAL) { if (st.mode === 'mushaf') Mushaf.prefetch(next + 3); else getPage(next + 3).catch(() => {}); }
    }
    // الشريط واقف = ما في إصبع عليه، ومكانو ثابت، وما تحرّك من ١٨٠ جزء من الثانية
    let hLastScroll = 0, hIdle = 0, hLastLeft = 0;
    function hMoving() {
        const now = performance.now(), left = hflow ? hflow.box.scrollLeft : 0;
        if (now - hLastScroll < 180) return true;
        if (Math.abs(left - hLastLeft) > .5) { if (now - hLastScroll < 700) return true; hLastLeft = left; }
        return false;
    }
    const hBusyMoving = () => touchBusy() || hDrag || hMoving();
    async function hSettled(f) {
        while (hflow === f && hBusyMoving()) await new Promise(r => setTimeout(r, 90));
    }
    // (بس لما التمرير يكون واقف) خانات محجوزة قدّام وخانة ورا، ونشيل الزيادة من الطرف الأبعد
    function hGrowNear() {
        if (!hflow) return;
        hTrim();
        hPump();
    }
    // المتصفح بيتذكّر «آخر خانة وقف عندها» وبيرجع لها لما تتغيّر الخانات (شوف resnap بـ«رأسي»): منطفّي الوقوف لحظة ونشغّلو
    function hResnap() {
        const b = hflow && hflow.box;
        if (!b || b.classList.contains('is-drag')) return;
        dbg('RESNAP-H');
        b.style.scrollSnapType = 'none'; void b.offsetWidth; b.style.scrollSnapType = '';
    }
    // الصفحة الحالية بتتغيّر بس لما يوقف السحب (5 كانون الأول: «شريط الصفحات بالأفقي بيقدّم وبيرجع كتير»
    // — كان يتغيّر أول ما تعدّي نص الصفحة، فإذا رجعت الصفحة لمكانها كان يقدّم ويرجع)
    let hAheadAt = 0;
    function onHScroll() {
        if (!hflow || root.hidden) return;
        const now = performance.now();
        hLastScroll = now; hLastLeft = hflow.box.scrollLeft;
        const line = hItemAtLine(); noteLine(line);
        if (!hasIntent() && now - noIntentLogAt > 250) { noIntentLogAt = now; dbg('SCROLL-NOINTENT-H', Math.round(hLastLeft), 'item', (line || {})._pages?.[0]); }
        if (now - hAheadAt > 120 && hasIntent()) { hAheadAt = now; hEnsure(1); hPump(); }
        clearTimeout(hIdle); hIdle = setTimeout(hSettle, 160);
    }
    // الخانة يلي عالشاشة هلق (منتصف المسرح)
    function hItemAtLine() {
        if (!hflow) return null;
        // (الإصدار 43: بحث بالنص بين 604 خانة، لأنو بينطلب مع كل حدث تمرير. الصفحات الأعلى عالشمال)
        const items = hflow.items, br = hflow.box.getBoundingClientRect(), cx = br.left + br.width / 2;
        let lo = 0, hi = items.length - 1;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1, r = items[mid].getBoundingClientRect();
            if (cx < r.left) lo = mid + 1;
            else if (cx >= r.right) hi = mid - 1;
            else return items[mid];
        }
        return null;
    }
    function hSettle() {
        if (!hflow || root.hidden) return;
        if (hBusyMoving()) { clearTimeout(hIdle); hIdle = setTimeout(hSettle, 120); return; }
        const it = hItemAtLine();
        // (الإصدار 44) لسا ما بيّن المكان يلي حطّينا الصفحة فيه: قراية قديمة من Safari، منستنّى شوي ومنرجع نشوف
        if (hGuarded(it)) { dbg('GUARD-H', it ? it._pages[0] : '-', 'want', hGuard.it._pages[0]); clearTimeout(hIdle); hIdle = setTimeout(hSettle, 150); return; }
        let moved = false;
        if (it && it._pages[0] !== shownSpread[0]) {
            const home = hItemOf(shownSpread[0]);
            if (!movedByUser(it) && home && revertOk()) { dbg('REVERT-H', it._pages[0], '->', shownSpread[0], 'since-input', Math.round(performance.now() - intentAt)); hAlign(home); closeIntent(); return; } // OPUS-PATCH: تحرّك لحالو → رجّعو
            hPageChanged(it); moved = true;
        }
        if (hasIntent() || moved) hResnap();
        hGrowNear();
    }
    // اللمس: بنسجّل نزول الإصبع ورفعو (ومعو احتياط إذا ضاع touchend، شوف touchBusy)
    stage.addEventListener('touchstart', () => { hTouching = true; touchAt = performance.now(); }, { passive: true });
    stage.addEventListener('touchmove', () => { touchAt = performance.now(); }, { passive: true });
    stage.addEventListener('touchend', e => { if (!e.touches.length) hTouching = false; }, { passive: true });
    stage.addEventListener('touchcancel', () => { hTouching = false; }, { passive: true });
    function hPageChanged(it) {
        const prev = shownSpread, pages = it._pages;
        dbg('COMMIT-H', pages.join('+'), 'from', prev.join('+'), hasIntent() ? 'intent' : 'NO-INTENT');
        delete st.bm; st.page = pages[0]; save(); updateResume(); closeIntent();
        shownSpread = pages;
        current = { n: pages[0], pages, s: Number(it.firstElementChild?.dataset.surah) || QuranData.surahAtPage(pages[0]) }; // (خانة فاضية: من البيانات)
        paintPager(pages, current.s, true);
        pageListeners.forEach(fn => { try { fn(pages); } catch (e) {} });
        paintPlaying();
        // انتقل للصفحة الجاية = خلّص يلي قبلها (تقدّم الورد)
        advanceFrom(prev, pages);
        const next = pages[pages.length - 1] + 1;
        if (st.mode === 'mushaf') Mushaf.prefetch(next + 3);
    }
    // عاللابتوب: سحب بالماوس متل الإصبع، وعجلة الماوس بتقلّب (إذا الصفحة ما فيها تنزيل)
    let hDrag = null, wheelLock = 0, wheelSum = 0;
    stage.addEventListener('pointerdown', e => {
        if (!hflow || e.pointerType !== 'mouse' || e.button !== 0) return;
        hDrag = { x: e.clientX, x0: e.clientX, moved: false };
    });
    addEventListener('pointermove', e => {
        if (!hDrag || !hflow) return;
        const dx = e.clientX - hDrag.x;
        if (!hDrag.moved && Math.abs(e.clientX - hDrag.x0) < 6) return;
        if (!hDrag.moved) { hDrag.moved = true; hflow.box.classList.add('is-drag'); moved = true; }
        hDrag.x = e.clientX;
        hflow.box.scrollBy({ left: -dx });
    });
    addEventListener('pointerup', () => {
        if (!hDrag) return;
        const d = hDrag; hDrag = null;
        if (!hflow || !d.moved) return;
        hflow.box.classList.remove('is-drag');
        // منوقف عالصفحة يلي صار أغلبها عالشاشة، أو الجاية إذا سحب أكتر من ٦٠ بكسل
        const total = d.x - d.x0, items = hItems(), cur = hItemOf(shownSpread[0]);
        let i = items.indexOf(cur);
        const r = cur.getBoundingClientRect(), br = hflow.box.getBoundingClientRect();
        const off = r.left - br.left;
        if (Math.abs(total) > 60) i += (total > 0 ? 1 : -1) * (Math.sign(off) === Math.sign(total) || !off ? 1 : 0);
        hAlign(items[Math.max(0, Math.min(items.length - 1, i))], true);
        suppressTap = true;
    });
    stage.addEventListener('wheel', e => {
        if (!hflow || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // التاتش باد بالعرض: التمرير العادي
        const it = hItemOf(shownSpread[0]);
        if (it && it.scrollHeight > it.clientHeight + 2) {
            // الصفحة فيها تنزيل: منقلّب بس لما توصل لآخرها/أولها
            const atEnd = it.scrollTop + it.clientHeight >= it.scrollHeight - 2, atTop = it.scrollTop <= 0;
            if (!((e.deltaY > 0 && atEnd) || (e.deltaY < 0 && atTop))) return;
        }
        e.preventDefault();
        if (Date.now() < wheelLock) return;
        wheelSum += e.deltaY;
        if (Math.abs(wheelSum) < 40) return;
        (wheelSum > 0 ? nextPage : prevPage)();
        wheelSum = 0; wheelLock = Date.now() + 420;
    }, { passive: false });

    async function render() {
        if (isScroll()) return renderFlow();
        return renderH();
    }
    // التلاوة (recite.js، الإصدار 36): الآية يلي عم تنقرا بتضوي
    let playingKey = null;
    function paintPlaying() {
        stage.querySelectorAll('.is-playing').forEach(x => x.classList.remove('is-playing'));
        if (!playingKey) return;
        const all = stage.querySelectorAll(`.ayah[data-k="${playingKey}"], .qw[data-k="${playingKey}"]`);
        all.forEach(x => x.classList.add('is-playing'));
        // بالنصي الصفحة بتنزل لحالها للآية إذا كانت برّا الشاشة
        // (الإصدار 42: بس إذا الآية بالصفحة يلي القارئ فيها هلق؛ قبل كان يرجّعو لآية التلاوة وهو عم يقلّب لصفحة تانية)
        const here = st.mode === 'text' && [...all].find(x => { const it = x.closest('.rd-row, .rd-spread'); return it && it._pages && it._pages.includes(shownSpread[0]); });
        if (here) {
            const r = here.getBoundingClientRect(), sr = stage.getBoundingClientRect();
            if (r.top < sr.top + 60 || r.bottom > sr.bottom - 160) { markIntent(); here.scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' }); }
        }
    }
    // الصفحة بتلحق التلاوة بس إذا القارئ لسا عالصفحة يلي كانت فيها الآية قبل (7 كانون الأول: كان يقلّب بإيدو والتلاوة ترجّعو لصفحتها)
    let followPage = 0;
    function playing(key, page) {
        playingKey = key;
        if (root.hidden) { followPage = page || 0; return; }
        const follow = !followPage || shownSpread.includes(followPage) || liveSpread().includes(followPage);
        followPage = page || 0;
        if (page && !shownSpread.includes(page) && follow) goTo(page, false);
        else paintPlaying();
    }
    function afterRender(pages) {
        paintMarks();
        paintPlaying();
        if (pendingFlash) { const k = pendingFlash; pendingFlash = null; requestAnimationFrame(() => flash(k)); setTimeout(() => flash(k), 120); }
        const next = pages[pages.length - 1] + 1;
        if (next <= TOTAL) {
            if (st.mode === 'mushaf') { Mushaf.prefetch(next); if (pages.length > 1) Mushaf.prefetch(next + 1); }
            else getPage(next).catch(() => {});
        }
    }

    // ن٢: العرض النصي بملء الشاشة؛ نفس راس الصفحة وتذييلها، وإطار السورة الزمرّدي، وكل آية بسطرها وبينهن فاصل رفيع
    function textPage(n, ayahs, tj) {
        const page = el('article', 'tp');
        page.dataset.page = n; page.dataset.font = st.font;
        page.classList.toggle('has-tajweed', !!tj);
        const body = el('div', 'tp-body'); body.style.fontSize = st.size + 'px';
        ayahs.forEach((a, i) => {
            if (a.numberInSurah === 1) {
                body.append(Mushaf.surahBanner(a.surah.number));
                if (QuranData.hasBasmalaHeader(a)) body.append(el('p', 'tp-basmala', QuranData.BASMALA));
            }
            const p = el('p', 'tp-a');
            // «۞» عند أول كل ربع حزب (إلا أول المصحف)
            const q = QuranData.quarterAt(a.surah.number, a.numberInSurah);
            if (q > 0) {
                const mk = el('span', 'rd-hizb' + (q % 4 ? '' : ' is-hizb'), '۞');
                const label = q % 4 ? `${['', 'ربع', 'نصف', 'ثلاثة أرباع'][q % 4]} الحزب ${ar(Math.floor(q / 4) + 1)}` : `بداية الحزب ${ar(q / 4 + 1)}`;
                mk.title = label; mk.setAttribute('aria-label', label);
                p.append(mk, document.createTextNode(' '));
            }
            // كل آية في عنصر مستقل ليعمل الضغط المطوّل والتمييز والتجويد
            const sp = el('span', 'ayah'); sp.dataset.k = `${a.surah.number}:${a.numberInSurah}`; sp.dataset.i = i;
            const t = el('span', 'ayah-text');
            const row = tj && tj[i];
            if (row && row.n === a.numberInSurah && row.s === a.surah.number) t.innerHTML = Tajweed.ayahHtml(row, a);
            else t.textContent = QuranData.verseText(a);
            // علامة نهاية الآية متل المصحف «۝» والرقم جوّاها، بمسافة ما بتنكسر حتى ما تنفصل عن آخر كلمة
            const num = el('span', 'ayah-num', QuranData.endMark(a.numberInSurah)); num.setAttribute('aria-label', 'الآية ' + ar(a.numberInSurah));
            sp.append(t, document.createTextNode(' '), num);
            p.append(sp);
            body.append(p);
        });
        page.append(Mushaf.pageTop(n, ayahs[0].surah.number), body, Mushaf.pageFoot(n));
        return page;
    }

    let advanceHook = null;
    // تقدّم الورد: كل صفحة قرأها قبل ما يقلّب للي بعدها. إذا قلبتين لحقوا بعض قبل ما تستقر الأولى (قلب سريع أو جوال بطيء) الصفحة بالنص ما كانت
    // بتنحسب أبدًا والورد بيضل واقف عندها («أكمل وردك» بيرجّعك لها). فبنحسب لحد صفحتين فاتوا (مو التمرير البعيد، هاد مو قراية)
    function advanceFrom(prev, pages) {
        if (!advanceHook) return;
        const to = pages[0], last = prev[prev.length - 1];
        if (to <= last || to - last > 3) return;
        for (let p = prev[0]; p < to; p++) advanceHook(p);
    }
    function goTo(n, sequential = false, flashKey = null) {
        const prev = shownSpread; markIntent(); delete st.bm; // OPUS-PATCH (وانتقل بإيدو = علامتو الجديدة)
        n = Math.max(1, Math.min(TOTAL, parseInt(n, 10) || 1));
        turnDir = Math.sign(n - st.page);
        pendingFlash = flashKey;
        // «رأسي»: إذا الصفحة قريبة منمرّر لعندها (والتقدّم بينحسب من التمرير نفسو). مو موجودة بالمحجوز؟ منحجزها (reachRow)،
        // ومنعيد رسم المصحف بس للانتقال البعيد. («الصفحة المعروضة» = يلي على الشاشة هلق، مو آخر صفحة انحفظت)
        const shown = flow || hflow ? liveSpread() : prev;
        if (flow && !(current && shown.includes(n))) {
            const row = rowOf(n) || reachRow(n);
            if (row) {
                turnDir = 0; pendingFlash = flashKey && !row._ready ? flashKey : null; // الصفحة لسا بتنحمّل: الإضاءة لما تجهز (rowReady)
                // «قريبة» = بعيدة عن الصفحة يلي عالشاشة هلق (مو آخر صفحة انحفظت) بسطر واحد بس، فالقلبات المتتالية السريعة بتضل ناعمة
                const rows = rowItems(), at = rowAtLine(), near = !!at && Math.abs(rows.indexOf(row) - rows.indexOf(at)) <= 1;
                stage.scrollTo({ top: rowTop(row), behavior: reduceMotion.matches || !near ? 'auto' : 'smooth' });
                if (flashKey && row._ready) setTimeout(() => flash(flashKey), 350);
                return;
            }
        }
        // «يمين ويسار»: إذا محمّلة منسحب الشريط لعندها (والتقدّم بينحسب من السحب نفسو)
        if (hflow && !(current && shown.includes(n))) {
            const it = hItemOf(n) || hReach(n);
            if (it) {
                turnDir = 0; pendingFlash = flashKey && !it._ready ? flashKey : null;
                const items = hItems(), at = hItemAtLine();
                hAlign(it, !!at && Math.abs(items.indexOf(it) - items.indexOf(at)) <= 1);
                if (flashKey && it._ready) setTimeout(() => flash(flashKey), 350);
                return;
            }
        }
        // الصفحة المطلوبة معروضة أصلًا (صفحة أو ضمن الصفحتين): منضوّي الآية بس
        if (current && shown.includes(n)) {
            const rr = flow ? rowOf(n) : hflow ? hItemOf(n) : null;
            if (!flow && !hflow) { st.page = n; save(); }
            turnDir = 0; pendingFlash = flashKey && rr && !rr._ready ? flashKey : null;
            if (flashKey && !pendingFlash) flash(flashKey);
            return;
        }
        st.page = n; save(); render(); updateResume();
        // تقدّم الورد: كل صفحة قرأها قبل ما يقلّب للي بعدها
        if (sequential && advanceHook && n === prev[prev.length - 1] + 1) prev.forEach(p => advanceHook(p));
    }
    // التالي/السابق: صفحة، أو صفحتين بالمصحف المفتوح
    // (الإصدار 44) بـ«أفقي» منعدّ من الصفحة يلي عالشاشة (أو يلي لسا حاطّينها، hHere)، مو من آخر صفحة تثبّتت: إذا Safari أخّر التثبيت
    // كانت «الصفحة يلي قبل» تنحسب من صفحة قديمة فتنحفظ صفحة غلط
    const flipBase = () => (hflow ? liveSpread() : shownSpread);
    const nextPage = () => { const b = flipBase(), n = b[b.length - 1] + 1; if (n <= TOTAL) goTo(n, true); };
    const prevPage = () => { const n = flipBase()[0] - 1; if (n >= 1) goTo(n); };
    // الإصدار 28: هالسطر برّا المصحف (بصفحة القرآن)، فرقمو بالإنجليزي متل باقي التطبيق
    function updateResume() { const r = $('reader-resume'); if (r) r.textContent = 'من صفحة ' + st.page.toLocaleString('ar-EG-u-nu-latn'); }

    // ---------- ش٢: «شريط الصفحات» تحت بعرض الشاشة ----------
    // الصفحات: كل صفحات المصحف شرائح صغيرة، بتسحبها وبتوقف عالصفحة يلي بالنص · شريط التمرير · الفواصل: آياتك المعلَّمة
    const pager = $('rd-pager'), pagerBody = $('rd-pager-body');
    const SURAH_STARTS = new Set(QuranData.SURAH_START_PAGES);
    let strip = null, rangeBusy = false;
    const PAGER_NAMES = { pages: 'الصفحات', slide: 'شريط التمرير', marks: 'الفواصل' };
    const whereText = (n, s) => `${surahName(s || QuranData.surahAtPage(n))} · الجزء ${ar(QuranData.juzOfPage(n))}`;
    function paintLabel(pages, s) {
        $('rd-page-no').textContent = 'صفحة ' + pages.map(ar).join('–');
        $('rd-where').textContent = whereText(pages[0], s);
    }
    // glide: الشريط بينزلق للصفحة الجديدة (بدل ما ينط) لما نكون عم نقلّب
    function paintPager(pages, s, glide = false) {
        paintLabel(pages, s);
        if (strip) {
            strip.querySelectorAll('.pg-tile.on').forEach(t => t.classList.remove('on'));
            pages.forEach(p => strip.children[p - 1]?.classList.add('on'));
            // أثناء ما المستخدم ماسك الشريط ومحرّكو بإيدو منتركو بحالو
            if (!(sg && sg.mode === 'scrub')) { strip.querySelector('.pg-tile.is-c')?.classList.remove('is-c'); centerTile(pages[0], glide && !root.classList.contains('chrome-hidden')); }
        }
        const range = pagerBody.querySelector('.pg-range');
        if (range && !rangeBusy) range.value = pages[0];
    }
    // الشريحة يلي بالنص: بنحسبها من مكان أول شريحتين (كلهن بنفس العرض)، أخف من elementFromPoint
    // الإصدار 38 (متل «آية»): بالتقليب «لتحت» الشريط بيصير عمود عاليمين، الصفحة 1 فوق
    const vertical = () => isScroll() && st.pager === 'pages';
    function centeredPage() {
        const a = strip.children[0].getBoundingClientRect(), b = strip.children[1].getBoundingClientRect();
        const r = strip.getBoundingClientRect();
        if (vertical()) {
            const pitch = b.top - a.top; if (!pitch) return 0;
            const cy = r.top + r.height / 2;
            return Math.max(1, Math.min(TOTAL, 1 + Math.round((cy - (a.top + a.height / 2)) / pitch)));
        }
        const pitch = a.left - b.left; if (!pitch) return 0;
        const cx = r.left + r.width / 2;
        return Math.max(1, Math.min(TOTAL, 1 + Math.round((a.left + a.width / 2 - cx) / pitch)));
    }
    function centerTile(p, smooth = false) {
        const t = strip && strip.children[p - 1]; if (!t || root.hidden) return;
        const r = strip.getBoundingClientRect(), tr = t.getBoundingClientRect();
        const v = vertical();
        const delta = v ? (tr.top + tr.height / 2) - (r.top + r.height / 2) : (tr.left + tr.width / 2) - (r.left + r.width / 2);
        if (Math.abs(delta) < 1) return;
        const glide = smooth && Math.abs(delta) < 400 && !reduceMotion.matches;
        // الشريط ما بيتمرّر بالإصبع لحالو (شوف stripGesture)، فتحريكو من هون ما بيعمل شي غير إنو يتبع الصفحة
        // (الإصدار 44: منحط المكان نفسو مو «حرّك كذا»، متل hLeftOf: عالآيفون الطلب المكرّر كان يضاعف المسافة، 275 بيّن 549)
        const to = (v ? strip.scrollTop : strip.scrollLeft) + delta, behavior = glide ? 'smooth' : 'auto';
        strip.scrollTo(v ? { top: to, behavior } : { left: to, behavior });
    }
    // السحب عالشريط، بثلاث حركات واضحة (7 كانون الأول: السحبة يلي بتبلّش عالشريط كانت تمرّره هو وتنقل المصحف 5 صفحات لحالو):
    //   ضغطة عالشريحة = انتقال لصفحتها · سحبة سريعة = قلب صفحة (متل السحب عالمصحف بالضبط، فما بيخطف الشريط سحبتك)
    //   ضغط مطوّل (لحظة) ثم سحب = «تمرير الصفحات»: الشريط بيمشي مع إصبعك والرقم بيتبعو، وبترفع إصبعك بتروح لصفحتو
    const HOLD_MS = 230;
    let sg = null; // الحركة الجارية عالشريط: { id, x, y, mode: 'wait' | 'swipe' | 'scrub', s0, v, timer }
    function stripGesture(node) {
        node.addEventListener('pointerdown', e => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            Immersive.show(root);
            if (sg) clearTimeout(sg.timer);
            const v = vertical();
            sg = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: 'wait', v, s0: v ? node.scrollTop : node.scrollLeft };
            sg.timer = setTimeout(() => { if (sg && sg.mode === 'wait') { sg.mode = 'scrub'; node.classList.add('is-scrub'); Haptic.buzz('tap'); } }, HOLD_MS);
            try { node.setPointerCapture(e.pointerId); } catch (err) {}
        });
        node.addEventListener('pointermove', e => {
            if (!sg || e.pointerId !== sg.id) return;
            const dx = e.clientX - sg.x, dy = e.clientY - sg.y;
            if (sg.mode === 'wait' && Math.hypot(dx, dy) > 12) { clearTimeout(sg.timer); sg.mode = 'swipe'; }
            if (sg.mode !== 'scrub') return;
            Immersive.show(root);
            const target = sg.s0 - (sg.v ? dy : dx);
            if (sg.v) node.scrollTop = target; else node.scrollLeft = target;
            const p = centeredPage(); if (!p) return;
            node.querySelector('.pg-tile.is-c')?.classList.remove('is-c');
            node.children[p - 1].classList.add('is-c');
            paintLabel([p]);
        });
        const end = e => {
            if (!sg || e.pointerId !== sg.id) return;
            const g = sg; sg = null; clearTimeout(g.timer);
            node.classList.remove('is-scrub');
            try { node.releasePointerCapture(g.id); } catch (err) {}
            const dx = e.clientX - g.x, dy = e.clientY - g.y;
            if (e.type === 'pointercancel') { node.querySelector('.pg-tile.is-c')?.classList.remove('is-c'); paintPager(shownSpread, current && current.s); return; }
            if (g.mode === 'scrub') {
                const p = centeredPage();
                node.querySelector('.pg-tile.is-c')?.classList.remove('is-c');
                if (p && !shownSpread.includes(p)) goTo(p, false); else paintPager(shownSpread, current && current.s);
            } else if (g.mode === 'swipe') {
                // نفس اتجاه السحب عالمصحف: «لتحت» الإصبع لفوق = التالية، و«يمين ويسار» الإصبع لليمين = التالية
                const d = g.v ? dy : dx;
                if (Math.abs(d) >= 30) { const dir = g.v ? (d < 0 ? 1 : -1) : (d > 0 ? 1 : -1); (dir > 0 ? nextPage : prevPage)(); }
            } else {
                const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.pg-tile');
                const p = t ? [...node.children].indexOf(t) + 1 : 0;
                if (p && !shownSpread.includes(p)) goTo(p, false);
            }
        };
        node.addEventListener('pointerup', end);
        node.addEventListener('pointercancel', end);
        // عجلة الماوس عالشريط: صفحة صفحة (متل عجلة المصحف)
        node.addEventListener('wheel', e => {
            e.preventDefault();
            if (Date.now() < wheelLock) return;
            wheelLock = Date.now() + 260;
            (e.deltaY > 0 ? nextPage : prevPage)();
        }, { passive: false });
    }
    function marksNode() {
        const list = AyahStore.list();
        if (!list.length) return el('p', 'pg-empty', 'ما في فواصل بعد. اضغط مطوّلًا على أي آية وحطّ علامة، بتطلع هون.');
        const box = el('div', 'pg-marks');
        list.slice(0, 40).forEach(e => {
            const [s, a] = e.key.split(':').map(Number);
            const p = e.p || QuranData.surahStartPage(s);
            const b = el('button', 'pg-mark'); b.type = 'button';
            const kind = e.kinds.includes('bookmark') ? 'k-bm' : e.kinds.includes('note') ? 'k-note' : 'hl-' + AyahStore.color(e.key);
            b.append(el('i', kind), `${surahName(s)} ${ar(a)}، ص${ar(p)}`); // «·» جنب الرقم بيبيّن متل الصفر
            b.addEventListener('click', () => goTo(p, false, e.key));
            box.append(b);
        });
        return box;
    }
    function buildPager() {
        pager.dataset.style = st.pager;
        strip = null;
        let node;
        if (st.pager === 'pages') {
            node = strip = el('div', 'pg-strip');
            strip.setAttribute('aria-hidden', 'true'); // للوحة المفاتيح والقارئ: الأسهم و«الانتقال»
            const frag = document.createDocumentFragment();
            // كل صفحة: ورقة صغيرة ورقمها تحتها (متل «آية»)
            for (let p = 1; p <= TOTAL; p++) { const t = el('span', 'pg-tile' + (SURAH_STARTS.has(p) ? ' is-surah' : '')); t.append(el('i'), el('b', '', ar(p))); frag.append(t); }
            strip.append(frag);
            stripGesture(strip);
        } else if (st.pager === 'slide') {
            node = el('div', 'pg-slide');
            const range = el('input', 'pg-range');
            Object.assign(range, { type: 'range', min: 1, max: TOTAL, step: 1, value: st.page });
            range.dir = 'rtl'; range.setAttribute('aria-label', 'رقم الصفحة');
            // وهو ماسك الإبهام ما منحرّكو من تحت إيدو (التمرير ممكن يغيّر الصفحة وقتها)
            range.addEventListener('pointerdown', () => { rangeBusy = true; });
            ['pointerup', 'pointercancel'].forEach(t => range.addEventListener(t, () => { rangeBusy = false; }));
            range.addEventListener('input', () => { Immersive.show(root); paintLabel([Number(range.value)]); });
            range.addEventListener('change', () => { rangeBusy = false; goTo(Number(range.value), false); });
            node.append(range);
        } else node = marksNode();
        sg = null; rangeBusy = false;
        pagerBody.replaceChildren(node);
        paintPager(shownSpread, current && current.s);
    }
    function setPager(style) { st.pager = style; save(); applyTheme(); buildPager(); }
    // اختيار نمط الشريط (بالضغط المطوّل عليه)
    function pagerMenu() {
        const v = el('div', 'pg-menu');
        const grid = el('div', 'pg-menu-grid');
        Object.entries(PAGER_NAMES).forEach(([k, name]) => {
            const b = el('button', 'pg-opt'); b.type = 'button';
            b.setAttribute('aria-pressed', String(st.pager === k));
            const th = el('span', 'pg-thumb is-' + k); th.setAttribute('aria-hidden', 'true');
            th.innerHTML = k === 'slide' ? '<i></i>' : '<i></i><i class="c"></i><i></i>';
            b.append(th, name);
            b.addEventListener('click', () => { setPager(k); QSheet.close(); });
            grid.append(b);
        });
        v.append(grid, el('p', 'pg-menu-hint', 'لتغيّر النمط بسرعة: اضغط مطوّلًا على رقم الصفحة. وموجود كمان بـ«تنسيق المصحف».'), el('p', 'pg-menu-hint', 'بنمط «الصفحات»: ضغطة عالشريحة بتروح لصفحتها، وللتنقّل السريع اضغط عالشريط لحظة وبعدين اسحب.'));
        QSheet.open('نمط شريط الصفحات', v);
    }
    // الضغط المطوّل لتغيير نمط الشريط: عالرقم («صفحة ١٠٠ ⌄») وعالفراغ، مو عالشريط نفسو (الضغط المطوّل عليه صار «تمرير الصفحات»)
    let pgPress = 0, pgStart = null, pgLong = false;
    const pgCancel = () => { clearTimeout(pgPress); pgStart = null; };
    pager.addEventListener('pointerdown', e => {
        Immersive.show(root);
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.target.closest('.pg-range, .pg-strip')) return;
        pgStart = { x: e.clientX, y: e.clientY }; pgLong = false;
        clearTimeout(pgPress);
        pgPress = setTimeout(() => { pgStart = null; pgLong = true; try { navigator.vibrate?.(12); } catch (err) {} pagerMenu(); }, 550);
    });
    pager.addEventListener('pointermove', e => { if (pgStart && Math.hypot(e.clientX - pgStart.x, e.clientY - pgStart.y) > 8) pgCancel(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => pager.addEventListener(t, pgCancel));
    pager.addEventListener('scroll', pgCancel, true);
    pager.addEventListener('contextmenu', e => { e.preventDefault(); if (e.target.closest('.pg-strip')) return; pgCancel(); pagerMenu(); });

    // ملء الشاشة دون شريط التنقل؛ الأدوات تختفي بعد لحظات وتظهر بضغطة على الصفحة
    async function enter() {
        if (!root.hidden) return;
        root.hidden = false; document.body.classList.add('reader-open');
        Immersive.enter(root, { onClose: close, hideAfter: 2500 });
        KeepAwake.on('reader'); // الشاشة ما بتطفي وقت القراءة
        // (الإصدار 44) الشريط بيتبني عالصفحة يلي رح تنفتح، مو عالصفحة يلي سكّرنا عليها آخر مرة (كان يتحرك مرتين ورا بعض)
        turnDir = 0; applyTheme(); shownSpread = spreadOf(st.page); buildPager(); render();
        // الساعة براس الصفحة
        clearInterval(clockTimer); clockTimer = setInterval(() => Mushaf.tickClocks(stage), 30 * 1000);
        try { if (window.matchMedia('(min-width: 701px)').matches && document.documentElement.requestFullscreen) { await document.documentElement.requestFullscreen(); usedFs = true; } } catch (e) { usedFs = false; }
    }
    // الصفحة يلي عالشاشة هلق هي يلي بتنحفظ — حتى لو سكّرت أو طلعت من التطبيق وهي لسا عم تقلب (قبل كان المؤقّت يشتغل بعد التسكير
    // على مسرح مخفي فيختار أول صفحة محمّلة ويحفظها، فالمصحف يرجع لصفحة غلط: شكوى «الذاكرة ما بترجعني محل سكّرت»)
    function syncPage() {
        if (root.hidden) return;
        // OPUS-PATCH: ما منحفظ مكان وصلو المصحف لحالو. (الإصدار 43: «لحالو» = الصفحة تغيّرت عالشاشة بلا لمس، مو «مرق وقت من آخر لمسة»:
        // قلّب بسرعة وسكّر والجوال لسا عم يعبّي الصفحات = مكانو هو يلي بينحفظ)
        const it = flow ? rowAtLine() : hflow ? hItemAtLine() : null;
        if (hflow && hGuarded(it)) dbg('SYNC-GUARD', it ? it._pages[0] : '-', 'kept', shownSpread[0]);
        else if (it && it._pages[0] !== shownSpread[0]) {
            if (movedByUser(it)) (flow ? flowPageChanged : hPageChanged)(it);
            else dbg('SYNC-SKIP', it._pages[0], 'kept', shownSpread[0]);
        }
        save();
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) syncPage(); });
    addEventListener('pagehide', syncPage);
    function close(fromPop = false) {
        if (root.hidden) return;
        syncPage();
        // فتحناه على صفحة معيّنة (الورد، الكهف، البحث…) وسكّر بلا ما يقلّب ولا صفحة؟ منرجّع علامتو القديمة («افتح المصحف» بيرجعو لمكانو)
        if (st.bm) { dbg('BOOKMARK-BACK', st.page, '->', st.bm); st.page = st.bm; delete st.bm; save(); updateResume(); }
        clearTimeout(vIdle); clearTimeout(hIdle); clearTimeout(fitTimer);
        QSheet.close();
        root.hidden = true; document.body.classList.remove('reader-open');
        clearInterval(clockTimer);
        KeepAwake.off('reader');
        Immersive.exit(root, fromPop === true);
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        usedFs = false;
    }

    // ---------- «الانتقال» (السور، الأجزاء، الأحزاب وأرباعها، ورقم الصفحة) — كله من بيانات محلية بلا نت ----------
    const GT_KEY = 'mudhakkir-reader-goto';
    const toLatin = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    function gotoView() {
        const v = el('div', 'rd-goto-view');
        const form = el('form', 'gt-page');
        const input = el('input'); input.id = 'gt-page-in'; input.type = 'text'; input.inputMode = 'numeric'; input.placeholder = '١ – ٦٠٤'; input.setAttribute('aria-label', 'رقم الصفحة');
        const lab = el('label', '', 'رقم الصفحة'); lab.htmlFor = 'gt-page-in';
        const go = el('button', 'primary-button', 'انتقال'); go.type = 'submit';
        form.append(lab, input, go);
        form.addEventListener('submit', e => {
            e.preventDefault();
            const p = parseInt(toLatin(input.value), 10);
            if (p >= 1 && p <= TOTAL) { QSheet.close(); goTo(p); } else Toast.show('اكتب رقم صفحة من ١ إلى ٦٠٤');
        });
        const tabs = el('div', 'segmented gt-tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'نوع الفهرس');
        const list = el('div', 'gt-list');
        let tab = 'surah';
        try { tab = localStorage.getItem(GT_KEY) || 'surah'; } catch (e) {}
        const curSurah = (current && current.s) || QuranData.surahAtPage(st.page);
        const curJuz = QuranData.juzOfPage(st.page), curHizb = QuranData.hizbOfPage(st.page);
        const row = (n, title, sub, p, k, on) => `<button type="button" class="gt-row${on ? ' is-on' : ''}" data-p="${p}" data-k="${k}"${on ? ' aria-current="true"' : ''}><span class="gt-n">${ar(n)}</span><span class="gt-t"><b>${title}</b><small>${sub}</small></span></button>`;
        const Q = QuranData.QUARTERS;
        function paint() {
            tabs.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.gt === tab));
            if (tab === 'surah') list.innerHTML = QuranData.SURAH_START_PAGES.map((p, i) => row(i + 1, surahName(i + 1), `صفحة ${ar(p)}`, p, `${i + 1}:1`, i + 1 === curSurah)).join('');
            else if (tab === 'juz') list.innerHTML = Array.from({ length: 30 }, (_, j) => { const q = Q[j * 8]; return row(j + 1, `الجزء ${ar(j + 1)}`, `${surahName(q[0])} ${ar(q[1])} · صفحة ${ar(q[2])}`, q[2], `${q[0]}:${q[1]}`, j + 1 === curJuz); }).join('');
            else list.innerHTML = Array.from({ length: 60 }, (_, h) => {
                const q = Q[h * 4];
                const parts = [1, 2, 3].map(x => { const r = Q[h * 4 + x]; return `<button type="button" class="gt-q" data-p="${r[2]}" data-k="${r[0]}:${r[1]}" aria-label="${['', 'ربع', 'نصف', 'ثلاثة أرباع'][x]} الحزب ${ar(h + 1)}: ${surahName(r[0])} ${ar(r[1])}">${['', '¼', '½', '¾'][x]}</button>`; }).join('');
                return `<div class="gt-hizb">${row(h + 1, `الحزب ${ar(h + 1)}`, `${surahName(q[0])} ${ar(q[1])} · صفحة ${ar(q[2])}`, q[2], `${q[0]}:${q[1]}`, h + 1 === curHizb)}<div class="gt-qs">${parts}</div></div>`;
            }).join('');
        }
        [['surah', 'السور'], ['juz', 'الأجزاء'], ['hizb', 'الأحزاب']].forEach(([k, t]) => { const b = el('button', '', t); b.type = 'button'; b.dataset.gt = k; tabs.append(b); });
        tabs.addEventListener('click', e => {
            const b = e.target.closest('[data-gt]'); if (!b) return;
            tab = b.dataset.gt; try { localStorage.setItem(GT_KEY, tab); } catch (err) {}
            paint(); list.querySelector('.is-on')?.scrollIntoView({ block: 'center' });
        });
        list.addEventListener('click', e => {
            const b = e.target.closest('[data-p]'); if (!b) return;
            QSheet.close();
            // الإضاءة على أول آية بالربع (أول السورة واضح لحاله)
            goTo(Number(b.dataset.p), false, !/:1$/.test(b.dataset.k) ? b.dataset.k : null);
        });
        paint();
        v.append(form, tabs, list);
        return v;
    }
    function openGoto() {
        const v = gotoView();
        QSheet.open('الانتقال في المصحف', v, { onShow: () => v.querySelector('.is-on')?.scrollIntoView({ block: 'center' }) });
    }

    // ---------- أدوات الآية: ضغط مطوّل (أو زر الفأرة الأيمن) ----------
    // بالنصي الآية عنصر واحد، وبمصحف المدينة كلماتها موزّعة على السطور (كلها عليها data-k)
    async function openAyah(sp) {
        const k = sp.dataset.k; if (!k) return;
        const [s, a] = k.split(':').map(Number);
        const page = Number(sp.closest('[data-page]')?.dataset.page) || st.page;
        const group = stage.querySelectorAll(`.ayah[data-k="${k}"], .qw[data-k="${k}"]`);
        group.forEach(x => x.classList.add('is-selected'));
        try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
        Immersive.show(root);
        // نص الآية (للنسخ والمشاركة) من بيانات المصحف النصية — محفوظة غالبًا
        let text = '';
        try { const ay = (await getPage(page)).find(x => x.surah.number === s && x.numberInSurah === a); if (ay) text = QuranData.verseText(ay); } catch (e) {}
        AyahSheet.open({ s, a, page, text }, {
            onChange: () => { paintMarks(); if (st.pager === 'marks') buildPager(); },
            onClose: () => group.forEach(x => x.classList.remove('is-selected'))
        });
    }
    let lpTimer = 0, lpStart = null;
    const cancelPress = () => { clearTimeout(lpTimer); lpStart = null; };
    stage.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const sp = e.target.closest('.ayah, .qw'); if (!sp) return;
        lpStart = { x: e.clientX, y: e.clientY };
        clearTimeout(lpTimer);
        lpTimer = setTimeout(() => { lpStart = null; suppressTap = true; moved = true; openAyah(sp); }, 480);
    });
    stage.addEventListener('pointermove', e => { if (lpStart && Math.hypot(e.clientX - lpStart.x, e.clientY - lpStart.y) > 10) cancelPress(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => stage.addEventListener(t, cancelPress));
    stage.addEventListener('scroll', cancelPress, { passive: true });
    stage.addEventListener('contextmenu', e => {
        const sp = e.target.closest('.ayah, .qw'); if (!sp) return;
        e.preventDefault(); cancelPress(); suppressTap = true; openAyah(sp);
    });

    // ---------- الأزرار ولوحة «تنسيق المصحف» ----------
    $('reader-enter')?.addEventListener('click', enter);
    $('reader-close')?.addEventListener('click', () => close());
    $('rd-goto')?.addEventListener('click', () => { if (pgLong) { pgLong = false; return; } openGoto(); }); // بعد الضغط المطوّل (قائمة النمط) ما منفتح «الانتقال»
    $('rd-listen-btn')?.addEventListener('click', () => { if (typeof Recite !== 'undefined') Recite.toggle(); });
    $('rd-layout-btn')?.addEventListener('click', () => { applyTheme(); QSheet.open('تنسيق المصحف', $('rd-layout')); });
    $('rd-marks-btn')?.addEventListener('click', () => QSheet.open('العلامات والملاحظات', QuranMarks.view((p, k) => goTo(p, false, k))));
    $('rd-search-btn')?.addEventListener('click', () => QSheet.open('البحث في القرآن', QuranSearch.view((p, k) => goTo(p, false, k))));
    document.querySelectorAll('#reader-mode [data-mode]').forEach(b => b.addEventListener('click', () => { st.mode = b.dataset.mode; save(); applyTheme(); if (!root.hidden) render(); }));
    document.querySelectorAll('#reader-spread [data-spread]').forEach(b => b.addEventListener('click', () => { st.spread = b.dataset.spread; save(); applyTheme(); if (!root.hidden) render(); }));
    document.querySelectorAll('#reader-pager [data-pager]').forEach(b => b.addEventListener('click', () => setPager(b.dataset.pager)));
    document.querySelectorAll('#reader-flow [data-flow]').forEach(b => b.addEventListener('click', () => { if (st.flow === b.dataset.flow) return; st.flow = b.dataset.flow; save(); applyTheme(); buildPager(); if (!root.hidden) render(); }));
    document.querySelectorAll('#reader-font [data-font]').forEach(b => b.addEventListener('click', () => {
        st.font = b.dataset.font; save(); applyTheme();
        stage.querySelectorAll('.tp').forEach(p => { p.dataset.font = st.font; });
    }));
    // تغيير حجم الشاشة: «تلقائي» ممكن يتحول بين صفحة وصفحتين، وإلا منعيد ضبط الحجم بس
    addEventListener('resize', () => {
        if (root.hidden) return;
        clearTimeout(fitTimer);
        fitTimer = setTimeout(() => { if (spreadOf(st.page).length !== shownSpread.length) render(); else { refit(); paintPager(shownSpread, current && current.s); } }, 160);
    });
    // (الإصدار 41) بـ«رأسي» و«أفقي» كل صفحة بتنضبط بعد ما ينحمّل خطها (Mushaf.page بيستنّاه)، فما منعيد ضبط الصفحات كلها كل ما نزل خط صفحة جديدة:
    // كان بيعلّق الجوال ويكتب مكان التمرير وهو عم يمشي فيوقّفو ويرجّعك لورا
    document.fonts?.addEventListener?.('loadingdone', () => { if (st.mode === 'mushaf' && !flow && !hflow) refitSoon(0); });
    $('rd-tajweed')?.addEventListener('change', e => { st.tajweed = e.target.checked; save(); paintPreview(); if (st.mode === 'text' && !root.hidden) render(); });
    $('rd-tajweed-legend-btn')?.addEventListener('click', e => {
        const lg = $('rd-tajweed-legend');
        if (!lg.childElementCount) lg.append(Tajweed.legendNode());
        lg.hidden = !lg.hidden;
        e.currentTarget.setAttribute('aria-expanded', String(!lg.hidden));
    });
    // «نسخ تقرير المشكلة»: بيجمع المعلومات التقنية + السجل الصغير بنص واحد، والمستخدم هو يلي بيبعتو (ما بيطلع شي لحالو)
    $('rd-copy-report')?.addEventListener('click', async () => {
        const rows = [
            'مُذكّر — تقرير المصحف',
            'build ' + (typeof APP_BUILD !== 'undefined' ? APP_BUILD : '?') + ' | ' + (matchMedia('(display-mode: standalone)').matches ? 'PWA' : 'متصفح') + ' | ' + innerWidth + 'x' + innerHeight + ' @' + (devicePixelRatio || 1),
            'flow=' + st.flow + ' mode=' + st.mode + ' pager=' + st.pager + ' spread=' + st.spread + ' page=' + st.page + ' shown=' + shownSpread.join('+') + (st.bm ? ' bm=' + st.bm : ''),
            (() => { try { const s = Wird.snapshot(), i = Wird.info(); return 'wird: mode=' + i.mode + ' from=' + s.from + ' to=' + s.to + ' done=' + s.done + ' progress=' + i.hasProgress + ' complete=' + i.complete; } catch (e) { return 'wird: ?'; } })(),
            (() => { try { if (!hflow) return 'hflow: -'; const b = hflow.box; return 'hflow: slots=' + b.children.length + '/' + hflow.items.length + ' left=' + Math.round(b.scrollLeft) + '/' + (b.scrollWidth - b.clientWidth) + ' w=' + b.clientWidth + ' snap=' + getComputedStyle(b).scrollSnapType + ' dir=' + getComputedStyle(b).direction + ' line=' + (hItemAtLine()?._pages[0] ?? '-') + ' filled=' + hflow.items.filter(x => x._ready).length; } catch (e) { return 'hflow: ?'; } })(),
            navigator.userAgent,
            '---', ...DBG.slice(-200)
        ].join('\n');
        try { await navigator.clipboard.writeText(rows); Toast.show('تم نسخ التقرير، الصقه وابعته لنا'); }
        catch (e) { const ta = el('textarea'); ta.value = rows; document.body.append(ta); ta.select(); try { document.execCommand('copy'); Toast.show('تم نسخ التقرير، الصقه وابعته لنا'); } catch (e2) {} ta.remove(); }
    });
    document.querySelectorAll('[data-rt]').forEach(b => b.addEventListener('click', () => { st.theme = b.dataset.rt; save(); applyTheme(); }));
    document.querySelectorAll('#reader-warm [data-warm]').forEach(b => b.addEventListener('click', () => { st.warm = b.dataset.warm; save(); applyTheme(); }));
    // «بالليل»: منراجع كل ١٠ دقايق إذا صار ليل أو طلع الفجر
    setInterval(() => { if (!root.hidden && st.warm === 'auto') applyTheme(); }, 10 * 60 * 1000);
    document.querySelectorAll('#reader-size [data-d]').forEach(b => b.addEventListener('click', () => setSize(st.size + Number(b.dataset.d))));
    // تكبير/تصغير الخط بإصبعين في العرض النصي
    let pinch0 = 0, size0 = 0;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    stage.addEventListener('touchstart', e => { if (e.touches.length === 2 && st.mode === 'text') { cancelPress(); pinch0 = dist(e.touches); size0 = st.size; } }, { passive: true });
    // passive (ما بنمنع شي): المستمع القديم يلي بيمنع كان يخلّي الجوال البطيء يستنّى الجافاسكربت قبل ما يبلّش التمرير،
    // فالسحبات القصيرة كانت تضيع (تكبير الصفحة بإصبعين ممنوع أصلًا من gesturestart ومن touch-action)
    stage.addEventListener('touchmove', e => {
        if (e.touches.length !== 2 || !pinch0) return;
        setSize(size0 * dist(e.touches) / pinch0);
    }, { passive: true });
    stage.addEventListener('touchend', e => { if (e.touches.length < 2 && pinch0) { pinch0 = 0; moved = true; } }, { passive: true });
    // مظهر التطبيق تغيّر ← نحدّث القراءة إن كانت على «تلقائي»
    new MutationObserver(() => { if (st.theme === 'auto') applyTheme(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && usedFs && !root.hidden) close(); });
    document.addEventListener('keydown', e => {
        if (root.hidden || QSheet.isOpen() || document.body.classList.contains('ask-open') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.key === 'ArrowLeft') nextPage();
        else if (e.key === 'ArrowRight') prevPage();
        else if (e.key === 'Escape') close();
    });
    // السحب للتقليب (متل المصحف: لليمين = الصفحة التالية)
    let tx = 0, ty = 0, moved = false, multi = false;
    // قلب بنيّة السحبة: الـ scroll-snap لحالو بيرجّعك لنفس الصفحة إذا سحبت أقل من نصها بلا سرعة (الصفحة بطول الشاشة تقريبًا)،
    // فالسحبة الواضحة البطيئة كانت «ماعم ترضى تقلب». هون: سحبة واضحة باتجاه القلب = صفحة وحدة بالضبط، من الصفحة يلي كانت عالشاشة وقت اللمس
    // (فالقلبات السريعة المتتالية بتحسب صح). السحبة السريعة بنخلّيها للمتصفح لأنو بيكمّلها لحالو.
    const SWIPE_MIN = 44, FLICK = .6; // أقل مسافة بالبكسل، وسرعة (بكسل/مللي) من فوقها المتصفح بيقلب لحالو
    let sw = null, touchSeq = 0;
    // شبكة أمان: بعد سحبة واضحة وبعد ما يوقف التمرير، إذا ما وصلنا للصفحة المطلوبة (أي سبب: المتصفح رجّعنا بعد تغيير بالصفحات،
    // الجوال البطيء…) منكمّل إحنا. إذا بلّش إصبع جديد بالنص منتركو لإيدو (touchSeq اتغيّر). شكوى 7 كانون الأول: «ماعم يرضى يقلب وعم يرجعني لورا»
    async function enforceFlip(target, dir, seq) {
        const f = flow || hflow;
        await sleep(140);
        for (let g = 0; g < 40 && seq === touchSeq && (flow || hflow) === f && (flow ? vBusyMoving() : hBusyMoving()); g++) await sleep(80);
        if (seq !== touchSeq || root.hidden || (flow || hflow) !== f) return;
        const live = liveSpread();
        if (dir > 0 ? live[0] >= target : live[live.length - 1] <= target) return;
        goTo(target, dir > 0);
    }
    const liveSpread = () => { const r = flow ? rowAtLine() : hflow ? hHere() : null; return r ? r._pages : shownSpread; }; // (الإصدار 44: hHere، شوف hGuard)
    // الأوقات من e.timeStamp (وقت اللمس الحقيقي) مو من وقت تنفيذنا، لأنو الجوال البطيء بيأخّر تنفيذ المستمع فبتطلع السحبة سريعة غلط
    function swipeFlip(e) {
        const s = sw; sw = null;
        if (!s || root.hidden || !(flow || hflow) || (flow && stage.dataset.snap !== '1')) return;
        const t = e.changedTouches[0], vert = !!flow, now = e.timeStamp;
        const d = vert ? t.clientY - s.y : t.clientX - s.x, off = vert ? t.clientX - s.x : t.clientY - s.y;
        if (Math.abs(d) < SWIPE_MIN || Math.abs(off) > Math.abs(d) * .8) return;
        const old = s.samples.find(p => now - p[0] <= 120) || s.samples[0], dt = Math.max(1, now - old[0]);
        const v = (vert ? t.clientY - old[2] : t.clientX - old[1]) / dt;
        if (Math.abs(v) < FLICK && Math.abs(v) > .05 && Math.sign(v) !== Math.sign(d)) return; // رجّع إصبعو بالاتجاه المعاكس آخر شي
        const dir = vert ? (d < 0 ? 1 : -1) : (d > 0 ? 1 : -1);
        const from = s.pages, target = dir > 0 ? from[from.length - 1] + 1 : from[0] - 1;
        if (!(target >= 1 && target <= TOTAL)) return;
        const seq = touchSeq;
        if (Math.abs(v) < FLICK) { goTo(target, dir > 0); enforceFlip(target, dir, seq); return; }
        enforceFlip(target, dir, seq);
        // سحبة سريعة: المتصفح بيكمّلها لحالو (أنعم). بس الجوال البطيء أحيانًا بيرجّعك لنفس الصفحة، فبعد لحظة منتأكد إنو
        // عم يقرّب من الصفحة الجاية، وإذا لأ منكمّل إحنا
        const here = () => (flow ? stage.scrollTop : hflow ? hflow.box.scrollLeft : 0);
        const goal = () => {
            if (flow) { const r = rowOf(target); return r ? rowTop(r) : null; }
            const it = hItemOf(target); return it ? hLeftOf(it) : null;
        };
        const p0 = here(), g0 = goal();
        if (g0 == null) return;
        setTimeout(() => {
            if (root.hidden || touchBusy() || !(flow || hflow) || (flow ? vMoving() : hMoving())) return; // OPUS-PATCH: المتصفح لسا عم يكمّل؛ enforceFlip بيتأكد بعد ما يوقف
            const g = goal(); if (g == null || liveSpread().includes(target)) return;
            const left = Math.abs(g - here());
            if (left < 2 || left < Math.abs(g0 - p0) - 12) return; // وصلت أو عم تقرّب
            // المتصفح عم يرجّعنا بحركة الوقوف تبعو: goTo العادية بتتخانق معها وبتخسر (مراجعة 7 كانون الأول)، فمنطفّي الوقوف ونكمّل بحركتنا
            const row = flow && rowOf(target);
            if (row) { repairTo(row); return; }
            goTo(target, dir > 0);
        }, 120);
    }
    stage.addEventListener('touchstart', e => {
        if (e.touches.length === 1) {
            tx = e.touches[0].clientX; ty = e.touches[0].clientY; moved = false; multi = false; touchSeq++;
            sw = { x: tx, y: ty, pages: liveSpread(), samples: [[e.timeStamp, tx, ty]] };
            // أول ما بينلمس المصحف: الصفحات الجاية محجوزة قبل ما تبلّش السحبة
            if (flow) { ensureAhead(3); pumpFill(); } else if (hflow) { hEnsure(3); hPump(); }
        } else { multi = true; sw = null; } // إصبعان = تكبير، لا تقليب
    }, { passive: true });
    stage.addEventListener('touchmove', e => {
        if (sw && e.touches.length === 1) { sw.samples.push([e.timeStamp, e.touches[0].clientX, e.touches[0].clientY]); if (sw.samples.length > 8) sw.samples.shift(); }
    }, { passive: true });
    stage.addEventListener('touchend', e => {
        if (multi) { moved = true; if (!e.touches.length) multi = false; sw = null; return; }
        const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
        if (Math.abs(dx) > 10 || Math.abs(dy) > 10) moved = true; // تمرير أو سحب، لا ضغطة
        if (flow || hflow) swipeFlip(e);
        // بدون «رأسي» ولا «يمين ويسار» (وقت هيكل التحميل): السحب الأفقي بيقلّب
        else if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx > 0 ? nextPage : prevPage)();
    }, { passive: true });
    // ضغطة قصيرة = إظهار/إخفاء الأدوات، أما بعد الضغط المطوّل فلا
    Immersive.bindTap(root, stage, () => { if (suppressTap) { suppressTap = false; return true; } return moved; });
    matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (st.theme === 'auto') applyTheme(); });

    st.size = Math.max(18, Math.min(sizeMax(), Number(st.size) || 30));
    if (!['amiri', 'scheherazade', 'naskh'].includes(st.font)) st.font = 'amiri';
    $('rd-size-val').textContent = st.size.toLocaleString('ar-EG');
    if (!['auto', 'on', 'off'].includes(st.warm)) st.warm = 'auto';
    save(); applyTheme(); updateResume();
    // flashKey: الآية يلي بتضوّي بعد الفتح (مثل فتح سورة الكهف). الوسيط الثالث باقي للتوافق
    function openAt(page, flashKey = null) {
        if (!root.hidden) return goTo(page, false, flashKey); // مفتوح أصلًا: ننتقل فقط
        const p = Math.max(1, Math.min(TOTAL, parseInt(page, 10) || 1));
        // الإصدار 43: منتذكّر وين كان واقف. إذا سكّر بلا ما يقلّب ولا صفحة منرجعلها (شكوى: «سكّرت عـ500 وفتحت لقيتو بأول المصحف»:
        // «أكمل وردك» كان يفتح صفحة الورد ويحفظها فوق علامة المصحف)
        if (p !== st.page) st.bm = st.bm || st.page;
        st.page = p;
        pendingFlash = flashKey;
        save(); updateResume(); enter();
    }
    // firstKey: أول آية بالصفحة المعروضة (زر 🎧 بيبلّش منها)
    const firstKey = () => (root.hidden ? null : stage.querySelector('.qw[data-k], .ayah[data-k]')?.dataset.k || null);
    return { enter, close, openAt, goTo, playing, firstKey, lastPage: () => st.page, isOpen: () => !root.hidden, onPage: fn => { if (typeof fn === 'function') pageListeners.push(fn); }, setAdvanceHook: fn => { advanceHook = fn; } };
})();
