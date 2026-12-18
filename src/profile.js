// پرونده‌ی بازیکن روی همین دستگاه: سکه، جام، سطح و کارت هر قهرمان، حالت و قهرمان انتخابی
import { HERO_KEYS } from './data.js';

const KEY = 'tg_profile_v1', MAX_LV = 10;
// کارت و سکه‌ی لازم برای رفتن از سطح lv به lv+1
export const NEED_CARDS = [0, 2, 4, 8, 14, 24, 40, 64, 100, 150];
export const NEED_COINS = [0, 20, 45, 90, 160, 260, 420, 650, 1000, 1500];
export const MODES = {
  classic: { fa: 'نبرد کلاسیک', d: '۸ گروه، ۴ دقیقه؛ هر کس گوهر بیشتری داشت برنده است', sec: 240 },
  quick: { fa: 'نبرد سریع', d: '۸ گروه، ۲ دقیقه؛ تند و پرهیجان', sec: 120 },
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
export const mul = lv => 1 + 0.1 * (lv - 1);   // همان ضریب منطق بازی

// جایزه‌ی پایان مسابقه بر پایه‌ی رتبه (۰ = اول)، گوهر جمع‌شده و قهرمان‌های گروه
const BASE = [60, 45, 36, 28, 22, 18, 14, 10], TRO = [30, 20, 12, 6, 0, -4, -8, -12], CARDS = [9, 7, 6, 5, 4, 3, 3, 2];
export function reward(rank, gems, squadKeys, rnd = Math.random) {
  const coins = BASE[rank] + gems * 2, tro = Math.max(-P.trophies, TRO[rank]);
  const pool = [...new Set(squadKeys)].concat(HERO_KEYS), got = {};
  for (let i = 0; i < CARDS[rank]; i++) { const k = rnd() < 0.6 && squadKeys.length ? squadKeys[Math.floor(rnd() * squadKeys.length)] : pool[Math.floor(rnd() * pool.length)]; got[k] = (got[k] || 0) + 1; }
  P.coins += coins; P.trophies += tro; P.played++; if (rank === 0) P.wins++;
  for (const k in got) P.heroes[k].cards += got[k];
  save(); return { coins, tro, cards: got };
}
