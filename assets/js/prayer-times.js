/* =====================================================================
 * مُذكّر — prayer-times.js
 * حساب مواقيت الصلاة وجهة القبلة: حساب فلكي بس، بلا DOM وبلا نت وبلا تخزين.
 * بيشتغل بالمتصفح (PrayerTimes) وبـ Node (require أو vm). الفحص: node tools/test-prayer.mjs
 *
 * الدخل: خط العرض والطول + يوم ميلادي + طريقة الحساب. الناتج: لحظات مطلقة (ms UTC)،
 * والعرض بتوقيت المدينة شغل يلي بينادي (Intl مع timeZone).
 *
 * زاوية الشمس تحت الأفق: الفجر والعشاء حسب الطريقة، الشروق والمغرب 0.833 (انكسار الضوء + نص قطر الشمس).
 * العصر: ظل الشي = طولو (الجمهور) أو طولين (الحنفي) + ظل الزوال.
 * ===================================================================== */
var PrayerTimes = (function () {
    'use strict';
    var RAD = Math.PI / 180, DAY = 864e5, MIN = 6e4;
    var KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
    var PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

    /* الطرق. fajr / isha: زاوية. ishaMin: دقايق بعد المغرب (ramadanMin برمضان).
     * adj: الدقايق يلي بيزيدها التقويم الرسمي نفسو (تمكين)، فوق الحساب. */
    var METHODS = {
        mwl: { fajr: 18, isha: 17 },
        makkah: { fajr: 18.5, ishaMin: 90, ramadanMin: 120 },
        egypt: { fajr: 19.5, isha: 17.5 },
        karachi: { fajr: 18, isha: 18 },
        isna: { fajr: 15, isha: 15 },
        syria: { fajr: 18, isha: 17, adj: { maghrib: 2 } },
        uae: { fajr: 18.2, isha: 18.2, adj: { sunrise: -3, dhuhr: 3, maghrib: 3 } },
        jordan: { fajr: 18, isha: 18, adj: { sunrise: -7, maghrib: 7 } },
        iraq: { fajr: 18, isha: 17, adj: { dhuhr: 4, asr: 3, maghrib: 3 } },
        kuwait: { fajr: 18, isha: 17.5 },
        qatar: { fajr: 18, ishaMin: 90, adj: { maghrib: 2 } },
        bahrain: { fajr: 18, ishaMin: 90 },
        oman: { fajr: 18, isha: 18, adj: { dhuhr: 5, asr: 5, maghrib: 5 } },
        algeria: { fajr: 18, isha: 17, adj: { maghrib: 3 } },
        tunisia: { fajr: 18, isha: 18, adj: { dhuhr: 7, maghrib: 3 } },
        morocco: { fajr: 19, isha: 17, adj: { sunrise: -3, dhuhr: 5, maghrib: 5 } },
        turkey: { fajr: 18, isha: 17, adj: { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 } },
        france: { fajr: 12, isha: 12 }
    };
    function mod(a, n) { a %= n; return a < 0 ? a + n : a; }

    // ميل الشمس ومعادلة الوقت (Astronomical Almanac، الدقة أحسن من دقيقة قوس لعشرات السنين)
    function sun(ms) {
        var d = ms / DAY + 2440587.5 - 2451545;
        var g = mod(357.529 + 0.98560028 * d, 360) * RAD, q = mod(280.459 + 0.98564736 * d, 360);
        var L = mod(q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g), 360) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
        var ra = mod(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD, 360);
        var eqt = mod(q - ra + 180, 360) - 180; // بالدرجات
        return { decl: Math.asin(Math.sin(e) * Math.sin(L)), eqt: eqt * 4 * MIN };
    }

    function transit(base, lon) {
        var t = base + DAY / 2 - lon * 4 * MIN;
        for (var i = 0; i < 2; i++) t = base + DAY / 2 - lon * 4 * MIN - sun(t).eqt;
        return t;
    }
    // اللحظة يلي بتكون فيها الشمس بارتفاع معيّن. side: -1 قبل الظهر، 1 بعدو. NaN إذا ما بتوصل لهالارتفاع
    function atAltitude(base, lat, lon, side, altOf) {
        var noon = transit(base, lon), t = noon + side * DAY / 4, p = lat * RAD;
        for (var i = 0; i < 5; i++) {
            var s = sun(t), a = altOf(s.decl) * RAD;
            var c = (Math.sin(a) - Math.sin(p) * Math.sin(s.decl)) / (Math.cos(p) * Math.cos(s.decl));
            if (!(c >= -1 && c <= 1)) return NaN;
            t = base + DAY / 2 - lon * 4 * MIN - s.eqt + side * Math.acos(c) / RAD * 4 * MIN;
        }
        return t;
    }
    var fixed = function (deg) { return function () { return deg; }; };

    // حصة من الليل للفجر والعشاء لما الشفق ما بيغيب (أو بيطوّل كتير) بخطوط العرض العالية
    function nightPortion(rule, angle) { return rule === 'middle' ? 1 / 2 : rule === 'seventh' ? 1 / 7 : angle / 60; }

    var fmtCache = {};
    function formatter(tz, umalqura) {
        var k = (tz || '') + (umalqura ? '|h' : '');
        if (!fmtCache[k]) {
            var o = { year: 'numeric', month: 'numeric', day: 'numeric' };
            if (!umalqura) { o.hour = 'numeric'; o.minute = 'numeric'; o.hourCycle = 'h23'; }
            if (tz) o.timeZone = tz;
            fmtCache[k] = new Intl.DateTimeFormat(umalqura ? 'en-u-ca-islamic-umalqura-nu-latn' : 'en-u-nu-latn', o);
        }
        return fmtCache[k];
    }
    // اليوم والساعة على حيط مدينة (tz فاضي = توقيت الجهاز)
    function wall(ms, tz) {
        var r = {};
        formatter(tz).formatToParts(new Date(ms)).forEach(function (p) { if (p.type !== 'literal') r[p.type] = Number(p.value); });
        return { y: r.year, m: r.month, d: r.day, h: r.hour, min: r.minute };
    }
    function shift(date, n) {
        var d = new Date(Date.UTC(date.y, date.m - 1, date.d) + n * DAY);
        return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
    }
    // رمضان حسب تقويم أم القرى نفسو (مو حسب تصحيح المستخدم للتاريخ الهجري)
    function isRamadan(date) {
        try {
            var f = formatter('UTC', true);
            if (!/umalqura/.test(f.resolvedOptions().calendar)) throw 0;
            var r = 0;
            f.formatToParts(new Date(Date.UTC(date.y, date.m - 1, date.d, 12))).forEach(function (p) { if (p.type === 'month') r = Number(p.value); });
            return r === 9;
        } catch (e) { // متصفح بلا تقويم أم القرى: الهجري الحسابي (ممكن يفرق يوم)
            var n = Math.floor(Date.UTC(date.y, date.m - 1, date.d) / DAY) + 2440588 - 1948440 + 10632;
            n = n - 10631 * Math.floor((n - 1) / 10631) + 354;
            var j = Math.floor((10985 - n) / 5316) * Math.floor(50 * n / 17719) + Math.floor(n / 5670) * Math.floor(43 * n / 15238);
            n = n - Math.floor((30 - j) / 15) * Math.floor(17719 * j / 50) - Math.floor(j / 16) * Math.floor(15238 * j / 43) + 29;
            return Math.floor(24 * n / 709) === 9;
        }
    }

    /* مواقيت يوم واحد.
     * cfg: { lat, lon, tz?, method: اسم من METHODS أو كائن بنفس الشكل, asr: 'standard' | 'hanafi',
     *        offsets?: { fajr: 2, … } بالدقايق, highLat: 'angle' | 'seventh' | 'middle' }
     * الناتج: { date, fajr, sunrise, dhuhr, asr, maghrib, isha (ms UTC على الدقيقة), estimated, polar }
     *   estimated: الفجر أو العشاء تقدير (الشفق ما بيغيب)، polar: الشمس ما بتشرق أو ما بتغيب، فانحسبت على خط عرض 45 */
    function day(cfg, date) {
        var lat = Number(cfg.lat), lon = Number(cfg.lon);
        if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) throw new RangeError('PrayerTimes: bad coordinates');
        var M = typeof cfg.method === 'object' && cfg.method ? cfg.method : METHODS[cfg.method] || METHODS.mwl;
        var base = Date.UTC(date.y, date.m - 1, date.d);
        // مناطق توقيتها بعيد عن خط طولها (متل كيريباتي): ظهر «اليوم» ممكن يكون بيوم UTC تاني
        var w = wall(transit(base, lon), cfg.tz), diff = Date.UTC(w.y, w.m - 1, w.d) - base;
        if (diff) base -= diff;

        var rise = atAltitude(base, lat, lon, -1, fixed(-0.833)), set = atAltitude(base, lat, lon, 1, fixed(-0.833)), polar = false;
        if (isNaN(rise) || isNaN(set)) {
            polar = true; lat = lat < 0 ? -45 : 45;
            rise = atAltitude(base, lat, lon, -1, fixed(-0.833)); set = atAltitude(base, lat, lon, 1, fixed(-0.833));
        }
        var shadow = cfg.asr === 'hanafi' ? 2 : 1, p = lat * RAD;
        var asr = atAltitude(base, lat, lon, 1, function (decl) { return Math.atan(1 / (shadow + Math.tan(Math.abs(p - decl)))) / RAD; });
        var fajr = atAltitude(base, lat, lon, -1, fixed(-M.fajr)), isha = M.ishaMin ? NaN : atAltitude(base, lat, lon, 1, fixed(-M.isha));
        var night = DAY - (set - rise), rule = cfg.highLat || 'angle', estimated = polar;
        // خطوط العرض العادية: الشفق دايمًا بيغيب، فالقاعدة ما بتتدخل. فوق 45 بتحدّد أقصى بُعد عن الشروق والغروب
        var high = Math.abs(lat) > 45, cap = nightPortion(rule, M.fajr) * night;
        if (isNaN(fajr) || (high && rise - fajr > cap)) { fajr = rise - cap; estimated = true; }
        if (!M.ishaMin) {
            cap = nightPortion(rule, M.isha) * night;
            if (isNaN(isha) || (high && isha - set > cap)) { isha = set + cap; estimated = true; }
        }
        var raw = { fajr: fajr, sunrise: rise, dhuhr: transit(base, lon), asr: asr, maghrib: set, isha: isha };
        var out = { date: { y: date.y, m: date.m, d: date.d }, estimated: estimated, polar: polar }, adj = M.adj || {}, off = cfg.offsets || {};
        var round = function (t) { return Math.round(t / MIN) * MIN; };
        KEYS.forEach(function (k) { if (k !== 'isha' || !M.ishaMin) out[k] = round(raw[k]) + (adj[k] || 0) * MIN; });
        // العشاء بالدقايق بينعدّ من المغرب المعلن (مع تمكينو)، ومو من فرق الدقايق يلي حاطو المستخدم للمغرب
        if (M.ishaMin) out.isha = out.maghrib + (M.ramadanMin && isRamadan(date) ? M.ramadanMin : M.ishaMin) * MIN + (adj.isha || 0) * MIN;
        KEYS.forEach(function (k) { out[k] += Math.round(Number(off[k]) || 0) * MIN; });
        return out;
    }

    // «اليوم» بالمدينة، والصلاة الجاية (بتفوت على مبارح وبكرا: العشاء ممكن يكون بعد نص الليل، وبعد العشاء الجاية فجر بكرا)
    function now(cfg, ms) {
        ms = ms == null ? Date.now() : ms;
        var w = wall(ms, cfg.tz), today = day(cfg, w), next = null;
        [-1, 0, 1].forEach(function (n) {
            var t = n ? day(cfg, shift(w, n)) : today;
            PRAYERS.forEach(function (k) { if (t[k] > ms && (!next || t[k] < next.at)) next = { key: k, at: t[k], day: n }; });
        });
        return { today: today, next: next, wall: w };
    }

    // ---------- القبلة ----------
    var KAABA = { lat: 21.422487, lon: 39.826206 };
    // الاتجاه على الدائرة العظمى، بالدرجات من الشمال الحقيقي مع عقارب الساعة
    function qibla(lat, lon) {
        var a = lat * RAD, b = KAABA.lat * RAD, dl = (KAABA.lon - lon) * RAD;
        return mod(Math.atan2(Math.sin(dl), Math.cos(a) * Math.tan(b) - Math.sin(a) * Math.cos(dl)) / RAD, 360);
    }
    function distanceKm(lat, lon) {
        var a = lat * RAD, b = KAABA.lat * RAD, s1 = Math.sin((b - a) / 2), s2 = Math.sin((KAABA.lon - lon) * RAD / 2);
        return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(a) * Math.cos(b) * s2 * s2)));
    }

    return { METHODS: METHODS, KEYS: KEYS, PRAYERS: PRAYERS, KAABA: KAABA, day: day, now: now, wall: wall, shift: shift, isRamadan: isRamadan, qibla: qibla, distanceKm: distanceKm };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PrayerTimes;
