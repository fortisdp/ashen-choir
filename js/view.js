'use strict';
class GameView {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    const gl = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
      alpha: false,
    }));
    this.paint = reliefPass(gl);
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = T.PCFSoftShadowMap;
    this.camera = new T.OrthographicCamera(-11, 11, 7, -7, 0.1, 108);
    this.zoom = 1;
    this.clock = 0;
    this.shake = 0;
    this.ray = new T.Raycaster();
    this.plane = new T.Plane(V(0, 1, 0), 0);
    this.resize();
    this.load();
  }
  resize() {
    const w = innerWidth,
      h = innerHeight,
      cam = this.camera;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, 2300 / Math.max(w, h)));
    this.renderer.setSize(w, h, false);
    const span = Math.max(14.22, (19 * h) / w) / this.zoom;
    cam.top = span / 2;
    cam.bottom = -cam.top;
    cam.left = (-span * 0.5 * w) / h;
    cam.right = -cam.left;
    cam.updateProjectionMatrix();
  }
  clear(obj) {
    obj.traverse((k) => {
      if (k.isInstancedMesh) k.dispose();
      if (k.geometry && !k.isSprite && !k.geometry.userData.sharedPrimitive) k.geometry.dispose();
      if (k.isSkinnedMesh && k.skeleton.boneTexture) k.skeleton.dispose();
      if (
        k.material &&
        !k.material.userData.keeper &&
        !k.material.userData.scenery &&
        ![roughMat, litMat, cleanMat, skyMat].includes(k.material)
      )
        k.material.dispose();
    });
    obj.removeFromParent();
  }
  dressHero() {
    const existing = this.actors.get('p');
    if (existing?.keeper) {
      existing.dress(this.game.p.equipped);
      return;
    }
    if (this.actors.has('p')) this.clear(this.actors.get('p').root);
    this.actors.set('p', actor(this.world, -1, this.game.hero, this.game.p.equipped));
    // A translucent outline keeps the player visible behind tall scenery.
    const outline = new T.MeshBasicMaterial({
      color: 0x67faff,
      depthFunc: T.GreaterDepth,
      depthWrite: false,
      transparent: true,
      opacity: 0.34,
      side: T.FrontSide,
    });
    const heroSurface = cleanMat.clone();
    heroSurface.stencilWrite = true;
    heroSurface.stencilRef = 1;
    heroSurface.stencilZPass = T.ReplaceStencilOp;
    outline.stencilWrite = true;
    outline.stencilRef = 1;
    outline.stencilFunc = T.NotEqualStencilFunc;
    outline.stencilZPass = T.ReplaceStencilOp;
    const parts = [];
    this.actors.get('p').root.traverse((o) => {
      if (
        o.isSkinnedMesh &&
        (o.material.userData.keeper || o.material.userData.wardrobe) &&
        o.parent.name === 'Wayfarer'
      )
        parts.push(o);
      if (o.isMesh && o.material === cleanMat) parts.push(o);
      if (o.isMesh && o.parent.parent?.userData.fabric) {
        o.material.stencilWrite = true;
        o.material.stencilRef = 1;
        o.material.stencilZPass = T.ReplaceStencilOp;
      }
    });
    for (const o of parts) {
      if (!o.isSkinnedMesh) o.material = heroSurface;
      const m = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, outline) : new T.Mesh(o.geometry, outline);
      if (o.isSkinnedMesh) {
        m.bind(o.skeleton, o.bindMatrix);
        m.frustumCulled = false;
      }
      m.renderOrder = 1;
      o.add(m);
    }
  }
  load(override) {
    if (this.world) {
      this.sun.shadow.dispose();
      this.clear(this.world);
    }
    const game = this.game,
      zone = override ?? game.zone;
    this.zone = zone;
    this.world = new T.Scene();
    this.world.background = new T.Color(zone ? 0x211912 : 0x17191a);
    this.world.fog = new T.Fog(zone ? 0x201923 : 0x202321, 41, 54);
    this.world.add(new T.HemisphereLight(zone ? 0xc9c7e8 : 0xd2dcee, 0x997957, zone ? 0.53 : 0.667));
    const sun = (this.sun = new T.DirectionalLight(zone ? 0xffb689 : 0xe8dec0, zone ? 1.14 : 1.58));
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 0.1, far: 64 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.00029;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 2;
    this.world.add(sun, sun.target);
    this.lights = Array.from({ length: 8 }, () => new T.PointLight(0xffffff, 1, 7, 2));
    this.heroLight = new T.PointLight(0xffe1b6, 9.34, 5.63, 2);
    this.rim = new T.DirectionalLight(0xacd6ff, 0.64);
    this.rim.position.set(-7, 2, 4);
    this.world.add(...this.lights, this.heroLight, this.rim);
    this.deck = makeDeck(this, zone);
    this.actors = new Map();
    this.items = new Map();
    this.fx = [];
    this.warns = new Map();
    this.dressHero();
    if (!zone) this.actors.set('lira', actor(this.world, -2));
    this.focus = V(game.p.x, 1.16, game.p.z);
    const dust = new T.BufferGeometry(),
      r = randomStream(100),
      pos = [],
      colors = [];
    for (let i = 0; i < 1460; i++) {
      pos.push(r() * 54 - 38, r() * 12 - 3, r() * 54 - 38);
      const color = rgb(r() > 0.72 ? 0xffac4b : 0xd1fcff);
      colors.push(color.r, color.g, color.b);
    }
    dust.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    dust.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const embers = [];
    for (const { g } of this.deck.fires) {
      for (let i = 0; i < 19; i++)
        embers.push(
          g.position.x + (r() - 0.5) * 0.97,
          g.position.y + r() * 2.45,
          g.position.z + (r() - 0.5) * 0.97,
        );
    }
    const sparks = new T.BufferGeometry();
    sparks.setAttribute('position', new T.Float32BufferAttribute(embers, 3));
    this.sparks = new T.Points(
      sparks,
      new T.PointsMaterial({
        size: 0.074,
        map: auraMap,
        color: 0xffb240,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    this.sparkStart = embers;
    this.world.add(this.sparks);
    this.dust = new T.Points(
      dust,
      new T.PointsMaterial({
        size: 0.146,
        map: auraMap,
        vertexColors: true,
        transparent: true,
        opacity: 0.89,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    this.world.add(this.dust);
    this.flash = new T.PointLight(0xffffff, 0, 6, 2);
    this.world.add(this.flash);
    this.stage = null;
    this.echo = null;
    this.trails = new Map();
  }
  screen(x, y, z) {
    const p = V(x, y, z).project(this.camera);
    return { x: ((p.x + 1) * innerWidth) / 2, y: ((1 - p.y) * innerHeight) / 2 };
  }
  ground(x, y) {
    this.ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, this.camera);
    const g = this.ray.ray.intersectPlane(this.plane, V());
    return { x: g.x, z: g.z };
  }
  effect(g, time, animate) {
    this.fx.push({ g, time, left: time, animate });
  }
  flashAt(o, color, intensity = 44) {
    this.flash.intensity = intensity;
    this.flash.color.set(color);
    this.flash.position.set(o.x, 1.88, o.z);
  }
  burst(obj, c, count = 18, size = 1) {
    const p = new T.BufferGeometry(),
      start = [],
      speed = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU,
        r = (0.6 + Math.random() * 3.65) * size;
      start.push(obj.x, obj.y ?? 1.06, obj.z);
      speed.push(Math.sin(a) * r, (0.6 + Math.random() * 3.91) * size, Math.cos(a) * r);
    }
    p.setAttribute('position', new T.Float32BufferAttribute(start, 3));
    const g = new T.Points(
      p,
      new T.PointsMaterial({
        size: 0.206,
        color: c,
        transparent: true,
        blending: T.AdditiveBlending,
        map: auraMap,
        depthWrite: false,
      }),
    );
    this.world.add(g);
    this.effect(g, 0.58, (g, t) => {
      const p = g.geometry.attributes.position;
      for (let j = 0; j < count; j++)
        p.setXYZ(
          j,
          start[3 * j] + speed[3 * j] * t * 0.63,
          start[3 * j + 1] + speed[3 * j + 1] * t - 3.01 * t * t,
          start[3 * j + 2] + speed[3 * j + 2] * t * 0.63,
        );
      p.needsUpdate = true;
      g.material.opacity = 1 - t * t;
    });
  }
  wave(o, color, r, duration = 0.46, inner = 0) {
    spellFront(this, o, color, r, duration, inner);
  }
  arc(from, to, color = 0xce87ff) {
    const g = group(this.world),
      s = new Sculpt(),
      a = V(from.x, from.y ?? 1.424, from.z),
      b = V(to.x, to.y ?? 1.06, to.z);
    for (let j = 0; j < 3; j++) {
      let prev = a;
      for (let i = 1; i <= 12; i++) {
        const h = a.clone().lerp(b, i / 12);
        if (i !== 12)
          h.add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.421));
        s.rod(prev.toArray(), h.toArray(), j === 0 ? 0.046 : 0.021, j === 0 ? 0xffefff : color, true);
        if (i % 4 === 2 && j === 0) {
          const twig = h
            .clone()
            .add(V(Math.random() - 0.5, 0.35 + Math.random() * 0.41, Math.random() - 0.5));
          s.rod(h.toArray(), twig.toArray(), 0.017, color, true);
          const end = twig.clone().add(V(Math.random() - 0.5, 0.181, Math.random() - 0.5));
          s.rod(twig.toArray(), end.toArray(), 0.008, 0xffefff, true);
        }
        if (i % 3 === 1) glow(g, h.x, h.y, h.z, 1.27, color, 0.78);
        prev = h;
      }
    }
    s.bake(g);
    this.effect(g, 0.215, (g, t) => {
      g.visible = t < 0.58 || (t > 0.76 && t < 0.91);
    });
  }
  feedback(event, data) {
    const game = this.game,
      p = game.p,
      c = game.cls.color;
    if (event === 'equip') this.dressHero();
    if (event === 'slash') slashTrail(this, p, data, c, game.reach);
    if (event === 'hit') {
      this.burst(data.e, data.crit ? pale : c);
      this.shake = data.crit ? 0.063 : 0.032;
    }
    if (event === 'kill') {
      const a = this.actors.get(data.id);
      if (a && !a.boss && !data.seal) {
        this.actors.delete(data.id);
        const g = a.root;
        g.traverse((o) => {
          if (o.isMesh) o.castShadow = false;
        });
        if (a.hound) this.effect(g, 0.86, (g, t) => houndKit.fall(a, t));
        else
          this.effect(g, 0.54, (g, t) => {
            const fall = 1 - (1 - t) ** 3;
            g.position.y = 0.071 - 0.73 * t * t;
            a.body.rotation.x = -fall * 1.21;
            a.body.position.y = a.height - 0.31 * fall;
            g.scale.setScalar(a.size * (1 - t * t));
          });
      }
      this.burst(data, beasts[data.type]?.color || fire, 54, 1.6);
      this.wave(data, 0xe5b877, 1.64, 0.44);
    }
    if (event === 'arc') this.arc(data.from, data.to, c);
    if (event === 'nova') {
      this.wave(p, c, 4.62, 0.61);
      shafts(this, p, 4.56, c, 72, 2.44);
      this.flashAt(p, c, 64);
      for (let j = 0; j < 12; j++)
        this.burst({ ...towards(p, (j * TAU) / 12, 3.69), y: 0.15 }, fire, 13, 0.96);
    }
    if (event === 'thunder') {
      this.flashAt(data, c, 84);
      this.wave(data, c, data.r);
      shafts(this, data, data.r, c, 47, 2.92);
      for (let k = 0; k < 3; k++) this.arc({ ...towards(data, k * 2.097, 1.47), y: 6.71 }, data, c);
      this.burst(data, c, 65, 1.43);
    }
    if (event === 'power' || event === 'vortex') {
      this.wave(event === 'power' ? p : data, c, event === 'power' ? 2 : 3.65, 0.69);
      shafts(this, event === 'power' ? p : data, event === 'power' ? 1.4 : 3.29, c, 40, 1.73);
      this.burst(p, c, 33);
    }
    if (event === 'pulse') {
      this.burst(p, c, 27);
      this.flashAt(p, c, 32);
      this.shake = 0.081;
    }
    if (event === 'dash') {
      this.burst(p, 0x8bacff);
      this.wave(p, 0x8bacff, 1.27, 0.27);
    }
    if (event === 'heal' || event === 'level' || event === 'learn') {
      this.burst(p, event === 'heal' ? 0xff3743 : pale, 49);
      this.wave(p, event === 'heal' ? 0xff5050 : pale, 2.1);
    }
    if (event === 'hurt') this.shake = 0.143;
    if (event === 'phase' || event === 'summon') {
      this.wave(data, 0xff3853, 5.16, 0.76);
      this.flashAt(data, 0xff3518, 81);
      this.shake = 0.16;
    }
    if (event === 'strike') {
      const color = data.heal ? 0x73ff93 : data.ice ? 0x6caaff : data.poison ? 0x98bb4a : 0xff4d22;
      if (data.shape === 'line') {
        const g = group(this.world, data.x, 0.145, data.z);
        g.rotation.y = data.angle;
        for (let j = -6; j <= 6; j++) glow(g, 0, 0.287, (j / 6) * data.r, 2.31, color, 1);
        this.effect(g, 0.42, (g, t) => {
          for (let c of g.children) c.material.opacity = 1 - t;
          g.position.y = 0.169 + t * 0.49;
        });
      } else this.wave(data, color, data.r, 0.33, data.inner || 0);
      this.burst({ ...data, y: 0.33 }, color, 29);
      if (data.ice) shafts(this, data, data.r, color, 71, 2.73);
      if (data.ice) this.arc({ ...data, y: 6 }, data, 0x75aaff);
    }
    if (event === 'click') this.wave(data, pale, 0.41, 0.281);
  }
  updateMarks() {
    for (const h of this.game.marks) {
      const line = h.shape === 'line',
        color = h.friendly
          ? this.game.cls.color
          : h.poison
            ? 0xb4f538
            : h.heal
              ? 0x74ffb1
              : h.ice
                ? 0x86bfff
                : 0xff3621;
      if (!this.warns.has(h.id)) {
        const g = group(this.world, h.x, 0.091, h.z);
        g.rotation.y = h.angle || 0;
        const v = new Sculpt();
        if (line) {
          for (let k of [-1, 1]) v.box(h.width * k, 0, 0, 0.028, 0.014, h.r * 2, color, 0, true);
        } else {
          v.ring(0, 0, 0, h.r, 0.05, color, true, 86);
          if (h.inner) v.ring(0, 0, 0, h.inner, 0.069, color, true, 72);
          for (let j = 0; j < 12; j++)
            v.ring(0, 0.002, 0, h.r - 0.077, 0.016, 0xffdfb1, true, 6, (j * TAU) / 12, 0.312);
        }
        v.bake(g);
        const geo = line
          ? new T.PlaneGeometry(h.width * 2, h.r * 2)
          : new T.RingGeometry(h.inner || 0, h.r, 72);
        const disk = new T.Mesh(
          geo,
          new T.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.42,
            side: T.DoubleSide,
            depthWrite: false,
          }),
        );
        disk.rotation.x = -Math.PI / 2;
        g.add(disk);
        if (h.orb || h.poison) {
          const e = this.game.enemies.find((e) => e.id === h.owner);
          const orb = glow(g, 0, 0, 0, 1.94, color, 1);
          orb.userData.start = e ? point(e) : point(h);
        }
        this.warns.set(h.id, g);
      }
      const g = this.warns.get(h.id),
        t = 1 - h.wait / h.duration;
      g.children[1].material.opacity = h.pool ? 0.34 : 0.17 + 0.43 * t;
      const orb = g.children[2];
      if (orb) {
        const u = orb.userData.start;
        orb.position.set(
          (u.x - h.x) * (1 - t),
          2 * (1 - t) + Math.sin(t * 3.14) * 1.9,
          (u.z - h.z) * (1 - t),
        );
        orb.visible = !h.pool;
      }
    }
    for (const [id, g] of this.warns)
      if (!this.game.marks.some((h) => h.id === id)) {
        this.clear(g);
        this.warns.delete(id);
      }
    for (const b of this.game.bolts) {
      if (!this.trails.has(b.id)) {
        const g = group(this.world),
          s = new Sculpt();
        s.box(0, 0, 0, 0.037, 0.038, 1.68, pale, 0, true);
        s.bake(g);
        for (let i = 0; i < 6; i++) glow(g, 0, 0, -i * 0.28, 0.67, this.game.cls.color, 0.96 - i * 0.14);
        this.trails.set(b.id, g);
      }
      const g = this.trails.get(b.id);
      g.position.set(b.x, 1.06, b.z);
      g.rotation.y = b.angle;
    }
    for (const [id, g] of this.trails)
      if (!this.game.bolts.some((b) => b.id === id)) {
        this.clear(g);
        this.trails.delete(id);
      }
  }
  ambient(focus, dt) {
    const { fires, lamps, beacons, props, bells, mist, cloths } = this.deck,
      t = this.clock;
    for (const cell of this.deck.cells)
      cell.visible =
        cell.boundingSphere.center.distanceTo(focus) < (this.stage ? 14 : 11.4) + cell.boundingSphere.radius;
    this.sun.position.copy(focus).add(V(-9, 17, -11));
    this.sun.target.position.copy(focus);
    this.heroLight.position.copy(focus).add(V(0.88, 1.79, 1.57));
    this.flash.intensity *= Math.exp(-dt * 8);
    this.dust.position.set(Math.sin(t * 0.18) * 2.75, Math.sin(t * 0.31) * 1.87, Math.sin(t * 0.092) * 2.98);
    const sparks = this.sparks.geometry.attributes.position;
    for (let i = 0; i < sparks.count; i++) {
      sparks.setY(
        i,
        this.sparkStart[i * 3 + 1] + ((t * (0.35 + 0.1 * Math.sin(i)) + i * 0.178) % 1) * 1.24 - 0.671,
      );
      sparks.setX(i, this.sparkStart[i * 3] + Math.sin(t * 2 + i) * 0.17);
    }
    sparks.needsUpdate = true;
    mist.forEach(({ m, x, z }, i) => {
      m.position.x = x + Math.sin(t * 0.141 + i) * 2.817;
      m.position.z = z + Math.cos(t * 0.171 + i) * 1.248;
    });
    for (const [i, g] of bells.entries()) g.rotation.x = Math.sin(t * 2.41 + i) * (this.stage ? 0.62 : 0.079);
    for (const [i, g] of cloths.entries()) g.rotation.x = 0.036 + 0.044 * Math.sin(t * 2 + i);
    for (const [j, { g, sprite }] of fires.entries()) {
      g.visible = dist(focus, g.position) < 19;
      if (!g.visible) continue;
      for (let i = 0; i < 3; i++) g.children[i].material.rotation = Math.sin(j + i * 1.37 + t * 6.57) * 0.28;
      g.scale.y = 0.97 + Math.sin(t * 7 + j) * 0.135 + Math.sin(t * 17 + j * 2) * 0.09;
      sprite.material.opacity = 0.54 + Math.sin(t * 9 + j) * 0.087;
    }
    lamps.sort((a, b) => dist(a, focus) - dist(b, focus));
    this.lights.forEach((l, i) => {
      const a = lamps[i];
      l.position.set(a.x, a.y, a.z);
      l.color.set(a.color);
      l.distance = a.range;
      l.intensity = a.power * (1 + 0.065 * Math.sin(t * 9 + i)) * clamp((13 - dist(a, focus)) / 3.5, 0, 1);
    });
    for (const id of ['box', 'cache', 'log1', 'log2'])
      if (props[id]) props[id].visible = !this.game.f[id] || this.stage?.id === 0;
    if (props.gateLight && this.game.beacons === 2) props.gateLight.material.color.set(teal);
    for (const [id, { g, beam, model }] of Object.entries(beacons)) {
      g.rotation.y = t * 0.79;
      g.position.y = 1.964 + 0.121 * Math.sin(t * 2.25);
      if (this.game.f[id] && !beam.visible) {
        const gem = model.children[0];
        gem.material = litMat.clone();
        gem.material.vertexColors = false;
        gem.material.color.set(teal);
        g.children[1].material.color.set(teal);
        beam.visible = true;
      }
    }
    for (const fx of this.fx) {
      fx.left -= dt;
      if (fx.left <= 0) this.clear(fx.g);
      else fx.animate(fx.g, 1 - fx.left / fx.time);
    }
    this.fx = this.fx.filter((f) => f.left > 0);
  }
  render(dt) {
    this.clock += dt;
    const game = this.game,
      p = game.p,
      t = this.clock;
    if (this.stage) {
      this.stage.frame(dt);
      return;
    }
    const cam = this.camera;
    this.shake = Math.max(0, this.shake - dt * 0.739);
    const F = this.focus;
    F.lerp(V(p.x, 1.08, p.z), 1 - Math.exp(-dt * 12));
    cam.position.copy(F).add(V(23, 23, 23).normalize().multiplyScalar(40));
    cam.lookAt(F);
    cam.position.x += (Math.random() - 0.5) * this.shake;
    cam.updateMatrixWorld();
    this.ambient(F, dt);
    const hero = this.actors.get('p');
    poseActor(
      hero,
      {
        ...p,
        moving: game.moving,
        wind: game.swing,
        combo: game.combo,
        duration: game.cls.attack * 0.93,
        cast: game.cast,
        dash: game.dash,
      },
      dt,
      t,
    );
    if (!game.zone)
      poseActor(this.actors.get('lira'), { ...entities[0], angle: bearing(entities[0], p) }, dt, t);
    if (game.dash > 0 && t > (this.lastTrail || 0)) {
      this.lastTrail = t + 0.031;
      this.burst({ ...p, y: 0.517 }, game.cls.color, 13, 0.47);
    }
    if ((game.power > 0 || game.shield > 0) && !hero.aura) {
      const s = new Sculpt();
      for (let j = 0; j < 4; j++) s.ring(0, 0.097, 0, 1.08, 0.038, game.cls.color, true, 32, j * 1.57, 1.24);
      hero.aura = s.bake(hero.root);
      glow(hero.aura, 0, 1, 0, 3, game.cls.color, 0.39);
    }
    if (hero.aura) {
      hero.aura.visible = game.power > 0 || game.shield > 0;
      hero.aura.rotation.y = t * 2.87;
    }
    for (const [key, a] of this.actors)
      if (key.startsWith('e') || key.startsWith('seal')) a.root.visible = false;
    for (const e of game.enemies) {
      if (dist(e, p) > 15) continue;
      if (!this.actors.has(e.id)) this.actors.set(e.id, actor(this.world, e.type));
      const a = this.actors.get(e.id);
      a.root.visible = true;
      poseActor(a, e, dt, t);
    }
    if (this.echo) {
      const a = this.echo;
      a.life -= dt;
      poseActor(a, { ...a.point, angle: bearing(a.point, p) }, dt, t);
      a.root.scale.setScalar(Math.max(0.001, Math.min(1, (5.9 - a.life) * 3.7, a.life * 2.6)) * 0.93);
      if (a.life <= 0) {
        this.clear(a.root);
        this.echo = null;
      }
    }
    this.updateMarks();
    for (const d of game.loot)
      if (!this.items.has(d.id)) {
        const color = rarities[relics[d.item].rank][1],
          g = group(this.world, d.x, 0.16, d.z),
          s = new Sculpt();
        s.gem(0, 0.36, 0, 0.101, 0.238, 0.102, color, 0, true);
        s.ring(0, 0, 0, 0.394, 0.019, color, true);
        s.bake(g);
        const beam = glow(g, 0, 1.058, 0, 0.82, color, 0.964);
        beam.scale.set(0.28, 4.16, 1);
        glow(g, 0, 0.369, 0, 2.12, color, 0.829);
        this.items.set(d.id, g);
      }
    for (const [id, g] of this.items)
      if (!game.loot.some((d) => d.id === id)) {
        this.clear(g);
        this.items.delete(id);
      }
    this.paint(this.world, cam);
  }
  mentor() {
    if (this.echo || this.stage || (!this.game.zone && dist(entities[0], this.game.p) < 6.3)) return;
    const p = this.game.p,
      pos = [-0.58, 2.11, -2.36, 0.79]
        .map((a) => towards(p, a, 2.72))
        .find((v) => clearDeck(this.zone, v.x, v.z));
    if (!pos) return;
    this.echo = actor(this.world, -2);
    this.echo.point = pos;
    this.echo.life = 5.9;
    this.burst(pos, teal, 28);
  }
}
function poseActor(a, o, dt, t) {
  const { player, boss, family, guide } = a,
    runTarget = o.moving ? (o.walking ? 0.43 : 1) : 0;
  a.run += (runTarget - a.run) * (1 - Math.exp(-dt * 13));
  const speed = o.walking ? 6.27 : player ? 10.85 : family === 0 ? 10.4 : boss ? 3.7 : 6.7;
  a.pace += dt * speed * (0.21 + 0.79 * a.run);
  const yaw = o.angle || 0;
  if (!a.placed || dt === 0) {
    a.root.rotation.y = yaw;
    a.root.position.set(o.x, 0.071, o.z);
    a.placed = true;
  }
  const diff = yaw - a.root.rotation.y;
  a.root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * (o.wind ? 29 : 17)));
  a.root.position.lerp(V(o.x, 0.071, o.z), 1 - Math.exp(-dt * (o.dash > 0 ? 42 : 27)));
  if (a.hound) {
    houndKit.advance(a, o, dt);
    return;
  }
  if (a.keeper) {
    keeperKit.advance(a, o, dt);
    return;
  }
  if (a.type === 13) {
    a.body.rotation.y = t * 1.772;
    return;
  }
  const q = a.pace,
    run = a.run,
    stride = Math.sin(q) * run,
    hover = family === 2 || family === 3 || guide;
  const progress = o.wind > 0 ? clamp(1 - o.wind / o.duration, 0, 1) : 0;
  const strike = player
    ? Math.sin(Math.PI * Math.min(1, progress * 1.29))
    : Math.sin(((o.strike || 0) * Math.PI) / 0.36);
  const windTarget = player ? 0 : Math.sin(progress * 1.73);
  a.draw = (a.draw || 0) + (windTarget - (a.draw || 0)) * (1 - Math.exp(-dt * 21));
  const wind = a.draw;
  const toll = boss && o.attack === 'toll' ? wind : 0,
    cross = boss && o.attack === 'cross' ? wind : 0,
    chant = boss && o.attack === 'choir' ? wind : 0;
  const cast = o.cast > 0 ? Math.sin((o.cast / 0.42) * Math.PI) : 0;
  const jump = Math.sin((o.air || 0) * Math.PI),
    dash = clamp((o.dash || 0) / 0.215, 0, 1);
  a.body.position.y =
    a.height +
    (hover ? 0.132 + 0.09 * Math.sin(t * 3.1) : 0.019 * Math.sin(t * 3) + 0.045 * run * Math.cos(2 * q)) +
    jump * 1.26 +
    chant * 0.34 -
    dash * 0.18 +
    wind * (boss ? 0.253 : 0.047);
  a.body.rotation.x =
    run * 0.112 + dash * 0.88 + strike * 0.239 - wind * 0.18 - (o.flash || 0) * 1.31 + (o.bow || 0);
  a.body.rotation.z = Math.sin(q + 0.3) * 0.038 * run + (o.flash || 0) * 0.44;
  a.body.rotation.y = -cross * 0.916 - stride * 0.123 + strike * (a.hero === 1 ? 0.14 : 0.65) - wind * 0.33;
  a.head.rotation.y = Math.sin(t * 1.29) * 0.091 - a.body.rotation.y * 0.41;
  a.head.rotation.x =
    -0.061 +
    0.057 * Math.cos(t * 1.678) +
    strike * 0.26 -
    (o.attack === 'howl' ? wind * 0.67 : 0) -
    chant * 0.45;
  if (a.wisps) a.wisps.rotation.y = t * 1.68 + wind * 2.5;
  if (a.tail) a.tail.rotation.y = 0.31 * Math.sin(q * 1.4);
  for (const [i, { leg, shin }] of a.legs.entries()) {
    const u = q + (i === 0 || i === 3 ? 0 : Math.PI),
      lift = Math.max(0, Math.sin(u));
    leg.rotation.x = run * (0.52 * Math.cos(u) - lift * 0.36) + (i % 2 ? 1 : -1) * (0.09 + dash * 0.54);
    shin.rotation.x = lift * run * 0.93 + 0.083 + dash * 0.43;
    leg.rotation.z = i % 2 ? 0.079 : -0.079;
  }
  if (a.cape) {
    a.cape.rotation.x = 0.028 + run * 0.51 + Math.sin(t * 4.53) * 0.067 + dash * 0.52;
    a.cape.rotation.y = -a.body.rotation.y * 0.481 + Math.sin(t * 2.63) * 0.111;
  }
  for (const [i, w] of a.wings.entries()) {
    w.rotation.y =
      (i === 0 ? 1 : -1) * (0.29 + Math.sin(t * (boss ? 2.11 : 5.42)) * (boss ? 0.17 : 0.526) + wind * 0.43);
    w.rotation.z =
      (i === 0 ? -1 : 1) *
      (0.11 + wind * 0.365 + chant * 0.77 - cross * 0.51 + Math.sin(t * 2.8) * 0.089 - strike * 0.321);
  }
  for (const { upper, elbow, hand, k } of a.arms) {
    const reach = k === 1 ? 1 : 0.49,
      bow = player && a.hero === 1 && a.weapon;
    upper.rotation.x =
      -0.131 +
      Math.cos(q) * run * 0.54 * k -
      reach * (strike * 1.12 + wind * 1.65 + cast * 1.243) -
      toll * 0.86 +
      cross * 0.85 -
      (bow ? 0.429 : 0) -
      (o.gesture || 0);
    upper.rotation.z =
      k *
      (0.181 +
        0.028 * Math.sin(t * 2.87) +
        wind * 0.431 +
        cross * 1.12 +
        chant * 0.97 +
        cast * 0.48 +
        (o.gesture || 0) * 0.21);
    upper.rotation.y = -k * (0.068 + (bow ? 0.31 : 0.21) * strike);
    elbow.rotation.x =
      -0.37 - 0.19 * run - (k === 1 && a.weapon ? 0.316 : 0) - strike * (k < 0 && bow ? 1.16 : 0.12);
    hand.rotation.x = -elbow.rotation.x - upper.rotation.x;
    hand.rotation.z = -upper.rotation.z;
  }
  if (player && a.hero === 1 && a.weapon) {
    // Hold the bow in the right hand and draw with the left.
    const draw = progress > 0 ? Math.sin(Math.PI * clamp(progress * 1.21, 0, 1)) : 0;
    const aim = Math.min(1, draw + cast);
    a.body.rotation.y -= 0.67 * aim;
    for (const { upper, elbow, k } of a.arms) {
      upper.rotation.y += aim * (k === 1 ? 0.46 : 1.02);
      upper.rotation.x += ((k === 1 ? -1.38 : -1.23) - upper.rotation.x) * aim;
      elbow.rotation.x += ((k === 1 ? -0.13 : -1.92) - elbow.rotation.x) * aim;
    }
  }
  if (a.weapon) {
    const pole = guide || family === 2 || boss || a.type === 5 || (player && a.hero === 2);
    a.weapon.rotation.set(
      pole
        ? 0.067 + strike * 0.96 - wind * 0.48
        : player && a.hero === 1
          ? 0.04
          : 1.19 + strike * 0.39 - wind * 1.23,
      pole ? 0.15 : 1.02 - strike * 1.996,
      boss ? -0.522 + wind * 0.53 : pole ? -0.061 : -0.187,
    );
  }
}
