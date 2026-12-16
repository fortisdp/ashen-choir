'use strict';
const stories = {
  intro: [
    'Двор паломников',
    'Слово певчей',
    'Под камнем обители спит ковчег. Когда-то он ходил между звёзд. А теперь его колокол по одному зовёт спящих в Бездну. Малх запер вход в крипту.',
    'Пробуди два алтаря. Левый мост ведёт в литейную, правый — в архив. Уничтожь стражей, а затем коснись огня. Я буду рядом.',
    'Принять поручение',
  ],
  lira: [
    'Наставница · Лира',
    'Передышка',
    'Твои раны затянулись, а фляги снова полны. У дальних стен литейной и архива найдутся записи тех, кто слышал первый звон.',
    '',
    'В путь',
  ],
  log1: [
    'Забытые имена · Литейная',
    'Дневник кузнеца',
    '«За каждый колокол аббат платил одним годом моей жизни. Сегодня я выковал последний. На внутренней стенке проступило имя моей дочери. Лира».',
    '',
    'Сохранить запись',
  ],
  log2: [
    'Забытые имена · Архив',
    'Свиток кантора',
    '«Певчая осталась в зале с регентом. Я слышал, как она просила его не впускать никого. Даже если попросит её собственный голос».',
    '',
    'Сохранить запись',
  ],
  forge: [
    'Алтарь углей',
    'Искра в пепле',
    'На раскалённой бронзе проступает начало клятвы. «Пока звенит Веспер, я сохраню их имена…»',
    '',
    'Продолжить',
  ],
  archive: [
    'Алтарь памяти',
    'Письмо на полях',
    'Под слоем пепла видна приписка Малха. «Певчей больше нет с нами. Тогда кто поёт под полом архива?»',
    '',
    'Продолжить',
  ],
  end: [
    'Акт I завершён',
    'Чёрное солнце',
    'В глубине колокола бьётся крохотная звезда. Вместо привычной карты небес на её поверхности тянется дорога из имён. Последнее принадлежит тебе.',
    'Лира замолкает. Далеко за краем неба поднимаются башни второго Веспера. Здесь заканчивается первый акт.',
    'Продолжить исследование',
  ],
};
function story(id) {
  const [label, title, text, sub, button] = stories[id];
  let more = sub;
  if (id.startsWith('log'))
    more =
      game.notes === 2
        ? 'Найдены обе записи. Награда — эпическая реликвия «Память Веспера» и 40 опыта.'
        : 'Вторая запись хранится в ' + (id === 'log1' ? 'архиве.' : 'литейной.');
  if (id === 'forge' || id === 'archive')
    more = 'Остался один алтарь. Золотой ромб на карте [M] укажет путь.';
  if (id === 'end')
    more += `<br><br><span class="subtle">Побед — ${game.s.kills} · Записей — ${game.notes} / 2 · Бестиарий — ${Object.keys(game.s.book).length} / 13</span>`;
  openPanel(
    'story',
    `<div class="story"><div class="storycrest">${crest}</div><small>${label}</small><h2>${title}</h2><div class="ruler"></div><p>${text}</p>${more ? '<p>' + more + '</p>' : ''}<button class="btn" data-act="close">${button}</button></div>`,
  );
}

function itemCard(id, slot) {
  const r = relics[id],
    i = r?.slot ?? slot;
  return `<button class="item ${id != null && selection === id ? 'sel' : ''}" style="--tint:${r ? rarities[r.rank][1] : '#666f75'}" ${r ? 'data-select="' + id + '"' : 'disabled'}>
    <span>${icon(i === 0 ? game.cls.icon : itemIcons[i])}</span><div><small>${slots[i]}</small><b>${r ? itemName(id, game.hero) : 'Пусто'}</b></div></button>`;
}
function gearPanel() {
  const p = game.p,
    id = selection,
    r = relics[id],
    worn = p.equipped.includes(id);
  const stats = Object.entries(game.st)
    .map(([k, n]) => `<div>${statsNames[k]} <b>${n}${k === 'crit' ? '%' : ''}</b></div>`)
    .join('');
  let details = '';
  if (r) {
    const [rank, color] = rarities[r.rank],
      preview = [...p.equipped];
    preview[r.slot] = id;
    const newStats = game.stats(preview);
    details = `<section class="details" style="--tint:${color}">
    <div class="feature">${icon(r.slot === 0 ? game.cls.icon : itemIcons[r.slot])}</div>
    <small>${rank} · ${slots[r.slot]}</small><h3>${itemName(id, game.hero)}</h3>
    <div class="stats">${Object.entries(r.stats)
      .map(([k, n]) => `<div>${statsNames[k]} <b>+${n}${k === 'crit' ? '%' : ''}</b></div>`)
      .join('')}</div>
    ${
      worn
        ? '<div class="subtle">Уже надето</div>'
        : '<div class="changes">После замены<br>' +
          Object.entries(newStats)
            .filter(([k, n]) => n !== game.st[k])
            .map(
              ([k, n]) =>
                `<span style="color:${n > game.st[k] ? '#83ddb1' : '#ffa18c'}">${statsNames[k]} ${n > game.st[k] ? '+' : ''}${n - game.st[k]}${k === 'crit' ? '%' : ''} </span>`,
            )
            .join(' · ') +
          '</div><button class="btn" data-act="equip">Надеть</button>'
    }</section>`;
  }
  return `<div class="gear"><section><h3>${game.cls.name} <small>Ур. ${p.level}</small></h3><div class="stats hero">${stats}</div><h4>Надето</h4>
  <div class="grid">${p.equipped.map(itemCard).join('')}</div>
  <h4>Рюкзак · ${p.bag.length}</h4><div class="grid">${p.bag.map(itemCard).join('')}</div>
  ${p.bag.length ? '' : '<p class="subtle">В рюкзаке пока пусто. Найденные вещи появятся здесь.</p>'}</section>${details}</div>`;
}
function talentPanel() {
  return `<div class="titleline"><h3>Таланты героя</h3><small>Очки · ${game.points}</small></div>
    <p class="subtle">Каждый уровень даёт одно очко. Откройте первый талант ветви, чтобы изучить следующий.</p>
    <div class="branches">${talents
      .map(([name, text, i, req], id) => {
        const learned = game.skill(id),
          locked = req !== -1 && !game.skill(req);
        return `<button class="talent ${learned ? 'learned' : ''} ${locked ? 'locked' : ''}" ${learned || locked || !game.points ? 'disabled' : 'data-learn="' + id + '"'}>
      ${icon(i)}<h3>${name}</h3><p>${text}</p><small>${learned ? 'Изучено' : locked ? 'Нужен навык «' + talents[req][0] + '»' : game.points ? 'Изучить · 1' : 'Нет очков'}</small></button>`;
      })
      .join('')}</div>`;
}
function journalPanel() {
  const f = game.f;
  const task = (title, text, done) =>
    `<div class="task ${done ? 'done' : ''}"><span>${icon(done ? 'check' : 'star')}</span><div><h3>${title}</h3><p>${text}</p></div></div>`;
  return `<small>Акт I · Обитель Веспер</small>
  ${task('Первый огонь', 'Возьмите оружие на мосту, наденьте его и разыщите Лиру во дворе.', f.lira)}
  ${task('Два алтаря', f.lira ? 'Литейная слева · ' + (f.forge ? 'горит' : 'погашен') + ' / Архив справа · ' + (f.archive ? 'горит' : 'погашен') + '. Разбейте стражей и зажгите огни.' : 'Лира расскажет, как открыть крипту.', game.beacons === 2)}
  ${task('Последний звон', game.beacons < 2 ? 'Оба пути сходятся у врат на севере.' : f.done ? 'Вы освободили Хор. Вдали виднеется вторая обитель.' : game.objective()[1] + '.', f.done)}
  ${task('Забытые имена · ' + game.notes + ' / 2', 'Найдите дневник кузнеца и свиток кантора у внешних стен литейной и архива. Награда — эпическая реликвия и 40 опыта.', game.notes === 2)}
  ${['log1', 'log2']
    .filter((k) => f[k])
    .map((k) => '<p class="quote">' + stories[k][2] + '</p>')
    .join('')}
  <h4>Сюжетные сцены</h4>
  <div class="filmList">${films.map(([title], i) => `<button class="btn" ${game.s.films.includes(i) ? 'data-film="' + i + '"' : 'disabled'}>${game.s.films.includes(i) ? '▷ ' + title : 'Ещё не открыто'}</button>`).join('')}</div>
  <div class="titleline"><h4>Уроки Лиры</h4><button data-act="tutor" class="tab">Подсказки · ${game.s.tutorial ? 'вкл.' : 'выкл.'}</button></div>
  <div class="manual">${[
    'walk',
    'chest',
    'equip',
    'attack',
    'special',
    'dodge',
    'power',
    'flask',
    'collect',
    'talent',
    'book',
    'map',
    ...game.s.lessons.filter((k) => ['descent', 'boss', 'seal'].includes(k)),
  ]
    .map((k) => {
      const [title, text, hint] = lessonInfo(k, game.hero);
      return `<p><b>${title}</b><br>${text}<br><em>${hint}</em></p>`;
    })
    .join('')}</div>
  <div class="legend">${rarities.map(([n, c]) => '<span style="color:' + c + '">◆ ' + n + '</span>').join('')}</div>`;
}
function openPanel(key, html) {
  clearInput();
  game.stop();
  modal = key;
  $('#overlay').hidden = false;
  $('#tooltip').style.display = 'none';
  let title = '',
    content = html || '';
  if (tabs[key]) {
    if (key === 'gear') {
      seenGear = true;
      if (selection == null) selection = game.p.bag.at(-1) ?? game.p.equipped[0];
      content = gearPanel();
    }
    if (key === 'talent') content = talentPanel();
    if (key === 'journal') content = journalPanel();
    if (key === 'bestiary') content = bestiaryPanel();
    if (key === 'map') game.f.map = true;
    if (key === 'map')
      content = `<div class="titleline"><h3>${stages[game.zone]}</h3><small>Акт I · Уровень 0${game.zone + 1}</small></div><canvas id="largeMap" width="680" height="412"></canvas><div class="legend"><span>◆ Цель</span><span style="color:#7ccaff">◆ Запись</span><span style="color:#c7a1ff">◆ Переход</span><span style="color:#fa7266">◆ Враг</span><span style="color:#71faff">▲ Вы</span></div>`;
    title = `<div class="tabs">${Object.entries(tabs)
      .map(
        ([k, [s, i, c]]) =>
          `<button class="tab ${k === key ? 'active' : ''}" data-open="${k}">${icon(i)}${s}</button>`,
      )
      .join('')}</div>`;
  } else if (key === 'pause') {
    content = `<div class="story menu"><div class="storycrest">${crest}</div><small>Акт I · Пауза</small><h2>Пепельный хор</h2>
    <button class="btn" data-act="close">Продолжить</button><button class="btn" data-open="journal">Задания и управление</button>
    <button class="btn" data-act="sound">Звук · ${audio.on ? 'вкл.' : 'выкл.'}</button>
    <button class="btn" data-act="reset">Начать заново</button>
    <p class="subtle">${storageOK ? 'Прогресс сохранён в этом браузере' : 'Сохранения недоступны в этом браузере'}</p></div>`;
  } else if (key === 'dead')
    content =
      '<div class="story"><small>Свет угас</small><h2>Возвращение</h2><p>Хор вернёт вас к началу уровня. Добыча, опыт и выполненные задания сохранятся.</p><button class="btn" data-act="revive">Возродиться</button></div>';
  else if (key === 'reset')
    content =
      '<div class="story"><h2>Начать заново?</h2><p>Текущее сохранение будет заменено.</p><button class="btn" data-act="restart">Новая игра</button> <button class="btn" data-open="pause">Отмена</button></div>';
  const panel = $('#panel');
  panel.className = tabs[key] ? 'wide' : key;
  panel.innerHTML =
    title +
    (key === 'dead'
      ? ''
      : '<button id="close" class="round" aria-label="Закрыть" data-act="close">' +
        icon('close') +
        '</button>') +
    content;
  panel.scrollTop = 0;
  if (key === 'bestiary' && knownMonster != null) showSpecimen(knownMonster);
  if (key === 'map') drawMap($('#largeMap'), true);
  if (key === 'pause') save();
}
function closePanel() {
  if (game.p.hp <= 0) return;
  modal = '';
  $('#overlay').hidden = true;
  clearInput();
  updateUI();
}
function togglePanel(key) {
  if (modal === 'dead') return;
  if (modal === key) closePanel();
  else openPanel(key);
}
function uiClick(button) {
  const d = button.dataset;
  if (d.class != null) {
    selectClass(+d.class);
    return;
  }
  if (d.act === 'begin') {
    begin();
    return;
  }
  if (d.act === 'training') {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    return;
  }
  if (d.act === 'skip') {
    finishMovie();
    return;
  }
  if (d.act === 'dismiss') {
    lesson = null;
    $('#mentor').hidden = true;
    return;
  }
  if (d.act === 'tutor') {
    game.s.tutorial = !game.s.tutorial;
    save();
    openPanel('journal');
    return;
  }
  if (d.film != null) {
    movie(+d.film, true);
    return;
  }
  if (d.monster != null) {
    knownMonster = +d.monster;
    openPanel('bestiary');
    return;
  }
  if (d.open === 'bestiary' && entry) knownMonster = entry.id;
  if (d.open) togglePanel(d.open);
  if (d.target && !modal) {
    const o = game.interactives.find((o) => o.id === d.target);
    if (o) game.interact(o);
  }
  if (d.skill && !modal) game.use(+d.skill, d.skill === '2' ? direction() : nearestEnemy());
  if (d.select != null) {
    selection = +d.select;
    openPanel('gear');
  }
  if (d.learn != null) {
    game.learn(+d.learn);
    openPanel('talent');
  }
  if (button.id === 'sound' || d.act === 'sound') {
    audio.toggle();
    soundButton();
    if (modal === 'pause') openPanel('pause');
  }
  if (d.act === 'close') closePanel();
  if (d.act === 'equip') {
    game.equip(selection);
    openPanel('gear');
  }
  if (d.act === 'revive') {
    game.respawn();
    closePanel();
  }
  if (d.act === 'reset') openPanel('reset');
  if (d.act === 'restart') restart();
}
