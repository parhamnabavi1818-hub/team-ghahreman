// تیم قهرمان — داده‌های بازی: قهرمان‌ها، دشمن‌ها، قانون‌های مسابقه و رویدادها
// همه‌ی عددها اینجاست تا تنظیم توازن فقط در یک جا انجام شود.

// role: نقش برای رابط | hp: جان | dmg: آسیب هر ضربه | range: برد | cd: فاصله‌ی ضربه‌ها (ثانیه)
// model: فایل مدل | h: قد در دنیای بازی | tint: رنگ لبه برای جدا شدن قهرمان‌هایی که مدل مشترک دارند
export const HEROES = {
  rostam: { fa: 'رستم', role: 'سپر گروه', hp: 588, dmg: 34, range: 1.7, cd: 1.1, model: 'rostam_chibi', h: 1.7, art: 'rostam.webp', slam: true, prop: 'gorz', ab: 'slam', abFa: 'گرز گران', abD: 'هر سه ضربه گرز را به زمین می‌کوبد و همه‌ی دشمن‌های دور و برش آسیب می‌بینند' },
  arash: { fa: 'آرش کمانگیر', role: 'تیرانداز دوربرد', hp: 252, dmg: 24, range: 7.5, cd: 1.0, model: 'arash_chibi', h: 1.45, art: 'arash.webp', ranged: 'arrow', prop: 'bow', ab: 'pierce', abFa: 'تیر آرش', abD: 'هر چهار تیر، یک تیر زرین که از همه‌ی دشمن‌های سر راهش می‌گذرد' },
  gordafarid: { fa: 'گردآفرید', role: 'جنگجوی تند', hp: 336, dmg: 24, range: 1.6, cd: 0.6, model: 'gordafarid_chibi', h: 1.45, art: 'gordafarid.webp', fast: 1.1, prop: 'sword', ab: 'dash', abFa: 'یورش', abD: 'هر پنج ضربه به دل دشمن می‌پرد و با چرخش شمشیر همه‌ی اطرافش را می‌زند' },
  kaveh: { fa: 'کاوه آهنگر', role: 'سرعت گروه', hp: 378, dmg: 20, range: 1.6, cd: 1.0, model: 'kaveh_chibi', h: 1.55, art: 'kaveh.webp', aura: 'speed', prop: 'hammer', ab: 'banner', abFa: 'درفش کاویانی', abD: 'در نبرد درفش را برمی‌افرازد؛ آسیب همه‌ی گروه تا چند ثانیه بیشتر می‌شود' },
  zal: { fa: 'زال', role: 'درمانگر', hp: 280, dmg: 9, range: 5, cd: 1.0, model: 'zal_chibi', h: 1.45, art: 'zal.webp', heal: 12, ranged: 'spark', prop: 'feather', ab: 'feather', abFa: 'پر سیمرغ', abD: 'زخمی‌ترین هم‌گروه را با پر سیمرغ یک‌باره درمان می‌کند' },
  jamshid: { fa: 'جمشید', role: 'سکه‌ی بیشتر', hp: 294, dmg: 14, range: 5, cd: 1.0, model: 'jamshid_chibi', h: 1.5, art: 'jamshid.webp', coinBonus: 1, ranged: 'spark', spark: '#ffd35a', prop: 'cup', ab: 'chain', abFa: 'جام جم', abD: 'هر سه پرتو، از دشمن اول به دشمن دوم هم می‌جهد' }
};
export const HERO_KEYS = Object.keys(HEROES);
export const GOLD = { hp: 2.2, dmg: 2.2, scale: 1.3 };   // نسخه‌ی زرین (سه قهرمان یکسان)

export const FOES = {
  divcheh: { fa: 'دیوچه', hp: 60, dmg: 4, range: 1.4, cd: 1.3, coins: 2, model: 'divcheh_chibi', fb: 'goblin', h: 1.2, prop: 'club' },
  divSepid: { fa: 'دیو سپید', hp: 1600, dmg: 40, range: 2.6, cd: 1.6, coins: 6, gems: 8, model: 'divsepid_chibi', fb: 'yeti', h: 3.4, boss: true }
};

export const RULES = {
  matchSec: 240,          // طول مسابقه
  players: 10,            // تو + ۹ ربات
  maxSquad: 10,           // بیشترین قهرمان در گروه
  speed: 5.4,             // سرعت رهبر گروه (واحد در ثانیه)
  arenaR: 46,             // شعاع باغ
  chestCost: 2, chestStep: 1, chestMax: 6, chests: 20,
  campSize: 4, campRespawn: 18,
  bossAt: [150, 60],      // دیو سپید در این ثانیه‌های باقی‌مانده ظاهر می‌شود
  fogStart: 60, fogFrom: 44, fogTo: 10, fogDps: 0.03,   // مه دیو در دقیقه‌ی آخر؛ آسیب = سهم جان در ثانیه
  respawnSec: 3, dropOnWipe: 0.5, pvp: 0.45
};

export const EVENTS = [
  { k: 'cheap', fa: 'صندوقچه‌ها ارزان‌تر', d: 'هر صندوقچه یک سکه کمتر می‌خواهد' },
  { k: 'archers', fa: 'همه کماندار', d: 'همه با آرش کمانگیر شروع می‌کنند' },
  { k: 'simorgh', fa: 'باران گوهر سیمرغ', d: 'سیمرغ هر ۱۵ ثانیه گوهر می‌ریزد' }
];

export const BOT_NAMES = ['بردیا', 'نیلوفر', 'کیان', 'سارا', 'آرمان', 'مهسا', 'رهام', 'ترانه', 'پویا', 'یاسمن', 'بهراد', 'آیدا'];
export const COLORS = ['#38d0ff', '#e8503a', '#2f5bd8', '#5ac46a', '#b46ae8', '#e88a3a', '#f4f0e6', '#e86ab4', '#a8e83a', '#ff9a6a'];
export const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
