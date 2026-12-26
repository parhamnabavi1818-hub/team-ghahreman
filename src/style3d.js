// کارزار — سبک نمایش: سایه‌زنی کارتونی (سه‌پله) + دورخط ثابت روی صفحه برای یگان‌ها و بناها
import * as THREE from 'three';

// گرادیان سه‌پله‌ی نور (تاریک، میانه، روشن)
const GRAD = (() => {
  const d = new Uint8Array([138, 205, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;   // پله‌ها نرم به هم می‌رسند (ظاهر کار امروزی، نه لکه‌ی تخت)
  t.needsUpdate = true; return t;
})();

const toonCache = new WeakMap();
// ماده‌ی استاندارد ⇒ ماده‌ی کارتونی با رنگ کمی سیرتر
// نور لبه: لبه‌ی رو به آسمان مدل‌ها روشن می‌شود تا یگان‌ها از زمین جدا دیده شوند (هزینه‌ی تقریباً صفر)
export function addRim(m) {
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'vec3 rimV = normalize(vViewPosition); float rimF = pow(1.0 - abs(dot(normal, rimV)), 2.6); outgoingLight += vec3(1.0, 0.94, 0.82) * rimF * 0.42 * (0.55 + 0.45 * clamp(normal.y, 0.0, 1.0));\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'rim1';
  return m;
}
// نور لبه‌ی رنگ سپاه برای قهرمان‌های واقعی: از دوربین بالا، شبح قهرمان روی چمن جدا و سپاهش شناخته می‌شود
export function addTeamRim(m, col, k) {
  const c = new THREE.Color(col), v = `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`, kk = (k || 0.8).toFixed(2);
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `vec3 rimV = normalize(vViewPosition); float rimF = pow(1.0 - abs(dot(normal, rimV)), 3.6); outgoingLight += mix(vec3(1.0, 0.95, 0.85), ${v}, 0.7) * rimF * ${kk};
#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'trim' + v + kk; m.needsUpdate = true;
  return m;
}
export function toon(mat, sat) {
  if (!mat || mat.isMeshToonMaterial || mat.isMeshBasicMaterial || mat.isSpriteMaterial) return mat;
  if (toonCache.has(mat)) return toonCache.get(mat);
  const c = mat.color ? mat.color.clone() : new THREE.Color('#fff');
  if (sat) { const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * sat), Math.min(0.92, hsl.l * 1.04)); }
  const m = new THREE.MeshToonMaterial({ color: c, map: mat.map || null, gradientMap: GRAD, transparent: mat.transparent, opacity: mat.opacity, side: mat.side, alphaTest: mat.alphaTest || 0, vertexColors: !!mat.vertexColors });
  addRim(m);
  if (mat.emissive) { m.emissive = mat.emissive.clone(); m.emissiveIntensity = mat.emissiveIntensity ?? 1; }
  m.name = mat.name; toonCache.set(mat, m);
  return m;
}
export function toonify(root, sat) {
  root.traverse(o => {
    if (!o.isMesh || o.userData.outline) return;
    o.material = Array.isArray(o.material) ? o.material.map(m => toon(m, sat)) : toon(o.material, sat);
  });
  return root;
}

// دورخط: پوسته‌ی پشت‌رو که در فضای صفحه به اندازه‌ی ثابتی بیرون زده می‌شود (مستقل از اندازه‌ی مدل)
const outlineMats = {};
export const OLZ = { v: 0.14 };   // عقب‌نشینی پوسته‌ی دورخط در عمق (واحد جهان)
export function outlineMaterial(width, color) {
  const key = width + '|' + color;
  if (outlineMats[key]) return outlineMats[key];
  const m = new THREE.MeshBasicMaterial({ color: color || '#1b0e08', side: THREE.BackSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.olw = { value: width }; sh.uniforms.olz = { value: OLZ.v };
    sh.vertexShader = 'uniform float olw, olz;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_SKINNING
        vec3 olN = objectNormal;
      #else
        vec3 olN = normal;
      #endif
      vec4 olClip = projectionMatrix * vec4(normalize(normalMatrix * olN), 0.0);
      vec2 olD = olClip.xy; float olL = length(olD);
      if (olL > 1e-5) gl_Position.xy += olD / olL * olw * gl_Position.w;
      // پوسته‌ی دورخط کمی دورتر از دوربین: فقط دور بدن دیده می‌شود، نه در فرورفتگی‌های صورت (کنار بینی، زیر سبیل، چین پیشانی)
      { vec4 olP = mvPosition; olP.z -= olz; vec4 olQ = projectionMatrix * olP; gl_Position.z = olQ.z / olQ.w * gl_Position.w; }`);
  };
  m.customProgramCacheKey = () => 'ol' + key;
  return (outlineMats[key] = m);
}
export function addOutline(root, width, color) {
  const meshes = [];
  root.traverse(o => { if (o.isMesh && !o.userData.outline && !o.userData.noOutline && o.visible && o.geometry && o.geometry.attributes.normal) meshes.push(o); });
  const mat = outlineMaterial(width || 0.0035, color);
  for (const o of meshes) {
    let ol;
    if (o.isSkinnedMesh) { ol = new THREE.SkinnedMesh(o.geometry, mat); ol.bind(o.skeleton, o.bindMatrix); ol.bindMode = o.bindMode; }
    else if (o.isInstancedMesh) { ol = new THREE.InstancedMesh(o.geometry, mat, o.instanceMatrix.count); ol.instanceMatrix = o.instanceMatrix; ol.count = o.count; }
    else ol = new THREE.Mesh(o.geometry, mat);
    ol.userData.outline = true; ol.castShadow = false; ol.receiveShadow = false; ol.frustumCulled = o.frustumCulled;
    if (o.isSkinnedMesh) { ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale); o.parent.add(ol); }
    else o.add(ol);
  }
  return root;
}
