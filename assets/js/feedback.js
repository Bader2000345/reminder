/* =====================================================================
 * مُذكّر — feedback.js  (الإصدار 20، معرض 9)
 * «ملاحظات وشكاوي» (ل1): نوع الرسالة والنجوم والكتابة، ومعها نسخة التطبيق ونوع الجهاز بس (بلا اسم ولا رقم).
 *   رسائلك والردود تحت النموذج. الجهاز بيتعرّف برمز عشوائي (mudhakkir-fb-id) بيتولد أول ما تبعت.
 * ر2 «وصلك رد»: بطاقة بأول الرئيسية + نقطة على «الإعدادات» بالشريط + «جديد» جنب «ملاحظات وشكاوي».
 * ع1 إعلان من فريق مُذكّر: بطاقة بأول الرئيسية بتضل لحد ما تسكّرها أو تخلص مدتها.
 * الرسائل بتوصل لتطبيق الفريق (bader2000345.github.io/mudhakkir-dev، الإصدار 29)، ومن هونيك بيردّوا.
 * يعتمد على PUSH_SERVER (notifications.js) و APP_BUILD (updates.js) و Install و Toast و navigateTo.
 * ===================================================================== */
const Feedback = (() => {
    const $ = id => document.getElementById(id);
    const KEY_ID = 'mudhakkir-fb-id', KEY_MINE = 'mudhakkir-fb-mine', KEY_SEEN = 'mudhakkir-fb-seen', KEY_SYNC = 'mudhakkir-fb-sync', KEY_DRAFT = 'mudhakkir-fb-draft';
    const KEY_ANN = 'mudhakkir-ann', KEY_ANN_OFF = 'mudhakkir-ann-dismissed';
    const TYPES = { complaint: 'شكوى', idea: 'اقتراح', bug: 'خطأ بالتطبيق', thanks: 'شكر' };
    const ICON_FB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v10.5H10l-5 4v-4H4z"/><path d="M8.5 9.5h7M8.5 12.5h4.5"/></svg>';
    const ICON_GO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6l-6 6 6 6"/></svg>';
    const ar = n => Number(n).toLocaleString('ar-EG-u-nu-latn', { maximumFractionDigits: 1 });
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } };
    const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const server = () => (typeof PUSH_SERVER !== 'undefined' ? PUSH_SERVER : '');
    let type = '', stars = 0, sending = false, wasOpen = false;

    // «قبل 5 دقايق»، «أمس»… (بالعامية متل باقي التطبيق)
    function when(at) {
        const s = Math.max(0, (Date.now() - at) / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
        const plural = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${ar(n)} ${n <= 10 ? few : many}`);
        if (m < 1) return 'هلّق';
        if (h < 1) return 'قبل ' + plural(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة');
        if (d < 1) return 'قبل ' + plural(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
        if (d === 1) return 'أمس';
        if (d < 7) return 'قبل ' + plural(d, 'يوم', 'يومين', 'أيام', 'يوم');
        return new Date(at).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' });
    }
    const starsHTML = n => (n ? `<span class="fb-st" aria-label="${ar(n)} من 5">${'★'.repeat(n)}<span aria-hidden="true">${'★'.repeat(5 - n)}</span></span>` : '');
    const tagHTML = t => `<span class="fb-tag" data-t="${esc(t)}">${TYPES[t] || ''}</span>`;

    // رمز الجهاز: عشوائي، بلا أي معلومة عنك
    function fid(create = false) {
        let id = '';
        try { id = localStorage.getItem(KEY_ID) || ''; } catch (e) {}
        if (!/^[a-z0-9]{20,40}$/.test(id) && create) {
            id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36);
            try { localStorage.setItem(KEY_ID, id); } catch (e) {}
        }
        return /^[a-z0-9]{20,40}$/.test(id) ? id : '';
    }
    // معلومات الجهاز يلي بتنبعت مع الرسالة (بتساعد بتصليح الأخطاء، وما فيها شي شخصي)
    function deviceInfo() {
        const ua = navigator.userAgent || '';
        const m = re => (ua.match(re) || [])[1] || '';
        const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
        const os = ios ? 'iOS ' + m(/OS (\d+)[_.]/) : /Android/.test(ua) ? 'Android ' + m(/Android (\d+)/)
            : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
        const browser = /SamsungBrowser\//.test(ua) ? 'Samsung ' + m(/SamsungBrowser\/(\d+)/)
            : /Edg\w*\//.test(ua) ? 'Edge ' + m(/Edg\w*\/(\d+)/)
            : /(CriOS|Chrome)\//.test(ua) ? 'Chrome ' + m(/(?:CriOS|Chrome)\/(\d+)/)
            : /(FxiOS|Firefox)\//.test(ua) ? 'Firefox ' + m(/(?:FxiOS|Firefox)\/(\d+)/)
            : /Version\/\d+.*Safari/.test(ua) ? 'Safari ' + m(/Version\/(\d+)/) : ios ? 'Safari app' : '';
        const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
        const inf = safe(() => Install.info()) || {};
        return {
            build: safe(() => APP_BUILD), platform: inf.platform, installed: typeof inf.standalone === 'boolean' ? inf.standalone : undefined,
            os: os.trim(), browser: browser.trim(),
            theme: document.body.classList.contains('dark-mode') ? 'dark' : 'light',
            size: document.documentElement.dataset.font || 'md',
            notif: safe(() => Notifier.permission()), push: safe(() => PushSync.state()),
            w: Math.round(innerWidth)
        };
    }

    // ---------- النموذج ----------
    function setType(t) {
        type = TYPES[t] ? t : '';
        $('fb-types').querySelectorAll('[data-type]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.type === type)));
    }
    function setStars(n) {
        stars = n;
        $('fb-stars').querySelectorAll('[data-star]').forEach(b => {
            const v = Number(b.dataset.star);
            b.classList.toggle('on', v <= n);
            b.setAttribute('aria-checked', String(v === n));
        });
    }
    function showError(text, focus) {
        const box = $('fb-error');
        box.textContent = text; box.hidden = !text;
        if (text) { $('fb-ok').hidden = true; focus?.focus(); }
    }
    // ---------- الإصدار 37: صورة أو فيديو (10 ثواني) مع الرسالة، حتى نفهم المشكلة أكتر ----------
    // الصورة بتتصغّر بالجهاز (أكبر ضلع 1600، JPEG) قبل ما تنرفع. الفيديو ما منعدّلو: بس منتأكد إنو 10 ثواني وأقل من 12 ميغا.
    // بينرفعوا أول شي لـ /feedback/media (رمز الجهاز المجهول براس الطلب مو بالرابط)، وبعدين الرسالة بأرقامهن.
    const VID_MAX_S = 10.6, VID_MAX_B = 12 * 1024 * 1024, IMG_MAX_B = 1.6 * 1024 * 1024;
    const att = { image: null, video: null }; // { blob, url, ct, n, dur }
    const sizeText = n => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} كيلو` : `${(n / 1048576).toFixed(1)} ميغا`);
    async function shrinkImage(file) {
        let src, close = () => {};
        try { src = await createImageBitmap(file); close = () => { try { src.close(); } catch (e) {} }; }
        catch (e) { const u = URL.createObjectURL(file); src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; }); close = () => URL.revokeObjectURL(u); }
        const w0 = src.width, h0 = src.height, k = Math.min(1, 1600 / Math.max(w0, h0));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
        close();
        let q = .82, blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
        while (blob && blob.size > IMG_MAX_B && q > .4) { q -= .14; blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); }
        return blob;
    }
    const videoDuration = url => new Promise(res => {
        const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true;
        const t = setTimeout(() => res(NaN), 8000);
        v.onloadedmetadata = () => { clearTimeout(t); res(v.duration); }; v.onerror = () => { clearTimeout(t); res(NaN); };
        v.src = url;
    });
    function dropAtt(kind) { const a = att[kind]; if (a && a.url) URL.revokeObjectURL(a.url); att[kind] = null; paintAtt(); }
    function paintAtt() {
        const box = $('fb-att-list'); if (!box) return;
        const items = ['image', 'video'].filter(k => att[k]);
        box.hidden = !items.length;
        box.innerHTML = items.map(k => {
            const a = att[k];
            const thumb = k === 'image' ? `<img src="${a.url}" alt="">` : `<video src="${a.url}" muted playsinline preload="metadata"></video><i aria-hidden="true">▶</i>`;
            const meta = k === 'image' ? `صورة · ${sizeText(a.n)}` : `فيديو${isFinite(a.dur) ? ` · ${Math.round(a.dur)} ثانية` : ''} · ${sizeText(a.n)}`;
            return `<div class="fb-att" data-k="${k}"><span class="fb-att-th">${thumb}</span><span class="fb-att-tx">${meta}</span><button type="button" class="fb-att-x" data-drop="${k}" aria-label="${k === 'image' ? 'شيل الصورة' : 'شيل الفيديو'}">×</button></div>`;
        }).join('');
        $('fb-att-img')?.classList.toggle('is-on', !!att.image);
        $('fb-att-vid')?.classList.toggle('is-on', !!att.video);
    }
    async function pickImage(file) {
        if (!file || !/^image\//.test(file.type)) return showError('اختار صورة لو سمحت.');
        showError('');
        try {
            const blob = await shrinkImage(file);
            if (!blob || blob.size > IMG_MAX_B) return showError('الصورة كبيرة كتير، جرّب صورة تانية.');
            if (att.image) URL.revokeObjectURL(att.image.url);
            att.image = { blob, url: URL.createObjectURL(blob), ct: 'image/jpeg', n: blob.size };
            paintAtt();
        } catch (e) { showError('ما قدرنا نفتح الصورة، جرّب وحدة تانية.'); }
    }
    async function pickVideo(file) {
        if (!file) return;
        // بعض الجوالات ما بتعطي نوع الملف: منعرفو من آخر الاسم
        let ct = (file.type || '').toLowerCase();
        if (!ct) ct = /\.mov$/i.test(file.name) ? 'video/quicktime' : /\.webm$/i.test(file.name) ? 'video/webm' : /\.(mp4|m4v)$/i.test(file.name) ? 'video/mp4' : '';
        if (!/^video\/(mp4|webm|quicktime)$/.test(ct)) return showError('نوع الفيديو مو مدعوم، صوّر بكاميرا الجوال (MP4).');
        if (file.size > VID_MAX_B) return showError('الفيديو أكبر من 12 ميغا. صوّر أقصر، أو خفّف الجودة من إعدادات الكاميرا.');
        const url = URL.createObjectURL(file), dur = await videoDuration(url);
        if (isFinite(dur) && dur > VID_MAX_S) { URL.revokeObjectURL(url); return showError(`الفيديو لازم يكون 10 ثواني أو أقل (هاد ${Math.round(dur)} ثانية).`); }
        showError('');
        if (att.video) URL.revokeObjectURL(att.video.url);
        att.video = { blob: file, url, ct, n: file.size, dur };
        paintAtt();
    }
    async function uploadAtt(kind) {
        const a = att[kind];
        const res = await fetch(`${server()}/feedback/media?kind=${kind}`, { method: 'POST', headers: { 'Content-Type': a.ct, 'X-Mdk-Fid': fid(true) }, body: a.blob });
        const data = await res.json().catch(() => null);
        if (res.status === 429) throw new Error('limit');
        if (res.status === 413) throw new Error('size');
        if (!res.ok || !data || !data.ok) throw new Error('media');
        return data.id;
    }

    async function submit(e) {
        e.preventDefault();
        if (sending) return;
        const text = $('fb-text').value.trim();
        if (!type) return showError('اختار نوع الرسالة أول.', $('fb-types').querySelector('button'));
        if (text.length < 2) return showError('اكتب ملاحظتك أول.', $('fb-text'));
        if (!server()) return showError('الإرسال مو متاح هلّق.');
        if (!navigator.onLine) return showError('ما في نت هلّق. رسالتك بتضل مكتوبة هون، ابعتها لما يرجع النت.');
        sending = true; showError('');
        const btn = $('fb-send');
        btn.disabled = true; btn.textContent = 'جارٍ الإرسال…';
        try {
            const media = [], kinds = [];
            for (const k of ['image', 'video']) {
                if (!att[k]) continue;
                btn.textContent = k === 'image' ? 'جارٍ رفع الصورة…' : 'جارٍ رفع الفيديو…';
                media.push(await uploadAtt(k)); kinds.push(k);
            }
            btn.textContent = 'جارٍ الإرسال…';
            const res = await fetch(server() + '/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fid: fid(true), type, stars, text, info: deviceInfo(), media }) });
            const data = await res.json().catch(() => null);
            if (res.status === 429) throw new Error('limit');
            if (!res.ok || !data || !data.ok) throw new Error('send');
            dropAtt('image'); dropAtt('video');
            const mine = read(KEY_MINE, []);
            mine.unshift({ id: data.id, type, stars, text, at: data.at || Date.now(), reply: '', replyAt: 0, media: kinds });
            write(KEY_MINE, mine.slice(0, 30));
            $('fb-text').value = '';
            try { localStorage.removeItem(KEY_DRAFT); } catch (err) {}
            setType(''); setStars(0);
            $('fb-ok').hidden = false;
            renderMine();
        } catch (err) {
            showError(err.message === 'limit' ? 'بعتت رسائل كتير اليوم. جرّب بكرا إن شاء الله.'
                : err.message === 'size' ? 'المرفق كبير كتير. صوّر فيديو أقصر أو اختار صورة تانية.'
                : err.message === 'media' ? 'ما قدرنا نرفع المرفق. جرّب كمان مرة، أو ابعت الرسالة بلاه.'
                : 'ما قدرنا نبعت الرسالة. تأكد من النت وجرّب مرة تانية.');
        } finally {
            sending = false; btn.disabled = false; btn.textContent = 'إرسال';
        }
    }

    // ---------- رسائلك والردود ----------
    const latestReply = () => read(KEY_MINE, []).reduce((t, m) => Math.max(t, Number(m.replyAt) || 0), 0);
    const hasNew = () => latestReply() > read(KEY_SEEN, 0);
    function renderMine() {
        const mine = read(KEY_MINE, []), box = $('fb-mine');
        if (!box) return;
        const seen = read(KEY_SEEN, 0);
        $('fb-mine-title').hidden = !mine.length;
        box.innerHTML = mine.map(m => `<article class="fb-msg${m.replyAt > seen ? ' is-new' : ''}" data-id="${esc(m.id)}">
            <div class="fb-msg-h">${tagHTML(m.type)}${starsHTML(m.stars)}<time>${when(m.at)}</time></div>
            <p>${esc(m.text)}</p>
            ${Array.isArray(m.media) && m.media.length ? `<small class="fb-msg-att">📎 ${m.media.map(k => (k === 'video' ? 'فيديو' : 'صورة')).join(' و')}</small>` : ''}
            ${m.reply ? `<div class="fb-reply"><b>ردّ فريق مُذكّر</b><p>${esc(m.reply)}</p></div>` : '<small class="fb-wait">لسا ما في رد</small>'}
        </article>`).join('');
    }
    async function syncMine(force = false) {
        const id = fid();
        if (!id || !server() || !navigator.onLine) return;
        if (!force && Date.now() - read(KEY_SYNC, 0) < 30 * 60e3) return;
        try {
            const res = await fetch(server() + '/feedback/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fid: id }) });
            const data = res.ok ? await res.json() : null;
            if (!data || !Array.isArray(data.items)) return;
            write(KEY_MINE, data.items.slice(0, 30));
            write(KEY_SYNC, Date.now());
            renderMine(); paintNotice();
        } catch (e) {}
    }
    function markSeen() {
        const t = latestReply();
        if (t > read(KEY_SEEN, 0)) write(KEY_SEEN, t);
        paintNotice();
    }

    // ---------- ر2 «وصلك رد» + ع1 الإعلان ----------
    function liveAnnouncement() {
        const a = (read(KEY_ANN, null) || {}).a;
        if (!a || !a.id || (a.until && a.until < Date.now())) return null;
        return read(KEY_ANN_OFF, []).includes(a.id) ? null : a;
    }
    async function syncAnnouncement(force = false) {
        const c = read(KEY_ANN, null);
        if (!force && c && Date.now() - (c.at || 0) < 60 * 60e3) return;
        if (!server() || !navigator.onLine) return;
        try {
            const res = await fetch(server() + '/announce', { cache: 'no-store' }); // منقرّر نحن متى نسأل (مرة بالساعة)
            if (!res.ok) return;
            const d = await res.json();
            write(KEY_ANN, { at: Date.now(), a: (d && d.a) || null });
            renderHome();
        } catch (e) {}
    }
    function renderHome() {
        const box = $('home-notes');
        if (!box) return;
        const cards = [];
        if (hasNew()) {
            const m = read(KEY_MINE, []).filter(x => x.replyAt).sort((a, b) => b.replyAt - a.replyAt)[0];
            cards.push(`<button type="button" class="hn-card hn-reply" data-hn="reply"><span class="hn-ic" aria-hidden="true">${ICON_FB}</span><span class="hn-body"><b>وصلك رد على ملاحظتك</b><small>من فريق مُذكّر · ${when(m.replyAt)}</small></span><span class="hn-go" aria-hidden="true">${ICON_GO}</span></button>`);
        }
        const a = liveAnnouncement();
        if (a) cards.push(`<article class="hn-card hn-ann"><button type="button" class="hn-x" data-hn="dismiss" data-id="${esc(a.id)}" aria-label="إخفاء الإعلان">×</button><small>من فريق مُذكّر</small><b>${esc(a.title)}</b><p>${esc(a.text)}</p></article>`);
        box.innerHTML = cards.join('');
        box.hidden = !cards.length;
    }
    function paintNotice() {
        const fresh = hasNew();
        const pill = $('fb-setting-new');
        if (pill) pill.hidden = !fresh;
        // الإصدار 35: «ملاحظات وشكاوي» إلها رابط بالقائمة، والنقطة كمان على زر القائمة ☰ حتى تنشاف والقائمة مسكّرة
        const link = document.querySelector('.side-link[data-target="feedback"]');
        if (link) {
            let dot = link.querySelector('.nav-dot');
            if (!dot) { dot = document.createElement('i'); dot.className = 'nav-dot'; dot.setAttribute('aria-hidden', 'true'); link.append(dot); }
            dot.hidden = !fresh;
            if (fresh) link.setAttribute('aria-label', 'ملاحظات وشكاوي · وصلك رد جديد'); else link.removeAttribute('aria-label');
        }
        const mb = $('menu-btn');
        if (mb) { const d = mb.querySelector('.nav-dot'); if (d) d.hidden = !fresh; mb.setAttribute('aria-label', fresh ? 'القائمة · وصلك رد جديد' : 'القائمة'); }
        renderHome();
    }
    function onHomeClick(e) {
        const b = e.target.closest('[data-hn]');
        if (!b) return;
        if (b.dataset.hn === 'dismiss') {
            write(KEY_ANN_OFF, [...read(KEY_ANN_OFF, []).filter(x => x !== b.dataset.id), b.dataset.id].slice(-10));
            renderHome();
            return;
        }
        navigateTo('feedback');
        setTimeout(() => {
            const card = document.querySelector('#fb-mine .fb-msg.is-new');
            card?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }, 350);
    }

    // ---------- عدد المستخدمين (الإصدار 22، والإصدار 27: مثبّت أو من الموقع، ونوع الجهاز، والمنطقة) ----------
    // رمز عشوائي (مو نفس رمز الرسائل، فما بينربطوا ببعض) بينبعت مرة بالأسبوع، أو أول ما يتغيّر شي (متلًا ثبّت التطبيق)،
    // حتى يعرف فريق مُذكّر كم واحد عم يستعمل التطبيق. بلا اسم ولا إيميل ولا موقع دقيق: المنطقة الزمنية بس (متل «دمشق»)
    const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const osOf = () => { const ua = navigator.userAgent; return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : /Windows|Macintosh|Linux|CrOS/.test(ua) ? 'desktop' : 'other'; };
    async function hello() {
        if (!server() || !navigator.onLine) return;
        let tz = 'UTC';
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) {}
        const info = { mode: installed() ? 'app' : 'web', os: osOf(), tz };
        const sig = info.mode + '|' + info.os + '|' + info.tz;
        if (Date.now() - read('mudhakkir-uid-at', 0) < 7 * 864e5 && read('mudhakkir-uid-sig', '') === sig) return;
        let id = '';
        try { id = localStorage.getItem('mudhakkir-uid') || ''; } catch (e) {}
        if (!/^[a-z0-9]{20,40}$/.test(id)) {
            id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36);
            try { localStorage.setItem('mudhakkir-uid', id); } catch (e) {}
        }
        try {
            const res = await fetch(server() + '/hello', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...info }) });
            if (res.ok) { write('mudhakkir-uid-at', Date.now()); write('mudhakkir-uid-sig', sig); }
        } catch (e) {}
    }

    // ---------- فتح الصفحة ----------
    function onShow() {
        renderMine();
        syncMine(true);
        setTimeout(markSeen, 1200); // بعد ما يشوف الردود الجديدة مميّزة
    }
    function init() {
        const form = $('fb-form');
        if (!form) return;
        $('fb-types').addEventListener('click', e => { const b = e.target.closest('[data-type]'); if (b) { setType(b.dataset.type); showError(''); } });
        $('fb-stars').addEventListener('click', e => { const b = e.target.closest('[data-star]'); if (b) setStars(Number(b.dataset.star) === stars ? 0 : Number(b.dataset.star)); });
        form.addEventListener('submit', submit);
        // المرفقات (الإصدار 37)
        $('fb-att-img')?.addEventListener('click', () => $('fb-att-img-in').click());
        $('fb-att-vid')?.addEventListener('click', () => $('fb-att-vid-in').click());
        $('fb-att-img-in')?.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; pickImage(f); });
        $('fb-att-vid-in')?.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; pickVideo(f); });
        $('fb-att-list')?.addEventListener('click', e => { const b = e.target.closest('[data-drop]'); if (b) dropAtt(b.dataset.drop); });
        const ta = $('fb-text');
        try { ta.value = localStorage.getItem(KEY_DRAFT) || ''; } catch (e) {}
        ta.addEventListener('input', () => {
            try { localStorage.setItem(KEY_DRAFT, ta.value.slice(0, 1500)); } catch (e) {}
            $('fb-ok').hidden = true;
            if (!$('fb-error').hidden) showError('');
        });
        $('home-notes')?.addEventListener('click', onHomeClick);
        const page = $('page-feedback');
        new MutationObserver(() => {
            const open = page.classList.contains('active-page');
            if (open && !wasOpen) onShow();
            wasOpen = open;
        }).observe(page, { attributes: true, attributeFilter: ['class'] });
        renderMine();
        paintNotice();
        setTimeout(() => { syncMine(); syncAnnouncement(); hello(); }, 4000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { syncMine(); syncAnnouncement(); } });
        addEventListener('online', () => { syncMine(); syncAnnouncement(); });
    }
    return { init, when, esc, ar, TYPES, starsHTML, tagHTML, deviceInfo, syncAnnouncement, renderHome };
})();
