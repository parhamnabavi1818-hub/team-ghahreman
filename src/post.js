// پردازش تصویر پس از رندر: درخشش نورها، تاری ملایم دورِ صحنه (حس عمق مثل عکس مینیاتوری)، رنگ‌پردازی گرم/سرد، کنتراست و تیرگی گوشه‌ها
// هزینه: یک رندر کامل در بافت + سه گذر کوچک (یک‌چهارم) + یک گذر نهایی
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function makePost(renderer, LOW) {
  const ext = renderer.extensions;
  const hdr = renderer.capabilities.isWebGL2 && (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'));
  const TYPE = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const maxS = renderer.capabilities.maxSamples || 0;
  const main = new THREE.WebGLRenderTarget(4, 4, { type: TYPE, samples: LOW ? 0 : Math.min(4, maxS), depthBuffer: true });
  const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: TYPE, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const qa = mk(), qb = mk();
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
  const U = { tScene: { value: main.texture }, tBlur: { value: qa.texture }, uAsp: { value: 1 }, uTilt: { value: 1 }, uBloom: { value: 1 }, uPor: { value: 0 }, uWarm: { value: 1 }, uSat: { value: 1.12 } };
  const comp = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: U, toneMapped: true,
    fragmentShader: `uniform sampler2D tScene, tBlur; uniform float uAsp, uTilt, uBloom, uPor, uWarm, uSat; varying vec2 vUv;
      float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      void main() {
        vec3 c = texture2D(tScene, vUv).rgb, b = texture2D(tBlur, vUv).rgb;
        // عمق میدان مینیاتوری: بالای صفحه (دور) و کمی پایین (خیلی نزدیک) نرم می‌شود
        float far = smoothstep(uPor > 0.5 ? 0.72 : 0.66, 1.0, vUv.y), near = smoothstep(0.1, 0.0, vUv.y);
        c = mix(c, b, clamp(far * 0.9 + near * 0.45, 0.0, 1.0) * uTilt);
        // درخشش: فقط بخش‌های خیلی روشن (طلا، جرقه، آب، نور فانوس)
        float bl = luma(b); c += b * (smoothstep(1.35, 3.2, bl) * 0.55 * uBloom);
        // رنگ‌پردازی خطی: کمی سیرتر، سایه‌ها رو به آبی و روشن‌ها رو به گرم
        float l = luma(c); c = mix(vec3(l), c, uSat);
        c *= mix(vec3(1.0), mix(vec3(0.94, 0.98, 1.08), vec3(1.04, 1.0, 0.94), smoothstep(0.05, 0.9, l)), uWarm);
        gl_FragColor = vec4(max(c, 0.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // کنتراست نرم S و تیرگی گوشه‌ها (در فضای نمایش)
        vec3 o = clamp(gl_FragColor.rgb, 0.0, 1.0); o = mix(o, o * o * (3.0 - 2.0 * o), 0.22);
        vec2 q = (vUv - 0.5) * vec2(uAsp > 1.0 ? 1.0 : uAsp, uAsp > 1.0 ? 1.0 / uAsp : 1.0) * 2.0;
        o *= mix(1.0, 0.74, smoothstep(0.55, 1.45, length(q)));
        gl_FragColor = vec4(o, 1.0);
      }` });

  const sz = new THREE.Vector2();
  function setSize() {
    renderer.getDrawingBufferSize(sz); const W = Math.max(4, sz.x | 0), H = Math.max(4, sz.y | 0);
    main.setSize(W, H); const w4 = Math.max(4, (W / 4) | 0), h4 = Math.max(4, (H / 4) | 0); qa.setSize(w4, h4); qb.setSize(w4, h4);
    down.uniforms.uPx.value.set(1 / W, 1 / H); U.uAsp.value = W / H; U.uPor.value = W < H ? 1 : 0;
  }
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(sc, cam); }
  const P = {
    on: true, lite: false, setSize, U,
    render(scene, camera) {
      if (!P.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      if (sz.x !== renderer.domElement.width || sz.y !== renderer.domElement.height) setSize();
      renderer.setRenderTarget(main); renderer.render(scene, camera);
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
