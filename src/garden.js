// تیم قهرمان — صحنه‌ی باغ ایرانی (چهارباغ)، همه با کد و بدون فایل:
// زمین با رنگ نرم و ساقه‌های علف لرزان، آجرفرش، حوض هشت‌گوش با آب زنده و فواره، سروهای پرپیچ، چنارهای بیرون دیوار،
// بوته‌ی انار، خمره، باغچه‌ی لاله، دیوار آجری با کاشی و چهار ایوان.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RULES } from './data.js';
import { layout, MID, MID2, POOL_R, PAVS, PAV_R } from './layout.js';
import { ambient } from './ambient.js';

const TAU = Math.PI * 2;
// تم نقشه: همان چیدمان (مانع‌ها و جای صندوقچه‌ها یکی است)، ظاهر متفاوت
export const THEMES = {
  bagh: { fa: 'باغ چهارباغ', ground: ['#62a848', '#8cc058', '#448c46'], edge: '#4a9040', out: '#558f44', exp: 1.04, tall: 'cypress', blade: ['#7cc447', '#d8f58e'], tufts: 1, daisy: ['#fffaf0', '#ffe066', '#ff9ec4'], flowers: 1, fly: true, sat: 1.03,
    sky: '#9fd6f2', fog: '#a9dcf2', hemi: '#e4f2ff', hemiG: '#5f8f3a', sun: '#ffeccc' },
  kavir: { fa: 'کاروانسرای کویر', ground: ['#f0cd90', '#f9e4b6', '#e2b678'], edge: '#d9ab6c', out: '#e8bd80', tall: 'palm', blade: ['#9c8a45', '#e8d98e'], tufts: 0.3, daisy: ['#f3e6c8', '#fff3da', '#e6d2a8'], flowers: 0.22, fly: false,
    sky: '#b9def0', fog: '#efd6a6', hemi: '#fff1dc', hemiG: '#b8875a', sun: '#ffe0aa', warm: 0.15, sat: 1.04, exp: 1.04 },
  barf: { fa: 'دامنه‌ی دماوند', ground: ['#dbe8f7', '#eef5fe', '#bfd3ec'], edge: '#a9bfdb', out: '#d3e0f0', exp: 0.92, tall: 'cypress', blade: ['#7f9f8e', '#dcefe6'], tufts: 0.22, daisy: ['#ffffff', '#d6ebff', '#a9d2ff'], flowers: 0.18, fly: false, snow: true,
    sky: '#bcd8ef', fog: '#dde9f5', hemi: '#eef6ff', hemiG: '#8fa6bf', sun: '#fff2e2' },
};
let TH = THEMES.bagh;
const DBG = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ---------- نویز نرم (برای ناهمواری شاخ‌وبرگ و رنگ زمین) ----------
const hash = (x, y, z) => { let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash(xi + i, yi + j, zi + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;

// ---------- ابزار هندسه ----------
const C = new THREE.Color(), C2 = new THREE.Color();
function paint(g, fn) {   // رنگ رأس‌ها: fn(x, y, z, nx, ny, nz) → THREE.Color
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i), n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const solid = (g, col) => paint(g, () => C.set(col));
function smooth(g) { g.deleteAttribute('uv'); if (g.attributes.normal) g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g; }
function displace(g, fn) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
// جعبه‌ی لبه‌گرد (برای جدول، پرچین، دیوار)
function rbox(w, h, d, r, s = 3) {
  const g = new THREE.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), I = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.copy(v).clamp(I.clone().negate(), I); const o = v.clone().sub(c);
    if (o.lengthSq() < 1e-8) continue; o.normalize(); v.copy(c).addScaledVector(o, r); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, o.x, o.y, o.z);
  }
  return g;
}
function canvasTex(size, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// جنس نقاشی‌وار برای همه‌ی ساختمان‌ها و اشیای صحنه:
//  پای دیوارها و ستون‌ها نزدیک زمین تیره‌تر (سایه‌ی محیطی)، لک و تنوع ملایم رنگ در جای جهان، نور لبه‌ی آسمانی روی سطح‌های ایستاده
const STY_FN = `varying vec3 vSW;
float sh3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sh3(i), sh3(i + vec3(1, 0, 0)), f.x), mix(sh3(i + vec3(0, 1, 0)), sh3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(sh3(i + vec3(0, 0, 1)), sh3(i + vec3(1, 0, 1)), f.x), mix(sh3(i + vec3(0, 1, 1)), sh3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
function stylize(sh) {
  sh.vertexShader = 'varying vec3 vSW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 sw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n sw = instanceMatrix * sw;\n#endif\n vSW = (modelMatrix * sw).xyz; }');
  sh.fragmentShader = STY_FN + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 nw = inverseTransformDirection(normal, viewMatrix); float side = 1.0 - abs(nw.y);
      float g = sn3(vSW * 1.7) * 0.6 + sn3(vSW * 5.3 + 3.0) * 0.4;
      diffuseColor.rgb *= mix(1.0, 0.9 + g * 0.16, 0.35 + side * 0.65);
      diffuseColor.rgb *= mix(1.0, mix(0.6, 1.0, smoothstep(0.0, 0.6, vSW.y)), side * 0.7);
      float fr = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.5, 0.65, 0.85) * pow(fr, 3.0) * 0.7 * side; }`);
}
const lam = o => { const m = new THREE.MeshLambertMaterial(o); m.onBeforeCompile = stylize; return m; };
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
// برف روی رویه‌های رو به بالا (درخت، پرچین، جدول، سنگ) در نقشه‌ی برفی
function snowify(g) {
  const c = g.attributes.color, n = g.attributes.normal, p = g.attributes.position; if (!c || !n) return g;
  for (let i = 0; i < c.count; i++) { const k = Math.min(1, Math.max(0, (n.getY(i) - 0.12 + (fbm(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4) - 0.5) * 0.6) / 0.42)) * 0.9; C.setRGB(c.getX(i), c.getY(i), c.getZ(i)).lerp(C2.set('#f5f9ff'), k); c.setXYZ(i, C.r, C.g, C.b); }
  return g;
}
function inst(geo, mat, list, f, shadow = true) {
  if (TH.snow && geo.attributes.color && mat.vertexColors) geo = snowify(geo.clone());
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((o, i) => { const [x, y, z, s, ry, sy, rx] = f(o, i); eu.set(rx || 0, ry || 0, 0); q.setFromEuler(eu); im.setMatrixAt(i, m4.compose(pv.set(x, y, z), q, sv.set(s, sy || s, s))); });
  im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); return im;
}

// ---------- بافت‌ها ----------
// آجرفرش: بلوک‌های دوتایی افقی/عمودی، با درز روشن و سایه‌ی لبه
const pavingTex = () => canvasTex(512, (g, S) => {
  g.fillStyle = '#c9a676'; g.fillRect(0, 0, S, S); const B = 64;
  for (let by = 0; by < S; by += B) for (let bx = 0; bx < S; bx += B) {
    const hor = ((bx + by) / B) % 2 === 0;
    for (let k = 0; k < 2; k++) {
      const l = 0.84 + rnd() * 0.2, x = bx + (hor ? 0 : k * B / 2), y = by + (hor ? k * B / 2 : 0), w = hor ? B : B / 2, h = hor ? B / 2 : B;
      g.fillStyle = `rgb(${222 * l | 0},${178 * l | 0},${128 * l | 0})`; g.fillRect(x + 3, y + 3, w - 6, h - 6);
      g.fillStyle = 'rgba(255,240,210,0.25)'; g.fillRect(x + 3, y + 3, w - 6, 3);
      g.fillStyle = 'rgba(90,50,20,0.22)'; g.fillRect(x + 3, y + h - 6, w - 6, 3);
      for (let s = 0; s < 6; s++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,70,30' : '255,230,190'},0.12)`; g.beginPath(); g.arc(x + 4 + rnd() * (w - 8), y + 4 + rnd() * (h - 8), 1 + rnd() * 3, 0, TAU); g.fill(); }
    }
  }
});
// آجر دیوار
const brickTex = () => canvasTex(256, (g, S) => {
  g.fillStyle = '#e8d2ae'; g.fillRect(0, 0, S, S); const bh = 16, bw = 42;
  for (let y = 0, r = 0; y < S; y += bh, r++) for (let x = -bw; x < S + bw; x += bw) {
    const l = 0.82 + rnd() * 0.22, o = r % 2 ? bw / 2 : 0; g.fillStyle = `rgb(${205 * l | 0},${128 * l | 0},${78 * l | 0})`; g.fillRect(x + o + 2, y + 2, bw - 4, bh - 4);
    g.fillStyle = 'rgba(255,220,180,0.18)'; g.fillRect(x + o + 2, y + 2, bw - 4, 2);
  }
});
// کاشی هفت‌رنگ: ستاره‌ی هشت‌پر فیروزه‌ای روی لاجورد
const tileTex = (rep = 1) => canvasTex(256, (g, S) => {
  g.fillStyle = '#1d4c9e'; g.fillRect(0, 0, S, S); const N = 2, c = S / N;
  const star = (cx, cy, r, col) => { g.fillStyle = col; for (const a0 of [0, Math.PI / 4]) { g.beginPath(); for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.fill(); } };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = i * c, y = j * c;
    star(x, y, c * 0.46, '#ffffff'); star(x, y, c * 0.4, '#2fb7b0'); star(x, y, c * 0.2, '#ffd35a'); star(x, y, c * 0.1, '#c0392b');
    star(x + c / 2, y + c / 2, c * 0.2, '#f4ead2'); star(x + c / 2, y + c / 2, c * 0.13, '#1d4c9e');
  }
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, S - 3, S - 3);
}, rep);
// کاهگل: گچ‌وخاک نرم با رشته‌های کاه و ترک‌های ریز
const adobeTex = () => canvasTex(256, (g, S) => {
  g.fillStyle = '#d9a76a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? 'rgba(240,200,140,.35)' : 'rgba(170,110,60,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 500; i++) { const x = rnd() * S, y = rnd() * S, a = rnd() * TAU, l = 2 + rnd() * 6; g.strokeStyle = rnd() < 0.6 ? 'rgba(250,225,160,.55)' : 'rgba(120,80,40,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.strokeStyle = 'rgba(110,70,35,.35)'; g.lineWidth = 1.2; for (let i = 0; i < 7; i++) { let x = rnd() * S, y = rnd() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 22; y += rnd() * 14; g.lineTo(x, y); } g.stroke(); }
});
// ریزنقش شن: دانه‌ها و موج‌های باد
const sandDetail = () => canvasTex(256, (g, S) => {
  g.fillStyle = '#ececec'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) { const y = rnd() * S; g.strokeStyle = 'rgba(150,120,80,.18)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 4); g.stroke(); g.strokeStyle = 'rgba(255,250,235,.4)'; g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + 2 + Math.sin(x * 0.05 + i) * 4); g.stroke(); }
  for (let i = 0; i < 1600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(120,90,50,.25)' : 'rgba(255,255,245,.45)'; g.fillRect(rnd() * S, rnd() * S, 1.4, 1.4); }
}, 1);
// ریزنقش برف: رد باد، برق ریز بلور
const snowDetail = () => canvasTex(256, (g, S) => {
  g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 18; i++) { const y = rnd() * S; g.strokeStyle = 'rgba(120,150,190,.09)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 6); g.stroke(); }
  for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.6 ? 'rgba(140,165,200,.18)' : 'rgba(255,255,255,.9)'; g.fillRect(rnd() * S, rnd() * S, 1.5, 1.5); }
}, 1);
// ریزنقش چمن (خاکستری روشن، رنگ اصلی از رنگ رأس زمین می‌آید)
const grassDetail = () => canvasTex(256, (g, S) => {
  // چمن زده‌شده: خانه‌های شطرنجی روشن و تیره (هر خانه ۲٫۵ متر) با لبه‌ی نرم
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, S, S); const h = S / 2;
  for (const [cx, cy] of [[0, 0], [h, h]]) { const gr = g.createLinearGradient(cx, 0, cx + h, 0); gr.addColorStop(0, '#f2f2f2'); gr.addColorStop(0.5, '#f7f7f7'); gr.addColorStop(1, '#f2f2f2'); g.fillStyle = gr; g.fillRect(cx, cy, h, h); }
  for (let i = 0; i < 1400; i++) { const x = rnd() * S, y = rnd() * S; g.strokeStyle = rnd() < 0.5 ? 'rgba(70,90,50,0.22)' : 'rgba(255,255,240,0.35)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (rnd() - 0.5) * 4, y - 3, x + (rnd() - 0.5) * 5, y - 5 - rnd() * 5); g.stroke(); }
}, 1);

// ---------- آب: رنگ عمق، موج روشن، کف لبه و حلقه‌های فواره ----------
// آب: کف کاشی فیروزه‌ای دیده‌شده از پشت آب (شکست نور با موج)، جذب رنگ با عمق، شبکه‌ی نور (کاستیک) روی کف،
// بازتاب آسمان با فرنل و برق ریز خورشید روی موج‌ها (درخشش پردازش تصویر آن را می‌گیرد). در نقشه‌ی برفی: یخ با ترک و برفک.
const WATER_FN = `
float wh2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 wgrad(vec2 p, float t) { vec2 g = vec2(0.0), D;
  D = vec2(0.958, 0.287); g += D * (0.035 * 2.1 * cos(dot(D, p) * 2.1 + t * 1.3));
  D = vec2(-0.371, 0.928); g += D * (0.022 * 3.3 * cos(dot(D, p) * 3.3 + t * 1.9));
  D = vec2(0.659, -0.753); g += D * (0.012 * 5.7 * cos(dot(D, p) * 5.7 + t * 2.6));
  D = vec2(-0.976, -0.217); g += D * (0.006 * 9.1 * cos(dot(D, p) * 9.1 + t * 3.4));
  D = vec2(0.217, 0.976); g += D * (0.0035 * 14.0 * cos(dot(D, p) * 14.0 + t * 4.1));
  return g; }
float wvor(vec2 p, float t) { vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = vec2(wh2(i + g), wh2(i + g + 17.3));
    o = 0.5 + 0.42 * sin(t + 6.2831 * o); float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return d2 - d1; }
float wcau(vec2 q, float t) { q += vec2(sin(q.y * 0.9 + t * 0.7), sin(q.x * 0.8 - t * 0.6)) * 0.7;
  float a = abs(sin(q.x * 1.7 + t * 0.4) + sin(q.y * 1.9 - t * 0.5) + 0.35 * sin((q.x - q.y) * 2.3 + t)); return smoothstep(0.42, 0.0, a); }
`;
function waterMat(kind, width) {
  const ICE = TH && TH.snow ? 1 : 0, SIMPLE = DBG.has('oldwater');
  const edgeSrc = kind === 'pool' ? `float a = ${(POOL_R * 0.88 * Math.cos(Math.PI / 8)).toFixed(3)}; float m = -1e3; for (int i = 0; i < 8; i++){ float t = float(i) * 0.785398; m = max(m, dot(p, vec2(sin(t), cos(t)))); } edge = a - m;`
    : kind === 'bowl' ? `edge = 1.78 - length(p - vMC);` : `edge = min(vUv.x, 1.0 - vUv.x) * uW;`;
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uW: { value: width || 1 } },
    vertexShader: `varying vec3 vW; varying vec2 vUv; varying vec2 vMC; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vMC = modelMatrix[3].xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uT; uniform float uW; varying vec3 vW; varying vec2 vUv; varying vec2 vMC;
      ${WATER_FN}
      void main(){
        vec2 p = vW.xz; float edge; ${edgeSrc}
        vec3 V = normalize(cameraPosition - vW);
        ${ICE ? `
        // یخ: آبی-سفید، ترک‌های تیز، لکه‌های برفک، برق ریز ثابت
        float cr = wvor(p * 0.75, 1.3), cr2 = wvor(p * 2.1 + 5.0, 2.1);
        float n = wh2(floor(p * 3.0)) * 0.5 + wh2(floor(p * 1.1) + 3.0) * 0.5;
        vec3 col = mix(vec3(0.30, 0.55, 0.72), vec3(0.58, 0.78, 0.9), smoothstep(0.0, 1.4, 1.6 - edge) * 0.6 + n * 0.25);
        col = mix(col, vec3(0.92, 0.96, 1.0), smoothstep(0.05, 0.0, cr) * 0.75 + smoothstep(0.035, 0.0, cr2) * 0.35);
        float fr = smoothstep(0.55, 0.85, wh2(floor(p * 0.9) + 9.0) * 0.6 + sin(p.x * 1.3 + p.y * 0.7) * 0.2 + 0.2);
        col = mix(col, vec3(0.88, 0.93, 0.98), fr * 0.55);
        vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0)); col += vec3(0.5, 0.65, 0.8) * pow(1.0 - max(V.y, 0.0), 3.0) * 0.6;
        col += vec3(1.6) * step(0.996, wh2(floor(p * 14.0))) * (0.6 + 0.4 * sin(uT * 4.0 + wh2(floor(p * 14.0) + 1.0) * 30.0));
        col = mix(col, vec3(0.95, 0.98, 1.0), smoothstep(0.25, 0.0, edge) * 0.8);`
        : `
        vec2 fl = ${kind === 'chan' ? 'normalize(p + 1e-4) * uT * 0.7' : 'vec2(0.0)'};
        vec2 g = wgrad(p - fl, uT);
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        float D = mix(${kind === 'bowl' ? '0.12, 0.35' : '0.2, 1.0'}, smoothstep(0.0, 1.3, edge));
        // کف کاشی: شکست نور با شیب موج
        vec2 fp = p + g * (1.2 + D * 2.5) - V.xz / max(V.y, 0.3) * D * 0.35;
        vec2 tq = fp / 0.42, tf = fract(tq) - 0.5, ti = floor(tq);
        float grout = smoothstep(0.43, 0.48, max(abs(tf.x), abs(tf.y)));
        vec3 tile = mix(vec3(0.03, 0.40, 0.46), vec3(0.06, 0.52, 0.60), wh2(ti)) * mix(0.9, 1.1, wh2(ti + 4.0));
        float band = smoothstep(0.75, 0.55, edge) * step(0.0, edge);
        tile = mix(tile, vec3(0.03, 0.12, 0.42), band * 0.85);
        ${kind === 'pool' ? `{ float rr = length(fp), an = atan(fp.y, fp.x); float star = cos(an * 8.0) * 0.18 + 2.75; tile = mix(tile, vec3(0.62, 0.48, 0.14), smoothstep(0.07, 0.0, abs(rr - star)) * 0.9); }` : ''}
        tile = mix(tile, vec3(0.55, 0.6, 0.55), grout * 0.65);
        // نور کف: کاستیک متحرک، سایه‌ی دیواره
        float ca = ${SIMPLE ? '0.0' : 'wcau(fp * 2.2 + g * 4.0, uT * 1.2) * 0.7 + wcau(fp * 3.7 + 7.0, uT * 1.7) * 0.35'};
        vec3 floorC = tile * (0.62 + ca * 1.9) * mix(0.45, 1.0, smoothstep(0.0, 0.55, edge));
        vec3 tr = exp(-D * vec3(2.2, 0.55, 0.4) * 0.95);
        vec3 col = floorC * tr + vec3(0.0, 0.16, 0.22) * (1.0 - tr);
        // بازتاب آسمان و برق خورشید
        vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.0);
        float fres = 0.05 + 0.6 * pow(1.0 - nv, 3.0);
        vec3 sky = mix(vec3(0.62, 0.8, 0.95), vec3(0.2, 0.45, 0.88), clamp(R.y, 0.0, 1.0));
        col = mix(col, sky, fres);
        vec3 Lv = normalize(reflect(-V, vec3(0.0, 1.0, 0.0)) + vec3(-0.3, 0.0, 0.22));
        col += vec3(1.0, 0.95, 0.85) * pow(max(dot(R, Lv), 0.0), 1400.0) * 4.0;
        float foam = smoothstep(0.16, 0.0, edge + 0.05 * sin(p.x * 7.0 + p.y * 5.0 + uT * 3.0));
        ${kind === 'pool' || kind === 'bowl' ? `float rC = length(p - vMC); foam += smoothstep(0.8, 1.0, sin(rC * 6.0 - uT * 3.5)) * 0.35 * smoothstep(${kind === 'bowl' ? '1.2, 0.3' : '3.3, 2.0'}, rC);` : ''}
        col = mix(col, vec3(0.95, 1.0, 1.0), clamp(foam, 0.0, 1.0) * 0.6);`}
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`
  });
}
// ذره‌های فواره: کمان سهمی روی پردازنده‌ی گرافیک (بدون هزینه‌ی جاوااسکریپت)
function fountainSpray(n, top) {
  const g = new THREE.BufferGeometry(), seedA = new Float32Array(n * 4), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const central = i < n * 0.35; seedA.set([rnd() * TAU, central ? 0.15 + rnd() * 0.25 : 1.1 + rnd() * 0.5, rnd(), central ? 1 : 0], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(seedA, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, top, 0), 4);
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uTop: { value: top }, uPx: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aS; uniform float uT; uniform float uTop; uniform float uPx; varying float vA;
      void main(){ float life = fract(uT * (aS.w > 0.5 ? 0.9 : 0.55) + aS.z); vec3 p;
        if (aS.w > 0.5) { float v = 4.6 + aS.y; p = vec3(cos(aS.x) * aS.y * life, uTop + v * life - 4.9 * life * life, sin(aS.x) * aS.y * life); }
        else { float sp = aS.y; p = vec3(cos(aS.x) * sp * life * 1.6, uTop - 0.25 + 1.2 * life - 3.4 * life * life, sin(aS.x) * sp * life * 1.6); }
        vA = (1.0 - life) * 0.9; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * (aS.w > 0.5 ? 0.17 : 0.13) / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(d)) * vA; gl_FragColor = vec4(0.92, 0.98, 1.0, a); }`
  });
  return new THREE.Points(g, m);
}

// ---------- مدل‌های گیاه و شیء ----------
// سرو ایرانی: شعله‌ی بلند با شیار مارپیچ؛ پایین تیره، نوک روشن
function cypressGeo(v) {
  const H = 3.5 + v * 0.35, pts = [];
  for (let i = 0; i <= 26; i++) { const t = i / 26, r = t < 0.12 ? 0.36 + t / 0.12 * 0.26 : 0.62 * Math.pow(1 - (t - 0.12) / 0.88, 0.85); pts.push(new THREE.Vector2(Math.max(0.001, r), 0.5 + t * H)); }
  let g = smooth(new THREE.LatheGeometry(pts, 16));
  const ph = v * 1.7;
  displace(g, p => { const a = Math.atan2(p.z, p.x), n = fbm(p.x * 1.4 + ph, p.y * 1.1, p.z * 1.4), k = 1 + 0.3 * (n - 0.5) + 0.16 * Math.sin(p.y * 5.5 + a * 3 + ph); p.x *= k; p.z *= k; });
  paint(g, (x, y, z, nx, ny) => { const t = (y - 0.5) / H, a = Math.atan2(z, x), gr = 0.5 + 0.5 * Math.sin(y * 5.5 + a * 3 + ph), n = fbm(x * 1.4 + ph, y * 1.1, z * 1.4); return C.set('#173f22').lerp(C2.set('#6cb552'), Math.min(1, Math.max(0, t * 0.55 + gr * 0.4 + (n - 0.5) * 0.4 + Math.max(0, ny) * 0.25))); });
  const trunk = solid(smooth(new THREE.CylinderGeometry(0.13, 0.19, 0.7, 7)).translate(0, 0.35, 0), '#6b4426');
  return mergeGeometries([g, trunk]);
}
// سرو با کارت‌های برگ واقعی: صدها کارت برگ روی دوکِ سرو، نرمالِ کروی برای سایه‌روشن نرم (هسته‌ی تیره‌ی cypressGeo زیرش)
function cypressCards(v, N = 120) {
  const H = 3.5 + v * 0.35, ph = v * 1.7, prof = t => t < 0.12 ? 0.36 + t / 0.12 * 0.26 : 0.62 * Math.pow(1 - (t - 0.12) / 0.88, 0.85);
  const pos = [], nor = [], uv = [], qd = new THREE.Quaternion(), qr = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3(), c = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < N + v * 14; i++) {
    const t = Math.pow(rnd(), 0.85) * 0.97, a = rnd() * TAU, r = prof(t) * (0.8 + rnd() * 0.25) * (1 + 0.16 * Math.sin((0.5 + t * H) * 5.5 + a * 3 + ph)), y = 0.5 + t * H;
    c.set(Math.cos(a) * r, y, Math.sin(a) * r); d.set(Math.cos(a), 0.35 + rnd() * 0.4 - t * 0.2, Math.sin(a)).normalize();
    qd.setFromUnitVectors(Z, d); qr.setFromAxisAngle(Z, rnd() * TAU); qd.multiply(qr);
    const sz = (0.42 + 0.5 * prof(t)) * (0.85 + rnd() * 0.3), corners = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    for (const [x, yy, u, vv] of corners) { w.set(x * sz / 2, yy * sz / 2, 0).applyQuaternion(qd).add(c); pos.push(w.x, w.y, w.z); uv.push(u, vv);
      const nx = w.x, nz = w.z, ny = (w.y - (0.5 + H * 0.42)) * 0.22, l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l + 0.25, nz / l); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
// چنار: تاج پرحجم از چند توده‌ی ناهموار، تنه‌ی روشن خال‌دار
function planeTreeGeo(v) {
  const parts = [];
  const blobs = [[0, 4.6, 0, 2.3], [1.6, 4.1, 0.6, 1.6], [-1.5, 4.2, -0.4, 1.7], [0.4, 4.3, -1.6, 1.6], [-0.4, 4.0, 1.6, 1.5], [0.2, 6.0, 0.1, 1.7], [1.1, 5.4, -0.9, 1.3], [-1.0, 5.5, 0.9, 1.3]];
  for (const [x, y, z, r] of blobs) {
    let b = smooth(new THREE.IcosahedronGeometry(r, 2));
    displace(b, p => { const n = fbm(p.x * 0.9 + x + v * 3, p.y * 0.9 + y, p.z * 0.9 + z); p.multiplyScalar(1 + (n - 0.5) * 0.45); });
    b.translate(x, y, z); parts.push(b);
  }
  let can = mergeGeometries(parts);
  paint(can, (x, y, z, nx, ny) => { const n = fbm(x * 1.3, y * 1.3, z * 1.3); return C.set('#2a6a2e').lerp(C2.set('#86c95a'), Math.min(1, Math.max(0, (y - 3.0) / 4.2 + ny * 0.35 + (n - 0.5) * 0.5))); });
  const tp = []; for (let i = 0; i <= 8; i++) { const t = i / 8; tp.push(new THREE.Vector2(0.5 - 0.22 * t + (t < 0.15 ? (0.15 - t) * 1.6 : 0), t * 4.4)); }
  const trunk = paint(smooth(new THREE.LatheGeometry(tp, 9)), (x, y, z) => C.set(fbm(x * 3, y * 3, z * 3) > 0.55 ? '#d8cfb4' : '#9b8a6c'));
  return mergeGeometries([can, trunk]);
}
// بوته‌ی انار با میوه‌های سرخ
function bushGeo() {
  const parts = [];
  for (const [x, y, z, r] of [[0, 0.7, 0, 0.8], [0.5, 0.55, 0.25, 0.55], [-0.45, 0.6, -0.2, 0.6], [0.1, 1.05, -0.1, 0.55]]) {
    const b = smooth(new THREE.IcosahedronGeometry(r, 2)); displace(b, p => p.multiplyScalar(1 + (fbm(p.x * 2 + x, p.y * 2 + y, p.z * 2) - 0.5) * 0.4)); b.translate(x, y, z); parts.push(b);
  }
  const leaves = paint(mergeGeometries(parts), (x, y, z, nx, ny) => C.set('#2f6d2c').lerp(C2.set('#6fb34c'), Math.min(1, Math.max(0, y / 1.5 + ny * 0.3))));
  const fruits = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + rnd(), y = 0.6 + rnd() * 0.6, r = 0.78 - (y - 0.6) * 0.45; const f = solid(new THREE.IcosahedronGeometry(0.14, 1), i % 3 ? '#c8202e' : '#e2463c'); f.translate(Math.cos(a) * r, y, Math.sin(a) * r); fruits.push(smooth(f)); fruits[fruits.length - 1] = solid(fruits[fruits.length - 1], i % 3 ? '#c8202e' : '#e2463c'); }
  return mergeGeometries([leaves, ...fruits]);
}
// درخت انار: تنه‌ی کج، تاج گرد پر برگ، انارهای سرخ و چند گل نارنجی
function pomTreeGeo() {
  const parts = [];
  for (const [x, y, z, r] of [[0, 2.1, 0, 1.15], [0.8, 1.85, 0.3, 0.8], [-0.75, 1.9, -0.25, 0.85], [0.2, 2.75, -0.2, 0.8], [-0.2, 1.75, 0.85, 0.75]]) {
    const b = smooth(new THREE.IcosahedronGeometry(r, 2)); displace(b, p => p.multiplyScalar(1 + (fbm(p.x * 1.6 + x, p.y * 1.6 + y, p.z * 1.6) - 0.5) * 0.42)); b.translate(x, y, z); parts.push(b);
  }
  const can = paint(mergeGeometries(parts), (x, y, z, nx, ny) => C.set('#2b6a2a').lerp(C2.set('#7cc24e'), Math.min(1, Math.max(0, (y - 1.2) / 2.2 + ny * 0.35))));
  const tp = []; for (let i = 0; i <= 6; i++) { const t = i / 6; tp.push(new THREE.Vector2(0.2 - 0.08 * t + (t < 0.12 ? (0.12 - t) * 1.2 : 0), t * 1.7)); }
  const trunk = paint(smooth(new THREE.LatheGeometry(tp, 7)), (x, y, z) => C.set(fbm(x * 4, y * 4, z * 4) > 0.5 ? '#7a5a3a' : '#5e4128')); trunk.rotateZ(0.08);
  const fr = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + rnd() * 0.4, y = 1.5 + rnd() * 1.3, r = 1.05 - Math.abs(y - 2.1) * 0.35; const f = solid(new THREE.IcosahedronGeometry(i % 4 ? 0.15 : 0.1, 1), i % 4 ? (i % 3 ? '#c8202e' : '#e2463c') : '#ff8a2a'); f.translate(Math.cos(a) * r, y, Math.sin(a) * r); fr.push(f); }
  return mergeGeometries([can, trunk, ...fr].map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; }));
}
// فانوس سنگی: پایه، ستون، فانوس شیشه‌ای روشن، سرپوش گنبدی
function lampGeo() {
  const L = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const base = solid(rbox(0.56, 0.2, 0.56, 0.06, 2).translate(0, 0.1, 0), '#efe2c4'), base2 = solid(rbox(0.38, 0.14, 0.38, 0.05, 2).translate(0, 0.26, 0), '#e0cfa8');
  const post = paint(L([[0.13, 0.3], [0.1, 0.42], [0.085, 0.8], [0.1, 1.18], [0.15, 1.28]]), (x, y) => C.set(y > 0.72 && y < 0.88 ? '#e8b23e' : '#1f8f98'));
  const tray = solid(L([[0.001, 1.26], [0.24, 1.28], [0.26, 1.34], [0.001, 1.36]]), '#e8b23e');
  const cap = paint(L([[0.3, 1.68], [0.31, 1.73], [0.25, 1.84], [0.13, 1.98], [0.05, 2.08], [0.001, 2.1]]), (x, y) => C.set(y < 1.75 ? '#e8b23e' : '#22b3b0'));
  const tip = solid(new THREE.SphereGeometry(0.055, 8, 6).translate(0, 2.13, 0), '#ffd15a');
  const bars = [0, 1, 2, 3].map(k => { const a = k * TAU / 4 + 0.4 + TAU / 8; return solid(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 5).translate(Math.cos(a) * 0.21, 1.51, Math.sin(a) * 0.21), '#e8b23e'); });
  const all = [base, base2, post, tray, cap, tip, ...bars];
  for (const g of all) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return mergeGeometries(all.map(g => g.index ? g.toNonIndexed() : g));
}
// نخل خرما: تنه‌ی حلقه‌حلقه‌ی کمی خمیده، تاج برگ‌های آویزان، خوشه‌ی خرما
function palmGeo(v, H = 4.4) {
  const bend = (t) => [Math.sin(t * Math.PI * 0.5) * (0.35 + v * 0.15), t * H];
  const tp = []; for (let i = 0; i <= 18; i++) { const t = i / 18; tp.push(new THREE.Vector2(0.24 - 0.09 * t + (t < 0.08 ? (0.08 - t) * 1.6 : 0), t * H)); }
  let trunk = smooth(new THREE.LatheGeometry(tp, 9));
  displace(trunk, p => { const t = p.y / H, [bx] = bend(t), k = 1 + 0.13 * Math.max(0, Math.sin(p.y * 7.5)); p.x = p.x * k + bx; p.z *= k; });
  paint(trunk, (x, y) => C.set(Math.sin(y * 7.5) > 0.3 ? '#8a6338' : '#6b4a2a').lerp(C2.set('#a98256'), fbm(x * 3, y * 3, 0) * 0.4));
  const [tx, ty] = bend(1), fr = [];
  for (let k = 0; k < 10; k++) {
    const L = 2.2 + rnd() * 0.6, g = new THREE.BoxGeometry(0.46, 0.05, L, 1, 1, 10).translate(0, 0, L / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getZ(i) / L; p.setX(i, p.getX(i) * (1 - t * 0.85) * (0.6 + Math.sin(t * Math.PI) * 0.6)); p.setY(i, p.getY(i) + t * 0.5 - t * t * (1.5 + (k % 3) * 0.25)); }
    g.computeVertexNormals(); g.deleteAttribute('uv');
    g.rotateX(-0.25 - (k % 2) * 0.2).rotateY(k / 10 * TAU + rnd() * 0.3).translate(tx, ty, 0);
    paint(g, (x, y, z, nx, ny) => C.set('#2f7a2c').lerp(C2.set('#9ccc4a'), Math.min(1, Math.max(0, ny * 0.5 + 0.3 + (y - ty) * 0.25)))); fr.push(g.toNonIndexed());
  }
  const dates = []; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + v, d = solid(smooth(new THREE.IcosahedronGeometry(0.22, 1)).scale(1, 1.4, 1), i % 2 ? '#c8641e' : '#e08a2a'); d.translate(tx + Math.cos(a) * 0.32, ty - 0.35, Math.sin(a) * 0.32); dates.push(d.toNonIndexed()); }
  return mergeGeometries([trunk.toNonIndexed(), ...fr, ...dates]);
}
// بوته‌ی کویری: توده‌های خاکستری‌سبز کوتاه
function shrubGeo() {
  const parts = [];
  for (const [x, y, z, r] of [[0, 0.45, 0, 0.62], [0.45, 0.35, 0.2, 0.42], [-0.4, 0.38, -0.15, 0.46], [0.05, 0.7, -0.05, 0.4]]) { const b = smooth(new THREE.IcosahedronGeometry(r, 2)); displace(b, p => p.multiplyScalar(1 + (fbm(p.x * 2.4 + x, p.y * 2.4 + y, p.z * 2.4) - 0.5) * 0.55)); b.translate(x, y, z); parts.push(b); }
  return paint(mergeGeometries(parts), (x, y, z, nx, ny) => C.set('#6f7a46').lerp(C2.set('#b9c07a'), Math.min(1, Math.max(0, y / 1.0 + ny * 0.3))));
}
// تپه‌ی شن دوردست
function duneGeo() { const g = smooth(new THREE.IcosahedronGeometry(1, 3)); displace(g, p => { p.multiplyScalar(1 + (fbm(p.x * 1.3, p.y * 1.3, p.z * 1.3) - 0.5) * 0.25); if (p.y < 0) p.y *= 0.05; }); return paint(g, (x, y, z, nx, ny) => C.set('#d39a58').lerp(C2.set('#f6d8a0'), Math.min(1, Math.max(0, nx * 0.5 + ny * 0.6)))); }
// بادگیر: برج چهارگوش کاهگلی با شکاف‌های عمودی
function badgirGeo() {
  const body = solid(rbox(1.7, 7.2, 1.7, 0.08, 2).translate(0, 3.6, 0), '#d9a76a'), cap = solid(rbox(1.95, 0.3, 1.95, 0.08, 2).translate(0, 7.3, 0), '#e9c28a'), sl = [];
  for (const [rx] of [[0], [Math.PI / 2], [Math.PI], [-Math.PI / 2]]) for (const ox of [-0.5, 0, 0.5]) { const g = new THREE.BoxGeometry(0.16, 2.0, 0.1).translate(ox, 6.0, 0.86).rotateY(rx); g.deleteAttribute('uv'); sl.push(solid(g, '#4a2e18').toNonIndexed()); }
  return mergeGeometries([body.toNonIndexed(), cap.toNonIndexed(), ...sl].map(g => { g.deleteAttribute('uv'); return g; }));
}
// خمره‌ی سفالی با نوار لعاب فیروزه‌ای
function jarGeo() {
  const pr = [[0.001, 0], [0.22, 0.02], [0.36, 0.25], [0.45, 0.55], [0.42, 0.8], [0.3, 1.0], [0.2, 1.08], [0.24, 1.16], [0.2, 1.18]];
  const g = smooth(new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), 14));
  return paint(g, (x, y) => C.set(y > 0.72 && y < 0.86 ? '#2fb7b0' : y > 1.0 ? '#b5663a' : '#cf8048').multiplyScalar(0.9 + fbm(x * 4, y * 4, 0) * 0.2));
}
function rockGeo() {
  const g = smooth(new THREE.IcosahedronGeometry(0.7, 1)); displace(g, p => { p.multiplyScalar(1 + (fbm(p.x * 2, p.y * 2, p.z * 2) - 0.5) * 0.6); p.y *= 0.6; });
  return paint(g, (x, y, z, nx, ny) => C.set('#9a917f').lerp(C2.set('#d9d0bb'), Math.max(0, ny) * 0.7));
}
// گنبدک فیروزه‌ای برای ستون‌ها و برج‌ها
// کاشی گنبد: ترک‌های طلایی، شبکه‌ی لوزی روشن با گل لاجوردی، کمربند لاجوردی پایین و تاج طلایی بالا
let DOMET = null;
function domeTex() {
  if (DOMET) return DOMET;
  DOMET = canvasTex(256, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#45d0c4'); gr.addColorStop(0.75, '#2aa9a6'); gr.addColorStop(1, '#1f8f93'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const C = 8, cw = S / C, rows = 6, top = 18, bot = 214, rh = (bot - top) / rows;
    for (let i = 0; i < C; i++) for (let j = 0; j < rows; j++) {
      const cx = i * cw + cw / 2, cy = top + j * rh + rh / 2, w = cw * 0.42, h = rh * 0.46;
      g.beginPath(); g.moveTo(cx, cy - h); g.lineTo(cx + w, cy); g.lineTo(cx, cy + h); g.lineTo(cx - w, cy); g.closePath();
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fill(); g.strokeStyle = 'rgba(240,252,246,0.75)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#1d4f8a'; g.beginPath(); g.arc(cx, cy, Math.min(w, h) * 0.32, 0, 6.283); g.fill();
      g.fillStyle = '#f3d27a'; g.beginPath(); g.arc(cx, cy, Math.min(w, h) * 0.12, 0, 6.283); g.fill();
    }
    g.strokeStyle = '#e6bd55'; g.lineWidth = 3; for (let i = 0; i <= C; i++) { g.beginPath(); g.moveTo(i * cw, top); g.lineTo(i * cw, bot); g.stroke(); }
    g.fillStyle = '#1d4f7a'; g.fillRect(0, bot, S, S - bot); g.fillStyle = '#e6bd55'; g.fillRect(0, bot, S, 4); g.fillRect(0, S - 6, S, 6);
    for (let i = 0; i < 16; i++) { g.fillStyle = '#f0f6f2'; g.beginPath(); g.arc(i * 16 + 8, bot + 21, 4, 0, 6.283); g.fill(); }
    g.fillStyle = '#e6bd55'; g.fillRect(0, 0, S, top);
  }, 1);
  return DOMET;
}
function domeGeo(r, uvKeep = false) { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, a = t * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.001, r * Math.cos(a) * (1 + 0.25 * Math.sin(a * 2))), r * Math.sin(a) * 1.25)); } pts.push(new THREE.Vector2(0.001, r * 1.55)); return uvKeep ? new THREE.LatheGeometry(pts, 24) : smooth(new THREE.LatheGeometry(pts, 14)); }

// ---------- ساخت باغ ----------
// ---------- محو شدن چیزهای بلندی که جلوی گروه بازیکن را می‌گیرند ----------
// روی صفحه: هر تکه‌ای که نزدیک به جای گروه دیده شود و از گروه به دوربین نزدیک‌تر باشد، با الگوی بِیِر نرم شفاف می‌شود
// (مرکز تقریباً کامل باز، لبه‌ها نرم) تا شکل درخت دیده شود ولی بازیکن همیشه پیدا باشد.
const OCCL_FN = `varying vec4 vOC; varying vec4 vFC; varying vec2 vPM; varying float vOY;
float occB2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float occB4(vec2 a) { return occB2(0.5 * a) * 0.25 + occB2(a); }
`;
const OCCL_TEST = `if (uFocus.z > -900.0 && vFC.w > 0.0) {
        vec2 sn = vOC.xy / vOC.w - vFC.xy / vFC.w; sn.x *= vPM.x;
        float r = (uFocus.y + 2.3) * vPM.y / vFC.w;
        sn.y -= r * 0.25;
        float d = length(sn) / r, nearer = vFC.w - vOC.w;
        float a = (1.0 - smoothstep(0.45, 1.0, d)) * smoothstep(0.4, 1.6, nearer) * smoothstep(1.0, 1.7, vOY) * 0.88;
        if (occB4(gl_FragCoord.xy) < a) discard;
      }`;
function occlVert(sh) {
  sh.vertexShader = 'uniform vec3 uFocus; varying vec4 vOC; varying vec4 vFC; varying vec2 vPM; varying float vOY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 oy = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n oy = instanceMatrix * oy;\n#endif\n vOY = (modelMatrix * oy).y; }\n vOC = gl_Position; vPM = vec2(projectionMatrix[1][1] / projectionMatrix[0][0], projectionMatrix[1][1]); vFC = projectionMatrix * viewMatrix * vec4(uFocus.x, 0.9, uFocus.z, 1.0);');
}
// با MSAA (گوشی‌های معمولی و بالاتر): به‌جای الگوی شطرنجی، شفافیت نرم با alpha-to-coverage (زیرپیکسلی، بی‌نقطه)
const OCCL_AMT = OCCL_TEST.replace('if (occB4(gl_FragCoord.xy) < a) discard;', 'occA = max(occA, a);');
let OCC_SMOOTH = false;
function occlude(sh, focus) {
  sh.uniforms.uFocus = focus; occlVert(sh);
  const fs = 'uniform vec3 uFocus;\n' + OCCL_FN + sh.fragmentShader;
  sh.fragmentShader = OCC_SMOOTH
    ? fs.replace('void main() {', 'void main() {\n      float occA = 0.0;\n      ' + OCCL_AMT).replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n      diffuseColor.a *= 1.0 - occA;')
    : fs.replace('void main() {', 'void main() {\n      ' + OCCL_TEST);
}
// ---------- شاخ‌وبرگ نقاشی‌وار: خوشه‌های برگ (نویز سه‌بعدی در جای جهان)، پایین تیره‌تر، نور لبه‌ی آسمانی ----------
const LEAF_FN = `varying vec3 vLW;
float lh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ln(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lh(i), lh(i + vec3(1, 0, 0)), f.x), mix(lh(i + vec3(0, 1, 0)), lh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(lh(i + vec3(0, 0, 1)), lh(i + vec3(1, 0, 1)), f.x), mix(lh(i + vec3(0, 1, 1)), lh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
function leafy(sh, snow) {
  sh.vertexShader = 'varying vec3 vLW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 lw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n lw = instanceMatrix * lw;\n#endif\n vLW = (modelMatrix * lw).xyz; }');
  sh.fragmentShader = LEAF_FN + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      float leafH = ln(vLW * 2.6) * 0.62 + ln(vLW * 6.1 + 7.0) * 0.38;
      { float n = leafH;
        float clump = smoothstep(0.32, 0.72, n);
        diffuseColor.rgb *= mix(0.84, 1.14, clump) * mix(0.8, 1.0, smoothstep(0.0, 2.4, vLW.y));
        ${snow ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.1, 0.8), clump * 0.5);'} }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float hx = dFdx(leafH), hy = dFdy(leafH);
        vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec3 gr = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - gr * 0.4); }`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float fr = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.55, 0.75, 0.9) * pow(fr, 2.6) * 0.9; }`);
}
// ---------- بسته‌ی گیاه و سنگ با بافت واقعی برگ (Quaternius Ultimate Stylized Nature، CC0) ----------
// game.js پیش از ساخت نقشه setEnv را صدا می‌زند؛ اگر بسته نیامد، همان گیاه‌های ساخته‌شده با کد می‌مانند.
let ENV = null;
export const ENV_TEX = ['PineTree_Leaves', 'PineTree_Bark', 'MapleTree_Leaves_BW', 'MapleTree_Leaves', 'MapleTree_Bark', 'NormalTree_Leaves', 'NormalTree_Bark', 'Bush_Leaves', 'Flowers', 'Grass', 'Rocks', 'Rocks_Desert', 'PalmTree_Leaves', 'PalmTree_Trunk', 'BirchTree_Leaves', 'BirchTree_Bark'];
export const setEnv = e => { ENV = e; };
// بافت‌های واقعی زمین (CC0 پولی‌هیون، ساخته‌شده با ground_tex.py): ریزنقش بالاگذر + نقشه‌ی نرمال
export const GROUND_TEX = ['grass_d', 'grass_n', 'sand_d', 'sand_n', 'snow_d', 'snow_n', 'brick_c', 'brick_n', 'wall_c', 'wall_n', 'adobe_c', 'adobe_n', 'stone_d'];
// سنگ تراش‌خورده: دانه‌ی ماسه‌سنگ واقعی با نگاشت سه‌سویه در جای جهان + برجستگی ریز از همان دانه
function stoneDetail(sh, T, str = 0.6) {
  sh.uniforms.gS = { value: T };
  sh.fragmentShader = 'uniform sampler2D gS;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 fnS = normalize(cross(dFdx(vSW), dFdy(vSW))); vec3 bwS = pow(abs(fnS), vec3(4.0)); bwS /= bwS.x + bwS.y + bwS.z;
      vec2 uX = vSW.zy * 0.3, uY = vSW.xz * 0.3, uZ = vSW.xy * 0.3; const float eS = 1.5 / 512.0;
      float hX = texture2D(gS, uX).r, hY = texture2D(gS, uY).r, hZ = texture2D(gS, uZ).r;
      float stH = hX * bwS.x + hY * bwS.y + hZ * bwS.z;
      vec3 stG = bwS.x * vec3(0.0, texture2D(gS, uX + vec2(0.0, eS)).r - hX, texture2D(gS, uX + vec2(eS, 0.0)).r - hX)
               + bwS.y * vec3(texture2D(gS, uY + vec2(eS, 0.0)).r - hY, 0.0, texture2D(gS, uY + vec2(0.0, eS)).r - hY)
               + bwS.z * vec3(texture2D(gS, uZ + vec2(eS, 0.0)).r - hZ, texture2D(gS, uZ + vec2(0.0, eS)).r - hZ, 0.0);
      diffuseColor.rgb *= mix(1.0, stH * 2.0, ${str.toFixed(2)});`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal - (viewMatrix * vec4(stG * 7.0, 0.0)).xyz);`);
}
const slam = o => { const m = new THREE.MeshLambertMaterial(o), T = ENV && ENV.gtex && ENV.gtex.stone_d; m.onBeforeCompile = T ? sh => { stylize(sh); stoneDetail(sh, T); } : stylize; if (T) m.customProgramCacheKey = () => 'stone'; return m; };
// زمین: ریزنقش در جای جهان، دو نمونه با چرخش و اندازه‌ی متفاوت که با نویز درشت درهم می‌شوند تا تکرار دیده نشود
function groundMat(gt, o) {
  const m = lam({ vertexColors: true });
  m.onBeforeCompile = sh => {
    stylize(sh);
    sh.uniforms.gD = { value: gt[o.d + '_d'] }; sh.uniforms.gN = { value: gt[o.d + '_n'] };
    sh.fragmentShader = 'uniform sampler2D gD, gN;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 wuv = vSW.xz * ${o.sc.toFixed(4)};
        float mk = smoothstep(0.32, 0.68, sn3(vec3(vSW.xz * 0.06, 4.0)));
        vec2 wuv2 = mat2(0.8, -0.6, 0.6, 0.8) * wuv * 0.41 + 0.37;
        vec3 dt = mix(texture2D(gD, wuv).rgb, texture2D(gD, wuv2).rgb, mk) * 2.0;
        diffuseColor.rgb *= mix(vec3(1.0), dt, ${o.str.toFixed(3)})${o.under ? ' * ' + o.under.toFixed(2) : ''};
        ${o.hue ? `{ float h1 = sn3(vec3(vSW.xz * 0.11, 1.0)) * 0.65 + sn3(vec3(vSW.xz * 0.27, 2.0)) * 0.35;
          diffuseColor.rgb *= mix(vec3(0.9, 0.97, 0.98), vec3(1.07, 1.03, 0.88), smoothstep(0.25, 0.75, h1)); }` : ''}
        ${o.blob ? `{ float b1 = sn3(vec3(vSW.xz * 0.23, 9.0)) * 0.72 + sn3(vec3(vSW.xz * 0.71, 6.0)) * 0.28;   // لکه‌های نقاشی‌وار با لبه‌ی تمیز
          diffuseColor.rgb *= 1.0 + ${o.blob.toFixed(3)} * (smoothstep(0.52, 0.56, b1) - smoothstep(0.4, 0.36, b1)); }` : ''}
        ${o.mow ? `{ vec2 ce = vSW.xz / 2.5; vec2 fe = abs(fract(ce) - 0.5); float ck = mod(floor(ce.x) + floor(ce.y), 2.0) * 2.0 - 1.0;
          diffuseColor.rgb *= 1.0 + ${o.mow.toFixed(3)} * ck * smoothstep(0.5, 0.42, max(fe.x, fe.y)); }` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 t1 = texture2D(gN, wuv).xyz * 2.0 - 1.0, t2 = texture2D(gN, wuv2).xyz * 2.0 - 1.0;
          t2.xy = t2.xy * mat2(0.8, -0.6, 0.6, 0.8);
          vec3 tn = mix(t1, t2, mk); tn.xy *= ${o.ns.toFixed(3)};
          normal = normalize((viewMatrix * vec4(normalize(vec3(tn.x, tn.z, tn.y)), 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'grd2-' + o.d + o.mow + (o.under || 0);
  return m;
}
// آجرفرش جناغی واقعی با نقشه‌ی نرمال (فقط رویه‌های افقی)
function paveMat(gt, sc, o = {}) {
  const m = lam({});
  m.onBeforeCompile = sh => {
    stylize(sh);
    sh.uniforms.gD = { value: gt.brick_c }; sh.uniforms.gN = { value: gt.brick_n };
    sh.fragmentShader = 'uniform sampler2D gD, gN;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 wuv = vSW.xz * ${sc.toFixed(4)};
        vec3 b0 = texture2D(gD, wuv).rgb, bc = mix(vec3(0.60, 0.40, 0.245), b0 * 1.7, 0.42); float sk = 0.0;
        diffuseColor.rgb *= bc * vec3(${(o.tint || [1, 1, 1]).map(v => v.toFixed(3)).join(',')}) * (0.92 + 0.16 * sn3(vec3(vSW.xz * 0.35, 2.0)));
        ${o.snow ? `{ float lum = dot(b0, vec3(0.3, 0.59, 0.11)), mort = 1.0 - smoothstep(0.03, 0.08, lum);
          float pn = sn3(vec3(vSW.xz * 0.9, 5.0)) * 0.6 + sn3(vec3(vSW.xz * 3.1, 1.0)) * 0.4;
          sk = clamp(mort * 0.85 + smoothstep(0.6, 0.8, pn), 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 1.0), sk); }` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 tn = texture2D(gN, wuv).xyz * 2.0 - 1.0; tn.xy *= 0.8 * (1.0 - sk * 0.8);
          normal = normalize((viewMatrix * vec4(normalize(vec3(tn.x, tn.z, tn.y)), 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'pave2' + (o.snow ? 's' : '') + (o.tint || '');
  return m;
}
const ENVL_FN = `varying vec3 vEW; varying vec3 vEB;
float eh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float en(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(eh(i), eh(i + vec3(1, 0, 0)), f.x), mix(eh(i + vec3(0, 1, 0)), eh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(eh(i + vec3(0, 0, 1)), eh(i + vec3(1, 0, 1)), f.x), mix(eh(i + vec3(0, 1, 1)), eh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
// برگ: پایین تاج و درون آن تیره‌تر (سایه‌ی خودی)، تغییر رنگ خوشه‌ای، نور لبه‌ی آسمان و درخشش پشت‌نور؛ در برف سر برگ‌ها سفید
function envShade(sh, o) {
  sh.vertexShader = 'varying vec3 vEW; varying vec3 vEB;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 ew = vec4(transformed, 1.0), eb = vec4(0.0, 0.0, 0.0, 1.0);
#ifdef USE_INSTANCING
      ew = instanceMatrix * ew; eb = instanceMatrix * eb;
#endif
      vEW = (modelMatrix * ew).xyz; vEB = (modelMatrix * eb).xyz; }`);
  const leaf = o.leaf, snow = o.snow;
  // علف و گل کوتاه: نور یکدست مثل زمین (بی‌سیاهی پشت تیغه)
  if (o.flat) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n      normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
  sh.fragmentShader = ENVL_FN + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      { float n = en(vEW * 1.3) * 0.6 + en(vEW * 3.7 + 5.0) * 0.4;
        vec3 rel = vEW - vEB;
        ${leaf ? `float hk = clamp(rel.y / ${o.h.toFixed(2)}, 0.0, 1.0);
        diffuseColor.rgb *= mix(0.62, 1.12, smoothstep(0.05, 0.95, hk)) * mix(0.84, 1.1, n);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 1.06, 0.78), smoothstep(0.5, 0.8, n) * 0.5);`
        : `diffuseColor.rgb *= mix(0.88, 1.08, n);`}
        ${snow ? `vec3 nw0 = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix);
        float sk = ${leaf ? 'smoothstep(0.35, 0.8, nw0.y) * smoothstep(0.5, 0.64, n * 0.55 + en(vEW * 4.3 + 3.0) * 0.45 + hk * 0.08)' : 'smoothstep(0.35, 0.7, nw0.y + (n - 0.5) * 0.5)'};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), sk * 0.92);` : ''} }`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 nn = normalize(normal), vv = normalize(vViewPosition);
        float fr = 1.0 - clamp(abs(dot(nn, vv)), 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.5, 0.68, 0.9) * pow(fr, 2.5) * ${leaf ? '0.65' : '0.45'};
        ${leaf ? 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.32, 0.36, 0.12) * (gl_FrontFacing ? 0.0 : 1.0);' : ''} }`);
}
const ENVM = {};
// ماده‌ی هر تکه: برگ و گل با برش آلفا و دو رو؛ تنه و سنگ با سبک نقاشی‌وار باغ
function envMat(part, o, focus) {
  const mn = part.mat, leaf = /Leaves|Flowers|Grass/.test(mn), tex = (o.swap && o.swap[mn]) || (mn === 'Rock' ? (o.rock || 'Rocks') : mn);
  const tint = (o.tint && o.tint[mn]) || '#ffffff', snow = TH.snow ? 1 : 0, occ = o.occl ? 1 : 0, h = o.h || 4;
  const key = [mn, tex, tint, snow, occ, h, o.a2c ? 1 : 0, OCC_SMOOTH ? 1 : 0].join('/');
  if (ENVM[key]) return ENVM[key];
  const m = new THREE.MeshLambertMaterial({ map: ENV.tex[tex] || null, color: tint, alphaTest: leaf && mn !== 'Grass' ? 0.45 : 0, side: leaf ? THREE.DoubleSide : THREE.FrontSide });
  if ((leaf && o.a2c) || (occ && OCC_SMOOTH)) m.alphaToCoverage = true;
  m.onBeforeCompile = sh => { if (occ) occlude(sh, focus); if (!leaf) stylize(sh); envShade(sh, { leaf, snow, h, flat: /Flowers|Grass/.test(mn) }); };
  m.customProgramCacheKey = () => 'env' + key;
  return (ENVM[key] = m);
}
// یک مدل بسته برای همه‌ی جاهای فهرست: برای هر ماده یک InstancedMesh
function envInst(world, name, list, f, o = {}, focus, shadow = true) {
  const parts = ENV && ENV.parts[name]; if (!parts || !list.length) return [];
  return parts.map(p => { const im = inst(p.geo, envMat(p, o, focus), list, f, shadow); world.add(im); return im; });
}
// کدام مدل کجا: هر نقشه حال‌وهوای خودش
function envPlan(LOW) {
  const T = (n, s, sy, h, o) => ({ n, s, sy, h, o: o || {} });
  const green = { swap: { MapleTree_Leaves: 'MapleTree_Leaves_BW' }, tint: { MapleTree_Leaves: '#6fae4a' } };
  const cyp = { tint: { PineTree_Leaves: '#5f9a4a', PineTree_Bark: '#c9a37a' } };
  if (TH.tall === 'palm') return {
    o: { rock: 'Rocks_Desert' },
    tall: [T('PalmTree_1', 0.82, 0.82, 4.5), T('PalmTree_2', 0.78, 0.78, 4.5), T('PalmTree_4', 0.9, 0.9, 3.6)],
    out: [T('PalmTree_3', 1.0, 1.0, 4.5), T('DeadTree_9', 1.0, 1.0, 3)], outSkip: 2,
    big: [T('PalmTree_1', 1.15, 1.2, 6), T('DeadTree_6', 0.75, 0.75, 5), T('PalmTree_2', 1.1, 1.15, 6)], bigSkip: 2,
    pom: [T('PalmTree_5', 1.0, 1.0, 2), T('DeadTree_5', 0.9, 0.9, 2.6)],
    bush: [T('Bush', 0.75, 0.7, 0.8, { tint: { Bush_Leaves: '#b9b06a' } }), T('Plant_2', 1.0, 1.0, 0.6, { tint: { Flowers: '#d8c88a' } })],
    flow: ['Plant_2', 'Flower_4_Clump', 'Grass_Small'], grass: 'Grass_Small', grassTint: '#c8b878',
    small: [T('DeadTree_9', 0.22, 0.2, 0.6), T('Plant_2', 0.8, 0.7, 0.4, { tint: { Flowers: '#c8b878' } })],
  };
  if (TH.snow) return {
    o: { rock: 'Rocks_Desert', tint: { PineTree_Leaves: '#3c7262', Bush_Leaves: '#5a8a70', PineTree_Bark: '#b89a80', Rock: '#b4bfcc' } },
    tall: [T('PineTree_2', 0.78, 0.7, 4.8), T('PineTree_1', 0.85, 0.85, 3.8), T('PineTree_4', 0.75, 0.78, 3.5)],
    out: [T('PineTree_5', 0.85, 1.0, 4.3), T('PineTree_3', 1.1, 1.5, 3.5)],
    big: [T('PineTree_2', 1.0, 1.05, 7), T('PineTree_4', 1.15, 1.3, 5.8), T('DeadTree_10', 0.75, 0.75, 5)], bigSkip: LOW ? 2 : 0,
    pom: [T('PineTree_3', 1.0, 1.1, 2.6), T('PineTree_5', 0.7, 0.75, 3.2)],
    bush: [T('Bush', 0.75, 0.75, 0.8), T('Bush', 0.8, 0.8, 0.7)],
    flow: ['Grass_Small'], grass: 'Grass_Small', grassTint: '#c4d6ca',
    small: [T('PineTree_5', 0.26, 0.24, 0.9), T('PineTree_3', 0.3, 0.28, 0.9)],
  };
  return {
    o: { rock: 'Rocks_Desert', tint: { Rock: '#e6e0d6' } },
    tall: [T('PineTree_2', 0.42, 0.68, 4.7, cyp), T('PineTree_1', 0.46, 0.85, 3.8, cyp), T('PineTree_4', 0.36, 0.8, 3.6, cyp)],
    out: [T('PineTree_5', 0.5, 1.1, 4.7, cyp), T('PineTree_2', 0.4, 0.66, 4.6, cyp)],
    big: [T('MapleTree_1', 0.95, 1.15, 5.6, green), T('NormalTree_5', 1.5, 1.7, 5), T('MapleTree_5', 0.85, 1.1, 5.6, green)], bigSkip: LOW ? 2 : 0,
    pom: [T('NormalTree_5', 0.85, 0.85, 2.6, { tint: { NormalTree_Leaves: '#8cc060' } })], fruit: 1, cards: 1,
    bush: [T('Bush_Flowers', 1.0, 0.95, 0.8), T('Bush_Flowers', 1.35, 1.3, 1.2), T('Bush', 0.95, 0.95, 0.7)],
    flow: ['Flower_1_Clump', 'Flower_2_Clump', 'Flower_3_Clump', 'Flower_4_Clump', 'Flower_5_Clump', 'Plant_Flowers', 'Plant_1'], grass: 'Grass_Large', grassTint: '#a4d862',
    small: [T('Bush_Flowers', 0.6, 0.6, 0.5), T('Plant_1', 0.7, 0.7, 0.5), T('Bush', 0.5, 0.5, 0.5)],
  };
}
// ---------- چمن زنده: تیغه‌های سه‌بعدی که در باد موج می‌خورند و زیر پای قهرمان‌ها کنار می‌روند ----------
// تکه‌های ۸×۸ متری (فقط تکه‌های جلوی دوربین کشیده می‌شوند)؛ رنگ هر تیغه از رنگ همان نقطه‌ی زمین، ریشه تیره و نوک روشن
const GCH = 8;
function grassField(world, L, Rr, gcol, tick, dens, o = {}) {
  const bp = new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.4, 0.38, 0, 0.4, 0.38, 0, -0.22, 0.74, 0, 0.22, 0.74, 0, 0, 1, 0]);
  const bi = [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6];
  const push = Array.from({ length: 16 }, () => new THREE.Vector3()), UT = { value: 0 }, UP = { value: push };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = UT; sh.uniforms.uPush = UP;
    sh.vertexShader = `uniform float uT; uniform vec3 uPush[16]; attribute vec4 aP; attribute vec4 aQ; attribute vec3 aC;
varying vec3 vGC; varying float vGY; varying float vGust; varying vec2 vGW;
` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(sin(aP.z) * 0.25, 1.0, cos(aP.z) * 0.25));')
      .replace('#include <begin_vertex>', `float gy = position.y, ca = cos(aP.z), sa = sin(aP.z);
      vec2 wp = aP.xy + vec2(modelMatrix[3].x, modelMatrix[3].z);
      float gust = smoothstep(0.35, 1.0, sin(uT * 0.9 + wp.x * 0.11 - wp.y * 0.07) * 0.5 + 0.5);
      float wv = sin(uT * 1.9 + dot(wp, vec2(0.31, 0.19)) + aQ.z) * 0.5 + sin(uT * 3.3 + dot(wp, vec2(-0.17, 0.41)) + aQ.z * 2.0) * 0.22;
      vec2 off = vec2(0.82, 0.57) * (0.04 + wv * 0.2 + gust * 0.45);
      vec2 pu = vec2(0.0);
      if (gy > 0.0) for (int i = 0; i < 16; i++) { vec3 u = uPush[i]; if (u.z <= 0.0) continue; vec2 d = wp - u.xy; float l = length(d);
        pu += d / max(l, 0.05) * (1.0 - smoothstep(u.z * 0.35, u.z, l)) * 0.95; }
      off = off * (1.0 - min(1.0, length(pu))) + pu; float ol = length(off); if (ol > 0.85) off *= 0.85 / ol;
      vec3 transformed = vec3(position.x * aQ.y * ca, gy * aP.w, -position.x * aQ.y * sa);
      transformed += vec3(sa, 0.0, ca) * aQ.x * gy * gy * aP.w;
      transformed.xz += off * gy * gy * aP.w;
      transformed.y *= sqrt(max(0.25, 1.0 - dot(off, off) * 0.75));
      transformed.xz += aP.xy;
      vGC = aC * aQ.w; vGY = gy; vGust = gust; vGW = wp;`);
    sh.fragmentShader = 'varying vec3 vGC; varying float vGY; varying float vGust; varying vec2 vGW;\n' + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n      normal = normalize(vNormal);')
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= vGC * mix(${o.lo || '0.42, 1.34'}, vGY) * (1.0 + vGust * vGY * 0.2);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.07, 0.7), vGY * vGY * 0.55);` + (o.tip ? `
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${o.tip}), vGY * vGY * 0.6);` : ''));
  };
  mat.customProgramCacheKey = () => 'grassBlades' + (o.key || '');
  let s = 1234567; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const geos = [], n0 = Math.ceil((Rr + 1) / GCH);
  for (let cx = -n0; cx < n0; cx++) for (let cz = -n0; cz < n0; cz++) {
    const x0 = cx * GCH, z0 = cz * GCH, ox = x0 + GCH / 2, oz = z0 + GCH / 2; if (Math.hypot(ox, oz) > Rr + GCH * 0.75) continue;
    const P = [], Q = [], Cc = [], N = GCH * GCH * dens;
    for (let i = 0; i < N; i++) {
      const x = x0 + r() * GCH, z = z0 + r() * GCH, rr = Math.hypot(x, z), cl = fbm(x * 0.35 + 5, 3, z * 0.35);
      if (o.keep ? !o.keep(cl, r(), x, z) : r() > 0.25 + cl * 1.1) continue;
      if (rr > Rr - 0.7 || rr < POOL_R + 2.5 || L.onPath(x, z, 0.4)) continue;
      if (PAVS.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (PAV_R + 1.55) ** 2) || L.beds.some(b => (b.x - x) ** 2 + (b.z - z) ** 2 < 4.4)) continue;
      const c = gcol(x, z), hs = o.hs || 1;
      P.push(x - ox, z - oz, r() * 6.283, (0.24 + r() * 0.22 + cl * 0.14) * hs);
      Q.push((r() - 0.3) * 0.8 * (o.lean || 1), (0.065 + r() * 0.04) * (o.ws || 1), r() * 6.283, 0.78 + r() * 0.44);
      Cc.push(c.r, c.g, c.b);
    }
    const n = P.length / 4; if (!n) continue;
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(bi); g.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(Cc), 3));
    g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), GCH * 0.75); g.boundingBox = new THREE.Box3(new THREE.Vector3(-GCH / 2 - 1, 0, -GCH / 2 - 1), new THREE.Vector3(GCH / 2 + 1, 1, GCH / 2 + 1));
    const m = new THREE.Mesh(g, mat); m.position.set(ox, 0, oz); m.receiveShadow = true; m.castShadow = false; m.raycast = () => {}; world.add(m); geos.push(g);
  }
  tick.push(t => { UT.value = t; });
  world.userData.grassPush = push;
  return geos;
}

export function buildGarden(world, LOW, theme = 'bagh') {
  OCC_SMOOTH = !LOW;
  TH = THEMES[theme] || THEMES.bagh; const KV = TH.tall === 'palm';
  const Rr = RULES.arenaR, L = layout(), tick = [];

  // زمین: رنگ نرم با لکه‌های روشن و تیره، بیرون دیوار تیره‌تر
  const S = (Rr + 34) * 2, ground = new THREE.PlaneGeometry(S, S, LOW ? 90 : 150, LOW ? 90 : 150).rotateX(-Math.PI / 2);
  // سایه‌ی نرم محیطی (AO) زیر درخت‌ها، بوته‌ها و سنگ‌ها: زمین دور پایه‌ها تیره‌تر تا چیزها روی زمین بنشینند
  const AOC = []; for (const c of L.cypress) AOC.push([c.x, c.z, 1.5 * c.k, 0.34]); for (const b of L.bushes) AOC.push([b.x, b.z, 1.35 * b.k, 0.3]);
  for (const r of L.rocks) AOC.push([r.x, r.z, 1.1 * r.k, 0.26]); for (const p of L.poms) AOC.push([p.x, p.z, 1.9 * p.k, 0.32]);
  const AOG = new Map(), aoKey = (i, j) => i * 4096 + j;
  for (const a of AOC) { const i0 = Math.floor((a[0] - a[2] * 1.8) / 4), i1 = Math.floor((a[0] + a[2] * 1.8) / 4), j0 = Math.floor((a[1] - a[2] * 1.8) / 4), j1 = Math.floor((a[1] + a[2] * 1.8) / 4);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = aoKey(i, j); (AOG.get(k) || AOG.set(k, []).get(k)).push(a); } }
  const aoAt = (x, z) => { let o = 1; for (const a of AOG.get(aoKey(Math.floor(x / 4), Math.floor(z / 4))) || []) { const d2 = ((x - a[0]) ** 2 + (z - a[1]) ** 2) / (a[2] * a[2]); if (d2 < 3.3) o *= 1 - a[3] * Math.exp(-d2 * 1.1); } return o; };
  const gcol = (x, z) => {
    const r = Math.hypot(x, z), n = fbm(x * 0.06, 0, z * 0.06), n2 = fbm(x * 0.2 + 9, 1, z * 0.2);
    // چمن پررنگ با لکه‌های درشت زرد-سبز و سبز تیره
    C.set(TH.ground[0]).lerp(C2.set(TH.ground[1]), Math.min(1, Math.max(0, (n - 0.33) * 2.4))).lerp(C2.set(TH.ground[2]), Math.min(0.8, Math.max(0, n2 - 0.5) * 2.4));
    // لبه‌ی تیره‌تر کنار خیابان‌ها تا شکل‌ها خوانا شوند
    if (r < Rr && !L.onPath(x, z, 0) && L.onPath(x, z, 0.9)) C.lerp(C2.set(TH.edge), 0.45);
    if (r > Rr + 0.5) C.lerp(C2.set(TH.out), Math.min(1, (r - Rr) / 6));
    // رگه‌های ریز نقاشی‌وار و سایه‌ی محیطی
    const n3 = fbm(x * 0.45 + 3, 2, z * 0.45); C.multiplyScalar(0.94 + n3 * 0.12);
    return C.multiplyScalar(aoAt(x, z));
  };
  paint(ground, (x, y, z) => gcol(x, z));
  const GT = ENV && ENV.gtex && ENV.gtex.grass_d ? ENV.gtex : null, BLADES = !!GT && !KV && !TH.snow && !LOW && !DBG.has('nograss');
  let gmat;
  if (GT) gmat = groundMat(GT, KV ? { d: 'sand', sc: 1 / 7, str: 0.32, ns: 0.55, blob: 0.07 } : TH.snow ? { d: 'snow', sc: 1 / 3.2, str: 0.35, ns: 0.45, blob: 0.05 } : { d: 'grass', sc: 1 / 5, str: 0.26, ns: 0.3, mow: 0, hue: 1, blob: 0.11 });
  else { gmat = lam({ vertexColors: true, map: KV ? sandDetail() : TH.snow ? snowDetail() : grassDetail() }); gmat.map.repeat.set(S / 5, S / 5); }
  const gm = new THREE.Mesh(ground, gmat); gm.receiveShadow = true; world.add(gm);
  // چمن زنده در باغ؛ در کویر بوته‌های خشک پراکنده، در دماوند ساقه‌های خشکی که از برف بیرون زده‌اند (گوشی ضعیف: بی‌چمن)
  const TUFT = !!GT && (KV || TH.snow) && !LOW && !DBG.has('nograss'), TC1 = new THREE.Color(), TC2 = new THREE.Color();
  const GR = BLADES ? grassField(world, L, Rr, gcol, tick, 24, { lo: '0.88, 1.38', hs: 0.72, ws: 1.25, keep: (cl, q, x, z) => { const t = fbm(x * 0.32 + 21, 4, z * 0.32 - 9); return q < Math.max(0.05, (t - 0.47) * 7); } })
    : TUFT && KV ? grassField(world, L, Rr, (x, z) => TC1.set('#dcc27c').lerp(TC2.set('#b9ab62'), fbm(x * 0.6, 2, z * 0.6)), tick, 22, { lo: '0.72, 1.3', key: 'kv', hs: 1.5, ws: 0.7, lean: 1.6, tip: '0.86, 0.76, 0.5', keep: (cl, q, x, z) => { const t = fbm(x * 0.9 + 11, 2, z * 0.9 - 4); return t > 0.62 && q < (t - 0.62) * 9; } })
    : TUFT ? grassField(world, L, Rr, (x, z) => TC1.set('#c2b48c').lerp(TC2.set('#9fb09a'), fbm(x * 0.6, 2, z * 0.6)), tick, 16, { lo: '0.8, 1.3', key: 'sn', hs: 1.25, ws: 0.6, lean: 1.3, tip: '0.78, 0.72, 0.56', keep: (cl, q, x, z) => { const t = fbm(x * 0.8 - 7, 2, z * 0.8 + 3); return t > 0.64 && q < (t - 0.64) * 7; } }) : [];

  // آجرفرش: صلیب چهارباغ، حلقه‌ی میانی و میدان گرد حوض؛ بافت هم‌راستای جهان تا درزها یکی باشند
  const pave = GT ? paveMat(GT, 1 / 2.4, KV ? { tint: [1.1, 1.0, 0.86] } : TH.snow ? { snow: 1, tint: [0.95, 0.95, 1.0] } : {}) : lam({ map: pavingTex() }), worldUV = (g, k = 0.25) => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * k; uv[i * 2 + 1] = p.getZ(i) * k; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
  const pg = [];
  for (const rot of [0, Math.PI / 2]) pg.push(new THREE.PlaneGeometry(3.3, Rr * 2 + 1, 1, 40).rotateX(-Math.PI / 2).rotateY(rot).translate(0, 0.03, 0));
  pg.push(new THREE.RingGeometry(MID - 1.35, MID + 1.35, 160, 2).rotateX(-Math.PI / 2).translate(0, 0.035, 0));
  pg.push(new THREE.RingGeometry(MID2 - 1.1, MID2 + 1.1, 220, 2).rotateX(-Math.PI / 2).translate(0, 0.036, 0));
  for (const p of PAVS) pg.push(new THREE.CircleGeometry(PAV_R + 1.4, 40).rotateX(-Math.PI / 2).translate(p.x, 0.037, p.z));
  pg.push(new THREE.CircleGeometry(POOL_R + 2.3, 64).rotateX(-Math.PI / 2).translate(0, 0.04, 0));
  const paths = new THREE.Mesh(mergeGeometries(pg.map(g => worldUV(g))), pave); paths.receiveShadow = true; world.add(paths);

  // جدول سنگی لبه‌گرد کنار خیابان‌ها
  const curbs = [], onOther = (x, z, self) => (self !== 'x' && Math.abs(x) < 1.75) || (self !== 'z' && Math.abs(z) < 1.75) || (self !== 'ring' && Math.abs(Math.hypot(x, z) - MID) < 1.45) || (self !== 'ring2' && Math.abs(Math.hypot(x, z) - MID2) < 1.2) || PAVS.some(p => Math.hypot(x - p.x, z - p.z) < PAV_R + 1.5) || (self !== 'plaza' && Math.hypot(x, z) < POOL_R + 2.4);
  for (let d = -Rr; d <= Rr; d += 0.92) for (const sg of [-1.72, 1.72]) {
    if (!onOther(sg, d, 'x') && Math.hypot(sg, d) < Rr) curbs.push([sg, d, Math.PI / 2]);
    if (!onOther(d, sg, 'z') && Math.hypot(sg, d) < Rr) curbs.push([d, sg, 0]);
  }
  for (const [rr, self] of [[MID - 1.42, 'ring'], [MID + 1.42, 'ring'], [MID2 - 1.17, 'ring2'], [MID2 + 1.17, 'ring2'], [POOL_R + 2.37, 'plaza']]) { const n = Math.round(TAU * rr / 0.92); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (!onOther(x, z, self)) curbs.push([x, z, -a + Math.PI / 2]); } }
  world.add(inst(solid(rbox(0.88, 0.16, 0.3, 0.07, 2), '#e2d4b4'), slam({ vertexColors: true }), curbs, ([x, z, ry]) => [x, 0.06, z, 1, ry], false));

  // حوض هشت‌گوش: لبه‌ی سنگی پخ‌دار، دیواره‌ی کاشی، آب زنده، فواره‌ی سه‌طبقه
  const oct = (r, rot = Math.PI / 8) => { const s = new THREE.Shape(); for (let k = 0; k < 8; k++) { const a = rot + k * Math.PI / 4; s[k ? 'lineTo' : 'moveTo'](Math.sin(a) * r, -Math.cos(a) * r); } s.closePath(); return s; };
  const rimShape = oct(POOL_R); rimShape.holes.push(oct(POOL_R - 0.75));
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(rimShape, { depth: 0.42, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, 0.08, 0), slam({ color: '#efe3c6' }));
  rim.castShadow = rim.receiveShadow = true; world.add(rim);
  const wallT = tileTex(1); wallT.repeat.set(8, 1);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry((POOL_R - 0.72) / Math.cos(Math.PI / 8) * Math.cos(Math.PI / 8), POOL_R - 0.72, 0.5, 8, 1, true, Math.PI / 8), lam({ map: wallT, side: THREE.BackSide })); inner.position.y = 0.2; world.add(inner);
  const wM = waterMat('pool'); tick.push(t => wM.uniforms.uT.value = t);
  const water = new THREE.Mesh(new THREE.ShapeGeometry(oct(POOL_R - 0.7)).rotateX(-Math.PI / 2), wM); water.position.y = 0.36; world.add(water);
  const stone = slam({ color: '#f1e6cc' });
  const fp = [[0.001, 0], [1.2, 0], [1.2, 0.3], [0.7, 0.45], [0.55, 0.9], [0.9, 1.05], [1.9, 1.2], [2.0, 1.4], [1.85, 1.45], [0.5, 1.3], [0.32, 1.7], [0.35, 2.1], [0.9, 2.25], [0.95, 2.4], [0.85, 2.43], [0.25, 2.35], [0.18, 2.7], [0.001, 2.75]];
  const fountain = new THREE.Mesh(new THREE.LatheGeometry(fp.map(([r, y]) => new THREE.Vector2(r, y)), 24), stone); fountain.castShadow = fountain.receiveShadow = true; world.add(fountain);
  const bowlW = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24).rotateX(-Math.PI / 2), waterMat('bowl')); bowlW.position.y = 1.38; world.add(bowlW); tick.push(t => bowlW.material.uniforms.uT.value = t);
  const spray = fountainSpray(LOW ? 110 : 220, 2.7); spray.visible = !TH.snow; world.add(spray); tick.push((t, px) => { spray.material.uniforms.uT.value = t; spray.material.uniforms.uPx.value = px; });

  // جوی‌های چهارگانه از حوض تا خیابان حلقه‌ای، با لبه‌ی سنگی
  const chLen = MID - 1.45 - (POOL_R + 2.3), chM = waterMat('chan', 0.7); tick.push(t => chM.uniforms.uT.value = t);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, c = POOL_R + 2.3 + chLen / 2;
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.7, chLen).rotateX(-Math.PI / 2), chM); w.position.set(Math.sin(a) * c, 0.07, Math.cos(a) * c); w.rotation.y = a; world.add(w);
    for (const sg of [-0.45, 0.45]) { const e = new THREE.Mesh(rbox(0.2, 0.14, chLen, 0.05, 2), stone); e.position.set(Math.sin(a) * c + Math.cos(a) * sg, 0.08, Math.cos(a) * c - Math.sin(a) * sg); e.rotation.y = a; e.receiveShadow = true; world.add(e); }
  }

  // سروها (سه گونه، هر گونه یک InstancedMesh)
  const folM = lam({ vertexColors: true });
  // درخت‌هایی که جلوی گروه بازیکن را می‌گیرند شطرنجی و نیمه‌شفاف می‌شوند (فقط بخش بلند، نه بوته‌ها)
  const focus = { value: new THREE.Vector3(0, 0, -999) }; world.userData.focus = focus.value;
  const SNOWY = TH.snow ? 1 : 0, OSM = OCC_SMOOTH ? 1 : 0; folM.onBeforeCompile = sh => { occlude(sh, focus); leafy(sh, SNOWY); };
  folM.alphaToCoverage = OCC_SMOOTH; folM.customProgramCacheKey = () => 'occl-leaf' + SNOWY + OSM;
  for (const k in ENVM) delete ENVM[k];
  const E = ENV ? envPlan(LOW) : null, A2 = !LOW;
  // درخت‌های درون باغ: سرو بلند (کاج باریک‌شده)، در کویر نخل، در برف کاج پربرف
  const cardM = E && E.cards ? envMat({ mat: 'NormalTree_Leaves' }, { tint: { NormalTree_Leaves: '#4f9442' }, occl: 1, h: 4.2, a2c: A2 }, focus) : null;
  if (E) L.cypress.forEach((c, i) => { c.m = E.tall[i % E.tall.length]; });
  for (let v = 0; v < 3; v++) { const list = L.cypress.filter(c => c.v === v); if (!list.length) continue;
    if (cardM) { world.add(inst(cypressGeo(v), folM, list, c => [c.x, 0, c.z, c.k * 0.86, (c.ry = rnd() * TAU), c.k * 0.97]), inst(cypressCards(v), cardM, list, c => [c.x, 0, c.z, c.k, c.ry])); }
    else if (E) { for (const m of E.tall) { const sub = list.filter(c => c.m === m); envInst(world, m.n, sub, c => [c.x, 0, c.z, m.s * c.k, rnd() * TAU, m.sy * c.k], { ...E.o, ...m.o, occl: 1, h: m.h, a2c: A2 }, focus); } }
    else world.add(inst(KV ? palmGeo(v, 4.0 + v * 0.5) : cypressGeo(v), folM, list, c => [c.x, 0, c.z, c.k, rnd() * TAU])); }
  // ردیف سرو بیرون دیوار
  const NOC = Math.round(72 * Rr / 36), outC = []; for (let i = 0; i < NOC; i++) { const a = i / NOC * TAU; outC.push({ x: Math.cos(a) * (Rr + 3), z: Math.sin(a) * (Rr + 3), k: 1.05 + rnd() * 0.3 }); }
  if (cardM) world.add(inst(cypressGeo(1), folM, outC, c => [c.x, 0, c.z, c.k * 0.86, (c.ry = rnd() * TAU), c.k * 0.97], !LOW), inst(cypressCards(1, 80), cardM, outC, c => [c.x, 0, c.z, c.k, c.ry], !LOW));
  else if (E) { const oc = outC.filter((c, i) => !E.outSkip || i % E.outSkip); E.out.forEach((m, j) => envInst(world, m.n, oc.filter((c, i) => i % E.out.length === j), c => [c.x, 0, c.z, m.s * c.k, rnd() * TAU, m.sy * c.k], { ...E.o, ...m.o, occl: 1, h: m.h }, focus, !LOW)); }
  else world.add(inst(KV ? palmGeo(1, 5) : cypressGeo(1), folM, KV ? outC.filter((c, i) => i % 2) : outC, c => [c.x, 0, c.z, c.k, rnd() * TAU], !LOW));
  // چنارهای بزرگ پشت دیوار (پس‌زمینه‌ی سرسبز)
  for (let v = 0; v < 2; v++) {
    const list = []; const n = Math.round((LOW ? 12 : 22) * Rr / 36); for (let i = v; i < n * 2; i += 2) { const a = i / (n * 2) * TAU + rnd() * 0.08, r = Rr + 7 + rnd() * 5; list.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, k: 0.95 + rnd() * 0.4 }); }
    if (E) { const bl = list.filter((c, i) => !E.bigSkip || i % E.bigSkip === 0); E.big.forEach((m, j) => envInst(world, m.n, bl.filter((c, i) => (i + v) % E.big.length === j), c => [c.x, 0, c.z, m.s * c.k, rnd() * TAU, m.sy * c.k], { ...E.o, ...m.o, occl: 1, h: m.h }, focus, !LOW)); }
    else world.add(inst(KV ? palmGeo(v + 1, 6.5) : planeTreeGeo(v), folM, KV ? list.filter((c, i) => i % 3 === 0) : list, c => [c.x, 0, c.z, c.k, rnd() * TAU], !LOW));
  }
  if (KV) {   // تپه‌های شن و بادگیرهای پشت دیوار
    const du = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rnd() * 0.2, r = Rr + 16 + rnd() * 14; du.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 7 + rnd() * 6, h: 2.2 + rnd() * 2.6, ry: rnd() * TAU }); }
    world.add(inst(duneGeo(), lam({ vertexColors: true }), du, d => [d.x, -0.2, d.z, d.s, d.ry, d.h], false));
    const bg = []; for (let i = 0; i < 4; i++) for (const o of [-0.17, 0.17]) { const a = i * Math.PI / 2 + Math.PI / 4 + o; bg.push({ x: Math.cos(a) * (Rr + 5.5), z: Math.sin(a) * (Rr + 5.5), ry: -a, k: 0.9 + rnd() * 0.3 }); }
    world.add(inst(badgirGeo(), lam({ vertexColors: true }), bg, b => [b.x, 0, b.z, b.k, b.ry], !LOW));
  }
  if (E) E.bush.forEach((m, j) => envInst(world, m.n, L.bushes.filter((b, i) => i % E.bush.length === j), b => [b.x, 0, b.z, m.s * b.k, b.ry, m.sy * b.k], { ...E.o, ...m.o, h: m.h, a2c: A2 }, focus));
  else world.add(inst(KV ? shrubGeo() : bushGeo(), folM, L.bushes, b => [b.x, 0, b.z, b.k, b.ry]));
  world.add(inst(jarGeo(), lam({ vertexColors: true }), L.jars, j => [j.x, 0, j.z, j.k, j.ry]));
  if (E) [1, 2, 3, 4, 5].forEach(j => envInst(world, 'Rock_' + j, L.rocks.filter((r, i) => i % 5 === j - 1), r => [r.x, -0.05, r.z, r.k * 0.85, r.ry, r.k * (j === 4 ? 0.45 : 0.62)], { ...E.o, h: 1 }, focus));
  else world.add(inst(rockGeo(), lam({ vertexColors: true }), L.rocks, r => [r.x, 0.1, r.z, r.k, r.ry]));

  // باغچه‌های لاله: پرچین لبه‌گرد، خاک و گل‌ها
  if (L.beds.length) {
    const hedgeG = mergeGeometries([rbox(4.2, 0.55, 0.42, 0.18).translate(0, 0, 0.95), rbox(4.2, 0.55, 0.42, 0.18).translate(0, 0, -0.95), rbox(0.42, 0.55, 1.5, 0.18).translate(1.9, 0, 0), rbox(0.42, 0.55, 1.5, 0.18).translate(-1.9, 0, 0)].map(g => g.toNonIndexed()));
    paint(hedgeG, (x, y, z, nx, ny) => KV ? C.set('#b98552').lerp(C2.set('#e8c08a'), Math.max(0, ny) * 0.7 + fbm(x * 3, y * 3, z * 3) * 0.3) : C.set('#4c9a3a').lerp(C2.set('#86c94e'), Math.max(0, ny) * 0.7 + fbm(x * 3, y * 3, z * 3) * 0.3));
    world.add(inst(hedgeG, folM, L.beds, b => [b.x, 0.27, b.z, 1, b.a]));
    world.add(inst(solid(rbox(3.5, 0.3, 1.55, 0.1, 2), '#6e4526'), lam({ vertexColors: true }), L.beds, b => [b.x, 0.12, b.z, 1, b.a], false));
    const fl = [], cols = KV ? ['#e8436a', '#ff7fa8', '#d81e4a', '#ffb3c8', '#f25c8a'] : ['#e8343a', '#ffcf3a', '#fff3e6', '#e8343a', '#ff7fae', '#b04ad8'];
    L.beds.forEach((b, i) => { const ca = Math.cos(b.a), sa = Math.sin(b.a); for (let k = 0; k < 34; k++) { const lx = (rnd() - 0.5) * 3.1, lz = (rnd() - 0.5) * 1.2; fl.push({ x: b.x + lx * ca + lz * sa, z: b.z - lx * sa + lz * ca, c: cols[(k + i) % cols.length], s: 0.85 + rnd() * 0.35 }); } });
    const cupG = new THREE.LatheGeometry([[0.001, 0], [0.09, 0.03], [0.12, 0.12], [0.1, 0.22], [0.06, 0.26]].map(([r, y]) => new THREE.Vector2(r, y)), 7).translate(0, 0.38, 0);
    const stemG = solid(mergeGeometries([new THREE.CylinderGeometry(0.018, 0.02, 0.4, 4).translate(0, 0.2, 0), new THREE.SphereGeometry(0.1, 5, 3).scale(0.45, 1.3, 0.2).translate(0.05, 0.14, 0)].map(g => { g.deleteAttribute('uv'); return g.toNonIndexed(); })), '#3f8a35');
    const cups = inst(cupG, lam({ color: '#ffffff', side: THREE.DoubleSide }), fl, f => [f.x, 0.18, f.z, f.s, rnd() * TAU], false); fl.forEach((f, i) => cups.setColorAt(i, C.set(f.c)));
    world.add(cups, inst(stemG, lam({ vertexColors: true }), fl, f => [f.x, 0.18, f.z, f.s, rnd() * TAU], false));
  }

  // علف‌های لرزان و گل‌های ریز چمن
  const tufts = [], daisies = [], free = (x, z) => !L.onPath(x, z, 0.25) && Math.hypot(x, z) > POOL_R + 2.6 && L.beds.every(b => (b.x - x) ** 2 + (b.z - z) ** 2 > 7);
  for (let i = 0; tufts.length < (LOW ? 900 : 2300) * TH.tufts && i < 20000; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (Rr + 2), x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z)) tufts.push({ x, z, s: 0.6 + rnd() * 0.7 }); }
  for (let i = 0; daisies.length < (LOW ? 380 : 950) && i < 20000; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * Rr, x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z)) daisies.push({ x, z, c: rnd() < 0.7 ? TH.daisy[0] : rnd() < 0.5 ? TH.daisy[1] : TH.daisy[2] }); }
  const blades = []; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + rnd(), h = 0.22 + rnd() * 0.16, lx = Math.cos(a) * 0.07, lz = Math.sin(a) * 0.07, px = -Math.sin(a) * 0.06, pz = Math.cos(a) * 0.06; blades.push(lx - px, 0, lz - pz, lx + px, 0, lz + pz, lx * 2.4, h, lz * 2.4); }
  const bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3)); bladeG.computeVertexNormals();
  { const n = bladeG.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }   // نور یکنواخت مثل چمن، بدون سیاهی پشت تیغه
  paint(bladeG, (x, y) => C.set(TH.blade[0]).lerp(C2.set(TH.blade[1]), y / 0.38));
  const bladeM = lam({ vertexColors: true, side: THREE.DoubleSide }), sway = { value: 0 };
  bladeM.onBeforeCompile = sh => { sh.uniforms.uT = sway; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 ip = instanceMatrix[3]; transformed.x += sin(uT * 1.8 + ip.x * 0.35 + ip.z * 0.2) * 0.09 * position.y / 0.5; transformed.z += cos(uT * 1.5 + ip.z * 0.3) * 0.05 * position.y / 0.5;'); };
  tick.push(t => sway.value = t);
  const tm = inst(bladeG, bladeM, tufts, f => [f.x, 0, f.z, f.s, rnd() * TAU], false); tm.receiveShadow = false; world.add(tm);
  const dz = inst(new THREE.CircleGeometry(0.07, 6).rotateX(-Math.PI / 2), lam({ color: '#ffffff' }), daisies, d => [d.x, 0.12 + rnd() * 0.06, d.z, 1, 0], false); daisies.forEach((d, i) => dz.setColorAt(i, C.set(d.c))); world.add(dz);

  // دسته‌گل‌های رنگی روی چمن (گل پنج‌پر + برگ زیرش)
  {
    const heads = [], leaves = [], cen = [], pal = KV ? ['#c25cff', '#ffd23a', '#ff7a2f'] : ['#ff4f7a', '#ffd23a', '#ffffff', '#ff7a2f', '#c25cff', '#ff9ec4'];
    for (let i = 0, c = 0; c < (LOW ? 70 : 150) * TH.flowers && i < 4000; i++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * (Rr - 1.5), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!free(x, z) || L.onPath(x, z, 0.8)) continue; c++;
      const col = pal[c % pal.length], n = 5 + (rnd() * 6 | 0); cen.push({ x, z, k: 0.9 + rnd() * 0.7, ry: rnd() * TAU });
      for (let k = 0; k < n; k++) { const q = rnd() * TAU, d = Math.sqrt(rnd()) * 0.55, fx = x + Math.cos(q) * d, fz = z + Math.sin(q) * d; heads.push({ x: fx, z: fz, c: col, s: 0.8 + rnd() * 0.5 }); leaves.push({ x: fx, z: fz, s: 0.9 + rnd() * 0.5 }); }
    }
    if (E) {   // دسته‌گل‌های واقعی بسته، به‌جای گل‌های ساده
      E.flow.forEach((n, j) => envInst(world, n, cen.filter((c, i) => i % E.flow.length === j), c => [c.x, 0, c.z, c.k * (/Plant/.test(n) ? 0.8 : 1.25), c.ry], { h: 0.6, a2c: A2 }, focus, false));
      const gr = []; for (let i = 0; gr.length < (LOW ? 260 : 700) * TH.tufts && i < 9000; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (Rr - 0.5), x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z) && !L.onPath(x, z, 0.6)) gr.push({ x, z, k: 0.7 + rnd() * 0.8 }); }
      envInst(world, E.grass, gr, g => [g.x, 0, g.z, g.k, rnd() * TAU], { tint: { Grass: E.grassTint }, swap: { Grass: 'none' }, h: 0.5 }, focus, false);
      // سنگ‌ریزه و گیاه کوتاه پراکنده روی زمین (فقط تزئین، مانع نیستند)
      const pick = (n, pad) => { const o = []; for (let i = 0; o.length < n && i < 6000; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (Rr - 0.8), x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z) && !L.onPath(x, z, pad)) o.push({ x, z, k: rnd(), ry: rnd() * TAU }); } return o; };
      const peb = pick(Math.round((LOW ? 70 : 160) * (TH.snow ? 0.35 : 1)), 0.4), pebO = TH.snow ? { ...E.o, tint: { ...E.o.tint, Rock: '#e4eaf2' } } : E.o;
      [1, 2, 4].forEach((j, q) => envInst(world, 'Rock_' + j, peb.filter((p, i) => i % 3 === q), p => [p.x, -0.03, p.z, 0.16 + p.k * 0.22, p.ry, 0.1 + p.k * 0.12], pebO, focus, false));
      const sp = pick(LOW ? 30 : 70, 0.9);
      E.small.forEach((m, j) => envInst(world, m.n, sp.filter((p, i) => i % E.small.length === j), p => [p.x, 0, p.z, m.s * (0.7 + p.k * 0.5), p.ry, m.sy * (0.7 + p.k * 0.5)], { ...E.o, ...m.o, h: m.h }, focus, false));
    } else {
    const petal = []; for (let k = 0; k < 5; k++) { const g = new THREE.SphereGeometry(0.075, 6, 4).scale(1, 0.35, 0.6).translate(0.075, 0, 0).rotateY(k / 5 * TAU); g.deleteAttribute('uv'); petal.push(g.toNonIndexed()); }
    const ctr = new THREE.SphereGeometry(0.045, 6, 4).translate(0, 0.02, 0); ctr.deleteAttribute('uv');
    const headG = mergeGeometries([...petal, ctr.toNonIndexed()]).translate(0, 0.24, 0);
    { const cA = new Float32Array(headG.attributes.position.count * 3); const pc = petal.reduce((t, g) => t + g.attributes.position.count, 0); for (let i = 0; i < headG.attributes.position.count; i++) { const k = i < pc ? 1 : 0; cA.set(k ? [1, 1, 1] : [1.0, 0.75, 0.1], i * 3); } headG.setAttribute('color', new THREE.BufferAttribute(cA, 3)); }
    const hm = inst(headG, lam({ vertexColors: true }), heads, f => [f.x, 0, f.z, f.s, rnd() * TAU], false); heads.forEach((f, i) => hm.setColorAt(i, C.set(f.c))); world.add(hm);
    const leafG = mergeGeometries([0, 1, 2].map(k => { const g = new THREE.SphereGeometry(0.1, 5, 3).scale(1.4, 0.25, 0.55).translate(0.1, 0.06, 0).rotateY(k * 2.1); g.deleteAttribute('uv'); return g.toNonIndexed(); }).concat([(() => { const g = new THREE.CylinderGeometry(0.012, 0.014, 0.24, 4).translate(0, 0.12, 0); g.deleteAttribute('uv'); return g.toNonIndexed(); })()]));
    world.add(inst(solid(leafG, '#2f8f2e'), lam({ vertexColors: true }), leaves, f => [f.x, 0, f.z, f.s, rnd() * TAU], false));
  } }

  // دیوار آجری با سرپوش سنگی و ستون‌های گنبددار، چهار ایوان کاشی‌کاری
  const WT = GT && GT.wall_c ? [(KV ? GT.adobe_c : GT.wall_c).clone(), (KV ? GT.adobe_n : GT.wall_n).clone()] : null;
  const bT = WT ? WT[0] : KV ? adobeTex() : brickTex(); bT.repeat.set(1.5, 0.7);
  if (WT) { WT[1].repeat.set(1.5, 0.7); for (const t of WT) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; } }
  const wallM = lam(WT ? { map: bT, normalMap: WT[1], normalScale: new THREE.Vector2(1.2, 1.2) } : { map: bT }), capM = slam({ color: TH.snow ? '#f7fbff' : '#efe3c6' }), domeM = lam({ color: '#2fb7b0' }), domeTM = lam({ map: domeTex() }), tileM = lam({ map: tileTex(1) });
  const segs = [], pills = [], wn = Math.round(104 * Rr / 36);
  for (let i = 0; i < wn; i++) { const a = i / wn * TAU; if (Math.abs(Math.sin(a * 2)) < 0.25) continue; (i % 6 === 0 ? pills : segs).push({ a }); }
  const wr = Rr + 0.9, onW = (a, f) => [Math.cos(a) * wr, f, Math.sin(a) * wr, 1, -a + Math.PI / 2];
  world.add(inst(rbox(2.3, 1.25, 0.7, 0.06, 2), wallM, segs, o => onW(o.a, 0.62)), inst(rbox(2.4, 0.2, 0.86, 0.08, 2), capM, segs, o => onW(o.a, 1.32)));
  world.add(inst(rbox(0.95, 1.9, 0.95, 0.1, 2), wallM, pills, o => onW(o.a, 0.95)), inst(rbox(0.7, 0.5, 1.0, 0.05, 2).translate(0, 0, 0.0), tileM, pills, o => onW(o.a, 1.25)), inst(domeGeo(0.42, true), domeTM, pills, o => onW(o.a, 1.9)));
  // ایوان: نمای آجری با طاق جناغی، قاب کاشی و دو برج کوچک
  const arch = new THREE.Shape(); arch.moveTo(-3, 0); arch.lineTo(3, 0); arch.lineTo(3, 5.6); arch.lineTo(-3, 5.6); arch.closePath();
  const hole = new THREE.Path(), aw = 1.6, sp = 2.7, ap = 4.3; hole.moveTo(-aw, 0); hole.lineTo(-aw, sp); hole.quadraticCurveTo(-aw, ap - 0.4, 0, ap); hole.quadraticCurveTo(aw, ap - 0.4, aw, sp); hole.lineTo(aw, 0); hole.closePath(); arch.holes.push(hole);
  const facadeG = new THREE.ExtrudeGeometry(arch, { depth: 1.1, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }).translate(0, 0, -0.55);
  { const uv = facadeG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.45, uv.getY(i) * 0.9); }
  const archPts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, s = t < 0.5 ? t * 2 : (1 - t) * 2, sg = t < 0.5 ? -1 : 1; const P = s < 0.55 ? new THREE.Vector3(sg * (aw + 0.2), s / 0.55 * (sp + 0.1), 0) : (() => { const u = (s - 0.55) / 0.45, x0 = sg * (aw + 0.2), y0 = sp + 0.1; return new THREE.Vector3(x0 * (1 - u * u) + 0 * u * u + 2 * (1 - u) * u * x0, y0 * (1 - u) ** 2 + 2 * (1 - u) * u * (ap - 0.2) + u * u * (ap + 0.2), 0); })(); archPts.push(P); }
  const archTrim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 40, 0.16, 6, false);
  const bandG = new THREE.BoxGeometry(6.2, 0.9, 0.3), sideG = new THREE.BoxGeometry(0.9, 4.4, 0.3);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, g = new THREE.Group(); g.position.set(Math.sin(a) * (Rr + 1.3), 0, Math.cos(a) * (Rr + 1.3)); g.rotation.y = a;
    const f = new THREE.Mesh(facadeG, wallM); f.castShadow = f.receiveShadow = true; g.add(f);
    const tr = new THREE.Mesh(archTrim, domeM); tr.position.z = -0.62; g.add(tr);
    const band = new THREE.Mesh(bandG, tileM); band.position.set(0, 5.0, -0.62); g.add(band);
    for (const sx of [-2.35, 2.35]) { const sd = new THREE.Mesh(sideG, tileM); sd.position.set(sx, 2.4, -0.62); g.add(sd); }
    const crown = new THREE.Mesh(rbox(6.5, 0.3, 1.4, 0.1, 2), capM); crown.position.y = 5.75; g.add(crown);
    for (const sx of [-3.6, 3.6]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.75, 6.4, 12), wallM); tw.position.set(sx, 3.2, 0); tw.castShadow = true; g.add(tw);
      const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.7, 12), tileM); tb.position.set(sx, 5.6, 0); g.add(tb);
      const dm = new THREE.Mesh(domeGeo(0.7, true), domeTM); dm.position.set(sx, 6.4, 0); g.add(dm);
    }
    world.add(g);
  }

  // ---------- کوشک‌های گنبددار: سکوی هشت‌گوش، هشت ستون، کمربند کاشی و گنبد فیروزه‌ای ----------
  {
    // سقف کوشک: اگر گروه بازیکن زیرش یا کنارش باشد سقف نرم و نیمه‌شفاف می‌شود (شفافیت واقعی، نه شطرنجی) تا دید بسته نشود
    const ditherM = m => { m.transparent = true; m.onBeforeCompile = sh => {
      stylize(sh); sh.uniforms.uFocus = focus;
      sh.vertexShader = 'varying vec3 vWP; varying vec2 vPC;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vPC = modelMatrix[3].xz;');
      sh.fragmentShader = 'uniform vec3 uFocus; varying vec3 vWP; varying vec2 vPC;\n' + OCCL_FN + sh.fragmentShader.replace('void main() {', `void main() {
      float occA = 0.0;
      { vec2 dp = uFocus.xz - vPC; dp.y += 1.0;
        if (uFocus.z > -900.0) occA = 0.8 * (1.0 - smoothstep(${(PAV_R - 0.4).toFixed(2)}, ${(PAV_R + 0.9).toFixed(2)}, length(dp)));
        ${OCCL_AMT} }`).replace('#include <color_fragment>', '#include <color_fragment>\n      diffuseColor.a *= 1.0 - occA;'); occlVert(sh); }; m.customProgramCacheKey = () => 'roofFade'; return m; };
    const plat = new THREE.ExtrudeGeometry(oct(PAV_R), { depth: 0.24, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }).rotateX(-Math.PI / 2);
    const step = new THREE.ExtrudeGeometry(oct(PAV_R + 0.45), { depth: 0.1, bevelEnabled: false }).rotateX(-Math.PI / 2);
    const colG = mergeGeometries([new THREE.CylinderGeometry(0.13, 0.15, 2.3, 10).translate(0, 1.25, 0), new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10).translate(0, 0.18, 0), new THREE.CylinderGeometry(0.24, 0.16, 0.22, 10).translate(0, 2.45, 0)].map(g => { g.deleteAttribute('uv'); return g.toNonIndexed(); }));
    const beamT = tileTex(1); beamT.repeat.set(6, 1);
    const beam = new THREE.CylinderGeometry(PAV_R - 0.05, PAV_R - 0.05, 0.5, 8, 1, true, Math.PI / 8), beamCap = new THREE.CylinderGeometry(PAV_R + 0.15, PAV_R + 0.15, 0.14, 8, 1, false, Math.PI / 8);
    const domeM2 = ditherM(lam({ map: domeTex() })), beamM = ditherM(lam({ map: beamT, side: THREE.DoubleSide })), capM2 = ditherM(lam({ color: '#efe3c6' })), goldM = ditherM(lam({ color: '#f2c14e', emissive: '#7a4f00' }));
    for (const p of PAVS) {
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z);
      const s0 = new THREE.Mesh(step, slam({ color: '#d9cba8' })); s0.position.y = 0.01; s0.receiveShadow = true; g.add(s0);
      const pl = new THREE.Mesh(plat, stone); pl.position.y = 0.06; pl.receiveShadow = true; g.add(pl);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, c = new THREE.Mesh(colG, stone); c.position.set(Math.cos(a) * (PAV_R - 0.35), 0.1, Math.sin(a) * (PAV_R - 0.35)); c.castShadow = true; g.add(c); }
      const bm = new THREE.Mesh(beam, beamM); bm.position.y = 2.8; g.add(bm);
      const bc = new THREE.Mesh(beamCap, capM2); bc.position.y = 3.1; g.add(bc);
      const dm = new THREE.Mesh(domeGeo(PAV_R - 0.3, true), domeM2); dm.position.y = 3.15; dm.scale.y = 0.62; dm.castShadow = true; g.add(dm);
      const fin = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.16, 0.05], [0.12, 0.25], [0.2, 0.4], [0.05, 0.62], [0.001, 0.9]].map(([r, y]) => new THREE.Vector2(r, y)), 12), goldM); fin.position.y = 3.15 + (PAV_R - 0.3) * 0.98 * 0.62; g.add(fin);
      world.add(g);
    }
  }
  // ---------- فانوس‌ها با هاله‌ی نور گرم ----------
  if (L.lamps.length) {
    world.add(inst(lampGeo(), lam({ vertexColors: true }), L.lamps, l => [l.x, 0, l.z, 1, 0]));
    const glass = inst(new THREE.BoxGeometry(0.26, 0.3, 0.26), new THREE.MeshBasicMaterial({ color: '#ffe7a0' }), L.lamps, l => [l.x, 1.5, l.z, 1, 0.4], false); world.add(glass);
    const gc = document.createElement('canvas'); gc.width = gc.height = 64; const gx = gc.getContext('2d'), gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,150,1)'); gr.addColorStop(0.35, 'rgba(255,200,90,.45)'); gr.addColorStop(1, 'rgba(255,180,60,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64);
    const pg2 = new THREE.BufferGeometry(); pg2.setAttribute('position', new THREE.Float32BufferAttribute(L.lamps.flatMap(l => [l.x, 1.5, l.z]), 3));
    const gm2 = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(gc), size: 1.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75, fog: false });
    world.add(new THREE.Points(pg2, gm2)); tick.push(t => gm2.opacity = 0.62 + Math.sin(t * 3.1) * 0.06 + Math.sin(t * 7.3) * 0.04);
  }
  // ---------- باغ انار ----------
  if (L.poms.length && E) {
    E.pom.forEach((m, j) => envInst(world, m.n, L.poms.filter((p, i) => i % E.pom.length === j), p => [p.x, 0, p.z, m.s * p.k, p.ry, m.sy * p.k], { ...E.o, ...m.o, occl: 1, h: m.h, a2c: A2 }, focus));
    if (E.fruit) {   // انارهای سرخ روی تاج
      // روی پوسته‌ی بیضی دور برگ‌ها، با همان چرخش و اندازه‌ی درخت
      const m = E.pom[0], lb = ENV.parts[m.n].find(q => /Leaves/.test(q.mat)).geo.boundingBox, lc = lb.getCenter(new THREE.Vector3()), ls = lb.getSize(new THREE.Vector3()).multiplyScalar(0.34);
      const fr = []; L.poms.forEach(p => { const cr = Math.cos(p.ry), sr = Math.sin(p.ry), k = m.s * p.k, ky = m.sy * p.k; for (let i = 0; i < 10; i++) { const a = rnd() * TAU, e = (rnd() * 1.3 - 0.75), lx = (lc.x + Math.cos(a) * Math.cos(e) * ls.x) * k, lz = (lc.z + Math.sin(a) * Math.cos(e) * ls.z) * k, ly = (lc.y + Math.sin(e) * ls.y) * ky;
        fr.push({ x: p.x + lx * cr + lz * sr, y: ly, z: p.z - lx * sr + lz * cr, s: (0.9 + rnd() * 0.5) * p.k }); } });
      const fg = paint(smooth(new THREE.IcosahedronGeometry(0.1, 1)), (x, y) => C.set('#b81428').lerp(C2.set('#ff5a48'), Math.max(0, y / 0.1) * 0.6));
      world.add(inst(fg, lam({ vertexColors: true }), fr, f => [f.x, f.y, f.z, f.s, rnd() * TAU], false));
    }
  } else if (L.poms.length) world.add(inst(KV ? palmGeo(2, 3.2) : pomTreeGeo(), folM, L.poms, p => [p.x, 0, p.z, p.k * (KV ? 0.9 : 1), p.ry]));
  // ---------- پروانه‌ها روی گل‌ها: بال‌زدن و پرواز آرام ----------
  if (!LOW && TH.fly && DBG.has('oldamb')) {   // جایش را پروانه‌های ambient.js گرفته‌اند
    const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.16, 0, 0.1, 0.13, 0, -0.08, 0, 0, 0, -0.16, 0, 0.1, -0.13, 0, -0.08], 3)); wing.computeVertexNormals();
    const NB = 26, bf = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NB), pal = ['#ff9a2a', '#ffffff', '#6ec8ff', '#ffd23a', '#ff6fae'], B = [];
    for (let i = 0; i < NB; i++) { const a = rnd() * TAU, r = 8 + rnd() * (Rr - 12); B.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, ph: rnd() * 10, sp: 0.4 + rnd() * 0.4, R: 1.5 + rnd() * 2.5 }); bf.setColorAt(i, C.set(pal[i % pal.length])); }
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sx = new THREE.Vector3(), E = new THREE.Euler();
    bf.frustumCulled = false; bf.userData.lite = 1; world.add(bf);
    tick.push(t => { for (let i = 0; i < NB; i++) { const b = B[i], u = t * b.sp + b.ph, x = b.x + Math.sin(u) * b.R, z = b.z + Math.sin(u * 1.7) * b.R * 0.6, y = 0.7 + Math.sin(u * 3.1) * 0.25 + 0.3; const dx = Math.cos(u) * b.R, dz = Math.cos(u * 1.7) * 1.7 * b.R * 0.6; E.set(0, Math.atan2(dx, dz), 0); Q.setFromEuler(E); const f = Math.abs(Math.sin(t * 16 + b.ph)); Sx.set(0.25 + f * 0.9, 1, 1); M4.compose(V.set(x, y, z), Q, Sx); bf.setMatrixAt(i, M4); } bf.instanceMatrix.needsUpdate = true; });
  }

  // ---------- بارش برف دور دوربین ----------
  if (TH.snow && DBG.has('oldamb')) {   // جایش را برف ambient.js گرفته است
    const NS = LOW ? 260 : 600, sp = new Float32Array(NS * 3), sv = new Float32Array(NS);
    for (let i = 0; i < NS; i++) { sp[i * 3] = (rnd() - 0.5) * 50; sp[i * 3 + 1] = rnd() * 22; sp[i * 3 + 2] = (rnd() - 0.5) * 50; sv[i] = 1.2 + rnd() * 1.3; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const flake = canvasTex(32, (g, S) => { const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); });
    const sm = new THREE.PointsMaterial({ size: 0.34, map: flake, transparent: true, depthWrite: false, opacity: 0.95 }), pts = new THREE.Points(sg, sm); pts.frustumCulled = false; world.add(pts);
    let lt = 0; tick.push(t => {
      const dt = Math.min(0.1, t - lt || 0); lt = t; const fc = world.userData.focus, cx = fc && fc.z > -900 ? fc.x : 0, cz = fc && fc.z > -900 ? fc.z : 0;
      for (let i = 0; i < NS; i++) { let y = sp[i * 3 + 1] - sv[i] * dt; if (y < 0) y += 22; sp[i * 3 + 1] = y; let x = sp[i * 3] + Math.sin(t * 0.7 + i) * 0.4 * dt, z = sp[i * 3 + 2]; if (x - cx > 25) x -= 50; else if (x - cx < -25) x += 50; if (z - cz > 25) z -= 50; else if (z - cz < -25) z += 50; sp[i * 3] = x; sp[i * 3 + 2] = z; }
      sg.attributes.position.needsUpdate = true;
    });
  }
  if (!DBG.has('noamb')) ambient(world, theme in THEMES ? theme : 'bagh', LOW, tick);
  world.userData.tick = (t, px) => { for (const f of tick) f(t, px); };
  // پله‌ی سبک برای گوشی‌های کند: نیمی از چمن و گل‌های ریز، بدون پروانه
  world.userData.lite = () => { GR.forEach(g => { g.instanceCount = g.instanceCount >> 1; }); tm.count = tm.count >> 1; dz.count = dz.count >> 1; world.traverse(o => { if (o.userData.lite === 1) o.visible = false; }); };
}
export { rbox, paint, solid, smooth, fbm };
