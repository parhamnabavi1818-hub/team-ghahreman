// تیم قهرمان — چیدمان ثابت باغ: جای صندوقچه‌ها، اردوگاه دیوها، شروع بازیکن‌ها و همه‌ی تزئین‌ها.
// هم صحنه (garden.js) و هم منطق (sim.js) از همین یک جا می‌خوانند تا مانع‌ها جایی باشند که دیده می‌شوند.
import { RULES } from './data.js';
const R = RULES, TAU = Math.PI * 2;

export const MID = R.arenaR * 0.56;          // شعاع خیابان حلقه‌ای
export const POOL_R = 5.6;                    // حوض وسط
export const BOSS_HOME = { x: Math.cos(Math.PI / 4) * 9.5, z: Math.sin(Math.PI / 4) * 9.5 };   // دیو سپید کنار حوض، نه درون آب

export const chestSpots = () => Array.from({ length: R.chests }, (_, i) => { const a = i / R.chests * TAU + 0.6, rr = R.arenaR * (i % 2 ? 0.32 : 0.64); return { x: Math.cos(a) * rr, z: Math.sin(a) * rr }; });
export const campSpots = () => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU + (i % 2 ? 0.2 : -0.1), rr = R.arenaR * (i % 2 ? 0.48 : 0.82); return { x: Math.cos(a) * rr, z: Math.sin(a) * rr }; });
export const spawnSpots = () => Array.from({ length: R.players }, (_, i) => { const a = i / R.players * TAU + 0.3, rr = R.arenaR * 0.72; return { x: Math.cos(a) * rr, z: Math.sin(a) * rr }; });

let L = null;
export function layout() {
  if (L) return L;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const keep = [...chestSpots(), ...campSpots(), ...spawnSpots(), BOSS_HOME];
  const clear = (x, z, d) => keep.every(k => (k.x - x) ** 2 + (k.z - z) ** 2 > d * d);
  const onPath = (x, z, pad = 0) => Math.abs(x) < 1.6 + pad || Math.abs(z) < 1.6 + pad || Math.abs(Math.hypot(x, z) - MID) < 1.3 + pad;
  const Rr = R.arenaR;

  // سروها: دو ردیف کنار هر خیابان صلیبی
  const cypress = [];
  for (let d = 8.5; d < Rr - 2; d += 5.2) for (let a = 0; a < 4; a++) for (const sg of [-1, 1]) {
    if (Math.abs(d - MID) < 2.8) continue;
    const ang = a * Math.PI / 2, x = Math.sin(ang) * d + Math.cos(ang) * 2.5 * sg, z = Math.cos(ang) * d - Math.sin(ang) * 2.5 * sg;
    if (clear(x, z, 2.6)) cypress.push({ x, z, k: 0.92 + rnd() * 0.22, v: (rnd() * 3) | 0 });
  }
  // باغچه‌های گل (مستطیل، رو به مرکز)
  const beds = [];
  for (let qd = 0; qd < 4; qd++) for (const r of [MID + 6.5, MID - 6.8]) {
    const a = (qd + 0.5) * Math.PI / 2, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (clear(x, z, 3.4)) beds.push({ x, z, a });
  }
  // بوته‌های انار و خمره‌ها، پراکنده ولی دور از راه و جاهای بازی
  const bushes = [], jars = [], rocks = [];
  for (let i = 0; i < 400 && bushes.length < 14; i++) { const a = rnd() * TAU, r = 9 + rnd() * (Rr - 12), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!onPath(x, z, 1.2) && clear(x, z, 3.5) && bushes.every(b => (b.x - x) ** 2 + (b.z - z) ** 2 > 36) && beds.every(b => (b.x - x) ** 2 + (b.z - z) ** 2 > 16) && cypress.every(c => (c.x - x) ** 2 + (c.z - z) ** 2 > 6)) bushes.push({ x, z, k: 0.85 + rnd() * 0.3, ry: rnd() * TAU }); }
  for (let i = 0; i < 400 && jars.length < 10; i++) { const a = rnd() * TAU, r = 7 + rnd() * (Rr - 9), x = Math.cos(a) * r, z = Math.sin(a) * r; if (onPath(x, z, 0.9) && !onPath(x, z, 0.1) && clear(x, z, 3) && [...jars, ...cypress, ...bushes].every(b => (b.x - x) ** 2 + (b.z - z) ** 2 > 9)) jars.push({ x, z, k: 0.8 + rnd() * 0.35, ry: rnd() * TAU }); }
  for (let i = 0; i < 300 && rocks.length < 16; i++) { const a = rnd() * TAU, r = Rr - 4 + rnd() * 2.5, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!onPath(x, z, 1) && clear(x, z, 3)) rocks.push({ x, z, k: 0.5 + rnd() * 0.7, ry: rnd() * TAU }); }

  // مانع‌های گرد برای منطق: {x, z, r}
  const obst = [{ x: 0, z: 0, r: POOL_R }];
  for (const c of cypress) obst.push({ x: c.x, z: c.z, r: 0.62 * c.k });
  for (const b of bushes) obst.push({ x: b.x, z: b.z, r: 0.85 * b.k });
  for (const j of jars) obst.push({ x: j.x, z: j.z, r: 0.42 * j.k });
  for (const b of beds) { const ca = Math.cos(b.a), sa = Math.sin(b.a); obst.push({ x: b.x, z: b.z, r: 0.95, hx: 1.15 * ca, hz: -1.15 * sa }); }   // کپسول: بی‌گودی بین دایره‌ها که یگان را گیر بیندازد
  for (const r of rocks) obst.push({ x: r.x, z: r.z, r: 0.55 * r.k });
  return (L = { cypress, beds, bushes, jars, rocks, obst, onPath });
}

// بیرون راندن یک نقطه از مانع‌ها (لغزش دور دایره، بدون گیر کردن)
// با مقصد (tx, tz): اگر مانع سر راه است، کنار آن می‌لغزد به سمتی که به مقصد نزدیک‌تر است (گیر نمی‌کند)
export function pushOut(o, rad, tx, tz, slide = 0.07) {
  let hit = null;
  for (const b of layout().obst) {
    let cx = b.x, cz = b.z;
    if (b.hx !== undefined) { const t = Math.max(-1, Math.min(1, ((o.x - b.x) * b.hx + (o.z - b.z) * b.hz) / (b.hx * b.hx + b.hz * b.hz))); cx += b.hx * t; cz += b.hz * t; }   // نزدیک‌ترین نقطه‌ی محور کپسول
    const dx = o.x - cx, dz = o.z - cz, min = b.r + rad, dd = dx * dx + dz * dz;
    if (dd >= min * min) continue;
    const l = Math.sqrt(dd) || 1e-4, nx = dx / l, nz = dz / l; o.x = cx + nx * min; o.z = cz + nz * min;
    if (tx !== undefined) {
      const gx = tx - o.x, gz = tz - o.z;
      if (gx * nx + gz * nz < 0) {
        // جهت لغزش تا وقتی کنار همین مانع است ثابت می‌ماند (رفت‌وبرگشت درجا نمی‌کند)
        let s = (-nz * gx + nx * gz) >= 0 ? 1 : -1; if (o.sdo === b) s = o.sd; else { o.sdo = b; o.sd = s; }
        o.x += -nz * s * slide; o.z += nx * s * slide; hit = b;
      }
    }
  }
  if (tx !== undefined && !hit) o.sdo = null;
}
