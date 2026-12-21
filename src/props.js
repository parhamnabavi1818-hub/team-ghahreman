// تیم قهرمان: سلاح و ابزار دست قهرمان‌های سرکوچک، ساخته با کد و بسته به استخوان دست راست (handR)
// محور استخوان دست در حالت ایستاده: Y رو به پایین (طول دست)، Z رو به جلو. واحد = واحد خود مدل (قد مدل حدود ۲)
import * as THREE from 'three';
import { toon } from './style3d.js';

const MAT = {};
function mat(name, color, opts = {}) {
  if (!MAT[name]) MAT[name] = toon(new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.5 }, opts)), 1.0);
  return MAT[name];
}
const G = {};
function geo(name, make) { return G[name] || (G[name] = make()); }
const mesh = (g, m, p, r, s) => { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r); if (s) o.scale.set(...s); return o; };

// گرز رستم: دسته‌ی چوبی با حلقه‌های طلایی و سر گاوسر ساده‌شده (گوی مفرغی با پره و دو شاخ کوتاه)
function gorz() {
  const g = new THREE.Group(), wood = mat('wood', '#5a3420'), gold = mat('gold', '#e0b040', { metalness: 0.6, roughness: 0.35 }), bronze = mat('bronze', '#a8642c', { metalness: 0.5, roughness: 0.4 });
  g.add(mesh(geo('gz_h', () => new THREE.CylinderGeometry(0.036, 0.042, 0.62, 10)), wood, [0, 0.2, 0]));
  for (const y of [-0.1, 0.02, 0.4]) g.add(mesh(geo('gz_r', () => new THREE.CylinderGeometry(0.043, 0.043, 0.035, 12)), gold, [0, y, 0]));
  g.add(mesh(geo('gz_p', () => new THREE.SphereGeometry(0.045, 12, 8)), gold, [0, -0.12, 0]));
  const head = new THREE.Group(); head.position.y = 0.6; g.add(head);
  head.add(mesh(geo('gz_b', () => new THREE.SphereGeometry(0.155, 20, 14)), bronze));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; head.add(mesh(geo('gz_f', () => new THREE.BoxGeometry(0.03, 0.2, 0.07)), gold, [Math.cos(a) * 0.135, 0, Math.sin(a) * 0.135], [0, -a, 0])); }
  for (const s of [-1, 1]) head.add(mesh(geo('gz_horn', () => new THREE.ConeGeometry(0.04, 0.2, 8)), gold, [s * 0.13, 0.13, 0.03], [0.3, 0, -s * 0.95]));
  head.add(mesh(geo('gz_t', () => new THREE.ConeGeometry(0.04, 0.12, 8)), gold, [0, 0.19, 0]));
  return g;
}

// کمان آرش: کمان خمیده‌ی چوبی با سرهای طلایی و زه، در دست چپ؛ قوس رو به جلو
function bow() {
  const g = new THREE.Group(), wood = mat('bowwood', '#8a4a22'), gold = mat('gold', '#e0b040', { metalness: 0.6, roughness: 0.35 }), str = mat('string', '#f4ead0');
  const arc = mesh(geo('bw_a', () => new THREE.TorusGeometry(0.36, 0.026, 8, 28, 2.3)), wood); arc.rotation.set(0, -Math.PI / 2, -1.15); arc.position.z = -0.27; g.add(arc);
  const ends = [-1.15, 1.15].map(t => [0, Math.sin(t) * 0.36, Math.cos(t) * 0.36 - 0.27]);
  for (const e of ends) g.add(mesh(geo('bw_t', () => new THREE.SphereGeometry(0.034, 10, 8)), gold, e));
  const len = ends[1][1] - ends[0][1]; g.add(mesh(geo('bw_s', () => new THREE.CylinderGeometry(0.006, 0.006, 1, 5)), str, [0, 0, ends[0][2]], null, [1, len, 1]));
  g.add(mesh(geo('bw_g', () => new THREE.CylinderGeometry(0.036, 0.036, 0.1, 10)), gold, [0, 0, 0.09]));
  return g;
}
// شمشیر گردآفرید: تیغه‌ی نقره‌ای کمی پهن، قبضه‌ی طلایی، دسته‌ی چرمی
function sword() {
  const g = new THREE.Group(), steel = mat('steel', '#dfe6ee', { metalness: 0.8, roughness: 0.25 }), gold = mat('gold', '#e0b040', { metalness: 0.6, roughness: 0.35 }), leather = mat('leather', '#5b2a1a');
  g.add(mesh(geo('sw_g', () => new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8)), leather, [0, 0, 0]));
  g.add(mesh(geo('sw_p', () => new THREE.SphereGeometry(0.042, 10, 8)), gold, [0, -0.1, 0]));
  g.add(mesh(geo('sw_c', () => new THREE.BoxGeometry(0.3, 0.05, 0.07)), gold, [0, 0.1, 0]));
  g.add(mesh(geo('sw_b', () => new THREE.BoxGeometry(0.11, 0.66, 0.022)), steel, [0, 0.45, 0]));
  g.add(mesh(geo('sw_tip', () => new THREE.ConeGeometry(0.078, 0.15, 4)), steel, [0, 0.855, 0], [0, Math.PI / 4, 0], [1, 1, 0.24]));
  return g;
}
// پتک کاوه: دسته‌ی چوبی بلند و سر آهنی چهارگوش با لبه‌ی مسی
function hammer() {
  const g = new THREE.Group(), wood = mat('wood', '#5a3420'), iron = mat('iron', '#7a828c', { metalness: 0.6, roughness: 0.4 }), copper = mat('copper', '#c87a3a', { metalness: 0.6, roughness: 0.35 });
  g.add(mesh(geo('hm_h', () => new THREE.CylinderGeometry(0.034, 0.04, 0.62, 10)), wood, [0, 0.2, 0]));
  g.add(mesh(geo('hm_b', () => new THREE.BoxGeometry(0.36, 0.18, 0.18)), iron, [0, 0.55, 0]));
  for (const x of [-0.18, 0.18]) g.add(mesh(geo('hm_e', () => new THREE.BoxGeometry(0.025, 0.19, 0.19)), copper, [x, 0.55, 0]));
  return g;
}
// پر سیمرغ زال: پر بلند درخشان نارنجی‌طلایی با ساقه‌ی سفید
function feather() {
  const g = new THREE.Group(), glow = mat('glow', '#ff9a20', { emissive: '#ff7000', emissiveIntensity: 1.0 }), quill = mat('quill', '#fff4dc');
  g.add(mesh(geo('ft_q', () => new THREE.CylinderGeometry(0.012, 0.016, 0.62, 6)), quill, [0, 0.27, 0]));
  g.add(mesh(geo('ft_v', () => new THREE.SphereGeometry(0.5, 16, 10)), glow, [0, 0.4, 0.012], null, [0.1, 0.46, 0.03]));
  g.add(mesh(geo('ft_e', () => new THREE.SphereGeometry(0.5, 12, 8)), mat('glow2', '#ffe080', { emissive: '#ffd040', emissiveIntensity: 1.4 }), [0, 0.58, 0.014], null, [0.08, 0.14, 0.035]));
  return g;
}
// جام جمشید: جام زرین پایه‌دار و گوی آسمان پرستاره درونش
function cup() {
  const g = new THREE.Group(), gold = mat('gold', '#e0b040', { metalness: 0.6, roughness: 0.35 }), sky = mat('sky', '#101a48', { emissive: '#203080', emissiveIntensity: 0.5 }), star = mat('star', '#ffffff', { emissive: '#fff6c0', emissiveIntensity: 1.5 });
  const pts = [[0.0, 0], [0.09, 0], [0.09, 0.015], [0.025, 0.04], [0.02, 0.14], [0.05, 0.17], [0.12, 0.22], [0.14, 0.3], [0.13, 0.31]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(geo('cp_l', () => new THREE.LatheGeometry(pts, 20)), gold, [0, -0.05, 0]));
  g.add(mesh(geo('cp_s', () => new THREE.SphereGeometry(0.1, 18, 12)), sky, [0, 0.235, 0]));
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.07; g.add(mesh(geo('cp_st', () => new THREE.OctahedronGeometry(0.016)), star, [Math.cos(a) * r, 0.3 + Math.sin(i * 1.7) * 0.012, Math.sin(a) * r])); }
  return g;
}

// چماق دیوچه: چوب گره‌دار کج با سر کلفت و چند میخ استخوانی
function club() {
  const g = new THREE.Group(), wood = mat('clubwood', '#6b4226'), dark = mat('clubdark', '#4a2c18'), bone = mat('bone', '#efe4c8');
  const pts = [[0.03, -0.1], [0.036, 0.05], [0.042, 0.2], [0.06, 0.32], [0.085, 0.42], [0.095, 0.5], [0.08, 0.57], [0.0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y));
  const shaft = mesh(geo('cl_s', () => new THREE.LatheGeometry(pts, 10)), wood); shaft.rotation.z = 0.08; g.add(shaft);
  for (const [y, a] of [[0.12, 0.5], [0.28, 2.6]]) g.add(mesh(geo('cl_k', () => new THREE.SphereGeometry(0.028, 8, 6)), dark, [Math.cos(a) * 0.04, y, Math.sin(a) * 0.04]));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3, y = 0.44 + (i % 2) * 0.07; const sp = mesh(geo('cl_sp', () => new THREE.ConeGeometry(0.022, 0.09, 6)), bone, [Math.cos(a) * 0.088, y, Math.sin(a) * 0.088]); sp.lookAt(Math.cos(a) * 2, y, Math.sin(a) * 2); sp.rotateX(Math.PI / 2); g.add(sp); }
  g.add(mesh(geo('cl_w', () => new THREE.CylinderGeometry(0.04, 0.04, 0.08, 8)), dark, [0, -0.02, 0]));
  return g;
}

const MAKERS = { gorz, bow, sword, hammer, feather, cup, club };
// bone = استخوان دست؛ at = جای مشت؛ dir = جهت محور ابزار در دستگاه استخوان (Y پایین، Z جلو)
const HOLD = {
  gorz: { at: [0, 0.05, 0.01], dir: [0, -0.55, 1] },
  bow: { bone: 'handL', at: [0, 0.05, 0.02], dir: [0, -1, 0.15], s: 1.3 },
  sword: { at: [0, 0.05, 0.01], dir: [0.35, -1, 0.55] },
  hammer: { at: [0, 0.05, 0.01], dir: [0, -0.5, 1], curl: 'x-' },
  feather: { at: [0, 0.04, 0.02], dir: [0, -1, 0.5], curl: 'x-' },
  cup: { at: [0, 0.02, 0.06], dir: [0, -1, 0.1], fixed: true },
  club: { at: [0, 0.05, 0.01], dir: [0, -0.55, 1] },
};

// مرکز کف دست در دستگاه استخوان دست: میانگین رأس‌هایی که بیشترین وزنشان با همین استخوان است (برای هر هندسه یک بار)
const PALM = new Map();
function palmCenter(body, bone) {
  let res = null;
  body.traverse(o => {
    if (res || !o.isSkinnedMesh || o.userData.proxy || o.userData.outline || /proxy/i.test(o.name)) return;
    const sk = o.skeleton, bi = sk.bones.indexOf(bone); if (bi < 0) return;
    const key = o.geometry.uuid + ':' + bone.name; if (PALM.has(key)) { res = PALM.get(key); return; }
    const g = o.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight; if (!SI || !SW) return;
    const M = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[bi], o.bindMatrix), v = new THREE.Vector3(), c = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < P.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (SI.getComponent(i, k) === bi) w += SW.getComponent(i, k);
      if (w < 0.6) continue; c.add(v.fromBufferAttribute(P, i).applyMatrix4(M)); n++;
    }
    res = n > 30 ? c.divideScalar(n) : null; PALM.set(key, res);
  });
  return res;
}

// خم کردن انگشت‌های دست باز دور دسته (مدل‌ها استخوان انگشت ندارند): رأس‌های دست در دستگاه استخوان، از بند انگشت به بعد
// به‌تدریج دور محور بند می‌چرخند تا مشت بسته شود. روی خود هندسه (یک بار برای هر هندسه) انجام می‌شود.
const CURLED = new Set();
function curlHand(body, bone, spec) {
  const [ax, sg] = [spec[0], spec[1] === '-' ? -1 : 1], ang = (spec.length > 2 ? +spec.slice(2) : 2.2);
  body.traverse(o => {
    if (!o.isSkinnedMesh || o.userData.outline) return;
    const sk = o.skeleton, bi = sk.bones.indexOf(bone); if (bi < 0) return;
    const key = o.geometry.uuid + ':' + bone.name + spec; if (CURLED.has(key)) return; CURLED.add(key);
    const g = o.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight; if (!SI || !SW) return;
    const M = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[bi], o.bindMatrix), Mi = M.clone().invert(), v = new THREE.Vector3();
    const idx = [], loc = []; let y0 = 1e9, y1 = -1e9, c2 = 0;
    for (let i = 0; i < P.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (SI.getComponent(i, k) === bi) w += SW.getComponent(i, k);
      if (w < 0.5) continue; v.fromBufferAttribute(P, i).applyMatrix4(M); idx.push(i); loc.push(v.clone()); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); c2 += ax === 'z' ? v.z : v.x;
    }
    if (idx.length < 30) return; c2 /= idx.length;
    const yk = y0 + (y1 - y0) * 0.45, L = y1 - yk;
    for (let j = 0; j < idx.length; j++) {
      const q = loc[j]; if (q.y <= yk) continue;
      const t = Math.min(1, (q.y - yk) / L), a = sg * ang * t * t * 0.5 + sg * ang * t * 0.5, dy = q.y - yk, d2 = (ax === 'z' ? q.z : q.x) - c2;
      const ny = yk + dy * Math.cos(a) * 0.9 - d2 * Math.sin(a), n2 = c2 + dy * Math.sin(a) * 0.9 + d2 * Math.cos(a);
      q.y = ny; if (ax === 'z') q.z = n2; else q.x = n2;
      q.applyMatrix4(Mi); P.setXYZ(idx[j], q.x, q.y, q.z);
    }
    P.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  });
}

export function attachProp(body, kind) {
  const make = MAKERS[kind]; if (!make) return null;
  const h = HOLD[kind], bn = h.bone || 'handR';
  let hand = null; body.traverse(o => { if (!hand && o.isBone && o.name === bn) hand = o; });
  if (!hand) return null;
  const p = make(); if (h.s) p.scale.setScalar(h.s);
  // جای مشت = مرکز واقعی کف دست همین مدل (دست قهرمان‌ها اندازه‌ی یکسان ندارد؛ دست کاوه دو برابر رستم است)
  const CQ = typeof location !== 'undefined' && new URLSearchParams(location.search).get('curl'), cs = CQ || h.curl;
  const pc = h.fixed ? null : palmCenter(body, hand);
  if (cs) curlHand(body, hand, cs);
  if (pc) p.position.copy(pc); else p.position.set(...h.at);
  p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...h.dir).normalize());
  p.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.userData.prop = true; } });
  hand.add(p); return p;
}
