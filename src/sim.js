// تیم قهرمان — موتور منطق مسابقه (بدون نمایش؛ در مرورگر و Node هر دو اجرا می‌شود)
// Match(seed, opts) → step(dt) با گام ثابت؛ رخدادها در m.ev برای لایه‌ی نمایش جمع می‌شوند.
import { dsin, dcos, dhyp, sq } from './dmath.js';
import { HEROES, HERO_KEYS, GOLD, FOES, RULES as R, EVENTS, BOT_NAMES, COLORS } from './data.js';
import { pushOut, BOSS_HOME, POOL_R, chestSpots, campSpots, spawnSpots, jarSpots } from './layout.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const d2 = (a, b) => sq(a.x - b.x) + sq(a.z - b.z);
const clampLen = (x, z, m) => { const l = dhyp(x, z); return l > m ? [x / l * m, z / l * m] : [x, z]; };

// نسخه‌ی قانون‌های مسابقه: با هر تغییر منطق که نتیجه را عوض کند یکی بالا برود (گوشی‌های ناهم‌نسخه با هم بازی نمی‌کنند)
export const SIMV = 2;   // ۲: کوزه‌ها

export class Match {
  constructor(seed = 1, opts = {}) {
    this.r = rng(seed); this.t = 0; this.sec = opts.sec || R.matchSec; this.left = this.sec; this.over = false; this.ev = [];
    // شکار دیو: تنها، موج‌های دیوچه که به سمت گروه می‌آیند، دیو سپید در موج آخر؛ بی‌مه، بی‌اردوگاه، بی‌بازگشت پس از شکست
    this.hunt = opts.mode === 'hunt' ? { wave: 0, breakT: 3, ids: [], last: 10, win: false } : null; if (this.hunt) this.sec = 900;
    this.lv = opts.lv || {}; this.botLv = opts.botLv || 1; this.fogStart = R.fogStart * Math.min(1, this.sec / R.matchSec);   // سطح قهرمان‌های بازیکن و ربات‌ها
    this.nextId = 1; this.units = new Map(); this.pickups = []; this.chests = []; this.camps = []; this.jars = jarSpots().map((s, i) => ({ id: i, x: s.x, z: s.z, on: true, t: 0 }));
    this.event = opts.event ? EVENTS.find(e => e.k === opts.event) : EVENTS[Math.floor(this.r() * EVENTS.length)];
    this.bossDone = new Set(); this.rainT = 15; this.coinT = 3;
    const names = BOT_NAMES.slice(); for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }   // بُر زدن یکسان روی همه‌ی گوشی‌ها
    // چندنفره: opts.humans = [{ name, start, lv }] به ترتیب جایگاه؛ بقیه ربات
    const H = opts.humans || [{ name: opts.name || 'تو', start: opts.start || 'rostam', lv: opts.lv || {}, bot: !!opts.allBots }];
    this.players = [];
    const NP = this.hunt ? 1 : R.players;
    for (let i = 0; i < NP; i++) {
      const a = i / NP * Math.PI * 2 + 0.3, sp0 = spawnSpots()[i];
      const hu = H[i];
      const p = { id: i, name: hu ? hu.name : names[i], color: COLORS[i], bot: !hu || !!hu.bot, human: !!hu, lv: hu && !hu.bot ? (hu.lv || {}) : null, x: sp0.x, z: sp0.z, ix: 0, iz: 0, fx: -dcos(a), fz: -dsin(a),
        coins: 0, gems: 0, opened: 0, units: [], alive: true, respawnT: 0, pick: null, pickT: 0, ai: { t: 0, tx: 0, tz: 0, mode: 'roam' }, kills: 0, start: hu ? (hu.start || 'rostam') : HERO_KEYS[Math.floor(this.r() * HERO_KEYS.length)] };
      if (this.event.k === 'archers' && !this.hunt) p.start = 'arash';
      if (this.hunt) { p.x = 0; p.z = POOL_R + 4; }
      this.players.push(p); this.addHero(p, p.start, false);
    }
    if (!this.hunt) for (const s of campSpots()) this.camps.push({ x: s.x, z: s.z, ids: [], timer: 0.1 });
    chestSpots().forEach((s, i) => this.chests.push({ id: i, x: s.x, z: s.z, on: true, t: 0 }));
    for (let i = 0; i < 14; i++) this.dropAt('coin', ...this.randPoint(0.2, 0.9));
    this.ev.push({ type: 'event', e: this.event });
  }
  randPoint(a, b) { const ang = this.r() * Math.PI * 2, rr = R.arenaR * (a + (b - a) * Math.sqrt(this.r())); return [dcos(ang) * rr, dsin(ang) * rr]; }
  fogR() { return this.hunt || this.left > this.fogStart ? R.arenaR + 2 : R.fogTo + (R.fogFrom - R.fogTo) * (this.left / this.fogStart); }
  lvMul(p, key) { const l = p.lv ? (p.lv[key] || 1) : this.botLv; return 1 + 0.1 * (l - 1); }
  chestCost(p) { return Math.max(1, Math.min(R.chestMax, R.chestCost + p.opened * R.chestStep) - (this.event.k === 'cheap' ? 1 : 0)); }

  addHero(p, key, gold, x, z) {
    const h = HEROES[key], m = this.lvMul(p, key), k = (gold ? GOLD.hp : 1) * m;
    const u = { id: this.nextId++, kind: 'hero', key, gold: !!gold, owner: p.id, x: x ?? p.x, z: z ?? p.z, hp: h.hp * k, max: h.hp * k, m, cd: this.r() * 0.5, hits: 0, tgt: 0, tgtT: 0, busy: 0, fx: p.fx, fz: p.fz, moving: false };
    this.units.set(u.id, u); p.units.push(u.id);
    this.ev.push({ type: 'spawn', id: u.id }); return u;
  }
  addFoe(key, x, z, home) {
    const f = FOES[key];
    const u = { id: this.nextId++, kind: 'foe', key, owner: -1, x, z, hx: home ? home.x : x, hz: home ? home.z : z, hp: f.hp, max: f.hp, cd: 0.5, hits: 0, tgt: 0, tgtT: 0, busy: 0, fx: 0, fz: 1, moving: false };
    this.units.set(u.id, u); this.ev.push({ type: 'spawn', id: u.id }); return u;
  }
  stat(u) {
    if (u.kind === 'foe') return u.m ? Object.assign({}, FOES[u.key], { dmg: FOES[u.key].dmg * u.m }) : FOES[u.key];
    const h = HEROES[u.key], m = (u.m || 1) * (this.players[u.owner].buffT > 0 ? 1.3 : 1); return u.gold || m !== 1 ? Object.assign({}, h, { dmg: h.dmg * m * (u.gold ? GOLD.dmg : 1), heal: (h.heal || 0) * m * (u.gold ? GOLD.dmg : 1) }) : h;
  }
  dropAt(type, x, z, n = 1) {
    for (let i = 0; i < n; i++) {
      const a = this.r() * Math.PI * 2, s = n > 1 ? 0.6 + this.r() * 1.4 : 0;
      const pk = { id: this.nextId++, type, x: x + dcos(a) * s, z: z + dsin(a) * s, age: 0 }; pushOut(pk, 0.4);
      this.pickups.push(pk); this.ev.push({ type: 'drop', id: pk.id });
    }
  }
  hostile(a, b) { return a.owner !== b.owner; }

  // ---------------------------------------------------------------------------------------------
  step(dt) {
    if (this.over) return;
    this.t += dt; this.left = Math.max(0, this.sec - this.t);
    if (this.hunt) this.stepHunt(dt);
    else for (const at0 of R.bossAt) { const at = at0 * this.sec / R.matchSec; if (this.left <= at && !this.bossDone.has(at)) { this.bossDone.add(at); this.addFoe('divSepid', BOSS_HOME.x, BOSS_HOME.z, { x: BOSS_HOME.x, z: BOSS_HOME.z }); this.ev.push({ type: 'boss' }); } }
    if (!this.hunt && this.event.k === 'simorgh' && (this.rainT -= dt) <= 0) { this.rainT = 15; const fr = this.fogR() / R.arenaR; for (let i = 0; i < 3; i++) this.dropAt('gem', ...this.randPoint(0.05, Math.min(0.9, fr * 0.9))); this.ev.push({ type: 'rain' }); }
    for (const c of this.camps) {
      const had = c.ids.length; c.ids = c.ids.filter(id => this.units.has(id)); if (had && !c.ids.length) this.dropAt('gem', c.x, c.z);
      if (!c.ids.length && (c.timer -= dt) <= 0) { c.timer = R.campRespawn; for (let i = 0; i < R.campSize; i++) { const a = i / R.campSize * 6.28; c.ids.push(this.addFoe('divcheh', c.x + dcos(a) * 1.3, c.z + dsin(a) * 1.3, c).id); } }
    }
    if (!this.hunt && (this.coinT -= dt) <= 0) { this.coinT = 1.8; this.dropAt('coin', ...this.randPoint(0.1, Math.min(0.9, this.fogR() / R.arenaR * 0.9))); }
    for (const ch of this.chests) if (!ch.on && (ch.t -= dt) <= 0) { ch.on = true; this.ev.push({ type: 'chestOn', id: ch.id }); }
    for (const p of this.players) this.stepPlayer(p, dt);
    this.stepUnits(dt);
    this.stepJars(dt);
    this.stepPickups(dt);
    if (this.left <= 0) this.finish();
  }

  stepHunt(dt) {
    const H = this.hunt; H.ids = H.ids.filter(id => this.units.has(id));
    if (H.ids.length) return;
    if (H.wave >= H.last) { H.win = true; this.finish(); return; }
    if ((H.breakT -= dt) > 0) return;
    H.wave++; H.breakT = 5;
    const w = H.wave, n = Math.min(5 + w * 2, 24), k = 1 + 1.55 * (w - 1), kd = 1 + 1.25 * (w - 1), gates = 2 + (w > 3) + (w > 6), a0 = this.r() * 6.28;
    for (let i = 0; i < n; i++) {
      const g = i % gates, a = a0 + g / gates * 6.28 + (this.r() - 0.5) * 0.25, rr = R.arenaR - 3 - this.r() * 2;
      const u = this.addFoe('divcheh', dcos(a) * rr, dsin(a) * rr); u.aggro = true; u.m = kd; u.hp = u.max = FOES.divcheh.hp * k; H.ids.push(u.id);
    }
    if (w === H.last) { const b = this.addFoe('divSepid', BOSS_HOME.x, BOSS_HOME.z); b.aggro = true; b.m = 1.8; b.hp = b.max = FOES.divSepid.hp * 3; H.ids.push(b.id); this.ev.push({ type: 'boss' }); }
    this.ev.push({ type: 'wave', n: w, last: H.last });
  }
  stepPlayer(p, dt) {
    if (p.alive && p.units.length) p.lastKeys = p.units.map(id => this.units.get(id)).filter(Boolean).sort((a, b) => (b.gold - a.gold)).map(u => ({ key: u.key, gold: u.gold }));
    if (!p.alive) {
      if ((p.respawnT -= dt) <= 0) { p.alive = true; const fr = this.fogR(); [p.x, p.z] = this.randPoint(0.15, Math.min(0.75, fr / R.arenaR * 0.8)); const keys = p.lost && p.lost.length ? p.lost : [p.start]; keys.forEach((k, i) => this.addHero(p, k.key || k, !!k.gold, p.x + (i ? dcos(i * 2.4) : 0), p.z + (i ? dsin(i * 2.4) : 0))); p.lost = null; this.ev.push({ type: 'respawn', p: p.id }); }
      return;
    }
    if (p.buffT > 0) p.buffT -= dt;
    if (p.bot) this.botThink(p, dt);
    if (p.pick && (p.pickT -= dt) <= 0) this.choose(p, p.bot ? this.botChoice(p) : 0);
    let sp = R.speed * this.squadSpeed(p);
    let [ix, iz] = clampLen(p.ix, p.iz, 1);
    const mv = dhyp(ix, iz) > 0.3; if (mv && !p.mv) for (const id of p.units) { const w = this.units.get(id); if (w) w.tgtT = 0; } p.mv = mv;   // شروع حرکت: همه فوراً هدف را بازبینی کنند
    // شتاب نرم: رسیدن به سرعت کامل در ~۰٫۲ ثانیه و ایستادن در ~۰٫۱۵ ثانیه (بی‌پرش، ولی هنوز فرمان‌پذیر)
    const wx = ix * sp, wz = iz * sp, ddx = wx - (p.vx || 0), ddz = wz - (p.vz || 0), dl0 = dhyp(ddx, ddz), acc = (mv ? 30 : 40) * dt;
    if (dl0 > acc) { p.vx = (p.vx || 0) + ddx / dl0 * acc; p.vz = (p.vz || 0) + ddz / dl0 * acc; } else { p.vx = wx; p.vz = wz; }
    const ox = p.x, oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; pushOut(p, 0.35, p.x + ix * 3, p.z + iz * 3, sp * dt * 0.8);
    const l = dhyp(p.x, p.z), lim = R.arenaR - 1; if (l > lim) { p.x *= lim / l; p.z *= lim / l; }
    p.lvx = (p.x - ox) / dt; p.lvz = (p.z - oz) / dt;   // سرعت واقعی رهبر (پس از برخورد) برای پیش‌بینی جای گروه
    if (Math.abs(ix) + Math.abs(iz) > 0.05) { p.fx = ix; p.fz = iz; }
    // صندوقچه: رهبر کنارش برود و سکه بس باشد
    if (!p.pick) for (const ch of this.chests) {
      if (!ch.on || d2(p, ch) > sq(2.2)) continue;
      const cost = this.chestCost(p);
      if (p.coins < cost) { if (!p.bot) this.ev.push({ type: 'need', p: p.id, cost }); continue; }
      if (p.units.length >= R.maxSquad) { if (!p.bot) this.ev.push({ type: 'full', p: p.id }); continue; }
      p.coins -= cost; p.opened++; ch.on = false; ch.t = this.hunt ? 30 : 12;
      const a = HERO_KEYS[Math.floor(this.r() * HERO_KEYS.length)]; let b = a; while (b === a) b = HERO_KEYS[Math.floor(this.r() * HERO_KEYS.length)];
      p.pick = [a, b]; p.pickT = p.bot ? 0.6 : 8; this.ev.push({ type: 'chest', id: ch.id, p: p.id, pick: p.pick });
      break;
    }
  }
  squadSpeed(p) {
    let k = 1, fast = 0;
    for (const id of p.units) { const u = this.units.get(id); if (!u) continue; const h = HEROES[u.key]; if (h.aura === 'speed') k += u.gold ? 0.2 : 0.1; if (h.fast) fast++; }
    if (fast && fast === p.units.length) k += 0.1;
    return Math.min(k, 1.35);
  }
  choose(p, i) {
    if (!p.pick) return; const key = p.pick[i] || p.pick[0]; p.pick = null;
    const a = this.r() * 6.28; this.addHero(p, key, false, p.x + dcos(a), p.z + dsin(a));
    this.mergeCheck(p, key); this.ev.push({ type: 'picked', p: p.id, key });
  }
  mergeCheck(p, key) {
    const same = p.units.map(id => this.units.get(id)).filter(u => u && u.key === key && !u.gold);
    if (same.length < 3) return;
    const [keep, ...rest] = same; for (const u of rest.slice(0, 2)) { this.remove(u); }
    keep.gold = true; keep.max *= GOLD.hp; keep.hp = keep.max; this.ev.push({ type: 'merge', id: keep.id, p: p.id, key });
  }
  remove(u) { this.units.delete(u.id); if (u.owner >= 0) { const p = this.players[u.owner]; p.units = p.units.filter(i => i !== u.id); } this.ev.push({ type: 'gone', id: u.id }); }

  // ---------------------------------------------------------------------------------------------
  stepUnits(dt) {
    const all = [...this.units.values()], heroes = all.filter(u => u.kind === 'hero'), fogR = this.fogR();
    for (const u of all) {
      if (!this.units.has(u.id)) continue;
      const s = this.stat(u); u.cd -= dt; u.busy = Math.max(0, u.busy - dt);
      // مقصد: جای خود در گروه، یا خانه‌ی دیو
      let tx, tz, speed;
      if (u.kind === 'hero') {
        const p = this.players[u.owner], idx = p.units.indexOf(u.id), ang = idx * 2.39996, rr = idx ? 1.08 * Math.sqrt(idx) : 0;
        tx = p.x + dcos(ang) * rr; tz = p.z + dsin(ang) * rr; speed = R.speed * this.squadSpeed(p) * 1.3;
        if (dhyp(u.x, u.z) > fogR) { u.hp -= u.max * R.fogDps * dt; if (u.hp <= 0) { this.kill(u, null); continue; } }
      } else if (u.aggro) { const p = this.players[0]; tx = p.x; tz = p.z; speed = s.boss ? 2.6 : 3.4; } else { tx = u.hx; tz = u.hz; speed = s.boss ? 2.6 : 3.2; }
      // هدف: نزدیک‌ترین دشمن در برد (هر ۰٫۲۵ ثانیه)
      if ((u.tgtT -= dt) <= 0) {
        u.tgtT = 0.25; let best = 0, bd = Infinity;
        // قهرمان‌ها برای دیوها از جای خود بیرون می‌روند، ولی برای گروه‌های دیگر فقط وقتی نزدیک باشند (رهبر تصمیم می‌گیرد بجنگد یا نه)
        const mvL = u.kind === 'hero' && this.players[u.owner].mv;   // رهبر در حرکت: فرار ممکن باشد، تعقیب نه
        const aggroFoe = u.kind === 'foe' ? (u.aggro ? 60 : s.boss ? 7 : 4.5) : s.range + (mvL ? (s.ranged ? 0 : 0.35) : (s.ranged ? 0.5 : 2.6));
        const aggroPvp = mvL ? s.range * (s.ranged ? 0.8 : 1) : s.range * (s.ranged ? 0.8 : 1) + (s.ranged ? 0.2 : 0.8);
        const pool = u.kind === 'foe' ? heroes : all, lead = u.kind === 'hero' ? this.players[u.owner] : null;
        for (const v of pool) {
          if (v === u || !this.units.has(v.id) || !this.hostile(u, v)) continue;
          if (lead && d2(v, lead) > sq(5.5)) continue;   // فقط دشمن نزدیک گروه
          const dd = d2(u, v), ag = u.kind === 'hero' && v.kind === 'hero' ? aggroPvp : aggroFoe;
          if (dd < bd && dd < ag * ag) { bd = dd; best = v.id; }
        }
        if (u.kind === 'foe' && best && !u.aggro) { const v = this.units.get(best); if (v && sq(v.x - u.hx) + sq(v.z - u.hz) > sq(s.boss ? 13 : 8)) best = 0; }
        if (u.kind === 'hero' && best) { const p = this.players[u.owner]; if (d2(u, p) > sq(p.mv ? 3.2 : 7.5)) best = 0; }   // افسار گروه: دور از رهبر نجنگ، برگرد
        u.tgt = best;
      }
      const v = u.tgt && this.units.get(u.tgt);
      if (v) {
        const dd = Math.sqrt(d2(u, v)), reach = s.range + (v.kind === 'foe' && FOES[v.key].boss ? 1.0 : 0.3);
        const run = u.kind === 'hero' && this.players[u.owner].mv;
        if (!run) { u.fx = v.x - u.x; u.fz = v.z - u.z; }
        if (dd > reach) { if (!run) { tx = v.x; tz = v.z; } else if (dd > reach + 1.2) u.tgt = 0; }
        else { if (!run) { tx = u.x; tz = u.z; } if (u.cd <= 0) { if (run) { u.fx = v.x - u.x; u.fz = v.z - u.z; u.faceT = 0.3; } this.attack(u, v, s); } }
      }
      u.tx = tx; u.tz = tz;
      // سرعت دلخواه: در گروه = سرعت رهبر + کشش فنری به جای خود؛ در تعقیب = رو به هدف با آهسته‌شدن نزدیک آن
      const dx = tx - u.x, dz = tz - u.z, dl = dhyp(dx, dz), P0 = u.kind === 'hero' ? this.players[u.owner] : null;
      let wx = 0, wz = 0;
      if (u.busy <= 0) {
        if (P0 && (!v || this.players[u.owner].mv)) { wx = (P0.lvx || 0) + dx * 5; wz = (P0.lvz || 0) + dz * 5; }
        else if (dl > 0.05) { const k = Math.min(speed, dl * 7) / dl; wx = dx * k; wz = dz * k; }
        const wl = dhyp(wx, wz); if (wl > speed) { wx *= speed / wl; wz *= speed / wl; }
      }
      const ax = wx - (u.vx || 0), az = wz - (u.vz || 0), al = dhyp(ax, az), A = (u.kind === 'hero' ? 42 : 26) * dt;
      if (al > A) { u.vx = (u.vx || 0) + ax / al * A; u.vz = (u.vz || 0) + az / al * A; } else { u.vx = wx; u.vz = wz; }
      const vl = dhyp(u.vx, u.vz); u.moving = vl > 0.4;
      u.x += u.vx * dt; u.z += u.vz * dt;
      if (vl > 0.6 && (!v || (u.tgt && this.players[u.owner]?.mv && !((u.faceT -= dt) > 0)))) { u.fx = u.vx; u.fz = u.vz; }
    }
    // جدا نگه داشتن یگان‌ها از هم (بدون هم‌پوشانی)
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if (!this.units.has(a.id) || !this.units.has(b.id)) continue;
      const ra = a.kind === 'foe' && FOES[a.key].boss ? 1.2 : a.gold ? 0.68 : 0.52, rb = b.kind === 'foe' && FOES[b.key].boss ? 1.2 : b.gold ? 0.68 : 0.52, min = ra + rb;
      const dx = b.x - a.x, dz = b.z - a.z, dd = dx * dx + dz * dz;
      if (dd > 0.0001 && dd < min * min) { const l = Math.sqrt(dd), push = (min - l) * 0.4; a.x -= dx / l * push; a.z -= dz / l * push; b.x += dx / l * push; b.z += dz / l * push; }
    }
    for (const u of all) if (this.units.has(u.id)) pushOut(u, u.kind === 'foe' && FOES[u.key].boss ? 1.1 : 0.4, u.tx, u.tz, 0.12);
    // درمان زال
    for (const u of heroes) {
      const s = this.stat(u); if (!this.units.has(u.id)) continue;
      if (s.ab === 'banner' || s.ab === 'feather') u.abT = (u.abT ?? 4) - dt;
      if (s.ab === 'banner' && u.abT <= 0 && u.tgt) { const p = this.players[u.owner]; u.abT = 9; p.buffT = u.gold ? 5 : 3.5; this.ev.push({ type: 'banner', id: u.id, p: u.owner, t: p.buffT }); }
      if (s.ab === 'feather' && u.abT <= 0) {
        let low = null, lr = 0.45; for (const id of this.players[u.owner].units) { const w = this.units.get(id); if (w && d2(u, w) < 49 && w.hp / w.max < lr) { lr = w.hp / w.max; low = w; } }
        if (low) { u.abT = 8; low.hp = Math.min(low.max, low.hp + low.max * (u.gold ? 0.5 : 0.35)); this.ev.push({ type: 'feather', from: u.id, to: low.id }); }
      }
      if (!s.heal) continue;
      if ((u.healT = (u.healT || 0) - dt) > 0) continue; u.healT = 1;
      let any = false; for (const id of this.players[u.owner].units) { const w = this.units.get(id); if (w && w.hp < w.max && d2(u, w) < 25) { w.hp = Math.min(w.max, w.hp + s.heal); any = true; } }
      if (any) this.ev.push({ type: 'heal', id: u.id });
    }
    // تیرهای در راه
    this.shots = (this.shots || []).filter(sh => {
      if ((sh.t -= dt) > 0) return true;
      const v = this.units.get(sh.to), u = this.units.get(sh.from) || { owner: sh.owner, kind: 'hero', key: sh.key };
      if (v) this.damage(v, sh.dmg, u); return false;
    });
  }
  attack(u, v, s) {
    u.cd = s.cd; u.busy = u.kind === 'hero' && this.players[u.owner].mv ? 0 : 0.25; u.hits++;   // در فرار ضربه پا را نمی‌بندد
    if (s.ab === 'pierce' && u.hits % 4 === 0) {   // تیر آرش: خط ۹ متری، از همه می‌گذرد
      const dl = Math.sqrt(d2(u, v)) || 1, dx = (v.x - u.x) / dl, dz = (v.z - u.z) / dl, L = 9;
      for (const w of [...this.units.values()]) { if (!this.hostile(u, w)) continue; const ax = w.x - u.x, az = w.z - u.z, t = ax * dx + az * dz; if (t < 0 || t > L) continue; if (Math.abs(ax * dz - az * dx) < 0.75) { this.shots = this.shots || []; this.shots.push({ from: u.id, to: w.id, owner: u.owner, key: u.key, dmg: s.dmg * 1.6, t: t / 34 }); } }
      this.ev.push({ type: 'pierce', from: u.id, x: u.x, z: u.z, dx, dz, len: L });
      return;
    }
    if (s.ranged) {
      if (s.ab === 'chain' && u.hits % 3 === 0) {   // جام جم: پرتو به دشمن دوم هم می‌جهد
        let w2 = null, bd = sq(3.5); for (const w of this.units.values()) { if (w === v || !this.hostile(u, w)) continue; const dd = d2(v, w); if (dd < bd) { bd = dd; w2 = w; } }
        if (w2) { const t0 = Math.sqrt(d2(u, v)) / 14, t1 = t0 + Math.sqrt(bd) / 16; this.shots = this.shots || []; this.shots.push({ from: u.id, to: w2.id, owner: u.owner, key: u.key, dmg: s.dmg * 0.8, t: t1 }); this.ev.push({ type: 'chain', a: v.id, b: w2.id, d0: t0, t: t1 - t0 }); }
      }
      const dist = Math.sqrt(d2(u, v)), t = dist / (s.ranged === 'arrow' ? 22 : 14);
      this.shots = this.shots || []; this.shots.push({ from: u.id, to: v.id, owner: u.owner, key: u.key, dmg: s.dmg, t });
      this.ev.push({ type: 'shot', from: u.id, to: v.id, kind: s.ranged, t });
    } else {
      this.ev.push({ type: 'hit', from: u.id, to: v.id });
      if (s.ab === 'dash' && u.hits % 5 === 0) {   // یورش گردآفرید: پرش به دورترین دشمن نزدیک و چرخش شمشیر
        let tg = v, bd = 0; for (const w of this.units.values()) { if (!this.hostile(u, w)) continue; const dd = d2(u, w); if (dd < 25 && dd > bd) { bd = dd; tg = w; } }
        const dl = Math.sqrt(d2(u, tg)) || 1, x0 = u.x, z0 = u.z; u.x = tg.x - (tg.x - u.x) / dl * 0.8; u.z = tg.z - (tg.z - u.z) / dl * 0.8; u.vx = u.vz = 0;
        this.ev.push({ type: 'dash', id: u.id, x0, z0, x1: u.x, z1: u.z, gold: u.gold });
        for (const w of [...this.units.values()]) if (this.hostile(u, w) && d2(u, w) < sq(2.0)) this.damage(w, s.dmg * 1.3, u);
        return;
      }
      if (s.slam && u.hits % 3 === 0) {
        this.ev.push({ type: 'slam', id: u.id, x: u.x, z: u.z, gold: u.gold });
        for (const w of [...this.units.values()]) if (this.hostile(u, w) && d2(u, w) < sq(2.4)) this.damage(w, s.dmg, u);
      } else this.damage(v, s.dmg, u);
      if (s.boss) for (const w of [...this.units.values()]) if (w !== v && w.kind === 'hero' && d2(v, w) < sq(1.8)) this.damage(w, s.dmg * 0.5, u);
    }
  }
  damage(v, dmg, by) {
    if (!this.units.has(v.id)) return;
    if (v.kind === 'hero' && by && by.kind === 'hero') dmg *= R.pvp;
    v.hp -= dmg; this.ev.push({ type: 'dmg', id: v.id, n: Math.round(dmg), bx: by ? by.x : v.x, bz: by ? by.z : v.z, own: by ? by.owner : -1 });
    if (v.hp <= 0) this.kill(v, by);
  }
  kill(v, by) {
    this.remove(v); this.ev.push({ type: 'die', id: v.id, x: v.x, z: v.z, key: v.key, kind: v.kind, owner: v.owner, by: by ? (by.kind === 'foe' ? by.key : 'player') : 'fog', ko: by && by.owner >= 0 ? by.owner : -1, t: this.t });
    const killer = by && by.owner >= 0 ? this.players[by.owner] : null;
    if (v.kind === 'foe') {
      const f = FOES[v.key]; let coins = this.hunt && !f.boss ? 1 : f.coins;
      if (killer) for (const id of killer.units) { const w = this.units.get(id); if (w && HEROES[w.key].coinBonus) coins += w.gold ? 2 : 1; }
      this.dropAt('coin', v.x, v.z, Math.min(coins, (this.hunt ? 1 : f.coins) + 3)); if (f.gems) this.dropAt('gem', v.x, v.z, f.gems);
    } else {
      const p = this.players[v.owner];
      if (killer) killer.kills++;
      if (killer && p.gems > 0) { p.gems--; this.dropAt('gem', v.x, v.z); }
      if (!p.units.length && p.alive) {
        p.alive = false; p.respawnT = R.respawnSec; p.pick = null; p.lost = (p.lastKeys || []).slice(0, Math.max(1, Math.floor((p.lastKeys || []).length / 2)));
        const lose = Math.floor(p.gems * R.dropOnWipe); p.gems -= lose; if (lose) this.dropAt('gem', v.x, v.z, lose);
        this.ev.push({ type: 'wipe', p: p.id, lose, by: killer ? killer.id : -1 });
        if (this.hunt) this.finish();
      }
    }
  }
  stepJars(dt) {
    for (const j of this.jars) {
      if (!j.on) { if ((j.t -= dt) <= 0) { j.on = true; this.ev.push({ type: 'jarUp', id: j.id }); } continue; }
      let by = null;
      for (const u of this.units.values()) if (u.kind === 'hero' && sq(u.x - j.x) + sq(u.z - j.z) < 0.9) { by = u; break; }
      if (!by) continue;
      j.on = false; j.t = 26; const n = 1 + (this.r() < 0.4 ? 1 : 0) + (this.r() < 0.12 ? 2 : 0);
      this.dropAt('coin', j.x, j.z, n); this.ev.push({ type: 'jar', id: j.id, p: by.owner, n });
    }
  }
  stepPickups(dt) {
    const keep = [];
    for (const pk of this.pickups) {
      pk.age += dt; let got = null;
      for (const p of this.players) {
        if (!p.alive) continue;
        const ld = d2(p, pk);
        if (ld < sq(2.6) && pk.age > 0.4) { const l = Math.sqrt(ld) || 1, st = Math.min(l, 9 * dt); pk.x += (p.x - pk.x) / l * st; pk.z += (p.z - pk.z) / l * st; }
        if (ld < sq(0.8) && pk.age > 0.4) { got = p; break; }
        if (pk.age > 0.4) for (const id of p.units) { const u = this.units.get(id); if (u && d2(u, pk) < sq(0.7)) { got = p; break; } }
        if (got) break;
      }
      if (got) { if (pk.type === 'coin') got.coins++; else got.gems++; this.ev.push({ type: 'pick', id: pk.id, p: got.id, kind: pk.type }); }
      else keep.push(pk);
    }
    this.pickups = keep;
  }

  // ---------------------------------------------------------------------------------------------
  power(p) { let s = 0; for (const id of p.units) { const u = this.units.get(id); if (u) { const st = this.stat(u); s += (u.hp + 100) * (st.dmg / st.cd); } } return s; }
  botChoice(p) {
    const cnt = k => p.units.filter(id => { const u = this.units.get(id); return u && u.key === k && !u.gold; }).length;
    const [a, b] = p.pick; return cnt(b) > cnt(a) ? 1 : cnt(a) > cnt(b) ? 0 : (this.r() < 0.5 ? 0 : 1);
  }
  botThink(p, dt) {
    const ai = p.ai; if ((ai.t -= dt) > 0) { this.steer(p); return; }
    ai.t = 0.35 + this.r() * 0.2;
    const fogR = this.fogR(), me = this.power(p);
    let goal = null, mode = 'roam';
    if (dhyp(p.x, p.z) > fogR - 3) { goal = [0, 0]; mode = 'fog'; }
    if (!goal) { // خطر و فرصت: گروه‌های نزدیک
      let flee = null, prey = null, pd = Infinity;
      for (const q of this.players) {
        if (q === p || !q.alive) continue; const dd = d2(p, q); if (dd > sq(10)) continue;
        const qp = this.power(q);
        if (qp > me * 1.05 && dd < sq(7.5)) flee = q;
        else if (qp < me * 0.6 && p.units.length >= 3 && dd < sq(8) && dd < pd) { pd = dd; prey = q; }
      }
      if (flee) { const dx = p.x - flee.x, dz = p.z - flee.z, l = dhyp(dx, dz) || 1; goal = [p.x + dx / l * 8, p.z + dz / l * 8]; mode = 'flee'; }
      else if (prey) { goal = [prey.x, prey.z]; mode = 'hunt'; }
    }
    if (!goal && p.coins >= this.chestCost(p) && p.units.length < R.maxSquad) {
      let best = null, bd = Infinity; for (const ch of this.chests) if (ch.on && dhyp(ch.x, ch.z) < fogR - 2) { const dd = d2(p, ch); if (dd < bd) { bd = dd; best = ch; } }
      if (best) { goal = [best.x, best.z]; mode = 'chest'; }
    }
    if (!goal) {
      let best = null, bd = sq(13); for (const pk of this.pickups) { const dd = d2(p, pk) * (pk.type === 'gem' ? 0.4 : 1); if (dd < bd) { bd = dd; best = pk; } }
      if (best) { goal = [best.x, best.z]; mode = 'loot'; }
    }
    if (!goal) {
      let best = null, bd = Infinity;
      for (const u of this.units.values()) { if (u.kind !== 'foe' || dhyp(u.x, u.z) > fogR - 1) continue; const boss = FOES[u.key].boss; if (boss && me < 9000) continue; const dd = d2(p, u) * (boss ? 0.5 : 1); if (dd < bd) { bd = dd; best = u; } }
      if (best) { goal = [best.x, best.z]; mode = 'farm'; }
    }
    if (!goal) { if (ai.mode !== 'roam' || d2(p, { x: ai.tx, z: ai.tz }) < 4) [ai.tx, ai.tz] = this.randPoint(0.1, Math.min(0.85, fogR / R.arenaR * 0.85)); goal = [ai.tx, ai.tz]; }
    ai.mode = mode; ai.tx = goal[0]; ai.tz = goal[1]; this.steer(p);
  }
  steer(p) {
    const dx = p.ai.tx - p.x, dz = p.ai.tz - p.z, l = dhyp(dx, dz);
    const stopAt = p.ai.mode === 'farm' ? 2.2 : 0.3;
    if (l < stopAt) { p.ix = p.iz = 0; return; }
    p.ix = dx / l; p.iz = dz / l;
  }

  // اثر انگشت وضعیت: گوشی‌های یک مسابقه باید عدد یکسان بدهند
  hash() {
    let h = 0x811c9dc5 ^ this.nextId; const f = v => { h = Math.imul(h ^ (Math.round(v * 256) | 0), 16777619); };
    for (const u of this.units.values()) { f(u.id); f(u.x); f(u.z); f(u.hp); }
    for (const p of this.players) { f(p.x); f(p.z); f(p.gems); f(p.coins); f(p.units.length); }
    for (const j of this.jars) f(j.on ? 1 : j.t);
    f(this.pickups.length); return (h >>> 0).toString(36);
  }
  rank() { return this.players.slice().sort((a, b) => b.gems - a.gems || b.kills - a.kills); }
  finish() { this.over = true; this.ev.push({ type: 'end', rank: this.rank().map(p => p.id) }); }
}
