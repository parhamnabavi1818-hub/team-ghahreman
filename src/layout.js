// تیم قهرمان — چیدمان ثابت باغ: جای صندوقچه‌ها، اردوگاه دیوها، شروع بازیکن‌ها و همه‌ی تزئین‌ها.
// هم صحنه (garden.js) و هم منطق (sim.js) از همین یک جا می‌خوانند تا مانع‌ها جایی باشند که دیده می‌شوند.
import { dsin, dcos, dhyp, sq } from './dmath.js';
import { RULES } from './data.js';
const R = RULES, TAU = Math.PI * 2;

export const MID = R.arenaR * 0.56;          // شعاع خیابان حلقه‌ای
export const MID2 = R.arenaR * 0.87;         // خیابان حلقه‌ای بیرونی (باریک‌تر)
// چهار کوشک گنبددار روی قطرها؛ زیر هر کدام یک صندوقچه
export const PAVS = [0, 1, 2, 3].map(k => { const a = (k + 0.5) * Math.PI / 2, r = R.arenaR * 0.72; return { x: dcos(a) * r, z: dsin(a) * r, a }; });
export const PAV_R = 2.7;
export const POOL_R = 5.6;                    // حوض وسط
export const BOSS_HOME = { x: dcos(Math.PI / 4) * 9.5, z: dsin(Math.PI / 4) * 9.5 };   // دیو سپید کنار حوض، نه درون آب

const NRC = R.chests - PAVS.length;
export const chestSpots = () => [...Array.from({ length: NRC }, (_, i) => { const a = i / NRC * TAU + 0.6, rr = R.arenaR * (i % 2 ? 0.31 : 0.62); return { x: dcos(a) * rr, z: dsin(a) * rr }; }), ...PAVS.map(p => ({ x: p.x, z: p.z }))];
export const campSpots = () => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU + (i % 2 ? 0.16 : -0.08), rr = R.arenaR * (i % 2 ? 0.44 : 0.795); return { x: dcos(a) * rr, z: dsin(a) * rr }; });
export const spawnSpots = () => Array.from({ length: R.players }, (_, i) => { const a = i / R.players * TAU + 0.3, rr = R.arenaR * 0.66; return { x: dcos(a) * rr, z: dsin(a) * rr }; });

let L = null;
// کوزه‌های سفالی کنار خیابان‌ها: با برخورد گروه می‌شکنند و سکه می‌دهند
export const jarSpots = () => {
  const out = [], A = R.arenaR, far = (x, z) => chestSpots().every(c => sq(c.x - x) + sq(c.z - z) > 6.25) && campSpots().every(c => sq(c.x - x) + sq(c.z - z) > 9) && PAVS.every(p => sq(p.x - x) + sq(p.z - z) > sq(PAV_R + 1.6)) && spawnSpots().every(c => sq(c.x - x) + sq(c.z - z) > 4) && sq(x) + sq(z) > sq(POOL_R + 3);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = dcos(a), s = dsin(a); [0.24, 0.4, 0.5, 0.68, 0.8].forEach((f, i) => { const sd = (i + k) % 2 ? 1.15 : -1.15, x = c * f * A - s * sd, z = s * f * A + c * sd; if (far(x, z)) out.push({ x, z }); }); }
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, rr = MID + (k % 2 ? 0.9 : -0.9), x = dcos(a) * rr, z = dsin(a) * rr; if (far(x, z)) out.push({ x, z }); }
  return out;
};
export function layout() {
  if (L) return L;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const keep = [...chestSpots(), ...campSpots(), ...spawnSpots(), BOSS_HOME];
  const clear = (x, z, d) => keep.every(k => sq(k.x - x) + sq(k.z - z) > d * d);
  const onPath = (x, z, pad = 0) => Math.abs(x) < 1.6 + pad || Math.abs(z) < 1.6 + pad || Math.abs(dhyp(x, z) - MID) < 1.3 + pad || Math.abs(dhyp(x, z) - MID2) < 1.05 + pad;
  const nearPav = (x, z, d) => PAVS.some(p => sq(p.x - x) + sq(p.z - z) < d * d);
  const Rr = R.arenaR;

  // سروها: دو ردیف کنار هر خیابان صلیبی
  const cypress = [];
  for (let d = 8.5; d < Rr - 2; d += 5.2) for (let a = 0; a < 4; a++) for (const sg of [-1, 1]) {
    if (Math.abs(d - MID) < 2.8 || Math.abs(d - MID2) < 2.4) continue;
    const ang = a * Math.PI / 2, x = dsin(ang) * d + dcos(ang) * 2.5 * sg, z = dcos(ang) * d - dsin(ang) * 2.5 * sg;
    if (clear(x, z, 2.6) && !nearPav(x, z, 4.5)) cypress.push({ x, z, k: 0.92 + rnd() * 0.22, v: (rnd() * 3) | 0 });
  }
  // باغچه‌های گل (مستطیل، رو به مرکز)
  const beds = [];
  for (let qd = 0; qd < 4; qd++) for (const [r, da] of [[MID - 6.8, 0], [MID + 5.6, -0.36], [MID + 5.6, 0.36]]) {
    const a = (qd + 0.5) * Math.PI / 2 + da, x = dsin(a) * r, z = dcos(a) * r;
    if (clear(x, z, 3.4) && !nearPav(x, z, 6)) beds.push({ x, z, a });
  }
  // بوته‌های انار و خمره‌ها، پراکنده ولی دور از راه و جاهای بازی
  const bushes = [], jars = [], rocks = [];
  for (let i = 0; i < 900 && bushes.length < 22; i++) { const a = rnd() * TAU, r = 9 + rnd() * (Rr - 12), x = dcos(a) * r, z = dsin(a) * r; if (!onPath(x, z, 1.2) && clear(x, z, 3.5) && bushes.every(b => sq(b.x - x) + sq(b.z - z) > 36) && beds.every(b => sq(b.x - x) + sq(b.z - z) > 16) && cypress.every(c => sq(c.x - x) + sq(c.z - z) > 6)) bushes.push({ x, z, k: 0.85 + rnd() * 0.3, ry: rnd() * TAU }); }
  for (let i = 0; i < 900 && jars.length < 16; i++) { const a = rnd() * TAU, r = 7 + rnd() * (Rr - 9), x = dcos(a) * r, z = dsin(a) * r; if (onPath(x, z, 0.9) && !onPath(x, z, 0.1) && clear(x, z, 3) && [...jars, ...cypress, ...bushes].every(b => sq(b.x - x) + sq(b.z - z) > 9)) jars.push({ x, z, k: 0.8 + rnd() * 0.35, ry: rnd() * TAU }); }
  for (let i = 0; i < 600 && rocks.length < 26; i++) { const a = rnd() * TAU, r = Rr - 4 + rnd() * 2.5, x = dcos(a) * r, z = dsin(a) * r; if (!onPath(x, z, 1) && clear(x, z, 3)) rocks.push({ x, z, k: 0.5 + rnd() * 0.7, ry: rnd() * TAU }); }

  for (const arr of [bushes, jars, rocks]) for (let i = arr.length - 1; i >= 0; i--) if (nearPav(arr[i].x, arr[i].z, 4.2)) arr.splice(i, 1);
  // فانوس‌های سنگی کنار خیابان‌های صلیبی
  const lamps = [];
  for (let d = POOL_R + 5; d < Rr - 2; d += 6.5) for (let a = 0; a < 4; a++) for (const sg of [-1, 1]) {
    if (Math.abs(d - MID) < 2.2 || Math.abs(d - MID2) < 2) continue;
    const ang = a * Math.PI / 2, x = dsin(ang) * d + dcos(ang) * 2.3 * sg, z = dcos(ang) * d - dsin(ang) * 2.3 * sg;
    if (clear(x, z, 2.2) && cypress.every(c => sq(c.x - x) + sq(c.z - z) > 1.4)) lamps.push({ x, z });
  }
  // باغ انار: درختچه‌های میوه‌دار در حلقه‌ی بیرونی
  const poms = [];
  for (let i = 0; i < 2500 && poms.length < 30; i++) { const a = rnd() * TAU, r = MID + 3 + rnd() * (MID2 - MID - 6), x = dcos(a) * r, z = dsin(a) * r; if (!onPath(x, z, 1.3) && clear(x, z, 3.6) && !nearPav(x, z, 5) && [...poms, ...bushes, ...cypress, ...jars].every(b => sq(b.x - x) + sq(b.z - z) > 9) && beds.every(b => sq(b.x - x) + sq(b.z - z) > 16) && lamps.every(b => sq(b.x - x) + sq(b.z - z) > 4)) poms.push({ x, z, k: 0.85 + rnd() * 0.3, ry: rnd() * TAU }); }
  // مانع‌های گرد برای منطق: {x, z, r}
  const obst = [{ x: 0, z: 0, r: POOL_R }];
  for (const c of cypress) obst.push({ x: c.x, z: c.z, r: 0.62 * c.k });
  for (const b of bushes) obst.push({ x: b.x, z: b.z, r: 0.85 * b.k });
  for (const j of jars) obst.push({ x: j.x, z: j.z, r: 0.42 * j.k });
  for (const b of beds) { const ca = dcos(b.a), sa = dsin(b.a); obst.push({ x: b.x, z: b.z, r: 0.95, hx: 1.15 * ca, hz: -1.15 * sa }); }   // کپسول: بی‌گودی بین دایره‌ها که یگان را گیر بیندازد
  for (const r of rocks) obst.push({ x: r.x, z: r.z, r: 0.55 * r.k });
  for (const l of lamps) obst.push({ x: l.x, z: l.z, r: 0.22 });
  for (const p of poms) obst.push({ x: p.x, z: p.z, r: 0.5 * p.k });
  for (const p of PAVS) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; obst.push({ x: p.x + dcos(a) * (PAV_R - 0.35), z: p.z + dsin(a) * (PAV_R - 0.35), r: 0.24 }); }   // ستون‌های کوشک؛ درونش آزاد
  return (L = { cypress, beds, bushes, jars, rocks, lamps, poms, obst, onPath });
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
