// سکه‌ی طلای برجسته، گوهر تراش‌خورده و حلقه‌ی تیم؛ بازتاب از یک آسمان کوچک ساختگی (بدون فایل)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let ENV = null;
// آسمان کوچک برای بازتاب فلز و گوهر: بالا آبی روشن، افق گرم، پایین سبز، با چند لکه‌ی نور
export function initLoot(renderer) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16), c = [], p = g.attributes.position;
  const top = new THREE.Color('#eaf6ff'), hor = new THREE.Color('#ffe2a8'), bot = new THREE.Color('#5d7a3a'), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > 0) t.copy(hor).lerp(top, Math.pow(y, 0.6)); else t.copy(hor).lerp(bot, Math.min(1, -y * 3)); c.push(t.r, t.g, t.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lamp = (x, y, z, sx, sy, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 0.92), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(-5, 7, 4, 3, 3, 6); lamp(6, 4, -5, 4, 1.2, 2.5); lamp(-6, 2, -6, 1.5, 3, 2); lamp(4, 6, 6, 2, 2, 3);
  const pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(s, 0.02).texture; pm.dispose();
  return ENV;
}

// ---------- سکه ----------
function emblem() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), m = N / 2;
  const gr = x.createRadialGradient(m * 0.7, m * 0.6, 4, m, m, m); gr.addColorStop(0, '#fff3c4'); gr.addColorStop(0.55, '#ffd35a'); gr.addColorStop(1, '#d99a1c');
  x.fillStyle = gr; x.fillRect(0, 0, N, N);
  // حلقه‌ی دانه‌دانه‌ی لبه
  x.fillStyle = '#b87612'; for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; x.beginPath(); x.arc(m + Math.cos(a) * m * 0.86, m + Math.sin(a) * m * 0.86, N * 0.018, 0, 7); x.fill(); }
  x.lineWidth = N * 0.025; x.strokeStyle = '#c08016'; x.beginPath(); x.arc(m, m, m * 0.76, 0, 7); x.stroke();
  // خورشید هشت‌پر با سایه‌ی برجسته
  const star = (ox, oy, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? m * 0.3 : m * 0.6; x.lineTo(m + ox + Math.cos(a) * r, m + oy + Math.sin(a) * r); } x.closePath(); x.fill(); };
  star(4, 5, '#a8680e'); star(0, 0, '#ffe07a'); star(-1.5, -1.5, '#fff0b0');
  x.fillStyle = '#e3a52a'; x.beginPath(); x.arc(m, m, m * 0.22, 0, 7); x.fill();
  x.fillStyle = '#fff6d0'; x.beginPath(); x.arc(m - 5, m - 6, m * 0.08, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let COIN = null;
function coinParts() {
  if (COIN) return COIN;
  const R = 0.36, pr = [[0.001, 0.05], [0.27, 0.05], [0.3, 0.068], [0.345, 0.07], [R, 0.05], [R + 0.008, 0]];
  const prof = [...pr.map(([a, b]) => new THREE.Vector2(a, b)), ...pr.slice().reverse().map(([a, b]) => new THREE.Vector2(a, -b))];
  const rim = new THREE.LatheGeometry(prof, 36);
  const f1 = new THREE.CircleGeometry(0.3, 36).rotateX(-Math.PI / 2).translate(0, 0.0515, 0);
  const f2 = new THREE.CircleGeometry(0.3, 36).rotateX(Math.PI / 2).rotateY(Math.PI).translate(0, -0.0515, 0);
  const geo = mergeGeometries([rim.toNonIndexed(), f1.toNonIndexed(), f2.toNonIndexed()], true).rotateX(Math.PI / 2);
  const gold = new THREE.MeshStandardMaterial({ color: '#ffc43a', metalness: 1, roughness: 0.26, envMap: ENV, envMapIntensity: 1.5, emissive: '#7a4200', emissiveIntensity: 0.35 });
  const em = emblem(), face = new THREE.MeshStandardMaterial({ map: em, color: '#ffffff', metalness: 0.35, roughness: 0.3, envMap: ENV, envMapIntensity: 1.1, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 0.38 });
  return (COIN = { geo, mats: [gold, face, face] });
}

// ---------- گوهر: تراش برلیان هشت‌وجهی ----------
let GEM = null;
function gemParts() {
  if (GEM) return GEM;
  const n = 8, ring = (r, y, off) => Array.from({ length: n }, (_, i) => { const a = (i + off) / n * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const T = ring(0.17, 0.2, 0), C = ring(0.31, 0.11, 0.5), G = ring(0.38, 0.02, 0), top = new THREE.Vector3(0, 0.2, 0), bot = new THREE.Vector3(0, -0.4, 0);
  const tris = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // رنگ هر وجه: میز روشن، تاج و کف یکی در میان تیره و روشن (حس شکست نور درون گوهر)
    tris.push([top, T[i], T[j], 1.25], [T[i], C[i], T[j], i % 2 ? 1.05 : 0.8], [C[i], C[j], T[j], i % 2 ? 0.7 : 1.0], [G[i], G[j], C[i], i % 2 ? 0.95 : 0.65], [C[i], G[j], C[j], i % 2 ? 0.6 : 0.9], [G[i], bot, G[j], i % 2 ? 0.55 : 0.85]);
  }
  const pos = [], col = [];
  for (const [a, b, c, k] of tris) {
    for (let q = 0; q < 3; q++) col.push(Math.min(1, k * 0.8), Math.min(1, k * 0.75), Math.min(1, k));   // رو به بیرون
    const nrm = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)), mid = a.clone().add(b).add(c).divideScalar(3);
    if (nrm.dot(mid.setY(mid.y + 0.05)) < 0) pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z); else pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#a64cff', vertexColors: true, metalness: 0.65, roughness: 0.1, envMap: ENV, envMapIntensity: 1.5, emissive: '#5212b8', emissiveIntensity: 0.45, flatShading: true });
  return (GEM = { geo, mat });
}

// ---------- هاله و سایه ----------
function radial(stops, N = 128) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  for (const [k, col] of stops) g.addColorStop(k, col); x.fillStyle = g; x.fillRect(0, 0, N, N); return new THREE.CanvasTexture(c);
}
let AUX = null;
function aux() {
  if (AUX) return AUX;
  const shT = radial([[0, 'rgba(0,0,0,0.55)'], [0.6, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0)']], 64);
  const glT = radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']], 64);
  return (AUX = {
    shG: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    shM: new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false, color: '#1e2a10' }),
    gemGlow: new THREE.SpriteMaterial({ map: glT, color: '#8a3dff', transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending }),
    coinGlow: new THREE.SpriteMaterial({ map: glT, color: '#ffb52a', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }),
  });
}

// یک سکه یا گوهر کامل: {g: گروه روی زمین، m: بدنه‌ی چرخان، sh: سایه}
export function makeLoot(type) {
  const A = aux(), g = new THREE.Group(), body = new THREE.Group();
  if (type === 'coin') { const P = coinParts(), m = new THREE.Mesh(P.geo, P.mats); m.castShadow = false; body.add(m); const gl = new THREE.Sprite(A.coinGlow); gl.scale.setScalar(0.9); body.add(gl); }
  else { const P = gemParts(), m = new THREE.Mesh(P.geo, P.mat); body.add(m); const gl = new THREE.Sprite(A.gemGlow); gl.scale.setScalar(1.5); body.add(gl); }
  const sh = new THREE.Mesh(A.shG, A.shM); sh.position.y = 0.035; sh.scale.setScalar(type === 'coin' ? 0.75 : 0.9);
  g.add(sh, body); return { g, m: body, sh };
}

// ---------- حلقه‌ی تیم زیر قهرمان ----------
let RING = null;
export function teamRingTex() {
  if (RING) return RING;
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), m = N / 2;
  const g = x.createRadialGradient(m, m, 0, m, m, m);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.10)'); g.addColorStop(0.7, 'rgba(255,255,255,0.35)');
  g.addColorStop(0.74, 'rgba(255,255,255,1)'); g.addColorStop(0.86, 'rgba(255,255,255,1)'); g.addColorStop(0.9, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, N, N);
  // خط تیره‌ی بیرونی برای خوانایی روی چمن روشن
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 2; x.beginPath(); x.arc(m, m, m * 0.9, 0, 7); x.stroke();
  RING = new THREE.CanvasTexture(c); return RING;
}
