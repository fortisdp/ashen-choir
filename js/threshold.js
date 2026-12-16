'use strict';
// A playable cast preview on the steps of Vesper. No campaign state is created here.
let threshold = null;
function openThreshold() {
  const host = $('#choose');
  if (!keeperKit.ready) return;
  if (threshold) {
    host.prepend(threshold.canvas);
    host.classList.add('living');
    threshold.resize();
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.id = 'terrace';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const stage = new T.Scene(),
    cam = new T.OrthographicCamera(-3, 3, 3, -2, 0.1, 40);
  const rnd = randomStream(883);
  const cast = classes.map((role, i) => {
    const a = keeperKit.create([11, 10, 13, 14], i);
    stage.add(a.root);
    const pool = new T.PointLight(role.color, 1.85, 3.4, 2);
    stage.add(pool);
    const spot = new T.PointLight(0xffe0c7, 1.25, 3.1, 2);
    stage.add(spot);
    const feet = group(stage);
    floorShade(feet, 0, 0.009, 0, 2.1, 1.66, 0x060508, 0.85);
    floorShade(feet, 0, 0.009, 0, 1.05, 0.77, 0x030203, 0.93);
    const ring = new Sculpt();
    for (const r of [0.667, 0.713, 0.795]) ring.ring(0, 0.007, 0, r, 0.0057, 0xbe8b46, false, 84);
    for (let j = 0; j < 32; j++) {
      const a = (j * TAU) / 32;
      ring.box(
        Math.sin(a) * 0.752,
        0.007,
        Math.cos(a) * 0.752,
        0.009,
        0.008,
        j % 4 ? 0.047 : 0.082,
        0xca9958,
        a,
      );
    }
    ring.bake(feet, cleanMat);
    const sigil = glow(feet, 0, 0.084, -0.233, 1.55, role.color, 0.36);
    sigil.scale.y = 0.234;
    return { a, pool, spot, feet, sigil, weight: picked === i ? 1 : 0 };
  });
  const sun = new T.DirectionalLight(0xffe8c6, 1.85);
  sun.position.set(-3.6, 5.7, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -2, near: 0.1, far: 16 });
  sun.shadow.normalBias = 0.005;
  sun.shadow.bias = -0.00019;
  const rim = new T.DirectionalLight(0xffab5e, 2.87);
  rim.position.set(-1, 2, -2);
  const edge = new T.DirectionalLight(0xa4c3ec, 1.49);
  edge.position.set(3, 2, -2);
  stage.add(sun, rim, edge, new T.HemisphereLight(0xa3c9fe, 0x966953, 0.95));
  const flagstones = new Sculpt();
  for (let z = -2; z < 3; z++)
    for (let x = -5; x <= 5; x++)
      flagstones.box(
        x * 1.04 + (z % 2) * 0.32,
        -0.157 - rnd() * 0.006,
        z * 0.848,
        1.035,
        0.306,
        0.84,
        0x71695c,
      );
  const stone = valley.wall();
  stone.color.setRGB(0.632, 0.624, 0.621);
  stone.bumpScale = 0.77;
  flagstones.box(0, -0.189, 0, 11.35, 0.307, 4.19, 0x211a15);
  flagstones.bake(stage, stone);
  const ruins = new Sculpt();
  const flame = [];
  for (const k of [-1, 1]) {
    const x = k * 3.585,
      z = -1.875;
    for (const [y, r, h] of [
      [0.089, 0.522, 0.181],
      [0.215, 0.437, 0.08],
      [0.295, 0.42, 0.078],
      [1.81, 0.32, 3.013],
      [0.429, 0.39, 0.124],
      [0.558, 0.362, 0.039],
      [2.302, 0.392, 0.091],
      [2.416, 0.424, 0.132],
      [2.56, 0.469, 0.133],
    ]) {
      ruins.cyl(x, y, z, r * 0.99, r, h, 0x433d38, 16);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      ruins.cyl(x + 0.322 * Math.sin(a), 1.366, z + 0.322 * Math.cos(a), 0.046, 0.064, 1.823, 0x5d5144, 9);
      ruins.cyl(x + 0.322 * Math.sin(a), 2.194, z + 0.322 * Math.cos(a), 0.07, 0.063, 0.093, 0x7b6549, 9);
    }
    for (let i = 0; i < 4; i++)
      ruins.ring(x, 0.342 + i * 0.072, z, 0.394 - 0.011 * i, 0.007, 0x997246, false, 40);
    for (let i = 0; i < 4; i++) {
      const ax = k * (0.27 + 0.405 * i);
      ruins.cyl(x + ax, 0.305, z - 0.056, 0.133, 0.173, 0.618, 0x302a26, 10);
    }
    for (let i = 0; i < 15; i++) {
      const x = k * (2.65 + rnd() * 0.99),
        z = 0.612 + rnd() * 0.57,
        h = 0.06 + rnd() * 0.295;
      ruins.cyl(x, h / 2, z, 0.025, 0.029, h, 0xb58656, 10);
      ruins.oval(x, h + 0.032, z, 0.014, 0.044, 0.014, 0xffdf98, 0, true, 7);
      flame.push(glow(stage, x, h + 0.045, z, 0.416, 0xff8d34, 0.88));
    }
    const fire = new T.PointLight(0xff6e1c, 2.45, 2.88);
    fire.position.set(k * 3.09, 0.5, 0.64);
    stage.add(fire);
  }
  ruins.bake(stage, valley.wall());
  const sparks = new T.BufferGeometry(),
    points = [];
  for (let i = 0; i < 510; i++) points.push(rnd() * 10 - 5, rnd() * 4, rnd() * 4 - 2);
  sparks.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const dust = new T.Points(
    sparks,
    new T.PointsMaterial({
      map: auraMap,
      size: 0.027,
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      color: 0xffb666,
      depthWrite: false,
    }),
  );
  stage.add(dust);
  let spacing;
  function resize() {
    const width = innerWidth / innerHeight;
    const span = 4.67;
    cam.left = -width * span * 0.5;
    cam.right = -cam.left;
    cam.top = 3.022;
    cam.bottom = cam.top - span;
    cam.position.set(0, 1.83, 10);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    spacing = Math.min(0.248 * width, 0.411) * span;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 2730 / innerWidth));
    renderer.setSize(innerWidth, innerHeight, false);
    host.style.setProperty('--stride', Math.min(innerWidth * 0.248, innerHeight * 0.411) + 'px');
  }
  function draw(t, dt) {
    for (const [i, item] of cast.entries()) {
      const { a, pool, spot, feet, sigil } = item;
      const w = (item.weight += ((i === picked ? 1 : 0) - item.weight) * (1 - Math.exp(-dt * 7.8)));
      const x = (i - 1) * spacing,
        z = -0.401 + w * 0.69;
      a.root.position.set(x, 0.012, z);
      a.root.rotation.y = [0.365, -0.392, -0.426][i] + 0.063 * Math.sin(0.72 * t + i * 2);
      a.root.scale.setScalar((0.913 + w * 0.117) * Math.min(1, spacing / 1.33));
      a.sample([['Idle', (t / 3 + i * 0.317) % 1, 1]]);
      pool.position.set(x - 0.411, 0.87, z - 0.687);
      pool.intensity = 1.21 + 2.93 * w;
      spot.position.set(x + 0.32, 1.911, z + 1.207);
      spot.intensity = 0.46 + 3.19 * w;
      feet.position.set(x, 0, z);
      feet.scale.setScalar(Math.min(1, spacing / 1.81));
      sigil.material.opacity = 0.087 + w * (0.326 + 0.062 * Math.sin(3 * t));
    }
    flame.forEach((f, i) => (f.material.opacity = 0.754 + 0.194 * Math.sin(t * 7.32 + i)));
    const pos = sparks.getAttribute('position');
    for (let j = 0; j < pos.count; j++)
      pos.setXYZ(
        j,
        points[3 * j] + 0.31 * Math.sin(t * 0.63 + j),
        (points[3 * j + 1] + t * (0.126 + 0.136 * Math.cos(j))) % 4,
        points[3 * j + 2],
      );
    pos.needsUpdate = true;
    renderer.render(stage, cam);
  }
  host.prepend(canvas);
  host.classList.add('living');
  window.addEventListener('resize', resize);
  threshold = { draw, resize, canvas };
  resize();
  draw(0, 0);
}
