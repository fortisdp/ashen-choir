'use strict';
// Photogrammetry and PBR materials licensed CC0. See assets/valley/README.md.
const valley = (() => {
  const files = [
    'dead_tree_trunk',
    'grass_medium_01',
    'rock_moss_set_01',
    'wooden_crate_01',
    'wine_barrel_01',
    'fern_02',
    'wooden_lantern_01',
  ];
  const sets = [
    'mossy_cobblestone',
    'leaves_forest_ground',
    'old_stone_wall_02',
    'cobblestone_floor_001',
    'mud_forest',
  ];
  const maps = {},
    props = {};
  async function load() {
    const embedded = JSON.parse(document.getElementById('valleyData').textContent || '{}');
    const url = (name) => embedded[name] || 'assets/valley/' + name;
    async function image(key, filename, color = false) {
      const map = await new THREE.TextureLoader().loadAsync(url(filename));
      if (color) map.colorSpace = THREE.SRGBColorSpace;
      map.wrapT = map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = 4;
      maps[key] = map;
    }
    await Promise.all([
      ...sets.flatMap((s, index) => [
        image('d' + index, s + '_diff_1k.jpg', true),
        image('n' + index, s + '_nor_gl_1k.jpg'),
      ]),
      image(1, files[1] + '-alpha.jpg'),
      image(5, files[5] + '-alpha.jpg'),
    ]);
    await Promise.all(
      files.map(async (file, id) => {
        const glb = await new THREE.GLTFLoader().loadAsync(url(file + '.glb'));
        const items = (props[id] = []);
        glb.scene.updateMatrixWorld(true);
        glb.scene.traverse((o) => {
          if (!o.isMesh) return;
          const mat = o.material;
          o.geometry.userData.sharedPrimitive = true;
          mat.userData.scenery = true;
          if (mat.name === 'Amber') mat.emissiveIntensity = 2.6;
          if (id === 1 || id === 5) {
            mat.alphaMap = maps[id];
            mat.transparent = false;
            mat.depthWrite = true;
            mat.alphaTest = 0.41;
            mat.side = THREE.DoubleSide;
            mat.color.setHex(id === 1 ? 0xffc27b : 0xe0b37c);
            mat.roughness = 1;
          }
          const local = o.matrixWorld.clone();
          if ([1, 2, 5].includes(id)) local.identity();
          items.push({ geo: o.geometry, mat, local });
        });
      }),
    );
    document.getElementById('valleyData').textContent = '';
  }

  // Positions are continuous across the deck. A soft bank of leaves collects against its edges.
  function paving(zone, geometry) {
    const t = THREE;
    const mat = new t.MeshPhongMaterial({
      map: maps[zone ? 'd3' : 'd0'],
      normalMap: maps[zone ? 'n3' : 'n0'],
      normalScale: new t.Vector2(1.14, 1.14),
      specular: 0x46413d,
      shininess: 19,
      color: zone ? 0xafa6a2 : 0xd9c6ab,
      side: t.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        loam: { value: maps[zone ? 'd4' : 'd1'] },
        bookNormal: { value: maps[zone ? 'n4' : 'n1'] },
      });
      shader.vertexShader =
        'attribute float bank; varying float edge;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nedge=bank;');
      shader.fragmentShader =
        'uniform sampler2D loam;uniform sampler2D bookNormal;varying float edge;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
        vec2 at = vMapUv;
        vec2 soft=mat2(0.81,0.59,-0.59,0.81)*at*0.89;
        vec3 grit=texture2D(loam,soft).rgb;
        float patchiness=.21*sin(at.x*3.21+cos(at.y*7.7))+.134*sin(at.y*5.1+sin(at.x*6.3))+.183*sin(at.y*10.8+at.x*8.4);
        float litter=smoothstep(.395,.852,edge*.77+patchiness+grit.r*1.22);
        vec3 pave=texture2D(map,at).rgb;
        vec3 stones=mix(pave,grit*1.06,litter*0.976);
        diffuseColor.rgb*=stones*(1.04-edge*.37+patchiness*.225);
        `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
        vec3 sampled=mix(texture2D(normalMap,at).xyz,texture2D(bookNormal,soft).xyz,litter)*2.-1.;
        sampled.xy*=normalScale;
        normal=normalize(tbn*sampled);
        `,
          );
    };
    const pos = geometry.attributes.position,
      uv = geometry.attributes.uv;
    const edge = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i);
      let n = 0;
      for (const [u, v] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        for (const r of [0.15, 0.96, 1.64]) if (!tileAt(zone, x + u * r, z + v * r)) n += 0.44;
      edge.push(Math.min(1, n));
      const w = zone ? 4.9 : 4.4;
      uv.setXY(i, x / w, -z / w);
    }
    geometry.setAttribute('bank', new t.Float32BufferAttribute(edge, 1));
    return mat;
  }
  function wall() {
    // Macro stonework is projected along the dominant surface axis for unwrapped pillars.
    const mat = new THREE.MeshPhongMaterial({
      vertexColors: true,
      map: maps.d2,
      bumpMap: maps.d2,
      bumpScale: 1.19,
      specular: 0x3e3732,
      shininess: 14,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <uv_vertex>',
        `
        #include <uv_vertex>
        vec3 face=abs(normal);
        vec2 st=face.y>0.68?position.xz:vec2(face.x>face.z?position.z:position.x,position.y);
        vMapUv=st*.371;
        vBumpMapUv=vMapUv;
      `,
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec3 chalk=texture2D(map,vMapUv).rgb;
        diffuseColor.rgb*=clamp(.084+chalk*3.21,.136,1.54);
      `,
      );
    };
    return mat;
  }
  function dressScene(root, zone) {
    const rnd = randomStream(18052 + zone),
      batches = new Map(),
      cells = [];
    const matrix = new THREE.Matrix4(),
      rot = new THREE.Quaternion(),
      normal = new THREE.Vector3(0, 1, 0);
    function put(id, x, y, z, scale, yaw, variant = -1, vertical = 1) {
      const area = Math.floor(x / 9) + ',' + Math.floor(z / 9);
      const list = props[id];
      if (!list) return;
      for (let i = 0; i < list.length; i++) {
        if (variant >= 0 && variant !== i) continue;
        const key = area + ':' + id + '-' + i;
        if (!batches.has(key)) batches.set(key, { id, ...list[i], instances: [] });
        rot.setFromAxisAngle(normal, yaw);
        matrix.compose(V(x, y, z), rot, V(scale, scale * vertical, scale));
        batches.get(key).instances.push(matrix.clone().multiply(list[i].local));
      }
    }
    const plant = (id, x, y, z, size, variant) => put(id, x, y, z, size, rnd() * TAU, variant);
    const rock = (x, y, z, size) => put(2, x, y, z, size, rnd() * TAU, 2, 1.05 + rnd() * 0.82);
    const lantern = (x, y, z) => {
      put(6, x, y, z, 1.38, rnd());
      glow(root, x, y + 0.26, z, 1.71, 0xff8821, 0.874);
    };
    const shade = (x, z, r) => floorShade(root, x, 0.024, z, r, r * 0.92, 0x100904, 0.86);
    function supplies(x, z, a) {
      put(4, x, 0, z, 1.08, a);
      shade(x, z, 2.4);
      const xx = x + 0.88 * Math.cos(a),
        zz = z - 0.88 * Math.sin(a);
      put(3, xx, 0.01, zz, 1.043, a + 0.08);
      shade(xx, zz, 2.07);
      lantern(xx, 0.36, zz);
    }
    if (!zone) {
      supplies(15.79, -2.03, 0.13);
      supplies(6.11, -5.69, 0.99);
      supplies(-5.97, 5.83, -0.25);
      supplies(-26.11, 5.23, -0.13);
      supplies(5.88, -26.81, 1.66);
      supplies(-27.44, -17.44, 0.32);
      lantern(11.26, 0.024, -2.25);
      lantern(7.62, 0.04, -1.95);
      lantern(2.1, 0, -5.76);
      for (const [x, z, a] of [
        [5.53, 5.56, 0.38],
        [-24, 5.44, 0.07],
        [5.75, -19.81, 1.54],
        [-16.3, -23, 1.64],
      ])
        put(0, x, 0.032, z, 0.89, a);
      // Crags and fallen timber below the walkable ledge close the view into the valley.
      const base = new THREE.PlaneGeometry(104, 104, 72, 72);
      base.rotateX(-Math.PI / 2);
      const p = base.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j),
          z = p.getZ(j);
        p.setY(
          j,
          -3.84 + 0.51 * Math.sin(z * 0.53) + 1.14 * Math.cos(x * 0.486) * Math.sin(z * 0.26) + rnd() * 0.44,
        );
        base.attributes.uv.setXY(j, x / 5, -z / 5);
      }
      base.computeVertexNormals();
      const turf = new THREE.Mesh(
        base,
        new THREE.MeshPhongMaterial({ map: maps.d4, normalMap: maps.n4, color: 0x777260 }),
      );
      turf.position.set(-10, 0, -10);
      turf.receiveShadow = true;
      root.add(turf);
      for (let i = 0; i < 202; i++) {
        const x = rnd() * 58 - 35,
          z = rnd() * 57 - 36;
        if (!tileAt(0, x, z) && !tileAt(0, x - 1, z) && !tileAt(0, x + 1, z))
          rock(x, -3.17 + rnd() * 0.85, z, 0.69 + rnd() * 1.51);
      }
    } else {
      supplies(3.87, -3.74, 1.4);
      supplies(-10.77, -20.05, -0.37);
      for (const k of [-1, 1]) for (let i = 0; i < 4; i++) lantern(-18.8 + 3.1 * i, 0.015, -14 + k * 6.04);
    }
    for (const { x, z, kind } of decks[zone].values()) {
      const bridge = kind === 'bridge' || kind === 'approach';
      if (!zone && rnd() < 0.29 && !bridge) {
        const dx = x + rnd(),
          dz = z + rnd();
        plant(1, dx, 0.006, dz, 0.93, 4);
      }
      for (const [dx, dz] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        if (tileAt(zone, x + 2 * dx, z + 2 * dz)) continue;
        const place = (offset, along) => [x + offset * dx + along * dz, z + offset * dz + along * dx];
        if (!zone) {
          const [a, b] = place(2.23, 0.16);
          if (!bridge || rnd() < 0.38) rock(a, -1.29 - rnd() * 0.8, b, 0.92 + rnd() * 0.6);
          if (!bridge && rnd() > 0.24)
            plant(5, ...xyz(place(0.53, rnd() - 0.5)), 0.85 + 0.87 * rnd(), rnd() < 0.5 ? 2 : 3);
          for (let j = 0; j < 4; j++) {
            const [x1, z1] = place(rnd() * 0.59 - 0.013, rnd() * 1.95 - 0.978);
            plant(1, x1, 0.008, z1, 0.73 + 1.64 * rnd(), 3 + Math.floor(rnd() * 3));
          }
        }
        if (rnd() < 0.48) {
          const [X, Z] = place(0.57, rnd() - 0.5);
          rock(X, -0.039, Z, 0.185 + 0.222 * rnd());
        }
      }
    }
    function xyz([x, z]) {
      return [x, 0.01, z];
    }
    for (const { id, geo, mat, instances } of batches.values()) {
      const batch = new THREE.InstancedMesh(geo, mat, instances.length);
      instances.forEach((m, i) => batch.setMatrixAt(i, m));
      batch.castShadow = id !== 1 && id !== 5 && id !== 2;
      batch.receiveShadow = true;
      batch.computeBoundingSphere();
      cells.push(batch);
      root.add(batch);
    }
    return cells;
  }
  return { load, wall, paving, dressScene };
})();
