// پرونده‌ی بازیکن روی همین دستگاه: سکه، جام، سطح و کارت هر قهرمان، حالت و قهرمان انتخابی
import { HERO_KEYS } from './data.js';

const KEY = 'tg_profile_v1', MAX_LV = 10;
// کارت و سکه‌ی لازم برای رفتن از سطح lv به lv+1
export const NEED_CARDS = [0, 2, 4, 8, 14, 24, 40, 64, 100, 150];
export const NEED_COINS = [0, 20, 45, 90, 160, 260, 420, 650, 1000, 1500];
export const MODES = {
  online: { fa: 'نبرد آنلاین', d: 'با بازیکن‌های واقعی از هر جا؛ جای خالی را ربات پر می‌کند', online: true },
  classic: { fa: 'نبرد کلاسیک', d: '۱۰ گروه، ۴ دقیقه؛ هر کس گوهر بیشتری داشت برنده است', sec: 240 },
  quick: { fa: 'نبرد سریع', d: '۱۰ گروه، ۲ دقیقه؛ تند و پرهیجان', sec: 120 },
  hunt: { fa: 'شکار دیو', d: 'تنها در برابر ده موج دیوچه؛ در موج آخر دیو سپید می‌آید', hunt: true },
};

function fresh() {
  const heroes = {}; for (const k of HERO_KEYS) heroes[k] = { lv: 1, cards: 1 };
  return { v: 1, coins: 120, trophies: 0, heroes, sel: 'rostam', mode: 'classic', played: 0, wins: 0 };
}
export const P = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) { const f = fresh(); for (const k of HERO_KEYS) s.heroes[k] = s.heroes[k] || f.heroes[k]; return s; } } catch (e) { } return fresh(); })();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { } }

export const lvOf = k => P.heroes[k].lv;
export const levels = () => Object.fromEntries(HERO_KEYS.map(k => [k, P.heroes[k].lv]));
export const avgLv = () => HERO_KEYS.reduce((s, k) => s + P.heroes[k].lv, 0) / HERO_KEYS.length;
export const isMax = k => P.heroes[k].lv >= MAX_LV;
export function canUp(k) { const h = P.heroes[k]; return h.lv < MAX_LV && h.cards >= NEED_CARDS[h.lv] && P.coins >= NEED_COINS[h.lv]; }
export function upgrade(k) { if (!canUp(k)) return false; const h = P.heroes[k]; h.cards -= NEED_CARDS[h.lv]; P.coins -= NEED_COINS[h.lv]; h.lv++; save(); return true; }
// ---------- راه افتخار: جایزه‌ها با رسیدن به جام ----------
export const ROAD = [
  { t: 10, coins: 50 }, { t: 25, chest: 'choobi', cards: 6 }, { t: 45, coins: 90 }, { t: 70, chest: 'noqre', cards: 10 },
  { t: 100, coins: 150 }, { t: 140, chest: 'tala', cards: 16 }, { t: 190, coins: 250 }, { t: 250, chest: 'gohar', cards: 24 },
  { t: 320, coins: 400 }, { t: 400, chest: 'shahi', cards: 36 }, { t: 500, coins: 600 }, { t: 620, chest: 'darafsh', cards: 50 },
  { t: 760, coins: 900 }, { t: 900, chest: 'darafsh', cards: 70 },
];
export const CHEST_FA = { choobi: 'صندوق چوبی', noqre: 'صندوق نقره', tala: 'صندوق زرین', gohar: 'صندوق گوهر', shahi: 'صندوق شاهی', darafsh: 'صندوق درفش' };
export const TITLES = [[0, 'تازه‌کار'], [100, 'جنگاور'], [250, 'پهلوان'], [500, 'سردار'], [900, 'جهان‌پهلوان']];
export const title = () => TITLES.filter(x => P.trophies >= x[0]).pop()[1];
export const claimed = i => (P.claimed || []).includes(i);
export const claimable = () => ROAD.map((r, i) => i).filter(i => P.trophies >= ROAD[i].t && !claimed(i));
// کارت‌ها: بیشترشان برای قهرمان‌هایی که سطح پایین‌تری دارند (تا همه پیش بروند)
function deal(n, rnd = Math.random) {
  const got = {}, w = HERO_KEYS.map(k => 1 / P.heroes[k].lv), sw = w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) { let r = rnd() * sw, j = 0; while (r > w[j] && j < w.length - 1) r -= w[j++]; const k = rnd() < 0.25 ? P.sel : HERO_KEYS[j]; got[k] = (got[k] || 0) + 1; }
  return got;
}
export function claim(i) {
  if (claimed(i) || P.trophies < ROAD[i].t) return null;
  const r = ROAD[i], out = { coins: r.coins || 0, cards: r.chest ? deal(r.cards) : {}, chest: r.chest };
  P.coins += out.coins; for (const k in out.cards) P.heroes[k].cards += out.cards[k];
  (P.claimed = P.claimed || []).push(i); save(); return out;
}
export const mul = lv => 1 + 0.1 * (lv - 1);   // همان ضریب منطق بازی

// جایزه‌ی پایان مسابقه بر پایه‌ی رتبه (۰ = اول)، گوهر جمع‌شده و قهرمان‌های گروه
const BASE = [60, 48, 40, 33, 27, 22, 18, 14, 11, 8], TRO = [30, 22, 15, 9, 4, 0, -4, -8, -11, -14], CARDS = [9, 8, 7, 6, 5, 4, 4, 3, 3, 2];
export function reward(rank, gems, squadKeys, rnd = Math.random) {
  const coins = BASE[rank] + gems * 2, tro = Math.max(-P.trophies, TRO[rank]);
  const pool = [...new Set(squadKeys)].concat(HERO_KEYS), got = {};
  for (let i = 0; i < CARDS[rank]; i++) { const k = rnd() < 0.6 && squadKeys.length ? squadKeys[Math.floor(rnd() * squadKeys.length)] : pool[Math.floor(rnd() * pool.length)]; got[k] = (got[k] || 0) + 1; }
  P.coins += coins; P.trophies += tro; P.played++; if (rank === 0) P.wins++;
  for (const k in got) P.heroes[k].cards += got[k];
  save(); return { coins, tro, cards: got };
}

// ---------- مأموریت‌های روزانه: هر روز سه مأموریت تازه (بر پایه‌ی تاریخ)، با هر سه یک صندوق نقره ----------
export const QUESTS = {
  play: { fa: n => `${n} نبرد انجام بده`, n: [3, 4, 5], c: 40 },
  top3: { fa: n => `${n} بار جزو سه نفر اول شو`, n: [1, 2, 3], c: 60 },
  win: { fa: () => 'یک نبرد را اول شو', n: [1], c: 80 },
  gems: { fa: n => `در مجموع ${n} گوهر جمع کن`, n: [15, 25, 40], c: 50 },
  kills: { fa: n => `${n} گروه را از میدان بیرون کن`, n: [3, 5, 8], c: 60 },
  chests: { fa: n => `${n} صندوقچه باز کن`, n: [6, 10, 15], c: 45 },
  squad: { fa: n => `گروهت را به ${n} نفر برسان`, n: [6, 7, 8], c: 50 },
  hero: { fa: (n, h) => `با ${h} نبرد را شروع کن`, n: [1], c: 35 },
  hunt: { fa: n => `در شکار دیو به موج ${n} برس`, n: [4, 6, 8], c: 70 },
};
const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
function qrand(seed) { let s = seed >>> 0 || 1; return () => (s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0, (s >>> 8) / 16777216); }
export function daily() {
  const day = dayKey();
  if (!P.q || P.q.day !== day) {
    const r = qrand(day * 7919), ks = Object.keys(QUESTS), list = [];
    while (list.length < 3) { const k = ks[Math.floor(r() * ks.length)]; if (list.some(q => q.k === k) || (k === 'win' && list.some(q => q.k === 'top3'))) continue; const Q = QUESTS[k]; list.push({ k, n: Q.n[Math.floor(r() * Q.n.length)], h: k === 'hero' ? HERO_KEYS[Math.floor(r() * HERO_KEYS.length)] : undefined, got: 0, cl: false }); }
    P.q = { day, list, bonus: false }; save();
  }
  return P.q;
}
// آمار یک نبرد: { top3, win, gems, kills, opened, size, start, wave }
export function questTick(st) {
  const q = daily(), done = [];
  for (const x of q.list) {
    if (x.got >= x.n) continue;
    const v = { play: 1, top3: st.top3 ? 1 : 0, win: st.win ? 1 : 0, gems: st.gems, kills: st.kills, chests: st.opened, hero: st.start === x.h ? 1 : 0 }[x.k];
    if (x.k === 'squad') x.got = Math.max(x.got, st.size); else if (x.k === 'hunt') x.got = Math.max(x.got, st.wave || 0); else x.got += v || 0;
    if (x.got >= x.n) { x.got = x.n; done.push(x); }
  }
  save(); return done;
}
export const questReady = () => { const q = daily(); return q.list.filter(x => x.got >= x.n && !x.cl).length + (q.list.every(x => x.cl) && !q.bonus ? 1 : 0); };
export function questClaim(i) {
  const q = daily();
  if (i === 'bonus') { if (q.bonus || !q.list.every(x => x.cl)) return null; q.bonus = true; const out = { coins: 30, cards: deal(10), chest: 'noqre' }; P.coins += out.coins; for (const k in out.cards) P.heroes[k].cards += out.cards[k]; save(); return out; }
  const x = q.list[i]; if (!x || x.cl || x.got < x.n) return null;
  x.cl = true; const out = { coins: QUESTS[x.k].c, cards: {} }; P.coins += out.coins; save(); return out;
}
export const questLeft = () => { const d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); return m - d; };
