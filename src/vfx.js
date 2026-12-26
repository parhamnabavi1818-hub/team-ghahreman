// تیم قهرمان — جلوه‌های نبرد: جرقه‌ی کشیده در راستای حرکت، برق ضربه، حلقه‌ی موج روی زمین، رد نور تیر و گوی جادو، قوس ضربه‌ی شمشیر
// همه با نور افزایشی و شدت بالای ۱ تا پردازش تصویر (درخشش) دورشان هاله بیندازد؛ یک فراخوان رسم برای همه‌ی ذره‌ها
import * as THREE from 'three';

const N = 520;
let mesh, I, scn, hot = 1;
// ذره: 0 جرقه‌ی کشیده، 1 برق گرد، 2 حلقه‌ی زمینی، 3 دود تیره‌ی نرم (افزایشی نیست ولی کم‌رنگ؛ اینجا فقط هاله‌ی رنگی)
let P, V, C, S, L, T, life, dur, grav, drag, grow, alive = 0, cur = 0;

export function initVFX(scene, LOW) {
  scn = scene; hot = LOW ? 0.8 : 1;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  P = new Float32Array(N * 3); V = new Float32Array(N * 3); C = new Float32Array(N * 3); S = new Float32Array(N * 4); L = new Float32Array(N);
  life = new Float32Array(N); dur = new Float32Array(N); grav = new Float32Array(N); drag = new Float32Array(N); grow = new Float32Array(N); T = new Float32Array(N);
  const ia = (a, n) => new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iP', ia(P, 3)); g.setAttribute('iV', ia(V, 3)); g.setAttribute('iC', ia(C, 3)); g.setAttribute('iS', ia(S, 4));
  g.instanceCount = N;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec3 iP, iV, iC; attribute vec4 iS; varying vec2 vQ; varying vec3 vC; varying float vA, vK;
      void main() {
        vQ = position.xy; vC = iC; vA = iS.z; vK = iS.w;
        float sz = iS.x;
        if (vA <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (vK > 1.5 && vK < 2.5) {                              // حلقه‌ی خوابیده روی زمین
          vec3 w = iP + vec3(position.x, 0.0, position.y) * sz;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); return;
        }
        vec4 c = viewMatrix * vec4(iP, 1.0);
        if (vK < 0.5) {                                           // جرقه: کشیده در راستای سرعت روی صفحه
          vec3 dv = (viewMatrix * vec4(iV, 0.0)).xyz; vec2 d = dv.xy; float sp = length(d);
          vec2 ax = sp > 1e-4 ? d / sp : vec2(1.0, 0.0), ay = vec2(-ax.y, ax.x);
          float len = sz + sp * iS.y;
          c.xy += ax * position.x * len * 0.5 - ax * len * 0.35 + ay * position.y * sz * 0.22;
        } else c.xy += position.xy * sz;                          // برق و هاله: رو به دوربین
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vA, vK;
      void main() {
        float a; vec3 col = vC;
        if (vK < 0.5) { float u = vQ.x * 0.5 + 0.5; a = (1.0 - vQ.y * vQ.y) * smoothstep(0.0, 0.6, u) * smoothstep(1.0, 0.85, u); col = mix(vC, vec3(1.0, 0.98, 0.9) * length(vC), smoothstep(0.55, 1.0, u) * (1.0 - abs(vQ.y))); }
        else if (vK < 1.5) { float r = length(vQ); a = exp(-r * r * 5.5) * smoothstep(1.0, 0.7, r); col = mix(vC, vec3(1.0) * max(vC.r, max(vC.g, vC.b)), exp(-r * r * 24.0)); }
        else if (vK < 2.5) { float r = length(vQ); a = smoothstep(0.62, 0.9, r) * smoothstep(1.0, 0.92, r); }
        else { float r = length(vQ); a = exp(-r * r * 3.0) * smoothstep(1.0, 0.6, r) * 0.6; }
        a *= vA; if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
      }`
  });
  // جمع افزایشی: رنگ × آلفا را یک‌جا بیفزا (بی‌آن‌که صحنه تیره شود)
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; m.blendEquation = THREE.AddEquation;
  mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; I = g; scene.add(mesh);
}
const col = new THREE.Color();
// kind: 0 جرقه، 1 برق، 2 حلقه، 3 هاله. inten: شدت نور (۱ = عادی، بالای ۱.۵ درخشش می‌گیرد)
export function vq(kind, x, y, z, vx, vy, vz, c, size, d, inten = 1, o = {}) {
  if (!mesh) return; const i = cur; cur = (cur + 1) % N;
  P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz;
  col.set(c); const k = inten * hot; C[i * 3] = col.r * k; C[i * 3 + 1] = col.g * k; C[i * 3 + 2] = col.b * k;
  S[i * 4] = size; S[i * 4 + 1] = o.stretch ?? 0.07; S[i * 4 + 2] = 1; S[i * 4 + 3] = kind;
  life[i] = 0; dur[i] = d; grav[i] = o.g || 0; drag[i] = o.drag || 0; grow[i] = o.grow || 0; T[i] = o.fadeIn || 0; L[i] = size; alive = N;
}
const R = () => Math.random() - 0.5;
// ضربه: برق گرد + جرقه‌های کشیده که می‌افتند + (ضربه‌ی سنگین) حلقه‌ی موج روی زمین
let LOAD = 0;   // ضربه‌های هم‌زمان: هر چه شلوغ‌تر، برق هر ضربه کوچک‌تر تا قهرمان‌ها زیر نور گم نشوند
export function impact(x, y, z, c = '#ffd890', power = 1, dir) {
  const q = 1 / (1 + LOAD * 0.45); LOAD = Math.min(12, LOAD + 1);
  const n = Math.max(3, Math.round((5 + power * 5) * Math.sqrt(q))), dx = dir ? dir.x : 0, dz = dir ? dir.z : 0;
  vq(1, x, y, z, 0, 0, 0, '#ffffff', (0.4 + power * 0.22) * (0.6 + 0.4 * q), 0.09, 2.2 * q);
  vq(1, x, y, z, 0, 0, 0, c, (0.65 + power * 0.35) * (0.6 + 0.4 * q), 0.18, 1.0 * q, { grow: 1.2 });
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, s = 3 + Math.random() * 5 * (0.6 + power * 0.4);
    vq(0, x, y, z, Math.cos(a) * s + dx * 4, 1.5 + Math.random() * 4.5, Math.sin(a) * s + dz * 4, i % 3 ? c : '#fff4d8', 0.09 + Math.random() * 0.05, 0.22 + Math.random() * 0.22, 2.4, { g: 16, drag: 3, stretch: 0.055 });
  }
  if (power >= 1.4) vq(2, x, 0.08, z, 0, 0, 0, c, 0.5, 0.4, 1.6, { grow: 7 });
}
// رد پشت تیر/گوی جادو؛ هر فریم یکی
export function trail(x, y, z, c, size = 0.32, d = 0.26, inten = 1.6, from) {
  const n = from ? Math.min(6, Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y, z - from.z) / (size * 0.4)))) : 1;
  for (let i = 0; i < n; i++) { const k = (i + 1) / n, px = from ? from.x + (x - from.x) * k : x, py = from ? from.y + (y - from.y) * k : y, pz = from ? from.z + (z - from.z) * k : z;
    vq(1, px, py, pz, R() * 0.3, R() * 0.3 + 0.15, R() * 0.3, c, size, d * (0.75 + k * 0.25), inten / Math.sqrt(n), { grow: -1.6 }); }
}
export function ember(x, y, z, c) { vq(0, x + R() * 0.15, y, z + R() * 0.15, R() * 1.5, 1 + Math.random() * 1.5, R() * 1.5, c, 0.06, 0.4, 2.2, { g: 1.5, drag: 1.5, stretch: 0.05 }); }
// دم مرگ: چند ذره‌ی نور رو به بالا
export function soul(x, z, c = '#e8dcff') { for (let i = 0; i < 9; i++) vq(1, x + R() * 0.7, 0.4 + Math.random() * 0.6, z + R() * 0.7, R() * 0.4, 1.6 + Math.random() * 1.4, R() * 0.4, c, 0.16 + Math.random() * 0.1, 0.9 + Math.random() * 0.5, 1.8, { drag: 0.6, grow: -0.6 }); vq(2, x, 0.07, z, 0, 0, 0, c, 0.4, 0.5, 1.1, { grow: 4 }); }

// ---------- قوس شمشیر: نوار هلالی افزایشی که در ۰٫۲ ثانیه دور می‌زند ----------
const arcG = (() => { const g = new THREE.RingGeometry(0.45, 1.0, 26, 1, 0, Math.PI * 1.15); g.rotateX(-Math.PI / 2); return g; })();
const SL = [];
function slashMat() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uH: { value: 0 }, uC: { value: new THREE.Color() }, uA: { value: 1 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; vec3 p = position; float r = length(p.xz); vU = vec2(atan(-p.z, p.x) / (3.14159 * 1.15), (r - 0.45) / 0.55); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uH, uA; uniform vec3 uC; varying vec2 vU;
      void main(){ float u = vU.x, d0 = uH - u, y = vU.y; if (d0 < -0.05) discard; float d = max(d0, 0.0);
        float tail = exp(-d * 3.2), head = exp(-d * 14.0), inner = mix(0.9, 0.12, tail);
        float band = smoothstep(inner - 0.06, inner + 0.12, y) * smoothstep(1.0, 0.9, y), rim = smoothstep(0.78, 0.96, y) * smoothstep(1.0, 0.965, y);
        float a = band * tail * smoothstep(0.0, 0.1, u) * smoothstep(-0.05, 0.0, d0) * uA;
        vec3 c = uC * (1.0 + rim * 1.6) + vec3(1.0, 0.97, 0.9) * (head * 2.4 + rim * tail * 0.5);
        gl_FragColor = vec4(c * a, a); }` });
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; return m;
}
// x,z مهاجم؛ ang زاویه‌ی رو به هدف؛ r شعاع؛ y ارتفاع دست
export function slash(x, y, z, ang, c = '#ffe6b0', r = 1.1, flip = false, d = 0.24) {
  if (!scn) return;
  let s = SL.find(q => !q.on); if (!s) { if (SL.length >= 10) return; s = { m: new THREE.Mesh(arcG, slashMat()), on: false }; s.m.frustumCulled = false; s.m.renderOrder = 6; SL.push(s); }
  s.on = true; s.t = 0; s.d = d; s.m.visible = true; scn.add(s.m);
  s.m.position.set(x, y, z); s.m.scale.set(r, 1, flip ? -r : r);
  // قوس ۲۰۷ درجه، وسطش رو به هدف (ang = atan2(-dz, dx))؛ کمی کج برای حس ضربه‌ی مورب
  s.m.rotation.set(flip ? 0.3 : -0.3, ang + (flip ? 1 : -1) * Math.PI * 0.575, 0, 'YXZ');
  s.m.material.uniforms.uC.value.set(c).multiplyScalar(hot);
}

export function updateVFX(dt) {
  LOAD = Math.max(0, LOAD - dt * 14);
  for (const s of SL) if (s.on) {
    s.t += dt; const k = s.t / s.d; const U = s.m.material.uniforms;
    U.uH.value = Math.min(1.35, k * 1.35); U.uA.value = k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3);
    if (k >= 1) { s.on = false; s.m.visible = false; scn.remove(s.m); }
  }
  if (!mesh || !alive) return; let any = 0;
  for (let i = 0; i < N; i++) {
    if (S[i * 4 + 2] <= 0) continue; any = 1;
    life[i] += dt; const t = life[i] / dur[i]; if (t >= 1) { S[i * 4 + 2] = 0; continue; }
    const k = Math.max(0, 1 - drag[i] * dt);
    V[i * 3] *= k; V[i * 3 + 2] *= k; V[i * 3 + 1] = V[i * 3 + 1] * k - grav[i] * dt;
    P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
    if (P[i * 3 + 1] < 0.04) { P[i * 3 + 1] = 0.04; V[i * 3 + 1] *= -0.35; V[i * 3] *= 0.6; V[i * 3 + 2] *= 0.6; }
    S[i * 4] = Math.max(0.01, S[i * 4] * (1 + grow[i] * dt));
    S[i * 4 + 2] = T[i] > 0 && t < T[i] ? t / T[i] : t < 0.2 ? 1 : 1 - (t - 0.2) / 0.8;
  }
  if (!any) alive = 0;
  for (const n of ['iP', 'iV', 'iC', 'iS']) I.attributes[n].needsUpdate = true;
}
