'use strict';
const T = THREE;
const $ = (q) => document.querySelector(q);
const $$ = (q) => Array.from(document.querySelectorAll(q));
const clamp = (n, l, h) => Math.max(l, Math.min(n, h));
Object.assign(paths, {
  staff:
    'M11 55L33 29M17 50L10 43M26 33L32 38M31 12L38 20 46 22 53 14M31 12L29 23 34 30 43 31 53 14M39 12L46 5 48 12 43 17Z',
  bowArc: 'M6 10Q36 6 52 51L6 10ZM10 49L51 9M37 10L52 8 49 22',
  paw: 'M17 16L21 4 27 16 24 22 19 21Z M33 16L39 4 44 16 41 22 36 21Z M4 26L6 15 16 26 14 32 8 32Z M44 26L54 15 56 26 52 32 46 32Z M30 27Q36 26 40 34L49 45 46 54 30 49 14 54 11 45 20 34Q25 26 30 27Z',
  rotate: 'M43 17Q56 21 56 30C56 47 7 48 4 31Q2 15 35 16L27 8M35 16L26 23M30 30V54',
  reset: 'M14 17A22 22 0 1 1 9 36 M14 5V18H1M30 18V42M18 30H42',
  play: 'M14 6L52 30 14 54Z',
  pause: 'M16 9H22V50H16ZM38 9H44V50H38Z',
});
const names = [
  'Стойка',
  'Шаг',
  'Бег',
  'Рассечение',
  'Обратный удар',
  'Приговор',
  'Призыв света',
  'Рывок',
  'Удар рукой',
];
const gaitNames = ['Стойка', 'Крадущийся шаг', 'Рысь', 'Укус', 'Прыжок', 'Стылый вой', 'Ранение', 'Падение'];
const titles = ['Храмовник', 'Следопытка', 'Чернокнижник', 'Сестра Лира'];
const roles = [
  names,
  ['Стойка', 'Шаг', 'Бег', 'Выстрел', 'Веер терний', 'Рывок', 'Удар рукой'],
  ['Стойка', 'Шаг', 'Бег', 'Разряд', 'Раскол', 'Рывок', 'Удар рукой'],
  ['Стойка', 'Шаг', 'Приветствие'],
];
let role = 0;
const skins = ['Пепельный пёс', 'Терновый волк', 'Лунный вожак'];
const notes = [
  'Прижимает уши перед укусом. Отступи, пока он пригнулся.',
  'Перед прыжком подбирает лапы. Уходи в сторону, чтобы избежать кровотечения.',
  'Чередует бросок и стылый вой. Когда закинет голову, шагни внутрь ледяного кольца.',
];
let pack = false,
  rank = 0;
const slotNames = ['Глас рассвета', 'Панцирь регента', 'Терновый нимб', 'Линза затмения'];
const sets = [
  [null, null, null, null],
  [0, 1, null, null],
  [11, 10, 13, 14],
];
let avatar,
  gear = [...sets[2]],
  active = 0,
  phase = 0,
  speed = 1,
  moving = true;
let angle = -0.31,
  orbit = -0.31,
  tilt = 0.128,
  targetTilt = 0.128,
  zoom = 1,
  desiredZoom = 1,
  spin = false,
  drag = null;
let transition = 0,
  prevTake = 0,
  prevPos = 0,
  audioOn = false,
  context,
  muter;
function sound() {
  if (!context) {
    context = new AudioContext();
    muter = context.createGain();
    muter.connect(context.destination);
    foley.attach(context, muter);
  }
  if (context.state === 'suspended') context.resume();
  audioOn = !audioOn;
  muter.gain.setTargetAtTime(audioOn ? 0.44 : 0, context.currentTime, 0.013);
  $('#audio').setAttribute('aria-pressed', audioOn);
  $('#audio').innerHTML = icon(audioOn ? 'sound' : 'mute') + '<span>Звук</span>';
  if (audioOn) foley.effect('equip');
}
function label() {
  $('#description').textContent = 'Снаряжено  ·  ' + gear.filter((n) => n != null).length + ' / 4';
}
function dress() {
  avatar.dress(gear);
  $$('#items button').forEach((b, i) => {
    b.setAttribute('aria-pressed', gear[i] != null);
    b.title =
      (gear[i] != null ? 'Снять · ' : 'Надеть · ') +
      (i === 0 && role
        ? role === 1
          ? 'Лук'
          : 'Посох'
        : i === 0 && gear[0] === 0
          ? 'Старый меч'
          : slotNames[i]);
    b.setAttribute('aria-label', b.title);
  });
  $$('.looks button').forEach((b, i) =>
    b.setAttribute(
      'aria-pressed',
      sets[i].every((x, j) => gear[j] === x),
    ),
  );
  label();
  if (audioOn) foley.effect('equip');
}
function setPlay(value) {
  moving = value;
  $('#play').innerHTML = icon(moving ? 'pause' : 'play');
  $('#play').setAttribute('aria-label', moving ? 'Пауза' : 'Продолжить');
}
function select(i) {
  if (i < 0 || i >= (pack ? gaitNames : roles[role]).length) return;
  if (!pack && i === (role ? 6 : 8) && gear[0] != null) {
    gear[0] = null;
    dress();
  }
  if (!pack && i >= 3 && i <= (role ? 4 : 5) && gear[0] == null) {
    gear[0] = 0;
    dress();
  }
  prevTake = active;
  prevPos = phase;
  transition = i !== active ? 0.115 : 0;
  active = i;
  phase = 0;
  setPlay(true);
  $$('#takes button').forEach((b, j) => b.setAttribute('aria-pressed', j === i));
}
function setSpin(v) {
  spin = v;
  $('#spin').setAttribute('aria-pressed', v);
}
function reset() {
  angle = angle % (Math.PI * 2);
  if (angle > Math.PI) angle -= Math.PI * 2;
  if (angle < -Math.PI) angle += Math.PI * 2;
  orbit = pack ? -0.98 : -0.31;
  targetTilt = 0.128;
  desiredZoom = 1;
  setSpin(false);
}
function controls(canvas, scene) {
  const characters = [avatar, ...[1, 2, 3].map((i) => keeperKit.create(gear, i))],
    models = skins.map((_, i) => houndKit.create(i));
  function chooseModel(index) {
    rank = index;
    scene.remove(avatar.root);
    avatar = pack ? models[rank] : characters[role];
    scene.add(avatar.root);
    const name = pack ? skins[rank] : titles[role];
    canvas.setAttribute('aria-label', name + '. Потяните мышью для поворота.');
    document.title = name + ' · Мастерская Веспера';
    if (!pack) {
      if (role === 3) {
        $('#infoLabel').textContent = 'Наставница';
        $('#description').textContent =
          'Последняя певчая Веспера встречает путников у огней моста. В золотой маске скрыта печать её обета.';
        return;
      }
      dress();
      return;
    }
    $$('.looks button').forEach((b, i) => b.setAttribute('aria-pressed', rank === i));
    $('#description').textContent = notes[rank];
    $('#infoLabel').textContent = ['Укус', 'Бросок', 'Стылый вой'][rank];
  }
  function gallery() {
    const button = $('#pack');
    button.title = pack ? 'К героям' : 'Гончие';
    button.setAttribute('aria-label', button.title);
    button.innerHTML = icon(pack ? 'helm' : 'paw') + '<span>' + button.title + '</span>';
    $('.left small').textContent = pack ? 'Звери Веспера' : 'Орден чёрного солнца';
    $('h1').textContent = pack ? 'Гончие' : titles[role];
    $('h1').style.fontSize = role === 2 && !pack ? 'clamp(20px,2.69vw,45px)' : '';
    $('.looks').hidden = $('#lookLabel').hidden = !pack && role === 3;
    $('#lookLabel').textContent = pack ? 'Разновидность' : 'Облик';
    $('#infoLabel').textContent = 'Снаряжение';
    $('#items').hidden = pack || role === 3;
    $$('#items button')[0].innerHTML = icon(['sword', 'bowArc', 'staff', 'staff'][role]);
    document.body.classList.toggle('pack', pack);
    $$('.looks button').forEach(
      (b, i) => (b.innerHTML = '<span></span>' + (pack ? skins : ['Изгнанник', 'Дозорный', 'Регент'])[i]),
    );
    $('#takes').innerHTML = (pack ? gaitNames : roles[role])
      .map((s, i) => '<button><b>0' + (i + 1) + '</b>' + s + '</button>')
      .join('');
    $$('#takes button').forEach((b, i) => (b.onclick = () => select(i)));
    chooseModel(rank);
    active = 0;
    select(0);
    reset();
  }
  $('#role').onchange = (e) => {
    role = Number(e.target.value);
    pack = false;
    gallery();
  };
  $('#pack').onclick = () => {
    pack = !pack;
    gallery();
  };
  $('#sigil').innerHTML = crest;
  for (const [id, key, fn] of [
    ['audio', 'mute', sound],
    ['spin', 'rotate', () => setSpin(!spin)],
    ['reset', 'reset', reset],
  ]) {
    const b = $('#' + id);
    b.title = b.getAttribute('aria-label');
    b.innerHTML = icon(key) + '<span>' + b.title + '</span>';
    b.onclick = fn;
  }
  $('#items').innerHTML = ['sword', 'armor', 'helm', 'star']
    .map((k) => '<button>' + icon(k) + '</button>')
    .join('');
  $$('#items button').forEach((b, i) => {
    b.onclick = () => {
      gear[i] = gear[i] == null ? sets[2][i] : null;
      dress();
      if (i === 0 && gear[0] != null && active === (role ? 6 : 8)) select(0);
    };
    b.onmouseenter = () => ($('#description').textContent = b.title);
    b.onmouseleave = label;
  });
  $$('.looks button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (pack) {
          chooseModel(i);
          return;
        }
        gear = [...sets[i]];
        dress();
        if ((active === (role ? 6 : 8) && i) || (i === 0 && active >= 3 && active <= (role ? 4 : 5)))
          select(0);
      }),
  );
  $('#play').onclick = () => setPlay(!moving);
  $('#speed').onclick = (e) => {
    speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1;
    e.currentTarget.textContent = String(speed).replace('.', ',') + '×';
  };
  $('#time').oninput = (e) => {
    setPlay(false);
    transition = 0;
    phase = +e.target.value / 1000;
  };
  document.onkeydown = (e) => {
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.code === 'Space') {
      e.preventDefault();
      setPlay(!moving);
    }
    if (e.code === 'Escape') reset();
    if (/^Digit[1-9]$/.test(e.code)) select(+e.code.at(-1) - 1);
  };
  canvas.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
    setSpin(false);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    orbit += (e.clientX - drag[0]) * 0.011;
    targetTilt = clamp(targetTilt + (e.clientY - drag[1]) * 0.006, -0.168, 0.927);
    drag = [e.clientX, e.clientY];
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.ondblclick = reset;
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      desiredZoom = clamp(desiredZoom * Math.exp(-e.deltaY * 0.0011), 0.72, 2.52);
    },
    { passive: false },
  );
  gallery();
}
function soundAt(a, b) {
  if (!audioOn) return;
  const at = (f) => a <= f && b > f,
    weight = gear[1] != null;
  if (pack) {
    if (at(0.041) && active >= 3 && active <= 5) foley.effect('hound', ['bite', 'leap', 'howl'][active - 3]);
    if (at(0.78) && (active === 3 || active === 4))
      foley.effect('strike', { source: { type: rank, attack: active === 3 ? 'bite' : 'leap' } });
    if (at(0.42) && active === 7) foley.effect('kill', { type: rank });
    if (at(0.11) && active === 6) foley.effect('hit', { e: { type: rank } });
    if ((active === 1 || active === 2) && (at(0.31) || at(0.81))) foley.step(false, active === 2, at(0.31));
    return;
  }
  if (active === 1 || active === 2) {
    const foot = active === 1 ? 0.23 : 0.345;
    if (at(foot) || at(0.5 + foot)) foley.step(weight, active === 2, at(foot));
  }
  if (role) {
    if ((active === 3 || active === 4 || active === 6) && at(0.12))
      foley.effect('swing', 0, role, gear[0] != null);
    if (role === 2 && active === 4 && at(0.424)) foley.effect('thunder');
    if (active === 5 && at(0.062)) foley.effect('dash');
    return;
  }
  if ([3, 4, 5, 8].includes(active)) {
    if (at(0.018)) foley.effect('swing', active - 3, 0, gear[0] != null);
    if (at(0.35)) foley.effect('hit', { e: { type: 3 }, crit: active === 5 });
  }
  if (active === 6 && at(0.41)) foley.effect('nova');
  if (active === 7 && at(0.025)) foley.effect('dash');
}
function animate(dt) {
  const clips = pack ? houndKit.names : keeperKit.roles[role],
    name = clips[active],
    cycle = avatar.actions[name].getClip().duration;
  if (moving) {
    const before = phase;
    // Leave a short breath between strikes in the viewer.
    const rest = active >= 3 ? 0.37 : 0;
    phase += (dt * speed) / cycle;
    if (phase >= 1 + rest / cycle) phase = 0;
    soundAt(before, phase);
    transition = Math.max(0, transition - dt);
  }
  const f = Math.min(1, phase),
    w = transition / 0.115;
  avatar.sample(
    w > 0
      ? [
          [clips[prevTake], Math.min(1, prevPos), w],
          [name, f, 1 - w],
        ]
      : [[name, f, 1]],
  );
  $('#time').value = f * 1000;
  $('#time').style.setProperty('--progress', f * 100 + '%');
  const frames = Math.round(cycle * 30);
  $('#counter').textContent = String(Math.round(frames * f)).padStart(2, '0') + ' / ' + frames;
}
async function openWorkshop() {
  if (location.protocol === 'file:' && !$('#knightData').textContent) {
    location.replace('Templar-Viewer.html');
    return;
  }
  await Promise.all([keeperKit.load(), houndKit.load(), $('#stone').decode()]);
  const canvas = $('#stage'),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(27, 1, 0.07, 34);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const fit = () => {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, 2550 / Math.max(innerWidth, innerHeight)));
    renderer.setSize(innerWidth, innerHeight, false);
  };
  fit();
  window.addEventListener('resize', fit);
  avatar = keeperKit.create(gear);
  scene.add(avatar.root);
  controls(canvas, scene);
  const key = new T.DirectionalLight(0xffe4c6, 2.3);
  key.position.set(-3, 5, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1.9, right: 1.9, top: 2.61, bottom: -1.48, near: 1, far: 14 });
  key.shadow.normalBias = 0.002;
  key.shadow.bias = -0.00025;
  const back = new T.DirectionalLight(0xff9751, 3.7);
  back.position.set(1.4, 1.8, -2.2);
  const fill = new T.DirectionalLight(0x9ebcff, 1.53);
  fill.position.set(3, 2, 1.7);
  const rim = new T.DirectionalLight(0xd1ecff, 2.4);
  rim.position.set(-2.4, 2, -1.6);
  scene.add(key, back, fill, rim, new T.HemisphereLight(0xd3e8ff, 0xc48677, 0.97));
  const stone = new T.Texture($('#stone'));
  stone.needsUpdate = true;
  stone.colorSpace = T.SRGBColorSpace;
  const plinth = new T.MeshStandardMaterial({
    map: stone,
    bumpMap: stone,
    bumpScale: 0.039,
    color: 0x706862,
    metalness: 0.31,
    roughness: 0.64,
  });
  const brass = new T.MeshStandardMaterial({ color: 0xb18a4c, metalness: 0.7, roughness: 0.43 });
  const base = new T.Group();
  scene.add(base);
  function put(shape, material, y) {
    const obj = new T.Mesh(shape, material);
    obj.position.y = y;
    obj.receiveShadow = true;
    base.add(obj);
    return obj;
  }
  for (const [r, h, depth, m] of [
    [0.976, -0.064, 0.091, plinth],
    [0.956, -0.117, 0.018, brass],
    [1.035, -0.184, 0.118, plinth],
  ]) {
    put(new T.CylinderGeometry(r, r + 0.016, depth, 100), m, h);
  }
  for (const r of [0.53, 0.732, 0.778, 0.909, 0.94]) {
    const o = put(new T.TorusGeometry(r, 0.0035, 6, 128), brass, -0.017);
    o.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const o = put(new T.BoxGeometry(i % 4 ? 0.006 : 0.017, 0.004, i % 4 ? 0.041 : 0.108), brass, -0.016);
    o.position.x = 0.841 * Math.sin(a);
    o.position.z = 0.841 * Math.cos(a);
    o.rotation.y = a;
  }
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const pen = c.getContext('2d'),
    grad = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.57, '#ffffff84');
  grad.addColorStop(1, '#fff0');
  pen.fillStyle = grad;
  pen.fillRect(0, 0, 128, 128);
  const puff = new T.CanvasTexture(c);
  const shade = put(
    new T.PlaneGeometry(1.1, 0.86),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: puff,
      color: 0x060607,
      opacity: 0.91,
    }),
    -0.009,
  );
  shade.rotation.x = -Math.PI / 2;
  const puffs = new T.BufferGeometry(),
    positions = [];
  for (let i = 0; i < 520; i++)
    positions.push((Math.random() - 0.5) * 7, Math.random() * 3, -Math.random() * 3.2 - 0.57);
  puffs.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  const sparks = new T.Points(
    puffs,
    new T.PointsMaterial({
      size: 0.028,
      map: puff,
      blending: T.AdditiveBlending,
      color: 0xffb560,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
    }),
  );
  scene.add(sparks);
  let prev = performance.now();
  function frame(t) {
    const dt = clamp((t - prev) / 1000, 0, 0.08);
    prev = t;
    const smooth = 1 - Math.exp(-dt * 14);
    if (spin) orbit += dt * 0.45;
    angle += (orbit - angle) * smooth;
    tilt += (targetTilt - tilt) * smooth;
    zoom += (desiredZoom - zoom) * smooth;
    avatar.root.rotation.y = angle;
    const portrait = innerWidth <= 720 && innerHeight > innerWidth;
    const target =
      (pack ? (portrait ? 0.768 : 0.866) : portrait ? 0.925 : role >= 2 ? 1.132 : 1.04) +
      (pack ? 0.365 : 0.88) * (1 - 1 / Math.max(1, zoom));
    const radius =
      (pack
        ? portrait
          ? 14.7
          : Math.max(5.35, 11.2 / cam.aspect)
        : portrait
          ? 7.88
          : role >= 2
            ? 7.38
            : 6.1) / zoom;
    base.scale.setScalar(pack ? 1.165 : 1);
    shade.scale.set(pack ? 1.5 : 1, pack ? 2.6 : 1, 1);
    shade.rotation.z = pack ? angle : 0;
    cam.position.set(0, target + Math.sin(tilt) * radius, Math.cos(tilt) * radius);
    cam.lookAt(0, target, 0);
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      0,
      innerHeight * (portrait ? 0.107 : 0.046),
      innerWidth,
      innerHeight,
    );
    sparks.position.y = 0.152 * Math.sin(t * 0.00057);
    sparks.rotation.y = t * 0.000053;
    animate(dt);
    renderer.render(scene, cam);
    $('#load').hidden = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
openWorkshop().catch((err) => {
  console.error(err);
  $('#load').textContent = 'Не удалось открыть модель. Проверьте WebGL и файлы мастерской.';
});
