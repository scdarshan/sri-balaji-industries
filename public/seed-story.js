/* =====================================================
   Sri Balaji Industries – seed-story.js
   Scroll-driven 3D story: one tamarind seed whose husk cracks
   away, revealing the kernel, which then breaks into pieces.
   Scrolling drives the story; dragging sideways spins the seed.
   Without WebGL (or with reduced motion) the section stays a
   plain list of steps.
   ===================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

const section = document.getElementById('process');
const canvas = section && section.querySelector('.story-canvas');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}


/* ── helpers ─────────────────────────────────────── */
const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function rng(seed) { // small deterministic PRNG so the seed looks the same every visit
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise(x, y, z) {
  return Math.sin(x * 3.1 + y * 1.7) * 0.5
    + Math.sin(y * 4.3 + z * 2.9 + 1.3) * 0.3
    + Math.sin(z * 5.1 + x * 2.3 + 2.1) * 0.2;
}

/* Tamarind seed outline: flat, rounded-rhombus, a little lopsided */
function seedGeometry(scale, bump, zf = 0.38) {
  const g = new THREE.SphereGeometry(1, 96, 64);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const th = Math.atan2(y, x);
    // rounded-square outline (superellipse): straight-ish sides, soft corners
    const n = 2.7, ct = Math.abs(Math.cos(th + 0.12)), st = Math.abs(Math.sin(th + 0.12));
    const sq = Math.pow(Math.pow(ct, n) + Math.pow(st, n), -1 / n) * 0.93;
    const flat = Math.pow(Math.abs(z), 0.8) * Math.sign(z);
    let X = x * sq, Y = y * 0.86 * sq, Z = flat * zf;
    X += 0.12 * Y - 0.02;            // lean into a slight rhombus
    Y += 0.05 * X * X;               // and a little lopsided, like a real seed
    const r = (1 + noise(x, y, z) * 0.03 + (bump ? (noise(x * 3, y * 3, z * 3) * 0.6 + noise(x * 9, y * 8, z * 7) * 0.4) * bump : 0)) * scale;
    p.setXYZ(i, X * r, Y * r, Z * r);
  }
  g.computeVertexNormals();
  return g;
}

/* Colour the husk: deep reddish brown with the lighter oval ring
   (the "areole") that real tamarind seeds have on each flat face */
function paintHusk(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  const base = new THREE.Color('#3a160a'), ring = new THREE.Color('#6e4224'), inner = new THREE.Color('#471d0c');
  const col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const face = Math.abs(n.getZ(i));
    const d = Math.hypot(p.getX(i) / 0.6, p.getY(i) / 0.47);
    const band = smooth(0.82, 0.9, d) * (1 - smooth(0.95, 1.02, d)) * smooth(0.6, 0.9, face);
    c.copy(base).lerp(inner, smooth(0.5, 0.9, face) * (1 - smooth(0.85, 0.95, d)) * 0.7).lerp(ring, band * 0.5);
    const v = 1 + noise(p.getX(i) * 6, p.getY(i) * 6, p.getZ(i) * 6) * 0.05;
    col[i * 3] = c.r * v; col[i * 3 + 1] = c.g * v; col[i * 3 + 2] = c.b * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

function paintKernel(g) {
  const p = g.attributes.position;
  const a = new THREE.Color('#c99a58'), b = new THREE.Color('#a5733a'), c = new THREE.Color();
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 + 0.5 * (0.6 * noise(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4) + 0.4 * noise(p.getX(i) * 13, p.getY(i) * 11, p.getZ(i) * 9));
    c.copy(a).lerp(b, t * 0.75);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/* Directions spread evenly over a sphere, slightly jittered */
function directions(k, rand) {
  const out = [];
  for (let i = 0; i < k; i++) {
    const y = 1 - (i + 0.5) * (2 / k);
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5)) + rand() * 0.6;
    out.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize());
  }
  return out;
}

/* Split the husk surface into shards by direction (thin shell pieces) */
function shatter(geo, k, rand) {
  const g = geo.toNonIndexed();
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array;
  const dirs = directions(k, rand);
  const buckets = dirs.map(() => []);
  for (let t = 0; t < P.length; t += 9) {
    const cx = (P[t] + P[t + 3] + P[t + 6]) / 3;
    const cy = (P[t + 1] + P[t + 4] + P[t + 7]) / 3 / 0.84;
    const cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3 / 0.4;
    let best = 0, bestDot = -Infinity;
    for (let d = 0; d < dirs.length; d++) {
      const dot = cx * dirs[d].x + cy * dirs[d].y + cz * dirs[d].z;
      if (dot > bestDot) { bestDot = dot; best = d; }
    }
    buckets[best].push(t);
  }
  return buckets.filter(b => b.length).map(tris => {
    const pos = [], nor = [], col = [];
    tris.forEach(t => { for (let v = 0; v < 9; v++) { pos.push(P[t + v]); nor.push(N[t + v]); col.push(C[t + v]); } });
    const center = new THREE.Vector3();
    for (let i = 0; i < pos.length; i += 3) { center.x += pos[i]; center.y += pos[i + 1]; center.z += pos[i + 2]; }
    center.divideScalar(pos.length / 3);
    for (let i = 0; i < pos.length; i += 3) { pos[i] -= center.x; pos[i + 1] -= center.y; pos[i + 2] -= center.z; }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return {
      geometry: out, center, dir: center.clone().normalize(),
      axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      spin: 1.2 + rand() * 2.2, delay: rand() * 0.35,
    };
  });
}

/* Break the kernel into solid chips: each chip is the convex hull of the
   kernel's surface points in one wedge plus points near the core, which
   gives clean flat break faces like real broken kernel pieces. */
function chips(kernelGeo, k, rand) {
  const p = kernelGeo.attributes.position;
  // Equal-area cuts: measure the kernel's outline radius all the way round,
  // then place the cuts so every piece covers the same share of the kernel.
  const BINS = 360, rMax = new Float32Array(BINS);
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i)) + Math.PI;
    const b = Math.min(BINS - 1, Math.floor(a / (2 * Math.PI) * BINS));
    rMax[b] = Math.max(rMax[b], Math.hypot(p.getX(i), p.getY(i)));
  }
  for (let b = 0; b < BINS; b++) if (!rMax[b]) rMax[b] = rMax[(b + BINS - 1) % BINS];
  let total = 0; const area = Array.from(rMax, r => (total += r * r, total));
  const cuts = [];
  for (let s = 0, b = 0; s < k; s++) {
    const goal = total * s / k;
    while (area[b] < goal) b++;
    cuts.push((b / BINS) * 2 * Math.PI - Math.PI);
  }
  cuts.push(cuts[0] + 2 * Math.PI);
  const sets = cuts.slice(0, k).map(() => []);
  for (let i = 0; i < p.count; i += 2) {
    let a = Math.atan2(p.getY(i), p.getX(i));
    while (a < cuts[0]) a += 2 * Math.PI;
    for (let s = 0; s < k; s++) if (a < cuts[s + 1]) { sets[s].push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))); break; }
  }
  const tan = new THREE.Color('#b98a4c'), cream = new THREE.Color('#e8d3a6'), c = new THREE.Color();
  return sets.map((pts, s) => {
    const mid = (cuts[s] + cuts[s + 1]) / 2;
    const md = new THREE.Vector3(Math.cos(mid), Math.sin(mid), 0);
    // a jagged break: core points pulled slightly into this wedge, at varied depth
    for (const z of [-0.22, -0.08, 0.08, 0.22]) pts.push(md.clone().multiplyScalar(0.07).setZ(z));
    const geo = new ConvexGeometry(pts);
    geo.computeBoundingBox();
    const center = geo.boundingBox.getCenter(new THREE.Vector3());
    geo.translate(-center.x, -center.y, -center.z);
    // break faces (facing sideways, not outward) are pale cream; the rest keeps the kernel's tan
    const n = geo.attributes.normal, col = new Float32Array(n.count * 3);
    const out = new THREE.Vector3(center.x, center.y, 0).normalize();
    for (let i = 0; i < n.count; i += 3) {
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      const isBreak = Math.abs(nz) < 0.55 && (nx * out.x + ny * out.y) < 0.45;
      c.copy(isBreak ? cream : tan).multiplyScalar(0.96 + rand() * 0.08);
      for (let v = 0; v < 3; v++) { col[(i + v) * 3] = c.r; col[(i + v) * 3 + 1] = c.g; col[(i + v) * 3 + 2] = c.b; }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return {
      geometry: geo, center, dir: out,
      axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      spin: 0.9, delay: 0, lift: s / k,
    };
  });
}

/* ── scene ───────────────────────────────────────── */
function init() {
  section.classList.add('story--3d');
  const stage = section.querySelector('.story-stage');
  const steps = [...section.querySelectorAll('.story-step')];
  const dots = [...section.querySelectorAll('.story-progress li')];
  const rand = rng(2002);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  const key = new THREE.DirectionalLight(0xffe7c2, 1.5);
  key.position.set(3, 5, 6);
  scene.add(key);
  const rim = new THREE.PointLight(0xe0a526, 40, 20);
  rim.position.set(-3.5, 1.5, -3);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x0b2a33, 0.35));

  /* materials */
  const huskMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.38,
    envMapIntensity: 0.6, side: THREE.DoubleSide, transparent: true,
  });
  const kernelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.35 });
  const chipMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, envMapIntensity: 0.3 });

  /* model */
  const model = new THREE.Group();
  scene.add(model);
  const spinner = new THREE.Group();
  model.add(spinner);

  const huskGeo = seedGeometry(1, 0, 0.4);
  paintHusk(huskGeo);
  const shards = shatter(huskGeo, 16, rand).map(s => {
    const m = new THREE.Mesh(s.geometry, huskMat.clone());
    m.position.copy(s.center);
    spinner.add(m);
    return { ...s, mesh: m };
  });

  const kernelGeo = seedGeometry(0.93, 0.03, 0.4);
  paintKernel(kernelGeo);
  // whole kernel, swapped for solid chips the moment it starts to break
  const kernel = new THREE.Mesh(kernelGeo, kernelMat);
  spinner.add(kernel);
  const chunks = chips(kernelGeo, 8, rand).map(s => {
    const m = new THREE.Mesh(s.geometry, chipMat);
    m.position.copy(s.center);
    m.visible = false;
    spinner.add(m);
    return { ...s, mesh: m };
  });

  /* soft floor shadow */
  const sc = document.createElement('canvas');
  sc.width = sc.height = 128;
  const sx = sc.getContext('2d');
  const grad = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = grad; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.45;
  model.add(shadow);

  /* layout: object right of the text on wide screens, above it on phones */
  let portrait = false, spreadScale = 1;
  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    portrait = camera.aspect < 0.9;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const needH = portrait ? 3.4 : 3.9;
    const needW = portrait ? 3.3 : 8.2;
    const z = Math.max(needH / (2 * tan), needW / (2 * tan * camera.aspect));
    camera.position.set(0, 0.55, z);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    const visH = 2 * z * tan;
    spreadScale = portrait ? 0.6 : 1;
    model.position.set(portrait ? 0 : Math.min(2.2, camera.aspect * 0.95), portrait ? visH * 0.17 : 0, 0);
    model.scale.setScalar(portrait ? 0.92 : 1);
  }
  new ResizeObserver(layout).observe(stage);
  layout();

  /* scroll progress (0 → 1 across the pinned section) */
  let target = 0, prog = 0;
  function readScroll() {
    const r = section.getBoundingClientRect();
    const total = section.offsetHeight - stage.offsetHeight;
    target = total > 0 ? clamp01(-r.top / total) : 0;
  }
  window.addEventListener('scroll', readScroll, { passive: true });
  window.addEventListener('resize', readScroll);
  readScroll();

  /* sideways drag spins the seed; vertical swipes still scroll */
  let dragging = false, lastX = 0, spinVel = 0, spin = 0;
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    spinVel = (e.clientX - lastX) * 0.012;
    spin += spinVel; lastX = e.clientX;
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  /* steps UI */
  let activeStep = -1;
  function setStep(i) {
    if (i === activeStep) return;
    activeStep = i;
    steps.forEach((s, n) => s.classList.toggle('is-active', n === i));
    dots.forEach((d, n) => d.classList.toggle('is-active', n <= i));
  }

  const q = new THREE.Quaternion();
  let time = 0, last = performance.now();

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now; time += dt;
    prog += (target - prog) * Math.min(1, dt * 7);

    if (!dragging) { spinVel *= 0.94; spin += spinVel; }

    const husk = smooth(0.2, 0.46, prog);
    const split = smooth(0.7, 0.94, prog);

    spinner.rotation.y = prog * Math.PI * 2 + spin + Math.sin(time * 0.5) * 0.12;
    spinner.rotation.x = -0.32 + Math.sin(time * 0.35) * 0.05;
    spinner.position.y = Math.sin(time * 1.1) * 0.05;

    shards.forEach(s => {
      const h = clamp01((husk - s.delay * 0.6) / 0.75);
      const e = h * h;
      s.mesh.position.copy(s.center)
        .addScaledVector(s.dir, (h * 0.6 + e * 2.6) * spreadScale)
        .add({ x: 0, y: -e * 1.1, z: 0 });
      q.setFromAxisAngle(s.axis, e * s.spin);
      s.mesh.quaternion.copy(q);
      const o = 1 - smooth(0.45, 1, h);
      s.mesh.material.opacity = o;
      s.mesh.visible = o > 0.01;
    });

    const broken = split > 0.015;
    kernel.visible = !broken;
    chunks.forEach(c => {
      c.mesh.visible = broken;
      const h = smooth(c.delay * 0.4, 1, split);
      c.mesh.position.copy(c.center)
        .addScaledVector(c.dir, h * 0.75 * spreadScale)
        .add({ x: 0, y: Math.sin(time * 1.3 + c.lift * 6) * 0.04 * h, z: 0 });
      q.setFromAxisAngle(c.axis, h * c.spin * 0.35);
      c.mesh.quaternion.copy(q);
    });

    shadow.scale.setScalar(1 + split * 0.6 * spreadScale);
    shadow.material.opacity = 0.85 - split * 0.3;

    setStep(prog < 0.2 ? 0 : prog < 0.47 ? 1 : prog < 0.7 ? 2 : 3);
    const bar = section.querySelector('.story-bar span');
    if (bar) bar.style.transform = `scaleX(${prog.toFixed(3)})`;

    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }

  // Run only while the section is near the screen and the tab is visible.
  let running = false, raf = 0, inView = false;
  function sync() {
    const want = inView && !document.hidden;
    if (want && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!want && running) { running = false; cancelAnimationFrame(raf); }
  }
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }, { rootMargin: '200px 0px' }).observe(section);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', () => { readScroll(); sync(); });

  setStep(0);
  renderer.render(scene, camera);
  requestAnimationFrame(() => section.classList.add('story--ready'));
}

/* start (after all helpers above are defined) */
if (section && canvas && !reduceMotion && webglOK()) {
  try { init(); } catch (err) {
    console.error('3D story disabled:', err);
    section.classList.remove('story--3d');
  }
}
