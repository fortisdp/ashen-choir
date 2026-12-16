'use strict';
const films = [
  [
    'Мост изгнанников',
    'Пролог',
    [
      ['Лира', 'В тот вечер солнце погасло. А колокол Веспера прочёл моё имя.'],
      ['Странник', 'За перевалом я потерял всё. Остался только голос, который звал меня через мост.'],
      ['Лира', 'Ты слышишь меня? Иди к огню. Если прозвучит третий звон, мы останемся здесь навеки.'],
    ],
  ],
  [
    'Клятва регента',
    'Акт I',
    [
      ['Лира', 'Два огня сошлись, как сказано в книге. Смотри, печать отступает!'],
      ['Малх', 'Я сорвал языки у колоколов. Я затворил эти двери. И всё ради того, чтобы вы жили.'],
      ['Малх', 'Кто научил тебя разжигать алтари? Последняя певчая умерла сто лет назад.'],
    ],
  ],
  [
    'Тринадцатый голос',
    'Акт I',
    [
      ['Малх', 'У каждого из них было имя. Теперь их голоса твои… Храни их лучше меня.'],
      ['Лира', 'Это я велела Малху замуровать нас. Мы хотели удержать ночь внутри колокола.'],
      ['Лира', 'Слушай. За чёрным солнцем отвечает другой хор. И он знает твоё имя.'],
    ],
  ],
];
const ease = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const blend = (a, b, t) => a + (b - a) * ease(t);
class Sequence {
  constructor(view, id, review) {
    this.view = view;
    this.id = id;
    this.time = 0;
    this.review = review;
    this.beat = -1;
    this.duration = [18, 17.4, 19.2][id];
    const zone = id === 2 ? 1 : 0;
    if (view.zone !== zone) view.load(zone);
    this.stage = group(view.world);
    this.cam = new T.PerspectiveCamera(46, innerWidth / innerHeight, 0.06, 88);
    for (const a of view.actors.values()) a.root.visible = false;
    for (const g of [...view.items.values(), ...view.warns.values(), ...view.trails.values()])
      g.visible = false;
    for (const fx of view.fx) view.clear(fx.g);
    view.fx = [];
    if (view.echo) view.echo.root.visible = false;
    this.hero = actor(this.stage, -1, game.hero, id === 0 ? [] : game.p.equipped);
    this.lira = actor(this.stage, -2);
    if (id) this.king = actor(this.stage, 12);
    this.center = [V(10.5, 1.35, 0), V(-23.7, 1.8, -23.7), V(-14.5, 1.8, -14.5)][id];
    this.bell = createBell(this.stage, 0, 0, 0, id === 2 ? 1.98 : 1.47);
    this.bell.visible = id !== 0;
    const center = this.center;
    this.souls = Array.from({ length: 26 }, (_, i) => {
      const w = group(this.stage);
      const s = new Sculpt();
      s.oval(0, 0, 0, 0.059, 0.149, 0.057, i % 3 ? 0xffcf82 : teal, 0, true, 8);
      strip(
        s,
        [
          [0, 0, 0],
          [-0.082, -0.136, 0.141],
          [0.041, -0.395, 0.163],
        ],
        0.054,
        i % 3 ? pale : teal,
        0.003,
        true,
      );
      s.bake(w);
      glow(w, 0, 0, 0, 1.65, i % 3 ? fire : teal, 0.94);
      return w;
    });
    this.light = new T.PointLight(id === 1 ? 0xff7732 : 0x75c9f7, 14, 8);
    this.stage.add(this.light);
    this.light.position.copy(center);
    this.back = view.world.background;
    this.storm = group(this.stage);
    for (let i = 0; i < 3; i++) {
      const s = new Sculpt();
      s.ring(0, 0, 0, 1.12 + i * 0.171, 0.018, 0xffc270, true, 105, 0, TAU, Math.PI / 2);
      for (let n = 0; n < 24; n++) {
        const a = (n * TAU) / 24,
          r = 1.21 + 0.17 * i;
        s.box(r * Math.cos(a), r * Math.sin(a), 0, n % 3 ? 0.073 : 0.18, 0.022, 0.029, pale, [0, 0, a], true);
      }
      s.bake(this.storm);
    }
    this.storm.position.copy(center).add(V(-0.7, 0.53, -0.7));
    this.storm.rotation.y = 0.786;
    this.sky = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({ map: textureBank.sky, depthWrite: false, fog: false }),
    );
    this.sky.position.z = -63;
    this.cam.add(this.sky);
    this.stage.add(this.cam);
    this.sky.renderOrder = -500;
    view.stage = this;
    this.next = 0;
    this.marks = 0;
  }
  frame(dt) {
    const view = this.view,
      t = (this.time += dt),
      id = this.id,
      cam = this.cam,
      l = this.duration / 3,
      u = t / l,
      n = Math.min(2, Math.floor(u)),
      v = u - n;
    cam.aspect = innerWidth / innerHeight;
    cam.fov = clamp(44 / Math.min(1, cam.aspect / 1.45), 43, 66);
    cam.updateProjectionMatrix();
    const sh = 63 * Math.tan((cam.fov * Math.PI) / 360);
    this.sky.scale.set(Math.max(sh * cam.aspect, sh * 1.78), Math.max(sh, (sh * cam.aspect) / 1.78), 1);
    this.sky.visible = id !== 2;
    view.world.fog.near = id === 0 ? 9 : 12;
    view.world.fog.far = 40;
    const center = this.center;
    if (n !== this.beat) {
      this.beat = n;
      const [who, line] = films[id][2][n];
      updateText('#speaker', who === 'Странник' ? game.cls.name : who);
      updateText(
        '#dialogue',
        id === 0 && n === 1 && game.hero === 1 ? line.replace('потерял', 'потеряла') : line,
      );
      audio.play('bell');
      view.flashAt(center, id === 1 ? fire : teal, 39);
    }
    $('#reel').style.width = (100 * t) / this.duration + '%';
    $('#curtain').style.opacity = Math.max(
      0,
      1 - t * 1.92,
      1 - (this.duration - t) * 1.72,
      n > 0 ? 1 - v * 14 : 0,
    );
    const shot = (from, to, at, end) => {
      cam.position.lerpVectors(V(...from), V(...to), v);
      cam.lookAt(V(...at).lerp(V(...end), v));
    };
    let anchor = center;
    if (id === 0) {
      const x = 16.78 - 4.78 * Math.min(1, t / 8.7);
      poseActor(
        this.hero,
        {
          x,
          z: 0.13,
          angle: t < 8.7 ? -1.571 : blend(-1.57, -1.93, (t - 8.7) * 0.5),
          moving: t < 8.7,
          walking: true,
        },
        dt,
        view.clock,
      );
      const rise = ease((t - 9) / 3.5);
      this.lira.root.visible = rise > 0.003;
      this.lira.root.scale.setScalar(Math.max(0.001, rise));
      poseActor(
        this.lira,
        { x: 9.04, z: -0.71, angle: 1.32, gesture: 0.49 * Math.sin(v * 3.14) ** 2 },
        dt,
        view.clock,
      );
      anchor = V(x - 1, 0.98, 0.07);
      this.light.position.set(9.6, 1.86, -1.13);
      this.light.intensity = rise * 19;
      if (n === 0) shot([20, 2.48, 2.1], [17.72, 1.97, 0.93], [7.94, 2.06, -0.3], [9, 1.82, -0.11]);
      if (n === 1) shot([10.74, 1.39, 4.24], [8.8, 1.53, 2.44], [13.17, 1.15, 0], [11.61, 1.25, 0.13]);
      if (n === 2) shot([13.71, 1.95, 1.431], [15.48, 4.75, 5.86], [9.64, 1.36, -0.49], [10.95, 1.29, -0.37]);
      this.storm.visible = false;
    } else if (id === 1) {
      // Keep the actors behind the close-up camera out of its frustum.
      this.hero.root.visible = this.lira.root.visible = n !== 1;
      const rise = ease((t - 2.9) / 3.4);
      this.king.root.scale.setScalar(Math.max(0.001, rise) * 1.56);
      poseActor(
        this.king,
        { x: -23.87, z: -23.87, angle: 0.81, gesture: 0.53 + 0.34 * Math.sin(t * 0.72) },
        dt,
        view.clock,
      );
      poseActor(this.lira, { x: -21.83, z: -19.722, angle: -2.61, gesture: 0.43 }, dt, view.clock);
      poseActor(this.hero, { x: -19.95, z: -21.35, angle: -2.58 }, dt, view.clock);
      this.bell.position.set(-24.72, 5.34, -24.72);
      this.bell.rotation.x = Math.sin(t * 2.47) * 0.73;
      this.storm.scale.setScalar(1.8 * rise + 0.01);
      this.light.intensity = 5 + rise * 10;
      this.light.position.set(-22.74, 2.56, -22.8);
      if (n === 0)
        shot([-16.82, 4.3, -16.42], [-18.81, 2.65, -17.96], [-22, 1.74, -22], [-23.8, 2.23, -23.8]);
      if (n === 1)
        shot([-19.58, 1.93, -21.05], [-21.63, 2.32, -19.85], [-23.86, 2.68, -23.86], [-23.95, 2.68, -23.86]);
      if (n === 2)
        shot([-18.6, 2.63, -19.96], [-17.86, 5.03, -17.72], [-22.87, 2.17, -22.13], [-22.81, 2.42, -22.81]);
    } else {
      this.hero.root.visible = n === 2;
      const fade = 1 - ease((t - 2.57) / 3.4);
      poseActor(this.king, { x: -14, z: -14, angle: 0.86, bow: 1.14 * ease(t / 4.1) }, dt, view.clock);
      this.king.root.scale.setScalar(1.67 * fade + 0.001);
      this.king.root.visible = fade > 0.01;
      poseActor(this.hero, { x: -11.83, z: -12.07, angle: -2.37 }, dt, view.clock);
      const rise = ease((t - 4.16) / 2.51);
      poseActor(
        this.lira,
        { x: -14.07, z: -13.67, angle: 0.729, gesture: 0.92 * Math.sin(v * Math.PI) },
        dt,
        view.clock,
      );
      this.lira.root.scale.setScalar(rise + 0.001);
      this.bell.position.set(-15.27, 4.73 + ease((t - 11) / 7) * 4, -15.02);
      this.bell.rotation.z = Math.sin(t * 2.54) * 0.72;
      this.storm.scale.setScalar(0.05 + rise * 1.5 + ease((t - 13) / 5) * 2.3);
      this.light.intensity = 9 - 3 * rise;
      this.light.position.set(-13.81, 2.43, -13.13);
      if (n === 0) shot([-10.4, 1.7, -13.31], [-10.06, 3.82, -11.36], [-14, 2.19, -14], [-14, 1.68, -14]);
      if (n === 1)
        shot([-11.61, 1.91, -10.8], [-10.59, 1.61, -12.24], [-14.05, 1.46, -13.7], [-14.01, 1.42, -13.71]);
      if (n === 2) shot([-10.2, 3.47, -9.15], [-6.72, 9.92, -5.84], [-14.18, 2.02, -14.03], [-14, 2.47, -14]);
    }
    this.storm.children.forEach((g, i) => {
      g.rotation.z = t * (i % 2 ? 0.47 : -0.39);
      g.rotation.x = 0.46 * Math.sin(t + i * 1.12);
    });
    for (const [i, g] of this.souls.entries()) {
      const a = i * 2.419 + t * (0.34 + (i % 3) * 0.42),
        d = (i % 5) * 0.34 + 0.58;
      const b = id === 0 ? ease((t - 8.37) / 3) : id === 1 ? ease(t / 3) : ease((t - 2.79) / 3);
      g.visible = b > 0.01;
      g.position.set(
        (id === 0 ? 9 : center.x) + Math.cos(a) * d * b,
        0.25 + ((i * 0.37 + t * 0.49) % 4.63) * b,
        (id === 0 ? -0.714 : center.z) + Math.sin(a) * d * b,
      );
      g.scale.setScalar(b * (id === 0 ? 0.55 : 1));
      g.rotation.z = Math.sin(t + i) * 0.58;
    }
    view.ambient(anchor, dt);
    view.paint(view.world, cam);
    if (t >= this.duration) finishMovie();
  }
}
function movie(id, review = false) {
  clearInput();
  modal = 'film';
  $('#overlay').hidden = true;
  $('#cinema').hidden = false;
  document.body.classList.add('playingFilm');
  $('#tooltip').style.display = 'none';
  updateText('#filmTitle', films[id][1] + '   /   ' + films[id][0]);
  if (!game.s.films.includes(id)) game.s.films.push(id);
  new Sequence(view, id, review);
  save();
}
function finishMovie() {
  if (!view.stage) return;
  const { id, review, stage } = view.stage;
  view.clear(stage);
  view.stage = null;
  $('#cinema').hidden = true;
  document.body.classList.remove('playingFilm');
  modal = '';
  if (view.zone !== game.zone) view.load();
  else {
    view.world.fog.near = 41;
    view.world.fog.far = 54;
    for (const a of view.actors.values()) a.root.visible = true;
    for (const g of [...view.items.values(), ...view.warns.values(), ...view.trails.values()])
      g.visible = true;
    if (view.echo) view.echo.root.visible = true;
    view.focus.set(game.p.x, 1.08, game.p.z);
  }
  clearInput();
  view.render(0);
  lastMap = -1;
  updateUI();
  if (review) openPanel('journal');
  else if (id === 0) game.teach('walk');
  else if (id === 1) notice('Печать снята  ·  Путь к крипте открыт');
  else notice('Малх повержен  ·  Осмотрите Сердце хора');
  save();
}
