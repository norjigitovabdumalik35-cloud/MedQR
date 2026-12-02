import { anatomyNamesRu } from './anatomy-names-ru.js';
import * as THREE from '../vendor/three/three.module.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';

const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));
const clamp = THREE.MathUtils.clamp;
const labels = {
  loading: { ru: 'Загрузка 3D-модели…', uz: '3D model ochilmoqda…', en: 'Opening the 3D model…' },
  surfaces: { ru: 'Подготовка анатомических поверхностей…', uz: 'Anatomik sirtlar tayyorlanmoqda…', en: 'Preparing anatomical surfaces…' },
  unavailable: { ru: 'В этом браузере недоступна 3D-графика. Можно пользоваться изображением и списком структур.', uz: 'Bu brauzerda 3D tasvir ochilmadi. Rasm va tuzilmalar ro‘yxatidan foydalanishingiz mumkin.', en: '3D graphics are unavailable in this browser. You can use the preview and the list of structures.' },
  interrupted: { ru: 'Отображение 3D-модели приостановлено. Список структур доступен.', uz: '3D tasvir vaqtincha to‘xtadi. Tuzilmalar ro‘yxati ochiq.', en: '3D graphics were interrupted. The list of structures is still available.' },
  missing: { ru: 'Не удалось открыть 3D-модель. Проверьте файл и подключение.', uz: '3D modelni ochib bo‘lmadi. Fayl va ulanishni tekshiring.', en: 'The 3D model could not be opened. Check the file and connection.' },
  retry: { ru: 'Повторить', uz: 'Qayta ochish', en: 'Try again' },
  controls: { ru: 'Перетащите модель, чтобы повернуть её. Используйте колесо мыши или жест двумя пальцами для масштабирования. Стрелки на клавиатуре поворачивают модель.', uz: 'Aylantirish uchun sudrang. Yaqinlashtirish uchun g‘ildirak yoki ikki barmoqdan foydalaning. O‘q tugmalari modelni aylantiradi.', en: 'Drag to rotate. Scroll or pinch to zoom. Arrow keys rotate the model.' }
};

function sourceDocument(buffer) {
  const header = new DataView(buffer);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2) throw Error('Invalid GLB');
  const jsonSize = header.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonSize)));
  const atlas = json.asset?.extras?.atlasV2;
  if (!atlas || !Array.isArray(atlas.items) || !atlas.items.length) throw Error('Missing anatomical atlas');
  const original = atlas.original;
  if (original?.jsonChunkB64 && original.binLength > 0) {
    // The atlas stores the original JSON chunk and preserves every original binary byte.
    // Giving GLTFLoader the original scene also avoids instantiating the native badge scenes.
    const text = atob(original.jsonChunkB64);
    const length = 28 + text.length + original.binLength;
    const bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    [0x46546c67, 2, length, text.length, 0x4e4f534a].forEach((n, i) => view.setUint32(i * 4, n, true));
    for (let i = 0; i < text.length; i++) bytes[20 + i] = text.charCodeAt(i);
    view.setUint32(20 + text.length, original.binLength, true);
    view.setUint32(24 + text.length, 0x004e4942, true);
    bytes.set(new Uint8Array(buffer, 28 + jsonSize, original.binLength), 28 + text.length);
    return { atlas, buffer: bytes.buffer, scene: atlas.defaultSourceScene ?? 0 };
  }
  return { atlas, buffer, scene: atlas.defaultSourceScene ?? json.scene ?? 0 };
}

// The surface index keeps triangle ordinals from the original GLB. An actual triangle
// intersection can therefore resolve a reviewed region even on a single, unsegmented mesh.
async function indexSurface(mesh, node, primitive, items, stillCurrent) {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  let xyz = position.isInterleavedBufferAttribute ? position.data.array : position.array;
  let stride = position.isInterleavedBufferAttribute ? position.data.stride : position.itemSize;
  let start = position.isInterleavedBufferAttribute ? position.offset : 0;
  if (position.normalized || position.isFloat16BufferAttribute) {
    xyz = new Float32Array(position.count * 3);
    stride = 3;
    start = 0;
    for (let i = 0; i < position.count; i++) {
      xyz[3 * i] = position.getX(i);
      xyz[3 * i + 1] = position.getY(i);
      xyz[3 * i + 2] = position.getZ(i);
    }
  }
  const indices = geometry.index?.array;
  const n = Math.floor((indices?.length || position.count) / 3);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const low = box.min.toArray();
  const size = box.getSize(new THREE.Vector3()).toArray();
  const cell = Math.max(...size) / (n > 150000 ? 52 : 29);
  const dim = size.map(v => Math.max(1, Math.ceil(v / cell)));
  const counts = new Uint32Array(dim[0] * dim[1] * dim[2]);
  const ranges = new Uint8Array(n * 6);
  const row = dim[0], plane = dim[0] * dim[1];
  let deadline = performance.now() + 12;
  for (let f = 0; f < n; f++) {
    const k = f * 3;
    const ia = start + stride * (indices ? indices[k] : k);
    const ib = start + stride * (indices ? indices[k + 1] : k + 1);
    const ic = start + stride * (indices ? indices[k + 2] : k + 2);
    for (let d = 0; d < 3; d++) {
      const min = Math.min(xyz[ia + d], xyz[ib + d], xyz[ic + d]);
      const max = Math.max(xyz[ia + d], xyz[ib + d], xyz[ic + d]);
      ranges[f * 6 + d] = clamp(Math.floor((min - low[d]) / cell), 0, dim[d] - 1);
      ranges[f * 6 + 3 + d] = clamp(Math.floor((max - low[d]) / cell), 0, dim[d] - 1);
    }
    const off = f * 6;
    for (let z = ranges[off + 2]; z <= ranges[off + 5]; z++) {
      for (let y = ranges[off + 1]; y <= ranges[off + 4]; y++) {
        const base = z * plane + y * row;
        for (let x = ranges[off]; x <= ranges[off + 3]; x++) counts[base + x]++;
      }
    }
    if ((f & 16383) === 16383 && performance.now() >= deadline) {
      await nextTask();
      if (!stillCurrent()) return null;
      deadline = performance.now() + 12;
    }
  }
  const offsets = new Uint32Array(counts.length + 1);
  for (let i = 0; i < counts.length; i++) offsets[i + 1] = offsets[i] + counts[i];
  const cursor = offsets.slice(0, -1);
  const faces = new Uint32Array(offsets[counts.length]);
  for (let f = 0; f < n; f++) {
    const off = f * 6;
    for (let z = ranges[off + 2]; z <= ranges[off + 5]; z++) {
      for (let y = ranges[off + 1]; y <= ranges[off + 4]; y++) {
        const base = z * plane + y * row;
        for (let x = ranges[off]; x <= ranges[off + 3]; x++) faces[cursor[base + x]++] = f;
      }
    }
    if ((f & 16383) === 16383 && performance.now() >= deadline) {
      await nextTask();
      if (!stillCurrent()) return null;
      deadline = performance.now() + 12;
    }
  }
  const mask = items.length <= 255 ? new Uint8Array(n) : new Uint32Array(n);
  let whole = 0;
  const regions = items.map((a, i) => ({ a, number: i + 1, r: a.region })).filter(({ r }) => r?.node === node && r.primitive === primitive);
  for (const { r, number } of regions) {
    if (r.kind === 'whole-component') { whole = number; continue; }
    for (const [start, length] of r.pickTriangles || []) mask.fill(number, start, start + length);
  }
  // A measured anchor's immediate surface takes precedence over a wider adjacent area.
  for (const { r, number } of regions) {
    if (r.kind === 'whole-component') continue;
    for (const [start, length] of r.triangles || []) mask.fill(number, start, start + length);
  }
  // Save only the triangles with individual labels so selecting a small part
  // needn't scan the entire heart mesh on every interaction.
  const countsByPart = new Uint32Array(items.length + 1);
  for (const number of mask) if (number) countsByPart[number]++;
  const facesByPart = Array.from(countsByPart, count => new Uint32Array(count));
  countsByPart.fill(0);
  for (let f = 0; f < n; f++) {
    const number = mask[f];
    if (number) facesByPart[number][countsByPart[number]++] = f;
  }
  const inverse = mesh.matrixWorld.clone().invert(), localRay = new THREE.Ray();
  const tempA = new THREE.Vector3(), tempB = new THREE.Vector3(), tempC = new THREE.Vector3(), hit = new THREE.Vector3();
  const localEnd = new THREE.Vector3(), seen = new Uint32Array(n);
  let stamp = 0;
  function cast(ray, maxWorld = Infinity) {
    localRay.copy(ray).applyMatrix4(inverse);
    const origin = localRay.origin.toArray(), dir = localRay.direction.toArray();
    let entry = 0;
    let exit = Number.isFinite(maxWorld) ? localEnd.copy(ray.direction).multiplyScalar(maxWorld).add(ray.origin).applyMatrix4(inverse).distanceTo(localRay.origin) : Infinity;
    for (let d = 0; d < 3; d++) {
      if (Math.abs(dir[d]) < 1e-15) {
        if (origin[d] < low[d] || origin[d] > low[d] + size[d]) return null;
        continue;
      }
      const a = (low[d] - origin[d]) / dir[d], b = (low[d] + size[d] - origin[d]) / dir[d];
      entry = Math.max(entry, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b));
    }
    if (exit < entry) return null;
    const grid = dir.map((v, d) => clamp(Math.floor((origin[d] + v * entry - low[d]) / cell), 0, dim[d] - 1));
    const step = dir.map(Math.sign), delta = dir.map(v => v ? cell / Math.abs(v) : Infinity);
    const next = dir.map((v, d) => v ? (low[d] + (grid[d] + Number(v > 0)) * cell - origin[d]) / v : Infinity);
    let nearest = exit, triangle = -1;
    if (++stamp >= 0xffffffff) { seen.fill(0); stamp = 1; }
    for (;;) {
      const i = grid[0] + grid[1] * row + grid[2] * plane;
      for (let j = offsets[i]; j < offsets[i + 1]; j++) {
        const f = faces[j];
        if (seen[f] === stamp) continue;
        seen[f] = stamp;
        const k = f * 3;
        tempA.fromArray(xyz, start + stride * (indices ? indices[k] : k));
        tempB.fromArray(xyz, start + stride * (indices ? indices[k + 1] : k + 1));
        tempC.fromArray(xyz, start + stride * (indices ? indices[k + 2] : k + 2));
        if (!localRay.intersectTriangle(tempA, tempB, tempC, false, hit)) continue;
        const dist = hit.distanceTo(localRay.origin);
        if (dist <= nearest) { nearest = dist; triangle = f; }
      }
      const d = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : (next[1] < next[2] ? 1 : 2);
      if (next[d] >= nearest || !Number.isFinite(next[d])) break;
      grid[d] += step[d];
      if (grid[d] < 0 || grid[d] >= dim[d]) break;
      next[d] += delta[d];
    }
    if (triangle < 0) return null;
    localRay.at(nearest, hit).applyMatrix4(mesh.matrixWorld);
    return { distance: hit.distanceTo(ray.origin), triangle, item: items[(mask[triangle] || whole) - 1] };
  }
  return { mesh, facesByPart, whole, indices, cast };
}

function disposeTree(tree) {
  if (!tree) return;
  const geometries = new Set(), materials = new Set(), textures = new Set();
  tree.traverse(o => {
    if (o.geometry) geometries.add(o.geometry);
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => materials.add(m));
  });
  for (const m of materials) {
    for (const v of Object.values(m)) if (v && v.isTexture) textures.add(v);
    m.dispose();
  }
  for (const t of textures) { t.dispose(); t.source?.data?.close?.(); }
  for (const geometry of geometries) geometry.dispose();
}

export function createModelViewer(host, options = {}) {
  let lang = options.language || options.lang || 'uz';
  let atlas = null, root = null, surfaces = [], selected = null, level = null;
  let renderer = null, controls = null, materials = [], marks = [], frame = 0, version = 0;
  let numbers = true, disposed = false, controller = null, request = null, state = 'idle';
  let contextLost = false;
  let radius = 1, lastAspect = 0;
  const initial = new THREE.Vector3(0, 0, 1);
  const origin = new THREE.Vector3(), bounds = new THREE.Box3();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .001, 100);
  const raycaster = new THREE.Raycaster(), line = new THREE.Ray(), ndc = new THREE.Vector2();
  const projection = new THREE.Vector3(), temp = new THREE.Vector3(), rightAxis = new THREE.Vector3(), highlights = [];
  const coarsePointer = matchMedia('(pointer: coarse)');
  const keyLight = new THREE.DirectionalLight(0xfff6eb, 2.2), fill = new THREE.DirectionalLight(0xd6e7ff, .92);
  scene.add(new THREE.HemisphereLight(0xfff8ec, 0xc4d1db, 1.7), keyLight, fill, keyLight.target, fill.target);
  const wrap = document.createElement('div');
  wrap.className = 'medqr-model-viewport';
  wrap.style.cssText = 'position:absolute;inset:0;overflow:hidden;isolation:isolate;';
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.append(wrap);
  const canvas = document.createElement('canvas');
  canvas.className = 'medqr-model-canvas'; canvas.tabIndex = 0;
  canvas.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;';
  const layer = document.createElement('div');
  layer.className = 'medqr-marker-layer'; layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';
  const notice = document.createElement('div');
  notice.className = 'medqr-model-status'; notice.setAttribute('role', 'status');
  notice.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:85%;padding:10px 15px;border-radius:10px;background:#16383fea;color:#fff;text-align:center;font:500 13px/1.4 system-ui,sans-serif;z-index:3;';
  const message = document.createElement('span'), retry = document.createElement('button');
  retry.type = 'button'; retry.style.cssText = 'margin:6px auto 0;padding:5px 9px;border:1px solid #a3c5be;background:transparent;color:white;border-radius:6px;cursor:pointer;';
  notice.append(message, retry); wrap.append(canvas, layer, notice);
  const markerName = item => lang === 'ru' ? anatomyNamesRu[item.id] : item[lang];
  const txt = key => labels[key]?.[lang] || labels[key]?.uz || '';
  function status(next) {
    state = next;
    const shown = contextLost ? 'interrupted' : state;
    const error = ['missing', 'unavailable', 'interrupted'].includes(shown);
    notice.hidden = shown === 'ready' || shown === 'idle';
    notice.style.top = error ? 'auto' : '50%';
    notice.style.bottom = error ? '12px' : 'auto';
    notice.style.width = error ? 'min(90%, 32rem)' : 'auto';
    notice.style.transform = error ? 'translateX(-50%)' : 'translate(-50%,-50%)';
    message.textContent = txt(shown);
    retry.textContent = txt('retry'); retry.hidden = !error;
    if (!retry.hidden) retry.style.display = 'block'; else retry.style.removeProperty('display');
    canvas.tabIndex = shown === 'ready' ? 0 : -1;
    canvas.hidden = error;
    layer.hidden = shown !== 'ready' || !numbers;
    if (controls) controls.enabled = shown === 'ready';
    options.onStatus?.({ state: error ? 'error' : shown, message: message.textContent });
  }
  function queue() {
    if (disposed || contextLost || frame || !renderer) return;
    frame = requestAnimationFrame(() => { frame = 0; if (!disposed) draw(); });
  }
  function draw() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!renderer || contextLost || !w || !h) return;
    camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
    if (canvas.width !== Math.floor(w * pixelRatio) || canvas.height !== Math.floor(h * pixelRatio)) {
      renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false);
    }
    rightAxis.setFromMatrixColumn(camera.matrixWorld, 0);
    keyLight.position.copy(camera.position).addScaledVector(rightAxis, -radius).addScaledVector(camera.up, radius);
    fill.position.copy(camera.position).addScaledVector(rightAxis, radius * 1.8).addScaledVector(camera.up, -radius * .3);
    keyLight.target.position.copy(origin); fill.target.position.copy(origin);
    renderer.render(scene, camera);
    const touchTargets = coarsePointer.matches;
    const occupied = [], minGap = touchTargets ? 44 : w < 550 ? 23 : 26, margin = touchTargets ? 22 : 12;
    if (!numbers) {
      layer.hidden = true;
      return;
    }
    layer.hidden = state !== 'ready';
    const visible = new Set();
    const ordered = marks.slice().sort((a,b) => Number(b.item === selected) - Number(a.item === selected));
    for (const mark of ordered) {
      if (level !== null && mark.item !== selected && String(mark.item.level) !== String(level)) continue;
      projection.copy(mark.point).project(camera);
      if (projection.z <= -1 || projection.z >= 1) continue;
      const x = (.5 + projection.x * .5) * w, y = (.5 - projection.y * .5) * h;
      if (x < margin || x > w-margin || y < margin || y > h-margin || occupied.some(q => Math.hypot(q.x-x,q.y-y) < minGap)) continue;
      const dist = camera.position.distanceTo(mark.point);
      line.origin.copy(camera.position); line.direction.subVectors(mark.point, camera.position).normalize();
      if (surfaces.some(s => s.cast(line, dist - radius * .00014))) continue;
      occupied.push({ x, y });
      mark.button.style.left = x+'px'; mark.button.style.top = y+'px';
      visible.add(mark);
    }
    for (const mark of marks) mark.button.hidden = !visible.has(mark);
  }
  function setupRenderer() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0xffffff, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    controls = new OrbitControls(camera, canvas);
    controls.enabled = false;
    controls.enableDamping = false;
    controls.enablePan = true; controls.screenSpacePanning = true;
    controls.addEventListener('change', queue);
  }
  function removeHighlights() {
    for (const h of highlights) {
      h.removeFromParent();
      if (h.userData.ownGeometry) h.geometry.dispose();
    }
    highlights.length = 0;
    materials.forEach(m => m.dispose()); materials = [];
  }
  function release() {
    removeHighlights(); layer.replaceChildren(); marks = []; surfaces = []; selected = null; atlas = null;
    if (root) { root.removeFromParent(); disposeTree(root); root = null; }
  }
  function fitDistance(dir, aspect) {
    const right = new THREE.Vector3().crossVectors(camera.up, dir);
    if (right.lengthSq() < .000001) right.set(1, 0, 0); else right.normalize();
    const vertical = new THREE.Vector3().crossVectors(dir, right).normalize();
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanX = tanY * Math.max(.15, aspect);
    let fit = 0;
    for (let mask = 0; mask < 8; mask++) {
      temp.set(mask&1?bounds.max.x:bounds.min.x, mask&2?bounds.max.y:bounds.min.y, mask&4?bounds.max.z:bounds.min.z).sub(origin);
      fit = Math.max(fit, temp.dot(dir) + Math.max(Math.abs(temp.dot(right))/tanX, Math.abs(temp.dot(vertical))/tanY));
    }
    return fit;
  }
  function align(direction, center, multiplier = 1) {
    const dir = direction.clone().normalize();
    lastAspect = wrap.clientWidth / Math.max(1, wrap.clientHeight);
    const fit = fitDistance(dir, lastAspect);
    controls.target.copy(center); camera.position.copy(center).addScaledVector(dir, Math.max(radius*.3, fit*multiplier*1.12));
    controls.update(); queue();
  }
  function focus(id) {
    const item = typeof id === 'object' ? id : atlas?.items.find(a => a.id === id || String(a.n) === String(id));
    if (!root || !item) return;
    const point = new THREE.Vector3().fromArray(item.point);
    const target = origin.clone().lerp(point, .66);
    align(new THREE.Vector3().fromArray(item.view || item.normal || initial.toArray()), target, .76);
  }
  function highlight(item) {
    removeHighlights(); if (!item) return;
    const code = atlas.items.indexOf(item) + 1;
    const shader = new THREE.MeshBasicMaterial({ color: 0x78dbc5, transparent: true, opacity: .45,
      side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, toneMapped: false });
    materials.push(shader);
    for (const s of surfaces) {
      const full = s.whole === code;
      let g = s.mesh.geometry;
      if (!full) {
        const faces = s.facesByPart[code];
        if (!faces.length) continue;
        const p = s.mesh.geometry.getAttribute('position');
        const vertices = new Float32Array(faces.length * 9); let at = 0;
        for (const f of faces) {
          for (let k = f*3; k < f*3+3; k++) {
            const ix = s.indices ? s.indices[k] : k;
            vertices[at++] = p.getX(ix); vertices[at++] = p.getY(ix); vertices[at++] = p.getZ(ix);
          }
        }
        g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      }
      const h = new THREE.Mesh(g, shader); h.userData.ownGeometry = !full; h.renderOrder = 2;
      s.mesh.add(h); highlights.push(h);
    }
  }
  function select(id, settings = {}) {
    const item = typeof id === 'object' ? atlas?.items.find(a => a.id === id.id) : atlas?.items.find(a => a.id === id || String(a.n) === String(id));
    if (!item) return null;
    const changed = selected !== item; selected = item;
    if (changed) highlight(item);
    for (const m of marks) {
      const active = m.item === item;
      m.button.setAttribute('aria-pressed', String(active));
      m.button.style.background = active ? '#ffe5a1' : '#126fa2';
      m.button.style.color = active ? '#3c3023' : '#fff';
      m.button.style.zIndex = active ? '2' : '1';
    }
    if (settings.focus !== false) focus(item);
    if (settings.notify) options.onSelect?.(item, { keyboard: !!settings.keyboard });
    queue(); return item;
  }
  function clearSelection() {
    selected = null; removeHighlights();
    for (const m of marks) {
      m.button.setAttribute('aria-pressed','false'); m.button.style.background='#126fa2';m.button.style.color='#fff';m.button.style.zIndex='1';
    }
    queue();
  }
  function reset() { if (root) { clearSelection(); align(initial, origin); } }
  function makeMarks() {
    marks = atlas.items.map(item => {
      const button = document.createElement('button');
      button.type='button';button.className='medqr-marker';button.dataset.id=item.id;button.dataset.number=String(item.n);
      button.setAttribute('aria-pressed','false');button.textContent=String(item.n);
      button.title=markerName(item);button.setAttribute('aria-label',item.n+' · '+markerName(item));
      button.style.cssText='position:absolute;pointer-events:auto;transform:translate(-50%,-50%);width:24px;height:24px;min-width:0;min-height:0;padding:0;border:2px solid #fff;border-radius:50%;background:#126fa2;color:#fff;box-shadow:0 1px 5px #12333370;font:700 11px/1 system-ui,sans-serif;cursor:pointer;text-align:center;';
      button.hidden=true;button.onclick=event=>select(item,{focus:false,notify:true,keyboard:event.detail===0});
      layer.append(button);return { item, button, point: new THREE.Vector3().fromArray(item.point) };
    });
  }
  async function load(topic) {
    if (disposed) return null;
    const token = ++version; controller?.abort(); controller = new AbortController(); request = topic;
    const current = () => !disposed && version === token;
    release(); status('loading'); queue();
    try { setupRenderer(); }
    catch (err) { status('unavailable'); options.onError?.(err); throw err; }
    let candidate = null;
    try {
      const src = typeof topic === 'string' ? topic : topic.modelUrl || topic.url || topic.model;
      const url = new URL(src, document.baseURI);
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw Error('GLB HTTP '+response.status);
      const buffer = await response.arrayBuffer();
      if (!current()) return null;
      const doc = sourceDocument(buffer);
      const gltf = await new GLTFLoader().parseAsync(doc.buffer, new URL('.',url).href);
      candidate = gltf.scenes[doc.scene] || gltf.scene;
      if (!current()) { disposeTree(candidate);return null; }
      status('surfaces'); candidate.updateMatrixWorld(true);
      const objects = []; candidate.traverse(o => { if (o.isMesh) objects.push(o); });
      const indexed = [];
      for (const o of objects) {
        const info = gltf.parser.associations.get(o) || {};
        let node = info.nodes, parent = o.parent;
        while (node == null && parent) { node = gltf.parser.associations.get(parent)?.nodes; parent = parent.parent; }
        const index = await indexSurface(o, node, info.primitives ?? 0, doc.atlas.items, current);
        if (!current()) { disposeTree(candidate); return null; }
        if (index) indexed.push(index);
      }
      if (!indexed.length) throw Error('Model has no selectable surfaces');
      root = candidate; candidate = null; scene.add(root); surfaces = indexed; atlas = doc.atlas;
      bounds.setFromObject(root); bounds.getCenter(origin);radius = Math.max(bounds.getSize(temp).length()*.5,1e-6);
      camera.near=radius*.002;camera.far=radius*55;camera.up.fromArray(atlas.up || [0,1,0]).normalize();
      controls.minDistance=radius*.20;controls.maxDistance=radius*16;
      initial.fromArray(atlas.homeView || [0,.08,1]).normalize();level=atlas.defaultLevel??null;numbers=true;
      makeMarks();align(initial,origin);status('ready');queue(); options.onLoad?.(atlas);return atlas;
    } catch (err) {
      if (candidate) disposeTree(candidate);
      if (!current() || err.name === 'AbortError') return null;
      status('missing'); options.onError?.(err); throw err;
    }
  }
  function setLanguage(value) {
    lang=['uz','ru','en'].includes(value)?value:'uz';canvas.setAttribute('aria-label',txt('controls'));
    for (const m of marks) {m.button.title=markerName(m.item);m.button.setAttribute('aria-label',m.item.n+' · '+markerName(m.item));}
    status(state);
  }
  function zoom(factor) {
    if (!controls||!root||!Number.isFinite(factor)||factor<=0) return;
    const delta = camera.position.clone().sub(controls.target);
    const distance=clamp(delta.length()/factor,controls.minDistance,controls.maxDistance);
    camera.position.copy(controls.target).addScaledVector(delta.normalize(),distance);controls.update();queue();
  }
  const pointerIds = new Set(); let tap = null;
  canvas.addEventListener('pointerdown',e=>{pointerIds.add(e.pointerId);if(pointerIds.size===1&&e.button===0)tap={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};else if(tap)tap.moved=true;},{capture:true});
  canvas.addEventListener('pointermove',e=>{if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>4)tap.moved=true;},{capture:true});
  canvas.addEventListener('pointercancel',e=>{pointerIds.delete(e.pointerId);tap=null;},{capture:true});
  canvas.addEventListener('lostpointercapture',e=>{
    pointerIds.delete(e.pointerId);
    if (tap?.id === e.pointerId) tap = null;
  });
  canvas.addEventListener('pointerup',e=>{
    pointerIds.delete(e.pointerId);
    const hitTap=tap&&tap.id===e.pointerId&&!tap.moved;tap=null;
    if (!hitTap||!root) return;
    const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    raycaster.setFromCamera(ndc,camera);let best=null;
    for(const surface of surfaces){const hit=surface.cast(raycaster.ray,best?.distance??Infinity);if(hit&&(!best||hit.distance<best.distance))best=hit;}
    if(best?.item)select(best.item,{focus:false,notify:true});
  },{capture:true});
  canvas.addEventListener('keydown',e=>{
    if(!root || contextLost || e.ctrlKey || e.metaKey || e.altKey)return;
    if(e.key==='+'||e.key==='='){zoom(1.17);e.preventDefault();return;}
    if(e.key==='-'){zoom(1/1.17);e.preventDefault();return;}
    const xy={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[e.key];
    if(!xy)return;e.preventDefault();const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    s.theta+=xy[0];s.phi+=xy[1];s.makeSafe();camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));controls.update();queue();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (disposed) return;
    contextLost = true;
    cancelAnimationFrame(frame);
    frame = 0;
    status(state);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (disposed) return;
    contextLost = false;
    status(state);
    queue();
  });
  retry.onclick = () => {
    if (options.onRetry) options.onRetry();
    else if (request) load(request).catch(() => {});
  };
  const observer = new ResizeObserver(() => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    if (root && controls && lastAspect && Math.abs(aspect - lastAspect) > 0.0001) {
      const delta = camera.position.clone().sub(controls.target);
      const oldDistance = delta.length();
      const dir = delta.normalize();
      const distance = oldDistance * fitDistance(dir, aspect) / fitDistance(dir, lastAspect);
      camera.position.copy(controls.target).addScaledVector(dir, clamp(distance, controls.minDistance, controls.maxDistance));
      controls.update();
    }
    lastAspect = aspect;
    queue();
  });
  observer.observe(host);
  setLanguage(lang);
  return {load,select,clearSelection,reset,focus,zoom,setLanguage,
    setNumbers(value){numbers=!!value;queue();},
    setLevel(value){level=value==null||value===''?null:value;queue();},
    center(){if(!root)return;const delta=origin.clone().sub(controls.target);camera.position.add(delta);controls.target.copy(origin);controls.update();queue();},
    fit(){if(root)align(camera.position.clone().sub(controls.target),origin);},
    dispose(){if(disposed)return;disposed=true;version++;controller?.abort();cancelAnimationFrame(frame);observer.disconnect();controls?.dispose();release();renderer?.dispose();renderer?.forceContextLoss();wrap.remove();}
  };
}
