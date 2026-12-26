// پردازش تصویر پس از رندر: درخشش نورها، تاری ملایم دورِ صحنه (حس عمق مثل عکس مینیاتوری)، رنگ‌پردازی گرم/سرد، کنتراست و تیرگی گوشه‌ها
// هزینه: یک رندر کامل در بافت + سه گذر کوچک (یک‌چهارم) + یک گذر نهایی
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function makePost(renderer, LOW) {
  const ext = renderer.extensions;
  const hdr = renderer.capabilities.isWebGL2 && (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'));
  const TYPE = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const maxS = renderer.capabilities.maxSamples || 0;
  const main = new THREE.WebGLRenderTarget(4, 4, { type: TYPE, samples: LOW ? 0 : Math.min(/Android|iPhone|iPad/i.test(navigator.userAgent) ? 2 : 4, maxS), depthBuffer: true });
  // سایه‌ی ابرهای گذرا: از عمق صحنه جای هر پیکسل در جهان پیدا می‌شود و نقشه‌ی ابر روی زمین و همه‌چیز می‌لغزد
  const CLOUD = !LOW && renderer.capabilities.isWebGL2;
  if (CLOUD) { main.depthTexture = new THREE.DepthTexture(4, 4); main.depthTexture.type = THREE.UnsignedIntType; }
  const cloudTex = (() => { const N = 128, d = new Uint8Array(N * N * 4), G = [];
    // نویز مقدار تکرارشونده با چند لایه
    const lat = (k, i, j) => { const n = Math.sin((i % k) * 127.1 + (j % k) * 311.7 + k * 17.3) * 43758.5453; return n - Math.floor(n); };
    const vn = (k, x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const a = lat(k, i, j), b = lat(k, i + 1, j), c = lat(k, i, j + 1), e = lat(k, i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let n = 0, w = 0.5, t = 0; for (const k of [4, 8, 16, 32]) { n += vn(k, x / N * k, y / N * k) * w; t += w; w *= 0.5; } n /= t; const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = Math.round(n * 255); d[o + 3] = 255; }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: TYPE, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const qa = mk(), qb = mk();
  // سایه‌ی تماس (AO): نیم‌اندازه، فقط از عمق؛ جاهای تنگ (پای قهرمان، پای دیوار و درخت، کنج‌ها) نرم تیره می‌شوند
  const qao = CLOUD ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }) : null;
  const aoM = CLOUD ? new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false,
    uniforms: { tDepth: { value: main.depthTexture }, uInvP: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() } },
    fragmentShader: `uniform sampler2D tDepth; uniform mat4 uInvP, uP; uniform vec2 uRes; varying vec2 vUv;
      vec3 vpos(vec2 uv) { float z = texture2D(tDepth, uv).r; vec4 v = uInvP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
      void main() {
        float z0 = texture2D(tDepth, vUv).r; if (z0 >= 1.0) { gl_FragColor = vec4(1.0); return; }
        vec3 P = vpos(vUv), N = normalize(cross(dFdx(P), dFdy(P)));
        float R = 0.85, rp = R * uP[1][1] * 0.5 / -P.z, ao = 0.0;
        float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
        for (int i = 0; i < 10; i++) { float f = (float(i) + 0.5) / 10.0, a = a0 + float(i) * 2.39996;
          vec2 o = vec2(cos(a), sin(a)) * rp * sqrt(f) * vec2(uRes.y / uRes.x, 1.0);
          vec3 v = vpos(vUv + o) - P; float d2 = dot(v, v);
          ao += max(0.0, dot(v, N) - 0.03 * -P.z * 0.02) / (d2 + 0.02) * smoothstep(R * R * 2.2, R * R * 0.5, d2); }
        ao = clamp(1.0 - ao / 10.0 * 0.95, 0.0, 1.0);
        gl_FragColor = vec4(vec3(ao), 1.0); }` }) : null;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); sc.add(quad); quad.frustumCulled = false;

  const down = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } },
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
      void main() { vec4 s = texture2D(tSrc, vUv + uPx * vec2(-1.0, -1.0)) + texture2D(tSrc, vUv + uPx * vec2(1.0, -1.0)) + texture2D(tSrc, vUv + uPx * vec2(-1.0, 1.0)) + texture2D(tSrc, vUv + uPx * vec2(1.0, 1.0));
        gl_FragColor = vec4(min(s.rgb * 0.25, vec3(12.0)), 1.0); }` });
  const blur = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } },
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
      void main() { vec3 c = texture2D(tSrc, vUv).rgb * 0.227;
        c += (texture2D(tSrc, vUv + uDir * 1.385).rgb + texture2D(tSrc, vUv - uDir * 1.385).rgb) * 0.316;
        c += (texture2D(tSrc, vUv + uDir * 3.231).rgb + texture2D(tSrc, vUv - uDir * 3.231).rgb) * 0.070;
        gl_FragColor = vec4(c, 1.0); }` });
  const U = { tScene: { value: main.texture }, tBlur: { value: qa.texture }, uAsp: { value: 1 }, uTilt: { value: 1 }, uBloom: { value: 1 }, uPor: { value: 0 }, uWarm: { value: 1 }, uSat: { value: 1.12 }, uTexel: { value: new THREE.Vector2() }, uSharp: { value: 0.3 }, uExp: { value: 1.12 },
    tDepth: { value: CLOUD ? main.depthTexture : null }, tAO: { value: qao ? qao.texture : null }, uAO: { value: 0 }, uAOpx: { value: new THREE.Vector2() }, tCloud: { value: cloudTex }, uInvVP: { value: new THREE.Matrix4() }, uCl: { value: 0 }, uCT: { value: 0 } };
  const comp = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: U, toneMapped: true,
    fragmentShader: `uniform sampler2D tScene, tBlur, tDepth, tCloud, tAO; uniform mat4 uInvVP; uniform vec2 uAOpx, uTexel; uniform float uSharp, uExp, uAsp, uTilt, uBloom, uPor, uWarm, uSat, uCl, uCT, uAO; varying vec2 vUv;
      float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      void main() {
        vec3 c = texture2D(tScene, vUv).rgb, b = texture2D(tBlur, vUv).rgb;
        // تیزکردن: لبه‌ها حتی وقتی وضوح پایین‌تر است تمیز می‌مانند (مهارشده تا هاله ندهد)
        if (uSharp > 0.0) { vec3 n1 = texture2D(tScene, vUv + vec2(uTexel.x, 0.0)).rgb, n2 = texture2D(tScene, vUv - vec2(uTexel.x, 0.0)).rgb, n3 = texture2D(tScene, vUv + vec2(0.0, uTexel.y)).rgb, n4 = texture2D(tScene, vUv - vec2(0.0, uTexel.y)).rgb;
          vec3 lo = min(c, min(min(n1, n2), min(n3, n4))), hi = max(c, max(max(n1, n2), max(n3, n4)));
          c = clamp(c + (c - (n1 + n2 + n3 + n4) * 0.25) * uSharp, lo, hi); }
        if (uAO > 0.0) { float o = (texture2D(tAO, vUv + uAOpx * vec2(-1.0, -1.0)).r + texture2D(tAO, vUv + uAOpx * vec2(1.0, -1.0)).r + texture2D(tAO, vUv + uAOpx * vec2(-1.0, 1.0)).r + texture2D(tAO, vUv + uAOpx * vec2(1.0, 1.0)).r) * 0.25;
          c *= mix(1.0, o, uAO); }
        // سایه‌ی ابر: دو لایه‌ی نقشه با سرعت‌های متفاوت، فقط جایی که چیزی رسم شده
        if (uCl > 0.0) { float z = texture2D(tDepth, vUv).r;
          if (z < 1.0) { vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); w.xyz /= w.w;
            vec2 p = w.xz + w.y * vec2(0.45, 0.3);
            float n = texture2D(tCloud, p / 46.0 + vec2(uCT * 0.0105, uCT * 0.0042)).r * 0.65 + texture2D(tCloud, p / 19.0 + vec2(uCT * 0.017, -uCT * 0.006)).r * 0.35;
            float sh = smoothstep(0.47, 0.6, n) * uCl;
            vec3 m = mix(vec3(1.0), vec3(0.78, 0.83, 0.93), sh); c *= m; b *= m; } }
        // عمق میدان مینیاتوری: بالای صفحه (دور) و کمی پایین (خیلی نزدیک) نرم می‌شود
        float far = smoothstep(0.84, 1.04, vUv.y);
        c = mix(c, b, far * 0.6 * uTilt);
        // درخشش: فقط بخش‌های خیلی روشن (طلا، جرقه، آب، نور فانوس)
        float bl = luma(b); c += b * (smoothstep(1.35, 3.2, bl) * 0.55 * uBloom);
        // رنگ‌پردازی خطی: کمی سیرتر، سایه‌ها رو به آبی و روشن‌ها رو به گرم
        float l = luma(c); c = mix(vec3(l), c, uSat);
        c *= mix(vec3(1.0), mix(vec3(0.94, 0.98, 1.08), vec3(1.03, 1.0, 0.96), smoothstep(0.05, 0.9, l)), uWarm) * uExp;
        gl_FragColor = vec4(max(c, 0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // کنتراست نرم S و تیرگی گوشه‌ها (در فضای نمایش)
        vec3 o = clamp(gl_FragColor.rgb, 0.0, 1.0); o = mix(o, o * o * (3.0 - 2.0 * o), 0.14);
        vec2 q = (vUv - 0.5) * vec2(uAsp > 1.0 ? 1.0 : uAsp, uAsp > 1.0 ? 1.0 / uAsp : 1.0) * 2.0;
        o *= mix(1.0, 0.9, smoothstep(0.7, 1.5, length(q)));
        gl_FragColor = vec4(o, 1.0);
      }` });

  const sz = new THREE.Vector2();
  function setSize() {
    renderer.getDrawingBufferSize(sz); const W = Math.max(4, sz.x | 0), H = Math.max(4, sz.y | 0);
    main.setSize(W, H); if (qao) { const w2 = Math.max(4, (W / 2) | 0), h2 = Math.max(4, (H / 2) | 0); qao.setSize(w2, h2); aoM.uniforms.uRes.value.set(w2, h2); U.uAOpx.value.set(0.75 / w2, 0.75 / h2); } const w4 = Math.max(4, (W / 4) | 0), h4 = Math.max(4, (H / 4) | 0); qa.setSize(w4, h4); qb.setSize(w4, h4);
    down.uniforms.uPx.value.set(1 / W, 1 / H); U.uTexel.value.set(1 / W, 1 / H); U.uAsp.value = W / H; U.uPor.value = W < H ? 1 : 0;
  }
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(sc, cam); }
  const P = {
    on: true, lite: false, clouds: 1, ao: 1, setSize, U,
    render(scene, camera) {
      if (!P.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      if (sz.x !== renderer.domElement.width || sz.y !== renderer.domElement.height) setSize();
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      U.uCl.value = CLOUD ? P.clouds : 0; U.uAO.value = qao && !P.lite ? P.ao : 0;
      if (U.uAO.value > 0) { aoM.uniforms.uInvP.value.copy(camera.projectionMatrixInverse); aoM.uniforms.uP.value.copy(camera.projectionMatrix); pass(aoM, qao); }
      if (U.uCl.value > 0) { U.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); U.uCT.value = (performance.now() / 1000) % 10000; }
      // حالت سبک (گوشی ضعیف): فقط رنگ‌پردازی، بی‌درخشش و بی‌تاری
      U.uTilt.value = U.uBloom.value = P.lite ? 0 : 1;
      if (!P.lite) {
        down.uniforms.tSrc.value = main.texture; pass(down, qa);
        blur.uniforms.tSrc.value = qa.texture; blur.uniforms.uDir.value.set(1 / qa.width, 0); pass(blur, qb);
        blur.uniforms.tSrc.value = qb.texture; blur.uniforms.uDir.value.set(0, 1 / qa.height); pass(blur, qa);
      }
      pass(comp, null);
    },
  };
  setSize();
  return P;
}
