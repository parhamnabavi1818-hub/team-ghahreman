// تیم قهرمان — ذره‌ها: یک استخر ذره با یک فراخوان رسم (برق ستاره، گرد و خاک، دود، جرقه‌ی ضربه، باران سکه)
import * as THREE from 'three';

const N = 700;
let pts, geo, P, V, Cl, Sz, Al, Kd, life, max, grow, grav, drag, alive = 0, cursor = 0;

export function initFX(scene) {
  geo = new THREE.BufferGeometry();
  P = new Float32Array(N * 3); V = new Float32Array(N * 3); Cl = new Float32Array(N * 3); Sz = new Float32Array(N); Al = new Float32Array(N); Kd = new Float32Array(N);
  life = new Float32Array(N); max = new Float32Array(N); grow = new Float32Array(N); grav = new Float32Array(N); drag = new Float32Array(N);
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(Cl, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(Sz, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(Al, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aKind', new THREE.BufferAttribute(Kd, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 } }, transparent: true, depthWrite: false, vertexColors: true,
    vertexShader: `attribute float aSize; attribute float aAlpha; attribute float aKind; uniform float uPx; varying vec3 vC; varying float vA; varying float vK;
      void main(){ vC = color; vA = aAlpha; vK = aKind; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aAlpha > 0.0 ? uPx * aSize / -mv.z : 0.0; }`,
    fragmentShader: `varying vec3 vC; varying float vA; varying float vK;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d), a;
        if (vK < 0.5) a = smoothstep(0.5, 0.15, r);                                        // نرم (گرد و خاک، دود)
        else if (vK < 1.5) { float s = max(1.0 - abs(d.x * d.y) * 60.0, 0.0) * smoothstep(0.5, 0.0, r); a = max(s, smoothstep(0.18, 0.0, r)); }   // ستاره‌ی چهارپر
        else a = smoothstep(0.5, 0.42, r) * (0.75 + 0.25 * smoothstep(0.0, 0.4, r));       // قرص سکه/جرقه
        if (a < 0.01) discard; gl_FragColor = vec4(vC, a * vA); }`
  });
  pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
}
const col = new THREE.Color();
function spawn(x, y, z, vx, vy, vz, c, size, dur, kind, g = 0, gr = 0, dr = 0) {
  const i = cursor; cursor = (cursor + 1) % N;
  P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz;
  col.set(c); Cl[i * 3] = col.r; Cl[i * 3 + 1] = col.g; Cl[i * 3 + 2] = col.b;
  Sz[i] = size; Kd[i] = kind; life[i] = 0; max[i] = dur; grow[i] = gr; grav[i] = g; drag[i] = dr; Al[i] = 1; alive = N;
}
const R = () => Math.random() - 0.5;
// جرقه‌ی ضربه: چند ستاره‌ی کوچک پراکنده
export function hitSpark(x, y, z, c = '#fff2b0') { for (let i = 0; i < 6; i++) spawn(x, y, z, R() * 5, Math.random() * 3, R() * 5, c, 0.22 + Math.random() * 0.12, 0.28, 1, 6, -0.2, 4); spawn(x, y, z, 0, 0, 0, '#ffffff', 0.9, 0.12, 0, 0, 3); }
// گرد و خاک پشت پا
let DC = '#efe2c8', DS = 1;
export function dustTint(c, s = 1) { DC = c; DS = s; }   // رنگ گرد پا هم‌رنگ زمین نقشه
export function dust(x, z) { spawn(x + R() * 0.3, 0.12, z + R() * 0.3, R() * 0.6, 0.5 + Math.random() * 0.4, R() * 0.6, DC, 0.32 * DS, 0.55, 0, 0, 1.1, 2); }
// دود مرگ
export function poof(x, y, z) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; spawn(x, y + Math.random() * 0.6, z, Math.cos(a) * 2.2, 0.8 + Math.random(), Math.sin(a) * 2.2, i % 3 ? '#f2ecf8' : '#cfc3dc', 0.6, 0.6, 0, -1, 1.2, 4); } }
// برق ستاره‌ها (صندوقچه، زرین شدن، گوهر)
export function burst(x, y, z, c = '#ffe08a', n = 26, sp = 5) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); spawn(x, y, z, Math.cos(a) * sp * u, 2 + Math.random() * sp, Math.sin(a) * sp * u, i % 4 ? c : '#ffffff', 0.25 + Math.random() * 0.2, 0.7 + Math.random() * 0.4, 1, 9, -0.25, 1.5); } }
// سکه‌های پرتاب‌شده از صندوقچه
export function coinFountain(x, z) { for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28; spawn(x, 0.9, z, Math.cos(a) * 2, 6 + Math.random() * 3, Math.sin(a) * 2, i % 2 ? '#ffc63a' : '#ffdd6e', 0.3, 0.9, 2, 16, 0, 0.5); } }
// ستون نور در زرین شدن
export function pillar(x, z, c = '#ffe08a') { for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, r = 0.5 + Math.random() * 0.4; spawn(x + Math.cos(a) * r, Math.random() * 0.4, z + Math.sin(a) * r, 0, 4 + Math.random() * 4, 0, i % 3 ? c : '#ffffff', 0.3, 0.8, 1, -2, -0.2, 0.5); } }

export function updateFX(dt, px) {
  if (!pts) return; pts.material.uniforms.uPx.value = px;
  if (!alive) return; let any = 0;
  for (let i = 0; i < N; i++) {
    if (Al[i] <= 0) continue; any = 1;
    life[i] += dt; const t = life[i] / max[i]; if (t >= 1) { Al[i] = 0; continue; }
    const k = Math.max(0, 1 - drag[i] * dt);
    V[i * 3] *= k; V[i * 3 + 2] *= k; V[i * 3 + 1] = V[i * 3 + 1] * k - grav[i] * dt;
    P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
    if (P[i * 3 + 1] < 0.05) { P[i * 3 + 1] = 0.05; V[i * 3 + 1] *= -0.3; }
    Sz[i] = Math.max(0.02, Sz[i] * (1 + grow[i] * dt)); Al[i] = t < 0.15 ? 1 : 1 - (t - 0.15) / 0.85;
  }
  if (!any) alive = 0;
  for (const k of ['position', 'color', 'aSize', 'aAlpha', 'aKind']) geo.attributes[k].needsUpdate = true;
}
