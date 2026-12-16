'use strict';
Object.assign(paths, {
  fist: 'M17 53L12 40 6 31V18H16V8H27V5H38V10H49L53 30 47 40 44 53ZM16 18V25M27 9V22M38 10V24M9 26L26 24 33 28 24 34H19L24 43M15 46H46',
  thunder:
    'M38 5L22 28H33L22 46 45 21H34L43 5ZM16 34C-5 39 9 53 30 53S65 38 43 34M18 40L21 42M40 42L44 39M8 11L14 19M49 22L55 14',
  bow: 'M5 9Q29 7 37 20T51 54L5 9ZM9 51L53 7M39 9L53 7 51 21M9 43L9 51 17 51',
  storm: 'M34 3L9 34H26L21 56 51 22H33L40 3Z M11 11L18 11 M48 49H41',
  beast:
    'M22 16Q10 16 6 4Q4 21 13 25L12 37 21 43 23 51 30 56 37 51 39 43 48 37 47 25Q56 21 54 4Q50 16 38 16L30 9ZM18 28L25 33 18 33ZM42 28L35 33 42 33ZM27 42H33L30 47Z',
  shield: 'M30 3L53 12Q53 45 30 57Q7 45 7 12ZM30 12V44M18 25H42',
  vine: 'M30 54V12M30 21Q18 17 14 4Q34 4 30 21ZM30 39Q13 37 6 19Q27 18 30 39ZM30 34Q47 29 52 12Q33 14 30 34ZM30 50Q50 47 55 31Q38 32 30 50Z',
});
function skillIcon(i) {
  if (i === 0 && !game.armed) return `<div class="sigil" style="--element:#765441">${icon('fist')}</div>`;
  if (i === 2 || i === 3 || (i === 0 && !game.hero)) return ability(i);
  const k = [
    game.cls.icon,
    ['star', 'vine', 'thunder'][game.hero],
    null,
    null,
    ['shield', 'bow', 'pulse'][game.hero],
  ][i];
  return `<div class="sigil" style="--element:${game.cls.color}">${icon(k)}</div>`;
}
let picked = 0,
  knownMonster = null,
  lessonQueue = [],
  lesson = null,
  discovered = [],
  entry = null,
  pendingFilm = null;
const classPortrait = (i) =>
  `<div class="portrait"><img src="${$('#classImage').src}" style="left:${-100 * i}%" alt=""></div>`;
function choose() {
  modal = 'choose';
  $('#overlay').hidden = true;
  $('#choose').hidden = false;
  document.body.classList.add('choosing');
  $('#choose').innerHTML = `<div class="selectionWrap">
  <div class="titleOrnament"><i></i>${crest}<i></i></div>
  <div class="overline">Пепельный хор &nbsp; · &nbsp; Пролог</div>
  <h2>Выберите героя</h2>
  <div id="portraits">${classes
    .map(
      (c, i) => `<button class="classCard" style="--accent:${c.color}" data-class="${i}">
    ${classPortrait(i)}<div class="classinfo"><span>${icon(c.icon)}</span><h3>${c.name}</h3><small>${c.style}</small><p>${c.pitch}</p></div><i></i>
  </button>`,
    )
    .join('')}</div>
  <div id="classHint" aria-live="polite"></div>
  <div class="startRow"><button class="startGame" data-act="begin"><span>Начать пролог</span></button></div>
  <button class="tutorToggle" data-act="training" aria-pressed="true"><i>✓</i> Обучение с Лирой</button>
 </div>`;
  const sky = $('#skyImage').cloneNode();
  sky.hidden = false;
  sky.id = 'backdrop';
  $('#choose').prepend(sky);
  openThreshold();
  selectClass(picked);
}
function selectClass(i) {
  picked = i;
  $('#classHint').textContent = classes[i].pitch;
  $$('.classCard').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
}
async function begin() {
  if (modal !== 'choose') return;
  const training = $('.tutorToggle').getAttribute('aria-pressed') === 'true';
  game = new Campaign(newCampaign(picked), event);
  game.s.tutorial = training;
  modal = 'starting';
  $('#choose').hidden = true;
  document.body.classList.remove('choosing');
  $('#loading').hidden = false;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  try {
    if (view) {
      view.game = game;
      view.resize();
      view.load();
    } else view = new GameView(game, $('#scene'));
    resetGuide();
    selection = null;
    seenGear = true;
    lastMap = -1;
    initUI();
    movie(0);
    view.render(0);
    $('#loading').hidden = true;
  } catch (err) {
    console.error(err);
    $('#loading').textContent =
      'Для игры требуется WebGL. Включите аппаратное ускорение в браузере и перезагрузите страницу.';
  }
}
function resetGuide() {
  lessonQueue = [];
  lesson = null;
  entry = null;
  discovered = [];
  pendingFilm = null;
  knownMonster = null;
  $('#mentor').hidden = true;
  $('#discovery').hidden = true;
  $('#notices').innerHTML = '';
  for (const el of tags.values()) el.remove();
  tags.clear();
}
function lessonDone(k) {
  const f = game.f;
  return !!{
    walk: f.box || dist(game.p, entities[1]) < 3.3,
    chest: f.box,
    equip: game.armed,
    meet: f.lira,
    map: f.map || game.beacons,
    attack: game.s.kills,
    dodge: f.dodged,
    collect: !game.loot.length,
    talent: !game.points,
    power: f.power,
    book: f.book,
    special: f.special,
    flask: game.p.hp >= game.st.hp * 0.8,
    boss: f.boss,
    seal: !game.enemies.some((e) => e.seal),
    end: f.done,
  }[k];
}
function runGuide() {
  if (modal) return;
  if (lesson && (game.time > lesson.until || lessonDone(lesson.key) || !game.s.tutorial)) {
    $('#mentor').hidden = true;
    lesson = null;
  }
  if (!lesson && game.s.tutorial) {
    while (lessonQueue.length) {
      const key = lessonQueue.shift();
      if (lessonDone(key)) continue;
      const [title, text, hint] = lessonInfo(key, game.hero);
      lesson = { key, until: game.time + (['walk', 'chest', 'equip', 'meet'].includes(key) ? 120 : 6.6) };
      const node = $('#mentor');
      node.hidden = false;
      node.innerHTML = `<div class="mentorTop"><span>${icon('star')}</span><small>Наставница · Лира</small><button data-act="dismiss" title="Скрыть подсказку">${icon('close')}</button></div>
    <h3>${title}</h3><p>${text}</p><b>${hint}</b>`;
      if (['map', 'collect', 'power', 'descent', 'end'].includes(key)) view.mentor();
      break;
    }
  }
  if (entry && (game.time > entry.until || game.s.book[entry.id]?.read)) {
    $('#discovery').hidden = true;
    entry = null;
  }
  while (!entry && discovered.length) {
    const id = discovered.shift();
    if (game.s.book[id].read) continue;
    entry = { id, until: game.time + 5.2 };
    const o = beasts[id],
      el = $('#discovery');
    el.hidden = false;
    el.innerHTML = `<button data-monster="${id}" style="--tone:${rankColors[o.rank]}"><small>Новая запись · ${ranks[o.rank]}</small><h3>${o.name}</h3><p>${o.tactic}</p><b>Бестиарий &nbsp; <kbd>B</kbd></b></button>`;
  }
}
function queueLesson(key) {
  const urgent = ['seal', 'boss', 'flask', 'end', 'descent'].includes(key);
  if (urgent) {
    lesson = null;
    $('#mentor').hidden = true;
    lessonQueue.unshift(key);
  } else lessonQueue.push(key);
}
let specimenRenderer = null,
  specimen = null;
function showSpecimen(id) {
  const canvas = $('#specimen');
  if (!canvas) return;
  const list = $('.indexList'),
    current = list.querySelector('.selected');
  if (current)
    list.scrollTop +=
      current.getBoundingClientRect().top -
      list.getBoundingClientRect().top -
      list.clientHeight * 0.5 +
      current.offsetHeight * 0.5;
  if (specimen) {
    view.clear(specimen.scene);
    specimen = null;
  }
  if (!specimenRenderer) {
    specimenRenderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    specimenRenderer.setSize(560, 430, false);
  }
  canvas.append(specimenRenderer.domElement);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-2.6, 2.6, 2, -2, 0.1, 90),
    figure = actor(scene, id);
  const size = id === 12 ? 0.79 : id > 8 ? 1.11 : id < 3 ? 1.54 : 1.52;
  figure.root.scale.setScalar(size);
  cam.position.set(1, 2.45, 8);
  cam.lookAt(0, id === 12 ? 1.13 : id < 3 ? 1.23 : 1.79, 0);
  const key = new T.DirectionalLight(0xffe1c4, 2.23);
  key.position.set(2, 4, 4);
  const rim = new T.DirectionalLight(beasts[id].color, 4);
  rim.position.set(-4, 3, -3);
  scene.add(new T.HemisphereLight(0xe7efff, 0x858498, 1.25), key, rim);
  specimen = { scene, cam, figure, t: 0, yaw: id < 3 ? 0.94 : 0.47 };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    canvas.last = e.clientX;
  };
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) {
      specimen.yaw += (e.clientX - canvas.last) * 0.014;
      canvas.last = e.clientX;
    }
  };
  drawSpecimen(0);
}
function drawSpecimen(dt) {
  const obj = specimen;
  if (!obj) return;
  obj.t += dt;
  poseActor(obj.figure, { x: 0, z: 0, angle: obj.yaw + Math.sin(obj.t * 0.65) * 0.37 }, dt, obj.t);
  specimenRenderer.render(obj.scene, obj.cam);
}
function bestiaryPanel() {
  const seen = Object.keys(game.s.book).map(Number);
  game.f.book = true;
  if (!seen.includes(knownMonster)) knownMonster = entry?.id ?? seen[0];
  const info = beasts[knownMonster],
    record = game.s.book[knownMonster];
  if (record) record.read = true;
  save();
  return `<div class="titleline"><h3>Бестиарий Веспера</h3><small>Встречено · ${seen.length} / 13</small></div>
 <div class="codex"><div class="indexList">${beasts
   .map((b, i) => {
     const v = game.s.book[i];
     return (
       (i % 3 === 0 ? '<h4>' + families[b.family] + '</h4>' : '') +
       `<button ${v ? 'data-monster="' + i + '"' : 'disabled'} style="--tone:${rankColors[b.rank]}" class="${knownMonster === i ? 'selected' : ''}"><span>◆</span> ${v ? b.name : 'Неизвестно'}${v && !v.read ? '<i>✦</i>' : ''}</button>`
     );
   })
   .join('')}</div><div class="description">
 ${
   info
     ? `<div id="specimen" title="Перетащите мышью, чтобы повернуть"></div>
 <small style="color:${rankColors[info.rank]}">${ranks[info.rank]} · Побед ${record.kills}</small>
 <h3>${info.name}</h3><p>${info.lore}</p><strong>${info.attack}</strong><p>${info.tactic}</p>`
     : '<div class="emptyBook">' +
       icon('beast') +
       '<h3>Следов пока нет</h3><p>Подойдите к врагу. Лира добавит его облик, повадки и слабости в книгу.</p></div>'
 }
 </div></div>`;
}
