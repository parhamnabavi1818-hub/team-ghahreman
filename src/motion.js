// تیم قهرمان — انیمیشن‌های قهرمان‌های سرکوچک، نوشته‌شده در خود بازی (جای کلیدهای ساده‌ی Blender)
// هر حالت: زاویه‌های هر استخوان به درجه در فضای محلی استخوان (همان قرارداد Blender: Euler XYZ ⇒ در three ترتیب ZYX)
// جابه‌جایی لگن بر حسب قد مدل (h). اصل‌ها: آمادگی پیش از ضربه، ضربه‌ی تند، دنباله و نشست، کش و فشار.
import * as THREE from 'three';

const FPS = 30, D = Math.PI / 180;
const BONES = ['pelvis', 'spine', 'chest', 'head', 'upperarmL', 'forearmL', 'handL', 'upperarmR', 'forearmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const ease = {
  lin: t => t, inOut: t => t * t * (3 - 2 * t), out: t => 1 - (1 - t) ** 3, in: t => t * t * t,
  back: t => { const c = 2.2; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }
};

// ---------- حالت‌های پایه ----------
const ARMS_DOWN = { upperarmL: [0, 0, 6], upperarmR: [0, 0, -6], forearmL: [12, 0, 0], forearmR: [12, 0, 0] };
const P = (...a) => Object.assign({}, ...a);

// چرخه‌ها: تابع فاز (۰ تا ۱) ⇒ حالت
function idlePose(p) {
  const s = Math.sin(p * 2 * Math.PI), c = Math.cos(p * 2 * Math.PI), s2 = Math.sin(p * 4 * Math.PI);
  return P(ARMS_DOWN, {
    pelvis: [0, 3 * c, 0], 'pelvis.loc': [0, 0.012 * (0.5 + 0.5 * s2), 0], spine: [1.5 * s2, 0, 0], chest: [2.5 * s2, -2 * c, 0], head: [-2 * s2, 3 * c, 2 * s],
    upperarmL: [2 * s, 0, 7 + 3 * s2], upperarmR: [-2 * s, 0, -7 - 3 * s2], forearmL: [14 + 4 * s2, 0, 0], forearmR: [14 + 4 * s2, 0, 0],
    thighL: [0, 0, 1], thighR: [0, 0, -1]
  });
}
function runPose(p, k = 1) {
  const a = p * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), b = Math.abs(Math.sin(a)), lean = 10 * k;
  const back = x => Math.max(0, x);
  return {
    pelvis: [lean, 9 * s * k, 0], 'pelvis.loc': [0, (0.06 * b - 0.02) * k, 0], spine: [lean * 0.3, -6 * s * k, 0], chest: [lean * 0.25, -12 * s * k, 2 * c * k], head: [-lean * 1.1, 8 * s * k, 0],
    thighL: [-42 * s * k, 0, 0], thighR: [42 * s * k, 0, 0],
    shinL: [-(12 + 58 * back(s) * k), 0, 0], shinR: [-(12 + 58 * back(-s) * k), 0, 0],
    footL: [12 * s * k, 0, 0], footR: [-12 * s * k, 0, 0],
    upperarmL: [58 * s * k, 0, 14], upperarmR: [-58 * s * k, 0, -14], forearmL: [55 + 20 * back(s) * k, 0, 0], forearmR: [55 + 20 * back(-s) * k, 0, 0]
  };
}
function victoryPose(p) {
  // دو پرش با مشت گره‌کرده؛ زاویه‌ی شانه زیر ۶۰ تا مش شانه کش نیاید
  const q = (p * 2) % 1, up = q < 0.25 ? -0.035 * ease.inOut(q / 0.25) : q < 0.55 ? -0.035 + 0.15 * ease.out((q - 0.25) / 0.3) : 0.115 * (1 - ease.in((q - 0.55) / 0.45));
  const crouch = q < 0.25 ? q / 0.25 : q < 0.4 ? 1 - (q - 0.25) / 0.15 : 0, air = up > 0.02 ? 1 : 0, side = p < 0.5 ? 1 : -1;
  return {
    'pelvis.loc': [0, up, 0], pelvis: [6 * crouch, 0, 0], chest: [-10 * air + 6 * crouch, 8 * side, 0], head: [-12 * air, -6 * side, 0],
    thighL: [30 * crouch + 12 * air, 0, 4], thighR: [30 * crouch + 12 * air, 0, -4], shinL: [-55 * crouch - 25 * air, 0, 0], shinR: [-55 * crouch - 25 * air, 0, 0], footL: [20 * crouch, 0, 0], footR: [20 * crouch, 0, 0],
    upperarmL: [side > 0 ? 25 : 12, 0, side > 0 ? 55 : 30], forearmL: [0, 0, side > 0 ? 125 : 95],
    upperarmR: [side < 0 ? 25 : 12, 0, side < 0 ? -55 : -30], forearmR: [0, 0, side < 0 ? -125 : -95]
  };
}

// کلیدها: [فریم، حالت، شیب رسیدن به این کلید]
const KEYS = {
  // ضربه‌ی نزدیک: آمادگی (چرخش تنه به عقب، سلاح بالا)، ضربه‌ی تند با گام جلو، دنباله، نشست
  SwordSlash: { len: 22, keys: [
    [0, P(ARMS_DOWN), 'lin'],
    [7, { upperarmR: [110, 0, -38], forearmR: [55, 0, 0], upperarmL: [-10, 0, 30], forearmL: [30, 0, 0], chest: [-10, 30, 0], spine: [-3, 8, 0], pelvis: [0, 12, 0], head: [6, -20, 0], 'pelvis.loc': [0, -0.02, 0], thighR: [-12, 0, 0], shinR: [-20, 0, 0] }, 'inOut'],
    [10, { upperarmR: [22, 0, -14], forearmR: [6, 0, 0], upperarmL: [-22, 0, 24], forearmL: [20, 0, 0], chest: [9, -28, 0], spine: [3, -10, 0], pelvis: [3, -12, 0], head: [-10, 16, 0], 'pelvis.loc': [0, -0.045, 0], thighL: [38, 0, 0], shinL: [-42, 0, 0], footL: [10, 0, 0], thighR: [-22, 0, 0], shinR: [-10, 0, 0] }, 'in'],
    [13, { upperarmR: [14, 0, -12], forearmR: [4, 0, 0], upperarmL: [-20, 0, 24], forearmL: [22, 0, 0], chest: [7, -24, 0], spine: [2, -8, 0], pelvis: [3, -10, 0], head: [-8, 13, 0], 'pelvis.loc': [0, -0.04, 0], thighL: [34, 0, 0], shinL: [-38, 0, 0], thighR: [-20, 0, 0], shinR: [-10, 0, 0] }, 'out'],
    [22, P(ARMS_DOWN), 'inOut']] },
  // پرتاب/تیر: کشیدن به عقب، رها کردن تند، پس‌زنی کوچک
  Shoot_OneHanded: { len: 20, keys: [
    [0, P(ARMS_DOWN), 'lin'],
    [7, { upperarmL: [82, 0, 12], forearmL: [6, 0, 0], upperarmR: [78, 0, -16], forearmR: [105, 0, 0], chest: [-4, 24, 0], spine: [0, 8, 0], pelvis: [0, 10, 0], head: [0, -26, 0], 'pelvis.loc': [0, -0.015, 0] }, 'inOut'],
    [9, { upperarmL: [84, 0, 12], forearmL: [4, 0, 0], upperarmR: [62, 0, -40], forearmR: [12, 0, 0], chest: [-10, 26, 0], spine: [-2, 8, 0], pelvis: [0, 10, 0], head: [-4, -26, 0], 'pelvis.loc': [0, -0.01, 0] }, 'in'],
    [12, { upperarmL: [70, 0, 14], forearmL: [10, 0, 0], upperarmR: [50, 0, -38], forearmR: [18, 0, 0], chest: [-6, 20, 0], pelvis: [0, 8, 0], head: [-2, -20, 0] }, 'out'],
    [20, P(ARMS_DOWN), 'inOut']] },
  // مرگ: تکان ضربه، افتادن به پشت، یک جهش کوچک روی زمین
  Death: { len: 40, keys: [
    [0, P(ARMS_DOWN), 'lin'],
    [5, { chest: [-26, 0, 0], head: [-22, 0, 0], pelvis: [-8, 0, 0], upperarmL: [40, 0, 58], upperarmR: [40, 0, -58], forearmL: [30, 0, 0], forearmR: [30, 0, 0], thighL: [-10, 0, 0], 'pelvis.loc': [0, 0.03, 0] }, 'out'],
    [16, { pelvis: [-92, 0, 0], 'pelvis.loc': [0, -0.07, 0.04], chest: [-8, 0, 0], head: [-18, 0, 0], upperarmL: [20, 0, 62], upperarmR: [20, 0, -62], forearmL: [20, 0, 0], forearmR: [20, 0, 0], thighL: [82, 0, 0], thighR: [70, 0, 0], shinL: [-20, 0, 0], shinR: [-30, 0, 0] }, 'in'],
    [21, { pelvis: [-86, 0, 0], 'pelvis.loc': [0, -0.045, 0.04], chest: [-12, 0, 0], head: [-24, 0, 0], upperarmL: [30, 0, 66], upperarmR: [30, 0, -66], thighL: [96, 0, 0], thighR: [84, 0, 0], shinL: [-30, 0, 0], shinR: [-40, 0, 0] }, 'out'],
    [30, { pelvis: [-90, 0, 0], 'pelvis.loc': [0, -0.07, 0.04], chest: [-6, 0, 0], head: [-14, 0, 8], upperarmL: [8, 0, 66], upperarmR: [8, 0, -66], forearmL: [10, 0, 0], forearmR: [10, 0, 0], thighL: [70, 0, 0], thighR: [62, 0, 0], shinL: [-14, 0, 0], shinR: [-22, 0, 0] }, 'inOut'],
    [40, { pelvis: [-90, 0, 0], 'pelvis.loc': [0, -0.07, 0.04], chest: [-6, 0, 0], head: [-14, 0, 8], upperarmL: [6, 0, 66], upperarmR: [6, 0, -66], forearmL: [8, 0, 0], forearmR: [8, 0, 0], thighL: [68, 0, 0], thighR: [60, 0, 0], shinL: [-12, 0, 0], shinR: [-20, 0, 0] }, 'lin']] },
  // تکان ضربه‌خوردن (کوتاه، برای قهرمان بی‌کار)
  Hit: { len: 10, keys: [
    [0, P(ARMS_DOWN), 'lin'],
    [3, P(ARMS_DOWN, { chest: [-16, 6, 0], head: [-14, 0, 6], pelvis: [-5, 0, 0], 'pelvis.loc': [0, -0.02, -0.02], upperarmL: [18, 0, 24], upperarmR: [18, 0, -24] }), 'out'],
    [10, P(ARMS_DOWN), 'inOut']] }
};

// ضربه‌ی ویژه‌ی هر سلاح (جای SwordSlash همان مدل). hit = فریم برخورد؛ بازی کلیپ را پیش از ضربه آغاز می‌کند تا برخورد و آسیب هم‌زمان باشند
const REST = P(ARMS_DOWN);
const ATK = {
  // گرز رستم: از بالای سر، با همه‌ی وزن
  gorz: { len: 27, hit: 11, keys: [
    [0, REST, 'lin'],
    [8, { upperarmR: [138, 0, -26], forearmR: [70, 0, 0], upperarmL: [95, 0, 26], forearmL: [70, 0, 0], chest: [-22, 14, 0], spine: [-8, 4, 0], pelvis: [-4, 8, 0], head: [12, -10, 0], 'pelvis.loc': [0, 0.035, -0.02], thighR: [-14, 0, 0], shinR: [-18, 0, 0], thighL: [22, 0, 0], shinL: [-30, 0, 0] }, 'inOut'],
    [11, { upperarmR: [34, 0, -8], forearmR: [4, 0, 0], upperarmL: [20, 0, 16], forearmL: [30, 0, 0], chest: [30, -14, 0], spine: [12, -4, 0], pelvis: [10, -8, 0], head: [-26, 8, 0], 'pelvis.loc': [0, -0.085, 0.03], thighL: [58, 0, 4], shinL: [-70, 0, 0], footL: [12, 0, 0], thighR: [20, 0, -4], shinR: [-62, 0, 0] }, 'in'],
    [16, { upperarmR: [28, 0, -8], forearmR: [6, 0, 0], upperarmL: [16, 0, 16], forearmL: [30, 0, 0], chest: [26, -12, 0], spine: [10, -4, 0], pelvis: [9, -7, 0], head: [-22, 7, 0], 'pelvis.loc': [0, -0.075, 0.03], thighL: [54, 0, 4], shinL: [-66, 0, 0], footL: [12, 0, 0], thighR: [18, 0, -4], shinR: [-58, 0, 0] }, 'out'],
    [27, REST, 'inOut']] },
  // پتک کاوه: چرخش پهن از پهلو
  hammer: { len: 24, hit: 10, keys: [
    [0, REST, 'lin'],
    [7, { upperarmR: [58, 0, -42], forearmR: [44, 0, 0], upperarmL: [30, 0, 12], forearmL: [60, 0, 0], chest: [4, 36, 0], spine: [2, 16, 0], pelvis: [4, 20, 0], head: [-4, -44, 0], 'pelvis.loc': [0, -0.045, -0.015], thighL: [26, 0, 4], shinL: [-44, 0, 0], thighR: [4, 0, -8], shinR: [-34, 0, 0] }, 'inOut'],
    [10, { upperarmR: [66, 0, 6], forearmR: [8, 0, 0], upperarmL: [-24, 0, 36], forearmL: [34, 0, 0], chest: [10, -46, 0], spine: [4, -16, 0], pelvis: [6, -20, 0], head: [-8, 36, 0], 'pelvis.loc': [0, -0.035, 0.03], thighL: [36, 0, 0], shinL: [-40, 0, 0], thighR: [-24, 0, -4], shinR: [-14, 0, 0] }, 'in'],
    [14, { upperarmR: [58, 0, 22], forearmR: [30, 0, 0], upperarmL: [-26, 0, 36], forearmL: [34, 0, 0], chest: [8, -56, 0], spine: [4, -18, 0], pelvis: [6, -24, 0], head: [-8, 44, 0], 'pelvis.loc': [0, -0.03, 0.03], thighL: [34, 0, 0], shinL: [-38, 0, 0], thighR: [-22, 0, -4], shinR: [-14, 0, 0] }, 'out'],
    [24, REST, 'inOut']] },
  // شمشیر گردآفرید: برش تند مورب با گام بلند
  sword: { len: 16, hit: 6, keys: [
    [0, REST, 'lin'],
    [4, { upperarmR: [104, 0, -52], forearmR: [62, 0, 0], upperarmL: [30, 0, 34], forearmL: [40, 0, 0], chest: [-6, 36, 6], spine: [-2, 10, 0], pelvis: [0, 14, 0], head: [2, -30, 0], 'pelvis.loc': [0, -0.03, -0.02], thighR: [10, 0, 0], shinR: [-46, 0, 0], thighL: [18, 0, 0], shinL: [-30, 0, 0] }, 'inOut'],
    [6, { upperarmR: [40, 0, 14], forearmR: [4, 0, 0], upperarmL: [-46, 0, 40], forearmL: [16, 0, 0], chest: [16, -38, -6], spine: [6, -12, 0], pelvis: [10, -16, 0], head: [-14, 30, 0], 'pelvis.loc': [0, -0.075, 0.05], thighL: [62, 0, 0], shinL: [-58, 0, 0], thighR: [-40, 0, 0], shinR: [-16, 0, 0], footR: [-20, 0, 0] }, 'in'],
    [9, { upperarmR: [22, 0, 24], forearmR: [10, 0, 0], upperarmL: [-50, 0, 42], forearmL: [16, 0, 0], chest: [15, -44, -6], spine: [6, -14, 0], pelvis: [10, -18, 0], head: [-14, 34, 0], 'pelvis.loc': [0, -0.07, 0.05], thighL: [60, 0, 0], shinL: [-56, 0, 0], thighR: [-38, 0, 0], shinR: [-16, 0, 0], footR: [-20, 0, 0] }, 'out'],
    [16, REST, 'inOut']] },
  // چماق دیوچه: می‌پرد و می‌کوبد
  club: { len: 24, hit: 11, keys: [
    [0, REST, 'lin'],
    [3, { 'pelvis.loc': [0, -0.07, 0], pelvis: [8, 0, 0], chest: [10, 0, 0], head: [-14, 0, 0], thighL: [44, 0, 6], thighR: [44, 0, -6], shinL: [-70, 0, 0], shinR: [-70, 0, 0], upperarmR: [-20, 0, -20], upperarmL: [-20, 0, 20] }, 'out'],
    [8, { upperarmR: [130, 0, -28], forearmR: [66, 0, 0], upperarmL: [70, 0, 44], forearmL: [30, 0, 0], chest: [-20, 10, 0], pelvis: [-6, 0, 0], head: [10, -6, 0], 'pelvis.loc': [0, 0.15, 0], thighL: [40, 0, 10], shinL: [-70, 0, 0], thighR: [14, 0, -10], shinR: [-64, 0, 0] }, 'out'],
    [11, { upperarmR: [32, 0, -8], forearmR: [4, 0, 0], upperarmL: [-14, 0, 40], forearmL: [20, 0, 0], chest: [30, -10, 0], spine: [8, 0, 0], pelvis: [12, 0, 0], head: [-26, 6, 0], 'pelvis.loc': [0, -0.09, 0.03], thighL: [54, 0, 8], shinL: [-76, 0, 0], thighR: [44, 0, -8], shinR: [-74, 0, 0] }, 'in'],
    [15, { upperarmR: [26, 0, -8], forearmR: [6, 0, 0], upperarmL: [-10, 0, 36], forearmL: [20, 0, 0], chest: [24, -8, 0], spine: [6, 0, 0], pelvis: [10, 0, 0], head: [-20, 5, 0], 'pelvis.loc': [0, -0.07, 0.03], thighL: [46, 0, 8], shinL: [-66, 0, 0], thighR: [38, 0, -8], shinR: [-64, 0, 0] }, 'out'],
    [24, REST, 'inOut']] },
  // دیو سپید: دو مشت از بالای سر بر زمین
  boss: { len: 40, hit: 17, keys: [
    [0, REST, 'lin'],
    [12, { upperarmR: [128, 0, -30], forearmR: [44, 0, 0], upperarmL: [128, 0, 30], forearmL: [44, 0, 0], chest: [-20, 0, 0], spine: [-10, 0, 0], pelvis: [-6, 0, 0], head: [-6, 0, 0], 'pelvis.loc': [0, 0.03, -0.03], thighL: [10, 0, 4], shinL: [-12, 0, 0], thighR: [10, 0, -4], shinR: [-12, 0, 0] }, 'inOut'],
    [14, { upperarmR: [134, 0, -30], forearmR: [50, 0, 0], upperarmL: [134, 0, 30], forearmL: [50, 0, 0], chest: [-24, 0, 0], spine: [-12, 0, 0], pelvis: [-6, 0, 0], head: [-8, 0, 0], 'pelvis.loc': [0, 0.035, -0.03], thighL: [10, 0, 4], shinL: [-12, 0, 0], thighR: [10, 0, -4], shinR: [-12, 0, 0] }, 'lin'],
    [17, { upperarmR: [46, 0, -6], forearmR: [6, 0, 0], upperarmL: [46, 0, 6], forearmL: [6, 0, 0], chest: [34, 0, 0], spine: [18, 0, 0], pelvis: [16, 0, 0], head: [-44, 0, 0], 'pelvis.loc': [0, -0.09, 0.03], thighL: [44, 0, 8], shinL: [-62, 0, 0], thighR: [44, 0, -8], shinR: [-62, 0, 0] }, 'in'],
    [25, { upperarmR: [42, 0, -8], forearmR: [8, 0, 0], upperarmL: [42, 0, 8], forearmL: [8, 0, 0], chest: [31, 0, 0], spine: [16, 0, 0], pelvis: [14, 0, 0], head: [-40, 0, 0], 'pelvis.loc': [0, -0.08, 0.03], thighL: [40, 0, 8], shinL: [-57, 0, 0], thighR: [40, 0, -8], shinR: [-57, 0, 0] }, 'out'],
    [40, REST, 'inOut']] },
  // زال و جمشید: پر یا جام را پیش می‌برند و نور رها می‌شود
  cast: { len: 22, hit: 8, keys: [
    [0, REST, 'lin'],
    [5, { upperarmR: [54, 0, -46], forearmR: [100, 0, 0], upperarmL: [20, 0, 40], forearmL: [30, 0, 0], chest: [-12, 26, 0], spine: [-4, 8, 0], pelvis: [-2, 10, 0], head: [4, -22, 0], 'pelvis.loc': [0, 0.01, -0.02], thighL: [16, 0, 0], shinL: [-24, 0, 0] }, 'inOut'],
    [8, { upperarmR: [98, 0, -10], forearmR: [6, 0, 0], upperarmL: [-40, 0, 46], forearmL: [20, 0, 0], chest: [12, -26, 0], spine: [4, -8, 0], pelvis: [6, -10, 0], head: [-10, 20, 0], 'pelvis.loc': [0, -0.035, 0.03], thighL: [40, 0, 0], shinL: [-42, 0, 0], thighR: [-24, 0, 0], shinR: [-12, 0, 0] }, 'back'],
    [13, { upperarmR: [92, 0, -12], forearmR: [10, 0, 0], upperarmL: [-34, 0, 44], forearmL: [22, 0, 0], chest: [9, -22, 0], spine: [3, -7, 0], pelvis: [5, -9, 0], head: [-8, 17, 0], 'pelvis.loc': [0, -0.03, 0.025], thighL: [36, 0, 0], shinL: [-38, 0, 0], thighR: [-20, 0, 0], shinR: [-12, 0, 0] }, 'out'],
    [22, REST, 'inOut']] }
};
// فریم برخورد هر کلیپ به ثانیه‌ی کلیپ (برای آغاز زودتر)
export const HIT_T = { melee: 10 / FPS, bow: 9 / FPS, ...Object.fromEntries(Object.entries(ATK).map(([k, d]) => [k, d.hit / FPS])) };

// دیو سپید: گام سنگین و پهن، با تاب خوردن تنه
function stompPose(p) {
  const r = runPose(p, 0.62), a = p * 2 * Math.PI, s = Math.sin(a), b = Math.abs(s);
  return P(r, { pelvis: [8, 10 * s, 5 * Math.cos(a)], 'pelvis.loc': [0, 0.05 * b - 0.02, 0], chest: [8, -14 * s, -5 * Math.cos(a)], head: [-14, 8 * s, 0], upperarmL: [34 * s + 8, 0, 14], upperarmR: [-34 * s + 8, 0, -14], forearmL: [28, 0, 0], forearmR: [28, 0, 0] });
}

function sampleKeys(def, f) {
  const k = def.keys; let i = 1; while (i < k.length - 1 && k[i][0] < f) i++;
  const [f0, a] = k[i - 1], [f1, b, e] = k[i], t = ease[e](Math.min(1, Math.max(0, (f - f0) / (f1 - f0 || 1))));
  const out = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[n] || [0, 0, 0], y = b[n] || [0, 0, 0]; out[n] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; }
  return out;
}

// ساخت کلیپ‌ها برای یک مدل (حالت آرام استخوان‌ها از خود مدل خوانده می‌شود)
export function buildClips(gltf, prop) {
  const bones = {}; gltf.scene.traverse(o => { if (o.isBone) bones[o.name] = o; });
  if (!BONES.every(n => bones[n])) return gltf.animations;
  const rq = {}, rp = {}; for (const n of BONES) { rq[n] = bones[n].quaternion.clone(); rp[n] = bones[n].position.clone(); }
  // قد مدل در واحد استخوان‌ها: از کلیپ دویدن قدیمی (بالا رفتن لگن = ۰٫۰۳۵ قد) یا از فاصله‌ی سر تا پا
  let h = 1; { const tr = (gltf.animations || []).find(a => a.name === 'Run')?.tracks.find(t => t.name === 'pelvis.position'); if (tr) { let m = 0; for (let i = 0; i < tr.values.length; i += 3) m = Math.max(m, Math.hypot(tr.values[i] - rp.pelvis.x, tr.values[i + 1] - rp.pelvis.y, tr.values[i + 2] - rp.pelvis.z)); if (m > 1e-5) h = m / 0.035; } }
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  const make = (name, frames, poseAt, loop) => {
    const n = frames + (loop ? 1 : 1), times = new Float32Array(n), Q = {}, PL = new Float32Array(n * 3);
    for (const b of BONES) Q[b] = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      times[i] = i / FPS; const pose = poseAt(i);
      for (const b of BONES) { const r = pose[b] || [0, 0, 0]; e.set(r[0] * D, r[1] * D, r[2] * D, 'ZYX'); q.copy(rq[b]).multiply(new THREE.Quaternion().setFromEuler(e)); q.toArray(Q[b], i * 4); }
      const l = pose['pelvis.loc'] || [0, 0, 0]; v.set(l[0] * h, l[1] * h, l[2] * h).applyQuaternion(rq.pelvis).add(rp.pelvis); v.toArray(PL, i * 3);
    }
    const tracks = BONES.map(b => new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, Q[b]));
    tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', times, PL));
    return new THREE.AnimationClip(name, frames / FPS, tracks);
  };
  const clips = [
    make('Idle', 60, i => idlePose(i / 60), true),
    prop === 'boss' ? make('Run', 26, i => stompPose(i / 26), true) : make('Run', 16, i => runPose(i / 16), true),
    make('Walk', 26, i => runPose(i / 26, 0.5), true),
    make('Victory', 40, i => victoryPose(i / 40), true)
  ];
  const own = prop === 'feather' || prop === 'cup' ? { Shoot_OneHanded: ATK.cast } : ATK[prop] ? { SwordSlash: ATK[prop] } : {};
  for (const [name, def] of Object.entries({ ...KEYS, ...own })) clips.push(make(name, def.len, i => sampleKeys(def, i), false));
  return clips;
}
