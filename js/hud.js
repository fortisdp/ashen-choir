'use strict';
const $ = (q) => document.querySelector(q),
  $$ = (q) => [...document.querySelectorAll(q)],
  itemIcons = ['sword', 'armor', 'helm', 'star'];
let modal = '',
  selection = null,
  seenGear = true,
  lastMap = -1;
const tabs = {
  gear: ['Снаряжение', 'bag', 'I'],
  talent: ['Таланты', 'tree', 'K'],
  journal: ['Задания', 'book', 'J'],
  bestiary: ['Бестиарий', 'beast', 'B'],
  map: ['Карта', 'map', 'M'],
};
function initUI() {
  $('#crest').innerHTML = crest;
  $('#settings').innerHTML = icon('settings');
  soundButton();
  $$('.orb').forEach(
    (o) => (o.innerHTML = '<div class="liquid"><div></div></div>' + orbFrame() + '<strong></strong>'),
  );
  $('#skills').innerHTML = ['ЛКМ', 'ПКМ', 'ПРОБЕЛ', 'Q', 'R']
    .map(
      (k, i) =>
        `<button class="skill" data-skill="${i}">${skillIcon(i)}<i></i><kbd>${k}</kbd>${i === 3 ? '<b>3</b>' : ''}</button>`,
    )
    .join('');
  $('#links').innerHTML = Object.entries(tabs)
    .slice(0, 4)
    .map(
      ([id, [title, i, key]]) =>
        `<button class="square" aria-label="${title}" data-open="${id}" data-tip="${title} · ${key}">${icon(i)}<kbd>${key}</kbd></button>`,
    )
    .join('');
  $('.life').dataset.tip = 'Здоровье|Q · Выпить флягу';
  $('.energy').dataset.tip = 'Энергия|Восстанавливается со временем и при ударах';
  scaleUI();
}
function scaleUI() {
  document.documentElement.style.setProperty('--scale', Math.min(1.12, innerWidth / 1230, innerHeight / 790));
}
function soundButton() {
  $('#sound').innerHTML = icon(audio.on ? 'sound' : 'mute');
  $('#sound').title = audio.on ? 'Выключить звук' : 'Включить звук';
}
function drawMap(canvas, full = false) {
  const c = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height,
    x = w / 2,
    y = h / 2;
  const zone = game.zone,
    p = game.p,
    R = w * 0.43,
    unit = full ? (zone ? 12.8 : 8.38) : 10.5;
  const mid = zone ? -7 : -9;
  const pos = (a, b) => [
    x + (a - b - (full ? 0 : p.x - p.z)) * unit * 0.707,
    y + (a + b - (full ? mid * 2 : p.x + p.z)) * unit * 0.526,
  ];
  const line = (a, b, color, l = 1) => {
    c.strokeStyle = color;
    c.lineWidth = l;
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
  };
  const circle = (r, color, l = 1, fill = false) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    if (fill) {
      c.fillStyle = color;
      c.fill();
    } else {
      c.lineWidth = l;
      c.strokeStyle = color;
      c.stroke();
    }
  };
  function diamond(X, Y, size, stroke, fill) {
    c.save();
    c.translate(X, Y);
    c.rotate(0.785);
    c.fillStyle = fill;
    c.strokeStyle = stroke;
    c.lineWidth = 2;
    c.fillRect(-size, -size, 2 * size, 2 * size);
    c.strokeRect(-size, -size, 2 * size, 2 * size);
    c.restore();
  }
  c.clearRect(0, 0, w, h);
  c.save();
  c.textAlign = 'center';
  if (!full) {
    circle(R + 12, '#0c1017eb', 1, true);
    circle(R + 12, '#a88453', 3);
    circle(R + 5, '#d7b376', 1.3);
    circle(R - 11, '#755d40', 1.3);
    for (let j = 0; j < 96; j++) {
      const a = (j * TAU) / 96,
        pt = (r) => [x + Math.sin(a) * r, y + Math.cos(a) * r];
      line(pt(R + 4), pt(R - (j % 4 ? 3 : 10)), '#c9a265', j % 4 ? 1 : 2.5);
    }
    for (const [a, b] of [
      [0, -1],
      [0, 1],
      [1, 0],
      [-1, 0],
    ])
      diamond(x + a * (R + 9), y + b * (R + 9), 6, '#f4dca5', '#896a35');
    c.beginPath();
    c.arc(x, y, R - 12, 0, TAU);
    c.clip();
  }
  for (const { x: a, z: b, kind } of decks[zone].values()) {
    const pt = (dx, dz) => pos(a + dx, b + dz);
    const corners = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)];
    c.fillStyle = kind === 'bridge' ? '#2a3842' : '#35434b';
    c.beginPath();
    for (const q of corners) c.lineTo(...q);
    c.closePath();
    c.fill();
    c.lineWidth = 1.3;
    c.strokeStyle = c.fillStyle;
    c.stroke();
    for (const [i, [dx, dz]] of [
      [0, -2],
      [2, 0],
      [0, 2],
      [-2, 0],
    ].entries()) {
      if (!tileAt(zone, a + dx, b + dz)) line(corners[i], corners[(i + 1) % 4], '#b69a6e', full ? 1.8 : 2.7);
    }
  }
  for (const o of game.interactives) {
    let [a, b] = pos(o.x, o.z);
    const mark = game.marked(o.id),
      door = ['gate', 'exit'].includes(o.id);
    const color = mark
      ? '#ffce65'
      : o.item != null
        ? rarities[relics[o.item].rank][1]
        : door
          ? '#c7a1ff'
          : o.id.startsWith('log')
            ? '#7ccaff'
            : '#d9c7a0';
    if (mark && !full) {
      const distance = Math.hypot(a - x, b - y);
      if (distance > R - 29) {
        a = x + ((a - x) * (R - 29)) / distance;
        b = y + ((b - y) * (R - 29)) / distance;
      }
    }
    if (mark) {
      c.shadowBlur = 14;
      c.shadowColor = '#ffb21a';
    }
    diamond(a, b, mark ? 9 : door ? 7 : 5, color, mark ? '#ffb535' : door ? '#8863af' : '#141820');
    c.shadowBlur = 0;
    if (mark) {
      c.fillStyle = '#381d08';
      c.font = 'bold 18px Golos';
      c.fillText('!', a, b + 6);
    }
  }
  for (const o of game.enemies) {
    if (dist(o, p) > (full ? 11 : 14) && o.type !== bossType) continue;
    const [a, b] = pos(o.x, o.z);
    diamond(a, b, o.type === bossType ? 9 : 3.6, '#fa5c4c', '#d33b27');
  }
  if (full) {
    const names = zone
      ? [
          [1, 1, 'Возвращение'],
          [-14, 0, 'Караул'],
          [-14, -14, 'Сердце хора'],
        ]
      : [
          [0, 0, 'Двор'],
          [-22, 0, 'Литейная'],
          [0, -22, 'Архив'],
          [-22, -22, 'Спуск в крипту'],
        ];
    for (const [a, b, n] of names) {
      const [u, v] = pos(a, b);
      c.font = '500 16px Golos';
      c.fillStyle = '#ffe4aa';
      c.shadowColor = '#000';
      c.shadowBlur = 6;
      c.fillText(n, u, v + 39);
      c.shadowBlur = 0;
    }
  }
  const [a, b] = pos(p.x, p.z);
  c.translate(a, b);
  c.rotate(0.785 - p.angle + Math.PI);
  c.beginPath();
  c.moveTo(0, -17);
  c.lineTo(-11, 12);
  c.lineTo(0, 7);
  c.lineTo(11, 12);
  c.closePath();
  c.shadowColor = '#00cbff';
  c.shadowBlur = 12;
  c.fillStyle = '#6dfbff';
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = 'white';
  c.stroke();
  c.restore();
  if (!full) {
    c.font = '600 23px Spectral';
    c.textAlign = 'center';
    c.fillStyle = '#e9cf9d';
    c.fillText('С', x, 66);
  }
}
function notice(text, color = '#ffe6b2', duration = 4100) {
  const d = document.createElement('div');
  d.className = 'notice';
  d.style.color = color;
  d.textContent = text;
  $('#notices').append(d);
  if ($('#notices').children.length > 2) $('#notices').firstChild.remove();
  setTimeout(() => d.remove(), duration);
}
function number(o, text, color) {
  const pos = view.screen(o.x, 2.47, o.z);
  const d = document.createElement('div');
  d.className = 'num';
  d.style.cssText = `left:${pos.x}px;top:${pos.y}px;color:${color}`;
  d.textContent = text;
  $('#labels').append(d);
  setTimeout(() => d.remove(), 880);
}
const tags = new Map();
function updateTags() {
  const now = new Set(),
    p = game.p;
  function tag(o, ht, content, css, button = false, color = '') {
    const pt = view.screen(o.x, ht, o.z);
    if (pt.x < 0 || pt.y < 0 || pt.x > innerWidth || pt.y > innerHeight) return;
    now.add(o.id);
    if (!tags.has(o.id)) {
      const el = document.createElement(button ? 'button' : 'div');
      el.className = 'tag ' + css;
      if (button) el.dataset.target = o.id;
      tags.set(o.id, el);
      $('#labels').append(el);
    }
    const el = tags.get(o.id);
    if (el._html !== content) {
      el.innerHTML = content;
      el._html = content;
    }
    el.style.transform = `translate(${Math.round(pt.x)}px,${Math.round(pt.y)}px) scale(${Math.max(0.8, Math.min(1.1, innerWidth / 1250))})`;
    el.style.color = color;
  }
  for (const o of game.interactives) {
    const mark = game.marked(o.id),
      item = o.item != null,
      d = dist(o, p);
    if (d > (mark ? 13 : item ? 11 : o.id === 'lira' ? 8 : 4.6) && o !== hover) continue;
    const name = (mark ? '<span class="questpin"><b>!</b></span>' : '') + o.name;
    const h = item ? 1.5 : o.id === 'lira' ? 2.83 : o.id === 'gate' ? 4 : o.id === 'box' ? 1.53 : 2.56;
    tag(o, h, name, '', true, item ? rarities[relics[o.item].rank][1] : '');
  }
  for (const e of game.enemies) {
    if (e.type !== bossType && (dist(e, p) < 7.4 || hover === e || e.hp < e.max))
      tag(
        e,
        e.type < 3 ? 1.79 : e.seal ? 1.97 : 2.95,
        `<div style="background:${e.seal ? '#ff508c' : rankColors[beasts[e.type].rank]};width:${(100 * e.hp) / e.max}%"></div>${hover === e ? '<label>' + e.name + '</label>' : ''}`,
        'mob',
      );
  }
  for (const [id, el] of tags)
    if (!now.has(id)) {
      el.remove();
      tags.delete(id);
    }
}
function updateText(q, s) {
  const el = $(q);
  if (el.textContent !== s) el.textContent = s;
}
function updateUI() {
  const p = game.p,
    st = game.st,
    [name, goal] = game.objective(),
    near = game.near();
  updateText('#chapter', 'Акт I   ·   Уровень 0' + (game.zone + 1));
  updateText('h1', game.area);
  updateText('#quest b', name);
  updateText('#goal', goal);
  for (const [k, v] of [
    ['life', 'hp'],
    ['energy', 'mana'],
  ]) {
    updateText('.' + k + ' strong', Math.ceil(p[v]) + ' / ' + st[v]);
    $('.' + k + ' .liquid>div').style.height = (100 * p[v]) / st[v] + '%';
  }
  updateText('#xp em', String(p.level));
  const max = expLevels[p.level],
    min = expLevels[p.level - 1];
  $('#xp>div').style.width = (max ? ((p.xp - min) / (max - min)) * 100 : 100) + '%';
  $('#xp').dataset.tip =
    'Уровень ' + p.level + '|Опыт  ' + (max ? p.xp - min + ' / ' + (max - min) : 'Максимум');
  $('#links [data-open="gear"]').classList.toggle('new', !seenGear);
  $('#links [data-open="talent"]').classList.toggle('new', !!game.points);
  $('#links [data-open="bestiary"]').classList.toggle(
    'new',
    Object.values(game.s.book).some((e) => !e.read),
  );
  const hints = [
    game.armed ? game.cls.basic : 'Кулаки|Отыщите в сундуке оружие своего класса.',
    game.cls.special + ' Требуется ' + game.cost + ' энергии.',
    'Рывок|Короткая неуязвимость. Двигайтесь или укажите направление курсором.',
    'Фляга|Восстанавливает 55% здоровья. Заряды дают Лира и алтари.',
    game.cls.power + (game.p.level < 2 ? ' Откроется на уровне 2.' : ''),
  ];
  $$('.skill').forEach((el, i) => {
    el.dataset.tip = hints[i];
    el.classList.toggle(
      'unready',
      (i === 1 && !game.armed) || (i === 4 && (!game.armed || game.p.level < 2)) || (i === 3 && !p.pots),
    );
    const cd = game.cd[i],
      v = el.querySelector('i');
    v.style.display = cd > 0.12 && i !== 0 ? 'grid' : 'none';
    if (cd > 0.12) v.textContent = cd.toFixed(1);
    if (i === 3) el.querySelector('b').textContent = p.pots;
  });
  let action = near
    ? `<button data-target="${near.id}"><kbd>E</kbd>${near.item != null ? 'Поднять · ' : near.id === 'lira' ? 'Говорить · ' : ''}${near.name}</button>`
    : '';
  if ($('#action')._action !== action) {
    $('#action').innerHTML = action;
    $('#action')._action = action;
  }
  const boss = game.enemies.find((e) => e.type === bossType && dist(e, p) < 11);
  const content = boss
    ? `${boss.name} · ${['', 'I', 'II', 'III'][boss.phase]}<div><i style="width:${(100 * boss.hp) / boss.max}%"></i></div>`
    : '';
  if ($('#boss')._text !== content) {
    $('#boss').innerHTML = content;
    $('#boss')._text = content;
  }
  updateText(
    '#effects',
    [
      game.shield ? 'Щит +' + game.shield : '',
      game.power > 0 ? game.cls.power.split('|')[0] + ' · ' + Math.ceil(game.power) : '',
      game.bleed ? 'Кровотечение' : '',
      game.slow ? 'Озноб' : '',
    ]
      .filter(Boolean)
      .join('  ·  '),
  );
  updateTags();
  runGuide();
  if (Math.abs(game.time - lastMap) > 0.086) {
    drawMap($('#mini'));
    lastMap = game.time;
  }
}
function showTip(t) {
  const el = t.closest('[data-tip]');
  if (!el || modal) {
    $('#tooltip').style.display = 'none';
    return;
  }
  const [name, desc] = el.dataset.tip.split('|'),
    r = el.getBoundingClientRect(),
    tip = $('#tooltip');
  tip.innerHTML = '<b>' + name + '</b>' + (desc || '');
  tip.style.display = 'block';
  tip.style.left =
    clamp(r.left + r.width / 2 - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8) + 'px';
  tip.style.top = r.top - tip.offsetHeight - 14 + 'px';
}
