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
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
    const root = $('reader'), stage = $('reader-stage');
    const ar = n => Number(n).toLocaleString('ar-EG');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let token = 0, usedFs = false, current = null, pendingFlash = null, suppressTap = false, turnDir = 0, clockTimer = 0;
    const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; };
    const msg = t => el('p', 'rd-msg', t);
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
            hItems().forEach(fitHItem);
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
    const refit = () => { if (root.hidden) return; if (st.mode === 'mushaf') fitMushaf(); else { Mushaf.paintBanners(stage); if (hflow) hAlign(hItemOf(shownSpread[0])); } };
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
    async function makeRow(pages) {
        const nodes = await Promise.all(pages.map(makePage));
        const row = el('div', 'rd-row' + (pages.length > 1 ? ' is-two' : ''));
        row.dataset.page = pages[0]; row._pages = pages;
        row.append(...nodes);
        return row;
    }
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
    async function renderFlow() {
        const my = ++token, pages = spreadOf(st.page);
        shownSpread = pages; current = null;
        pageListeners.forEach(fn => { try { fn(pages); } catch (e) {} });
        paintPager(pages);
        turnDir = 0;
        const skTimer = setTimeout(() => { if (my === token) skeleton(pages); }, 140);
        let row;
        try { row = await makeRow(pages); }
        catch (e) { clearTimeout(skTimer); if (my === token) stage.replaceChildren(msg('تعذر تحميل الصفحة. تحقق من الاتصال بالإنترنت.')); return; }
        clearTimeout(skTimer);
        if (my !== token) return;
        const box = el('div', 'rd-flow');
        box.append(row);
        stage.replaceChildren(box);
        hflow = null;
        stage.dataset.mode = row.querySelector('.qp') ? 'mushaf' : 'text';
        stage.dataset.fit = 'w'; stage.dataset.flow = '1';
        flow = { box, busy: false, my };
        fitRow(row);
        updateSnap();
        stage.scrollTop = 0;
        current = { n: pages[0], pages, s: Number(row.firstElementChild.dataset.surah) || QuranData.surahAtPage(pages[0]) };
        paintPager(pages, current.s);
        afterRender(pages);
        await growFlow(1);
        await growFlow(-1);
    }
    // التمرير واقف = ما في إصبع، وما تحرّك من 160 جزء من الثانية
    const vBusyMoving = () => hTouching || performance.now() - vLastScroll < 160;
    async function vSettled(f) {
        while (flow === f && vBusyMoving()) await new Promise(r => setTimeout(r, 90));
    }
    async function growFlow(dir) {
        const f = flow; if (!f || f.busy) return false;
        const edge = dir > 0 ? f.box.lastElementChild : f.box.firstElementChild;
        const n = dir > 0 ? edge._pages[edge._pages.length - 1] + 1 : edge._pages[0] - 1;
        if (n < 1 || n > TOTAL) return false;
        f.busy = true;
        try {
            const row = await makeRow(spreadOf(n));
            // الزيادة تحت ما بتحرّك شي؛ فوق بتزيح الصفحات، فمنستنى لحتى يوقف التمرير
            if (dir < 0) await vSettled(f);
            if (flow !== f || token !== f.my) return false;
            const keep = rowOf(shownSpread[0]), y0 = keep ? keep.getBoundingClientRect().top : 0;
            if (dir > 0) f.box.append(row); else f.box.prepend(row);
            fitRow(row);
            if (keep && dir < 0) { const d = keep.getBoundingClientRect().top - y0; if (Math.abs(d) >= 1) stage.scrollTop += d; }
            paintMarks();
            if (!vBusyMoving()) trimFlow();
            return true;
        } catch (e) {} finally { f.busy = false; }
        return false;
    }
    function trimFlow() {
        const f = flow; if (!f) return;
        const keep = rowOf(shownSpread[0]), y0 = keep ? keep.getBoundingClientRect().top : 0;
        while (f.box.children.length > 9) {
            const rows = rowItems(), i = rows.indexOf(keep);
            // منشيل من الجهة الأبعد عن الصفحة الحالية
            (i > rows.length - 1 - i ? rows[0] : rows[rows.length - 1]).remove();
        }
        if (keep) { const d = keep.getBoundingClientRect().top - y0; if (Math.abs(d) >= 1) stage.scrollTop += d; }
    }
    function onFlowScroll() {
        if (!flow) return;
        vLastScroll = performance.now();
        cancelAnimationFrame(flowFrame);
        flowFrame = requestAnimationFrame(() => {
            if (!flow) return;
            const top = stage.scrollTop, h = stage.clientHeight;
            if (stage.scrollHeight - (top + h) < h * 1.5) growFlow(1);
        });
        clearTimeout(vIdle); vIdle = setTimeout(vSettle, 160);
    }
    function vSettle() {
        if (!flow) return;
        if (vBusyMoving()) { clearTimeout(vIdle); vIdle = setTimeout(vSettle, 120); return; }
        const sr = stage.getBoundingClientRect(), mid = sr.top + stage.clientHeight * .45;
        const rows = rowItems();
        // السطر يلي مغطّي نص الشاشة (أو الأقرب إذا النص وقع بالفراغ بين صفحتين)
        let row = rows.find(r => { const b = r.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; });
        if (!row) row = rows.reduce((a, r) => { const b = r.getBoundingClientRect(), d = Math.min(Math.abs(b.top - mid), Math.abs(b.bottom - mid)); return !a || d < a.d ? { r, d } : a; }, null)?.r;
        if (row && row._pages[0] !== shownSpread[0]) flowPageChanged(row);
        if (stage.scrollTop < stage.clientHeight * .6) growFlow(-1).then(ok => ok && vSettle());
        else trimFlow();
    }
    function flowPageChanged(row) {
        const prev = shownSpread, pages = row._pages;
        st.page = pages[0]; save(); updateResume();
        shownSpread = pages;
        current = { n: pages[0], pages, s: Number(row.firstElementChild.dataset.surah) || QuranData.surahAtPage(pages[0]) };
        paintPager(pages, current.s);
        pageListeners.forEach(fn => { try { fn(pages); } catch (e) {} });
        paintPlaying();
        // نزل للصفحة الجاية = خلّص يلي قبلها (تقدّم الورد)
        if (advanceHook && pages[0] === prev[prev.length - 1] + 1) prev.forEach(p => advanceHook(p));
        const next = pages[pages.length - 1] + 1;
        if (st.mode === 'mushaf' && next + 1 <= TOTAL) Mushaf.prefetch(next + 1);
    }
    stage.addEventListener('scroll', onFlowScroll, { passive: true });

    // ---------- «يمين ويسار» (شكوى ٣٨: متل «آية») ----------
    // الصفحات لاصقة ببعض بالعرض وبتمشي مع الإصبع وبتوقف عالصفحة (scroll-snap)، مو قلبة بعد ما يخلص السحب.
    // كل خانة = صفحة (أو صفحتين متقابلتين عالشاشة العريضة). منحمّل خانة قبل وخانة بعد، وأكتر شي 7 خانات.
    let hflow = null;
    const hItems = () => (hflow ? [...hflow.box.children] : []);
    function hItemOf(n) { return hItems().find(it => it._pages.includes(n)) || null; }
    // منحرّك الشريط لتصير الخانة بالضبط عالشاشة (بالفرق بين المكانين، فما بيهمنا اتجاه الصفحة يمين لشمال)
    function hAlign(it, smooth = false) {
        if (!hflow || !it) return;
        const d = it.getBoundingClientRect().left - hflow.box.getBoundingClientRect().left;
        if (Math.abs(d) < 1) return;
        hflow.box.scrollBy({ left: d, behavior: smooth && !reduceMotion.matches ? 'smooth' : 'auto' });
    }
    function fitHItem(it) {
        const cards = [...it.querySelectorAll('.qp:not(.qp-skeleton)')];
        if (cards.length) fitCards(cards, fitWide()); else Mushaf.paintBanners(it);
    }
    async function makeHItem(pages) {
        const nodes = await Promise.all(pages.map(makePage));
        const it = el('div', 'rd-spread' + (pages.length > 1 ? ' is-two' : ''));
        it.dataset.page = pages[0]; it._pages = pages;
        it.append(...nodes);
        return it;
    }
    async function renderH() {
        const my = ++token, pages = spreadOf(st.page);
        shownSpread = pages; current = null;
        pageListeners.forEach(fn => { try { fn(pages); } catch (e) {} });
        paintPager(pages);
        turnDir = 0;
        const skTimer = setTimeout(() => { if (my === token) skeleton(pages); }, 140);
        let it;
        try { it = await makeHItem(pages); }
        catch (e) { clearTimeout(skTimer); if (my === token) stage.replaceChildren(msg('تعذر تحميل الصفحة. تحقق من الاتصال بالإنترنت.')); return; }
        clearTimeout(skTimer);
        if (my !== token) return;
        const box = el('div', 'rd-hflow');
        box.append(it);
        stage.replaceChildren(box);
        flow = null;
        stage.dataset.mode = it.querySelector('.qp') ? 'mushaf' : 'text';
        stage.dataset.flow = 'x'; stage.scrollTop = 0;
        hflow = { box, busy: false, my };
        box.addEventListener('scroll', onHScroll, { passive: true });
        stage.dataset.fit = fitWide() ? 'w' : '';
        fitHItem(it);
        current = { n: pages[0], pages, s: Number(it.firstElementChild.dataset.surah) || QuranData.surahAtPage(pages[0]) };
        paintPager(pages, current.s);
        afterRender(pages);
        await growH(1);
        await growH(-1);
    }
    async function growH(dir) {
        const f = hflow; if (!f || f.busy) return;
        const edge = dir > 0 ? f.box.lastElementChild : f.box.firstElementChild;
        const n = dir > 0 ? edge._pages[edge._pages.length - 1] + 1 : edge._pages[0] - 1;
        if (n < 1 || n > TOTAL) return;
        f.busy = true;
        try {
            const it = await makeHItem(spreadOf(n));
            // ما منغيّر بالشريط وهو عم يتحرّك (الإصبع أو الوقفة عالصفحة) — بيخلّيه ينط صفحتين
            await hSettled(f);
            if (hflow !== f || token !== f.my) return;
            // منحافظ عالصفحة يلي عم يقراها بمكانها (ما بتنط) لما نزيد أو نشيل من الطرفين
            const keep = hItemOf(st.page), x0 = keep ? keep.getBoundingClientRect().left : 0;
            if (dir > 0) f.box.append(it); else f.box.prepend(it);
            fitHItem(it);
            while (f.box.children.length > 7) {
                const items = hItems(), i = items.indexOf(keep);
                (i > items.length - 1 - i ? items[0] : items[items.length - 1]).remove();
            }
            if (keep) { const d = keep.getBoundingClientRect().left - x0; if (Math.abs(d) >= 1) f.box.scrollBy({ left: d }); }
            paintMarks();
            return true;
        } catch (e) {} finally { f.busy = false; }
        return false;
    }
    // الشريط واقف = ما في إصبع عليه، وما تحرّك من ١٨٠ جزء من الثانية
    let hLastScroll = 0, hTouching = false, hIdle = 0;
    const hBusyMoving = () => hTouching || hDrag || performance.now() - hLastScroll < 180;
    async function hSettled(f) {
        while (hflow === f && hBusyMoving()) await new Promise(r => setTimeout(r, 90));
    }
    function hGrowNear() {
        if (!hflow) return;
        const items = hItems(), i = items.indexOf(hItemOf(shownSpread[0]));
        if (i < 0) return;
        // قرّب من الطرف ← منزيد خانة
        if (i >= items.length - 2) growH(1).then(ok => ok && hGrowNear());
        else if (i <= 1) growH(-1).then(ok => ok && hGrowNear());
    }
    // الصفحة الحالية بتتغيّر بس لما يوقف السحب (5 كانون الأول: «شريط الصفحات بالأفقي بيقدّم وبيرجع كتير»
    // — كان يتغيّر أول ما تعدّي نص الصفحة، فإذا رجعت الصفحة لمكانها كان يقدّم ويرجع)
    function onHScroll() {
        if (!hflow) return;
        hLastScroll = performance.now();
        clearTimeout(hIdle); hIdle = setTimeout(hSettle, 160);
    }
    function hSettle() {
        if (!hflow) return;
        if (hBusyMoving()) { clearTimeout(hIdle); hIdle = setTimeout(hSettle, 120); return; }
        const br = hflow.box.getBoundingClientRect(), cx = br.left + br.width / 2;
        const it = hItems().find(x => { const r = x.getBoundingClientRect(); return r.left <= cx && r.right > cx; });
        if (it && it._pages[0] !== shownSpread[0]) hPageChanged(it);
        hGrowNear();
    }
    stage.addEventListener('touchstart', () => { hTouching = true; }, { passive: true });
    stage.addEventListener('touchend', e => { if (!e.touches.length) hTouching = false; }, { passive: true });
    stage.addEventListener('touchcancel', () => { hTouching = false; }, { passive: true });
    function hPageChanged(it) {
        const prev = shownSpread, pages = it._pages;
        st.page = pages[0]; save(); updateResume();
        shownSpread = pages;
        current = { n: pages[0], pages, s: Number(it.firstElementChild.dataset.surah) || QuranData.surahAtPage(pages[0]) };
        paintPager(pages, current.s);
        pageListeners.forEach(fn => { try { fn(pages); } catch (e) {} });
        paintPlaying();
        // انتقل للصفحة الجاية = خلّص يلي قبلها (تقدّم الورد)
        if (advanceHook && pages[0] === prev[prev.length - 1] + 1) prev.forEach(p => advanceHook(p));
        const next = pages[pages.length - 1] + 1;
        if (st.mode === 'mushaf' && next + 1 <= TOTAL) Mushaf.prefetch(next + 1);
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
        if (st.mode === 'text' && all[0]) {
            const r = all[0].getBoundingClientRect(), sr = stage.getBoundingClientRect();
            if (r.top < sr.top + 60 || r.bottom > sr.bottom - 160) all[0].scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        }
    }
    function playing(key, page) {
        playingKey = key;
        if (root.hidden) return;
        if (page && !shownSpread.includes(page)) goTo(page, false);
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
    function goTo(n, sequential = false, flashKey = null) {
        const prev = shownSpread;
        n = Math.max(1, Math.min(TOTAL, parseInt(n, 10) || 1));
        turnDir = Math.sign(n - st.page);
        pendingFlash = flashKey;
        // «رأسي»: إذا الصفحة محمّلة منمرّر لعندها (والتقدّم بينحسب من التمرير نفسو)
        if (flow && !(current && prev.includes(n))) {
            const row = rowOf(n);
            if (row) {
                turnDir = 0; pendingFlash = null;
                const rows = rowItems(), near = Math.abs(rows.indexOf(row) - rows.indexOf(rowOf(st.page))) <= 1;
                stage.scrollTo({ top: rowTop(row), behavior: reduceMotion.matches || !near ? 'auto' : 'smooth' });
                if (flashKey) setTimeout(() => flash(flashKey), 350);
                return;
            }
        }
        // «يمين ويسار»: إذا محمّلة منسحب الشريط لعندها (والتقدّم بينحسب من السحب نفسو)
        if (hflow && !(current && prev.includes(n))) {
            const it = hItemOf(n);
            if (it) {
                turnDir = 0; pendingFlash = null;
                const items = hItems();
                hAlign(it, Math.abs(items.indexOf(it) - items.indexOf(hItemOf(st.page))) <= 1);
                if (flashKey) setTimeout(() => flash(flashKey), 350);
                return;
            }
        }
        // الصفحة المطلوبة معروضة أصلًا (صفحة أو ضمن الصفحتين): منضوّي الآية بس
        if (current && prev.includes(n)) {
            st.page = n; save(); pendingFlash = null; turnDir = 0;
            if (flashKey) flash(flashKey);
            return;
        }
        st.page = n; save(); render(); updateResume();
        // تقدّم الورد: كل صفحة قرأها قبل ما يقلّب للي بعدها
        if (sequential && advanceHook && n === prev[prev.length - 1] + 1) prev.forEach(p => advanceHook(p));
    }
    // التالي/السابق: صفحة، أو صفحتين بالمصحف المفتوح
    const nextPage = () => { const n = shownSpread[shownSpread.length - 1] + 1; if (n <= TOTAL) goTo(n, true); };
    const prevPage = () => { const n = shownSpread[0] - 1; if (n >= 1) goTo(n); };
    // الإصدار 28: هالسطر برّا المصحف (بصفحة القرآن)، فرقمو بالإنجليزي متل باقي التطبيق
    function updateResume() { const r = $('reader-resume'); if (r) r.textContent = 'من صفحة ' + st.page.toLocaleString('ar-EG-u-nu-latn'); }

    // ---------- ش٢: «شريط الصفحات» تحت بعرض الشاشة ----------
    // الصفحات: كل صفحات المصحف شرائح صغيرة، بتسحبها وبتوقف عالصفحة يلي بالنص · شريط التمرير · الفواصل: آياتك المعلَّمة
    const pager = $('rd-pager'), pagerBody = $('rd-pager-body');
    const SURAH_STARTS = new Set(QuranData.SURAH_START_PAGES);
    let strip = null, stripTimer = 0, stripFrame = 0, stripQuiet = 0;
    const PAGER_NAMES = { pages: 'الصفحات', slide: 'شريط التمرير', marks: 'الفواصل' };
    const whereText = (n, s) => `${surahName(s || QuranData.surahAtPage(n))} · الجزء ${ar(QuranData.juzOfPage(n))}`;
    function paintLabel(pages, s) {
        $('rd-page-no').textContent = 'صفحة ' + pages.map(ar).join('–');
        $('rd-where').textContent = whereText(pages[0], s);
    }
    function paintPager(pages, s) {
        paintLabel(pages, s);
        if (strip) {
            strip.querySelectorAll('.pg-tile.on').forEach(t => t.classList.remove('on'));
            pages.forEach(p => strip.children[p - 1]?.classList.add('on'));
            centerTile(pages[0]);
        }
        const range = pagerBody.querySelector('.pg-range');
        if (range) range.value = pages[0];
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
        const glide = smooth && Math.abs(delta) < 1600 && !reduceMotion.matches;
        // تمرير منّا (مو من المستخدم): ما بيطلّع الأدوات وما بينقل صفحة
        stripQuiet = performance.now() + (glide ? 700 : 120);
        strip.scrollBy(v ? { top: delta, behavior: glide ? 'smooth' : 'auto' } : { left: delta, behavior: glide ? 'smooth' : 'auto' });
    }
    function onStripScroll() {
        if (performance.now() < stripQuiet) return;
        Immersive.show(root);
        cancelAnimationFrame(stripFrame);
        // أثناء السحب: الرقم فوق بيتبع الشريحة يلي بالنص
        stripFrame = requestAnimationFrame(() => {
            const p = centeredPage(); if (!p) return;
            strip.querySelector('.pg-tile.is-c')?.classList.remove('is-c');
            strip.children[p - 1].classList.add('is-c');
            paintLabel([p]);
        });
        // وقف السحب: منروح عالصفحة (إلا إذا هي نفسها المعروضة)
        clearTimeout(stripTimer);
        stripTimer = setTimeout(() => {
            const p = centeredPage();
            strip.querySelector('.pg-tile.is-c')?.classList.remove('is-c');
            if (p && !shownSpread.includes(p)) goTo(p, false);
            else paintLabel(shownSpread, current && current.s);
        }, 260);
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
            strip.addEventListener('scroll', onStripScroll, { passive: true });
            strip.addEventListener('click', e => {
                const t = e.target.closest('.pg-tile'); if (!t) return;
                const p = [...strip.children].indexOf(t) + 1;
                clearTimeout(stripTimer);
                if (!shownSpread.includes(p)) goTo(p, false);
            });
        } else if (st.pager === 'slide') {
            node = el('div', 'pg-slide');
            const range = el('input', 'pg-range');
            Object.assign(range, { type: 'range', min: 1, max: TOTAL, step: 1, value: st.page });
            range.dir = 'rtl'; range.setAttribute('aria-label', 'رقم الصفحة');
            range.addEventListener('input', () => { Immersive.show(root); paintLabel([Number(range.value)]); });
            range.addEventListener('change', () => goTo(Number(range.value), false));
            node.append(range);
        } else node = marksNode();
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
        v.append(grid, el('p', 'pg-menu-hint', 'لتغيّر النمط بسرعة: اضغط مطوّلًا على الشريط. وموجود كمان بـ«تنسيق المصحف».'));
        QSheet.open('نمط شريط الصفحات', v);
    }
    let pgPress = 0, pgStart = null;
    const pgCancel = () => { clearTimeout(pgPress); pgStart = null; };
    pager.addEventListener('pointerdown', e => {
        Immersive.show(root);
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.target.closest('#rd-goto, .pg-range')) return;
        pgStart = { x: e.clientX, y: e.clientY };
        clearTimeout(pgPress);
        pgPress = setTimeout(() => { pgStart = null; try { navigator.vibrate?.(12); } catch (err) {} pagerMenu(); }, 550);
    });
    pager.addEventListener('pointermove', e => { if (pgStart && Math.hypot(e.clientX - pgStart.x, e.clientY - pgStart.y) > 8) pgCancel(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => pager.addEventListener(t, pgCancel));
    pager.addEventListener('scroll', pgCancel, true);
    pager.addEventListener('contextmenu', e => { if (e.target.closest('#rd-goto')) return; e.preventDefault(); pgCancel(); pagerMenu(); });

    // ملء الشاشة دون شريط التنقل؛ الأدوات تختفي بعد لحظات وتظهر بضغطة على الصفحة
    async function enter() {
        if (!root.hidden) return;
        root.hidden = false; document.body.classList.add('reader-open');
        Immersive.enter(root, { onClose: close, hideAfter: 2500 });
        KeepAwake.on('reader'); // الشاشة ما بتطفي وقت القراءة
        turnDir = 0; applyTheme(); buildPager(); render();
        // الساعة براس الصفحة
        clearInterval(clockTimer); clockTimer = setInterval(() => Mushaf.tickClocks(stage), 30 * 1000);
        try { if (window.matchMedia('(min-width: 701px)').matches && document.documentElement.requestFullscreen) { await document.documentElement.requestFullscreen(); usedFs = true; } } catch (e) { usedFs = false; }
    }
    function close(fromPop = false) {
        if (root.hidden) return;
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
    $('rd-goto')?.addEventListener('click', openGoto);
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
    document.fonts?.addEventListener?.('loadingdone', () => { if (st.mode === 'mushaf') refitSoon(0); });
    $('rd-tajweed')?.addEventListener('change', e => { st.tajweed = e.target.checked; save(); paintPreview(); if (st.mode === 'text' && !root.hidden) render(); });
    $('rd-tajweed-legend-btn')?.addEventListener('click', e => {
        const lg = $('rd-tajweed-legend');
        if (!lg.childElementCount) lg.append(Tajweed.legendNode());
        lg.hidden = !lg.hidden;
        e.currentTarget.setAttribute('aria-expanded', String(!lg.hidden));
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
    stage.addEventListener('touchmove', e => {
        if (e.touches.length !== 2 || !pinch0) return;
        e.preventDefault();
        setSize(size0 * dist(e.touches) / pinch0);
    }, { passive: false });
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
    stage.addEventListener('touchstart', e => {
        if (e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; moved = false; multi = false; }
        else multi = true; // إصبعان = تكبير، لا تقليب
    }, { passive: true });
    stage.addEventListener('touchend', e => {
        if (multi) { moved = true; if (!e.touches.length) multi = false; return; }
        const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
        if (Math.abs(dx) > 10 || Math.abs(dy) > 10) moved = true; // تمرير أو سحب، لا ضغطة
        // «يمين ويسار» الجديد: الشريط نفسو بيمشي مع الإصبع، فما في قلبة زيادة
        if (!hflow && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx > 0 ? nextPage : prevPage)();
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
        st.page = Math.max(1, Math.min(TOTAL, parseInt(page, 10) || 1));
        pendingFlash = flashKey;
        save(); updateResume(); enter();
    }
    // firstKey: أول آية بالصفحة المعروضة (زر 🎧 بيبلّش منها)
    const firstKey = () => (root.hidden ? null : stage.querySelector('.qw[data-k], .ayah[data-k]')?.dataset.k || null);
    return { enter, close, openAt, goTo, playing, firstKey, isOpen: () => !root.hidden, onPage: fn => { if (typeof fn === 'function') pageListeners.push(fn); }, setAdvanceHook: fn => { advanceHook = fn; } };
})();
