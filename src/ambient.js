// تیم قهرمان — زندگی هوا: برف در دماوند، گرد و شن روان در کویر، گرده و گلبرگ و پروانه در باغ
// همه در جعبه‌ای دور دوربین که با پیچش (mod) جابه‌جا می‌شود؛ حرکت کامل در سایه‌زن، بی‌هزینه‌ی پردازنده
import * as THREE from 'three';

const WRAP = `uniform float uT; uniform vec2 uC; uniform vec3 uB;
vec3 wrapP(vec3 p) { vec2 o = uC - uB.xz * 0.5; p.xz = mod(p.xz - o, uB.xz) + o; return p; }`;

function rng(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// ذره‌های نقطه‌ای: k = 0 برف، 1 گرد معلق، 2 موج شن نزدیک زمین، 3 گرده‌ی درخشان
function motes(n, k, B, col, size, U, seed) {
  const r = rng(seed), g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), A = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { P[i * 3] = r() * B.x; P[i * 3 + 1] = r(); P[i * 3 + 2] = r() * B.z; A[i * 4] = r(); A[i * 4 + 1] = r(); A[i * 4 + 2] = r(); A[i * 4 + 3] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.BufferAttribute(A, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { ...U, uB: { value: B }, uCol: { value: new THREE.Color(col) }, uSz: { value: size } },
    vertexShader: WRAP + `
      uniform float uPx, uSz; attribute vec4 aR; varying float vA; varying vec2 vTw;
      void main() {
        vec3 p = position; float t = uT, ph = aR.x * 6.283, H = uB.y, a = 1.0;
        ${k === 0 ? `float sp = 0.9 + aR.y * 0.9; p.y = H - mod(p.y * H + t * sp, H); p.x += t * (0.55 + aR.z * 0.4) + sin(t * (0.6 + aR.w) + ph) * 0.7; p.z += t * 0.18 + cos(t * 0.8 + ph) * 0.5;
                       a = smoothstep(0.0, 0.6, p.y) * smoothstep(H, H - 2.0, p.y);`
        : k === 1 ? `p.y = 0.2 + p.y * H * (0.35 + aR.w * 0.65) + sin(t * 0.5 + ph) * 0.4; p.x += t * (1.1 + aR.y * 0.9); p.z += sin(t * 0.3 + ph) * 1.2 + t * 0.25;
                       a = 0.5 + 0.5 * sin(t * (0.8 + aR.z) + ph);`
        : k === 2 ? `p.y = 0.08 + p.y * 0.55; float L = 22.0, s = mod(t * (3.2 + aR.y * 2.0) + aR.z * L, L); p.x += s; p.z += sin(s * 0.4 + ph) * 0.6;
                       a = smoothstep(0.0, 4.0, s) * smoothstep(L, L - 6.0, s) * (0.5 + aR.w * 0.5);`
        : `p.y = 0.3 + p.y * 3.2 + sin(t * 0.7 + ph) * 0.35; p.x += sin(t * 0.21 + ph) * 1.4 + t * 0.2; p.z += cos(t * 0.17 + ph * 1.3) * 1.4;
                       a = pow(0.5 + 0.5 * sin(t * (1.5 + aR.z * 2.0) + ph * 3.0), 3.0);`}
        p = wrapP(p);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z;
        vA = a * smoothstep(2.5, 6.0, d); vTw = aR.zw;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = vA > 0.003 ? min(64.0, uPx * uSz * (0.6 + aR.w * 0.8) / d) : 0.0;
      }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; varying vec2 vTw;
      void main() { vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0;
        float a = ${k === 2 ? 'exp(-r * r * 3.0) * 0.34' : k === 3 ? 'exp(-r * r * 9.0) + max(0.0, 1.0 - abs(q.x * q.y) * 80.0) * smoothstep(1.0, 0.0, r) * 0.5' : 'smoothstep(1.0, 0.35, r)'};
        a *= vA; if (a < 0.01) discard;
        gl_FragColor = vec4(uCol * ${k === 3 ? '2.2' : '1.0'}, a${k === 1 ? ' * 0.55' : ''}); }`
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4; return pts;
}

// گلبرگ‌های چرخان (k = 0) و پروانه‌ها (k = 1): چهارگوش‌های نمونه‌ای
function flutter(n, k, B, cols, U, seed) {
  const r = rng(seed), g = new THREE.InstancedBufferGeometry();
  // پروانه: دو بال با لولا روی x = 0؛ گلبرگ: یک چهارگوش
  const pos = k ? [-1, 0, -0.7, 0, 0, -0.7, 0, 0, 0.7, -1, 0, 0.7, 1, 0, -0.7, 0, 0, -0.7, 0, 0, 0.7, 1, 0, 0.7] : [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
  const uv = k ? [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1] : [0, 0, 1, 0, 1, 1, 0, 1];
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(k ? [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6] : [0, 1, 2, 0, 2, 3]);
  const S = new Float32Array(n * 3), R = new Float32Array(n * 4), C = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) { S[i * 3] = r() * B.x; S[i * 3 + 1] = r(); S[i * 3 + 2] = r() * B.z; for (let j = 0; j < 4; j++) R[i * 4 + j] = r(); c.set(cols[Math.floor(r() * cols.length)]); C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; }
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 3)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(R, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 3));
  g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false, transparent: !k, depthWrite: !!k,
    uniforms: { ...U, uB: { value: B } },
    vertexShader: WRAP + `
      attribute vec3 aS, aC; attribute vec4 aR; varying vec2 vUv; varying vec3 vCol; varying float vSh, vA;
      mat3 rotA(vec3 a, float t) { a = normalize(a); float c = cos(t), s = sin(t), o = 1.0 - c; return mat3(c + a.x*a.x*o, a.y*a.x*o + a.z*s, a.z*a.x*o - a.y*s, a.x*a.y*o - a.z*s, c + a.y*a.y*o, a.z*a.y*o + a.x*s, a.x*a.z*o + a.y*s, a.y*a.z*o - a.x*s, c + a.z*a.z*o); }
      void main() {
        float t = uT, ph = aR.x * 6.283, H = uB.y; vUv = uv; vCol = aC; vA = 1.0;
        vec3 q = position, p = aS;
        ${k ? `
        // پروانه: مسیر پیچان آرام، بال زدن تند، رو به جهت حرکت
        float w = t * (0.35 + aR.y * 0.3) + ph;
        p += vec3(sin(w) * 3.0 + sin(w * 2.3) * 0.8, 0.0, cos(w * 0.8) * 3.0 + t * 0.15);
        p.y = 0.55 + aR.z * 1.3 + sin(t * 1.7 + ph) * 0.3 + sin(t * 4.1 + ph) * 0.08;
        vec2 v = vec2(cos(w) * 3.0 + cos(w * 2.3) * 1.84, -sin(w * 0.8) * 2.4); float hd = atan(v.x, v.y);
        float fl = sin(t * (13.0 + aR.w * 5.0) + ph) * 0.95 + 0.25, sg = sign(q.x + 1e-4);
        q = vec3(q.x * cos(fl), abs(q.x) * sin(fl), q.z); q.x *= 1.0; q *= 0.19 + aR.w * 0.06;
        float ch = cos(hd), sh = sin(hd); q = vec3(q.x * ch + q.z * sh, q.y, -q.x * sh + q.z * ch);
        vSh = 0.75 + 0.25 * sin(fl);` : `
        // گلبرگ: افتادن آرام با چرخش و تاب خوردن
        float sp = 0.35 + aR.y * 0.35; p.y = H - mod(p.y * H + t * sp, H);
        p.x += t * (0.5 + aR.z * 0.3) + sin(t * 0.9 + ph) * 0.8; p.z += cos(t * 0.7 + ph) * 0.6;
        q.x *= 0.6; q *= 0.07 + aR.w * 0.035; q = rotA(vec3(aR.z - 0.5, 0.6, aR.w - 0.5), t * (1.5 + aR.y * 2.5) + ph) * q;
        vSh = 0.8; vA = smoothstep(0.0, 0.4, p.y) * smoothstep(H, H - 1.5, p.y);`}
        p = wrapP(p);
        vec4 mv = modelViewMatrix * vec4(p + q, 1.0); vA *= smoothstep(2.0, 5.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; varying float vSh, vA;
      void main() { vec2 u = vUv;
        ${k ? `// بال: دو لوب (بالایی بزرگ، پایینی کوچک)، حاشیه‌ی تیره و خال روشن
        float x = 1.0 - u.x, y = u.y - 0.5; float up = length(vec2(x * 0.74, (y - 0.1) * 1.75)), lo = length(vec2(x * 1.05, (y + 0.22) * 2.3));
        float m = min(up, lo); if (m > 0.62 || x < 0.02) discard;
        vec3 c = mix(vCol, vec3(0.08, 0.05, 0.04), smoothstep(0.42, 0.56, m));
        c = mix(c, vec3(1.0, 0.97, 0.9), smoothstep(0.08, 0.0, length(vec2(x - 0.62, y - 0.16))));
        c = mix(c, vec3(0.1, 0.07, 0.05), smoothstep(0.12, 0.04, x));
        gl_FragColor = vec4(c * vSh, 1.0);` : `
        vec2 d = u - 0.5; float r = length(vec2(d.x, d.y * (1.0 + (u.y) * 0.4)));
        float a = smoothstep(0.5, 0.42, r) * vA; if (a < 0.02) discard;
        gl_FragColor = vec4(mix(vCol, vec3(1.0), 0.25 * (1.0 - r * 2.0)) * vSh, a);`}
      }`
  });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 3; return me;
}

export function ambient(world, theme, LOW, tick) {
  const U = { uT: { value: 0 }, uC: { value: new THREE.Vector2() }, uPx: { value: 1 } }, f = LOW ? 0.35 : 1, list = [];
  const B = new THREE.Vector3(44, 14, 44), Bl = new THREE.Vector3(44, 6, 44);
  if (theme === 'barf') {
    list.push(motes(Math.round(2600 * f), 0, B, '#ffffff', 0.17, U, 11));
  } else if (theme === 'kavir') {
    list.push(motes(Math.round(1000 * f), 1, Bl, '#fbe8c4', 0.06, U, 12));
    if (!LOW) list.push(motes(320, 2, Bl, '#f6dcaa', 2.0, U, 13));
    list.push(flutter(LOW ? 3 : 7, 1, B, ['#f4c430', '#f6f2e8', '#e2803a'], U, 17));
  } else {
    list.push(motes(Math.round(260 * f), 3, Bl, '#fff3c0', 0.07, U, 14));
    list.push(flutter(Math.round(140 * f), 0, new THREE.Vector3(44, 7, 44), ['#f7c9d8', '#fbe3ea', '#ffffff', '#f2b3c8'], U, 15));
    list.push(flutter(LOW ? 6 : 16, 1, B, ['#f28a2a', '#f4c430', '#5aa8f0', '#f6f2e8', '#e2563a'], U, 16));
  }
  for (const o of list) { o.raycast = () => {}; world.add(o); }
  tick.push((t, px) => { U.uT.value = t % 3600; if (px) U.uPx.value = px; });
  world.userData.ambC = U.uC.value;
}
