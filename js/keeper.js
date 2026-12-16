'use strict';
// The game and the costume viewer sample the very same Blender actions.
const keeperKit = (() => {
  const T = THREE;
  let library, loading;
  const clamps = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => {
    x = clamps(x);
    return x * x * (3 - 2 * x);
  };
  const names = ['Idle', 'Walk', 'Run', 'Cut', 'Return', 'Judgement', 'Invoke', 'Evade', 'Fist'];
  // Strips of stained glass reflected in the raised edges of the armour.
  function reflections() {
    const width = 256,
      height = 128,
      bytes = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const a = (x / width - 0.5) * Math.PI * 2,
          h = Math.sin((y / height - 0.5) * Math.PI);
        const panel = (theta, w, cy, dy) =>
          Math.exp(-Math.pow(Math.sin((a - theta) * 0.5) / w, 2)) * Math.exp(-Math.pow((h - cy) / dy, 4));
        const cool = panel(-0.54, 0.228, 0.35, 0.52) + panel(2.68, 0.094, 0.21, 0.63),
          warm = panel(0.99, 0.096, 0.22, 0.54) + panel(-2.45, 0.13, 0.37, 0.48);
        const v = 4 + 29 * Math.max(0, h) + 0.79 * 109 * Math.exp(-Math.pow((h - 0.89) / 0.113, 2));
        const k = (x + y * width) * 4;
        bytes[k] = Math.min(255, v + cool * 165 + warm * 260);
        bytes[k + 1] = Math.min(255, v + cool * 217 + warm * 172);
        bytes[k + 2] = Math.min(255, v * 1.18 + cool * 255 + warm * 84);
        bytes[k + 3] = 255;
      }
    const env = new T.DataTexture(bytes, width, height);
    env.mapping = T.EquirectangularReflectionMapping;
    env.needsUpdate = true;
    return env;
  }
  let fibreMap;
  function coat(o) {
    const mat = o.material;
    if (!/ (Pelt|Guard|Ruff)$/.test(mat.name)) return;
    if (!fibreMap) {
      const size = 512,
        data = new Uint8Array(size * size * 4);
      let seed = 13821;
      const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
      const bands = Array.from({ length: 12 }, () =>
        Float32Array.from({ length: size }, () => random() - 0.5),
      );
      const wave = (u) => Math.sin(2 * Math.PI * u);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const s = x / size,
            t = y / size,
            i = (y * size + x) * 4;
          const bend = Math.floor(
            x + 2.7 * wave(t * 2 + s) + 1.66 * wave(t * 6 - s * 3) + 2 * wave(t + 5 * s),
          );
          const stripe = (bend + size) % size;
          const b = 12 * t,
            weight = b % 1;
          const grain =
            bands[Math.floor(b)][stripe] * (1 - weight) + weight * bands[(Math.floor(b) + 1) % 12][stripe];
          const yoke = 0.54 + 0.22 * wave(7 * s + wave(t * 2)) + 0.13 * wave(19 * s + 4 * t);
          const f = Math.min(
            255,
            Math.max(34, 168 + 164 * grain + 39 * yoke + 24 * (random() - 0.5) + 13 * wave(103 * s + 4 * t)),
          );
          data[i] = f;
          data[i + 1] = f * 0.99;
          data[i + 2] = f * 0.956;
          data[i + 3] = 255;
        }
      fibreMap = new T.DataTexture(data, size, size, T.RGBAFormat);
      fibreMap.colorSpace = T.SRGBColorSpace;
      fibreMap.wrapT = fibreMap.wrapS = T.RepeatWrapping;
      fibreMap.magFilter = T.LinearFilter;
      fibreMap.minFilter = T.LinearMipMapLinearFilter;
      fibreMap.generateMipmaps = true;
      fibreMap.anisotropy = 4;
      fibreMap.needsUpdate = true;
    }
    mat.map = fibreMap;
    mat.vertexColors = true;
    mat.roughness = 0.927;
    mat.envMapIntensity = 0.67;
    mat.normalScale.set(1.51, 1.51);
    if (mat.name.startsWith('Briar'))
      mat.color.setRGB(
        ...(mat.name.endsWith('Guard')
          ? [0.071, 0.025, 0.021]
          : mat.name.endsWith('Pelt')
            ? [0.215, 0.048, 0.031]
            : [0.396, 0.118, 0.066]),
      );
    const pos = o.geometry.attributes.position;
    const colours = new Float32Array(pos.count * 3);
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j),
        y = pos.getY(j),
        z = pos.getZ(j);
      const crest = Math.max(0, 1 - Math.abs(x) * 3.27) * clamps((y - 0.859) * 5);
      const band =
        0.57 + 0.287 * Math.sin(19 * y + Math.sin(12 * z) + 3 * x) + 0.126 * Math.sin(26 * z + 47 * x);
      const saddle = clamps((y - 0.579) * 2.62);
      const value =
        (0.18 + 1.36 * smooth(y / 0.72)) * (1 - 0.394 * crest) * (0.668 + 0.426 * band) + 0.193 * saddle;
      colours[3 * j] = value * (1.18 - 0.215 * saddle);
      colours[3 * j + 1] = value * (0.888 + 0.168 * saddle);
      colours[3 * j + 2] = value * (0.743 + 0.37 * saddle);
    }
    o.geometry.setAttribute('color', new T.BufferAttribute(colours, 3));
  }

  async function read(id, file, clips, player = false) {
    const embedded = document.getElementById(id)?.textContent;
    let buffer;
    if (embedded) {
      const decoded = atob(embedded);
      const bytes = new Uint8Array(decoded.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = decoded.charCodeAt(i);
      buffer = bytes.buffer;
    } else {
      const r = await fetch('assets/models/' + file + '.glb');
      if (!r.ok) throw Error('Не загружен ' + file + '.glb');
      buffer = await r.arrayBuffer();
    }
    const glb = await new T.GLTFLoader().parseAsync(buffer, '');
    for (const s of clips) if (!glb.animations.some((c) => c.name === s)) throw Error('Missing clip ' + s);
    const env = reflections();
    glb.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.geometry.userData.sharedPrimitive = true;
      const mat = o.material;
      mat.userData.keeper = true;
      mat.envMap = env;
      mat.envMapIntensity = 1.186;
      if (!player) coat(o);
      mat.shadowSide = T.DoubleSide;
      mat.stencilWrite = player;
      mat.stencilRef = 1;
      mat.stencilZPass = T.ReplaceStencilOp;
      if (mat.name === 'Silver') mat.metalness = 0.63;
      if (mat.name === 'Ember') mat.emissiveIntensity = 2.1;
      if (mat.name === 'Oxblood') mat.color.setRGB(0.839, 0.9, 0.81);
      if (mat.name === 'Nightsteel') mat.color.setRGB(1.18, 1.18, 1.17);
    });
    return glb;
  }
  const roles = [
    names,
    ['Idle', 'Walk', 'Run', 'Draw', 'Volley', 'Evade', 'Fist'],
    ['Idle', 'Walk', 'Run', 'Hex', 'Channel', 'Evade', 'Fist'],
    ['Idle', 'Walk', 'Salute'],
  ];
  const load = () =>
    (loading ??= read('knightData', 'order', [...new Set(roles.flat())], true).then((g) => (library = g)));
  function animated(library) {
    const root = new T.Group(),
      body = T.cloneSkin(library.scene);
    root.add(body);
    const mixer = new T.AnimationMixer(body),
      actions = {};
    for (const clip of library.animations) {
      const action = mixer.clipAction(clip);
      action.play();
      action.paused = true;
      action.setEffectiveWeight(0);
      actions[clip.name] = action;
    }
    const sample = (samples) => {
      for (const action of Object.values(actions)) action.setEffectiveWeight(0);
      for (const [id, phase, weight] of samples) {
        const action = actions[id];
        action.time = clamps(phase) * action.getClip().duration;
        action.setEffectiveWeight(weight);
      }
      mixer.update(0);
    };
    return { root, body, mixer, actions, sample };
  }
  function create(gear, role = 0) {
    const model = animated(library),
      body = model.body,
      parts = {};
    for (const key of [
      'Armet',
      'Baldric',
      'Cowl',
      'Dawn',
      'Harness',
      'Mantle',
      'Pilgrim',
      'Reliquary',
      'Vestments',
      'Wayfarer',
      'Censer',
      'Antiphon',
      'Sparrow',
      'Quiver',
      'Windbow',
      'Briarcoat',
      'Falcon',
      'Gown',
      'Vespers',
      'Laurel',
      'Crown',
      'Nimbus',
      'Samite',
      'Veil',
    ]) {
      parts[key] = body.getObjectByName(key);
      if (!parts[key]) throw Error('Missing costume piece ' + key);
    }
    const a = {
      ...model,
      parts,
      player: role !== 3,
      guide: role === 3,
      hero: role,
      family: -1,
      type: role === 3 ? -2 : -1,
      keeper: true,
      run: 0,
      pace: 0,
      phase: 0,
      time: 0,
      step: -1,
    };
    if (role) {
      const changed = new Map();
      body.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const old = o.material;
        if (!changed.has(old)) {
          const mat = old.clone();
          if (mat.name === 'Oxblood') {
            mat.map =
              parts.Wayfarer.children.find((k) => k.material.name === 'Charcoal')?.material.map || old.map;
            mat.color.setRGB(...[[], [0.43, 2.85, 1.63], [1.81, 0.82, 3.48], [0.58, 2.06, 3.18]][role]);
          }
          if (mat.name === 'Ember') mat.emissive.setHex([0, 0x5efaaf, 0xc587ff, 0x93e8ff][role]);
          if (mat.name === 'Sunmetal' && role === 3) mat.color.setRGB(1.16, 1.32, 1.76);
          if (mat.name === 'Nightsteel' && role === 2) mat.color.setRGB(0.752, 0.62, 1.027);
          mat.stencilWrite = role !== 3;
          mat.userData.scenery = false;
          mat.userData.keeper = false;
          mat.userData.wardrobe = true;
          changed.set(old, mat);
        }
        o.material = changed.get(old);
      });
      body.scale.set(...[[], [0.865, 1, 0.891], [0.985, 1.064, 0.974], [0.857, 1.015, 0.874]][role]);
    }
    a.dress = ([weapon, armor, helm, relic]) => {
      const visible = new Set(['Wayfarer', 'Vestments']);
      if (role === 0) {
        visible.add(helm == null ? 'Cowl' : 'Armet');
        visible.add(armor == null ? 'Baldric' : 'Harness');
        visible.add('Mantle');
        if (weapon != null) visible.add('Pilgrim');
        if (weapon === 11 || weapon === 7) visible.add('Dawn');
        if (relic != null) visible.add('Reliquary');
      } else {
        visible.add('Baldric');
        if (role === 1) {
          for (const k of ['Cowl', 'Sparrow', 'Samite']) visible.add(k);
          if (armor != null) visible.add('Briarcoat');
          if (helm != null) visible.add('Falcon');
          if (weapon != null) {
            visible.add('Windbow');
            visible.add('Quiver');
          }
          if (relic != null) visible.add('Reliquary');
        } else {
          visible.add('Gown');
          visible.add('Mantle');
          if (role === 3) for (const k of ['Laurel', 'Veil', 'Antiphon']) visible.add(k);
          else {
            visible.add('Cowl');
            if (armor != null) visible.add('Vespers');
            if (helm != null) visible.add('Crown');
            if (weapon != null) visible.add('Censer');
            if (relic != null) visible.add('Nimbus');
          }
        }
      }
      for (const [key, obj] of Object.entries(parts)) obj.visible = visible.has(key);
      a.armed = weapon != null;
      a.plated = armor != null;
    };
    if (role === 1) {
      const cord = new T.BufferGeometry();
      const points = new T.BufferAttribute(new Float32Array(9), 3);
      cord.setAttribute('position', points);
      const thread = new T.Line(cord, new T.LineBasicMaterial({ color: 0xd8b98b }));
      thread.frustumCulled = false;
      body.add(thread);
      const skeleton = parts.Windbow.children[0].skeleton;
      const hand = skeleton.bones.findIndex((b) => b.name === 'HandL');
      const rest = skeleton.boneInverses[hand];
      const ends = [-1, 0, 1].map((i) => new T.Vector3(0.331, 0.876 + i * 0.703, -0.11).applyMatrix4(rest));
      const sample = a.sample;
      a.sample = (samples) => {
        sample(samples);
        thread.visible = a.armed;
        if (!thread.visible) return;
        body.updateWorldMatrix(true, true);
        const handToLocal = body.matrixWorld.clone().invert().multiply(skeleton.bones[hand].matrixWorld);
        const weight = samples.find(([key]) => key === 'Draw' || key === 'Volley');
        const tension = weight
          ? Math.min(1, weight[1] * 6) *
            Math.max(0, Math.min(1, ((weight[0] === 'Draw' ? 0.35 : 0.5) - weight[1]) * 16)) *
            weight[2]
          : 0;
        for (let i = 0; i < 3; i++) {
          const tip = ends[i].clone().applyMatrix4(handToLocal);
          if (i === 1 && tension)
            tip.lerp(
              body.worldToLocal(body.getObjectByName('HandR').getWorldPosition(new T.Vector3())),
              tension,
            );
          points.setXYZ(i, tip.x, tip.y, tip.z);
        }
        points.needsUpdate = true;
      };
    }
    a.dress(gear);
    a.sample([['Idle', 0, 1]]);
    return a;
  }
  function inGame(world, gear, role = 0) {
    const a = create(gear, role);
    a.root.scale.setScalar(1.083);
    a.body.position.y = -0.054;
    world.add(a.root);
    floorShade(a.root, 0, -0.027, 0, 2.1, 1.75, 0x030204, 0.91);
    floorShade(a.root, 0, -0.025, 0, 1.31, 1.14, 0x030204, 0.98);
    return a;
  }
  function advance(a, o, dt) {
    const walking = o.walking === true;
    a.time += dt;
    const gait = walking ? 'Walk' : 'Run';
    const rate = walking ? 0.55 : 5.35,
      travel = a.lastX == null ? 0 : Math.hypot(o.x - a.lastX, o.z - a.lastZ);
    a.lastX = o.x;
    a.lastZ = o.z;
    const distance = o.moving && dt > 0 ? Math.min(travel, dt * rate * 1.3) : 0;
    const stride = walking ? 0.66 : 2.853;
    const speed = distance / Math.max(0.0001, dt);
    const moving = speed > 0.08;
    a.motion = (a.motion || 0) + (Number(moving) - (a.motion || 0)) * (1 - Math.exp(-dt * 15));
    if (distance > 0.0005) {
      const before = a.phase;
      a.phase += distance / stride;
      const hit = walking ? 0.27 : 0.155;
      if (Math.floor((before + hit) * 2) !== Math.floor((a.phase + hit) * 2)) {
        foley.step(a.plated, !walking, Math.floor((a.phase + hit) * 2) % 2);
      }
    }
    let clip,
      phase = 0;
    if (a.guide && o.gesture) {
      clip = 'Salute';
      phase = 0.48 * Math.min(1, o.gesture / 0.49);
    } else if (o.dash > 0) {
      clip = 'Evade';
      phase = 1 - o.dash / 0.215;
    } else if (o.cast > 0) {
      clip = ['Invoke', 'Volley', 'Channel'][a.hero];
      phase = 1 - o.cast / 0.42;
    } else if (o.wind > 0) {
      phase = 1 - o.wind / o.duration;
      clip = !a.armed
        ? 'Fist'
        : a.hero === 1
          ? 'Draw'
          : a.hero === 2
            ? 'Hex'
            : ['Cut', 'Return', 'Judgement'][o.combo || 0];
    }
    // Start from an upright pose before blending the attacking shoulder and the forward foot.
    const w = clip ? smooth(phase / 0.124) * smooth((1 - phase) / 0.21) : 0;
    const samples = [
      ['Idle', (a.time / 3) % 1, (1 - a.motion) * (1 - w)],
      [gait, a.phase % 1, a.motion * (1 - w)],
    ];
    if (clip) samples.push([clip, phase, w]);
    a.sample(samples);
  }
  return {
    load,
    create,
    read,
    animated,
    names,
    roles,
    inGame,
    advance,
    get ready() {
      return !!library;
    },
  };
})();
