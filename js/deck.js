'use strict';
const textureBank = {};
async function textures() {
  for (const id of ['floor', 'sky']) {
    const img = document.getElementById(id + 'Image');
    await img.decode();
    const map = new T.Texture(img);
    map.colorSpace = T.SRGBColorSpace;
    map.needsUpdate = true;
    if (id === 'floor') {
      map.wrapT = map.wrapS = T.RepeatWrapping;
      map.anisotropy = 4;
    }
    textureBank[id] = map;
  }
  textureBank.mist = canvasMap(256, 256, (ctx, w, h) => {
    const data = ctx.getImageData(0, 0, w, h),
      rnd = randomStream(765);
    let field = new Float32Array(w * h);
    for (let s = 64; s > 1; s /= 2) {
      const n = w / s + 1,
        l = Array.from({ length: n * n }, rnd);
      for (let i = 0; i < field.length; i++) {
        const x = (i % w) / s,
          y = ((i / w) | 0) / s,
          a = x % 1,
          b = y % 1,
          j = (y | 0) * n + (x | 0);
        field[i] +=
          ((l[j] * (1 - a) + l[j + 1] * a) * (1 - b) + (l[j + n] * (1 - a) + l[j + n + 1] * a) * b) *
          s ** 0.53;
      }
    }
    for (let i = 0; i < w * h; i++) {
      const r = Math.hypot((i % w) - 128, ((i / w) | 0) - 128) / 128;
      data.data.set([255, 255, 255, Math.max(0, field[i] - 6) * 24 * Math.max(0, 1 - r * r) ** 2], i * 4);
    }
    ctx.putImageData(data, 0, 0);
  });
  textureBank.flame = canvasMap(96, 192, (ctx, w, h) => {
    const img = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < w * h; i++) {
      let v = ((i / w) | 0) / h,
        u = (i % w) / w - 0.5 + 0.056 * Math.sin(7 * v) + 0.08 * Math.sin(16 * v) * (1 - v);
      const a = 1 - Math.abs(u) / (0.026 + 0.32 * v ** 1.2) - Math.max(0, v - 0.81) * 4.65;
      const k = clamp(a * v * 1.43, 0, 1);
      img.data.set([255, 70 + 210 * k, 12 + 207 * k * k, clamp(a * 1.77, 0, 1) * 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
  });
}
function createBell(parent, x, y, z, scale = 1) {
  const g = group(parent, x, y, z),
    s = new Sculpt();
  s.profile(
    [
      [-1.18, 0.964],
      [-1.07, 0.949],
      [-1.012, 0.763],
      [-0.78, 0.657],
      [-0.56, 0.581],
      [-0.286, 0.526],
      [-0.183, 0.445],
      [-0.117, 0.283],
      [-0.082, 0.128],
      [0, 0.104],
    ],
    0x967344,
    0.009,
    40,
  );
  for (const [a, r] of [
    [-1.12, 0.969],
    [-0.89, 0.732],
    [-0.63, 0.61],
    [-0.37, 0.569],
    [-0.285, 0.552],
  ])
    s.cyl(0, a, 0, r, r, 0.031, gold, 40);
  for (let i = 0; i < 14; i++) {
    const u = (TAU * i) / 14;
    s.oval(Math.sin(u) * 0.591, -0.511, Math.cos(u) * 0.591, 0.031, 0.087, 0.031, pale, 0, true, 7);
  }
  s.cyl(0, -0.914, 0, 0.067, 0.071, 0.675, deep, 14);
  s.oval(0, -1.265, 0, 0.134, 0.182, 0.132, iron);
  s.bake(g, cleanMat);
  g.scale.setScalar(scale);
  return g;
}
function makeDeck(view, zone) {
  const root = view.world,
    deck = decks[zone],
    rnd = randomStream(8223 + zone),
    chunks = new Map(),
    props = {},
    fires = [],
    lamps = [],
    beacons = {},
    mist = [],
    bells = [],
    cloths = [];
  const stone = 0x908577,
    ash = 0x5f6064,
    basalt = 0x41434a,
    marble = 0x887961;
  const batch = (x, z) => {
    const k = Math.floor((x + 4) / 9) + ':' + Math.floor((z + 4) / 9);
    if (!chunks.has(k)) chunks.set(k, new Sculpt());
    return chunks.get(k);
  };
  const light = (x, y, z, color, power, range) => lamps.push({ x, y, z, color, power, range });
  const floor = new Sculpt(),
    garden = new Sculpt();
  const shadow = (x, z, r) => floorShade(root, x, 0.025, z, r, r, 0x060409, 0.96);
  const tint = zone ? 0x6b5060 : 0x526978;
  const wallMat = valley.wall();
  const paving = [0xd8d6d4, 0xdad7cf, 0xe6dccc, 0xc4c8ce, 0xccc9c2];
  function grass(x, z, count) {
    for (let j = 0; j < count; j++) {
      const X = x + rnd() * 0.69 - 0.345,
        Z = z + rnd() * 0.69 - 0.345,
        h = 0.045 + rnd() ** 2 * 0.217,
        a = rnd() * TAU,
        w = 0.003 + rnd() * 0.013;
      garden.face(
        [X - w, 0.007, Z - 0.026],
        [X + w, 0.004, Z + 0.026],
        [X + Math.sin(a) * 0.19, h, Z + Math.cos(a) * 0.19],
        rnd() < 0.45 ? 0x85703a : 0x41442b,
      );
    }
  }
  function tree(x, z, height) {
    const s = batch(x, z);
    const limb = (p, angle, h, w, level) => {
      const [X, Y, Z] = p,
        x1 = X + h * Math.sin(angle) * 0.52,
        z1 = Z + h * Math.cos(angle) * 0.45;
      const end = [x1, Y + h * (0.59 + rnd() * 0.53), z1];
      s.tube(
        [p, [(X + x1) * 0.5 + 0.21 * h * Math.cos(angle), Y + h * 0.37, (Z + z1) * 0.5], end],
        w,
        0x41342b,
        w * 0.24,
        false,
        6,
        4,
      );
      if (level > 0)
        for (let i = 0; i < 3; i++)
          limb(end, angle - 1.34 + i * 1.36 + rnd(), h * (0.47 + rnd() * 0.31), w * 0.48, level - 1);
    };
    limb([x, -0.81, z], rnd() * 6, height * 0.65, 0.291, 3);
    for (let j = 0; j < 4; j++) limb([x, -1, z], j * 1.53, height * 0.36, 0.104, 2);
  }
  for (const { x, z, kind } of deck.values()) {
    const s = batch(x, z),
      bridge = kind === 'approach' || kind === 'bridge';
    const color = paving[Math.floor(rnd() * 5)];
    floor.surface(2, 2, (u, v) => [x + u * 2 - 1, 0, z + 1 - v * 2], color);
    for (let [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (tileAt(zone, x + 2 * dx, z + 2 * dz)) continue;
      const block = (a, b, y, w, h, d, c, r = 0) =>
        s.box(x + dx * a + dz * b, y, z + dz * a + dx * b, dx ? d : w, h, dx ? w : d, c, r);
      block(0.91, 0, -2.94, 2.06, 5.8, 0.77, stone);
      for (let j = 0; j < 7; j++)
        for (let v = 0; v < 2; v++) {
          const w = v - 0.5 + (j % 2 ? 0.4 : 0);
          block(
            1.24,
            w,
            -0.49 - 0.39 * j,
            0.981,
            0.367,
            0.155 + 0.021 * Math.sin(j * 7 + x + z + v),
            j % 3 ? stone : ash,
          );
        }
      block(0.98, 0, -0.33, 2, 0.31, 1.03, marble);
      block(1.11, 0, -1.03, 2, 0.192, 0.677, marble);
      block(1.15, 0, -4.53, 0.74, 8.6, 0.95, stone);
      const h = bridge ? 0.27 : rnd() > 0.7 ? 0.17 : 0.48;
      for (let i = 0; i < 3; i++) {
        const a = rnd() * 0.232;
        block(0.942, (i - 1) * 0.655, h * 0.5, 0.65, h + a, 0.409, marble, (rnd() - 0.5) * 0.08);
        block(0.941, (i - 1) * 0.655, h + a * 0.5 + 0.015, 0.644, 0.068, 0.482, marble);
      }
      if (bridge) {
        block(0.934, 0, 0.49, 0.417, 1.1, 0.477, marble);
        block(0.934, 0, 1.01, 0.537, 0.12, 0.594, marble);
        block(0.934, 0, 1.122, 0.256, 0.111, 0.271, stone);
      }
      for (let j = 0; j < 9; j++) {
        const a = rnd() * 1.83 - 0.91,
          b = 0.63 - rnd() * 0.814,
          r = 0.037 + rnd() ** 3 * 0.17;
        s.oval(
          x + dx * b + dz * a,
          0.022,
          z + dz * b + dx * a,
          r,
          r * (0.234 + rnd() * 0.436),
          r * 0.72,
          rnd() > 0.45 ? stone : marble,
          [rnd() * 0.5, rnd() * 3, 0.13],
          false,
          6,
        );
      }
      if (!zone) grass(x + dx * 0.51, z + dz * 0.51, 38);
      if (!zone && !bridge && rnd() < 0.31) tree(x + dx * 2.36, z + dz * 2.36, 2.3 + rnd() * 2.7);
    }
    if (!zone && rnd() < 0.28) grass(x + rnd(), z + rnd(), 9);
    for (let i = 0; i < 9; i++) {
      const X = x + rnd() * 1.98 - 1,
        Z = z + rnd() * 1.98 - 1,
        r = rnd() * 0.067 + 0.021;
      garden.face(
        [X - r, 0.009, Z - r * 0.4],
        [X + r, 0.016, Z + r * 0.3],
        [X, 0.018 + rnd() * 0.012, Z + r * 0.61],
        rnd() > 0.49 ? 0xb07439 : 0x93704b,
      );
    }
  }
  const road = floor.bake(root, roughMat).children[0];
  road.material = valley.paving(zone, road.geometry);
  road.castShadow = false;
  const cells = valley.dressScene(root, zone);
  const leaves = cleanMat.clone();
  leaves.side = T.DoubleSide;
  garden.bake(root, leaves);
  function firelight(x, y, z, r = 1) {
    const g = group(root, x, y, z);
    for (let k = -1; k <= 1; k++) {
      const m = new T.SpriteMaterial({
        map: textureBank.flame,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
      const f = new T.Sprite(m);
      f.position.set(k * 0.119 * r, (0.38 - 0.071 * Math.abs(k)) * r, -0.053 * k);
      f.scale.set(0.53 * r, (1.15 - 0.266 * Math.abs(k)) * r, 1);
      g.add(f);
    }
    const sprite = glow(g, 0, 0.312 * r, 0, r * 3.36, 0xff7714, 0.79);
    glow(g, 0, 0.29 * r, 0, 1.45 * r, 0xffaa36, 0.9);
    fires.push({ g, sprite });
    if (r > 0.31) light(x, y + 0.56 * r, z, 0xff8b40, 15.4 * r, 5.94 * r);
  }
  function candles(x, z, n) {
    const s = batch(x, z);
    for (let i = 0; i < n; i++) {
      const X = x + rnd() * 0.81 - 0.405,
        Z = z + rnd() * 0.81 - 0.405,
        h = 0.11 + rnd() * 0.34;
      s.cyl(X, h / 2, Z, 0.051, 0.059, h, 0xffe7c3, 8);
      s.oval(X, h + 0.064, Z, 0.026, 0.084, 0.026, 0xffd485, 0, true, 6);
    }
    glow(root, x, 0.41, z, 1.9, 0xff8e29, 0.7);
    light(x, 0.69, z, 0xff8b29, 3.1, 2.8);
  }
  function brazier(x, z, h = 1, small = false) {
    const s = batch(x, z),
      r = small ? 0.28 : 0.415;
    s.cyl(x, 0.117, z, r * 1.13, r * 1.33, 0.232, marble, 14);
    s.cyl(x, h * 0.55, z, r * 0.62, r * 0.81, h * 0.82, marble, 18);
    s.cyl(x, h - 0.05, z, r * 1.2, r * 0.65, 0.26, bronz, 18);
    s.cyl(x, h + 0.085, z, r * 1.18, r * 1.17, 0.047, gold, 18);
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10,
        X = x + r * Math.sin(a),
        Z = z + r * Math.cos(a);
      s.cyl(X, h + 0.15, Z, 0.002, 0.037, 0.392, bronz, 7);
    }
    shadow(x, z, 3.3);
    firelight(x, h + 0.14, z, small ? 0.72 : 1.07);
  }
  function pavingCircle(x, z, r, c) {
    const s = batch(x, z);
    for (const k of [1, 0.962, 0.828, 0.784, 0.545, 0.507, 0.356])
      s.ring(x, 0.033, z, r * k, 0.036, 0xc69e64, false, 96);
    for (let j = 0; j < 48; j++) {
      const a = (TAU * j) / 48,
        X = x + Math.sin(a) * r * 0.895,
        Z = z + Math.cos(a) * r * 0.895;
      s.box(X, 0.028, Z, 0.03, 0.03, r * (j % 4 ? 0.071 : 0.124), j % 4 ? 0xc99c5a : 0xffd88c, a);
      if (j % 4 === 0) {
        s.ring(x, 0.042, z, r * 0.812, 0.018, c, true, 10, a + 0.052, 0.419);
        s.box(X, 0.052, Z, 0.079, 0.016, 0.079, c, a + 0.785, true);
        for (let k of [-1, 1])
          s.rod(
            [x + Math.sin(a) * r * 0.761, 0.046, z + Math.cos(a) * r * 0.761],
            [x + Math.sin(a + k * 0.39) * r * 0.364, 0.046, z + Math.cos(a + k * 0.39) * r * 0.364],
            0.032,
            0xbda075,
          );
      }
    }
  }
  function tower(x, z, h, hot = false) {
    const s = batch(x, z);
    shadow(x, z, 5.06);
    for (const [y, w, ht, m] of [
      [0.14, 0.99, 0.36, marble],
      [0.36, 0.88, 0.18, ash],
      [0.58, 0.81, 0.3, stone],
      [0.79, 0.77, 0.076, marble],
      [h * 0.5, 0.648, h - 0.49, stone],
      [h - 0.52, 0.72, 0.16, marble],
      [h - 0.34, 0.79, 0.167, stone],
      [h - 0.18, 0.68, 0.094, marble],
    ])
      s.cyl(x, y, z, w, w, ht, m, 12);
    s.cyl(x, h + 0.81, z, 0.038, 0.696, 2.04, basalt, 16);
    s.cyl(x, h + 1.92, z, 0.017, 0.137, 1.14, marble, 12);
    for (let j = 0; j < 8; j++) {
      const a = (TAU * j) / 8,
        dx = Math.sin(a),
        dz = Math.cos(a),
        X = x + dx * 0.61,
        Z = z + dz * 0.61;
      s.cyl(X, h * 0.54, Z, 0.126, 0.164, h * 0.76, marble, 10);
      s.cyl(X, h - 0.04, Z, 0.141, 0.199, 0.37, stone, 9);
      s.cyl(X, h + 0.485, Z, 0.009, 0.176, 0.79, marble, 10);
      const at = (u, t) => [x + Math.sin(a + u) * 0.682, t, z + Math.cos(a + u) * 0.682];
      s.tube(
        [
          at(0, h - 0.961),
          at(0.12, h - 0.64),
          at(0.393, h - 0.475),
          at(0.652, h - 0.64),
          at(0.785, h - 0.961),
        ],
        0.054,
        marble,
        0.054,
        false,
        6,
        7,
      );
      if (hot)
        s.box(
          x + 0.64 * Math.sin(a + 0.394),
          h * 0.55,
          z + 0.64 * Math.cos(a + 0.394),
          0.064,
          h * 0.24,
          0.044,
          0xffb457,
          a + 0.394,
          true,
        );
    }
    if (h > 3) {
      const pos = group(root, x + 0.51, h - 0.52, z + 0.54);
      pos.rotation.y = 0.71;
      const v = new Sculpt();
      v.surface(
        21,
        16,
        (u, t) => [
          (u - 0.5) * 0.964,
          -t * (h * 0.71 - 0.71 * Math.abs(u - 0.5)),
          0.111 + 0.058 * Math.cos(u * 18) + 0.102 * t * t,
        ],
        (u, t) => (u < 0.062 || u > 0.94 || t > 0.92 ? gold : 0x852029),
      );
      v.rod([0, -0.39, 0.241], [0, -1.86, 0.241], 0.044, gold);
      v.ring(0, -0.89, 0.24, 0.283, 0.031, gold, false, 40, 0, TAU, Math.PI / 2);
      for (let k of [-1, 1]) v.rod([0, -1.33, 0.25], [k * 0.293, -0.819, 0.25], 0.035, gold);
      const mat = cleanMat.clone();
      mat.side = T.DoubleSide;
      v.bake(pos, mat);
      cloths.push(pos);
    }
  }
  function arch(x, z) {
    const obj = group(root, x, 0, z),
      s = new Sculpt();
    obj.rotation.y = 0.785;
    for (let k of [-1, 1]) {
      for (let j = 0; j < 4; j++) s.cyl(k * (2.35 - j * 0.136), 2, 0, 0.225, 0.274, 4, marble, 14);
      for (let j = 0; j < 5; j++) s.box(k * 2.142, 0.36 + j * 0.893, 0, 0.921, 0.19, 0.926, stone);
      for (let j = 0; j < 4; j++) {
        const w = 2.44 - j * 0.18,
          top = 6.69 - j * 0.186;
        s.tube(
          [
            [k * w, 3.78, 0],
            [k * w * 0.947, 4.553, 0.03],
            [k * w * 0.69, 5.453, 0.029],
            [k * w * 0.343, top - 0.62, 0],
            [0, top, 0],
          ],
          0.164,
          j === 2 ? ash : marble,
          0.145,
          false,
          9,
          16,
        );
      }
      s.cyl(k * 2.246, 5.26, 0, 0.017, 0.377, 2.7, stone, 12);
      for (let i = 0; i < 6; i++)
        s.cyl(k * 2.31, 4.17 + i * 0.24, 0, 0.319 - i * 0.04, 0.371 - i * 0.04, 0.088, marble, 12);
    }
    for (let i = -6; i <= 6; i++) {
      const h = 5.39 - Math.abs(i) * 0.311;
      s.box(i * 0.29, h / 2, -0.131, 0.278, h, 0.245, basalt);
      s.box(i * 0.29, h / 2, 0.012, 0.019, h, 0.02, bronz);
    }
    for (let j = 0; j < 10; j++) {
      const a = (TAU * j) / 10;
      s.ring(
        Math.cos(a) * 0.717,
        3.639 + Math.sin(a) * 0.717,
        0.121,
        0.334,
        0.036,
        marble,
        false,
        27,
        0,
        TAU,
        Math.PI / 2,
      );
    }
    for (const r of [0.38, 1.06, 1.166])
      s.ring(0, 3.64, 0.131, r, 0.045, gold, false, 52, 0, TAU, Math.PI / 2);
    s.bake(obj, wallMat);
    const b = createBell(obj, 0, 2.544, 0.34, 0.898);
    bells.push(b);
    const gl = glow(obj, 0, 3.64, 0.17, 4.55, 0xffa755, 0.59);
    if (x < -24) {
      props.door = obj;
      props.gateLight = gl;
    }
    for (const k of [-1, 1]) candles(x + 1.1 + k * 1.379, z + 1.1 - k * 1.379, 11);
  }
  function altar(id, x, z) {
    const s = batch(x, z);
    s.cyl(x, 0.241, z, 0.981, 1.21, 0.486, marble, 16);
    s.cyl(x, 0.711, z, 0.787, 0.632, 0.45, stone, 18);
    s.cyl(x, 1, z, 1, 0.88, 0.205, marble, 16);
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10,
        X = x + Math.sin(a) * 0.832,
        Z = z + Math.cos(a) * 0.832;
      s.cyl(X, 1.18, Z, 0.021, 0.142, 0.571, bronz, 10);
    }
    const g = group(root, x, 1.946, z),
      gem = new Sculpt();
    gem.oval(0, 0, 0, 0.161, 0.317, 0.161, pale, 0, true, 16);
    halo(gem, 0, 0, 0, 0.59, 0xffca68);
    const model = gem.bake(g);
    glow(g, 0, 0, 0, 3.577, fire, 0.89);
    const beam = glow(g, 0, 2.1, 0, 4, teal, 0.7);
    beam.scale.set(0.851, 12, 1);
    beam.visible = false;
    beacons[id] = { g, model, beam };
    light(x, 2.1, z, fire, 21, 6.7);
    for (const k of [-1, 1]) candles(x + k * 1.1, z + 0.71, 7);
  }
  function chest(x, z) {
    const g = group(root, x, 0, z),
      s = new Sculpt();
    g.rotation.y = 0.785;
    s.box(0, 0.321, 0, 1.29, 0.58, 0.753, umber);
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 7;
      s.box(0, 0.58 + 0.359 * Math.sin(a), 0.32 * Math.cos(a), 1.286, 0.136, 0.114, 0x824627, [a, 0, 0]);
    }
    for (let k of [-1, 1]) {
      s.box(k * 0.49, 0.369, 0, 0.126, 0.705, 0.814, iron);
      s.tube(
        [
          [k * 0.49, 0.562, -0.411],
          [k * 0.49, 0.91, -0.264],
          [k * 0.49, 0.991, 0],
          [k * 0.49, 0.91, 0.264],
          [k * 0.49, 0.562, 0.411],
        ],
        0.056,
        brass,
      );
      for (let j = 0; j < 3; j++) s.oval(k * 0.49, 0.152 + j * 0.177, 0.412, 0.028, 0.028, 0.028, gold);
    }
    s.box(0, 0.61, 0.398, 1.28, 0.031, 0.022, pale, 0, true);
    s.box(0, 0.517, 0.439, 0.201, 0.208, 0.041, gold);
    s.bake(g, cleanMat);
    glow(g, 0, 0.71, 0.51, 2.5, 0xffaa44, 0.871);
    shadow(x, z, 4);
    return g;
  }
  function book(x, z) {
    const g = group(root, x, 0, z),
      s = new Sculpt();
    g.rotation.y = 0.785;
    s.cyl(0, 0.561, 0, 0.25, 0.368, 1.14, marble, 12);
    s.box(0, 1.13, 0, 0.91, 0.129, 0.664, brass);
    for (let i of [-1, 1]) s.box(i * 0.19, 1.26, 0, 0.381, 0.096, 0.547, linen, [0.14, 0, i * 0.232]);
    glow(g, 0, 1.41, 0, 2.561, teal);
    s.bake(g);
    return g;
  }
  fixtures(zone, { brazier, tower, arch, altar });
  if (!zone) {
    props.box = chest(8, -1.25);
    props.log1 = book(-22, 5);
    props.log2 = book(5, -22);
    pavingCircle(0, 0, 3.1, 0xffce88);
    pavingCircle(-22, -22, 3.4, 0xd69473);
    pavingCircle(-24, 0, 2.91, fire);
    pavingCircle(0, -24, 2.91, teal);
    for (let j = 0; j < 5; j++) {
      const z = -2.4 + j * 1.13,
        s = batch(-27, z);
      s.cyl(-27.62, 1.612, z, 0.62, 0.626, 3.26, marble, 12);
      s.cyl(-27.62, 3.39, z, 0.243, 0.599, 0.36, stone, 12);
      s.cyl(-27.62, 3.85, z, 0.28, 0.29, 0.691, marble, 12);
      s.box(-27, 1.36, z, 0.081, 1.411, 0.441, 0xff7713, 0, true);
      firelight(-26.83, 1.3, z, 0.85);
      const b = batch(z, -27.62);
      b.box(z, 1.697, -27.62, 1.111, 3.411, 0.938, umber);
      for (let i = 0; i < 8; i++) {
        b.box(z, 0.2 + i * 0.427, -27.07, 1.137, 0.073, 0.478, brass);
        for (let v = 0; v < 7; v++)
          b.box(
            z - 0.447 + 0.139 * v,
            0.397 + i * 0.427,
            -27.064,
            0.129,
            0.232 + rnd() * 0.126,
            0.349,
            [0x80322a, 0x493123, 0x4e655c, 0x635129][v % 4],
          );
      }
      glow(root, z, 3.67, -27.25, 2.81, teal, 0.56);
      light(z, 2.2, -26.72, 0x68dfff, 8.6, 6);
    }
    for (const [x, z] of [
      [4.69, -4.72],
      [-4.31, 4.75],
      [0.87, -5.66],
      [9, 2.45],
      [-22, 6],
      [-18, -16],
      [-11, 2.01],
    ])
      candles(x, z, 9);
  } else {
    pavingCircle(-14, -14, 5.83, 0xf19965);
    pavingCircle(3, 3, 1.32, 0x9caeff);
    props.cache = chest(-11, -18);
    light(3, 1.6, 3, 0xbd81ff, 24, 4);
    for (let k of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const s = batch(-14, 0),
          x = -16.7 + j * 2.67,
          z = 3.48 * k;
        s.box(x, 0.316, z, 1.872, 0.63, 0.83, marble);
        s.box(x, 0.712, z, 2, 0.19, 0.964, marble);
        s.oval(x, 0.838, z, 0.763, 0.141, 0.25, marble);
        s.oval(x + 0.684, 0.901, z, 0.183, 0.182, 0.177, marble);
        candles(x - 1.15, z, 6);
      }
  }
  for (const s of chunks.values()) s.bake(root, wallMat);
  const far = new Sculpt();
  for (let j = 0; j < (zone ? 125 : 31); j++) {
    const x = rnd() * 76 - 46,
      z = rnd() * 76 - 46;
    if (tileAt(zone, x, z)) continue;
    const r = 0.731 + rnd() * 1.75,
      h = -3 - rnd() * 16;
    far.cyl(x, h - 13, z, r, r * 1.44, 26, 0x24313c, 10);
    far.cyl(x, h + 1.21, z, 0.012, r, 3.261, 0x293441, 12);
    for (let i = 0; i < 7; i++) {
      const u = (i * TAU) / 7,
        xx = x + r * Math.sin(u),
        zz = z + r * Math.cos(u);
      far.cyl(xx, h - 6, zz, 0.123, 0.271, 13, 0x33333a, 5);
      far.box(xx, h - 1.17, zz, 0.061, 0.73, 0.09, 0xf99c46, 0, true);
    }
  }
  far.bake(root).children.forEach((o) => (o.castShadow = false));
  for (let i = 0; i < 80; i++) {
    const x = rnd() * 57 - 35,
      z = rnd() * 49 - 36,
      y = tileAt(zone, x, z) ? rnd() * 1.12 : -3 - rnd() * 5;
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map: textureBank.mist,
        color: zone ? 0xac7973 : 0x827f71,
        transparent: true,
        opacity: y < 0 ? 0.206 : 0.077,
        depthWrite: false,
        fog: false,
      }),
    );
    m.position.set(x, y, z);
    m.scale.set(y < 0 ? 17 : 13, y < 0 ? 12 : 3.7, 1);
    root.add(m);
    mist.push({ x, z, m });
  }
  return { cells, fires, lamps, beacons, props, cloths, bells, mist };
}
