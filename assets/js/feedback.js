/* =====================================================================
 * مُذكّر — feedback.js  (الإصدار 20، معرض 9)
 * «ملاحظات وشكاوي» (ل1): نوع الرسالة والنجوم والكتابة، ومعها نسخة التطبيق ونوع الجهاز بس (بلا اسم ولا رقم).
 *   «رسايلي» تحت النموذج: كل رسالة محادثة عادية بينك وبين فريق مُذكّر، بتفتح لحالها وفيك ترد فيها (بدها السيرفر الجديد:
 *   chat: true. السيرفر القديم = قراءة بس، بلا مكان كتابة). الجهاز بيتعرّف برمز عشوائي (mudhakkir-fb-id) بيتولد أول ما تبعت.
 * ر2 «وصلك رد»: بطاقة بأول الرئيسية + نقطة على «الإعدادات» بالشريط + «جديد» جنب «ملاحظات وشكاوي».
 * ع1 إعلان من فريق مُذكّر: بطاقة بأول الرئيسية بتضل لحد ما تسكّرها أو تخلص مدتها.
 * الرسائل بتوصل لتطبيق الفريق (bader2000345.github.io/mudhakkir-dev، الإصدار 29)، ومن هونيك بيردّوا.
 * يعتمد على PUSH_SERVER (notifications.js) و APP_BUILD (updates.js) و Install و Toast و navigateTo.
 * ===================================================================== */
const Feedback = (() => {
    const $ = id => document.getElementById(id);
    const KEY_ID = 'mudhakkir-fb-id', KEY_MINE = 'mudhakkir-fb-mine', KEY_SEEN = 'mudhakkir-fb-seen', KEY_SYNC = 'mudhakkir-fb-sync', KEY_DRAFT = 'mudhakkir-fb-draft';
    // KEY_SEEN: وقت قديم (لحد الإصدار 44) لكل الردود سوا، بيضل كبداية. KEY_SEENT: لكل محادثة لحالها { رقم: وقت آخر رد انشاف }
    const KEY_SEENT = 'mudhakkir-fb-seen-map', KEY_CHAT = 'mudhakkir-fb-chat', KEY_RDRAFT = 'mudhakkir-fb-reply-draft';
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
            mine.unshift({ id: data.id, type, stars, text, at: data.at || Date.now(), reply: '', replyAt: 0, media: kinds, thread: [], l: Date.now() });
            write(KEY_CHAT, data.chat === true);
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

    // ---------- «رسايلي»: كل رسالة محادثة ----------
    // سطر المحادثة { id, w: 'u' أنا | 't' الفريق, t: النص, at }. رسالة من سيرفر قديم (رد واحد بلا thread) بتطلع محادثة كمان
    const thread = m => (Array.isArray(m.thread) ? m.thread : m.reply ? [{ id: 'r0', w: 't', t: m.reply, at: m.replyAt || 0 }] : []);
    const lastTeam = m => thread(m).reduce((t, x) => (x.w === 't' ? Math.max(t, Number(x.at) || 0) : t), 0);
    const lastAt = m => thread(m).reduce((t, x) => Math.max(t, Number(x.at) || 0), Number(m.at) || 0);
    const isNew = m => lastTeam(m) > Math.max(read(KEY_SEEN, 0), read(KEY_SEENT, {})[m.id] || 0);
    const unread = () => read(KEY_MINE, []).filter(isNew).sort((a, b) => lastTeam(b) - lastTeam(a));
    const attText = m => (Array.isArray(m.media) && m.media.length ? m.media.map(k => (k === 'video' ? 'فيديو' : 'صورة')).join(' و') : '');
    function renderMine() {
        const mine = read(KEY_MINE, []).sort((a, b) => lastAt(b) - lastAt(a)), box = $('fb-mine');
        if (!box) return;
        $('fb-mine-title').hidden = !mine.length;
        box.innerHTML = mine.map(m => {
            const last = thread(m).slice(-1)[0], fresh = isNew(m);
            return `<button type="button" class="fb-row${fresh ? ' is-new' : ''}" data-id="${esc(m.id)}">
                <span class="fb-row-h">${tagHTML(m.type)}${starsHTML(m.stars)}<time>${when(lastAt(m))}</time></span>
                <span class="fb-row-t" data-no-i18n dir="auto">${esc(m.text.slice(0, 160))}</span>
                <span class="fb-row-l">${last ? `<b>${last.w === 't' ? 'فريق مُذكّر' : 'إنت'}</b><span data-no-i18n dir="auto">${esc(String(last.t).slice(0, 120))}</span>` : '<span>لسا ما في رد</span>'}${fresh ? '<i class="fb-pill">رد جديد</i>' : ''}</span>
            </button>`;
        }).join('');
    }
    // يلي انبعت هلّق ولسا ما ظهر بجواب السيرفر (التخزين بياخد لحظات): بيضل 10 دقايق
    const young = x => x.l && Date.now() - x.l < 600e3;
    function mergeItem(m) {
        const old = read(KEY_MINE, []).find(x => x.id === m.id);
        if (!old || !Array.isArray(m.thread)) return m;
        const extra = thread(old).filter(x => young(x) && !m.thread.some(y => y.id === x.id));
        return extra.length ? { ...m, thread: [...m.thread, ...extra].sort((a, b) => a.at - b.at) } : m;
    }
    async function askMine(one = '') {
        const id = fid();
        if (!id || !server() || !navigator.onLine) return;
        try {
            const res = await fetch(server() + '/feedback/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(one ? { fid: id, id: one } : { fid: id }) });
            const data = res.ok ? await res.json() : null;
            if (!data || !Array.isArray(data.items)) return;
            const old = read(KEY_MINE, []);
            write(KEY_CHAT, data.chat === true);
            if (one) {
                const m = data.items.find(x => x.id === one);
                if (m) write(KEY_MINE, old.map(x => (x.id === one ? mergeItem(m) : x)));
            } else {
                const fresh = old.filter(x => young(x) && !data.items.some(y => y.id === x.id));
                write(KEY_MINE, [...fresh, ...data.items.map(mergeItem)].slice(0, 30));
                write(KEY_SYNC, Date.now());
            }
            renderMine(); paintChat(); paintNotice();
        } catch (e) {}
    }
    async function syncMine(force = false) {
        if (!force && Date.now() - read(KEY_SYNC, 0) < 30 * 60e3) return;
        return askMine();
    }
    function markSeen(m) {
        const t = lastTeam(m), all = read(KEY_SEENT, {});
        if (t <= (all[m.id] || 0)) return;
        const ids = new Set(read(KEY_MINE, []).map(x => x.id));
        write(KEY_SEENT, Object.fromEntries(Object.entries({ ...all, [m.id]: t }).filter(([k]) => ids.has(k))));
        renderMine(); paintNotice();
    }

    // ---------- المحادثة المفتوحة: شاشة كاملة وفقاعات عادية ----------
    // زر الرجوع بالجوال بيسكّرها (خطوة بالسجل: fbThread). النصوص كلها من esc()
    let chat = null, chatId = '', chatSig = '', chatTimer = 0, chatFrom = null, replying = false, pending = null;
    const chatItem = () => read(KEY_MINE, []).find(m => m.id === chatId);
    const tl = s => (typeof I18n !== 'undefined' ? I18n.t(s) : s); // خانة الكتابة ما بيترجمها المراقب
    function buildChat() {
        chat = document.createElement('section');
        chat.className = 'fb-chat'; chat.id = 'fb-chat'; chat.hidden = true;
        chat.setAttribute('role', 'dialog'); chat.setAttribute('aria-modal', 'true'); chat.setAttribute('aria-labelledby', 'fb-chat-t');
        chat.innerHTML = `<header class="fb-chat-h"><button type="button" class="fb-chat-x" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg></button>
                <div><h2 id="fb-chat-t" tabindex="-1"></h2><small>محادثة مع فريق مُذكّر</small></div></header>
            <div class="fb-chat-log" role="log" tabindex="0" aria-label="المحادثة"></div>
            <div class="fb-chat-f"><p class="fb-error" role="alert" hidden></p>
                <form class="fb-chat-c"><textarea rows="1" maxlength="1500"></textarea><button type="submit" disabled>إرسال</button></form>
                <p class="fb-note">إذا عندك شي جديد، ابعتو برسالة جديدة.</p></div>`;
        document.body.append(chat);
        const ta = chat.querySelector('textarea');
        ta.placeholder = tl('اكتب ردّك…'); ta.setAttribute('aria-label', tl('ردّك'));
        chat.querySelector('.fb-chat-x').addEventListener('click', () => closeChat());
        chat.querySelector('form').addEventListener('submit', sendReply);
        ta.addEventListener('input', () => { write(KEY_RDRAFT, { id: chatId, text: ta.value }); chatError(''); growReply(); });
        ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover) and (pointer:fine)').matches) { e.preventDefault(); sendReply(e); } });
        chat.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.stopPropagation(); closeChat(); return; }
            if (e.key !== 'Tab') return;
            const f = [...chat.querySelectorAll('button, textarea, [tabindex="0"]')].filter(x => !x.disabled && x.offsetParent !== null), a = document.activeElement;
            if (e.shiftKey ? a === f[0] || !f.includes(a) : a === f[f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
        });
    }
    function growReply() {
        const ta = chat.querySelector('textarea');
        ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight + 2) + 'px';
        chat.querySelector('.fb-chat-c button').disabled = replying || !ta.value.trim();
    }
    function chatError(text) { const p = chat.querySelector('.fb-error'); p.textContent = text; p.hidden = !text; }
    // الكيبورد بيغطّي أسفل الشاشة بالجوال: المحادثة بتاخد المساحة الظاهرة بس
    function fitChat() {
        const v = window.visualViewport;
        if (!chat || chat.hidden || !v) return;
        const log = chat.querySelector('.fb-chat-log'), end = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
        chat.style.top = Math.round(v.offsetTop) + 'px'; chat.style.height = Math.round(v.height) + 'px';
        if (end) log.scrollTop = log.scrollHeight;
    }
    const bubble = (w, text, at, extra = '') => `<div class="fb-b is-${w === 't' ? 't' : 'u'}"><p data-no-i18n dir="auto">${esc(text)}</p>${extra}<small>${w === 't' ? '<b>فريق مُذكّر</b>' : ''}<time>${when(at)}</time></small></div>`;
    function paintChat(toEnd = false) {
        const m = chat && !chat.hidden && chatItem();
        if (!m) return;
        const log = chat.querySelector('.fb-chat-log'), list = thread(m), can = read(KEY_CHAT, false) === true;
        chat.querySelector('.fb-chat-c').hidden = !can;
        chat.querySelector('.fb-note').hidden = can;
        const html = bubble('u', m.text, m.at, attText(m) ? `<small class="fb-b-att">📎 <span>${attText(m)}</span></small>` : '')
            + list.map(x => bubble(x.w, x.t, x.at)).join('') + (list.length ? '' : '<p class="fb-chat-wait">وصلت رسالتك. لما يرد الفريق بيطلع الرد هون.</p>');
        if (html !== chatSig) {
            const end = toEnd || log.scrollHeight - log.scrollTop - log.clientHeight < 60;
            log.innerHTML = html; chatSig = html;
            if (end) log.scrollTop = log.scrollHeight;
        }
        if (document.visibilityState === 'visible') markSeen(m);
    }
    function openChat(id) {
        if (!read(KEY_MINE, []).some(m => m.id === id)) return;
        if (!chat) buildChat();
        if (chatId) return;
        chatId = id; chatSig = ''; chatFrom = document.activeElement;
        const m = chatItem(), d = read(KEY_RDRAFT, null), ta = chat.querySelector('textarea');
        chat.querySelector('h2').textContent = TYPES[m.type] || 'ملاحظتك';
        ta.value = d && d.id === id ? String(d.text || '') : '';
        chat.hidden = false; document.documentElement.classList.add('fb-chat-open');
        chatError(''); growReply(); paintChat(true); fitChat();
        chat.querySelector('h2').focus({ preventScroll: true });
        try { history.pushState({ ...(history.state || {}), fbThread: id }, ''); } catch (e) {}
        askMine(id);
        clearInterval(chatTimer);
        chatTimer = setInterval(() => { if (document.visibilityState === 'visible') askMine(chatId); }, 30000);
    }
    function closeChat(fromPop = false) {
        if (!chatId) return;
        clearInterval(chatTimer);
        chatId = ''; chat.hidden = true; document.documentElement.classList.remove('fb-chat-open');
        const back = chatFrom && chatFrom.dataset && chatFrom.dataset.id; // القائمة انرسمت من جديد: منرجع لنفس السطر
        ([...document.querySelectorAll('#fb-mine .fb-row')].find(b => b.dataset.id === back) || chatFrom)?.focus?.({ preventScroll: true });
        if (!fromPop) { try { if (history.state && history.state.fbThread) history.back(); } catch (e) {} }
    }
    async function sendReply(e) {
        e.preventDefault();
        const ta = chat.querySelector('textarea'), text = ta.value.trim(), id = chatId, btn = chat.querySelector('.fb-chat-c button');
        if (replying || !text || !id) return;
        if (!navigator.onLine) return chatError('ما في نت هلّق. ردّك بيضل مكتوب هون، ابعتو لما يرجع النت.');
        // نفس الرقم لنفس الرد: إذا انقطع النت قبل ما يوصل الجواب، الإعادة ما بتكرّرو
        if (!pending || pending.id !== id || pending.text !== text) pending = { id, text, cid: [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('') };
        const cid = pending.cid;
        replying = true; chatError(''); btn.disabled = true; btn.textContent = 'جارٍ الإرسال…'; ta.readOnly = true;
        let err = '';
        try {
            const res = await fetch(server() + '/feedback/reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fid: fid(), id, text, cid }) });
            const data = await res.json().catch(() => null);
            if (res.ok && data && data.ok) {
                const row = { id: data.id || cid, w: 'u', t: text, at: data.at || Date.now(), l: Date.now() };
                write(KEY_MINE, read(KEY_MINE, []).map(m => (m.id === id && !thread(m).some(x => x.id === row.id) ? { ...m, thread: [...thread(m), row] } : m)));
                pending = null;
                try { localStorage.removeItem(KEY_RDRAFT); } catch (e2) {}
                if (chatId === id) ta.value = '';
                renderMine();
            } else {
                err = res.status === 429 ? 'بعتت رسائل كتير اليوم. جرّب بكرا إن شاء الله.' : res.status === 409 ? 'هالمحادثة صارت طويلة كتير. ابعت رسالة جديدة.'
                    : res.status === 404 ? 'هالمحادثة ما عادت موجودة. ابعت رسالة جديدة.' : 'ما قدرنا نبعت الرد. تأكد من النت وجرّب مرة تانية.';
            }
        } catch (e2) { err = 'ما قدرنا نبعت الرد. تأكد من النت وجرّب مرة تانية.'; }
        replying = false; ta.readOnly = false; btn.textContent = 'إرسال';
        if (chatId === id) chatError(err);
        growReply(); paintChat(!err);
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
        const m = unread()[0];
        if (m) {
            cards.push(`<button type="button" class="hn-card hn-reply" data-hn="reply"><span class="hn-ic" aria-hidden="true">${ICON_FB}</span><span class="hn-body"><b>وصلك رد على ملاحظتك</b><small>من فريق مُذكّر · ${when(lastTeam(m))}</small></span><span class="hn-go" aria-hidden="true">${ICON_GO}</span></button>`);
        }
        const a = liveAnnouncement();
        if (a) cards.push(`<article class="hn-card hn-ann"><button type="button" class="hn-x" data-hn="dismiss" data-id="${esc(a.id)}" aria-label="إخفاء الإعلان">×</button><small>من فريق مُذكّر</small><b>${esc(a.title)}</b><p>${esc(a.text)}</p></article>`);
        box.innerHTML = cards.join('');
        box.hidden = !cards.length;
    }
    function paintNotice() {
        const fresh = unread().length > 0;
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
        const m = unread()[0];
        if (m) openChat(m.id);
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
        $('fb-mine-title').textContent = 'رسايلي';
        $('fb-mine').addEventListener('click', e => { const b = e.target.closest('.fb-row'); if (b) openChat(b.dataset.id); });
        // تحديث الصفحة والمحادثة مفتوحة بيترك علامتها بالسجل: منشيلها حتى يضل زر الرجوع يسكّر المحادثة الجاية
        try { if (history.state && history.state.fbThread) { const { fbThread, ...rest } = history.state; history.replaceState(rest, ''); } } catch (e) {}
        addEventListener('popstate', () => { if (chatId && !(history.state && history.state.fbThread)) closeChat(true); });
        if (window.visualViewport) { visualViewport.addEventListener('resize', fitChat); visualViewport.addEventListener('scroll', fitChat); }
        const page = $('page-feedback');
        new MutationObserver(() => {
            const open = page.classList.contains('active-page');
            if (open && !wasOpen) onShow();
            if (!open && chatId) closeChat();
            wasOpen = open;
        }).observe(page, { attributes: true, attributeFilter: ['class'] });
        renderMine();
        paintNotice();
        setTimeout(() => { syncMine(); syncAnnouncement(); hello(); }, 4000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (chatId) askMine(chatId); syncMine(); syncAnnouncement(); } });
        addEventListener('online', () => { syncMine(); syncAnnouncement(); });
    }
    return { init, when, esc, ar, TYPES, starsHTML, tagHTML, deviceInfo, syncAnnouncement, renderHome };
})();
