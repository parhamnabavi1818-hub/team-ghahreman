// تیم قهرمان — موتور صدا: جلوه‌ها و موسیقی، همه ساخته با Web Audio (بدون فایل)
// موسیقی در دستگاه شور (ربع‌پرده‌ی واقعی) با سازهای ساختگی سنتورمانند، تنبک و دف و واخوان.
let AC = null, OUT, SFX, MUS, REV, ON = { sfx: true, mus: true }, NOISE = null, last = {};

function ctx() {
  if (AC) return AC;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  AC = new C({ latencyHint: 'interactive' });
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  OUT = AC.createGain(); OUT.gain.value = 0.9; OUT.connect(comp); comp.connect(AC.destination);
  SFX = AC.createGain(); SFX.gain.value = ON.sfx ? 0.85 : 0; SFX.connect(OUT);
  MUS = AC.createGain(); MUS.gain.value = ON.mus ? 0.32 : 0; MUS.connect(OUT);
  // پژواک: پاسخ ضربه‌ی نویز رو به افول (حس فضای باز باغ)
  REV = AC.createConvolver(); const len = AC.sampleRate * 1.6, ir = AC.createBuffer(2, len, AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  REV.buffer = ir; const rg = AC.createGain(); rg.gain.value = 0.32; REV.connect(rg); rg.connect(OUT);
  NOISE = AC.createBuffer(1, AC.sampleRate * 1.0, AC.sampleRate); const nd = NOISE.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return AC;
}
// iOS: صدا فقط پس از اولین لمس روشن می‌شود
export function unlock() { const c = ctx(); if (c && c.state !== 'running') c.resume(); }
for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, unlock, { passive: true });
export function setOn(k, v) { ON[k] = v; if (!AC) return; const g = k === 'sfx' ? SFX : MUS; g.gain.setTargetAtTime(v ? (k === 'sfx' ? 0.85 : 0.32) : 0, AC.currentTime, 0.08); }

// ---------- قطعه‌های سازنده ----------
function env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
function tone(dst, t, f, { type = 'sine', a = 0.004, d = 0.2, v = 0.3, f2, rev = 0, det = 0 } = {}) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det;
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d); env(g, t, a, v, d); o.connect(g); g.connect(dst); if (rev) { const s = AC.createGain(); s.gain.value = rev; g.connect(s); s.connect(REV); }
  o.start(t); o.stop(t + a + d + 0.05); return o;
}
function noise(dst, t, { f = 1000, q = 1, type = 'bandpass', a = 0.002, d = 0.1, v = 0.3, f2, rev = 0 } = {}) {
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = NOISE; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q; if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  env(g, t, a, v, d); s.connect(fl); fl.connect(g); g.connect(dst); if (rev) { const r = AC.createGain(); r.gain.value = rev; g.connect(r); r.connect(REV); }
  s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05);
}
// زنگ FM (سکه، گوهر، جادو)
function bell(dst, t, f, v = 0.2, d = 0.5, rev = 0.4, ratio = 3.5) {
  const c = AC.createOscillator(), m = AC.createOscillator(), mg = AC.createGain(), g = AC.createGain();
  c.frequency.value = f; m.frequency.value = f * ratio; mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + d);
  m.connect(mg); mg.connect(c.frequency); env(g, t, 0.002, v, d); c.connect(g); g.connect(dst); const r = AC.createGain(); r.gain.value = rev; g.connect(r); r.connect(REV);
  c.start(t); m.start(t); c.stop(t + d + 0.05); m.stop(t + d + 0.05);
}
const nt = (base, semi) => base * Math.pow(2, semi / 12);

// ---------- جلوه‌ها ----------
const FX = {
  hit(t, k) { noise(SFX, t, { f: 1400, q: 0.8, d: 0.07, v: 0.35 * k }); tone(SFX, t, 140, { f2: 48, d: 0.13, v: 0.5 * k }); },
  swing(t, k) { noise(SFX, t, { f: 500, f2: 2600, q: 2.5, a: 0.03, d: 0.14, v: 0.22 * k }); },
  slam(t, k) { tone(SFX, t, 90, { f2: 32, d: 0.45, v: 0.8 * k, rev: 0.4 }); noise(SFX, t, { type: 'lowpass', f: 900, f2: 120, d: 0.4, v: 0.5 * k, rev: 0.3 }); },
  shoot(t, k) { tone(SFX, t, 520, { type: 'triangle', f2: 260, d: 0.09, v: 0.22 * k }); noise(SFX, t + 0.01, { f: 3000, f2: 1200, q: 3, d: 0.12, v: 0.12 * k }); },
  magic(t, k) { bell(SFX, t, 1320, 0.09 * k, 0.35, 0.5, 2.01); bell(SFX, t + 0.05, 1760, 0.07 * k, 0.3, 0.5, 2.01); },
  jar(t, k) { noise(SFX, t, { f: 2400, q: 1.2, d: 0.09, v: 0.4 * k }); noise(SFX, t + 0.03, { type: 'lowpass', f: 700, d: 0.16, v: 0.3 * k }); for (let i = 0; i < 4; i++) tone(SFX, t + 0.04 + i * 0.035, 900 + i * 380, { type: 'triangle', f2: 600 + i * 200, d: 0.05, v: 0.07 * k }); },
  coin(t, k) { bell(SFX, t, 1568, 0.16 * k, 0.25, 0.25, 3.5); bell(SFX, t + 0.07, 2093, 0.14 * k, 0.4, 0.3, 3.5); },
  gem(t, k) { [0, 4, 7, 12].forEach((s, i) => bell(SFX, t + i * 0.05, nt(1047, s), 0.13 * k, 0.6, 0.6, 2.01)); },
  pop(t, k) { tone(SFX, t, 700, { f2: 180, d: 0.09, v: 0.25 * k }); noise(SFX, t, { f: 2500, q: 1, d: 0.05, v: 0.12 * k }); },
  chest(t, k) { noise(SFX, t, { type: 'lowpass', f: 300, f2: 1200, q: 6, a: 0.05, d: 0.22, v: 0.3 * k }); tone(SFX, t + 0.18, 110, { f2: 60, d: 0.18, v: 0.45 * k }); [0, 4, 7, 11, 14].forEach((s, i) => bell(SFX, t + 0.25 + i * 0.06, nt(784, s), 0.12 * k, 0.7, 0.6, 2.01)); },
  pick(t, k) { tone(SFX, t, 660, { type: 'triangle', d: 0.08, v: 0.2 * k }); tone(SFX, t + 0.06, 990, { type: 'triangle', d: 0.14, v: 0.2 * k, rev: 0.3 }); },
  merge(t, k) { noise(SFX, t, { f: 300, f2: 4000, q: 1.5, a: 0.35, d: 0.2, v: 0.25 * k, rev: 0.5 }); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(SFX, t + i * 0.055, nt(523, s), 0.14 * k, 0.9, 0.7, 2.01)); FX.slam(t + 0.45, k * 0.8); },
  bad(t, k) { tone(SFX, t, 392, { type: 'triangle', f2: 196, d: 0.5, v: 0.25 * k, rev: 0.4 }); tone(SFX, t + 0.15, 311, { type: 'triangle', f2: 156, d: 0.6, v: 0.2 * k, rev: 0.4 }); },
  // کرنا: شیپور بلند باستانی برای شروع موج
  horn(t, k) { for (const [f, s, d] of [[147, 0, 0.5], [220, 0.45, 0.9]]) for (const det of [-8, 0, 9]) { const o = AC.createOscillator(), fl = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; fl.type = 'lowpass'; fl.frequency.setValueAtTime(300, t + s); fl.frequency.linearRampToValueAtTime(1600, t + s + 0.25); g.gain.setValueAtTime(0.0001, t + s); g.gain.linearRampToValueAtTime(0.09 * k, t + s + 0.12); g.gain.setValueAtTime(0.09 * k, t + s + d - 0.15); g.gain.linearRampToValueAtTime(0.0001, t + s + d); o.connect(fl); fl.connect(g); g.connect(SFX); const r = AC.createGain(); r.gain.value = 0.5; g.connect(r); r.connect(REV); o.start(t + s); o.stop(t + s + d + 0.05); } },
  click(t, k) { tone(SFX, t, 1200, { type: 'triangle', d: 0.03, v: 0.12 * k }); },
  upgrade(t, k) { [0, 4, 7, 12].forEach((s, i) => { tone(SFX, t + i * 0.09, nt(523, s), { type: 'triangle', d: 0.25, v: 0.16 * k, rev: 0.4 }); bell(SFX, t + i * 0.09, nt(1047, s), 0.08 * k, 0.5, 0.5, 2.01); }); FX.slam(t + 0.36, 0.6 * k); },
  win(t, k) { [[0, 0], [4, 0.14], [7, 0.28], [12, 0.42], [7, 0.62], [12, 0.76]].forEach(([s, d]) => { tone(SFX, t + d, nt(392, s), { type: 'sawtooth', d: 0.3, v: 0.06 * k, rev: 0.5 }); bell(SFX, t + d, nt(784, s), 0.1 * k, 0.6, 0.6, 2.01); }); },
  lose(t, k) { [[0, 0], [-1, 0.25], [-3, 0.5], [-5, 0.8]].forEach(([s, d]) => tone(SFX, t + d, nt(330, s), { type: 'triangle', d: 0.45, v: 0.18 * k, rev: 0.5 })); },
};
// k: بلندی (۰ تا ۱)؛ گاز: صدای تکراری یک نوع در کمتر از gap ثانیه پخش نمی‌شود
const GAP = { hit: 0.05, swing: 0.06, shoot: 0.06, magic: 0.08, coin: 0.04, pop: 0.05, slam: 0.12 };
export function play(name, k = 1) {
  if (!ON.sfx || !ctx() || AC.state !== 'running' || !FX[name] || k < 0.03) return;
  const t = AC.currentTime; if (GAP[name] && t - (last[name] || 0) < GAP[name]) return; last[name] = t;
  FX[name](t + 0.005, Math.min(1, k));
}

// ---------- موسیقی: دستگاه شور روی «ر» ----------
// درجه‌ها به سنت از تونیک: ۰، ۱۵۰ (می کرن)، ۳۰۰، ۵۰۰، ۷۰۰، ۸۰۰، ۱۰۰۰
const SHUR = [0, 150, 300, 500, 700, 800, 1000], D = 146.83;
const deg = (i, oct = 0) => { const n = SHUR.length, o = Math.floor(i / n), j = ((i % n) + n) % n; return D * Math.pow(2, (SHUR[j] + 1200 * (o + oct)) / 1200); };
let M = null;
function rng(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
// جمله‌ی ملودی: حرکت گام‌به‌گام با پرش‌های کوچک، پایان روی شاهد یا تونیک؛ هر جمله دو بار با تغییر کوچک
function phrase(r, len, start) { const p = []; let x = start; for (let i = 0; i < len; i++) { p.push(r() < 0.18 ? null : x); const s = r(); x += s < 0.4 ? 1 : s < 0.8 ? -1 : s < 0.9 ? 2 : -2; x = Math.max(-1, Math.min(9, x)); } p[len - 1] = r() < 0.5 ? 3 : 0; return p; }
function santur(t, f, v) { for (const [m, g, dd] of [[1, 1, 1.1], [2.01, 0.35, 0.5], [3.02, 0.12, 0.3]]) { const o = AC.createOscillator(), e = AC.createGain(); o.type = m === 1 ? 'triangle' : 'sine'; o.frequency.value = f * m; o.detune.value = (Math.random() - 0.5) * 6; env(e, t, 0.002, v * g, dd); o.connect(e); e.connect(MUS); const r = AC.createGain(); r.gain.value = 0.35; e.connect(r); r.connect(REV); o.start(t); o.stop(t + dd + 0.05); } }
function dum(t, v) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.18); env(g, t, 0.003, v, 0.28); o.connect(g); g.connect(MUS); o.start(t); o.stop(t + 0.35); }
function tak(t, v) { noise(MUS, t, { f: 3200, q: 2.5, d: 0.05, v }); }
function daf(t, v) { noise(MUS, t, { f: 900, q: 0.7, d: 0.16, v, rev: 0.2 }); noise(MUS, t, { f: 5000, q: 1, d: 0.25, v: v * 0.35 }); }
function drone(t, d, v) { for (const [f, g] of [[D / 2, 1], [D * 0.75, 0.5], [D, 0.35]]) for (const det of [-5, 5]) { const o = AC.createOscillator(), fl = AC.createBiquadFilter(), e = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; fl.type = 'lowpass'; fl.frequency.value = 520; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(v * g, t + d * 0.3); e.gain.linearRampToValueAtTime(0.0001, t + d); o.connect(fl); fl.connect(e); e.connect(MUS); o.start(t); o.stop(t + d + 0.05); } }

// mode: 'menu' (آرام، ۸۴ ضرب) یا 'battle' (پرشور، ۱۱۲ ضرب، ریتم ۶/۸)
export function music(mode) {
  if (!mode) return stopMusic(); if (!ctx()) return; if (M && M.mode === mode) return; stopMusic();
  const r = rng(mode === 'menu' ? 7 : 11), bpm = mode === 'menu' ? 84 : 112, step = 60 / bpm / 2;   // هر گام = چنگ
  const A = phrase(r, 12, 4), B = phrase(r, 12, 6), C2 = phrase(r, 12, 2), song = [A, A.map((x, i) => i > 8 && x !== null ? x + 1 : x), B, C2];
  M = { mode, t0: 0, i: 0, step, song, timer: 0 };
  const start = () => {
    M.t0 = AC.currentTime + 0.1;
    M.timer = setInterval(() => {
      if (!M || AC.state !== 'running') return;
      while (M.t0 + M.i * M.step < AC.currentTime + 0.25) {
        const t = M.t0 + M.i * M.step, bar = Math.floor(M.i / 12), s = M.i % 12, ph = M.song[bar % M.song.length], n = ph[s];
        const battle = mode === 'battle';
        if (s === 0 && bar % 2 === 0) drone(t, M.step * 24, battle ? 0.045 : 0.06);
        if (n !== null && (battle || s % 2 === 0 || r() < 0.5)) { santur(t, deg(n, 1), battle ? 0.12 : 0.1); if (battle && s % 3 === 0) santur(t + M.step * 0.5, deg(n, 1), 0.05); }   // تریل ریز سنتور
        // ریتم ۶/۸: دام روی ۱ و ۴، تک‌ها بین، دف هر دو میزان
        if (battle) { if (s % 6 === 0) dum(t, 0.5); if (s % 6 === 3) dum(t, 0.3); if (s % 2 === 1) tak(t, 0.08 + (s % 6 === 5 ? 0.06 : 0)); if (s === 0) daf(t, 0.2); }
        else { if (s % 6 === 0) dum(t, 0.22); if (s % 6 === 4) tak(t, 0.05); }
        M.i++;
      }
    }, 40);
  };
  if (AC.state === 'running') start(); else { const w = setInterval(() => { if (!M) return clearInterval(w); if (AC.state === 'running') { clearInterval(w); start(); } }, 200); }
}
export function stopMusic() { if (M) { clearInterval(M.timer); M = null; } }
