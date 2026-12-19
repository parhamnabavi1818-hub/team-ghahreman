// تیم قهرمان — لایه‌ی شبکه: نام، دوست، گروه و همگام‌سازی مسابقه با سرور سبک
// سرور فقط تغییرِ دسته‌ی هر بازیکن را با شماره‌ی تیک پخش می‌کند؛ هر گوشی مسابقه را خودش حساب می‌کند.
import { SIMV } from './sim.js';

const Q = new URLSearchParams(globalThis.location ? location.search : '');
export const BASE = Q.get('mp') || globalThis.TG_MP_BASE || 'https://8us.ir/api/tg/';
const ID_KEY = 'tg_mp_v1';
export const ID = (() => { try { return JSON.parse(localStorage.getItem(ID_KEY)) || {}; } catch (e) { return {}; } })();
const saveId = () => { try { localStorage.setItem(ID_KEY, JSON.stringify(ID)); } catch (e) { } };
if (Q.get('mptok')) { ID.tok = Q.get('mptok'); ID.name = Q.get('mpname') || '?'; }   // فقط برای آزمون خودکار

// درخواست ساده (text/plain → مرورگر پیش‌پرسش CORS نمی‌فرستد)
export async function api(op, body = {}, timeout = 8000) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(BASE + op, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(Object.assign({ tok: ID.tok, v: SIMV }, body)), signal: ctl.signal, cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && op !== 'reg') { delete ID.tok; saveId(); }
    return { ok: r.ok, st: r.status, d };
  } catch (e) { return { ok: false, st: 0, d: { err: 'اتصال به سرور برقرار نشد' } }; }
  finally { clearTimeout(tm); }
}

export async function register(name) {
  const r = await api('reg', { name });
  if (r.ok) { ID.name = r.d.name; ID.tok = r.d.tok; saveId(); }
  return r;
}
export const hasId = () => !!ID.tok;

// ---------- مسابقه‌ی همگام (قفل‌گام با ساعت سرور) ----------
export class NetMatch {
  constructor(info) {
    this.id = info.id; this.me = info.me; this.tok = info.tok || ID.tok; this.tick = 0; this.cur = 0; this.ev = []; this.ei = 0;
    this.ix = 0; this.iz = 0; this.c = null; this.cs = 0; this.h = null; this.ds = false; this.on = true; this.err = 0;
    this.inAt = performance.now() + (info.in || 0) * 1000;   // زمان شروع به ساعت همین گوشی
    this.rtt = 0.15; this.lat = 0.25; this.sent = [];        // تأخیر واقعی دسته تا اثر (برای پیش‌بینی نمایشی)
    this.loop();
  }
  input(ix, iz) {
    const q = v => Math.max(-64, Math.min(64, Math.round(v * 64)));
    const a = q(ix), b = q(iz); if (a !== this.ix || b !== this.iz) { this.ix = a; this.iz = b; this.sent.push([performance.now(), a, b]); if (this.sent.length > 40) this.sent.shift(); }
  }
  pick(i) { this.c = i; this.cs++; }
  emote(i) { this.e = i; this.es = (this.es || 0) + 1; }
  async loop() {
    while (this.on) {
      const t0 = performance.now();
      const r = await api('sync', { tok: this.tok, m: this.id, from: this.cur, ix: this.ix / 64, iz: this.iz / 64, c: this.c, cs: this.cs, e: this.e, es: this.es || 0, h: this.h }, 6000);
      if (!this.on) break;
      if (!r.ok) {
        if (r.st === 404) { this.on = false; this.gone = true; break; }
        this.err++; await new Promise(f => setTimeout(f, Math.min(2000, 200 * this.err))); continue;
      }
      this.err = 0; this.h = null;
      const d = r.d; this.rtt += ((performance.now() - t0) / 1000 - this.rtt) * 0.2;
      if (d.in > 0) this.inAt = performance.now() + d.in * 1000;
      for (const e of d.ev) this.ev.push(e);
      this.cur = Math.max(this.cur, d.cur); if (d.ds) this.ds = true;
      if (d.cur === 0) await new Promise(f => setTimeout(f, Math.min(400, Math.max(30, (this.inAt - performance.now()) / 2))));
    }
  }
  // پیش از گام شماره‌ی tick: رخدادهای همان تیک را روی مسابقه بنشان
  apply(sim) {
    const now = performance.now();
    while (this.ei < this.ev.length && this.ev[this.ei][0] <= this.tick) {
      const [, s, a, b] = this.ev[this.ei++], p = sim.players[s]; if (!p) continue;
      if (a === 'b') { p.bot = true; }
      else if (a === 'h') { p.bot = false; p.ix = p.iz = 0; }
      else if (a === 'c') { if (p.pick) sim.choose(p, b); }
      else if (a === 'e') { if (s !== this.me && this.onEmote) this.onEmote(s, b); }
      else if (!p.bot) {
        p.ix = a / 64; p.iz = b / 64;
        if (s === this.me) { for (let i = this.sent.length - 1; i >= 0; i--) if (this.sent[i][1] === a && this.sent[i][2] === b) { const L = (now - this.sent[i][0]) / 1000; if (L < 1.5) this.lat += (L - this.lat) * 0.25; this.sent.splice(0, i + 1); break; } }
      }
    }
  }
  after(sim) { this.tick++; if (this.tick % 150 === 0) this.h = [this.tick, sim.hash()]; }
  leave() { if (!this.on) return; this.on = false; api('sync', { tok: this.tok, m: this.id, leave: 1 }); }
  get wait() { return Math.max(0, (this.inAt - performance.now()) / 1000); }
}
