/* =====================================================================
 * مُذكّر — prayer-cities.js
 * البلدان والمدن لمواقيت الصلاة، وأسماء طرق الحساب. بيتحمّل بس لما تنفتح صفحة «الصلاة» (prayer.js ← load).
 * البلد: [الرمز، عربي، إنجليزي، طريقة الحساب (prayer-times.js ← METHODS)، المنطقة الزمنية، المدن]
 * المدينة: [عربي، إنجليزي، عرض، طول، منطقة زمنية إذا غير البلد]
 * الفحص: node tools/test-prayer.mjs (المناطق الزمنية صحيحة، والظهر بكل مدينة بوقت منطقي)
 * ===================================================================== */
var PrayerCities = (function () {
    'use strict';
    var RAW = [
        ['sy', 'سوريا', 'Syria', 'syria', 'Asia/Damascus', [
            ['دمشق', 'Damascus', 33.513, 36.292], ['حلب', 'Aleppo', 36.202, 37.134], ['حمص', 'Homs', 34.732, 36.714], ['حماة', 'Hama', 35.132, 36.758],
            ['اللاذقية', 'Latakia', 35.531, 35.791], ['طرطوس', 'Tartus', 34.889, 35.887], ['إدلب', 'Idlib', 35.931, 36.634], ['دير الزور', 'Deir ez-Zor', 35.336, 40.141],
            ['الرقة', 'Raqqa', 35.951, 39.009], ['الحسكة', 'Al-Hasakah', 36.502, 40.748], ['القامشلي', 'Qamishli', 37.052, 41.231], ['درعا', 'Daraa', 32.619, 36.102],
            ['السويداء', 'As-Suwayda', 32.709, 36.569], ['القنيطرة', 'Quneitra', 33.126, 35.824], ['تدمر', 'Palmyra', 34.561, 38.267], ['منبج', 'Manbij', 36.528, 37.955],
            ['دوما', 'Douma', 33.572, 36.402], ['البوكمال', 'Al-Bukamal', 34.453, 40.919]]],
        ['sa', 'السعودية', 'Saudi Arabia', 'makkah', 'Asia/Riyadh', [
            ['مكة المكرمة', 'Makkah', 21.427, 39.826], ['المدينة المنورة', 'Madinah', 24.469, 39.614], ['الرياض', 'Riyadh', 24.688, 46.722], ['جدة', 'Jeddah', 21.543, 39.173],
            ['الدمام', 'Dammam', 26.434, 50.103], ['الخبر', 'Khobar', 26.279, 50.208], ['الأحساء', 'Al-Ahsa', 25.365, 49.587], ['الجبيل', 'Jubail', 27.004, 49.660],
            ['الطائف', 'Taif', 21.270, 40.416], ['بريدة', 'Buraidah', 26.326, 43.975], ['تبوك', 'Tabuk', 28.384, 36.555], ['حائل', 'Hail', 27.522, 41.691],
            ['أبها', 'Abha', 18.216, 42.505], ['خميس مشيط', 'Khamis Mushait', 18.306, 42.729], ['جازان', 'Jazan', 16.889, 42.551], ['نجران', 'Najran', 17.493, 44.128],
            ['ينبع', 'Yanbu', 24.089, 38.062], ['الباحة', 'Al Bahah', 20.013, 41.468], ['سكاكا', 'Sakaka', 29.970, 40.206], ['عرعر', 'Arar', 30.975, 41.038], ['حفر الباطن', 'Hafar Al-Batin', 28.433, 45.971]]],
        ['ae', 'الإمارات', 'United Arab Emirates', 'uae', 'Asia/Dubai', [
            ['أبوظبي', 'Abu Dhabi', 24.454, 54.377], ['دبي', 'Dubai', 25.205, 55.271], ['الشارقة', 'Sharjah', 25.346, 55.421], ['عجمان', 'Ajman', 25.406, 55.513],
            ['العين', 'Al Ain', 24.191, 55.761], ['رأس الخيمة', 'Ras Al Khaimah', 25.789, 55.943], ['الفجيرة', 'Fujairah', 25.129, 56.327], ['أم القيوين', 'Umm Al Quwain', 25.565, 55.555]]],
        ['jo', 'الأردن', 'Jordan', 'jordan', 'Asia/Amman', [
            ['عمّان', 'Amman', 31.954, 35.911], ['إربد', 'Irbid', 32.556, 35.850], ['الزرقاء', 'Zarqa', 32.073, 36.088], ['العقبة', 'Aqaba', 29.527, 35.008], ['المفرق', 'Mafraq', 32.343, 36.208], ['الكرك', 'Karak', 31.185, 35.705], ['السلط', 'Salt', 32.039, 35.727], ['معان', 'Maan', 30.196, 35.734]]],
        ['ps', 'فلسطين', 'Palestine', 'karachi', 'Asia/Hebron', [
            ['القدس', 'Jerusalem', 31.778, 35.235, 'Asia/Jerusalem'], ['غزة', 'Gaza', 31.502, 34.467, 'Asia/Gaza'], ['رام الله', 'Ramallah', 31.903, 35.204], ['الخليل', 'Hebron', 31.529, 35.094], ['نابلس', 'Nablus', 32.221, 35.254],
            ['جنين', 'Jenin', 32.460, 35.301], ['طولكرم', 'Tulkarm', 32.310, 35.029], ['بيت لحم', 'Bethlehem', 31.705, 35.203], ['خان يونس', 'Khan Yunis', 31.346, 34.306, 'Asia/Gaza'], ['رفح', 'Rafah', 31.297, 34.244, 'Asia/Gaza'], ['حيفا', 'Haifa', 32.794, 34.990, 'Asia/Jerusalem'], ['الناصرة', 'Nazareth', 32.700, 35.297, 'Asia/Jerusalem']]],
        ['lb', 'لبنان', 'Lebanon', 'karachi', 'Asia/Beirut', [
            ['بيروت', 'Beirut', 33.894, 35.502], ['طرابلس', 'Tripoli', 34.437, 35.850], ['صيدا', 'Sidon', 33.557, 35.373], ['صور', 'Tyre', 33.273, 35.194], ['بعلبك', 'Baalbek', 34.006, 36.218], ['زحلة', 'Zahle', 33.847, 35.902]]],
        ['iq', 'العراق', 'Iraq', 'iraq', 'Asia/Baghdad', [
            ['بغداد', 'Baghdad', 33.315, 44.366], ['البصرة', 'Basra', 30.508, 47.783], ['الموصل', 'Mosul', 36.340, 43.130], ['أربيل', 'Erbil', 36.191, 44.009], ['كركوك', 'Kirkuk', 35.468, 44.392], ['السليمانية', 'Sulaymaniyah', 35.565, 45.433],
            ['دهوك', 'Duhok', 36.867, 42.988], ['الرمادي', 'Ramadi', 33.426, 43.299], ['الفلوجة', 'Fallujah', 33.353, 43.786], ['تكريت', 'Tikrit', 34.607, 43.678], ['سامراء', 'Samarra', 34.198, 43.874], ['بعقوبة', 'Baqubah', 33.745, 44.644], ['النجف', 'Najaf', 31.996, 44.331], ['كربلاء', 'Karbala', 32.616, 44.025], ['الناصرية', 'Nasiriyah', 31.058, 46.257]]],
        ['kw', 'الكويت', 'Kuwait', 'kuwait', 'Asia/Kuwait', [
            ['مدينة الكويت', 'Kuwait City', 29.376, 47.977], ['الجهراء', 'Al Jahra', 29.338, 47.658], ['الأحمدي', 'Al Ahmadi', 29.077, 48.084]]],
        ['qa', 'قطر', 'Qatar', 'qatar', 'Asia/Qatar', [
            ['الدوحة', 'Doha', 25.285, 51.531], ['الوكرة', 'Al Wakrah', 25.171, 51.603], ['الخور', 'Al Khor', 25.684, 51.506]]],
        ['bh', 'البحرين', 'Bahrain', 'bahrain', 'Asia/Bahrain', [
            ['المنامة', 'Manama', 26.228, 50.586], ['المحرق', 'Muharraq', 26.257, 50.612], ['الرفاع', 'Riffa', 26.130, 50.555]]],
        ['om', 'عُمان', 'Oman', 'oman', 'Asia/Muscat', [
            ['مسقط', 'Muscat', 23.588, 58.383], ['صلالة', 'Salalah', 17.015, 54.092], ['صحار', 'Sohar', 24.347, 56.709], ['نزوى', 'Nizwa', 22.933, 57.531], ['صور', 'Sur', 22.567, 59.529], ['البريمي', 'Al Buraimi', 24.251, 55.793]]],
        ['ye', 'اليمن', 'Yemen', 'mwl', 'Asia/Aden', [
            ['صنعاء', 'Sanaa', 15.369, 44.191], ['عدن', 'Aden', 12.785, 45.019], ['تعز', 'Taiz', 13.579, 44.021], ['الحديدة', 'Al Hudaydah', 14.798, 42.954], ['المكلا', 'Mukalla', 14.542, 49.124], ['إب', 'Ibb', 13.967, 44.183], ['مأرب', 'Marib', 15.463, 45.326], ['سيئون', 'Seiyun', 15.943, 48.787]]],
        ['eg', 'مصر', 'Egypt', 'egypt', 'Africa/Cairo', [
            ['القاهرة', 'Cairo', 30.044, 31.236], ['الإسكندرية', 'Alexandria', 31.200, 29.919], ['الجيزة', 'Giza', 30.013, 31.209], ['بورسعيد', 'Port Said', 31.265, 32.302], ['السويس', 'Suez', 29.967, 32.550], ['المنصورة', 'Mansoura', 31.041, 31.380], ['طنطا', 'Tanta', 30.787, 31.000], ['الزقازيق', 'Zagazig', 30.588, 31.502],
            ['الفيوم', 'Faiyum', 29.310, 30.842], ['المنيا', 'Minya', 28.110, 30.750], ['أسيوط', 'Asyut', 27.181, 31.184], ['سوهاج', 'Sohag', 26.557, 31.695], ['الأقصر', 'Luxor', 25.687, 32.640], ['أسوان', 'Aswan', 24.089, 32.900], ['الغردقة', 'Hurghada', 27.257, 33.812]]],
        ['sd', 'السودان', 'Sudan', 'karachi', 'Africa/Khartoum', [
            ['الخرطوم', 'Khartoum', 15.501, 32.560], ['أم درمان', 'Omdurman', 15.645, 32.478], ['بورتسودان', 'Port Sudan', 19.616, 37.216], ['كسلا', 'Kassala', 15.451, 36.400], ['الأبيض', 'El Obeid', 13.184, 30.217], ['نيالا', 'Nyala', 12.049, 24.881], ['ود مدني', 'Wad Madani', 14.401, 33.520]]],
        ['ly', 'ليبيا', 'Libya', 'karachi', 'Africa/Tripoli', [
            ['طرابلس', 'Tripoli', 32.887, 13.191], ['بنغازي', 'Benghazi', 32.119, 20.087], ['مصراتة', 'Misrata', 32.375, 15.093], ['سبها', 'Sabha', 27.038, 14.428], ['طبرق', 'Tobruk', 32.084, 23.976], ['البيضاء', 'Bayda', 32.763, 21.755]]],
        ['tn', 'تونس', 'Tunisia', 'tunisia', 'Africa/Tunis', [
            ['تونس العاصمة', 'Tunis', 36.807, 10.181], ['صفاقس', 'Sfax', 34.741, 10.760], ['سوسة', 'Sousse', 35.825, 10.637], ['القيروان', 'Kairouan', 35.678, 10.096], ['بنزرت', 'Bizerte', 37.274, 9.874], ['قابس', 'Gabes', 33.882, 10.098], ['قفصة', 'Gafsa', 34.425, 8.784]]],
        ['dz', 'الجزائر', 'Algeria', 'algeria', 'Africa/Algiers', [
            ['الجزائر العاصمة', 'Algiers', 36.753, 3.059], ['وهران', 'Oran', 35.697, -0.633], ['قسنطينة', 'Constantine', 36.365, 6.615], ['عنابة', 'Annaba', 36.900, 7.767], ['سطيف', 'Setif', 36.190, 5.414], ['باتنة', 'Batna', 35.556, 6.174], ['تلمسان', 'Tlemcen', 34.878, -1.315], ['ورقلة', 'Ouargla', 31.950, 5.317], ['تمنراست', 'Tamanrasset', 22.785, 5.523]]],
        ['ma', 'المغرب', 'Morocco', 'morocco', 'Africa/Casablanca', [
            ['الرباط', 'Rabat', 34.021, -6.842], ['الدار البيضاء', 'Casablanca', 33.573, -7.590], ['فاس', 'Fes', 34.033, -5.000], ['مراكش', 'Marrakesh', 31.630, -7.981], ['طنجة', 'Tangier', 35.760, -5.834], ['أكادير', 'Agadir', 30.428, -9.598], ['مكناس', 'Meknes', 33.895, -5.555], ['وجدة', 'Oujda', 34.681, -1.908], ['العيون', 'Laayoune', 27.154, -13.203, 'Africa/El_Aaiun']]],
        ['mr', 'موريتانيا', 'Mauritania', 'mwl', 'Africa/Nouakchott', [['نواكشوط', 'Nouakchott', 18.079, -15.965], ['نواذيبو', 'Nouadhibou', 20.931, -17.035]]],
        ['so', 'الصومال', 'Somalia', 'mwl', 'Africa/Mogadishu', [['مقديشو', 'Mogadishu', 2.039, 45.344], ['هرجيسا', 'Hargeisa', 9.560, 44.065]]],
        ['dj', 'جيبوتي', 'Djibouti', 'mwl', 'Africa/Djibouti', [['جيبوتي', 'Djibouti', 11.589, 43.145]]],
        ['km', 'جزر القمر', 'Comoros', 'mwl', 'Indian/Comoro', [['موروني', 'Moroni', -11.702, 43.255]]],
        ['tr', 'تركيا', 'Turkey', 'turkey', 'Europe/Istanbul', [
            ['إسطنبول', 'Istanbul', 41.008, 28.978], ['أنقرة', 'Ankara', 39.934, 32.860], ['إزمير', 'Izmir', 38.419, 27.129], ['غازي عنتاب', 'Gaziantep', 37.066, 37.383], ['بورصة', 'Bursa', 40.183, 29.061], ['أنطاكيا', 'Antakya', 36.202, 36.160], ['مرسين', 'Mersin', 36.812, 34.641],
            ['أضنة', 'Adana', 37.000, 35.321], ['شانلي أورفا', 'Sanliurfa', 37.159, 38.797], ['كلس', 'Kilis', 36.718, 37.115], ['قونية', 'Konya', 37.871, 32.485], ['أنطاليا', 'Antalya', 36.897, 30.713], ['قيصري', 'Kayseri', 38.732, 35.485], ['طرابزون', 'Trabzon', 41.003, 39.717]]],
        ['de', 'ألمانيا', 'Germany', 'mwl', 'Europe/Berlin', [
            ['برلين', 'Berlin', 52.520, 13.405], ['هامبورغ', 'Hamburg', 53.551, 9.994], ['ميونخ', 'Munich', 48.137, 11.575], ['كولونيا', 'Cologne', 50.938, 6.960], ['فرانكفورت', 'Frankfurt', 50.110, 8.682], ['شتوتغارت', 'Stuttgart', 48.776, 9.183], ['دوسلدورف', 'Dusseldorf', 51.228, 6.773], ['دورتموند', 'Dortmund', 51.514, 7.465],
            ['إيسن', 'Essen', 51.456, 7.012], ['لايبزغ', 'Leipzig', 51.340, 12.375], ['بريمن', 'Bremen', 53.079, 8.802], ['هانوفر', 'Hanover', 52.376, 9.732], ['نورنبرغ', 'Nuremberg', 49.452, 11.077], ['مانهايم', 'Mannheim', 49.488, 8.466]]],
        ['se', 'السويد', 'Sweden', 'mwl', 'Europe/Stockholm', [
            ['ستوكهولم', 'Stockholm', 59.329, 18.069], ['يوتوبوري', 'Gothenburg', 57.709, 11.975], ['مالمو', 'Malmo', 55.605, 13.004], ['أوبسالا', 'Uppsala', 59.859, 17.639], ['لينشوبينغ', 'Linkoping', 58.411, 15.622], ['أوربرو', 'Orebro', 59.275, 15.213], ['هلسينبوري', 'Helsingborg', 56.047, 12.694], ['أوميو', 'Umea', 63.826, 20.263]]],
        ['nl', 'هولندا', 'Netherlands', 'mwl', 'Europe/Amsterdam', [
            ['أمستردام', 'Amsterdam', 52.370, 4.895], ['روتردام', 'Rotterdam', 51.924, 4.478], ['لاهاي', 'The Hague', 52.078, 4.300], ['أوترخت', 'Utrecht', 52.091, 5.122], ['آيندهوفن', 'Eindhoven', 51.441, 5.470], ['خرونينغن', 'Groningen', 53.219, 6.567]]],
        ['fr', 'فرنسا', 'France', 'france', 'Europe/Paris', [
            ['باريس', 'Paris', 48.857, 2.352], ['مارسيليا', 'Marseille', 43.297, 5.370], ['ليون', 'Lyon', 45.764, 4.836], ['تولوز', 'Toulouse', 43.605, 1.444], ['نيس', 'Nice', 43.710, 7.262], ['ستراسبورغ', 'Strasbourg', 48.573, 7.752], ['ليل', 'Lille', 50.629, 3.057], ['بوردو', 'Bordeaux', 44.838, -0.579]]],
        ['gb', 'بريطانيا', 'United Kingdom', 'mwl', 'Europe/London', [
            ['لندن', 'London', 51.507, -0.128], ['برمنغهام', 'Birmingham', 52.486, -1.890], ['مانشستر', 'Manchester', 53.481, -2.242], ['ليدز', 'Leeds', 53.801, -1.549], ['برادفورد', 'Bradford', 53.796, -1.759], ['غلاسكو', 'Glasgow', 55.864, -4.252], ['ليفربول', 'Liverpool', 53.408, -2.992], ['كارديف', 'Cardiff', 51.482, -3.179]]],
        ['us', 'أمريكا', 'United States', 'isna', 'America/New_York', [
            ['نيويورك', 'New York', 40.713, -74.006], ['واشنطن', 'Washington', 38.907, -77.037], ['ديترويت', 'Detroit', 42.331, -83.046, 'America/Detroit'], ['ديربورن', 'Dearborn', 42.322, -83.176, 'America/Detroit'], ['شيكاغو', 'Chicago', 41.878, -87.630, 'America/Chicago'], ['هيوستن', 'Houston', 29.760, -95.370, 'America/Chicago'],
            ['دالاس', 'Dallas', 32.777, -96.797, 'America/Chicago'], ['مينيابولس', 'Minneapolis', 44.978, -93.265, 'America/Chicago'], ['دنفر', 'Denver', 39.739, -104.990, 'America/Denver'], ['فينيكس', 'Phoenix', 33.448, -112.074, 'America/Phoenix'], ['لوس أنجلوس', 'Los Angeles', 34.052, -118.244, 'America/Los_Angeles'],
            ['سان دييغو', 'San Diego', 32.716, -117.161, 'America/Los_Angeles'], ['سياتل', 'Seattle', 47.606, -122.332, 'America/Los_Angeles'], ['أتلانتا', 'Atlanta', 33.749, -84.388], ['فيلادلفيا', 'Philadelphia', 39.953, -75.164], ['بوسطن', 'Boston', 42.360, -71.059], ['ميامي', 'Miami', 25.762, -80.192]]],
        ['ca', 'كندا', 'Canada', 'isna', 'America/Toronto', [
            ['تورنتو', 'Toronto', 43.653, -79.383], ['مونتريال', 'Montreal', 45.502, -73.567], ['أوتاوا', 'Ottawa', 45.422, -75.697], ['ميسيساغا', 'Mississauga', 43.589, -79.644], ['لندن أونتاريو', 'London, ON', 42.984, -81.246], ['وينيبيغ', 'Winnipeg', 49.895, -97.138, 'America/Winnipeg'],
            ['كالغاري', 'Calgary', 51.045, -114.072, 'America/Edmonton'], ['إدمونتون', 'Edmonton', 53.546, -113.494, 'America/Edmonton'], ['فانكوفر', 'Vancouver', 49.283, -123.121, 'America/Vancouver'], ['هاليفاكس', 'Halifax', 44.649, -63.576, 'America/Halifax']]]
    ];
    var COUNTRIES = RAW.map(function (c) {
        return { id: c[0], ar: c[1], en: c[2], method: c[3], tz: c[4], cities: c[5].map(function (x) { return { ar: x[0], en: x[1], lat: x[2], lon: x[3], tz: x[4] || c[4] }; }) };
    });

    // الموقع التلقائي: البلد من المنطقة الزمنية للجهاز (مو من أقرب مدينة، لأنها بتغلط عالحدود)
    var EXTRA = { 'Asia/Karachi': 'karachi', 'Asia/Kolkata': 'karachi', 'Asia/Calcutta': 'karachi', 'Asia/Dhaka': 'karachi', 'Asia/Kabul': 'karachi', 'Asia/Istanbul': 'turkey', 'Turkey': 'turkey' };
    function methodForZone(tz) {
        for (var i = 0; i < COUNTRIES.length; i++) {
            var c = COUNTRIES[i];
            if (c.tz === tz || c.cities.some(function (x) { return x.tz === tz; })) return c.method;
        }
        return EXTRA[tz] || (/^America\/|^Pacific\/Honolulu/.test(tz || '') ? 'isna' : 'mwl');
    }
    function countryForZone(tz) {
        for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].tz === tz || COUNTRIES[i].cities.some(function (x) { return x.tz === tz; })) return COUNTRIES[i];
        return null;
    }
    // أقرب مدينة من القائمة (بس للاسم)، إذا أقرب من 30 كم
    function near(lat, lon) {
        var best = null, bd = 30, k = Math.PI / 180;
        COUNTRIES.forEach(function (c) {
            c.cities.forEach(function (x) {
                var dy = (x.lat - lat) * 111.2, dx = (x.lon - lon) * 111.2 * Math.cos(lat * k), d = Math.sqrt(dx * dx + dy * dy);
                if (d < bd) { bd = d; best = x; }
            });
        });
        return best ? { ar: best.ar, en: best.en } : null;
    }

    var METHOD_NAMES = {
        makkah: ['أم القرى (السعودية)', 'Umm al-Qura (Saudi Arabia)'], syria: ['أوقاف سوريا', 'Syria (Awqaf)'], uae: ['أوقاف الإمارات', 'UAE (Awqaf)'], mwl: ['رابطة العالم الإسلامي', 'Muslim World League'],
        egypt: ['الهيئة المصرية للمساحة', 'Egyptian Survey Authority'], karachi: ['جامعة كراتشي (18° / 18°)', 'Karachi (18° / 18°)'], jordan: ['أوقاف الأردن', 'Jordan (Awqaf)'], iraq: ['الوقف السني، العراق', 'Iraq (Sunni Endowment)'],
        kuwait: ['الكويت', 'Kuwait'], qatar: ['قطر', 'Qatar'], bahrain: ['البحرين', 'Bahrain'], oman: ['أوقاف عُمان', 'Oman (Awqaf)'], tunisia: ['تونس', 'Tunisia'], algeria: ['الجزائر', 'Algeria'], morocco: ['أوقاف المغرب', 'Morocco (Habous)'],
        turkey: ['ديانت، تركيا', 'Diyanet (Turkey)'], france: ['مسلمو فرنسا (12°)', 'Muslims of France (12°)'], isna: ['أمريكا الشمالية ISNA (15°)', 'North America ISNA (15°)']
    };
    return { COUNTRIES: COUNTRIES, METHOD_NAMES: METHOD_NAMES, methodForZone: methodForZone, countryForZone: countryForZone, near: near };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PrayerCities;
