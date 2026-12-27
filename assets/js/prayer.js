/* =====================================================================
 * مُذكّر — prayer.js
 * الجزء الخفيف من «الصلاة»: الإعدادات المحفوظة، سطر الرئيسية (الصلاة الجاية)، وتحميل باقي الصفحة عند أول فتح.
 * الحساب: prayer-times.js. الصفحة والقبلة والإعدادات: prayer-page.js + prayer-cities.js (ما بيتحمّلوا إلا لما تنفتح الصفحة).
 *
 * التخزين (كلو على الجهاز، وما بينبعت لحدا):
 *   mudhakkir-prayer      { mode: 'manual' | 'auto', country, ar, en, lat, lon, tz, base, method, asr, offsets, highLat }
 *                         base = طريقة البلد، method = اختيار المستخدم فوقها (أو null). الإحداثيات هون لمدينة من القائمة بس
 *   mudhakkir-prayer-loc  { lat, lon, tz, country, ar, en, base, at } موقع الجهاز. مستثنى من النسخة الاحتياطية (extras.js ← Backup.SKIP)
 * الموقع بينطلب بس بكبسة من المستخدم، وبعدها بيتجدّد لحالو بلا سؤال إذا الإذن معطى من قبل.
 * ===================================================================== */
const Prayer = (() => {
    const KEY = 'mudhakkir-prayer', LOC = 'mudhakkir-prayer-loc', STALE = 6 * 36e5, FILES = ['prayer-cities', 'prayer-page'];
    const $ = id => document.getElementById(id);
    const en = typeof I18n !== 'undefined' && I18n.isEn;
    const L = (a, e) => (en ? e : a);
    // «الفجر» و«المغرب» و«العصر» إلهن معنى تاني بقاموس i18n.js (سورة، بلد)، فالأسماء هون والعناصر عليها data-no-i18n
    const NAMES = { fajr: ['الفجر', 'Fajr'], sunrise: ['الشروق', 'Sunrise'], dhuhr: ['الظهر', 'Dhuhr'], asr: ['العصر', 'Asr'], maghrib: ['المغرب', 'Maghrib'], isha: ['العشاء', 'Isha'] };
    const name = k => L(...NAMES[k]);

    const read = k => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
    const write = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); return true; } catch (e) { return false; } };
    const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } };
    let conf = read(KEY) || {}, loc = read(LOC);

    // الإعداد الجاهز للحساب، أو null إذا لسا ما اختار مكان
    function config() {
        const p = conf.mode === 'auto' ? loc : conf.mode === 'manual' ? conf : null;
        if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number') return null;
        const base = PrayerTimes.METHODS[p.base] ? p.base : 'mwl';
        return {
            lat: p.lat, lon: p.lon, tz: p.tz || undefined, base, method: PrayerTimes.METHODS[conf.method] ? conf.method : base,
            asr: conf.asr === 'hanafi' ? 'hanafi' : 'standard', offsets: conf.offsets || {}, highLat: conf.highLat || 'angle',
            place: L(p.ar, p.en) || '', mode: conf.mode
        };
    }
    function save(patch) { conf = { ...conf, ...patch }; write(KEY, conf); refresh(); }

    // ---------- بطاقة «الصلاة والقبلة» بالإعدادات العامة ----------
    function paintSetting() {
        const p = $('pr-set-status'); if (!p) return;
        const c = config();
        p.textContent = !c ? L('اختار بلدك ومدينتك، أو خلّيها من موقعك', 'Choose your city, or use your location')
            : c.mode === 'auto' ? L('من موقعك', 'From your location') + (c.place ? ': ' + c.place : '') : c.place;
    }
    async function openSettings() {
        try { await load(); } catch (e) { Toast.show(L('ما قدرنا نفتح الإعدادات. تأكد من النت وجرّب مرة تانية.', 'Could not open the settings. Check your connection and try again.')); return; }
        PrayerPage.openSettings();
    }
    function saveLoc(v) { loc = v; write(LOC, loc); refresh(); }

    // ---------- النصوص ----------
    const time = (ms, tz) => new Date(ms).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: tz });
    const count = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n <= 10 ? n + ' ' + few : n + ' ' + many;
    function left(ms) {
        const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60), r = m % 60;
        if (en) return 'in ' + [h && h + 'h', r && r + 'm'].filter(Boolean).join(' ');
        return 'باقي ' + [h && count(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة'), r && count(r, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة')].filter(Boolean).join(' و');
    }

    // ---------- سطر الرئيسية ----------
    function paintLine() {
        const b = $('pr-line'); if (!b) return;
        let s = null; const c = config();
        try { s = c && PrayerTimes.now(c); } catch (e) { s = null; }
        const on = !!(s && s.next);
        b.classList.toggle('is-set', on);
        $('pr-line-empty').hidden = on; $('pr-line-next').hidden = !on;
        if (!on) return;
        $('pr-line-name').textContent = name(s.next.key);
        $('pr-line-time').textContent = time(s.next.at, c.tz);
        $('pr-line-left').textContent = left(s.next.at - Date.now());
    }

    // ---------- تحديث كل دقيقة، بس والرئيسية أو صفحة الصلاة مفتوحة والتطبيق ظاهر ----------
    let timer = 0;
    const page = () => document.querySelector('.page-view.active-page')?.id;
    function tick() {
        clearTimeout(timer); timer = 0;
        const p = page();
        if (document.hidden || (p !== 'page-home' && p !== 'page-prayer')) return;
        if (p === 'page-home') paintLine(); else if (ready) PrayerPage.tick();
        if (config()) timer = setTimeout(tick, 6e4 - Date.now() % 6e4 + 60);
    }
    function refresh() { if (ready) PrayerPage.render(); paintSetting(); tick(); }

    // ---------- تحميل الصفحة عند أول فتح ----------
    let loading = null, ready = false;
    const script = n => new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = `assets/js/${n}.js`; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(n)); };
        document.head.append(s);
    });
    let cities = null;
    const loadCities = () => cities || (cities = script(FILES[0]).catch(e => { cities = null; throw e; }));
    function load() {
        return loading || (loading = Promise.all([loadCities(), script(FILES[1])]).then(() => { ready = true; }).catch(e => { loading = null; throw e; }));
    }
    async function show() {
        const wait = $('prayer-wait');
        if (!ready) {
            wait.hidden = false; wait.textContent = 'عم نجهّز المواقيت…';
            try { await load(); } catch (e) {
                wait.textContent = 'ما قدرنا نفتح المواقيت. تأكد من النت وجرّب مرة تانية.';
                return;
            }
        }
        wait.hidden = true;
        if (page() === 'page-prayer') { PrayerPage.show(); tick(); }
    }
    // core.js ← navigateTo
    function onNav(to, from) {
        if (from === 'prayer' && to !== 'prayer' && ready) PrayerPage.hide();
        if (to === 'prayer') show(); else tick();
        if (to === 'settings') paintSetting();
    }

    // ---------- الموقع ----------
    const position = opt => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, no, opt) : no({ code: 2 }));
    async function locate(quiet) {
        const p = await position({ enableHighAccuracy: false, timeout: quiet ? 15000 : 25000, maximumAge: quiet ? 36e5 : 0 });
        // 3 خانات (حوالي 100 متر): أدق من هيك ما بيفرق لا بالوقت ولا بالقبلة
        const lat = Math.round(p.coords.latitude * 1e3) / 1e3, lon = Math.round(p.coords.longitude * 1e3) / 1e3, tz = zone();
        const same = loc && loc.tz === tz && Math.abs(loc.lat - lat) < .03 && Math.abs(loc.lon - lon) < .03;
        if (quiet && same) { loc.at = Date.now(); write(LOC, loc); return; }
        await loadCities();
        if (quiet && conf.mode !== 'auto') return; // بدّل لمدينة بإيدو وإحنا عم نحدّد
        const near = PrayerCities.near(lat, lon) || { ar: '', en: '' };
        const home = PrayerCities.countryForZone(tz), country = home ? home.id : tz, was = conf.mode === 'auto' ? loc && loc.country : conf.country;
        // بلد جديد: طريقة الحساب وفرق الدقايق كانوا لمسجد ببلد تاني
        if (was && was !== country && (conf.method || Object.values(conf.offsets || {}).some(Boolean))) {
            conf = { ...conf, method: null, offsets: {} };
            Toast.show('رجعت طريقة الحساب وفرق الدقايق للأصل، لأن البلد تغيّر', 4500);
        }
        if (!quiet) conf = { ...conf, mode: 'auto' };
        write(KEY, conf);
        saveLoc({ lat, lon, tz, country, ar: near.ar, en: near.en, base: PrayerCities.methodForZone(tz), at: Date.now() });
    }
    async function quietLocate() {
        if (conf.mode !== 'auto' || !loc || document.hidden) return;
        if (Date.now() - (loc.at || 0) < STALE && loc.tz === zone()) return;
        try {
            const s = await navigator.permissions.query({ name: 'geolocation' });
            if (s.state === 'granted') await locate(true);
        } catch (e) {} // متصفح ما بيقول حالة الإذن: ما منسأل، بيضل آخر موقع محفوظ
    }

    function init() {
        paintLine(); paintSetting(); tick();
        $('pr-set-open')?.addEventListener('click', openSettings);
        document.addEventListener('visibilitychange', () => {
            if (ready) PrayerPage.visibility();
            tick();
            if (!document.hidden) quietLocate();
        });
        setTimeout(quietLocate, 4000);
    }
    return { init, onNav, config, save, locate, zone, name, time, left, L, en, conf: () => conf, loc: () => loc };
})();
