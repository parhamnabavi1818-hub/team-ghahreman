// تیم قهرمان — نمایش سه‌بعدی، ورودی و رابط. منطق بازی در sim.js است.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries as mergeGeo } from 'three/addons/utils/BufferGeometryUtils.js';
import { Match } from './sim.js';
import { api, register, hasId, ID, NetMatch, BASE as MPBASE } from './net.js';
import { buildGarden, rbox, paint, solid, THEMES, setEnv, ENV_TEX, GROUND_TEX } from './garden.js';
import { initFX, updateFX, hitSpark, dust, dustTint, poof, burst, coinFountain, pillar } from './fx.js';
import { initSteps, stepsTheme, stepsOn, footstep, updateSteps } from './steps.js';
import { initVFX, updateVFX, impact, trail, slash, soul } from './vfx.js';
import { HEROES, HERO_KEYS, FOES, GOLD, RULES, fa } from './data.js';
import { toon, toonify, addRim, addTeamRim, addOutline } from './style3d.js';
import { attachProp } from './props.js';
import { buildClips, HIT_T } from './motion.js';
import { initLoot, makeLoot, teamRingTex } from './loot.js';
import { P, save, MODES, NEED_CARDS, NEED_COINS, canUp, upgrade, isMax, levels, avgLv, mul, reward, ROAD, CHEST_FA, title, claimed, claimable, claim, QUESTS, daily, questTick, questReady, questClaim, questLeft } from './profile.js';
import { POOL_R } from './layout.js';
import { play as sound, music, setOn } from './audio.js';
import { makePost } from './post.js';

const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const LOW = Q.has('low') || /Android|iPhone|iPad/i.test(navigator.userAgent) && (navigator.hardwareConcurrency || 4) <= 4;

// ---------- صحنه ----------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
const PR_MAX = Math.min(devicePixelRatio || 1, LOW ? 1.25 : 1.75); let PR = PR_MAX; renderer.setPixelRatio(PR);
// کیفیت پویا: وضوح آخرین چیزی است که قربانی می‌شود. ترتیب: سایه‌ی تماس ← کمی وضوح ← درخشش ← چمن و سایه‌ی یک‌درمیان ← وضوح تا کف (هرگز تارِ یک‌سوم)
const DPR = devicePixelRatio || 1, PR_MID = Math.max(Math.min(DPR, 1.35), PR_MAX * 0.82), PR_MIN = DPR >= 1.5 ? Math.min(PR_MID, LOW ? 1.0 : 1.2) : 0.9;
const PERF = { t: 0, n: 0, sum: 0, up: 0, lv: 0, warm: 0, lite: 0, f: 0 };
const SLOWQ = (+Q.get('slow') || 0) / 1000;
const setPR = p => { PR = p; renderer.setPixelRatio(PR); resize(); };
function perfTick(dt) {
  dt = Math.min(0.12, dt + SLOWQ);   // مکث لحظه‌ای (بارگذاری، تب پنهان) اثر کمی دارد؛ ‎?slow=40 برای آزمون‌ کندی ساختگی
  PERF.sum += dt; PERF.n++; if ((PERF.t += dt) < 1.5) return;
  const ft = PERF.sum / PERF.n; PERF.t = PERF.sum = PERF.n = 0;
  if (PERF.warm < 2) { PERF.warm++; return; }   // چند ثانیه‌ی اول سایه‌زن‌ها ساخته می‌شوند
  if (ft > 1 / 48) {
    PERF.up = 0;
    if (PERF.lv === 0) { PERF.lv = 1; POST.ao = 0; }
    else if (PERF.lv === 1) { PERF.lv = 2; if (PR > PR_MID) setPR(PR_MID); }
    else if (PERF.lv === 2) { PERF.lv = 3; POST.lite = true; }
    else if (PERF.lv === 3) { PERF.lv = 4; PERF.lite = 1; world.userData.lite?.(); renderer.shadowMap.autoUpdate = false; }
    else if (PR > PR_MIN) setPR(Math.max(PR_MIN, PR - 0.15));
  } else if (ft < 1 / 58 && PR < PR_MAX && ++PERF.up >= 4) { PERF.up = 0; setPR(Math.min(PR_MAX, PR + 0.1)); }
  if (Q.has('fps')) $('timer').title = (1 / ft).toFixed(0) + 'fps pr ' + PR.toFixed(2) + ' lv ' + PERF.lv;
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = LOW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9fd6f2'); scene.fog = new THREE.Fog('#a9dcf2', 50, 105);
const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 200);
const HEMI = new THREE.HemisphereLight('#e4f2ff', '#5f8f3a', 1.35); scene.add(HEMI);
// خورشید با سایه‌ی واقعی؛ جعبه‌ی سایه همراه دوربین می‌رود تا وضوح سایه همیشه بالا بماند
const sun = new THREE.DirectionalLight('#ffeccc', 2.6), SUN = new THREE.Vector3(-15, 30, 11), SH = 19;
sun.castShadow = true; sun.shadow.camera.layers.enable(1); sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 90 }); sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035; scene.add(sun, sun.target);
function placeSun(x, z) { const st = SH * 2 / sun.shadow.mapSize.x; x = Math.round(x / st) * st; z = Math.round(z / st) * st; sun.target.position.set(x, 0, z); sun.position.set(x + SUN.x, SUN.y, z + SUN.z); }
placeSun(0, 0);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 52 : 40; camera.updateProjectionMatrix(); POST?.setSize(); }
const POST = makePost(renderer, LOW); POST.on = !Q.has('nopost');
addEventListener('resize', resize); resize();

const toonMat = (c, extra = {}) => { const m = new THREE.MeshToonMaterial(Object.assign({ color: c }, extra)); return m; };

const world = new THREE.Group(); scene.add(world);
const ENVT = initLoot(renderer); initFX(scene); initVFX(scene, LOW); initSteps(scene, LOW);
// نقشه‌ها: هر کدام یک بار ساخته و نگه داشته می‌شود؛ جابه‌جایی فقط نمایان/پنهان کردن است
const MAPS = Object.keys(THEMES), MAPG = {}; let CURMAP = null;
function useMap(k) {
  if (!THEMES[k]) k = 'bagh'; if (k === CURMAP) return;
  if (!MAPG[k]) { const g = new THREE.Group(); buildGarden(g, LOW, k); MAPG[k] = g; world.add(g); if (PERF.lite) g.userData.lite?.(); }
  for (const [n, g] of Object.entries(MAPG)) g.visible = n === k;
  world.userData = MAPG[k].userData; CURMAP = k;
  const T = THEMES[k]; scene.background.set(T.sky); scene.fog.color.set(T.fog); HEMI.color.set(T.hemi); HEMI.groundColor.set(T.hemiG); sun.color.set(T.sun);
  POST.U.uWarm.value = T.warm ?? 1; POST.U.uSat.value = T.sat ?? 1.12; POST.U.uExp.value = T.exp ?? 1.05;
  POST.clouds = Q.has('noclouds') ? 0 : k === 'kavir' ? 0.6 : k === 'barf' ? 0.85 : 1;   // سایه‌ی ابر: کویر کم‌ابر
  stepsTheme(Q.has('nosteps') ? '' : k); dustTint(k === 'barf' ? '#f4f8ff' : k === 'kavir' ? '#e4c690' : '#efe2c8', k === 'barf' ? 1.25 : 1);   // رد پا روی برف و شن
}
const mapOf = seed => MAPS[(seed >>> 3) % MAPS.length];
useMap(Q.get("map") || "bagh");

// ---------- بارگذاری مدل‌ها ----------
const ASSET = {}, loader = new GLTFLoader();
// نسخه‌ی وب (data-models="json"): مدل به‌صورت glTF متنی با بافت جدا؛ در حافظه دوباره GLB می‌شود
async function loadModel(k) {
  if (document.documentElement.dataset.models !== 'json') return loader.loadAsync('models/' + k + '.glb');
  const j = await (await fetch('models/' + k + '.json')).json();
  const s = atob(j.buffers[0].uri.split(',')[1]), bin = new Uint8Array((s.length + 3) & ~3);
  for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
  delete j.buffers[0].uri;
  let js = new TextEncoder().encode(JSON.stringify(j)); const pad = (4 - js.length % 4) % 4;
  if (pad) { const t = new Uint8Array(js.length + pad).fill(32); t.set(js); js = t; }
  const glb = new Uint8Array(12 + 8 + js.length + 8 + bin.length), dv = new DataView(glb.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, glb.length, true);
  dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4E4F534A, true); glb.set(js, 20);
  const o = 20 + js.length; dv.setUint32(o, bin.length, true); dv.setUint32(o + 4, 0x004E4942, true); glb.set(bin, o + 8);
  return loader.parseAsync(glb.buffer, 'models/');
}
async function loadAll(onp) {
  const list = [...new Set([...Object.values(HEROES).map(h => h.model), ...Object.values(FOES).flatMap(f => [f.model, f.fb].filter(Boolean))])];
  let done = 0;
  const envJob = loadEnv().catch(e => console.warn('env', e));
  await Promise.all(list.map(async k => { try { ASSET[k] = await loadModel(k); if (/_chibi$/.test(k)) { const I = [...Object.values(HEROES), ...Object.values(FOES)].find(i => i.model === k); ASSET[k].animations = buildClips(ASSET[k], I && (I.boss ? 'boss' : I.prop)); } if (LOW) await shrinkTex(ASSET[k].scene, 1024); } catch (e) { console.warn('model', k, e); } onp(++done / list.length); }));
  await envJob;
}
// بسته‌ی درخت، بوته، گل و سنگ با بافت واقعی؛ پس از آمدن، نقشه‌ها با آن از نو ساخته می‌شوند
async function loadEnv() {
  if (Q.has('noenv')) return;
  const TL = new THREE.TextureLoader();
  const GTJ = Promise.all(GROUND_TEX.map(n => TL.loadAsync('art/ground/' + n + '.webp').then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = n === 'brick_c' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = LOW ? 2 : 8; return t; }).catch(() => null)));
  const [g, ...tx] = await Promise.all([loadModel('env'), ...ENV_TEX.map(n => TL.loadAsync('models/env/' + n + '.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LOW ? 1 : 4; return t; }).catch(() => null))]);
  const parts = {}; g.scene.traverse(o => { if (!o.isMesh) return; const n = o.name.split('|')[0];
    if (/^Grass/.test(n)) { const nm = o.geometry.attributes.normal; for (let i = 0; i < nm.count; i++) nm.setXYZ(i, 0, 1, 0); }   // علف: نور یکنواخت مثل چمن
    o.geometry.computeBoundingBox(); (parts[n] ??= []).push({ geo: o.geometry, mat: o.material.name }); });
  const tex = {}; ENV_TEX.forEach((n, i) => tex[n] = tx[i]);
  const gtex = {}; (await GTJ).forEach((t, i) => { if (t) gtex[GROUND_TEX[i]] = t; });
  setEnv({ parts, tex, gtex });
  const cur = CURMAP; for (const k of Object.keys(MAPG)) { world.remove(MAPG[k]); delete MAPG[k]; } CURMAP = null; useMap(cur || 'bagh');
}
// گوشی ضعیف: بافت‌های ۲۰۴۸ به ۱۰۲۴ کوچک می‌شوند (حافظه‌ی گرافیک یک‌چهارم)
async function shrinkTex(root, max) {
  const seen = new Set(), jobs = [];
  root.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap']) { const t = m[k]; if (t && t.image && !seen.has(t) && t.image.width > max) { seen.add(t); jobs.push(createImageBitmap(t.image, { resizeWidth: max, resizeHeight: Math.round(t.image.height * max / t.image.width), resizeQuality: 'high' }).then(b => { t.image = b; t.needsUpdate = true; }).catch(() => { })); } } });
  await Promise.all(jobs);
}
// اندازه‌ی مدل اسکلت‌دار: استخوان‌ها باید پیش از اندازه‌گیری به‌روز شوند (وگرنه جعبه صفر می‌شود)
const SIZE = {};
function modelSize(k) {
  if (SIZE[k]) return SIZE[k];
  const sc = ASSET[k].scene; sc.updateMatrixWorld(true);
  sc.traverse(o => { if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); o.computeBoundingSphere(); } });
  const b = new THREE.Box3().setFromObject(sc); return (SIZE[k] = { h: Math.max(0.01, b.max.y - b.min.y), minY: b.min.y });
}
function fitModel(o, k, h) { const S = modelSize(k), f = h / S.h; o.scale.multiplyScalar(f); o.position.y = -S.minY * f; }
function fitHeight(o, h) { const b = new THREE.Box3().setFromObject(o), sz = b.max.y - b.min.y || 1, k = h / sz; o.scale.multiplyScalar(k); o.position.y -= b.min.y * k; return k; }

// ---------- دیو سپید روی بدنه‌ی جایگزین: پوست سنگی تیره، دهان سرخ، شاخ‌های خمیده، بازوبند زرین ----------
const DIVC = `vec3 divC(vec3 c){ float mx = max(c.r, max(c.g, c.b)); vec3 n = c / max(mx, 1e-4);
  float cool = clamp((0.72 - n.r) * 3.5, 0.0, 1.0) * step(n.g, n.b * 1.2); c = mix(c, vec3(0.30, 0.25, 0.36) * mx * 1.25, cool);
  float pk = clamp((n.r - n.g - 0.3) * 4.0, 0.0, 1.0) * step(n.g * 0.9, n.b) * step(0.9, n.r); c = mix(c, vec3(0.55, 0.05, 0.07) * mx, pk * 0.9); return c; }\n`;
function hornGeo() {
  const L = 1, g = new THREE.ConeGeometry(0.17, L, 14, 16, true).translate(0, L / 2, 0), p = g.attributes.position, phi = 1.5, R = L / phi, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = y / L, a = t * phi;
    p.setXYZ(i, R * (1 - Math.cos(a)) + x * Math.cos(a), R * Math.sin(a) - x * Math.sin(a), z);
    const ring = 0.5 + 0.5 * Math.cos(t * 40), c = new THREE.Color('#efe6cf').lerp(new THREE.Color('#3a2a22'), Math.pow(t, 2.2) * 0.9).multiplyScalar(1 - ring * 0.12 * (1 - t));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
let HORN = null;
function divify(body, mats, h) {
  for (const m of mats) {
    const prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.fragmentShader = DIVC + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = divC(diffuseColor.rgb);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = divC(totalEmissiveRadiance) * 0.7;'); };
    m.customProgramCacheKey = () => pk() + 'div'; m.needsUpdate = true;
  }
  body.updateMatrixWorld(true);
  const bone = n => { let b = null; body.traverse(o => { if (!b && o.isBone && o.name === n) b = o; }); return b; };
  const head = bone('Head'); if (!head) return;
  const wp = o => o.getWorldPosition(new THREE.Vector3()), hp = wp(head), top = h, hs = Math.max(0.3, top - hp.y);
  const hm = new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }); addRim(hm);
  HORN = HORN || hornGeo();
  for (const sd of [-1, 1]) {
    const g = new THREE.Mesh(HORN, hm); g.castShadow = true; g.frustumCulled = false;
    g.scale.set(-sd * hs * 0.95, hs * 0.95, hs * 0.95); g.rotation.set(-0.28, 0, -sd * 1.05);
    g.position.set(hp.x + sd * hs * 0.42, hp.y + hs * 0.62, hp.z - hs * 0.05);
    g.updateMatrixWorld(true); head.attach(g);
  }
  const gold = new THREE.MeshToonMaterial({ color: '#ffc43a', emissive: '#6a4200', emissiveIntensity: 0.35 }); addRim(gold);
  for (const sd of ['L', 'R']) {
    const la = bone('LowerArm' + sd) || bone('LowerArm.' + sd), fi = bone('Middle1' + sd) || bone('Middle1.' + sd); if (!la || !fi) continue;
    const a = wp(la), b = wp(fi), d = b.clone().sub(a), len = d.length(); d.normalize();
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(len * 0.4, len * 0.1, 10, 22), gold); cuff.castShadow = true; cuff.frustumCulled = false;
    cuff.position.copy(a).addScaledVector(d, len * 0.55); cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    cuff.updateMatrixWorld(true); la.attach(cuff);
  }
}
// سایه‌ی ارزان: نسخه‌ی ساده‌ی هر قهرمان (۵ هزار مثلث، همان اسکلت) فقط در گذر سایه کشیده می‌شود؛ مدل کامل سایه نمی‌اندازد
const PROXY_M = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function useProxy(body) {
  let px = null; body.traverse(o => { if (o.name === 'shadowProxy' && o.isMesh) px = o; });
  if (!px) return false;
  px.userData.proxy = true; px.material = PROXY_M; px.layers.set(1); px.castShadow = true; px.receiveShadow = false; px.frustumCulled = false;
  const g = px.geometry;
  if (!g.userData.infl) {   // نسخه‌ی ساده کمی درون رویه‌ی اصلی می‌نشیند؛ اندکی پف می‌کند تا دورخط پیدا بماند
    g.computeVertexNormals(); g.computeBoundingBox(); const d = (g.boundingBox.max.y - g.boundingBox.min.y) * 0.006, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
    p.needsUpdate = true; g.userData.infl = 1;
  }
  body.traverse(o => { if (o.isSkinnedMesh && o !== px) o.userData.noOutline = true; });   // دورخط هم از نسخه‌ی ساده
  return true;
}
// ---------- نمایش یگان‌ها ----------
const VIEW = new Map();   // id → {root, mixer, acts, cur, ...}
// سایه‌ی تماسی نرم زیر پاها (لبه‌ی محو، نه دایره‌ی تخت)
const blobT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, '#b0b0b0'); gr.addColorStop(0.7, '#404040'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();   // alphaMap کانال سبز را می‌خواند، نه آلفا: باید خاکستری باشد وگرنه دایره‌ی تخت می‌شود
const blobG = new THREE.PlaneGeometry(1.5, 1.5), blobM = new THREE.MeshBasicMaterial({ color: '#10200a', alphaMap: blobT, transparent: true, opacity: 0.5, depthWrite: false });
const ringG = new THREE.PlaneGeometry(1.5, 1.5);
function makeUnit(u) {
  const isHero = u.kind === 'hero', info = isHero ? HEROES[u.key] : FOES[u.key], mk = ASSET[info.model] ? info.model : info.fb, src = ASSET[mk];
  const root = new THREE.Group();
  let body;
  let PX = false;
  if (src) { body = SkeletonUtils.clone(src.scene); if (info.prop && /_chibi$/.test(mk)) attachProp(body, info.prop); PX = useProxy(body); }
  else { body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.8, 4, 8), toonMat(isHero ? '#d98a2b' : '#7fa33a')); body.position.y = 0.75; }
  const p = isHero ? sim.players[u.owner] : null, rimCol = isHero ? (u.gold ? '#ffd35a' : (info.tint || p.color)) : null;
  const mats = []; body.traverse(o => { if (!o.isMesh || o.userData.proxy) return; o.frustumCulled = false; o.castShadow = !PX || !!o.userData.prop; o.receiveShadow = false; o.material = unitMat(o.material, mk + '|' + rimCol + '|' + !!u.gold, rimCol, u.gold); mats.push(o.material); });
  const h = info.h * VIS * (u.gold ? GOLD.scale : 1); if (src) fitModel(body, mk, h);
  if (u.key === 'divSepid' && mk === 'yeti') divify(body, mats, h);
  if (!LOW && (isHero || /_chibi$/.test(mk))) addOutline(body, 0.0019, isHero ? '#3a2014' : '#2c1248');
  root.add(body);
  // (سایه‌ی تماسی دایره‌ای برداشته شد: روی چمن دایره‌ی تیره دیده می‌شد؛ سایه‌ی واقعی خورشید کافی است)
  if (isHero) { const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ map: teamRingTex(), color: u.gold ? '#ffd35a' : p.color, transparent: true, opacity: 0.95, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.scale.setScalar(u.gold ? 1.4 : 1); root.add(ring); }
  let mixer = null, acts = {};
  if (src && src.animations && src.animations.length) {
    mixer = new THREE.AnimationMixer(body);
    for (const c of src.animations) acts[c.name] = mixer.clipAction(c);
  }
  const v = { id: u.id, root, body, mixer, acts, cur: null, hero: isHero, info, h, dead: 0, atk: 0, bob: Math.random() * 6, bs: body.scale.clone(), by: body.position.y, hitT: 0, dustT: Math.random() * 0.2, lunge: 0, drop: 0, bank: 0, yawV: 0, mats, flash: 0, kx: 0, kz: 0, foe: !isHero, boss: !isHero && !!info.boss, owner: u.owner };
  if (!v.boss) v.bar = makeBar(v);
  if (u.gold) { const sp = sparkle('#ffe9a0'); sp.position.y = h + 0.2; root.add(sp); v.spark = sp; }
  root.position.set(u.x, 0, u.z); scene.add(root); VIEW.set(u.id, v); play(v, 'idle');
  return v;
}
// ماده‌ی کارتونی هر مدل یک بار برای هر رنگ تیم ساخته می‌شود (۸۰ یگان، چند ماده‌ی مشترک)
// ---------- نوار جان بالای سر: فقط وقتی زخمی است؛ رد سفید آسیب آرام کوتاه می‌شود ----------
const BAR_G = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), BARBG_G = new THREE.PlaneGeometry(1, 1);
const barMat = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true, fog: false });
const BARM = { bg: barMat('#20140a'), trail: barMat('#fff1c2'), mine: barMat('#62e34f'), rival: barMat('#ff5b45'), foe: barMat('#ffae2e'), gold: barMat('#ffd35a') };
BARM.bg.opacity = 0.82;
function makeBar(v) {
  const g = new THREE.Group(), W = v.foe ? 0.66 : v.h > 2.4 ? 1.2 : 0.9;
  const bg = new THREE.Mesh(BARBG_G, BARM.bg); bg.scale.set(W + 0.07, 0.17, 1);
  const tr = new THREE.Mesh(BAR_G, BARM.trail), fi = new THREE.Mesh(BAR_G, v.foe ? BARM.foe : v.owner === MEI ? BARM.mine : BARM.rival);
  for (const [m, o] of [[bg, 10], [tr, 11], [fi, 12]]) { m.renderOrder = o; m.frustumCulled = false; g.add(m); }
  tr.position.set(-W / 2, 0, 0.001); fi.position.set(-W / 2, 0, 0.002); tr.scale.set(W, 0.11, 1); fi.scale.set(W, 0.11, 1);
  g.position.y = v.h + (v.foe ? 0.25 : 0.32); g.visible = false; v.root.add(g);
  return { g, tr, fi, W, r: 1, t: 1, hold: 0 };
}
function updBar(v, u, dt) {
  const b = v.bar, r = Math.max(0, Math.min(1, u.hp / u.max));
  if (r >= 0.999 && b.t >= 0.999) { b.g.visible = false; b.r = b.t = 1; return; }
  if (r < b.r) b.hold = 0.35; b.r = r; b.hold -= dt; if (b.hold <= 0) b.t = Math.max(r, b.t - dt * 0.9); if (b.t < r) b.t = r;
  b.g.visible = v.root.visible; b.fi.scale.x = Math.max(0.0001, b.W * r); b.tr.scale.x = Math.max(0.0001, b.W * b.t);
  b.g.quaternion.copy(v.root.quaternion).invert().multiply(camera.quaternion);
}
function dropView(v) { scene.remove(v.root); for (const m of v.mats || []) m.dispose(); }
// نوار جان دیو سپید بالای صفحه
let BOSSV = null, bossT = 1;
function bossBar(me, dt) {
  let bv = null, bu = null; for (const v of VIEW.values()) if (v.boss) { const u = sim.units.get(v.id); if (u && Math.hypot(u.x - me.x, u.z - me.z) < 30) { bv = v; bu = u; break; } }
  const el = $('boss'); if (!bv) { if (BOSSV) { el.classList.add('hide'); BOSSV = null; } return; }
  const r = Math.max(0, bu.hp / bu.max); if (BOSSV !== bv) { BOSSV = bv; bossT = r; el.classList.remove('hide'); $('bossN').textContent = bv.info.fa; }
  bossT = Math.max(r, bossT - dt * 0.35); $('bossF').style.width = (r * 100).toFixed(1) + '%'; $('bossT').style.width = (bossT * 100).toFixed(1) + '%';
}
// هر یگان ماده‌ی خودش را دارد تا درخشش سفید ضربه فقط روی خودش باشد (برنامه‌ی سایه‌زن مشترک است)
// فلز قهرمان‌ها: از رنگ بافت شناخته می‌شود (پولاد = خاکستری کم‌رنگ با روشنی میانه، طلا = زرد سیر با آبی کم)
// و برق نور خورشید + بازتاب آسمان/زمین می‌گیرد تا کلاه‌خود و زره فلزی دیده شوند نه پارچه‌ی خاکستری
const METAL_GLSL = `
  { vec3 tc = diffuseColor.rgb; float mx = max(tc.r, max(tc.g, tc.b)), mn = min(tc.r, min(tc.g, tc.b)), sat = (mx - mn) / max(mx, 1e-3);
    float silver = (1.0 - smoothstep(0.09, 0.2, sat)) * smoothstep(0.22, 0.38, mx) * (1.0 - smoothstep(0.7, 0.84, mx));
    float gy = tc.g / max(tc.r, 1e-3), bg = tc.b / max(tc.g, 1e-3);
    float goldM = smoothstep(0.5, 0.68, sat) * smoothstep(0.45, 0.65, mx) * smoothstep(0.58, 0.72, gy) * (1.0 - smoothstep(0.92, 1.02, gy)) * (1.0 - smoothstep(0.35, 0.5, bg));
    float metal = max(silver, goldM);
    vec3 N = normalize(normal), Vd = normalize(vViewPosition);
    vec3 Rw = inverseTransformDirection(reflect(-Vd, N), viewMatrix); float skyR = smoothstep(-0.25, 0.65, Rw.y);
    vec3 tint = mix(vec3(1.0), clamp(tc * 1.5, 0.0, 1.2), goldM);
    vec3 envC = mix(vec3(0.16, 0.18, 0.13), vec3(1.05, 1.02, 0.95), skyR) * tint;
    float sp = 0.0;
    #if NUM_DIR_LIGHTS > 0
      sp = pow(max(dot(N, normalize(directionalLights[0].direction + Vd)), 0.0), 42.0);
    #endif
    outgoingLight = mix(outgoingLight, outgoingLight * 0.7 + envC * 0.5, metal * 0.75) + sp * tint * metal * 1.6; }
`;
function unitMat(src, key, rimCol, gold) {
  const foe = !rimCol, m = toon(src, foe ? 1.5 : 1.12).clone();
  if (m.map) { m.emissive = new THREE.Color(gold ? '#ffc23a' : '#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = gold ? 0.9 : foe ? 0.45 : 0.36; }
  const VC = !m.map && m.vertexColors; if (VC) m.color.set('#ffffff');
  if (gold) m.color.lerp(new THREE.Color('#ffd35a'), 0.45);
  if (rimCol) addTeamRim(m, rimCol, gold ? 1.0 : 0.45); else addRim(m);
  const FL = { value: 0 }, prev = m.onBeforeCompile, pk = m.customProgramCacheKey, MET = !!(rimCol && m.map && !Q.has('nometal'));
  m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.uniforms.uFlash = FL; sh.fragmentShader = 'uniform float uFlash;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', (MET ? METAL_GLSL : '') + (VC ? 'outgoingLight = outgoingLight * 0.92 + diffuseColor.rgb * 0.3;' : '{ float ol = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)); outgoingLight *= mix(1.0, (0.78 + (ol - 0.78) * 0.45) / max(ol, 1e-3), step(0.78, ol)); }') + '\n#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.97, 0.9), uFlash);'); };
  m.customProgramCacheKey = () => pk() + 'f' + (MET ? 'm' : '') + (VC ? 'v' : ''); m.userData.FL = FL;
  return m;
}
const VIS = 1.5;   // درشت‌نمایی یگان‌ها نسبت به منطق بازی تا قهرمان‌ها روی گوشی خوانا باشند
const hitT = v => HIT_T[v.boss ? 'boss' : v.kd === 'ranged' ? (v.info.prop === 'bow' ? 'bow' : 'cast') : v.info.prop] || HIT_T.melee;   // زمان برخورد در کلیپ همین یگان
const CLIP = { idle: ['Idle'], run: ['Run', 'Walk'], melee: ['SwordSlash', 'Punch'], ranged: ['Shoot_OneHanded', 'Punch'], die: ['Death'], win: ['Victory', 'Yes'], hit: ['Hit'] };
function play(v, st, once) {
  if (!v.mixer) { v.cur = st; return; }
  const name = CLIP[st].find(n => v.acts[n]); if (!name) return;
  const a = v.acts[name]; if (v.cur === a && !once) return;
  if (once) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = st === 'die'; a.timeScale = st === 'die' ? 1 : 1.35; }
  else { a.setLoop(THREE.LoopRepeat); a.timeScale = st === 'run' ? 1.15 : 1; }
  a.enabled = true; a.setEffectiveWeight(1); a.play();
  if (v.cur && v.cur !== a) v.cur.crossFadeTo(a, once ? 0.08 : 0.18, false);
  v.cur = a;
}
function sparkle(col) {
  const g = new THREE.BufferGeometry(), n = 14, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 0.9; pos[i * 3 + 1] = Math.random() * 0.6; pos[i * 3 + 2] = (Math.random() - 0.5) * 0.9; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: col, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
}

// ---------- سکه، گوهر، صندوقچه ----------
const PK = new Map();
function makePickup(pk, born) { const L = makeLoot(pk.type); L.g.position.set(pk.x, 0, pk.z); scene.add(L.g); PK.set(pk.id, { g: L.g, m: L.m, sh: L.sh, t: born ? 0 : 1, type: pk.type, ph: pk.id * 1.7 }); }
const CH = [];
// صندوقچه: همان صندوقچه‌های نقاشی‌شده‌ی بازی‌های پیشین (چوبی، نقره، طلا، گوهر، شاهی، درفش، هدیه) رو به دوربین
const CHEST_T = {}, texL = new THREE.TextureLoader();
const chestTex = k => CHEST_T[k] || (CHEST_T[k] = Object.assign(texL.load('art/chests/' + k + '.webp'), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 }));
const CH_ASPECT = { choobi: 222 / 228, noqre: 223 / 240, tala: 228 / 255, gohar: 232 / 274, shahi: 266 / 241, darafsh: 266 / 290, rayegan: 245 / 235 };
const CHEST = { glowT: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,160,0.9)'); gr.addColorStop(0.5, 'rgba(255,214,90,0.35)'); gr.addColorStop(1, 'rgba(255,214,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })() };
function chestType(id) { return id % 2 ? ['tala', 'gohar', 'shahi', 'darafsh'][(id >> 1) % 4] : ['choobi', 'noqre', 'rayegan'][(id >> 1) % 3]; }
// ---------- کوزه‌های سفالی: رنگ هر نقشه، شکستن با تکه‌های پران ----------
// کوزه‌ی لعابی ایرانی: نقش با بوم (لعاب فیروزه‌ای و شره‌ی لعاب روی سفال، نوار نقش اسلیمی روی شانه، نوار زرین گردن)
const JARC = { bagh: ['#1f9a96', '#f3e6c4', '#173f7a', '#b8693a'], kavir: ['#c9683a', '#f1dfb4', '#5a2a14', '#a5522a'], barf: ['#f4f7fb', '#e9f0f8', '#1d4f9a', '#c8d6e8'] };
const JARG = {}, JARM = {}, JR = [];
function jarTex(k) {
  const [body, band, ink, foot] = JARC[k] || JARC.bagh, W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), Y = v => H * (1 - v);   // v = بلندی / بلندی کوزه
  const gr = g.createLinearGradient(0, Y(1), 0, Y(0)); gr.addColorStop(0, body); gr.addColorStop(1, body); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // پای سفالی بی‌لعاب با لبه‌ی شره‌کرده‌ی لعاب
  g.fillStyle = foot; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, Y(0.2 + 0.035 * Math.sin(x * 0.07) + 0.03 * Math.sin(x * 0.19 + 1) + (x % 64 < 8 ? -0.05 : 0))); g.lineTo(W, H); g.fill();
  // تیرگی و روشنی لعاب
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255,0.07' : '0,20,30,0.07'})`; g.beginPath(); g.ellipse(Math.random() * W, Y(0.25 + Math.random() * 0.7), 10 + Math.random() * 30, 4 + Math.random() * 10, 0, 0, 6.283); g.fill(); }
  // نوار شانه با نقش اسلیمی
  const b0 = Y(0.63), b1 = Y(0.45); g.fillStyle = band; g.fillRect(0, b0, W, b1 - b0);
  g.fillStyle = ink; g.fillRect(0, b0 - 3, W, 3); g.fillRect(0, b1, W, 3);
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 3;
  const cy = (b0 + b1) / 2, hh = (b1 - b0) / 2;
  for (let x = 0; x < W; x += 64) {
    g.beginPath(); g.moveTo(x, cy); g.bezierCurveTo(x + 16, cy - hh * 0.9, x + 48, cy + hh * 0.9, x + 64, cy); g.stroke();
    g.beginPath(); g.ellipse(x + 20, cy - hh * 0.38, 7, 3.5, -0.6, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(x + 44, cy + hh * 0.38, 7, 3.5, -0.6, 0, 6.283); g.fill();
    g.beginPath(); g.arc(x + 32, cy, 4.5, 0, 6.283); g.fill();
  }
  // نقش ریز روی تنه: گل‌های چهارپر
  g.fillStyle = ink; g.globalAlpha = 0.55;
  for (let x = 32; x < W; x += 64) for (const v of [0.32]) { const yy = Y(v); for (let a = 0; a < 4; a++) { g.beginPath(); g.ellipse(x + Math.cos(a * 1.571) * 6, yy + Math.sin(a * 1.571) * 6, 5, 3, a * 1.571, 0, 6.283); g.fill(); } }
  g.globalAlpha = 1;
  // گردن زرین
  g.fillStyle = '#e2b04a'; g.fillRect(0, Y(0.9), W, Y(0.86) - Y(0.9)); g.fillStyle = 'rgba(120,70,0,0.5)'; g.fillRect(0, Y(0.86) - 2, W, 2);
  g.fillStyle = ink; g.fillRect(0, 0, W, Y(0.97));
  if (k === 'barf') { g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 8) g.lineTo(x, Y(0.78 + 0.04 * Math.sin(x * 0.05) + 0.02 * Math.sin(x * 0.17))); g.lineTo(W, 0); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function jarGeo(k) {
  if (JARG.g) return JARG.g;
  const pts = [[0.001, 0], [0.2, 0.0], [0.3, 0.1], [0.36, 0.28], [0.33, 0.46], [0.22, 0.6], [0.13, 0.68], [0.14, 0.76], [0.19, 0.8], [0.17, 0.83], [0.11, 0.78], [0.001, 0.74]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 24), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)); uv.setY(i, y > 0.74 && r < 0.13 ? 0.99 : y / 0.83); }
  g.computeVertexNormals(); return (JARG.g = g);
}
const jarMat = k => JARM[k] || (JARM[k] = (() => { const m = new THREE.MeshPhongMaterial({ map: jarTex(k), shininess: k === 'kavir' ? 18 : 70, specular: k === 'kavir' ? '#3a2a20' : '#9aa8b0' }); addRim(m); return m; })());
function makeJar(j) {
  const m = new THREE.Mesh(jarGeo(CURMAP), jarMat(CURMAP)); m.position.set(j.x, 0, j.z); m.rotation.y = (j.id * 2.39) % 6.28; m.scale.setScalar(1.25); m.castShadow = true;
  m.visible = j.on; scene.add(m); JR[j.id] = { m, pop: 0 };
}
function jarBreak(e) {
  const J = JR[e.id], j = sim.jars[e.id]; if (!J) return; J.m.visible = false;
  if (QUIET || !nearMe(j, 26)) return;
  const [body, band] = JARC[CURMAP] || JARC.bagh;
  for (let i = 0; i < 9; i++) {
    const sh = new THREE.Mesh(new THREE.TetrahedronGeometry(0.09 + Math.random() * 0.08), new THREE.MeshLambertMaterial({ color: i % 4 ? body : band })), a = Math.random() * 6.28, sp = 1.6 + Math.random() * 2.2, vy = 3 + Math.random() * 3, rs = (Math.random() - 0.5) * 18;
    sh.position.set(j.x, 0.5, j.z); scene.add(sh);
    FX.push({ m: sh, t: 0, dur: 1.1, up: t => { const T = t * 1.1, y = 0.5 + vy * T - 9.8 * T * T / 2; sh.position.set(j.x + Math.cos(a) * sp * T, Math.max(0.05, y), j.z + Math.sin(a) * sp * T); sh.rotation.set(rs * T, rs * T * 0.7, 0); sh.scale.setScalar(t > 0.75 ? (1 - t) * 4 : 1); } });
  }
  poof(j.x, 0.3, j.z); burst(j.x, 0.6, j.z, '#ffe08a', 10, 3); sfx('jar', j.x, j.z);
  if (e.p === MEI) floatText(j.x, 1.4, j.z, '+' + fa(e.n), 'coin');
}
function jarUp(e) { const J = JR[e.id]; if (!J) return; J.m.visible = true; J.pop = 0.001; }
function makeChest(ch) {
  const g = new THREE.Group(), k = chestType(ch.id), W = 1.85;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: chestTex(k), transparent: true, alphaTest: 0.2 })); sp.center.set(0.5, 0.07); sp.scale.set(W, W * CH_ASPECT[k], 1);
  const shadow = new THREE.Mesh(blobG, new THREE.MeshBasicMaterial({ color: '#1c2030', alphaMap: blobT, transparent: true, opacity: 0.6, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.05; shadow.scale.set(1.5, 1.1, 1);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: CHEST.glowT, transparent: true, depthWrite: false, opacity: 0.7 })); glow.position.y = 0.06;
  g.add(glow, shadow, sp); g.position.set(ch.x, 0, ch.z);
  scene.add(g); CH[ch.id] = { k, g, sp, W, asp: CH_ASPECT[k], glow, shadow, openT: -1, popT: -1, spT: Math.random(), ph: Math.random() * 6 };
}
const ease3 = t => t * t * t;
const easeBack = t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
// ---------- جلوه‌ها ----------
const FX = [];
// پس از جلو رفتن یک‌جا (برگشت از پس‌زمینه): جلوه‌های گذرای انباشته را تمام کن تا صفحه پر از نور و عدد نشود
function flushFx() { if (sim) rankBoard();
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; if (f.keep) continue; try { f.up(1); } catch (e) { } scene.remove(f.m); FX.splice(i, 1); }
  tags.querySelectorAll('.dmg').forEach(d => d.remove()); CAMSNAP = true;
}
function ringFx(x, z, col, r1, dur) { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z); scene.add(m); FX.push({ m, t: 0, dur, up: t => { const k = 0.3 + t * r1; m.scale.setScalar(k); m.material.opacity = 0.9 * (1 - t); } }); }
const arrowG = new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), arrowM = toonMat('#5a3a1c'), sparkG = new THREE.SphereGeometry(0.18, 8, 6);
function shotFx(from, to, kind, dur, col) {
  const a = VIEW.get(from), b = VIEW.get(to); if (!a || !b) return;
  const m = kind === 'arrow' ? new THREE.Mesh(arrowG, arrowM) : new THREE.Mesh(sparkG, new THREE.MeshBasicMaterial({ color: col || a.info.spark || '#bff6ff' }));
  scene.add(m); const p0 = a.root.position.clone().setY(a.h * 0.6);
  const sc = col || a.info.spark || '#bff6ff', near = nearMe(p0, 18); let lp = null; if (kind !== 'arrow') { m.material.color.set('#ffffff'); m.scale.setScalar(0.55); }
  FX.push({ m, t: 0, dur: Math.max(0.08, dur), up: t => { const p1 = b.root.position.clone().setY(b.h * 0.55); m.position.lerpVectors(p0, p1, t); m.position.y += Math.sin(t * Math.PI) * (kind === 'arrow' ? 0.9 : 0.3); if (kind === 'arrow') { m.lookAt(p1); m.rotateX(Math.PI / 2); }
    if (near && t < 1) { const q = m.position, f = lp; if (kind === 'arrow') trail(q.x, q.y, q.z, '#fff6dc', 0.11, 0.2, 1.1, f); else { trail(q.x, q.y, q.z, sc, 0.5, 0.1, 2.4); trail(q.x, q.y, q.z, sc, 0.28, 0.32, 1.6, f); } lp = q.clone(); } } });
}
// قوس ضربه‌ی سلاح: رنگ و پهنا از سلاح؛ یکی در میان چپ/راست
const SLASH = { gorz: ['#ffc46a', 1.55, 0.26], sword: ['#d8f0ff', 1.15, 0.17], hammer: ['#ffa858', 1.35, 0.24], club: ['#e8c49a', 1.05, 0.24] };
function slashFx(v, fu, tu) {
  const q = SLASH[v.info.prop] || ['#ffe0b0', 1.1, 0.22], dx = tu.x - fu.x, dz = tu.z - fu.z;
  v.sl = !v.sl; slash(fu.x, v.h * 0.5, fu.z, Math.atan2(-dz, dx), q[0], q[1] * (v.boss ? 2 : v.foe ? 0.85 : 1) * Math.max(0.8, v.root.scale.x), v.sl, q[2]);
}
// ---------- توانایی ویژه‌ی قهرمان‌ها: جلوه‌ها ----------
const glowTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 16; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(0.7, 'rgba(255,236,160,.9)'); gr.addColorStop(1, 'rgba(255,255,240,1)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 16); const v = g.createLinearGradient(0, 0, 0, 16); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, 128, 16); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const streakG = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0).rotateX(-Math.PI / 2);
function skillTag(v, txt) { if (v && nearMe(v.root.position, 15)) floatText(v.root.position.x, v.h + 1.0, v.root.position.z, txt, 'skill'); }
function pierceFx(e) {
  const m = new THREE.Mesh(streakG, new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  m.position.set(e.x, 0.95, e.z); m.rotation.y = Math.atan2(-e.dz, e.dx); m.scale.set(0.01, 1, 0.55); scene.add(m);
  const ar = new THREE.Mesh(arrowG, new THREE.MeshBasicMaterial({ color: '#fff3b0' })); ar.scale.setScalar(1.6); scene.add(ar);
  const p1 = new THREE.Vector3(e.x + e.dx * e.len, 0.95, e.z + e.dz * e.len);
  FX.push({ m, t: 0, dur: 0.55, up: t => { const k = Math.min(1, t / 0.45); m.scale.x = e.len * (1 - Math.pow(1 - k, 3)); m.material.opacity = t < 0.5 ? 1 : 1 - (t - 0.5) * 2; ar.visible = k < 1; ar.position.set(e.x + e.dx * e.len * k, 0.95, e.z + e.dz * e.len * k); ar.lookAt(p1); if (t >= 1) { scene.remove(ar); m.material.dispose(); } } });
  for (let i = 1; i <= 3; i++) setTimeout(() => hitSpark(e.x + e.dx * e.len * i / 3, 0.9, e.z + e.dz * e.len * i / 3, '#fff0a0'), i * 70);
}
// درفش کاویانی (نقش ساده‌شده: زرد و سرخ و بنفش با ستاره‌ی چهارپر)
const flagTex = (() => { const c = document.createElement('canvas'); c.width = 96; c.height = 128; const g = c.getContext('2d'); const b = ['#7a2a8c', '#d8323a', '#f2b51e']; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.fillStyle = b[(i + j) % 3]; g.beginPath(); g.moveTo(j * 32 + 16, i * 32); g.lineTo(j * 32 + 32, i * 32 + 16); g.lineTo(j * 32 + 16, i * 32 + 32); g.lineTo(j * 32, i * 32 + 16); g.fill(); } g.fillStyle = '#ffe9a0'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? 9 : 26; g.lineTo(48 + Math.sin(a) * r, 56 - Math.cos(a) * r); } g.fill(); g.fillStyle = '#d8323a'; g.beginPath(); g.arc(48, 56, 6, 0, 7); g.fill(); g.strokeStyle = '#ffd35a'; g.lineWidth = 6; g.strokeRect(0, 0, 96, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const clothG = new THREE.PlaneGeometry(0.75, 1.0, 8, 1).translate(0.375, 0, 0);
function bannerFx(e) {
  const v = VIEW.get(e.id); if (!v) return;
  const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 6), new THREE.MeshStandardMaterial({ color: '#c99a3a', metalness: 0.7, roughness: 0.3, envMap: ENVT }));
  pole.position.y = 1.0; g.add(pole); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), pole.material); tip.position.y = 2.02; g.add(tip);
  const cl = new THREE.Mesh(clothG.clone(), new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide, fog: false })); cl.position.set(0.03, 1.45, 0); g.add(cl);
  const base = cl.geometry.attributes.position.array.slice(); g.position.set(-0.35, v.h * 0.35, 0); v.root.add(g);
  FX.push({ m: g, t: 0, dur: e.t, keep: true, up: t => { g.rotation.y = -v.root.rotation.y; const T = t * e.t, s = Math.min(1, T * 5) * (t > 0.9 ? (1 - t) * 10 : 1); g.scale.setScalar(Math.max(0.01, s)); const P = cl.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x = base[i * 3]; P.array[i * 3 + 2] = Math.sin(x * 6 - T * 9) * 0.09 * x; } P.needsUpdate = true; if (t >= 1) { v.root.remove(g); cl.geometry.dispose(); } } });
  const p = sim.players[e.p]; for (const id of p.units) { const w = VIEW.get(id); if (w) ringFx(w.root.position.x, w.root.position.z, '#ffd35a', 1.4, 0.5); }
  if (nearMe(v.root.position, 16)) { burst(v.root.position.x, v.h + 1.4, v.root.position.z, '#ffd35a', 18, 3); sfx('horn', v.root.position.x, v.root.position.z, 0.45); }
  skillTag(v, 'درفش کاویانی!');
}
function featherFx(e) {
  const a = VIEW.get(e.from), b = VIEW.get(e.to); if (!b) return; const x = b.root.position.x, z = b.root.position.z;
  if (a) shotFx(e.from, e.to, 'spark', 0.35, '#b8ffcf');
  setTimeout(() => { ringFx(x, z, '#9dffa8', 1.8, 0.6); burst(x, b.h * 0.7, z, '#c8ffd8', 22, 3); pillar(x, z, '#b8ffcf'); }, 330);
  sfx('gem', x, z, 0.8); skillTag(a, 'پر سیمرغ');
}
// ---------- مه دیو ----------
const fogMesh = new THREE.Mesh(new THREE.RingGeometry(1, 3.2, 96, 1), new THREE.MeshBasicMaterial({ color: '#4a1f6b', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
fogMesh.rotation.x = -Math.PI / 2; fogMesh.position.y = 0.6; fogMesh.visible = false; scene.add(fogMesh);
const fogWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5, 96, 1, true), new THREE.MeshBasicMaterial({ color: '#b46ae8', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
fogWall.position.y = 2.5; fogWall.visible = false; scene.add(fogWall);

// ---------- رابط ----------
const tags = $('tags'), tagEls = [], chestTag = document.createElement('div');
chestTag.className = 'ctag hide'; tags.appendChild(chestTag);
const v3 = new THREE.Vector3();
// ---------- نشانگر لبه‌ی صفحه: صندوقچه‌ها، تیم‌های رقیب و دیوهای بیرون از دید ----------
const EDGE = [], EDGE_N = 4, DIV_IC = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M6 4c1 6 3 9 6 10M26 4c-1 6-3 9-6 10' stroke='%23fff3d6' stroke-width='3.2' fill='none' stroke-linecap='round'/%3E%3Cellipse cx='16' cy='19' rx='9' ry='8' fill='%23fff3d6'/%3E%3Cpath d='M11 18l3 1.5M21 18l-3 1.5' stroke='%238a1020' stroke-width='2.2' stroke-linecap='round'/%3E%3Cpath d='M12 23.5q4 2.5 8 0' stroke='%238a1020' stroke-width='2' fill='none'/%3E%3C/svg%3E\")";
function edgeEl(i) {
  if (EDGE[i]) return EDGE[i];
  const d = document.createElement('div'); d.className = 'ei'; d.innerHTML = '<i class="rot"></i><span class="ic"></span><b></b>'; tags.appendChild(d);
  return (EDGE[i] = { d, rot: d.children[0], ic: d.children[1], nb: d.children[2], key: '', x: 0, y: 0, a: 0, on: false });
}
function edgeMarks(me) {
  const L = [];
  if (started && me.alive) {
    for (const ch of sim.chests) { if (!ch.on) continue; const d = Math.hypot(ch.x - me.x, ch.z - me.z); if (d < 40) L.push({ x: ch.x, z: ch.z, y: 0.8, d, pri: d, key: 'c' + ch.id, cls: 'chest', bg: `url(art/chests/${CH[ch.id]?.k || 'choobi'}.webp)`, col: '#ffd35a' }); }
    sim.players.forEach((p, i) => { if (i === MEI || !p.alive || !p.units.length) return; const d = Math.hypot(p.x - me.x, p.z - me.z); if (d > 30) return; const lead = sim.units.get(p.units[0]); L.push({ x: p.x, z: p.z, y: 1.2, d, pri: d - 10, key: 'p' + i, cls: d < 13 ? 'hot' : '', bg: lead ? `url(art/${HEROES[lead.key].art})` : 'none', col: p.color }); });
    let fn = 0; const fs = []; for (const u of sim.units.values()) { if (u.kind !== 'foe' || !(u.aggro || FOES[u.key].boss)) continue; const d = Math.hypot(u.x - me.x, u.z - me.z); if (d < 42) fs.push([d, u]); }
    fs.sort((a, b) => a[0] - b[0]);
    const G = []; for (const [d, u] of fs) { const boss = FOES[u.key].boss, g = !boss && G.find(g => !g.boss && Math.hypot(g.x - u.x, g.z - u.z) < 6); if (g) { g.n++; continue; } if (!boss && fn >= 2) continue; if (!boss) fn++; G.push({ x: u.x, z: u.z, boss, n: 1 }); L.push({ x: u.x, z: u.z, y: 1, d, pri: boss ? -99 : d - 12, g: G[G.length - 1], key: 'f' + u.id, cls: (boss ? 'boss ' : '') + (d < 12 ? 'hot' : ''), bg: DIV_IC, col: boss ? '#e8f4ff' : '#e0303f' }); }
  }
  const W = innerWidth, H = innerHeight, x0 = 36, x1 = W - 36, y0 = sim.hunt ? 108 : 136, y1 = H - 46, cx = W / 2, cy = H / 2;
  const vis = [];
  for (const c of L) { const [sx, sy] = toScreen(c.x, c.y, c.z); if (sx > 8 && sx < W - 8 && sy > 70 && sy < H - 8) continue; c.sx = sx; c.sy = sy; vis.push(c); }
  vis.sort((a, b) => a.pri - b.pri); let nc = 0; const vs = vis.filter(c => c.cls !== 'chest' || ++nc <= 2); vis.length = 0; vis.push(...vs); vis.length = Math.min(vis.length, EDGE_N);
  for (const c of vis) { const dx = c.sx - cx, dy = c.sy - cy, t = Math.min(dx > 0 ? (x1 - cx) / dx : dx < 0 ? (x0 - cx) / dx : 1e9, dy > 0 ? (y1 - cy) / dy : dy < 0 ? (y0 - cy) / dy : 1e9); c.tx = cx + dx * t; c.ty = cy + dy * t; c.a = Math.atan2(dy, dx); }
  // جدا کردن نشانگرهای روی هم
  for (let it = 0; it < 4; it++) for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
    const A = vis[i], B = vis[j]; let dx = B.tx - A.tx, dy = B.ty - A.ty, d = Math.hypot(dx, dy); if (d >= 54) continue; if (d < 1) { dx = 0; dy = 1; d = 1; }
    const k = (54 - d) / 2 / d; A.tx -= dx * k; A.ty -= dy * k; B.tx += dx * k; B.ty += dy * k;
    for (const C of [A, B]) { C.tx = Math.max(x0, Math.min(x1, C.tx)); C.ty = Math.max(y0, Math.min(y1, C.ty)); }
  }
  for (let i = 0; i < EDGE_N; i++) {
    const c = vis[i]; if (!c) { if (EDGE[i] && EDGE[i].on) { EDGE[i].on = false; EDGE[i].d.style.opacity = 0; } continue; }
    const e = edgeEl(i), tx = c.tx, ty = c.ty, a = c.a;
    if (e.key !== c.key) { e.key = c.key; e.x = tx; e.y = ty; e.a = a; e.ic.style.backgroundImage = c.bg; e.d.style.setProperty('--c', c.col); }
    else { e.x += (tx - e.x) * 0.35; e.y += (ty - e.y) * 0.35; let da = a - e.a; da = Math.atan2(Math.sin(da), Math.cos(da)); e.a += da * 0.35; }
    e.nb.textContent = c.g && c.g.n > 1 ? fa(c.g.n) : ''; e.d.className = 'ei ' + c.cls; e.on = true; e.d.style.opacity = 1;
    e.d.style.transform = `translate(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px)`; e.rot.style.transform = `rotate(${e.a.toFixed(3)}rad)`;
  }
}
// ---------- آموزش بار اول: کشیدن انگشت، سپس رفتن سمت صندوقچه ----------
let TUT = null;
function tutorial(me) {
  const el = $('tip');
  if (P.tut || !started || Q.has('auto') || !me.alive) { if (TUT !== null && !el.classList.contains('hide')) el.classList.add('hide'); return; }
  if (!TUT) TUT = { s: 0, x: me.x, z: me.z, t: 0 };
  TUT.t += 1 / 60;
  if (TUT.s === 0 && Math.hypot(me.x - TUT.x, me.z - TUT.z) > 4) { TUT.s = 1; sfx('click'); }
  if (TUT.s === 1 && me.opened > 0) { P.tut = 1; save(); el.classList.add('hide'); return; }
  el.className = TUT.s === 0 ? 's0' : 's1';
  el.lastChild.textContent = TUT.s === 0 ? 'انگشتت را روی صفحه بکش تا تیمت راه برود' : 'برو کنار صندوقچه؛ با سکه باز می‌شود و قهرمان تازه می‌دهد';
}
// ---------- به‌روزرسانی خودکار: نسخه‌ی تازه که منتشر شد، بازی در منو خودش را تازه می‌کند ----------
const VER = document.querySelector('meta[name=tg-ver]')?.content; let NEWVER = false;
function inMenu() { return !started && !$('menu').classList.contains('hide'); }
function applyUpdate() { const t = $('upd'); t.classList.remove('hide'); setTimeout(() => location.reload(), 1300); }
async function checkVer() {
  if (!VER || NEWVER || !navigator.onLine) return;
  try { const j = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json(); if (j.v && j.v !== VER) { NEWVER = true; if (inMenu()) applyUpdate(); } } catch (e) { }
}
// نسخه‌ی اندروید: فایل تازه روی سایت بازی؟ پیشنهاد دریافت (نصب روی همین برنامه، پیشرفت می‌ماند)
const PAGES = 'https://parhamnabavi1818-hub.github.io/team-ghahreman/';
async function checkApk() {
  if (!window.TGApp || !TGApp.versionCode || checkApk.shown || !inMenu()) return;
  try {
    const j = await (await fetch(PAGES + 'apk/apk.json?t=' + Date.now(), { cache: 'no-store' })).json();
    if (j.code > TGApp.versionCode()) {
      checkApk.shown = 1; $('apkT').textContent = `نسخه‌ی ${fa(j.name)} • ${fa(j.mb)} مگابایت`; $('apku').classList.remove('hide'); sfx('upgrade');
      $('apkY').onclick = () => { TGApp.openUrl(PAGES + j.url); $('apku').classList.add('hide'); };
      $('apkN').onclick = () => { $('apku').classList.add('hide'); sfx('click'); };
    }
  } catch (e) { }
}
// نسخه‌ی فروشگاه (بازار/مایکت): به‌روزرسانی فقط از خود فروشگاه، بدون پیشنهاد فایل بیرونی
const STORE = (() => { try { return (window.TGApp && TGApp.store && TGApp.store()) || ''; } catch (e) { return ''; } })();
if (window.TGApp && !STORE) { setTimeout(checkApk, 5000); setInterval(checkApk, 600000); }
// سرور چندنفره در دسترس است؟ اگر نه، نبرد آنلاین «به‌زودی» و برگه‌ی دوستان یک پیام ساده نشان می‌دهد
let MPOK = true;
async function probeMP() {
  let ok = false;
  try { const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 7000); const r = await fetch(MPBASE + 'me', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}', signal: ctl.signal, cache: 'no-store' }); clearTimeout(tm);
    const d = await r.json().catch(() => ({})); ok = r.status < 500 && r.status !== 404 && !(d && d.error === 'auth') && ('err' in d || r.ok); } catch (e) { }
  MPOK = ok; MODES.online.soon = !ok;
  if (!ok && P.mode === 'online') { P.mode = 'classic'; save(); }
  try { renderMenu(); renderSoc(); } catch (e) { }
}
if (VER) { setTimeout(checkVer, 4000); setInterval(checkVer, 180000); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVer(); }); }
function toScreen(x, y, z) { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight, v3.z < 1]; }
function floatText(x, y, z, txt, cls) { if (tags.childElementCount > 60) return; const [sx, sy, ok] = toScreen(x, y, z); if (!ok) return; const d = document.createElement('div'); d.className = 'dmg ' + (cls || ''); d.textContent = txt; d.style.left = sx + 'px'; d.style.top = sy + 'px'; tags.appendChild(d); setTimeout(() => d.remove(), 800); }
let bannerT = 0, toastT = 0;
// شمارنده‌ی بالای صفحه با رسیدن سکه/گوهر می‌پرد
function bump(id) { const el = $(id)?.parentElement; if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function banner(t, d, sec = 2.6) { if (QUIET) return; $('bT').textContent = t; $('bD').textContent = d || ''; $('banner').classList.add('on'); bannerT = sec; }
function toast(t, sec = 1.4) { $('toast').textContent = t; $('toast').classList.add('on'); toastT = sec; }
// کارت انتخاب قهرمان: رنگ نقش، سطح، سه خانه‌ی «زرین شدن»، نام توان ویژه؛ کارت انتخاب‌شده بالا می‌پرد
const ROLEC = { rostam: '#c2452f', arash: '#3f9a3a', gordafarid: '#8c4ad0', kaveh: '#e07a1f', zal: '#2aa8a0', jamshid: '#d9a21a' };
let PICKT = 0;
function showPick(keys) {
  const el = $('pick'); clearTimeout(PICKT); el.innerHTML = ''; el.className = '';
  const me = sim.players[MEI];
  keys.forEach((k, i) => {
    const h = HEROES[k], have = me.units.map(id => sim.units.get(id)).filter(u => u && u.key === k && !u.gold).length, lv = (me.lv && me.lv[k]) || 1;
    const c = document.createElement('div'); c.className = 'card' + (have === 2 ? ' gold' : ''); c.style.setProperty('--rc', ROLEC[k] || '#2a4f8f');
    c.style.animationDelay = (i * 0.07) + 's'; c.style.setProperty('--rot', ((i - (keys.length - 1) / 2) * 3.5) + 'deg');
    const pips = [0, 1, 2].map(j => `<i class="${j < have ? 'on' : j === have ? 'nx' : ''}"></i>`).join('');
    c.innerHTML = `${have === 2 ? '<span class="x3">زرین می‌شود!</span>' : ''}<div class="pv"><img src="art/${h.art}" onerror="this.style.visibility='hidden'"><b class="lvb">${fa(lv)}</b><span class="ab">${h.abFa}</span></div><h3>${h.fa}</h3><small>${h.role}</small><div class="pips">${pips}</div><div class="bar"><i></i></div>`;
    c.onpointerdown = e => { e.stopPropagation(); if (el.classList.contains('done')) return; if (NET) NET.pick(i); else sim.choose(me, i); pickOut(i); sfx('pick'); };
    el.appendChild(c);
  });
}
function pickOut(i) {
  const el = $('pick'); if (el.classList.contains('hide') || el.classList.contains('done')) return;
  el.classList.add('done'); [...el.children].forEach((c, j) => c.classList.add(j === i ? 'chosen' : 'out'));
  PICKT = setTimeout(() => el.classList.add('hide'), 420);
}
// خبر نبرد: چه کسی چه کسی را از میدان بیرون کرد
const pTag = id => { const p = sim.players[id]; return p ? `<b style="color:${p.color}">${id === MEI ? 'تو' : esc(p.name)}</b>` : ''; };
function feed(html) {
  if (QUIET) return; const f = $('feed'), d = document.createElement('div'); d.innerHTML = html; f.prepend(d);
  while (f.children.length > 2) f.lastChild.remove(); setTimeout(() => d.classList.add('out'), 3800); setTimeout(() => d.remove(), 4300);
}
function rankBoard() {
  const r = sim.rank(), el = $('board'); let h = '';
  r.slice(0, 5).forEach((p, i) => { h += `<div class="${p.id === MEI ? 'me' : ''}"><span><span class="c" style="background:${p.color}"></span>${fa(i + 1)}. ${esc(p.name)}</span><span>${fa(p.gems)}</span></div>`; });
  const myI = r.findIndex(p => p.id === MEI); if (myI > 4) h += `<div class="me"><span>${fa(myI + 1)}. ${esc(r[myI].name)}</span><span>${fa(r[myI].gems)}</span></div>`;
  el.innerHTML = h;
}

// ---------- صدا (ساخته‌شده با کد، بدون فایل) ----------
const VIB = { merge: 60, bad: 40, chest: 20, slam: 25 };
// صدا با بلندی متناسب با فاصله از سر تیم من (x,z اختیاری)
function sfx(k, x, z, v = 1) {
  if (QUIET) return;
  try { if (window.TGApp && VIB[k] && setv('shake')) TGApp.vibrate(VIB[k]); } catch (e) { }
  let a = v; if (x !== undefined && sim) { const me = sim.players[MEI]; const d = Math.hypot(x - me.x, z - me.z); a *= d < 5 ? 1 : Math.max(0, 1 - (d - 5) / 15); }
  try { sound(k, a); } catch (e) { }
}

// ---------- ورودی: دسته‌ی لمسی هر جای صفحه + صفحه‌کلید ----------
const input = { x: 0, z: 0, keys: new Set(), joy: null };
const joy = $('joy'), knob = joy.firstElementChild;
canvas.addEventListener('pointerdown', e => { input.joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; joy.classList.remove('hide'); knob.style.transform = ''; });
addEventListener('pointermove', e => {
  const j = input.joy; if (!j || e.pointerId !== j.id) return;
  let dx = e.clientX - j.x, dy = e.clientY - j.y; const l = Math.hypot(dx, dy), m = 46;
  // دسته‌ی شناور: اگر انگشت از لبه بیرون رفت، پایه دنبالش می‌آید تا برگشتن جهت فوری باشد
  if (l > m) { j.x = e.clientX - dx / l * m; j.y = e.clientY - dy / l * m; dx = dx / l * m; dy = dy / l * m; joy.style.left = j.x + 'px'; joy.style.top = j.y + 'px'; }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  // منطقه‌ی مرده‌ی نرم: بدون پرش از صفر به سرعت
  const ll = Math.hypot(dx, dy); if (ll < 5) { input.x = input.z = 0; return; } const k = Math.min(1, (ll - 5) / 24) / ll; input.x = dx * k; input.z = dy * k;
});
const endJoy = e => { if (input.joy && e.pointerId === input.joy.id) { input.joy = null; input.x = input.z = 0; joy.classList.add('hide'); } };
addEventListener('pointerup', endJoy); addEventListener('pointercancel', endJoy);
addEventListener('keydown', e => input.keys.add(e.key.toLowerCase())); addEventListener('keyup', e => input.keys.delete(e.key.toLowerCase()));
function readInput() {
  let x = input.x, z = input.z; const k = input.keys;
  if (k.has('arrowleft') || k.has('a')) x -= 1; if (k.has('arrowright') || k.has('d')) x += 1; if (k.has('arrowup') || k.has('w')) z -= 1; if (k.has('arrowdown') || k.has('s')) z += 1;
  const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
  return [x, z];
}

// ---------- حلقه‌ی بازی ----------
let MEI = 0, NET = null, QUIET = false, CAMSNAP = false, SEED0 = 0, SQMAX = 0;   // جایگاه من در مسابقه (چندنفره: هر جایی) و اتصال شبکه
let paused = false, sim = null, acc = 0, last = 0, camPos = new THREE.Vector3(0, 30, 30), camLook = new THREE.Vector3(), camLead = new THREE.Vector3(), started = false, startKey = 'rostam';
if (Q.has('hero') && HEROES[Q.get('hero')]) startKey = Q.get('hero');   // آزمون: ?hero=zal&auto
function clearMatch() { $('feed').innerHTML = ''; for (const J of JR) J && scene.remove(J.m); JR.length = 0;
  TUT = null; $('tip').classList.add('hide');
  for (const v of VIEW.values()) scene.remove(v.root); VIEW.clear(); for (const v of DEAD) scene.remove(v.root); DEAD.length = 0; for (const p of PK.values()) scene.remove(p.g); PK.clear(); for (const c of CH) c && scene.remove(c.g); CH.length = 0; for (const f of FLY) scene.remove(f.m); FLY.length = 0;
  for (const f of FX) scene.remove(f.m); FX.length = 0; tags.querySelectorAll('.tag').forEach(t => t.remove()); tagEls.length = 0; chestTag.className = 'ctag hide';
  fogMesh.visible = fogWall.visible = false; ['top', 'res', 'board', 'emo', 'emoBar', 'resp', 'vs'].forEach(i => $(i).classList.add('hide')); for (const b of EMOS) b.el.remove(); EMOS.length = 0; sim = null;
  if (NET) { NET.on = false; NET = null; } MEI = 0; $('cd').classList.add('hide'); $('netw').classList.add('hide'); PO.x = PO.z = 0; PO.buf.length = 0;
}
function newMatch(mi) {
  clearMatch(); stageOff(); music('battle');
  const mode = MODES[P.mode] && !MODES[P.mode].soon && !MODES[P.mode].online ? MODES[P.mode] : MODES.classic;
  if (mi) { MEI = mi.me; NET = new NetMatch(mi); NET.onEmote = showEmote; sim = new Match(mi.seed, { humans: mi.hu, sec: mi.sec, botLv: mi.botLv }); $('cd').classList.remove('hide'); }   // چندنفره: همه با یک بذر و یک فهرست بازیکن
  else sim = new Match(SEED0 = Q.has('seed') ? +Q.get('seed') : (Date.now() & 0xffff), { start: startKey, event: Q.get('event') || undefined, allBots: Q.has('auto'), sec: Q.has('auto') ? undefined : mode.sec, mode: Q.get('mode') || (mode.hunt ? 'hunt' : undefined), lv: levels(), botLv: Math.max(1, Math.round(avgLv())) });
  useMap(Q.get('map') || mapOf(mi ? mi.seed : SEED0)); SQMAX = 0;   // نقشه از بذر: در چندنفره همه یک نقشه
  for (const u of sim.units.values()) makeUnit(u); for (const pk of sim.pickups) makePickup(pk); for (const ch of sim.chests) makeChest(ch); for (const j of sim.jars || []) makeJar(j);
  tags.querySelectorAll('.tag').forEach(t => t.remove()); tagEls.length = 0;
  for (const p of sim.players) { const t = document.createElement('div'); t.className = 'tag'; t.style.color = p.color; tags.appendChild(t); tagEls.push(t); }
  ['top', 'res', 'board', 'emo'].forEach(i => $(i).classList.toggle('hide', i === 'board' && !!sim.hunt));
  sim.ev.length = 0; if (sim.hunt) banner('شکار دیو', 'ده موج دیو در راه است؛ سکه جمع کن، گروهت را بزرگ کن و زنده بمان', Q.has('auto') ? 3.2 : 5.6); else banner('رویداد: ' + sim.event.fa, sim.event.d, Q.has('auto') ? 3.2 : 5.6);
  const me = sim.players[MEI]; camLook.set(me.x, 0, me.z); camPos.set(me.x, 12, me.z + 9);
  started = true; if (!Q.has('auto')) showVs(!!mi);
}
const FLY = []; let shakeT = 0, shakeA = 0;
function shake(a, t) { if (P.shake === false) return; shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); }
function nearMe(p, d) { const me = sim.players[MEI]; return (p.x - me.x) ** 2 + (p.z - me.z) ** 2 < d * d; }
function handleEvents() { if (started && sim.players[MEI]) SQMAX = Math.max(SQMAX, sim.players[MEI].units.length);
  const me = sim.players[MEI];
  for (const e of sim.ev) {
    switch (e.type) {
      case 'spawn': { const u = sim.units.get(e.id); if (u && !VIEW.has(u.id)) { const v = makeUnit(u); if (u.kind === 'hero' && sim.t > 0.1) { v.drop = 1; ringFx(u.x, u.z, '#ffe9a0', 2, 0.5); if (nearMe({ x: u.x, z: u.z }, 16)) burst(u.x, 0.8, u.z, '#fff0b8', 14, 3); } } break; }
      case 'gone': { const v = VIEW.get(e.id); if (v) { dropView(v); VIEW.delete(e.id); } break; }
      case 'die': { const v = VIEW.get(e.id); if (v) { VIEW.delete(e.id); if (v.bar) v.bar.g.visible = false; v.flash = 0; for (const m of v.mats) m.userData.FL.value = 0; if (v.boss && nearMe(v.root.position, 20)) { hitStop(0.22); shake(0.5, 0.5); } v.dead = 1.6; DEAD.push(v); play(v, 'die', true); if (nearMe(v.root.position, 16)) setTimeout(() => { poof(v.root.position.x, 0.4, v.root.position.z); soul(v.root.position.x, v.root.position.z, v.foe ? '#ffb27a' : '#e8dcff'); }, 650); } if (e.kind === 'foe' && FOES[e.key]?.boss && e.ko >= 0 && !sim.hunt) { feed(`${pTag(e.ko)} <span>دیو سپید را از پا درآورد!</span>`); if (e.ko === MEI) banner('دیو سپید را شکست دادی!', 'گوهرهایش را جمع کن', 2.2); } if (e.kind === 'hero' && e.owner === MEI) sfx('bad'); else if (v) sfx('pop', v.root.position.x, v.root.position.z, 0.8); break; }
      case 'hit': case 'shot': { const v = VIEW.get(e.from); if (v) { const kd = e.type === 'shot' ? 'ranged' : 'melee'; if (!(v.armT > 0)) { play(v, kd, true); if (v.mixer && v.cur) v.cur.time = Math.max(0, hitT(v) - 0.07); v.atk = v.boss ? 0.9 : 0.5; } v.armT = 0; v.kd = kd; v.to = e.to; v.lastA = performance.now(); v.lunge = e.type === 'shot' ? 0.6 : 1; if (v.boss && nearMe(v.root.position, 18)) { const q = v.root.position, y = v.root.rotation.y, bx = q.x + Math.sin(y) * 2.2, bz = q.z + Math.cos(y) * 2.2; ringFx(bx, bz, '#ffd9a0', 4.5, 0.4); shake(0.22, 0.2); for (let i = 0; i < 9; i++) dust(bx + Math.cos(i * 0.7) * 1.3, bz + Math.sin(i * 0.7) * 1.3); } } const fu = sim.units.get(e.from); if (e.type === 'shot') { shotFx(e.from, e.to, e.kind, e.t); if (fu) sfx(e.kind === 'arrow' ? 'shoot' : 'magic', fu.x, fu.z, fu.owner === MEI ? 0.8 : 0.5); } else if (fu) { const mine = fu.owner === MEI, fx = fu.x, fz = fu.z; const tu = sim.units.get(e.to); if (tu && v && nearMe(v.root.position, 16)) slashFx(v, fu, tu); sfx('swing', fx, fz, mine ? 0.7 : 0.4); setTimeout(() => sfx('hit', fx, fz, mine ? 1 : 0.5), 90); } break; }
      case 'slam': ringFx(e.x, e.z, e.gold ? '#ffd35a' : '#ffe9a0', 3.2, 0.45); if (Math.hypot(e.x - me.x, e.z - me.z) < 14) { sfx('slam', e.x, e.z); shake(0.18, 0.15); if (Math.hypot(e.x - me.x, e.z - me.z) < 6) hitStop(0.06); for (let i = 0; i < 5; i++) dust(e.x + Math.cos(i * 1.26) * 1.2, e.z + Math.sin(i * 1.26) * 1.2); } break;
      case 'dmg': { const v = VIEW.get(e.id); const u = sim.units.get(e.id); if (v && u && (u.owner === MEI || Math.hypot(u.x - me.x, u.z - me.z) < 10)) { floatText(u.x, v.h + 0.3, u.z, fa(e.n), (u.owner === MEI ? 'hurt' : e.own === MEI ? 'deal' : '') + (e.n >= 45 ? ' big' : '')); v.flash = 1; v.lastHit = performance.now(); { const dx = u.x - e.bx, dz = u.z - e.bz, dl = Math.hypot(dx, dz) || 1, k = v.boss ? 0.06 : Math.min(0.42, 0.14 + e.n / 160); v.kx += dx / dl * k; v.kz += dz / dl * k; } { const dx = u.x - e.bx, dz = u.z - e.bz, dl = Math.hypot(dx, dz) || 1; impact(u.x, v.h * 0.55, u.z, u.owner === MEI ? '#ff9a5a' : v.foe ? '#ffd27a' : '#ff8a6a', 0.7 + Math.min(1.5, e.n / 30), { x: dx / dl, z: dz / dl }); } v.hitT = 0.14; if (v.hero && v.atk <= 0 && !u.moving) { play(v, 'hit', true); v.atk = 0.3; } } break; }
      case 'heal': { const u = sim.units.get(e.id); if (u && u.owner === MEI) ringFx(u.x, u.z, '#9dffa8', 4, 0.6); break; }
      case 'drop': { const pk = sim.pickups.find(p => p.id === e.id); if (pk) makePickup(pk, true); break; }
      case 'pick': { const p = PK.get(e.id); if (p) { PK.delete(e.id); p.sh.visible = false; const from = p.g.position.clone(); from.y = p.m.position.y; p.m.position.y = 0; FLY.push({ m: p.g, t: 0, from, pl: sim.players[e.p], gem: p.type === 'gem', mine: e.p === MEI }); } if (e.p === MEI) sfx(e.kind === 'gem' ? 'gem' : 'coin'); break; }
      case 'jar': jarBreak(e); break;
      case 'jarUp': jarUp(e); break;
      case 'chest': { const c = CH[e.id]; if (c) { c.openT = 0; c.boom = 0; c.glow.visible = false; } if (e.p === MEI && !me.bot) { sfx('chest'); showPick(e.pick); } break; }
      case 'chestOn': { const c = CH[e.id]; if (c) { c.openT = -1; c.glow.visible = true; c.popT = 0; if (nearMe(c.g.position, 16)) burst(c.g.position.x, 0.8, c.g.position.z, '#fff0b8', 12, 3); } break; }
      case 'picked': if (e.p === MEI) { const c = [...$('pick').children].findIndex(x => x.querySelector('h3')?.textContent === HEROES[e.key]?.fa); pickOut(c); } break;
      case 'merge': { const u = sim.units.get(e.id); const old = VIEW.get(e.id); if (old) { dropView(old); VIEW.delete(e.id); } if (u) { makeUnit(u); ringFx(u.x, u.z, '#ffd35a', 5, 0.8); if (nearMe({ x: u.x, z: u.z }, 18)) { pillar(u.x, u.z); burst(u.x, 1.2, u.z, '#ffd35a', 30, 5); } } if (e.p === MEI) { shake(0.35, 0.25); sfx('merge'); banner(HEROES[e.key].fa + ' زرین شد!', 'سه قهرمان یکسان یکی شدند', 1.8); } break; }
      case 'need': if (toastT <= 0) toast(`برای این صندوقچه ${fa(e.cost)} سکه لازم است`); break;
      case 'full': if (toastT <= 0) toast('گروهت پر است'); break;
      case 'wipe': if (e.by >= 0) botEmote(e.by, [1, 5, 3]); botEmote(e.p, [2, 4]);
        if (!sim.hunt) feed(e.by >= 0 ? `${pTag(e.by)}<i class="swd"></i>${pTag(e.p)}` : `${pTag(e.p)} <span>از میدان بیرون شد</span>`);
        if (e.by === MEI && !sim.hunt) { const v = sim.players[e.p]; banner('شکستش دادی!', `گروه ${esc(v.name)} از میدان بیرون شد`, 1.7); sfx('merge', undefined, undefined, 0.7); shake(0.25, 0.2); } if (e.p === MEI) { banner('گروهت شکست خورد', e.lose ? `${fa(e.lose)} گوهر روی زمین ریخت` : 'چند لحظه‌ی دیگر برمی‌گردی', 2.4); $('pick').classList.add('hide'); } break;
      case 'boss': shake(0.6, 0.5); if (!sim.hunt) banner('دیو سپید آمد!', 'وسط باغ، کنار حوض. گوهر زیادی دارد', 2.8); break;
      case 'pierce': { pierceFx(e); const v = VIEW.get(e.from); sfx('shoot', e.x, e.z); sfx('magic', e.x, e.z, 0.7); skillTag(v, 'تیر آرش!'); if (nearMe({ x: e.x, z: e.z }, 6)) shake(0.08, 0.12); break; }
      case 'dash': { const v = VIEW.get(e.id); for (let i = 0; i < 5; i++) { const k = i / 4; dust(e.x0 + (e.x1 - e.x0) * k, e.z0 + (e.z1 - e.z0) * k); } if (v) { v.spin = 1; ringFx(e.x1, e.z1, e.gold ? '#ffd35a' : '#ffffff', 2.0, 0.32); skillTag(v, 'یورش!'); } sfx('swing', e.x1, e.z1); setTimeout(() => sfx('swing', e.x1, e.z1, 0.8), 120); if (nearMe({ x: e.x1, z: e.z1 }, 6)) hitStop(0.04); break; }
      case 'banner': bannerFx(e); break;
      case 'feather': featherFx(e); break;
      case 'chain': setTimeout(() => { if (sim) { shotFx(e.a, e.b, 'spark', e.t, '#ffd35a'); const v = VIEW.get(e.a); if (v) sfx('magic', v.root.position.x, v.root.position.z, 0.5); } }, e.d0 * 1000); break;
      case 'wave': shake(0.25, 0.3); sfx('horn'); banner(`موج ${fa(e.n)} از ${fa(e.last)}`, e.n === e.last ? 'دیو سپید با سپاهش آمد!' : 'دیوچه‌ها از دروازه‌ها می‌آیند', 2.2); break;
      case 'rain': ringFx(0, 0, '#c58cff', 30, 1.2); break;
      case 'end': endMatch(e.rank); break;
    }
  }
  sim.ev.length = 0;
}
const DEAD = [];
function endMatch(rank) {
  started = false; $('pick').classList.add('hide');
  for (const id of sim.players[rank[0]].units) { const v = VIEW.get(id); if (v) play(v, 'win'); }
  const pos = rank.indexOf(MEI);
  const won = sim.hunt ? sim.hunt.win : pos < 3; music(null); setTimeout(() => sfx(won ? 'win' : 'lose'), 900);
  setTimeout(() => {
    $('endT').textContent = sim.hunt ? (sim.hunt.win ? 'دیوها شکست خوردند!' : `تا موج ${fa(sim.hunt.wave)} دوام آوردی`) : pos === 0 ? 'پیروز شدی!' : pos < 3 ? `نفر ${fa(pos + 1)} شدی` : `نفر ${fa(pos + 1)}`;
    const me = sim.players[MEI], keys = me.units.map(id => sim.units.get(id)?.key).filter(Boolean);
    const rk = sim.hunt ? (sim.hunt.win ? 0 : 7 - Math.min(6, Math.max(0, sim.hunt.wave - 2))) : pos;
    const R = Q.has('auto') ? null : reward(rk, me.gems, keys.length ? keys : [startKey]);
    const QD = Q.has('auto') ? [] : questTick({ top3: !sim.hunt && pos < 3, win: !sim.hunt && pos === 0, gems: me.gems, kills: me.kills, opened: me.opened, size: SQMAX, start: startKey, wave: sim.hunt ? sim.hunt.wave : 0 });
    $('endList').classList.toggle('hide', !!sim.hunt);
    $('endRew').innerHTML = R ? `<div class="it"><i class="coin2"></i><span dir="ltr">+${fa(R.coins)}</span></div><div class="it" style="animation-delay:.12s"><i class="tro"></i><span dir="ltr">${R.tro >= 0 ? '+' : '−'}${fa(Math.abs(R.tro))}</span></div>` : '';
    $('endCards').innerHTML = R ? Object.entries(R.cards).map(([k, n], i) => `<div class="card2" style="animation-delay:${0.25 + i * 0.1}s"><div style="background-image:url(art/${HEROES[k].art})"></div><b dir="ltr">+${fa(n)}</b></div>`).join('') : '';
    $('endList').innerHTML = rank.map((id, i) => { const p = sim.players[id]; return `<div class="${id === MEI ? 'me' : ''}"><span>${fa(i + 1)}. ${esc(p.name)}</span><span>${fa(p.gems)} گوهر</span></div>`; }).join('');
    const top = sim.hunt ? [{ id: MEI, key: keys[0] || startKey, gold: false, name: me.name, gems: me.gems, win: sim.hunt.win }]
      : rank.slice(0, 3).map(id => { const p = sim.players[id], k = (p.lastKeys && p.lastKeys[0]) || { key: p.start }; return { id, key: k.key || p.start, gold: !!k.gold, name: p.name, gems: p.gems, color: p.color, win: true }; });
    podiumOn(top, pos);
    $('endQ').innerHTML = QD.map((x, i) => `<div class="qd" style="animation-delay:${0.5 + i * 0.25}s"><i class="qi"></i><span>مأموریت کامل شد: ${qText(x)}</span></div>`).join('');
    if (QD.length) setTimeout(() => sfx('upgrade', undefined, undefined, 0.5), 700);
    $('end').classList.add('pod'); $('end').classList.remove('hide');
  }, 1800);
}
// درون‌یابی بین دو گام منطق (۳۰ بار در ثانیه) برای حرکت روان در ۶۰ فریم
function snapPrev() { for (const u of sim.units.values()) { u.px = u.x; u.pz = u.z; } for (const p of sim.players) { p.px = p.x; p.pz = p.z; } }
const lerpX = (o, a) => o.px === undefined ? o.x : o.px + (o.x - o.px) * a, lerpZ = (o, a) => o.pz === undefined ? o.z : o.pz + (o.z - o.pz) * a;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const tmpV = new THREE.Vector3(), FR = new THREE.Frustum(), PM = new THREE.Matrix4(), SPH = new THREE.Sphere(new THREE.Vector3(), 2.2);
let HS = 0;   // مکث ضربه (hit-stop)
function hitStop(s) { HS = Math.max(HS, s); }
function frame(now) {
  requestAnimationFrame(frame);
  if (frame.freeze) return;   // برای عکس‌گیری آزمون: دوربین دستی
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  if (!document.hidden && !Q.has('shot')) perfTick(dt);
  if (POD.on) { podFrame(dt, now); POST.render(scene, camera); return; }
  if (STG.on) { stageFrame(dt, now); POST.render(scene, camera); return; }
  if (sim && started && !paused) {
    const me = sim.players[MEI];
    if (NET) netStep(dt, me);
    else {
      if (!me.bot) { const [x, z] = readInput(); me.ix = x; me.iz = z; }
      if (vsTick(dt)) acc = 0; else if (HS > 0) HS -= dt; else acc += dt; let n = 0; while (acc >= 1 / 30 && n++ < 4) { snapPrev(); sim.step(1 / 30); acc -= 1 / 30; handleEvents(); if (!started) break; }
      if (acc > 1 / 30) acc = 1 / 30;
    }
    if (me.pick) { const bar = $('pick').querySelectorAll('.bar i'); bar.forEach(b => b.style.width = (me.pickT / 8 * 100) + '%'); }
    // زمان و منابع
    const L = Math.ceil(sim.left), fr = sim.fogR();
    $('timer').textContent = sim.hunt ? `موج ${fa(sim.hunt.wave)}/${fa(sim.hunt.last)}` : fa(Math.floor(L / 60)) + ':' + fa(String(L % 60).padStart(2, '0')); $('timer').classList.toggle('fog', sim.left <= sim.fogStart);
    $('gems').textContent = fa(me.gems); $('coins').textContent = fa(me.coins);
    if ((frame.bt = (frame.bt || 0) - dt) <= 0) { frame.bt = 0.5; rankBoard(); }
    fogMesh.visible = fogWall.visible = fr < RULES.arenaR; if (fogMesh.visible) { fogMesh.scale.setScalar(fr); fogWall.scale.set(fr, 1, fr); }
  }
  if (sim) {
    const AL = started && !paused ? Math.min(1, acc * 30) : 1;
    // یگان‌ها (بیرون از دید دوربین: نه کشیده می‌شوند و نه انیمیشن می‌گیرند؛ برای روانی گوشی)
    predict(dt, sim.players[MEI]);
    camera.updateMatrixWorld(); FR.setFromProjectionMatrix(PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const v of VIEW.values()) {
      const u = sim.units.get(v.id); if (!u) continue;
      let ux = lerpX(u, AL), uz = lerpZ(u, AL); if (u.owner === MEI && NET) { ux += PO.x; uz += PO.z; }
      SPH.center.set(ux, 1, uz); SPH.radius = 1.2 + v.h; const vis = FR.intersectsSphere(SPH); v.root.visible = vis;
      if (!vis) { v.root.position.set(ux, 0, uz); continue; }
      const r = v.root, px0 = r.position.x, pz0 = r.position.z;
      if (v.fresh === undefined) { v.fresh = 0; r.position.set(ux, 0, uz); }
      else { const k = damp(22, dt); r.position.x += (ux - r.position.x) * k; r.position.z += (uz - r.position.z) * k; }   // نرم‌کردن لرزش کوچک هل‌دادن یگان‌ها
      const sp = Math.hypot(r.position.x - px0, r.position.z - pz0) / Math.max(dt, 1e-3); v.spd = (v.spd || 0) + (sp - (v.spd || 0)) * damp(10, dt);
      if (v.spd > 1.1) v.runS = true; else if (v.spd < 0.45) v.runS = false;   // آستانه‌ی دوگانه: بین ایستادن و دویدن پرپر نزند
      const yaw = Math.atan2(u.fx, u.fz); let d = yaw - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); const dy = d * damp(14, dt); r.rotation.y += dy;
      // خم شدن در پیچ، گام ضربه، فرود از آسمان
      v.bank += ((v.runS ? Math.max(-0.35, Math.min(0.35, -dy / Math.max(dt, 1e-3) * 0.045)) : 0) - v.bank) * Math.min(1, dt * 10); v.body.rotation.z = v.bank;
      let oz = 0, oy = 0; if (v.lunge > 0) { v.lunge = Math.max(0, v.lunge - dt * 3.2); const t = 1 - v.lunge; oz = Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.28 * v.h / 1.5; }
      if (v.drop > 0) { v.drop = Math.max(0, v.drop - dt * 2.6); oy = v.drop * v.drop * 4.5; if (v.drop === 0) { v.hitT = 0.14; dust(r.position.x, r.position.z); dust(r.position.x + 0.3, r.position.z - 0.2); } }
      const kd = damp(9, dt); v.kx -= v.kx * kd; v.kz -= v.kz * kd; const cy = Math.cos(r.rotation.y), sy = Math.sin(r.rotation.y);
      v.body.position.set(v.kx * cy - v.kz * sy, v.by + oy, oz + v.kx * sy + v.kz * cy);
      if (v.spin > 0) { v.spin = Math.max(0, v.spin - dt / 0.38); v.body.rotation.y = (1 - Math.pow(v.spin, 2)) * Math.PI * 2; if (v.spin === 0) v.body.rotation.y = 0; }
      v.atk -= dt; if (v.armT > 0) v.armT -= dt;
      // آمادگی پیش از ضربه: کلیپ درست به اندازه‌ی زمان بالا بردن سلاح زودتر آغاز می‌شود تا برخورد با آسیب هم‌زمان باشد
      if (v.mixer && v.kd && !(v.armT > 0) && v.atk <= 0.12 && u.cd > 0.03 && u.cd <= hitT(v) / 1.35 && performance.now() - v.lastA < 2500) { const tu = sim.units.get(v.to); if (tu && Math.hypot(tu.x - u.x, tu.z - u.z) < v.info.range * 1.25 + 0.6) { play(v, v.kd, true); v.cur.time = Math.max(0, hitT(v) - u.cd * 1.35); v.armT = u.cd + 0.15; v.atk = u.cd + (v.boss ? 0.7 : 0.35); } }
      if (v.atk <= 0) play(v, v.runS ? 'run' : 'idle');
      if (v.cur && v.runS && v.cur === v.acts.Run) v.cur.timeScale = Math.max(0.7, Math.min(1.5, v.spd / 4.4 / (v.h / 2.2)));   // گام پا هم‌اندازه‌ی سرعت واقعی
      if (!v.mixer) { v.bob += dt * (u.moving ? 14 : 4); v.body.position.y = Math.abs(Math.sin(v.bob)) * (u.moving ? 0.18 : 0.04); }
      if (v.mixer) v.mixer.update(HS > 0 ? dt * 0.08 : dt);
      if (v.flash > 0 || v.fl0) { v.flash = Math.max(0, v.flash - dt * 10); v.fl0 = v.flash > 0; for (const m of v.mats) m.userData.FL.value = v.flash * v.flash * 0.6; }
      if (v.bar) updBar(v, u, dt);
      if (v.spark) v.spark.rotation.y += dt * 2;
      if (v.hitT > 0 || v.hk) { v.hitT = Math.max(0, v.hitT - dt); const k = v.hitT / 0.14; v.hk = k > 0; v.body.scale.set(v.bs.x * (1 + 0.14 * k), v.bs.y * (1 - 0.12 * k), v.bs.z * (1 + 0.14 * k)); }
      if (v.runS && stepsOn() && sp * dt < 2) { const sc = Math.max(0.6, Math.min(1.7, v.h / 1.9)) * (v.boss ? 1.25 : 1); v.stD = (v.stD || 0) + sp * dt; if (v.stD > 0.6 * sc) { v.stD = 0; v.stL = !v.stL; if (nearMe(r.position, 26)) footstep(r.position.x, r.position.z, r.rotation.y, sc, v.stL); } }
      if (v.hero && v.runS && (v.dustT -= dt) <= 0) { v.dustT = 0.18 + Math.random() * 0.08; dust(r.position.x, r.position.z); }
    }
    for (let i = DEAD.length - 1; i >= 0; i--) { const v = DEAD[i]; v.dead -= dt; if (v.mixer) v.mixer.update(dt); if (v.dead < 0.5) v.root.position.y -= dt * 1.2; if (v.dead <= 0) { dropView(v); DEAD.splice(i, 1); } }
    for (const pk of sim.pickups) {   // سکه و گوهر: پرش بیرون آمدن، شناوری، چرخش و سایه‌ی هماهنگ
      const p = PK.get(pk.id); if (!p) continue; p.g.position.x = pk.x; p.g.position.z = pk.z;
      let y = 0.62 + Math.sin(now / 320 + p.ph) * 0.1, s = 1;
      if (p.t < 1) { p.t = Math.min(1, p.t + dt / 0.5); const k = p.t; y = 0.62 + Math.sin(k * Math.PI) * 1.3 * (1 - k * 0.3); s = easeBack(Math.min(1, k * 1.6)); }
      p.m.position.y = y; p.m.scale.setScalar(s); p.m.rotation.y += dt * (p.type === 'coin' ? 3.2 : 1.6);
      p.sh.scale.setScalar((p.type === 'coin' ? 0.75 : 0.9) * (1.15 - (y - 0.5) * 0.25) * s); p.sh.material.opacity = 1;
    }
    for (const c of CH) {
      if (!c) continue;
      const me0 = sim.players[MEI], nearC = (c.g.position.x - me0.x) ** 2 + (c.g.position.z - me0.z) ** 2 < 16 && c.glow.visible;
      let sx = 1, sy = 1, y = 0, rot = 0;
      if (c.glow.visible && c.openT < 0) {   // آماده: تاب نرم، و نزدیک گروه تکان دعوت‌کننده
        const t = now / 1000 + c.ph; y = Math.abs(Math.sin(t * 2.2)) * 0.06; rot = Math.sin(t * 1.4) * 0.03;
        if (nearC) { rot = Math.sin(t * 22) * 0.07; sy = 1 + Math.sin(t * 11) * 0.04; }
        c.glow.material.opacity = 0.55 + Math.sin(now / 260) * 0.2;
        if ((c.spT -= dt) <= 0) { c.spT = 0.9 + Math.random(); if (nearMe(c.g.position, 16)) burst(c.g.position.x, 1.2, c.g.position.z, '#ffe8a0', 2, 0.8); }
      }
      if (c.openT >= 0) {   // باز شدن: فشرده، جهش، انفجار، کوچک و محو
        c.openT = Math.min(1, c.openT + dt / 0.75); const t = c.openT;
        if (t < 0.22) { const k = Math.sin(t / 0.22 * Math.PI / 2); sx = 1 + 0.22 * k; sy = 1 - 0.2 * k; }
        else if (t < 0.5) { const k = (t - 0.22) / 0.28; sx = 1.22 - 0.4 * k; sy = 0.8 + 0.55 * k; y = Math.sin(k * Math.PI / 2) * 0.7; rot = Math.sin(k * 30) * 0.08; if (!c.boom && k > 0.5) { c.boom = 1; if (nearMe(c.g.position, 18)) { coinFountain(c.g.position.x, c.g.position.z); burst(c.g.position.x, 1.2, c.g.position.z, '#ffe08a', 26, 5); } } }
        else { const k = (t - 0.5) / 0.5; sx = sy = (1 - ease3(k)) * 1.15; y = 0.7 + k * 0.6; }
        c.sp.material.opacity = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4; c.shadow.material.opacity = 0.32 * (1 - t);
        if (t >= 1) { c.sp.visible = false; c.openT = -1; }
      }
      if (c.popT >= 0) { c.popT = Math.min(1, c.popT + dt / 0.45); const k = easeBack(c.popT); sx = sy = k; c.sp.visible = true; c.sp.material.opacity = 1; c.shadow.material.opacity = 0.32; if (c.popT >= 1) c.popT = -1; }
      c.sp.scale.set(c.W * sx, c.W * c.asp * sy, 1); c.sp.position.y = y; c.sp.material.rotation = rot;
    }
    for (let i = FLY.length - 1; i >= 0; i--) { const f = FLY[i]; f.t += dt / 0.25; const t = Math.min(1, f.t); f.m.position.set(f.from.x + (f.pl.x - f.from.x) * t, f.from.y + Math.sin(t * Math.PI) * 1.4 + t * 0.6, f.from.z + (f.pl.z - f.from.z) * t); f.m.scale.setScalar(t < 0.3 ? 1 + t : 1.3 - (t - 0.3) * 1.2); if (t >= 1) { scene.remove(f.m); FLY.splice(i, 1); if (f.mine) bump(f.gem ? 'gems' : 'coins'); if (nearMe(f.m.position, 14)) burst(f.m.position.x, f.m.position.y, f.m.position.z, f.gem ? '#d6a6ff' : '#ffd35a', f.gem ? 12 : 5, 2); } }
    for (const J of JR) if (J && J.pop > 0) { J.pop += dt * 2.2; const k = Math.min(1, J.pop), e = 1 + Math.sin(k * Math.PI) * 0.25; J.m.scale.set(1.25 * k * e, 1.25 * k * (2 - e), 1.25 * k * e); if (k >= 1) { J.pop = 0; J.m.scale.setScalar(1.25); } }
    for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; const t = Math.min(1, f.t / f.dur); f.up(t); if (t >= 1) { scene.remove(f.m); FX.splice(i, 1); } }
    const PX = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); world.userData.tick?.(now / 1000, PX); updateFX(dt, PX); updateVFX(dt); updateSteps(dt);
    // دوربین دنبال رهبر گروه
    const me = sim.players[MEI]; let gx = 0, gz = 0, gn = 0; for (const id of me.units) { const v = VIEW.get(id); if (v) { gx += v.root.position.x; gz += v.root.position.z; gn++; } }
    { const sp = RULES.speed || 5.4, lv = Math.min(1, Math.hypot(me.lvx || 0, me.lvz || 0) / sp); const lx = (me.lvx || 0), lz = (me.lvz || 0), ln = Math.hypot(lx, lz) || 1; camLead.lerp(tmpV.set(lx / ln * lv, 0, lz / ln * lv), damp(1.8, dt)); }   // نگاه به جلوی مسیر بر پایه‌ی سرعت واقعی (نه دسته)، نرم
    const mx = lerpX(me, AL) + (NET ? PO.x : 0), mz = lerpZ(me, AL) + (NET ? PO.z : 0), tgt = gn && me.alive ? tmpV.set(mx * 0.35 + gx / gn * 0.65, 0, mz * 0.35 + gz / gn * 0.65) : tmpV.set(mx, 0, mz), size = Math.min(1.5, 1 + me.units.length * 0.05);
    tgt.addScaledVector(camLead, 2.2); if (CAMSNAP) camLook.copy(tgt); else camLook.lerp(tgt, damp(5, dt));
    const F = world.userData.focus; if (F) { if (gn) F.set(gx / gn, 1.6 + Math.min(1.5, me.units.length * 0.15), gz / gn); else F.set(0, 0, -999); }
    // چمن زیر پای یکان‌های نزدیک دوربین کنار می‌رود
    if (world.userData.ambC) world.userData.ambC.set(camLook.x, camLook.z);
    const GP = world.userData.grassPush; if (GP) { let n = 0; for (const v of VIEW.values()) { if (n >= GP.length) break; if (!v.root.visible || v.dead) continue; const p = v.root.position; if (Math.abs(p.x - camLook.x) > 11 || Math.abs(p.z - camLook.z) > 15) continue; GP[n++].set(p.x, p.z, Math.min(1.7, 0.5 + v.h * 0.32)); } for (; n < GP.length; n++) GP[n].z = 0; } const por = innerWidth < innerHeight, wantH = (por ? 12 : 11) * size, wantB = (por ? 7.6 : 7.6) * size;
    camPos.lerp(tmpV.set(camLook.x, wantH, camLook.z + wantB), CAMSNAP ? 1 : damp(9, dt)); CAMSNAP = false; camera.position.copy(camPos); camera.lookAt(camLook.x, 0.6, camLook.z - 0.4); placeSun(camLook.x, camLook.z - 3);
    if (shakeT > 0) { shakeT -= dt; const k = shakeA * Math.max(0, shakeT) * 3; camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; if (shakeT <= 0) shakeA = 0; }
    // برچسب نام رهبرها و قیمت صندوقچه‌ی نزدیک
    sim.players.forEach((p, i) => {
      const t = tagEls[i]; if (!t) return; if (!p.alive) { t.style.display = 'none'; return; }
      // بالای کل گروه: وسط افقی گروه، بالاترین سرِ روی صفحه
      let sx = 0, sy = 1e9, ok = false, cn = 0; for (const id of p.units) { const v = VIEW.get(id); if (!v || !v.root.visible) continue; const [hx, hy, o] = toScreen(v.root.position.x, v.h + 0.45 + v.body.position.y - v.by, v.root.position.z); sx += hx; cn++; if (hy < sy) sy = hy; ok = ok || o; }
      if (cn) sx /= cn; else { const q = toScreen(lerpX(p, AL), 2.9, lerpZ(p, AL)); sx = q[0]; sy = q[1]; ok = q[2]; } t.style.display = ok ? 'flex' : 'none'; t.style.left = sx + 'px'; t.style.top = sy + 'px';
      const th = `${esc(p.name)}<b>${fa(p.gems)}◆</b>`; if (t._h !== th) { t.innerHTML = th; t._h = th; } TAGXY[i] = [sx, sy, ok && t.style.display !== 'none'];
    });
    let near = null, nd = 64; for (const ch of sim.chests) { if (!ch.on) continue; const dd = (ch.x - me.x) ** 2 + (ch.z - me.z) ** 2; if (dd < nd) { nd = dd; near = ch; } }
    if (near && started) { const cost = sim.chestCost(me), [sx, sy] = toScreen(near.x, 1.9, near.z); chestTag.className = 'ctag' + (me.coins < cost ? ' no' : ''); chestTag.textContent = fa(cost) + ' سکه'; chestTag.style.left = sx + 'px'; chestTag.style.top = sy + 'px'; }
    else chestTag.className = 'ctag hide';
    edgeMarks(me); tutorial(me); bossBar(me, dt);
    for (let i = EMOS.length - 1; i >= 0; i--) { const b = EMOS[i]; b.t -= dt; const q = TAGXY[b.p]; if (b.t <= 0 || !q) { b.el.remove(); EMOS.splice(i, 1); continue; } b.el.style.display = q[2] ? '' : 'none'; b.el.style.left = q[0] + 'px'; b.el.style.top = (q[1] - 30) + 'px'; b.el.style.opacity = Math.min(1, b.t * 3); }
    const rs = $('resp'), dead = started && !me.alive && !sim.hunt; rs.classList.toggle('hide', !dead); if (dead) { const n = fa(Math.max(1, Math.ceil(me.respawnT))); if (rs.lastChild.textContent !== n) { rs.lastChild.textContent = n; rs.classList.remove('tick'); void rs.offsetWidth; rs.classList.add('tick'); sfx('click', undefined, undefined, 0.5); } }
  }
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').classList.remove('on');
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  if (PERF.lite) renderer.shadowMap.needsUpdate = (PERF.f ^= 1) === 1;
  POST.render(scene, camera);
}

// ---------- صحنه‌ی منو: قهرمان انتخابی روی سکوی کاشی کنار حوض ----------
const STG = { on: false, v: null, key: null, t: 0, pos: new THREE.Vector3(0, 0, POOL_R + 3.6) };
{
  const tT = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#1d4c9e'; g.fillRect(0, 0, 256, 32); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2fb7b0' : '#f4ead2'; g.beginPath(); g.moveTo(i * 16 + 8, 6); g.lineTo(i * 16 + 15, 16); g.lineTo(i * 16 + 8, 26); g.lineTo(i * 16 + 1, 16); g.fill(); g.fillStyle = '#ffd35a'; g.fillRect(i * 16 + 6, 14, 4, 4); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3; return t; })();
  const ped = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#ffc43a', metalness: 0.9, roughness: 0.3, envMap: ENVT });
  const side = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.34, 48, 1, true), new THREE.MeshLambertMaterial({ map: tT })); side.position.y = 0.17;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.06, 48), new THREE.MeshLambertMaterial({ color: '#f1e6cc' })); top.position.y = 0.34;
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.05, 8, 64).rotateX(Math.PI / 2), gold); r1.position.y = 0.37;
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.05, 8, 64).rotateX(Math.PI / 2), gold); r2.position.y = 0.02;
  for (const m of [side, top]) { m.receiveShadow = true; m.castShadow = true; }
  ped.add(side, top, r1, r2); ped.position.copy(STG.pos); ped.visible = false; scene.add(ped); STG.ped = ped;
}
// یک قهرمان نمایشی (سکو، هم‌گروهی‌ها، سکوی پایان)
function showModel(key, k = 1) {
  const info = HEROES[key] || HEROES.rostam, src = ASSET[info.model]; if (!src) return null;
  const root = new THREE.Group(), body = SkeletonUtils.clone(src.scene); if (info.prop) attachProp(body, info.prop); const PX = useProxy(body);
  body.traverse(o => { if (!o.isMesh || o.userData.proxy) return; o.frustumCulled = false; o.castShadow = !PX || !!o.userData.prop; o.material = unitMat(o.material, info.model + '|stage', '#ffe9a0', false); });
  const h = info.h * VIS * 1.05 * k; fitModel(body, info.model, h); if (!LOW) addOutline(body, 0.0019, '#3a2014');
  root.add(body);
  const mixer = new THREE.AnimationMixer(body), acts = {}; for (const c of src.animations || []) acts[c.name] = mixer.clipAction(c);
  const v = { root, body, mixer, acts, cur: null, h, bs: body.scale.clone(), by: body.position.y, drop: 1 }; play(v, 'idle'); return v;
}
function dropModel(v) { if (!v) return; v.root.parent?.remove(v.root); v.root.traverse(o => { if (o.isMesh && o.material?.dispose && o.material.userData?.FL) o.material.dispose(); }); }
// فرود، فشردگی و ایستادن یک قهرمان نمایشی
function animModel(v, dt, x, z) {
  v.mixer.update(dt);
  if (v.drop > 0) { v.drop = Math.max(0, v.drop - dt * 2.4); const k = v.drop; v.body.position.y = v.by + k * k * 3.2; if (k === 0) { dust(x, z + 0.4); dust(x + 0.5, z); v.land = 0.18; } }
  if (v.land > 0) { v.land -= dt; const k = Math.max(0, v.land) / 0.18; v.body.scale.set(v.bs.x * (1 + 0.15 * k), v.bs.y * (1 - 0.13 * k), v.bs.z * (1 + 0.15 * k)); }
  if (v.once > 0 && (v.once -= dt) <= 0) play(v, 'idle');
}
function stageHero(key) {
  if (STG.v) { dropModel(STG.v); STG.v = null; }
  const v = showModel(key); if (!v) return;
  v.root.position.y = 0.37; STG.ped.add(v.root); STG.v = v; STG.key = key;
  burst(STG.pos.x, 1.4, STG.pos.z, '#fff0b8', 18, 3); sfx('pick');
}
// هم‌گروهی‌ها کنار سکو می‌ایستند (مثل لابی گروهی): نام بالای سر، فرود با گرد و خاک
const MATE_AT = [[-1.6, -1.1], [1.6, -1.1], [-0.85, -2.7], [0.85, -2.7]];
STG.mates = [];
function stageMates(list) {
  list = list.slice(0, MATE_AT.length);
  const same = list.length === STG.mates.length && list.every((m, i) => STG.mates[i].n === m.n && STG.mates[i].h === m.h);
  if (same) { list.forEach((m, i) => STG.mates[i].el.classList.toggle('off', !m.on)); return; }
  for (const m of STG.mates) { dropModel(m.v); m.el.remove(); }
  STG.mates = list.map((m, i) => {
    const v = showModel(m.h, 0.86), [dx, dz] = MATE_AT[i]; if (v) { v.root.position.set(STG.pos.x + dx, 0, STG.pos.z + dz); v.root.rotation.y = -dx * 0.12; v.drop = 1 + i * 0.25; scene.add(v.root); v.root.visible = STG.on; }
    const el = document.createElement('div'); el.className = 'stag' + (m.on ? '' : ' off'); el.innerHTML = `<b>${esc(m.n)}</b>`; document.body.appendChild(el);
    return { n: m.n, h: m.h, v, el, x: STG.pos.x + dx, z: STG.pos.z + dz };
  });
  if (list.length) sfx('pick');
}
function stageOn() { STG.on = true; STG.ped.visible = true; if (STG.key !== P.sel || !STG.v) stageHero(P.sel); for (const m of STG.mates) { if (m.v) m.v.root.visible = true; m.el.style.display = ''; } }
function stageOff() { STG.on = false; STG.ped.visible = false; for (const m of STG.mates) { if (m.v) m.v.root.visible = false; m.el.style.display = 'none'; } }
function stageFrame(dt, now) {
  STG.t += dt; const v = STG.v;
  if (v) { animModel(v, dt, STG.pos.x, STG.pos.z); v.root.rotation.y = Math.sin(STG.t * 0.5) * 0.35; }
  const nm = STG.mates.length;
  for (const m of STG.mates) if (m.v) { animModel(m.v, dt, m.x, m.z); if (m.v.drop > 1) m.v.body.position.y = 99; }
  const open = !$('heroes').classList.contains('hide') || !$('modes').classList.contains('hide'); STG.sk = (STG.sk || 0) + ((open ? 1 : 0) - (STG.sk || 0)) * damp(6, dt);
  const k = STG.sk, por = innerWidth < innerHeight, d = (por ? 7.4 : 6.2) + k * 5.5 + (nm ? (por ? (nm > 2 ? 3.6 : 2.4) : 1.0) : 0), sw = Math.sin(STG.t * 0.25) * 0.6;   // پنجره‌ی پایین باز: قهرمان بالای صفحه
  camera.position.set(STG.pos.x + sw, (por ? 3.0 : 2.4) + k * 1.6, STG.pos.z + d); camera.lookAt(STG.pos.x, (por ? 1.05 : 1.5) - k * (por ? 3.0 : 1.2), STG.pos.z);
  placeSun(STG.pos.x, STG.pos.z - 2);
  const PX = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); world.userData.tick?.(now / 1000, PX); updateFX(dt, PX); updateVFX(dt); updateSteps(dt);
  if (world.userData.focus) world.userData.focus.set(0, 0, -999);
  camera.updateMatrixWorld();
  for (const m of STG.mates) { if (!m.v) continue; const [sx, sy, ok] = toScreen(m.x, m.v.h + 0.75, m.z); m.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`; m.el.style.visibility = ok && k < 0.5 ? 'visible' : 'hidden'; }
}
// ---------- شکلک‌ها: دکمه‌ی گوشه، حباب بالای گروه؛ در چندنفره برای همه پخش می‌شود ----------
const EMO = ['👋', '😂', '😡', '👍', '😱', '🔥'], EMOS = [], TAGXY = [];
let emoCd = 0;
function showEmote(pid, i) {
  if (!sim || !EMO[i]) return; for (const b of EMOS) if (b.p === pid) b.t = 0;
  const el = document.createElement('div'); el.className = 'emob'; el.textContent = EMO[i]; tags.appendChild(el); EMOS.push({ p: pid, el, t: 2.4 });
  if (pid !== MEI && TAGXY[pid]?.[2]) sfx('pick', undefined, undefined, 0.35);
}
function myEmote(i) {
  if (!sim || !started || performance.now() < emoCd) return; emoCd = performance.now() + 1500;
  showEmote(MEI, i); if (NET) NET.emote(i); $('emoBar').classList.add('hide'); sfx('click');
}
// ربات‌ها هم گاهی واکنش نشان می‌دهند (فقط نمایشی)
function botEmote(pid, set) { const p = sim?.players[pid]; if (!p || !p.bot || p.human || Math.random() > 0.35) return; setTimeout(() => started && showEmote(pid, set[Math.floor(Math.random() * set.length)]), 300 + Math.random() * 700); }
// ---------- کارت آغاز مسابقه: همه‌ی گروه‌ها با قهرمان آغاز و نام ----------
let VS_T = 0;
function showVs(net) {
  const el = $('vs'), L = sim.players.map((p, i) => `<div class="vc${p.id === MEI ? ' me' : ''}${p.human && p.id !== MEI ? ' fr' : ''}" style="--c:${p.color};animation-delay:${(i * 0.05).toFixed(2)}s"><i style="background-image:url(${heroArt(HEROES[p.start] ? p.start : 'rostam')})"></i><b>${esc(p.name)}</b></div>`).join('');
  el.innerHTML = `<h2>${sim.hunt ? 'شکار دیو' : net ? 'نبرد آنلاین' : MODES[P.mode]?.fa || 'نبرد'}</h2><div class="vg">${L}</div><p><b class="vmap">${THEMES[CURMAP].fa}</b>${sim.hunt ? 'ده موج دیو؛ زنده بمان' : 'گوهر بیشتر = پیروزی'}</p>`;
  el.classList.remove('hide', 'out'); VS_T = net ? 0 : 2.3; if (!net) sfx('horn', undefined, undefined, 0.5);
}
function vsTick(dt) {
  const el = $('vs'); if (el.classList.contains('hide')) return false;
  const end = NET ? NET.wait < 1.1 : (VS_T -= dt) <= 0;
  if (end && !el.classList.contains('out')) { el.classList.add('out'); setTimeout(() => el.classList.add('hide'), 350); }
  return !el.classList.contains('out');
}
// ---------- سکوی پایان: سه گروه برتر روی سکوهای پله‌ای، نفر اول با جشن ----------
const POD = { on: false, list: [], t: 0, pos: new THREE.Vector3(0, 0, POOL_R + 3.6) };
{
  const tT = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#1d4c9e'; g.fillRect(0, 0, 256, 32); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2fb7b0' : '#f4ead2'; g.beginPath(); g.moveTo(i * 16 + 8, 6); g.lineTo(i * 16 + 15, 16); g.lineTo(i * 16 + 8, 26); g.lineTo(i * 16 + 1, 16); g.fill(); } return c; })()); tT.wrapS = THREE.RepeatWrapping; tT.repeat.set(2, 1); tT.colorSpace = THREE.SRGBColorSpace;
  const gold = new THREE.MeshStandardMaterial({ color: '#ffc43a', metalness: 0.9, roughness: 0.3, envMap: ENVT }), topM = new THREE.MeshLambertMaterial({ color: '#f1e6cc' }), sideM = new THREE.MeshLambertMaterial({ map: tT });
  POD.g = new THREE.Group(); POD.g.visible = false; POD.g.position.copy(POD.pos); scene.add(POD.g); POD.slots = [];
  for (const [x, z, h] of [[0, -0.2, 0.95], [-1.75, 0.25, 0.62], [1.75, 0.35, 0.4]]) {
    const b = new THREE.Group(); b.position.set(x, 0, z);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.9, h, 40, 1, true), sideM); side.position.y = h / 2;
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.83, 0.83, 0.06, 40), topM); tp.position.y = h;
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.045, 8, 48).rotateX(Math.PI / 2), gold); r.position.y = h + 0.03;
    for (const m of [side, tp]) { m.castShadow = m.receiveShadow = true; }
    b.add(side, tp, r); POD.g.add(b); POD.slots.push({ x: POD.pos.x + x, z: POD.pos.z + z, h, b });
  }
}
function podiumOn(top, myPos) {
  podiumOff(); clearMatch(); stageOff(); POD.on = true; $('banner').classList.remove('on'); bannerT = 0; $('toast').classList.remove('on'); POD.t = 0; POD.g.visible = true; POD.mine = myPos;
  const solo = top.length === 1;
  POD.slots.forEach((sl, i) => sl.b.visible = !solo || i === 0);
  POD.list = top.map((p, i) => {
    const sl = POD.slots[i], v = showModel(p.key, i === 0 ? 1.08 : 0.95); if (!v) return null;
    v.root.position.set(sl.x, sl.h, sl.z); v.root.rotation.y = -(sl.x - POD.pos.x) * 0.22; v.drop = 1 + (top.length - 1 - i) * 0.45; scene.add(v.root);
    if (p.gold) v.body.traverse(o => { if (o.isMesh && o.material.emissive) o.material.emissive.set('#5a3a00'); });
    const el = document.createElement('div'); el.className = 'stag pod r' + (i + 1) + (p.id === MEI ? ' me' : ''); el.innerHTML = `<i>${fa(i + 1)}</i><b>${esc(p.name)}</b>${solo ? '' : `<span>${fa(p.gems)} گوهر</span>`}`; el.style.visibility = 'hidden'; document.body.appendChild(el);
    return { v, el, x: sl.x, z: sl.z, y: sl.h, first: i === 0, win: p.win, landed: false };
  }).filter(Boolean);
}
function podiumOff() { if (!POD.on) return; POD.on = false; POD.g.visible = false; for (const m of POD.list) { dropModel(m.v); m.el.remove(); } POD.list = []; }
const CONF = ['#ffd35a', '#e8503a', '#2fb7b0', '#38d0ff', '#ffffff', '#b46ae8'];
function podFrame(dt, now) {
  POD.t += dt; const P0 = POD.pos;
  for (const m of POD.list) {
    const v = m.v, was = v.drop; animModel(v, dt, m.x, m.z); if (v.drop > 1) v.body.position.y = 99;
    if (was > 0 && v.drop === 0) { m.landed = true; sfx(m.first ? 'merge' : 'pick'); if (m.first) { shakeA = 0; burst(m.x, m.y + 1.6, m.z, '#ffd35a', 40, 6); pillar(m.x, m.z); } }
    if (m.landed && m.first && m.win && !(v.once > 0)) { play(v, 'win', true); v.once = 1.6; }
    v.root.rotation.y = -(m.x - P0.x) * 0.22 + Math.sin(POD.t * 0.6 + m.x) * 0.15;
  }
  if (POD.list[0]?.landed && (POD.ct = (POD.ct || 0) - dt) <= 0 && POD.t < 9) { POD.ct = 0.35; const m = POD.list[0]; burst(m.x + (Math.random() - 0.5) * 3, m.y + 2.8, m.z + (Math.random() - 0.5) * 1.5, CONF[Math.floor(Math.random() * CONF.length)], 14, 3.5); }
  const por = innerWidth < innerHeight, sw = Math.sin(POD.t * 0.3) * 0.4;
  camera.position.set(P0.x + sw, por ? 4.4 : 2.8, P0.z + (por ? 12.5 : 7.6)); camera.lookAt(P0.x, por ? -0.55 : 0.9, P0.z);
  placeSun(P0.x, P0.z - 2);
  const PX = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); world.userData.tick?.(now / 1000, PX); updateFX(dt, PX); updateVFX(dt); updateSteps(dt);
  if (world.userData.focus) world.userData.focus.set(0, 0, -999);
  camera.updateMatrixWorld();
  for (const m of POD.list) { const [sx, sy, ok] = toScreen(m.x, m.y + m.v.h * 0.82 + 0.25, m.z); m.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`; m.el.style.visibility = ok && m.landed ? 'visible' : 'hidden'; }
}
// ---------- مسابقه‌ی شبکه‌ای: پخش تیک‌های قطعی با کمی ذخیره، جبران عقب‌ماندگی بی‌صدا ----------
function netStep(dt, me) {
  const [x, z] = readInput(); NET.input(x, z); me._ix = x; me._iz = z;
  if (HS > 0) HS -= dt;   // مکث ضربه فقط نمایشی؛ ساعت مسابقه نمی‌ایستد
  vsTick(dt); const cd = $('cd'), w = NET.wait;
  if (NET.tick === 0 && w < 1.1 + 2.95 && $('vs').classList.contains('hide')) { const t = w > 0.05 ? fa(Math.ceil(w)) : 'نبرد!'; if (cd.textContent !== t) { cd.textContent = t; cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop'); sfx(w > 0.05 ? 'click' : 'horn'); } cd.classList.remove('hide'); }
  else if (!cd.classList.contains('hide') && NET.tick > 25) cd.classList.add('hide');
  $('netw').classList.toggle('hide', NET.err < 3 && !(NET.tick > 0 && NET.tick >= NET.cur && NET.stall > 0.6));
  NET.stall = NET.tick >= NET.cur ? (NET.stall || 0) + dt : 0;
  if (NET.gone && !sim.over) { toast('این مسابقه روی سرور تمام شده است', 2.4); started = false; clearMatch(); showMenu(); return; }
  const avail = NET.cur - NET.tick;
  if (avail > 45) {   // برگشت از پس‌زمینه یا ورود دیرهنگام: یک‌جا جلو برو
    QUIET = true; let n = 0; while (NET.tick < NET.cur - 3 && n++ < 900 && started) { snapPrev(); NET.apply(sim); sim.step(1 / 30); NET.after(sim); handleEvents(); } QUIET = false; flushFx(); acc = 0; return;
  }
  acc += dt * (avail > 6 ? 1.25 : avail > 3 ? 1.06 : avail < 1 ? 0.9 : 1);
  let n = 0; while (acc >= 1 / 30 && NET.tick < NET.cur && n++ < 4) { snapPrev(); NET.apply(sim); sim.step(1 / 30); NET.after(sim); acc -= 1 / 30; handleEvents(); if (!started) break; }
  if (acc > 1 / 30) acc = 1 / 30;
}
// گروه خودم فوراً به دسته جواب می‌دهد: جابه‌جایی پیش‌بینی‌شده در فاصله‌ی تأخیر شبکه، روی نمایش (نه منطق)
const PO = { x: 0, z: 0, vx: 0, vz: 0, buf: [] };
function predict(dt, me) {
  if (!NET || !started || !me || !me.alive || NET.tick === 0) { PO.buf.length = 0; PO.vx = PO.vz = 0; const k = damp(8, dt); PO.x -= PO.x * k; PO.z -= PO.z * k; return; }
  const sp = RULES.speed * sim.squadSpeed(me), ix = me._ix || 0, iz = me._iz || 0, mv = Math.hypot(ix, iz) > 0.3;
  const tx = ix * sp, tz = iz * sp, ddx = tx - PO.vx, ddz = tz - PO.vz, dl = Math.hypot(ddx, ddz), a = (mv ? 30 : 40) * dt;
  if (dl > a) { PO.vx += ddx / dl * a; PO.vz += ddz / dl * a; } else { PO.vx = tx; PO.vz = tz; }
  PO.buf.push([dt, PO.vx, PO.vz]); let T = 0, sx = 0, sz = 0;
  for (let i = PO.buf.length - 1; i >= 0; i--) { if (T >= NET.lat) { PO.buf.splice(0, i + 1); break; } const b = PO.buf[i], w = Math.min(b[0], NET.lat - T); T += w; sx += b[1] * w; sz += b[2] * w; }
  const f = PO.buf[0]; if (f) { const want = Math.hypot(f[1], f[2]), got = Math.hypot(me.lvx || 0, me.lvz || 0); if (want > 1 && got < want * 0.5) { sx *= got / want; sz *= got / want; } }   // جلوی دیوار گیر کرده: پیش‌بینی را کم کن
  const l = Math.hypot(sx, sz); if (l > 1.8) { sx *= 1.8 / l; sz *= 1.8 / l; }
  const k = damp(25, dt); PO.x += (sx - PO.x) * k; PO.z += (sz - PO.z) * k;
}
// ---------- دوستان، گروه و دعوت ----------
const SOC = { d: null, err: '', busy: false, done: new Set(), seen: new Set(), q: 0, inv: null };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const inParty = () => SOC.d && SOC.d.party && SOC.d.party.mem.length > 1;
const pick0 = () => ({ start: P.sel, lv: levels() });
async function socPoll() {
  if (!hasId() || SOC.busy) return; SOC.busy = true;
  const r = await api('me', {}, 6000); SOC.busy = false;
  if (!r.ok) { SOC.err = r.st === 401 ? 'نامت پیدا نشد؛ دوباره ثبت کن' : (r.d.err || 'سرور در دسترس نیست'); renderSoc(); return; }
  SOC.err = ''; SOC.d = r.d;
  const m = r.d.match;
  if (m && !SOC.done.has(m.id) && !started) { SOC.done.add(m.id); stopSearch(false); hideMenu(); $('end').classList.add('hide'); $('invp').classList.add('hide'); sfx('horn', undefined, undefined, 0.7); newMatch(m); return; }
  if (SOC.q && !r.d.q && !m) stopSearch(false);
  invitePop(); renderSoc(); renderMenu();
}
(function socLoop() {
  const menuOn = !$('menu').classList.contains('hide') || SOC.q;
  if (menuOn && !started) socPoll();
  setTimeout(socLoop, inParty() || SOC.q ? 1200 : 3000);
})();
async function socDo(op, body, okMsg) {
  const r = await api(op, body); if (!r.ok) { SOC.err = r.d.err || 'خطا'; toast(SOC.err, 2); sfx('bad', undefined, undefined, 0.5); }
  else { SOC.err = ''; if (r.d.msg || okMsg) toast(r.d.msg || okMsg, 1.8); sfx('click'); }
  await socPoll(); return r;
}
async function joinParty(n) { const r = await socDo('pjoin', { name: n }, 'به گروه پیوستی'); if (r.ok) await api('pset', pick0()); $('invp').classList.add('hide'); socPoll(); }
function invitePop() {
  const d = SOC.d, i = d && d.inv.find(x => !SOC.seen.has(x.p + x.n)); if (!i || started) return;
  SOC.seen.add(i.p + i.n); SOC.inv = i; $('invT').innerHTML = `<b>${esc(i.n)}</b> دعوتت کرد`; $('invp').classList.remove('hide'); sfx('chest');
}
function renderSoc() {
  const nd = (SOC.d ? SOC.d.req.length + SOC.d.inv.length : 0) || (hasId() ? 0 : 0), tb = document.querySelector('.tabs [data-t=fr]');
  if (tb) tb.innerHTML = 'دوستان' + (nd ? `<span class="nd">${fa(nd)}</span>` : '');
  const el = $('flist'); if ($('fr').classList.contains('hide')) return;
  const keep = {}; el.querySelectorAll('input').forEach(i => keep[i.id] = [i.value, document.activeElement === i]);
  let h = '';
  if (!MPOK) h = '<p class="fhint">بازی با دوستان به‌زودی فعال می‌شود. فعلاً نبردهای کلاسیک، سریع و شکار دیو را بازی کن؛ ربات‌ها هم‌بازی تو هستند.</p>';
  else if (!hasId()) h = `<p class="fhint">یک نام برای خودت انتخاب کن؛ دوستانت با همین نام پیدایت می‌کنند و به گروه دعوتت می‌کنند.</p><div class="frow2"><input id="fName" maxlength="16" placeholder="نام بازیکن (۲ تا ۱۶ حرف)" autocomplete="off"><button class="btn sm" data-a="reg">ثبت</button></div><p class="ferr">${esc(SOC.err)}</p>`;
  else {
    const d = SOC.d;
    h = `<div class="fme"><span>نام تو</span><b>${esc(ID.name)}</b><button class="sm2" data-a="copy">رونوشت</button></div>
      <div class="frow2"><input id="fAdd" maxlength="16" placeholder="نام دوستت را بنویس" autocomplete="off"><button class="btn sm" data-a="add">افزودن</button></div><p class="ferr">${esc(SOC.err)}</p>`;
    if (!d) h += '<p class="fhint">در حال اتصال…</p>';
    else {
      for (const i of d.inv) h += `<div class="fit inv"><span>⚔ <b>${esc(i.n)}</b> به گروهش دعوتت کرد</span><button class="btn sm" data-a="join" data-n="${esc(i.n)}">بپیوند</button><button class="sm2" data-a="deny" data-n="${esc(i.n)}">نه</button></div>`;
      for (const n of d.req) h += `<div class="fit"><span>درخواست دوستی از <b>${esc(n)}</b></span><button class="btn sm" data-a="ok" data-n="${esc(n)}">بپذیر</button><button class="sm2" data-a="no" data-n="${esc(n)}">✕</button></div>`;
      if (inParty()) h += `<h5>گروه تو</h5><div class="fparty">${d.party.mem.map(m => `<div class="pm${m.on ? '' : ' off'}"><i style="background-image:url(${heroArt(HEROES[m.h] ? m.h : 'rostam')})"></i><span>${m.n === d.party.lead ? '👑 ' : ''}${esc(m.n)}</span></div>`).join('')}</div><p class="fhint">${d.party.me_lead ? 'تو سرگروهی؛ دکمه‌ی «نبرد گروهی» را بزن' : 'منتظر بمان تا سرگروه نبرد را شروع کند'}</p><button class="sm2 wide" data-a="leave">ترک گروه</button>`;
      h += `<h5>دوستان (${fa(d.fr.length)})</h5>`;
      if (!d.fr.length) h += '<p class="fhint">هنوز دوستی نداری؛ نام دوستت را بالا بنویس.</p>';
      const inP = new Set(d.party ? d.party.mem.map(m => m.n) : []);
      for (const f of d.fr) h += `<div class="fit"><i class="dot ${f.busy ? 'busy' : f.on ? 'on' : ''}"></i><span><b>${esc(f.n)}</b><small>${f.busy ? 'در نبرد' : f.on ? 'آنلاین' : 'آفلاین'}</small></span>${inP.has(f.n) ? '<em>در گروه</em>' : f.on && !f.busy ? `<button class="btn sm" data-a="inv" data-n="${esc(f.n)}">دعوت</button>` : ''}<button class="sm2 x2" data-a="del" data-n="${esc(f.n)}">✕</button></div>`;
    }
  }
  el.innerHTML = h;
  for (const [id, [v, f]] of Object.entries(keep)) { const i = $(id); if (i) { i.value = v; if (f) i.focus(); } }
}
async function socClick(e) {
  const b = e.target.closest('button[data-a]'); if (!b) return; const a = b.dataset.a, n = b.dataset.n;
  if (a === 'reg') { const v = $('fName').value.trim(); if (!v) return; b.disabled = true; const r = await register(v); b.disabled = false; if (!r.ok) { SOC.err = r.d.err || 'خطا'; sfx('bad', undefined, undefined, 0.5); renderSoc(); return; } SOC.err = ''; toast('خوش آمدی ' + r.d.name, 2); sfx('upgrade'); renderSoc(); socPoll(); }
  else if (a === 'copy') { try { await navigator.clipboard.writeText(ID.name); toast('نامت رونوشت شد؛ برای دوستت بفرست', 1.8); } catch (x) { toast(ID.name, 2.5); } }
  else if (a === 'add') { const v = $('fAdd').value.trim(); if (!v) return; const r = await socDo('fadd', { name: v }); if (r.ok) $('fAdd').value = ''; }
  else if (a === 'ok' || a === 'no') socDo('fok', { name: n, yes: a === 'ok' }, a === 'ok' ? 'حالا با هم دوستید' : '');
  else if (a === 'inv') { const r = await socDo('pinv', { name: n }, 'دعوت فرستاده شد'); if (r.ok) api('pset', pick0()); }
  else if (a === 'join') joinParty(n);
  else if (a === 'deny') socDo('pdeny', { name: n });
  else if (a === 'leave') socDo('pleave', {}, 'از گروه بیرون آمدی');
  else if (a === 'del') { if (confirm(`${n} از فهرست دوستانت حذف شود؟`)) socDo('fdel', { name: n }); }
}
// جست‌وجوی هم‌بازی آنلاین
let srchT0 = 0;
async function startSearch() {
  const r = await api('qjoin', pick0()); if (!r.ok) { toast(r.d.err || 'سرور در دسترس نیست', 2.2); sfx('bad'); return; }
  SOC.q = 1; srchT0 = performance.now(); $('srch').classList.remove('hide'); socPoll();
  (function tick() { if (!SOC.q) return; const s = Math.floor((performance.now() - srchT0) / 1000); $('srchT').textContent = fa(Math.floor(s / 60)) + ':' + fa(String(s % 60).padStart(2, '0')); setTimeout(tick, 500); })();
}
function stopSearch(cancel) { if (!SOC.q) return; SOC.q = 0; $('srch').classList.add('hide'); if (cancel) api('qleave'); }
// ---------- منو ----------
const heroArt = k => 'art/' + HEROES[k].art;
function showMenu() {
  music('menu'); $('menu').classList.remove('hide'); stageOn(); renderMenu();
}
function hideMenu() { $('menu').classList.add('hide'); for (const id of ['heroes', 'modes', 'set', 'road', 'fr', 'qst']) $(id).classList.add('hide'); }
function renderMenu() {
  $('mTro').textContent = fa(P.trophies); $('mTroC').classList.toggle('dot', claimable().length > 0); { const n = questReady(); $('mQst').classList.toggle('dot', n > 0); $('mQstN').textContent = fa(daily().list.filter(x => x.cl).length) + '/۳'; } $('mTit').textContent = title(); $('mCoins').textContent = fa(P.coins);
  const h = HEROES[P.sel]; $('mName').textContent = h.fa; $('mLv').textContent = fa(P.heroes[P.sel].lv); $('mRole').textContent = h.role;
  $('mMode').textContent = MODES[P.mode].fa + ' ▾';
  const pt = inParty() ? SOC.d.party : null, go = $('mGo');
  go.textContent = pt ? (pt.me_lead ? 'نبرد گروهی!' : 'منتظر سرگروه…') : MODES[P.mode].online ? 'نبرد آنلاین!' : 'نبرد!'; go.disabled = !!pt && !pt.me_lead;
  stageMates(pt ? pt.mem.filter(m => m.n !== ID.name).map(m => ({ n: m.n, h: HEROES[m.h] ? m.h : 'rostam', on: m.on })) : []);
  $('party').innerHTML = pt && pt.mem.length > 5 ? pt.mem.map(m => `<div class="pm${m.on ? '' : ' off'}"><i style="background-image:url(${heroArt(HEROES[m.h] ? m.h : 'rostam')})"></i><span>${m.n === pt.lead ? '👑 ' : ''}${esc(m.n)}</span></div>`).join('') : '';
  const ro = $('roster'); ro.innerHTML = '';
  for (const k of HERO_KEYS) { const d = document.createElement('div'); d.className = 'r' + (k === P.sel ? ' sel' : ''); d.style.backgroundImage = `url(${heroArt(k)})`; d.innerHTML = `<b>${fa(P.heroes[k].lv)}</b>${canUp(k) ? '<span class="up-dot">↑</span>' : ''}`; d.onclick = () => pickHero(k); ro.appendChild(d); }
  const tb = document.querySelector('.tabs [data-t=heroes]'); tb.innerHTML = 'قهرمان‌ها' + (HERO_KEYS.some(canUp) ? ' <span class="up-dot" style="position:static;display:inline-block">↑</span>' : '');
}
function pickHero(k) { if (P.sel === k) return; P.sel = k; startKey = k; save(); if (inParty()) api('pset', pick0()); stageHero(k); renderMenu(); if (!$('heroes').classList.contains('hide')) renderHeroes(); }
function renderHeroes() {
  const g = $('hgrid'); g.innerHTML = '';
  for (const k of HERO_KEYS) {
    const H = P.heroes[k], need = NEED_CARDS[H.lv] || 0, full = isMax(k) || H.cards >= need, c = document.createElement('div');
    c.className = 'hc' + (k === P.sel ? ' sel' : '');
    c.innerHTML = `<div class="lv">${fa(H.lv)}</div>${canUp(k) ? '<span class="up-dot">↑</span>' : ''}<img src="${heroArt(k)}"><h4>${HEROES[k].fa}</h4><div class="cbar${full ? ' full' : ''}"><i style="width:${isMax(k) ? 100 : Math.min(100, H.cards / need * 100)}%"></i><span>${isMax(k) ? 'بیشینه' : fa(H.cards) + '/' + fa(need)}</span></div>`;
    c.onclick = () => pickHero(k); g.appendChild(c);
  }
  const k = P.sel, H = P.heroes[k], hh = HEROES[k], a = mul(H.lv), b = mul(H.lv + 1), mx = isMax(k);
  $('hdet').innerHTML = `<div class="row"><b>${hh.fa} — سطح ${fa(H.lv)}</b><span>${hh.role}</span></div>
    <div class="ab"><b>${hh.abFa}</b><p>${hh.abD}</p></div>
    <div class="row"><span>جان</span><span>${fa(Math.round(hh.hp * a))}${mx ? '' : ` <em>← ${fa(Math.round(hh.hp * b))}</em>`}</span></div>
    <div class="row"><span>آسیب هر ضربه</span><span>${fa(Math.round(hh.dmg * a))}${mx ? '' : ` <em>← ${fa(Math.round(hh.dmg * b))}</em>`}</span></div>
    ${mx ? '<div class="row"><b>به بالاترین سطح رسیده</b></div>' : `<button class="btn" id="hUp" ${canUp(k) ? '' : 'disabled'}>ارتقا • ${fa(NEED_COINS[H.lv])} سکه</button>
    ${H.cards < NEED_CARDS[H.lv] ? `<div class="row" style="justify-content:center"><span>${fa(NEED_CARDS[H.lv] - H.cards)} کارت دیگر لازم است (از جایزه‌ی نبردها)</span></div>` : P.coins < NEED_COINS[H.lv] ? `<div class="row" style="justify-content:center"><span>${fa(NEED_COINS[H.lv] - P.coins)} سکه‌ی دیگر لازم است</span></div>` : ''}`}`;
  const up = $('hUp'); if (up) up.onclick = () => { if (!upgrade(k)) { sfx('bad', undefined, undefined, 0.5); return; } sfx('upgrade'); pillar(STG.pos.x, STG.pos.z); burst(STG.pos.x, 1.6, STG.pos.z, '#ffd35a', 34, 5); if (STG.v) { play(STG.v, 'win', true); STG.v.once = 1.4; STG.v.land = 0.18; } renderMenu(); renderHeroes(); };
}
function openSheet(id) { for (const x of ['heroes', 'modes', 'set', 'road', 'fr', 'qst']) $(x).classList.toggle('hide', x !== id); document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === (id === 'heroes' || id === 'set' || id === 'fr' ? id : 'play'))); if (id === 'fr') { renderSoc(); socPoll(); } if (id === 'heroes') renderHeroes(); if (id === 'modes') renderModes(); }
function closeSheets() { openSheet(null); }
// ---------- مأموریت روزانه ----------
const qText = x => QUESTS[x.k].fa(fa(x.n), x.h ? HEROES[x.h].fa : '');
function renderQuests() {
  const q = daily(), l = $('qlist'); l.innerHTML = '';
  q.list.forEach((x, i) => {
    const ok = x.got >= x.n, d = document.createElement('div'); d.className = 'rn qn' + (x.cl ? ' got' : ok ? ' ok' : '');
    d.innerHTML = `<i class="rc qi"></i><div class="rd"><b>${qText(x)}</b><div class="qbar"><i style="width:${Math.min(100, x.got / x.n * 100).toFixed(0)}%"></i><span>${fa(Math.min(x.got, x.n))}/${fa(x.n)}</span></div></div>` +
      (x.cl ? '<span class="rs">✓</span>' : ok ? `<button class="btn rb">+${fa(QUESTS[x.k].c)}</button>` : `<span class="rs lock"><i class="coin2 qc"></i>${fa(QUESTS[x.k].c)}</span>`);
    if (ok && !x.cl) d.querySelector('.rb').onclick = () => { const out = questClaim(i); if (!out) return; sfx('coin'); toast(`+${fa(out.coins)} سکه`); renderQuests(); renderMenu(); };
    l.appendChild(d);
  });
  const all = q.list.every(x => x.cl), b = document.createElement('div'); b.className = 'rn qb' + (q.bonus ? ' got' : all ? ' ok' : '');
  b.innerHTML = `<i class="rc" style="background-image:url(art/chests/noqre.webp)"></i><div class="rd"><b>جایزه‌ی روز: صندوق نقره</b><small>هر سه مأموریت را تمام کن • ۱۰ کارت قهرمان</small></div>` + (q.bonus ? '<span class="rs">✓</span>' : all ? '<button class="btn rb">بگیر</button>' : `<span class="rs lock">${fa(q.list.filter(x => x.cl).length)}/۳</span>`);
  if (all && !q.bonus) b.querySelector('.rb').onclick = () => { const out = questClaim('bonus'); if (!out) return; sfx('click'); openReward(out); renderQuests(); renderMenu(); };
  l.appendChild(b);
  const ms = questLeft(), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60;
  $('qLeft').textContent = `مأموریت‌های تازه تا ${h ? fa(h) + ' ساعت و ' : ''}${fa(m)} دقیقه‌ی دیگر`;
}
// ---------- راه افتخار ----------
function renderRoad() {
  const l = $('rlist'); l.innerHTML = ''; const T = P.trophies;
  $('rTitle').textContent = title() + ' • ' + fa(T) + ' جام';
  ROAD.forEach((r, i) => {
    const prev = i ? ROAD[i - 1].t : 0, fill = Math.max(0, Math.min(1, (T - prev) / (r.t - prev))), got = claimed(i), ok = T >= r.t;
    const d = document.createElement('div'); d.className = 'rn' + (got ? ' got' : ok ? ' ok' : '');
    const ic = r.chest ? `<i class="rc" style="background-image:url(art/chests/${r.chest}.webp)"></i>` : '<i class="rc coin2"></i>';
    d.innerHTML = `<div class="rail"><i style="height:${(fill * 100).toFixed(0)}%"></i></div><div class="rt"><i class="tro"></i>${fa(r.t)}</div>${ic}<div class="rd"><b>${r.chest ? CHEST_FA[r.chest] : fa(r.coins) + ' سکه'}</b><small>${r.chest ? fa(r.cards) + ' کارت قهرمان' : 'برای ارتقای قهرمان‌ها'}</small></div>` +
      (got ? '<span class="rs">✓</span>' : ok ? '<button class="btn rb">بگیر</button>' : `<span class="rs lock">${fa(r.t - T)}</span>`);
    if (ok && !got) d.querySelector('.rb').onclick = () => { const out = claim(i); if (!out) return; sfx('click'); openReward(out); renderRoad(); renderMenu(); };
    l.appendChild(d);
  });
  const cur = l.querySelector('.ok') || [...l.children].find(c => !c.classList.contains('got')); if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 50);
}
// پنجره‌ی باز شدن صندوق: تکان، درخشش، رو شدن کارت‌ها یکی‌یکی
function openReward(out) {
  const o = $('open'), box = $('oBox'), list = $('oCards'); list.innerHTML = ''; $('oGo').classList.add('hide'); o.classList.remove('hide');
  box.className = 'obox' + (out.chest ? '' : ' coins'); box.style.backgroundImage = out.chest ? `url(art/chests/${out.chest}.webp)` : '';
  $('oT').textContent = out.chest ? CHEST_FA[out.chest] : 'سکه'; let opened = false;
  const reveal = () => {
    if (opened) return; opened = true; box.classList.add('shake'); sfx('chest');
    setTimeout(() => {
      box.classList.add('boom'); sfx('upgrade');
      const items = []; if (out.coins) items.push(`<div class="oc coin"><i class="coin2"></i><b dir="ltr">+${fa(out.coins)}</b></div>`);
      for (const [k, n] of Object.entries(out.cards)) items.push(`<div class="oc"><div style="background-image:url(${heroArt(k)})"></div><span>${HEROES[k].fa}</span><b dir="ltr">+${fa(n)}</b></div>`);
      items.forEach((h, i) => setTimeout(() => { list.insertAdjacentHTML('beforeend', h); sfx('pick', undefined, undefined, 0.6); }, 250 + i * 220));
      setTimeout(() => $('oGo').classList.remove('hide'), 400 + items.length * 220);
    }, 650);
  };
  box.onclick = reveal; setTimeout(reveal, 900);
  $('oGo').onclick = () => { o.classList.add('hide'); sfx('click'); };
}
// تنظیمات: موسیقی، صدا، لرزش صفحه — ذخیره در پروفایل
const SETS = [['mus', 'موسیقی', 'آهنگ دستگاه شور در منو و نبرد'], ['sfx', 'صداها', 'ضربه، سکه، کرنا و…'], ['shake', 'لرزش', 'تکان صفحه و لرزش گوشی در ضربه‌های سنگین']];
const setv = k => P[k] !== false;
function applySets() { setOn('mus', setv('mus')); setOn('sfx', setv('sfx')); }
function renderSets() {
  const l = $('slist'); l.innerHTML = '';
  for (const [k, t, d] of SETS) { const b = document.createElement('div'); b.className = 'tg' + (setv(k) ? ' on' : ''); b.innerHTML = `<div>${t}<small>${d}</small></div><span class="sw"></span>`; b.onclick = () => { P[k] = !setv(k); save(); applySets(); b.classList.toggle('on', setv(k)); sfx('click'); }; l.appendChild(b); }
  const pv = document.createElement('div'); pv.className = 'tg lnk'; pv.innerHTML = '<div>حریم خصوصی<small>چه چیزی نگه داشته می‌شود</small></div><span>‹</span>';
  pv.onclick = () => { sfx('click'); $('priv').classList.remove('hide'); $('privF').src = 'privacy.html'; }; l.appendChild(pv);
}
function renderModes() {
  const l = $('mlist'); l.innerHTML = '';
  for (const [k, m] of Object.entries(MODES)) { const d = document.createElement('div'); d.className = 'mcard' + (k === P.mode ? ' on' : '') + (m.soon ? ' soon' : ''); d.innerHTML = `<div><h4>${m.fa}</h4><p>${m.d}</p></div>${m.soon ? '<span class="tag2">به‌زودی</span>' : ''}`; if (!m.soon) d.onclick = () => { P.mode = k; save(); renderMenu(); closeSheets(); }; l.appendChild(d); }
}

// ---------- شروع ----------
(async () => {
  await loadAll(p => { $('loadBar').firstElementChild.style.width = Math.round(p * 100) + '%'; });
  probeMP();
  $('loading').classList.add('hide');
  if (!Q.has('hero')) startKey = P.sel;
  $('mGo').onclick = async () => {
    const pt = inParty() ? SOC.d.party : null;
    if (pt) { if (!pt.me_lead) return; const r = await api('pstart', Object.assign(pick0(), { mode: P.mode === 'quick' ? 'quick' : 'classic' })); if (!r.ok) { toast(r.d.err || 'سرور در دسترس نیست', 2.4); sfx('bad'); } else socPoll(); return; }
    if (MODES[P.mode].online) { if (!hasId()) { openSheet('fr'); toast('اول یک نام برای خودت انتخاب کن', 2); return; } startSearch(); return; }
    sfx('horn', undefined, undefined, 0.7); hideMenu(); startKey = P.sel; newMatch();
  };
  $('flist').onclick = socClick;
  $('privX').onclick = () => { $('priv').classList.add('hide'); sfx('click'); };
  $('flist').onkeydown = e => { if (e.key === 'Enter') { const b = e.target.parentElement.querySelector('button[data-a]'); if (b) b.click(); } };
  $('invY').onclick = () => { if (SOC.inv) joinParty(SOC.inv.n); };
  $('invN').onclick = () => { $('invp').classList.add('hide'); if (SOC.inv) api('pdeny', { name: SOC.inv.n }); };
  $('srchX').onclick = () => { sfx('click'); stopSearch(true); };
  $('emoBar').innerHTML = EMO.map((e, i) => `<button data-i="${i}">${e}</button>`).join('');
  $('emoBar').onpointerdown = e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) myEmote(+b.dataset.i); };
  $('emo').onpointerdown = e => { e.stopPropagation(); $('emoBar').classList.toggle('hide'); sfx('click'); };
  $('mMode').onclick = () => openSheet('modes');
  $('mQst').onclick = () => { sfx('click'); renderQuests(); openSheet('qst'); };
  $('mTroC').onclick = () => { sfx('click'); renderRoad(); openSheet('road'); };
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { sfx('click'); if (b.dataset.t === 'heroes') openSheet('heroes'); else if (b.dataset.t === 'set') { renderSets(); openSheet('set'); } else if (b.dataset.t === 'fr') openSheet('fr'); else closeSheets(); });
  applySets();
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheets);
  $('again').onclick = () => { if (NEWVER) return applyUpdate(); $('end').classList.add('hide'); $('end').classList.remove('pod'); podiumOff(); clearMatch(); started = false; showMenu(); };
  if (Q.has('auto')) newMatch(); else showMenu();
  requestAnimationFrame(frame);
  window.TG = { get sim() { return sim; }, get net() { return NET; }, get soc() { return SOC; }, get MEI() { return MEI; }, get newVer() { return NEWVER; }, VER, scene, camera, VIEW, renderer, P, openSheet, showMenu,
    freeze(v) { frame.freeze = v; }, pick: showPick, post: POST,
    ff(sec) { if (!sim || NET) return; QUIET = true; for (let i = 0; i < sec * 30 && started; i++) { snapPrev(); sim.step(1 / 30); handleEvents(); } QUIET = false; flushFx(); return sim.t; },   // آزمون: جلو بردن سریع مسابقه
    pause(v) { paused = v; if (!v) last = performance.now(); },
    back() { if (!$('priv').classList.contains('hide')) { $('priv').classList.add('hide'); return true; } if (!$('pick').classList.contains('hide')) { return false; } if (started) return true; if (!$('srch').classList.contains('hide')) { stopSearch(true); return true; } if (['heroes', 'modes', 'set', 'road', 'fr', 'qst'].some(x => !$(x).classList.contains('hide'))) { closeSheets(); return true; } if (!$('end').classList.contains('hide')) { $('again').onclick(); return true; } return false; } };
})();
