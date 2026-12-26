// تیم قهرمان — رد پا روی برف و شن: یک استخر چهارگوش تخت با یک فراخوان رسم؛ هر رد پا فرورفتگی سایه‌دار با لبه‌ی برآمده‌ی روشن دارد و آرام محو می‌شود
import * as THREE from 'three';
import { layout, PAVS, PAV_R, POOL_R } from './layout.js';

let N = 480, mesh, aP, aS, U, cur = 0, on = false, T = 0, dirty = false;
const LOOK = {   // رنگ کف فرورفتگی (ضریب رنگ زمین)، شدت نور لبه‌ها، عمر (ثانیه)
  barf: [[0.66, 0.77, 0.96], 0.62, 10],
  kavir: [[0.68, 0.61, 0.54], 0.7, 7],
};

export function initSteps(scene, LOW) {
  N = LOW ? 180 : 480;
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1);
  g.index = b.index; g.setAttribute('position', b.getAttribute('position')); g.setAttribute('uv', b.getAttribute('uv'));
  aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  aS = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < N; i++) aP.array[i * 4 + 3] = -999;
  g.setAttribute('iP', aP); g.setAttribute('iS', aS); g.instanceCount = N;
  U = { uT: { value: 0 }, uIn: { value: new THREE.Vector3() }, uK: { value: 0.5 }, uL: { value: 8 } };
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,   // ضرب در رنگ زمین: بافت و سایه‌ی زمین زیر رد پا می‌ماند
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute vec4 iP; attribute vec2 iS; uniform float uT; uniform float uL; varying vec2 vU; varying float vA; varying vec2 vL;
      void main(){ float age = uT - iP.w; vA = 1.0 - smoothstep(uL * 0.45, uL, age); if (age < 0.0) vA = 0.0;
        vec2 l = vec2(position.x * 0.66 * iS.y, position.y) * iS.x * 0.66; float c = cos(iP.z), s = sin(iP.z);
        vec3 w = vec3(iP.x + l.x * c + l.y * s, 0.016, iP.y - l.x * s + l.y * c);
        vL = vec2(-0.806 * c - 0.591 * s, -0.806 * s + 0.591 * c); vU = vec2(position.x, position.y); vL.x *= iS.y; gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform vec3 uIn; uniform float uK; varying vec2 vU; varying float vA; varying vec2 vL;
      float D(vec2 p){ p *= 1.18;
        float sole = length((p - vec2(0.03, 0.17)) / vec2(0.34, 0.27)), heel = length((p - vec2(-0.02, -0.28)) / vec2(0.26, 0.18)), arch = length((p - vec2(0.06, -0.08)) / vec2(0.2, 0.26));
        float k = 9.0; return -log(exp(-k * sole) + exp(-k * heel) + exp(-k * arch)) / k - 1.0; }
      float H(vec2 p){ float d = D(p); return -smoothstep(0.1, -0.3, d) + 0.4 * smoothstep(0.34, 0.12, d) * smoothstep(-0.02, 0.12, d); }   // گودی و لبه‌ی برآمده
      void main(){ vec2 l = normalize(vL) * 0.045; float lit = H(vU - l) - H(vU + l), d = D(vU), in0 = smoothstep(0.04, -0.2, d);
        float tread = 1.0 - 0.09 * smoothstep(0.2, 0.8, sin(vU.y * 52.0)) * in0;
        vec3 c = mix(vec3(1.0), uIn, in0) * tread * clamp(1.0 + lit * uK, 0.45, 1.4);
        gl_FragColor = vec4(mix(vec3(1.0), c, vA), 1.0); }`
  });
  mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.visible = false; scene.add(mesh);
}

export function stepsTheme(k) {
  const L = LOOK[k]; on = !!L && !!mesh; if (!mesh) return; mesh.visible = on;
  if (L) { U.uIn.value.set(...L[0]); U.uK.value = L[1]; U.uL.value = L[2]; }
  for (let i = 0; i < N; i++) aP.array[i * 4 + 3] = -999; aP.needsUpdate = true;
}
export const stepsOn = () => on;

// آجرفرش و سنگ رد پا نمی‌گیرد
const hard = (x, z) => layout().onPath(x, z, 0.35) || x * x + z * z < (POOL_R + 2.4) ** 2 || PAVS.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (PAV_R + 1.5) ** 2);

// یک رد پا: جای پا، جهت (همان rotation.y یگان)، اندازه، پای چپ یا راست
export function footstep(x, z, yaw, sc, left) {
  if (!on) return; const s = left ? 1 : -1;
  const ox = Math.cos(yaw) * 0.14 * sc * s, oz = -Math.sin(yaw) * 0.14 * sc * s;
  if (hard(x + ox, z + oz)) return;
  const i = cur; cur = (cur + 1) % N; aP.array.set([x + ox, z + oz, yaw + (Math.random() - 0.5) * 0.12, T], i * 4); aS.array.set([sc, s], i * 2); dirty = true;
}

export function updateSteps(dt) {
  if (!on) return; T += dt; U.uT.value = T; if (dirty) { aP.needsUpdate = true; aS.needsUpdate = true; dirty = false; }
}
