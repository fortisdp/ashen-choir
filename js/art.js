'use strict';
const T = THREE,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const iron = 0x393b42,
  deep = 0x242027,
  black = 0x0b1019,
  steel = 0x84929b,
  gold = 0xc19453,
  brass = 0x856042,
  pale = 0xffdfa2,
  teal = 0x71faff,
  fire = 0xff9937,
  red = 0xaa162e;
const geometries = new Map(),
  colors = new Map();
function geom(key, make) {
  if (!geometries.has(key)) {
    const shape = make();
    shape.userData.sharedPrimitive = true;
    geometries.set(key, shape);
  }
  return geometries.get(key);
}
function rgb(c) {
  if (!colors.has(c)) colors.set(c, new T.Color(c));
  return colors.get(c);
}
function canvasMap(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d', { willReadFrequently: true }), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const auraMap = canvasMap(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [d, a] of [
    [0, 1],
    [0.09, 0.78],
    [0.26, 0.39],
    [0.5, 0.145],
    [0.75, 0.04],
    [1, 0],
  ])
    g.addColorStop(d, 'rgba(255,255,255,' + a + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
const wear = canvasMap(512, 512, (c, w, h) => {
  const rnd = randomStream(822);
  c.fillStyle = '#d7d7d7';
  c.fillRect(0, 0, w, h);
  for (let s = 128; s >= 1; s /= 2) {
    const n = w / s,
      grid = Array.from({ length: n * n }, rnd),
      at = (x, y) => grid[(x % n) + (y % n) * n];
    const data = c.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (x / s) | 0,
          j = (y / s) | 0,
          u = x / s - i,
          v = y / s - j;
        let b =
          ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
            (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v -
            0.5) *
          (s === 1 ? 58 : 32);
        for (let k = 0; k < 3; k++) data.data[4 * (y * w + x) + k] += b;
      }
    c.putImageData(data, 0, 0);
  }
  for (let i = 0; i < 2100; i++) {
    c.strokeStyle = rnd() > 0.42 ? '#26334444' : '#ffffff77';
    c.lineWidth = rnd() * 1.2;
    c.beginPath();
    const x = rnd() * 512,
      y = rnd() * 512;
    c.moveTo(x, y);
    c.lineTo(x + rnd() ** 5 * 32, y + rnd() * 6 - 3);
    c.stroke();
  }
});
wear.wrapS = wear.wrapT = T.RepeatWrapping;
wear.anisotropy = 4;
const roughMat = new T.MeshPhongMaterial({
  vertexColors: true,
  flatShading: false,
  shininess: 19,
  specular: 0x20232a,
  map: wear,
});
const cleanMat = new T.MeshPhongMaterial({
  vertexColors: true,
  flatShading: false,
  map: wear,
  shininess: 31,
  specular: 0x454246,
});
const litMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
const skyMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false });
const axis = V(0, 1, 0);
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
// Batch the primitives of a room or moving part into one surface and one emissive mesh.
class Sculpt {
  constructor() {
    this.arrays = [0, 1].map(() => ({ pos: [], col: [], uv: [], idx: [] }));
    this.matrix = new T.Matrix4();
    this.pt = V();
    this.q = new T.Quaternion();
    this.offset = V();
    this.rot = new T.Euler();
  }
  add(geo, c, x, y, z, w, h, d, r = 0, glow = false) {
    const { pos, col, idx, uv } = this.arrays[glow ? 1 : 0],
      start = pos.length / 3;
    const color = rgb(c),
      attr = geo.attributes.position,
      normal = geo.attributes.normal;
    const q = this.q;
    if (typeof r === 'number') q.setFromAxisAngle(axis, r);
    else if (r.isQuaternion) q.copy(r);
    else q.setFromEuler(this.rot.set(...r));
    this.matrix.compose(this.offset.set(x, y, z), q, this.pt.set(w, h, d));
    for (let i = 0; i < attr.count; i++) {
      const p = this.pt.fromBufferAttribute(attr, i).applyMatrix4(this.matrix);
      pos.push(p.x, p.y, p.z);
      col.push(color.r, color.g, color.b);
      const top = Math.abs(normal.getY(i)) > 0.6;
      uv.push((p.x + p.y * 0.42) * 0.32, (p.z + (top ? 0 : p.y)) * 0.32);
    }
    if (geo.index) for (const j of geo.index.array) idx.push(start + j);
    else for (let j = 0; j < attr.count; j++) idx.push(start + j);
  }
  box(x, y, z, w, h, d, c, r = 0, light = false) {
    this.add(
      geom('box', () => new T.BoxGeometry()),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      r,
      light,
    );
  }
  cyl(x, y, z, rt, rb, h, c, n = 8, light = false, r = 0) {
    const ratio = Math.round((rt / rb) * 100) / 100;
    this.add(
      geom('c' + ratio + '_' + n, () => new T.CylinderGeometry(ratio, 1, 1, n)),
      c,
      x,
      y,
      z,
      rb,
      h,
      rb,
      r,
      light,
    );
  }
  gem(x, y, z, w, h, d, c, r = 0, light = false, detail = 0) {
    this.add(
      geom('g' + detail, () => (detail ? new T.IcosahedronGeometry(1, 0) : new T.OctahedronGeometry(1, 0))),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      r,
      light,
    );
  }
  rod(a, b, w, c, lit = false, d = w) {
    const A = V(...a),
      B = V(...b),
      len = A.distanceTo(B),
      mid = A.clone().lerp(B, 0.5);
    this.box(
      mid.x,
      mid.y,
      mid.z,
      w,
      len,
      d,
      c,
      new T.Quaternion().setFromUnitVectors(axis, B.sub(A).normalize()),
      lit,
    );
  }
  ring(x, y, z, rad, width, c, light = false, n = 64, angle = 0, len = TAU, tilt = 0) {
    this.add(
      geom(
        'r' + [n, (width / rad).toFixed(4), len],
        () => new T.RingGeometry(1 - width / rad, 1, n, 1, 0, len),
      ),
      c,
      x,
      y,
      z,
      rad,
      rad,
      rad,
      [-Math.PI / 2 + tilt, 0, angle],
      light,
    );
  }
  face(a, b, d, c, light = false) {
    const { pos, col, idx, uv } = this.arrays[light ? 1 : 0],
      k = pos.length / 3,
      C = rgb(c);
    for (const p of [a, b, d]) {
      pos.push(...p);
      col.push(C.r, C.g, C.b);
      uv.push((p[0] + p[1] * 0.4) * 0.36, (p[2] + p[1]) * 0.36);
    }
    idx.push(k, k + 1, k + 2);
  }
  plate(x, y, z, w, d, cut, h, c, edge) {
    const a = w / 2,
      b = d / 2;
    function corners(o, Y) {
      return [
        [-a + cut, -b + o],
        [a - cut, -b + o],
        [a - o, -b + cut],
        [a - o, b - cut],
        [a - cut, b - o],
        [-a + cut, b - o],
        [-a + o, b - cut],
        [-a + o, -b + cut],
      ].map(([u, v]) => [x + u, Y, z + v]);
    }
    const outer = corners(0, y - h),
      inner = corners(h, y);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      this.face(outer[i], inner[i], inner[j], edge);
      this.face(outer[i], inner[j], outer[j], edge);
      this.face(inner[i], inner[j], [x, y, z], c);
    }
  }
  bake(parent, mat = roughMat) {
    const g = group(parent);
    for (const [k, { pos, col, idx, uv }] of this.arrays.entries()) {
      if (!idx.length) continue;
      const geo = new T.BufferGeometry();
      for (const [key, v, n] of [
        ['position', pos, 3],
        ['color', col, 3],
        ['uv', uv, 2],
      ])
        geo.setAttribute(key, new T.Float32BufferAttribute(v, n));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const mesh = new T.Mesh(geo, k ? litMat : mat);
      mesh.castShadow = mesh.receiveShadow = !k && mat !== skyMat;
      g.add(mesh);
    }
    return g;
  }
}
function glow(parent, x, y, z, size, c, amount = 0.6) {
  const m = new T.SpriteMaterial({
    map: auraMap,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    color: c,
    opacity: amount,
    fog: false,
  });
  const s = new T.Sprite(m);
  s.position.set(x, y, z);
  s.scale.setScalar(size);
  parent.add(s);
  return s;
}
function floorShade(parent, x, y, z, w, d, c = 0, opacity = 0.95, add = false) {
  const m = new T.MeshBasicMaterial({
    map: auraMap,
    color: c,
    opacity,
    transparent: true,
    depthWrite: false,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new T.Mesh(
    geom('plane', () => new T.PlaneGeometry()),
    m,
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.scale.set(w, d, 1);
  parent.add(mesh);
  return mesh;
}
function halo(s, x, y, z, r, c, rx = 0) {
  s.ring(x, y, z, r, 0.036, c, true, 40, 0, TAU, Math.PI / 2);
  s.ring(x, y, z, r * 0.82, 0.016, c, true, 40, 0, TAU, Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    s.box(
      x + Math.sin(a) * r,
      y + Math.cos(a) * r,
      z,
      0.025,
      i % 3 === 0 ? 0.21 : 0.1,
      0.032,
      c,
      [0, 0, -a],
      true,
    );
  }
}

// Continuous tapered profiles, swept spines and folds are merged per animated joint.
Sculpt.prototype.oval = function (x, y, z, w, h, d, c, r = 0, lit = false, n = 12) {
  this.add(
    geom('oval' + n, () => new T.SphereGeometry(1, n, Math.max(5, Math.ceil(n * 0.65)))),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
    r,
    lit,
  );
};
Sculpt.prototype.surface = function (n, m, fn, color, lit = false, reverse = false) {
  const { pos, col, idx, uv } = this.arrays[lit ? 1 : 0],
    start = pos.length / 3;
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / m,
        p = fn(u, v, i, j),
        C = rgb(typeof color === 'function' ? color(u, v) : color);
      pos.push(...p);
      col.push(C.r, C.g, C.b);
      uv.push(p[0] * 1.32 + p[2] * 0.48, p[1] * 1.1 + p[2] * 0.94);
      if (i && j) {
        const b = start + j * (n + 1) + i,
          a = b - 1,
          c = b - n - 1,
          d = c - 1;
        if (reverse) idx.push(d, a, b, d, b, c);
        else idx.push(d, b, a, d, c, b);
      }
    }
};
Sculpt.prototype.profile = function (rows, c, fold = 0, n = 22, lit = false) {
  this.surface(
    n,
    rows.length - 1,
    (u, v, i, j) => {
      const [y, w, d = w, z = 0, x = 0] = rows[j],
        a = u * TAU,
        b = 1 + fold * Math.sin(9 * a + 0.37 * y);
      return [x + w * b * Math.sin(a), y, z + d * b * Math.cos(a)];
    },
    c,
    lit,
  );
};
Sculpt.prototype.tube = function (points, width, c, tip = width, lit = false, sides = 7, steps = 0) {
  const path = new T.CatmullRomCurve3(points.map((p) => V(...p))),
    m = steps || Math.max(2, points.length * 2 - 1);
  path.arcLengthDivisions = 18;
  const frames = path.computeFrenetFrames(m, false),
    line = path.getSpacedPoints(m);
  this.surface(
    sides,
    m,
    (u, v, i, j) => {
      const radius = width + (tip - width) * v,
        a = u * TAU;
      return line[j]
        .clone()
        .addScaledVector(frames.normals[j], radius * Math.cos(a))
        .addScaledVector(frames.binormals[j], radius * Math.sin(a))
        .toArray();
    },
    c,
    lit,
  );
};
const umber = 0x503225,
  linen = 0xb9b09a,
  silver = 0xb5bbc2,
  bronz = 0xb48a53;
function strip(s, pts, r, c, tip = 0.004, lit = false) {
  s.tube(pts, r, c, tip, lit, 7);
}
function cloak(parent, y, w, h, c, edge, ragged = false) {
  const g = group(parent, 0, y, -0.19),
    s = new Sculpt();
  const at = (u, v) => {
    const k = u * 2 - 1,
      f = Math.sin(12 * u * Math.PI + v * 1.6);
    return [
      k * w * (0.79 + v * 0.52),
      -v * h + v ** 4 * (0.09 * k * k + (ragged ? 0.15 : 0.025) * f),
      -0.05 - v * (0.42 + 0.07 * f) + 0.18 * k * k + 0.046 * Math.cos(31 * u),
    ];
  };
  s.surface(44, 20, at, (u, v) => (u < 0.026 || u > 0.974 || (v > 0.913 && v < 0.967) ? edge : c));
  // Stitch an open eye and a downward-pointing needle along the fabric folds.
  const seam = (pairs, w) =>
    strip(
      s,
      pairs.map(([u, v]) => {
        const p = at(u, v);
        p[2] -= 0.011;
        return p;
      }),
      w,
      edge,
      w * 0.78,
    );
  for (const k of [-1, 1]) {
    const curve = (start, span, fn) =>
      Array.from({ length: 19 }, (_, i) => [0.5 + k * (start + (span * i) / 18), fn(i / 18)]);
    seam(
      curve(0, 0.405, (u) => 0.874 - 0.075 * u * u),
      0.006,
    );
    seam(
      curve(0, 0.209, (u) => 0.2 + 0.137 * u ** 1.7),
      0.009,
    );
    seam(
      curve(0, 0.209, (u) => 0.491 - 0.152 * u ** 0.64),
      0.009,
    );
    seam(
      curve(0, 0.087, (u) => 0.246 + 0.091 * u),
      0.007,
    );
    seam(
      curve(0, 0.087, (u) => 0.424 - 0.087 * u),
      0.007,
    );
    seam(
      Array.from({ length: 14 }, (_, i) => [0.5 + k * 0.426, 0.092 + (0.715 * i) / 13]),
      0.006,
    );
  }
  seam(
    [
      [0.5, 0.12],
      [0.5, 0.307],
      [0.5, 0.413],
      [0.5, 0.728],
    ],
    0.014,
  );
  const mat = cleanMat.clone();
  mat.side = T.DoubleSide;
  s.bake(g, mat);
  g.userData.fabric = true;
  return g;
}
function wing(parent, side, boss, rank, c, edge) {
  const base = group(parent, side * (boss ? 0.37 : 0.245), 0.57, -0.16),
    s = new Sculpt();
  const mount = (x, y, z) => [side * x, y, z];
  if (boss) {
    for (let i = 0; i < 16; i++) {
      const a = i / 15,
        l = 1.73 - 0.65 * a,
        ang = 0.99 - 1.63 * a,
        tip = mount(l * Math.cos(ang) + 0.19, l * Math.sin(ang) + 0.09, -0.56 + 0.57 * a);
      const mid = mount(tip[0] * side * 0.64, tip[1] * 0.54 + 0.18, tip[2] * 0.76);
      strip(s, [mount(0, 0, 0), mid, tip], 0.125, i % 3 ? 0x403031 : bronz, 0.002);
      strip(
        s,
        [mount(0.11, 0.03, 0.067), [mid[0], mid[1], mid[2] + 0.083], tip],
        0.031,
        i % 2 ? edge : gold,
        0.004,
        i % 2 !== 0,
      );
      for (let j = 1; j <= 4; j++) {
        const v = j * 0.147;
        strip(
          s,
          [
            [mid[0] * v, mid[1] * v + 0.09, mid[2] * v],
            [mid[0] * v + side * 0.22, mid[1] * v + 0.09, mid[2] * v - 0.072],
          ],
          0.046,
          bronz,
        );
      }
    }
  } else {
    const top = [
      mount(0, 0, 0),
      mount(0.31, 0.33, -0.16),
      mount(0.64, 0.81, -0.29),
      mount(1.07, 0.54, -0.39),
      mount(1.47 + rank * 0.13, 0.14, -0.26),
    ];
    strip(s, top, 0.083, steel, 0.008);
    for (let j = 0; j < 4; j++) {
      const tip = mount(0.44 + j * 0.32 + rank * 0.068, -0.49 + 0.17 * j, -0.36 - j * 0.026);
      const bend = mount(0.54 + j * 0.23, 0.18 + j * 0.059, -0.38);
      const path = [top[2], bend, tip];
      strip(s, path, 0.043, rank === 2 ? gold : steel);
      const left = new T.CatmullRomCurve3(path.map((a) => V(...a)));
      const right = new T.CatmullRomCurve3([
        V(...top[2]),
        V(bend[0] - 0.26 * side, bend[1], -0.31),
        V(tip[0] - 0.36 * side, tip[1] - 0.12, -0.26),
      ]);
      s.surface(
        6,
        8,
        (u, v) => {
          const p = left.getPoint(v).lerp(right.getPoint(v), u);
          p.y += 0.14 * Math.sin(u * Math.PI) * v;
          return p.toArray();
        },
        c,
      );
      if (rank > 0) strip(s, [top[2], bend, tip], 0.018, edge, 0.001, true);
    }
    if (rank === 2)
      for (let j = 1; j <= 3; j++) strip(s, [top[j], mount(j * 0.35, top[j][1] + 0.37, -0.25)], 0.065, bronz);
  }
  const m = cleanMat.clone();
  m.side = T.DoubleSide;
  s.bake(base, m);
  return base;
}
function buildHound(a, rank, c, lit) {
  const body = a.body,
    s = new Sculpt(),
    bone = rank === 2 ? 0xd9e6e7 : 0xc2a88a;
  body.position.y = a.height = 0.76;
  s.oval(0, 0.012, 0, 0.32, 0.34, 0.69, c, [0.11, 0, 0]);
  s.oval(0, 0.128, 0.36, 0.38, 0.45, 0.433, c);
  s.oval(0, 0.012, -0.47, 0.293, 0.35, 0.342, c);
  for (let j = 0; j < 11; j++) {
    const y = 0.48 - 0.029 * j,
      z = 0.51 - j * 0.091;
    for (const k of [-1, 1])
      strip(
        s,
        [
          [k * 0.06, y - 0.117, z],
          [k * 0.14, y, z - 0.093],
          [k * 0.18, y + 0.08, z - 0.26],
        ],
        0.093,
        rank === 2 ? 0xb7cdd6 : 0x433945,
      );
    if (rank === 1)
      strip(
        s,
        [
          [0, y, z],
          [0, y + 0.27, z - 0.27],
        ],
        0.067,
        bone,
      );
  }
  for (let k of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      strip(
        s,
        [
          [k * 0.09, 0.32, 0.26 - i * 0.133],
          [k * 0.319, 0.089, 0.216 - i * 0.133],
          [k * 0.236, -0.18, 0.19 - i * 0.128],
        ],
        0.034,
        bone,
        0.016,
      );
    s.oval(k * 0.29, 0.06, 0.35, 0.105, 0.18, 0.19, brass);
    s.oval(k * 0.357, 0.06, 0.35, 0.05, 0.086, 0.094, lit, 0, true);
  }
  s.bake(body, cleanMat);
  a.head = group(body, 0, 0.23, 0.52);
  const f = new Sculpt();
  f.oval(0, 0, 0.14, 0.26, 0.267, 0.34, c);
  f.oval(0, -0.076, 0.385, 0.162, 0.127, 0.276, bone, [0.17, 0, 0]);
  f.oval(0, -0.034, 0.568, 0.124, 0.071, 0.084, black);
  f.oval(0, -0.21, 0.41, 0.14, 0.061, 0.215, deep);
  for (const k of [-1, 1]) {
    strip(
      f,
      [
        [k * 0.137, 0.16, 0.113],
        [k * 0.229, 0.42, -0.057],
      ],
      0.123,
      c,
    );
    f.oval(k * 0.156, 0.067, 0.355, 0.058, 0.03, 0.064, lit, [0, k * 0.36, k * 0.37], true);
    for (let l = 0; l < 4; l++)
      f.cyl(k * 0.126, -0.182, 0.516 - l * 0.059, 0.031, 0.002, l === 0 ? 0.15 : 0.09, linen);
    if (rank === 2)
      strip(
        f,
        [
          [k * 0.205, 0.13, 0.09],
          [k * 0.392, 0.39, -0.064],
          [k * 0.44, 0.6, -0.24],
          [k * 0.334, 0.69, -0.4],
        ],
        0.102,
        silver,
      );
  }
  f.bake(a.head, cleanMat);
  glow(a.head, 0, 0.045, 0.45, 0.81, lit, 0.55);
  a.tail = group(body, 0, 0.13, -0.61);
  const tail = new Sculpt();
  strip(
    tail,
    [
      [0, 0, 0],
      [0.14, -0.18, -0.29],
      [0.17, -0.24, -0.58],
      [0.12, -0.18, -0.89],
    ],
    0.123,
    c,
  );
  tail.bake(a.tail, cleanMat);
  for (let j of [1, -1])
    for (let k of [-1, 1]) {
      const leg = group(body, k * 0.201, 0.04, j * 0.42),
        shin = group(leg, 0, -0.373, j * 0.083);
      const l = new Sculpt();
      l.oval(0, -0.105, 0, 0.154, 0.244, 0.164, c);
      strip(
        l,
        [
          [0, -0.108, 0],
          [0, -0.376, j * 0.083],
        ],
        0.111,
        c,
        0.073,
      );
      l.bake(leg, cleanMat);
      const t = new Sculpt();
      strip(
        t,
        [
          [0, 0, 0],
          [0, -0.167, -0.073],
          [0, -0.35, -0.011],
        ],
        0.081,
        c,
        0.051,
      );
      t.oval(0, -0.365, 0.047, 0.106, 0.07, 0.14, c);
      t.bake(shin, cleanMat);
      a.legs.push({ leg, shin });
    }
}
function actor(parent, type = -1, hero = 0, gear = []) {
  if (type >= 0 && type < 3 && houndKit.ready) return houndKit.inGame(parent, type);
  if ((type === -1 || type === -2) && keeperKit.ready)
    return keeperKit.inGame(parent, gear, type === -2 ? 3 : hero);
  const root = group(parent),
    body = group(root, 0, 0.94, 0),
    player = type === -1,
    guide = type === -2,
    boss = type === 12;
  const variant = beasts[type] || beasts[bossType];
  const family = type < 0 ? -1 : variant.family,
    rank = type < 0 ? 0 : variant.rank,
    grave = family === 1,
    wraith = family === 2,
    bat = family === 3;
  const a = {
    root,
    body,
    type,
    hero,
    rank,
    family,
    boss,
    guide,
    player,
    height: 0.94,
    arms: [],
    legs: [],
    wings: [],
    pace: 0,
    run: 0,
    blink: 0,
  };
  const [weapon, armor, helm, relic] = gear,
    armed = player && weapon != null;
  const lit = player ? (weapon === 11 ? 0xffda79 : classes[hero].color) : guide ? 0x95ecff : variant.color;
  const cloth = player
    ? [0x881522, 0x14513c, 0x522a66][hero]
    : guide
      ? 0x4d898b
      : boss
        ? 0x7d1422
        : wraith
          ? [0x2a7778, 0x526926, 0x792e72][rank]
          : bat
            ? [0x613735, 0x304486, 0x871e20][rank]
            : 0x422d31;
  const metal = player
    ? armor === 10
      ? 0x9a7784
      : armor === 5
        ? 0x7d99af
        : 0x7e8083
    : boss
      ? 0x78605c
      : guide
        ? 0xbec6be
        : [0x655852, 0x537184, 0x795046][rank];
  const edge = player && hero === 1 ? silver : guide ? linen : bronz;
  const size = player
    ? 1.1
    : guide
      ? 1.02
      : boss
        ? 1.68
        : family === 0
          ? 1.07 + rank * 0.137
          : bat
            ? 0.87 + 0.14 * rank
            : 0.96 + 0.117 * rank;
  a.size = size;
  root.scale.setScalar(size);
  floorShade(root, 0, 0.039, 0, 2.9, 2.4, 0x010104, 1);
  floorShade(root, 0, 0.043, 0, 1.53, 1.58, 0x010104, 0.94);
  if (family === 0) {
    buildHound(a, rank, [0x514441, 0x763336, 0x7796ae][rank], lit);
    return a;
  }
  if (type === 13) {
    const s = new Sculpt();
    s.profile(
      [
        [0.03, 0.44],
        [0.11, 0.45],
        [0.18, 0.28],
        [0.64, 0.16],
        [0.76, 0.27],
      ],
      metal,
    );
    halo(s, 0, 1.28, 0, 0.48, lit);
    s.gem(0, 1.28, 0, 0.25, 0.56, 0.25, lit, 0, true);
    glow(body, 0, 1.22, 0, 2.61, lit, 0.82);
    s.bake(body, cleanMat);
    body.position.y = a.height = 0;
    return a;
  }
  const plate = player ? armor != null : !guide && !wraith && !bat;
  const robe = wraith || guide || boss || (player && hero === 2);
  const head = (a.head = group(body, 0, 0.725, 0.02));
  const s = new Sculpt();
  const base = player && armor == null ? 0x685043 : metal;
  s.profile(
    [
      [-0.05, 0.184, 0.152],
      [0.068, 0.215, 0.154],
      [0.19, 0.202, 0.155],
      [0.37, 0.272, 0.201],
      [0.474, 0.322, 0.208],
      [0.565, 0.317, 0.172],
      [0.646, 0.169, 0.146],
      [0.678, 0.114, 0.107],
    ],
    bat ? metal : plate ? base : player ? 0x705746 : cloth,
    0.024,
  );
  s.profile(
    [
      [-0.135, 0.27, 0.187],
      [0.044, 0.212, 0.177],
      [0.092, 0.227, 0.195],
    ],
    umber,
  );
  for (let y of [0.015, 0.105, 0.559])
    s.profile(
      [
        [y, 0.239, 0.192],
        [y + 0.016, 0.245, 0.201],
        [y + 0.04, 0.232, 0.18],
      ],
      edge,
    );
  if (robe) {
    s.profile(
      [
        [-0.895, 0.471, 0.384, -0.043],
        [-0.82, 0.439, 0.382, -0.034],
        [-0.49, 0.352, 0.311],
        [-0.19, 0.277, 0.249],
        [0.051, 0.222, 0.204],
      ],
      cloth,
      0.089,
      36,
    );
    s.profile(
      [
        [-0.84, 0.466, 0.39, -0.04],
        [-0.796, 0.452, 0.386, -0.039],
      ],
      edge,
      0.086,
      36,
    );
  }
  for (const k of [-1, 1]) {
    strip(
      s,
      [
        [k * 0.026, 0.123, 0.176],
        [k * 0.158, 0.389, 0.192],
        [k * 0.26, 0.54, 0.115],
        [k * 0.101, 0.645, -0.14],
      ],
      0.026,
      edge,
      0.019,
    );
    strip(
      s,
      [
        [k * 0.192, 0.615, 0.128],
        [k * 0.251, 0.505, 0.183],
        [k * 0.114, 0.464, 0.206],
        [0, 0.41, 0.225],
      ],
      0.016,
      gold,
      0.014,
    );
    if (plate || guide)
      for (let i = 0; i < 3; i++)
        strip(
          s,
          [
            [k * 0.031, 0.33 - i * 0.054, 0.218],
            [k * 0.166, 0.342 - i * 0.06, 0.166],
            [k * 0.246, 0.4 - i * 0.06, 0.033],
          ],
          0.014,
          edge,
          0.006,
        );
    s.oval(k * 0.185, 0.008, 0.154, 0.091, 0.093, 0.051, umber);
    s.oval(k * 0.185, 0.018, 0.202, 0.017, 0.018, 0.009, gold);
  }
  if (player && !plate) {
    for (let i = 0; i < 5; i++) {
      const y = 0.155 + i * 0.046;
      for (const k of [-1, 1])
        strip(
          s,
          [
            [k * (0.061 + i * 0.01), y, 0.172 + i * 0.009],
            [0, y + 0.018, 0.173 + i * 0.01],
            [-k * (0.073 + i * 0.009), y + 0.04, 0.173 + i * 0.01],
          ],
          0.007,
          brass,
          0.008,
        );
    }
    if (!robe) {
      s.profile(
        [
          [-0.347, 0.304, 0.231, -0.032],
          [-0.285, 0.3, 0.215, -0.024],
          [-0.135, 0.262, 0.192],
          [-0.047, 0.25, 0.198],
        ],
        0x3d2b27,
        0.064,
        36,
      );
      s.profile(
        [
          [-0.316, 0.312, 0.24, -0.028],
          [-0.29, 0.311, 0.234, -0.031],
        ],
        brass,
        0.064,
        36,
      );
    }
  }
  s.oval(0, 0.045, 0.205, 0.076, 0.065, 0.024, gold);
  s.oval(0, 0.437, 0.209, 0.076, 0.095, 0.03, edge);
  s.oval(0, 0.437, 0.241, 0.042, 0.065, 0.015, lit, 0, true);
  if (player && hero === 1) {
    // A braid drapes over the archer's left shoulder.
    for (let i = 0; i < 3; i++) {
      const strands = Array.from({ length: 22 }, (_, j) => {
        const h = j / 21,
          a = h * 16 + (i * TAU) / 3;
        return [
          -0.197 + 0.02 * Math.sin(a) - 0.12 * h,
          0.782 - 0.71 * h,
          0.05 + 0.19 * Math.sin(h * 2.14) + 0.024 * Math.cos(a),
        ];
      });
      strip(s, strands, 0.027, i === 0 ? 0xab6233 : 0x58291e, 0.013);
    }
  }
  if (player && hero === 2) {
    for (const k of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        strip(
          s,
          [
            [k * 0.195, 0.414, 0.147],
            [k * 0.247, 0.548, 0.113],
            [k * (0.309 + j * 0.038), 0.781 - j * 0.041, -0.14],
          ],
          0.048,
          j % 2 ? brass : 0x44254e,
          0.003,
        );
      }
    }
  }
  if (player && hero === 0) {
    for (const k of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const a = 0.146 + i * 0.047;
        strip(
          s,
          [
            [k * a, 0.38 - i * 0.046, 0.152],
            [k * (a + 0.055), 0.427 - i * 0.046, 0.143],
            [k * (a + 0.099), 0.544 - i * 0.046, 0.078],
          ],
          0.012,
          edge,
          0.002,
        );
      }
    }
  }
  if (player && hero === 1 && armed) {
    s.tube(
      [
        [0.19, -0.04, -0.205],
        [-0.22, 0.66, -0.271],
      ],
      0.112,
      umber,
      0.115,
    );
    for (let j = 0; j < 6; j++)
      strip(
        s,
        [
          [-0.186 + j * 0.027, 0.557, -0.29],
          [-0.447 + j * 0.035, 0.817 + j * 0.021, -0.295],
        ],
        0.016,
        linen,
        0.015,
      );
  }
  if (boss || wraith || guide) {
    halo(s, 0, 0.89, -0.39, boss ? 0.644 : 0.42, lit);
    if (boss || rank === 2)
      for (let j = 0; j < 11; j++) {
        const u = (j - 5) * 0.31;
        s.tube(
          [
            [0.38 * Math.sin(u), 0.89 + 0.38 * Math.cos(u), -0.42],
            [0.78 * Math.sin(u), 0.89 + 0.78 * Math.cos(u), -0.48],
          ],
          0.031,
          gold,
          0.005,
        );
      }
  }
  s.bake(body, cleanMat);
  if (!bat) {
    a.cape = cloak(
      body,
      0.61,
      boss ? 0.57 : player && hero === 1 ? 0.31 : 0.37,
      robe ? 1.51 : player && armor == null ? 1.12 : 1.39,
      cloth,
      edge,
      wraith || grave,
    );
    if (relic != null) {
      const b = new Sculpt();
      b.oval(0, -0.413, -0.25, 0.073, 0.126, 0.061, rarities[relics[relic].rank][1], 0, true);
      b.bake(a.cape);
      glow(a.cape, 0, -0.413, -0.27, 0.77, lit);
    }
  }
  const f = new Sculpt();
  if (guide || wraith || (player && helm == null)) {
    const trim = guide ? 0xe6dac5 : edge,
      veil = wraith && rank === 2 ? gold : guide ? 0x3f646c : 0x20191e;
    const lining = wraith ? 0x15111d : player && hero === 0 ? 0x461522 : cloth;
    f.profile(
      [
        [-0.18, 0.23, 0.19, -0.02],
        [-0.037, 0.211, 0.214, -0.036],
        [0.1, 0.202, 0.207, -0.044],
        [0.247, 0.184, 0.2, -0.056],
        [0.33, 0.124, 0.15, -0.074],
        [0.361, 0.019, 0.051, -0.065],
      ],
      lining,
      0.02,
      36,
    );
    f.oval(0, 0.113, 0.105, 0.164, 0.183, 0.112, 0x100e17, 0, false, 26);
    // The lip of the cowl comes forward over a recessed, shadowed visor.
    const lip = (u, v) => {
      const a = (u - 0.5) * Math.PI * 1.24,
        m = Math.abs(u - 0.5) * 2;
      return [
        Math.sin(a) * (0.203 + v * 0.028 + 0.01 * Math.sin(5 * a)),
        0.017 + 0.314 * Math.cos(a) - v * (0.021 + 0.079 * m) + 0.042 * (1 - v) * Math.exp(-Math.abs(a) * 5),
        0.258 - 0.125 * m - 0.301 * v + 0.018 * Math.cos(7 * a + v),
      ];
    };
    f.surface(48, 16, lip, (u, v) => (v < 0.065 ? trim : cloth), false, false);
    for (const k of [-1, 1]) {
      strip(
        f,
        [
          [k * 0.022, 0.125, 0.215],
          [k * 0.074, 0.136, 0.208],
          [k * 0.119, 0.149, 0.185],
        ],
        0.007,
        lit,
        0.004,
        true,
      );
      strip(
        f,
        [
          [k * 0.142, 0.214, 0.195],
          [k * 0.182, 0.139, 0.167],
          [k * 0.191, 0.021, 0.156],
          [k * 0.229, -0.106, 0.102],
          [k * 0.288, -0.162, 0.028],
        ],
        0.037,
        cloth,
        0.052,
      );
      strip(
        f,
        [
          [0, 0.307, 0.272],
          [k * 0.108, 0.244, 0.235],
          [k * 0.158, 0.183, 0.212],
          [k * 0.183, 0.002, 0.192],
          [k * 0.211, -0.098, 0.159],
        ],
        0.008,
        trim,
        0.012,
      );
    }
    f.profile(
      [
        [-0.144, 0.131, 0.119, 0.027],
        [-0.047, 0.16, 0.174, 0.044],
        [0.043, 0.155, 0.165, 0.067],
        [0.086, 0.151, 0.146, 0.076],
      ],
      veil,
      0.021,
      26,
    );
    for (const k of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        strip(
          f,
          [
            [0, 0.087 - j * 0.036, 0.23],
            [k * 0.07, 0.06 - j * 0.04, 0.219],
            [k * 0.144, 0.035 - j * 0.036, 0.147],
          ],
          0.008,
          j === 0 ? trim : lining,
          0.005,
        );
      for (let j = 0; j < 3; j++)
        strip(
          f,
          [
            [k * 0.228, -0.006 - 0.04 * j, -0.065],
            [k * 0.213, -0.063 - 0.038 * j, 0.124],
            [k * 0.091, -0.127 - 0.043 * j, 0.2],
            [0, -0.132 - 0.059 * j, 0.217],
          ],
          0.044,
          j === 1 ? lining : cloth,
          0.037,
        );
    }
    if (guide || wraith || hero === 2) f.gem(0, 0.266, 0.268, 0.029, 0.064, 0.019, lit, 0, true);
  } else {
    f.profile(
      [
        [-0.073, 0.142, 0.159],
        [0.04, 0.17, 0.18],
        [0.14, 0.194, 0.185],
        [0.241, 0.178, 0.176],
        [0.312, 0.105, 0.127],
        [0.343, 0.012, 0.01],
      ],
      metal,
      0.021,
    );
    f.oval(0, 0.113, 0.173, 0.163, 0.049, 0.053, black);
    for (const k of [-1, 1]) {
      f.oval(k * 0.071, 0.108, 0.224, 0.057, 0.014, 0.016, lit, [0, 0, k * 0.22], true);
      strip(
        f,
        [
          [k * 0.141, 0.167, 0.151],
          [k * 0.042, 0.152, 0.226],
          [0, 0.019, 0.221],
        ],
        0.019,
        edge,
        0.023,
      );
    }
  }
  if (boss) {
    // Each taper follows the curve of the bronze mask.
    for (const k of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const x = 0.023 + j * 0.029,
          z = 0.183 - 0.006 * j * j;
        strip(
          f,
          [
            [k * x, 0.071, z],
            [k * x, 0.023, z + 0.004],
            [k * x * 0.77, -0.061 + 0.011 * j, z - 0.01],
          ],
          0.009,
          j % 2 ? gold : deep,
          0.005,
        );
        strip(
          f,
          [
            [k * 0.019, 0.15, 0.195],
            [k * (0.066 + j * 0.025), 0.214, 0.17 - j * 0.015],
            [k * (0.096 + j * 0.032), 0.282 + j * 0.043, 0.1 - j * 0.026],
          ],
          0.011,
          gold,
          0.006,
        );
      }
    }
    f.gem(0, 0.217, 0.194, 0.024, 0.067, 0.018, lit, 0, true);
  }
  if (bat || boss || (grave && rank) || (wraith && rank) || helm != null) {
    for (const k of [-1, 1])
      strip(
        f,
        [
          [k * 0.129, 0.238, 0],
          [k * 0.269, 0.307, -0.056],
          [k * 0.319, 0.481, -0.164],
          [k * 0.224, 0.62, -0.17],
        ],
        0.077,
        boss ? gold : edge,
      );
  }
  if (boss || helm === 13 || rank === 2)
    for (let j = 0; j < 9; j++) {
      const u = (j * TAU) / 9,
        x = 0.17 * Math.sin(u),
        z = 0.166 * Math.cos(u);
      strip(
        f,
        [
          [x, 0.24, z],
          [x * 1.26, 0.383, z * 1.22],
          [x * 1.2, 0.523 + 0.085 * Math.cos(2 * u), z * 1.31],
        ],
        0.041,
        gold,
      );
      f.oval(x, 0.244, z, 0.023, 0.042, 0.024, lit, 0, true);
    }
  if (player && hero === 1 && helm == null) {
    for (let i = 0; i < 3; i++)
      strip(
        f,
        [
          [0.143, 0.194, 0.105],
          [0.238, 0.333 - i * 0.037, -0.063],
          [0.262 + i * 0.031, 0.506 - i * 0.078, -0.262],
        ],
        0.039,
        i === 2 ? brass : 0x387259,
      );
  }
  if (wraith && rank === 2) {
    a.wisps = group(body);
    for (let i = 0; i < 5; i++) {
      const angle = (i * TAU) / 5,
        p = group(a.wisps);
      const pylon = new Sculpt();
      pylon.gem(0, 0, 0, 0.054, 0.14, 0.054, lit, 0, true);
      pylon.bake(p);
      p.position.set(0.722 * Math.sin(angle), 0.61 + Math.cos(angle * 2) * 0.176, 0.722 * Math.cos(angle));
      glow(p, 0, 0, 0, 0.91, lit, 0.63);
    }
  }
  f.bake(head, cleanMat);
  if (!player) glow(head, 0, 0.111, 0.257, 0.66, lit, 0.42);
  if (boss || bat) for (let k of [-1, 1]) a.wings.push(wing(body, k, boss, rank, cloth, lit));
  for (let k of [-1, 1]) {
    if (!robe || player) {
      const leg = group(root, k * 0.143, 0.93, 0),
        shin = group(leg, 0, -0.423, 0.01);
      const l = new Sculpt();
      l.oval(0, -0.205, 0, 0.128, 0.27, 0.126, bat ? metal : deep);
      if (plate)
        l.profile(
          [
            [-0.36, 0.103, 0.132],
            [-0.237, 0.14, 0.153],
            [-0.119, 0.151, 0.151],
          ],
          metal,
        );
      l.bake(leg, cleanMat);
      const b = new Sculpt();
      b.profile(
        [
          [-0.4, 0.089, 0.089],
          [-0.322, 0.091, 0.1],
          [-0.159, 0.115, 0.131],
          [-0.05, 0.115, 0.101],
        ],
        plate ? metal : umber,
      );
      b.oval(0, -0.011, 0.077, 0.112, 0.112, 0.074, plate ? edge : umber);
      b.oval(0, -0.404, 0.057, 0.115, 0.092, 0.197, bat ? steel : umber);
      b.cyl(0, -0.149, 0, 0.129, 0.124, 0.04, edge, 18);
      if (player) {
        for (let j = 0; j < 3; j++)
          for (const k of [-1, 1]) {
            const top = -0.175 - j * 0.053;
            strip(
              b,
              [
                [k * 0.074, top, 0.1],
                [0, top - 0.026, 0.126 - j * 0.009],
                [-k * 0.074, top - 0.058, 0.087],
              ],
              0.009,
              brass,
              0.008,
            );
          }
        b.cyl(0, -0.377, 0.018, 0.111, 0.108, 0.029, brass, 18);
      }
      if (bat)
        for (let j = -1; j <= 1; j++)
          strip(
            b,
            [
              [j * 0.059, -0.37, 0.137],
              [j * 0.058, -0.43, 0.33],
            ],
            0.038,
            linen,
          );
      b.bake(shin, cleanMat);
      a.legs.push({ leg, shin });
    }
    const upper = group(body, k * 0.323, 0.536, 0),
      elbow = group(upper, k * 0.046, -0.32, 0.024),
      hand = group(elbow, 0, -0.307, 0.021);
    const u = new Sculpt(),
      e = new Sculpt();
    u.oval(k * 0.02, -0.155, 0, 0.111, 0.207, 0.115, plate || player ? deep : cloth);
    if (plate || wraith || guide) {
      const w = boss ? 0.276 : 0.194;
      u.oval(k * 0.026, 0.03, 0, w, w * 0.856, w * 1.12, metal);
      for (let i = 0; i < 3; i++) {
        const y = -0.093 + i * 0.054,
          r = w * (0.96 - i * 0.017);
        u.profile(
          [
            [y, r, r * 1.13, 0, k * 0.044],
            [y + 0.025, r + 0.012, r * 1.16, 0, k * 0.044],
          ],
          i === 1 ? deep : edge,
        );
      }
      if (boss) {
        for (let j = 0; j < 7; j++) {
          const a = (j * Math.PI) / 6,
            x = k * (0.044 + 0.255 * Math.cos(a)),
            z = 0.303 * Math.sin(a);
          u.oval(x, 0.015, z, 0.024, 0.035, 0.026, gold);
          strip(
            u,
            [
              [x, 0.025, z],
              [x * 0.9, 0.119, z * 0.858],
              [x * 0.59, 0.215, z * 0.497],
            ],
            0.012,
            gold,
            0.006,
          );
        }
      }
      if (boss || (grave && rank === 2))
        for (let i = -1; i <= 1; i++)
          strip(
            u,
            [
              [k * 0.123, 0.12, i * 0.109],
              [k * 0.302, 0.34, i * 0.166],
            ],
            0.066,
            edge,
          );
    } else {
      u.profile(
        [
          [-0.15, 0.117, 0.127, 0, k * 0.027],
          [-0.086, 0.147, 0.154, 0, k * 0.028],
          [0.018, 0.154, 0.166, 0, k * 0.018],
          [0.097, 0.117, 0.128],
          [0.119, 0.023, 0.054],
        ],
        player ? 0x493533 : cloth,
        0.042,
      );
      for (let i = 0; i < 3; i++) {
        const y = -0.205 + i * 0.078,
          r = 0.126 + i * 0.015;
        u.profile(
          [
            [y, r, r + 0.012, 0, k * 0.029],
            [y + 0.019, r + 0.004, r + 0.015, 0, k * 0.029],
          ],
          i ? brass : cloth,
          0.031,
        );
      }
      for (let j = -1; j < 2; j++)
        u.oval(k * 0.118 + j * 0.016, -0.079, 0.119 - j * 0.017, 0.012, 0.012, 0.014, gold);
    }
    u.bake(upper, cleanMat);
    e.profile(
      [
        [-0.31, 0.071],
        [-0.217, 0.08],
        [-0.094, 0.123],
        [-0.035, 0.104],
        [0.016, 0.084],
      ],
      plate ? metal : umber,
    );
    e.cyl(0, -0.253, 0, 0.095, 0.083, 0.045, edge, 14);
    e.oval(0, -0.331, 0.033, 0.092, 0.113, 0.089, bat ? metal : umber);
    for (let i = -1; i <= 2; i++)
      strip(
        e,
        [
          [i * 0.026, -0.336, 0.089],
          [i * 0.025, -0.401, 0.095],
          [i * 0.031, bat ? -0.67 : -0.419, bat ? 0.243 : 0.046],
        ],
        0.021,
        bat ? linen : umber,
        0.011,
      );
    e.bake(elbow, cleanMat);
    a.arms.push({ upper, elbow, hand, k });
    if (k === -1 && grave && rank === 1) {
      const sh = new Sculpt();
      sh.oval(0, -0.04, 0.138, 0.391, 0.599, 0.106, steel);
      sh.oval(0, -0.04, 0.184, 0.355, 0.537, 0.099, 0x344568);
      for (const i of [-1, 1])
        strip(
          sh,
          [
            [0, 0.45, 0.26],
            [i * 0.193, 0.124, 0.26],
            [0, -0.439, 0.26],
          ],
          0.028,
          gold,
          0.019,
        );
      sh.oval(0, 0, 0.28, 0.084, 0.114, 0.043, lit, 0, true);
      sh.bake(hand, cleanMat);
    }
    if (k === 1 && (grave || boss || armed || guide || wraith)) {
      const weaponRoot = (a.weapon = group(hand, 0, 0, 0.033)),
        s = new Sculpt();
      if (armed && hero === 1) {
        for (const k of [-1, 1]) {
          strip(
            s,
            [
              [0, 0, 0],
              [0, k * 0.34, 0.05],
              [0, k * 0.71, -0.081],
              [0, k * 0.95, -0.294],
              [0, k * 1.04, -0.25],
            ],
            0.048,
            bronz,
            0.021,
          );
          strip(
            s,
            [
              [0, 0, -0.3],
              [0, k * 0.948, -0.29],
            ],
            0.009,
            lit,
            0.006,
            true,
          );
          strip(
            s,
            [
              [0, k * 0.301, 0.092],
              [0, k * 0.707, -0.043],
              [0, k * 0.954, -0.285],
            ],
            0.014,
            lit,
            0.004,
            true,
          );
        }
      } else if (wraith || guide || (hero === 2 && player) || (grave && rank === 2) || boss) {
        strip(
          s,
          [
            [0, -0.91, 0],
            [0, 0.36, 0],
            [0.059, 0.947, 0],
          ],
          0.047,
          bronz,
          0.035,
        );
        for (let k of [-1, 1])
          strip(
            s,
            [
              [0, 0.72, 0],
              [k * 0.153, 1.008, 0],
              [k * 0.051, 1.318, 0],
            ],
            0.045,
            gold,
          );
        s.oval(0, 1.058, 0, 0.096, 0.161, 0.105, lit, 0, true);
        glow(weaponRoot, 0, 1.05, 0, 1.39, lit, 0.89);
        if (grave || boss)
          for (let i = 0; i < (boss ? 2 : 1); i++) {
            const d = i ? -1 : 1;
            strip(
              s,
              [
                [0, 1.06, 0],
                [d * 0.436, 1, 0.01],
                [d * 0.771, 0.762, 0],
                [d * 0.866, 0.562, 0],
              ],
              0.105,
              steel,
            );
            strip(
              s,
              [
                [0, 0.961, 0],
                [d * 0.436, 0.923, 0.011],
                [d * 0.729, 0.721, 0],
                [d * 0.866, 0.562, 0],
              ],
              0.024,
              lit,
              0.008,
              true,
            );
          }
      } else {
        strip(
          s,
          [
            [0, -0.26, 0],
            [0, 0.226, 0],
          ],
          0.042,
          umber,
          0.045,
        );
        s.oval(0, -0.258, 0, 0.064, 0.079, 0.064, gold);
        for (const k of [-1, 1]) {
          strip(
            s,
            [
              [0, 0.144, 0],
              [k * 0.192, 0.18, 0],
              [k * 0.283, 0.303, 0],
            ],
            0.048,
            edge,
            0.015,
          );
          strip(
            s,
            [
              [k * 0.081, 0.219, 0],
              [k * 0.067, 1.121, 0],
              [0, 1.408, 0],
            ],
            0.016,
            lit,
            0.006,
            true,
          );
        }
        s.profile(
          [
            [0.144, 0.127, 0.042],
            [0.34, 0.078, 0.034],
            [1.13, 0.064, 0.029],
            [1.409, 0.001, 0.001],
          ],
          silver,
          0,
          12,
        );
        strip(
          s,
          [
            [0, 0.27, 0.04],
            [0, 1.32, 0.03],
          ],
          0.014,
          lit,
          0.003,
          true,
        );
        glow(weaponRoot, 0, 0.939, 0, 0.99, lit, 0.47);
      }
      s.bake(weaponRoot, cleanMat);
    }
  }
  return a;
}
