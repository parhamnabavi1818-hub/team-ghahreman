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

function sampleKeys(def, f) {
  const k = def.keys; let i = 1; while (i < k.length - 1 && k[i][0] < f) i++;
  const [f0, a] = k[i - 1], [f1, b, e] = k[i], t = ease[e](Math.min(1, Math.max(0, (f - f0) / (f1 - f0 || 1))));
  const out = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[n] || [0, 0, 0], y = b[n] || [0, 0, 0]; out[n] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; }
  return out;
}

// ساخت کلیپ‌ها برای یک مدل (حالت آرام استخوان‌ها از خود مدل خوانده می‌شود)
export function buildClips(gltf) {
  const bones = {}; gltf.scene.traverse(o => { if (o.isBone) bones[o.name] = o; });
  if (!BONES.every(n => bones[n])) return gltf.animations;
  const rq = {}, rp = {}; for (const n of BONES) { rq[n] = bones[n].quaternion.clone(); rp[n] = bones[n].position.clone(); }
  // قد مدل در واحد استخوان‌ها: از کلیپ دویدن قدیمی (بالا رفتن لگن = ۰٫۰۳۵ قد) یا از فاصله‌ی سر تا پا
  let h = 1; { const tr = gltf.animations.find(a => a.name === 'Run')?.tracks.find(t => t.name === 'pelvis.position'); if (tr) { let m = 0; for (let i = 0; i < tr.values.length; i += 3) m = Math.max(m, Math.hypot(tr.values[i] - rp.pelvis.x, tr.values[i + 1] - rp.pelvis.y, tr.values[i + 2] - rp.pelvis.z)); if (m > 1e-5) h = m / 0.035; } }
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
    make('Run', 16, i => runPose(i / 16), true),
    make('Walk', 26, i => runPose(i / 26, 0.5), true),
    make('Victory', 40, i => victoryPose(i / 40), true)
  ];
  for (const [name, def] of Object.entries(KEYS)) clips.push(make(name, def.len, i => sampleKeys(def, i), false));
  return clips;
}
