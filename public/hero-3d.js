/* =====================================================
   Sri Balaji Industries – hero-3d.js
   Floating 3D tamarind seeds and kernels behind the hero.
   Follows the mouse (desktop) or a finger drag (touch),
   drifts with scroll, and pauses when the hero is off screen.
   Skipped entirely for reduced-motion users or without WebGL.
   ===================================================== */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const hero = document.querySelector('.hero');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

if (hero && !reduceMotion && webglAvailable()) init();

function init() {
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-3d';
  canvas.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);

  const isSmall = window.matchMedia('(max-width: 899px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isSmall, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall ? 1.25 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x061a20, 12, 26);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
  camera.position.set(0, 0, 16);

  /* Lights: warm key light, gold rim, soft fill */
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x0b2a33, 0.9));
  const key = new THREE.DirectionalLight(0xffe2a8, 2.2);
  key.position.set(6, 8, 10);
  scene.add(key);
  const rim = new THREE.PointLight(0xe0a526, 60, 40);
  rim.position.set(-8, -4, 6);
  scene.add(rim);

  /* Whole tamarind seed: flattened, slightly squared, glossy brown */
  const seedGeo = new THREE.SphereGeometry(1, 28, 18);
  {
    const p = seedGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const sq = 1 + 0.18 * (1 - Math.abs(x * y)); // a touch boxier
      p.setXYZ(i, x * 0.95 * sq, y * 0.75 * sq, z * 0.32);
    }
    seedGeo.computeVertexNormals();
  }
  const seedMat = new THREE.MeshStandardMaterial({ color: 0x4a2414, roughness: 0.28, metalness: 0.15 });

  /* Kernel piece: chunky low-poly, creamy */
  const kernelGeo = new THREE.IcosahedronGeometry(0.75, 1);
  {
    const p = kernelGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getX(i) * 1.05, p.getY(i) * 0.8, p.getZ(i) * 0.5);
    }
    kernelGeo.computeVertexNormals();
  }
  const kernelMat = new THREE.MeshStandardMaterial({ color: 0xe9d3a3, roughness: 0.75, metalness: 0, flatShading: true });

  const nSeeds = isSmall ? 16 : 34;
  const nKernels = isSmall ? 16 : 34;
  const seeds = new THREE.InstancedMesh(seedGeo, seedMat, nSeeds);
  const kernels = new THREE.InstancedMesh(kernelGeo, kernelMat, nKernels);
  const group = new THREE.Group();
  group.add(seeds, kernels);
  scene.add(group);

  /* Gold dust */
  const dustCount = isSmall ? 140 : 320;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 34;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 16 - 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xf0bb45, size: 0.06, transparent: true, opacity: 0.7, depthWrite: false }));
  group.add(dust);

  /* Per-instance motion data. Objects favour the right side and edges
     so the headline on the left stays readable. */
  const rand = (a, b) => a + Math.random() * (b - a);
  function makeItems(n) {
    return Array.from({ length: n }, () => {
      const side = Math.random() < 0.7 ? 1 : -1;
      return {
        x: side > 0 ? rand(1.5, 13) : rand(-17, -10.5),
        y: rand(-8, 8),
        z: side > 0 ? rand(-9, 3) : rand(-11, -4),
        s: rand(0.45, 1.05),
        rx: rand(0, Math.PI * 2), ry: rand(0, Math.PI * 2), rz: rand(0, Math.PI * 2),
        vx: rand(-0.4, 0.4), vy: rand(-0.5, 0.5), vz: rand(-0.3, 0.3),
        phase: rand(0, Math.PI * 2), bob: rand(0.15, 0.45), speed: rand(0.3, 0.7),
      };
    });
  }
  const seedItems = makeItems(nSeeds);
  const kernelItems = makeItems(nKernels);

  const dummy = new THREE.Object3D();
  let xSpread = 1; // squeezes positions (not shapes) on narrow screens
  function update(mesh, items, t, dt) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.rx += it.vx * dt; it.ry += it.vy * dt; it.rz += it.vz * dt;
      dummy.position.set(it.x * xSpread, it.y + Math.sin(t * it.speed + it.phase) * it.bob, it.z);
      dummy.rotation.set(it.rx, it.ry, it.rz);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /* Pointer / touch / scroll input */
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    target.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    target.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { target.x = 0; target.y = 0; });

  let scrollY = window.scrollY;
  window.addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });

  /* Size */
  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep objects framed on tall phone screens
    camera.position.z = camera.aspect < 0.8 ? 20 : 16;
    xSpread = Math.min(1, Math.max(0.42, camera.aspect / 1.7));
    scene.fog.near = camera.position.z - 4;
    scene.fog.far = camera.position.z + 10;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(hero);
  resize();

  /* Only run while the hero is visible */
  let running = false, raf = 0, last = performance.now();
  const clock = { t: 0 };
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    clock.t += dt;

    current.x += (target.x - current.x) * 0.05;
    current.y += (target.y - current.y) * 0.05;
    group.rotation.y = current.x * 0.28 + Math.sin(clock.t * 0.1) * 0.05;
    group.rotation.x = current.y * 0.16;
    group.position.y = scrollY * 0.006;
    dust.rotation.y = clock.t * 0.015;

    update(seeds, seedItems, clock.t, dt);
    update(kernels, kernelItems, clock.t, dt);
    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !running) {
      running = true; last = performance.now(); raf = requestAnimationFrame(frame);
    } else if (!entry.isIntersecting && running) {
      running = false; cancelAnimationFrame(raf);
    }
  }).observe(hero);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (hero.getBoundingClientRect().bottom > 0) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  });

  // fade the canvas in once the first frame is drawn
  requestAnimationFrame(() => canvas.classList.add('ready'));
}
