// تیم قهرمان — ریاضی یکسان روی همه‌ی گوشی‌ها
// Math.sin/cos/hypot و عملگر ** در موتورهای مختلف (سافاری، کروم) ممکن است در رقم آخر فرق کنند.
// در بازی چندنفره هر گوشی مسابقه را خودش حساب می‌کند؛ یک رقم فرق = دو دنیای متفاوت.
// این‌ها فقط با + − × ÷ و sqrt (که در IEEE دقیق است) ساخته شده‌اند، پس همه‌جا یک جواب می‌دهند.
const P2a = 6.28318530717958623200e+00, P2b = 2.44929359829470635445e-16;   // 2π = a + b
const PI = 3.14159265358979311600e+00, PIb = 1.22464679914735317723e-16, H = 1.57079632679489655800e+00;
// چندجمله‌ای تیلور sin روی [−π/2, π/2]؛ خطای حداکثر حدود 1e-14
function sinCore(x) {
  const x2 = x * x;
  return x * (1 + x2 * (-1 / 6 + x2 * (1 / 120 + x2 * (-1 / 5040 + x2 * (1 / 362880 + x2 * (-1 / 39916800 + x2 * (1 / 6227020800 + x2 * (-1 / 1307674368000 + x2 * (1 / 355687428096000)))))))));
}
export function dsin(x) {
  if (!(x === x) || x === Infinity || x === -Infinity) return NaN;
  const k = Math.round(x / P2a); let r = (x - k * P2a) - k * P2b;     // r در [−π, π]
  if (r > H) r = (PI - r) + PIb; else if (r < -H) r = (-PI - r) - PIb;  // sin(π − r) = sin r
  return sinCore(r);
}
export const dcos = x => dsin(x + H);
export const dhyp = (x, z) => Math.sqrt(x * x + z * z);
export const sq = x => x * x;
