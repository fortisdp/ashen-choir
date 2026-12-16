'use strict';
const saveKey = 'ash-choir.abbey.v2';
let storageOK = true,
  game,
  view,
  hover = null;
const mouse = { x: innerWidth * 0.5, y: innerHeight * 0.5, left: false },
  keys = new Set();
const audio = {
  on: true,
  ctx: null,
  init() {
    if (!this.on || !window.AudioContext) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const c = (this.ctx = new AudioContext()),
      volume = (this.volume = c.createGain());
    volume.gain.value = 0.54;
    foley.attach(c, volume);
    volume.connect(c.destination);
    for (const hz of [55, 82.41, 110.14, 164.78]) {
      const o = c.createOscillator(),
        g = c.createGain(),
        l = c.createOscillator(),
        a = c.createGain();
      g.gain.value = 0.024;
      l.frequency.value = 0.042 + hz / 2000;
      a.gain.value = 0.013;
      l.connect(a);
      a.connect(g.gain);
      o.frequency.value = hz;
      o.connect(g);
      g.connect(volume);
      o.start();
      l.start();
    }
  },
  toggle() {
    this.on = !this.on;
    this.init();
    if (this.ctx) this.volume.gain.setTargetAtTime(this.on ? 0.54 : 0, this.ctx.currentTime, 0.024);
    try {
      localStorage.setItem('choir.sound', this.on ? '1' : '0');
    } catch {}
  },
  play(type, data) {
    if (this.ctx && this.on) foley.effect(type, data, game?.hero, game?.armed);
  },
};
function readSave() {
  try {
    audio.on = localStorage.getItem('choir.sound') !== '0';
    const d = JSON.parse(localStorage.getItem(saveKey));
    if (d && d.player?.hp > 0 && d.enemies && d.flags && walkable(d.zone, d.player.x, d.player.z)) return d;
  } catch {
    storageOK = false;
  }
  return null;
}
function save() {
  if (!game || game.p.hp <= 0 || modal === 'choose') return;
  try {
    localStorage.setItem(saveKey, JSON.stringify(game.s));
    storageOK = true;
  } catch {
    storageOK = false;
  }
}
function event(type, data) {
  if (type === 'save') {
    save();
    return;
  }
  if (!view) return;
  if (type === 'teach') {
    queueLesson(data);
    return;
  }
  if (type === 'film') {
    pendingFilm = data;
    return;
  }
  if (type === 'discover') {
    discovered.push(data);
    return;
  }
  if (type === 'zone') {
    view.load();
    lastMap = -1;
    hover = null;
    notice(stages[game.zone]);
  }
  if (type === 'tip') notice(data);
  if (type === 'loot') {
    const r = relics[data];
    seenGear = false;
    selection = data;
    notice('Получено · ' + itemName(data, game.hero), rarities[r.rank][1]);
  }
  if (type === 'equip' && relics[data].slot === 0) {
    const btn = $('.skill[data-skill="0"]');
    btn.firstElementChild.remove();
    btn.insertAdjacentHTML('afterbegin', skillIcon(0));
  }
  if (type === 'level') notice('Уровень ' + data + '   ·   +1 очко талантов   [K]', '#ffda88', 6000);
  if (type === 'hit') number(data.e, data.n, data.crit ? '#ffc559' : '#fff0c8');
  if (type === 'hurt') {
    number(game.p, '−' + data, '#ff887b');
    $('#blood').style.opacity = 0.68;
    setTimeout(() => ($('#blood').style.opacity = 0), 235);
  }
  if (type === 'dead') openPanel('dead');
  if (type === 'story') story(data);
  audio.play(type, data);
  view.feedback(type, data);
}
function restart() {
  try {
    localStorage.removeItem(saveKey);
  } catch {
    storageOK = false;
  }
  clearInput();
  resetGuide();
  game = null;
  choose();
}
function clearInput() {
  keys.clear();
  mouse.left = false;
  hover = null;
  game?.stop();
}
function moveVector() {
  const x =
    Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  const z =
    Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  return { x: (z + x) * 0.7071, z: (z - x) * 0.7071 };
}
function direction() {
  const v = moveVector();
  if (v.x || v.z) return { x: game.p.x + v.x, z: game.p.z + v.z };
  return view.ground(mouse.x, mouse.y);
}
function nearestEnemy() {
  return [...game.enemies]
    .filter((e) => dist(e, game.p) < Math.max(game.reach + 0.3, 4))
    .sort((a, b) => dist(a, game.p) - dist(b, game.p))[0];
}
function underMouse() {
  let best = Infinity,
    target = null;
  for (const o of [...game.enemies, ...game.interactives]) {
    const boss = o.type === bossType,
      h = boss ? 3.85 : o.item != null ? 1.17 : o.id === 'gate' ? 4.96 : 2.3;
    const lo = view.screen(o.x, 0, o.z),
      hi = view.screen(o.x, h, o.z);
    const d = Math.hypot(mouse.x - lo.x, mouse.y - clamp(mouse.y, hi.y, lo.y));
    if (d < best && d < ((lo.y - hi.y) / h) * (boss ? 1.75 : 0.94)) {
      best = d;
      target = o;
    }
  }
  return target;
}
function keyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (['Space', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  audio.init();
  if (modal === 'starting') return;
  if (modal === 'choose') {
    if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) selectClass(Number(e.code.at(-1)) - 1);
    if (['ArrowLeft', 'ArrowRight'].includes(e.code))
      selectClass((picked + (e.code === 'ArrowLeft' ? 2 : 1)) % 3);
    if (e.code === 'Enter') begin();
    return;
  }
  if (modal === 'film') {
    if (['Escape', 'Enter', 'Space'].includes(e.code)) finishMovie();
    return;
  }
  if (modal === 'dead') {
    if (e.code === 'Enter') {
      game.respawn();
      closePanel();
    }
    return;
  }
  if (e.code === 'Escape') {
    if (modal) closePanel();
    else openPanel('pause');
    return;
  }
  if (modal === 'story' && (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space')) {
    closePanel();
    return;
  }
  if (e.code === 'KeyB' && entry) knownMonster = entry.id;
  const key = { KeyB: 'bestiary', KeyI: 'gear', KeyK: 'talent', KeyJ: 'journal', KeyM: 'map' }[e.code];
  if (key) {
    togglePanel(key);
    return;
  }
  if (modal) return;
  keys.add(e.code);
  if (e.code === 'KeyE') {
    if (game.near()) game.interact();
    else {
      const target = game.interactives
        .filter((o) => dist(o, game.p) < 6.3)
        .sort((a, b) => dist(a, game.p) - dist(b, game.p))[0];
      if (target) game.interact(target);
      else notice('Подойдите ближе к объекту');
    }
  }
  if (e.code === 'KeyQ') game.use(3);
  if (e.code === 'Space') game.use(2, direction());
  if (e.code === 'Digit1') game.use(1, nearestEnemy() || direction());
  if (e.code === 'KeyR') game.use(4, nearestEnemy() || direction());
}
function attachControls() {
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('resize', () => {
    if (!view || !game || modal === 'starting') return;
    view.resize();
    view.render(0);
    scaleUI();
    updateUI();
  });
  window.addEventListener('blur', () => {
    clearInput();
    save();
    if (!modal && game.enemies.some((e) => e.aggro)) openPanel('pause');
  });
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInput();
      save();
      audio.ctx?.suspend();
    } else if (audio.on) audio.ctx?.resume();
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerdown', () => audio.init(), true);
  document.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (!view || !game) return;
    if (e.target === view.canvas && !modal) {
      hover = underMouse();
      view.canvas.style.cursor = hover ? 'pointer' : 'crosshair';
    } else hover = null;
    showTip(e.target);
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) {
      b.blur();
      uiClick(b);
    } else if (e.target === $('#overlay') && modal !== 'dead') closePanel();
  });
  $('#scene').addEventListener('pointerdown', (e) => {
    if (modal) return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    hover = underMouse();
    const pt = view.ground(mouse.x, mouse.y);
    if (e.button === 2) {
      game.use(1, hover?.hp != null ? hover : pt);
      return;
    }
    if (e.button !== 0) return;
    if (e.shiftKey) {
      game.stop();
      mouse.left = true;
      game.use(0, pt);
    } else if (hover?.hp != null) {
      mouse.left = true;
      game.moveTo(hover, hover);
    } else if (hover) game.interact(hover);
    else if (walkable(game.zone, pt.x, pt.z)) game.moveTo(pt);
    else if (nearestEnemy()) {
      game.stop();
      mouse.left = true;
      game.use(0, pt);
    }
  });
  window.addEventListener('pointerup', () => (mouse.left = false));
  $('#scene').addEventListener(
    'wheel',
    (e) => {
      if (modal) return;
      e.preventDefault();
      view.zoom = clamp(view.zoom - e.deltaY * 0.00081, 0.72, 1.45);
      if (!view || !game || modal === 'starting') return;
      view.resize();
    },
    { passive: false },
  );
}
let previous = 0,
  acc = 0,
  uiClock = 0,
  autoSave = 0;
function frame(now) {
  const dt = Math.min((now - previous) * 0.001, 0.1);
  previous = now;
  if (pendingFilm != null && !modal) {
    const id = pendingFilm;
    pendingFilm = null;
    movie(id);
  }
  if (modal === 'choose' && threshold) threshold.draw(now * 0.001, dt);
  else if (modal === 'film') view.render(dt);
  else if (modal === 'bestiary') drawSpecimen(dt);
  else if (!modal) {
    acc += dt;
    const input = moveVector();
    input.attack = (mouse.left && (!game.target || input.x || input.z)) || keys.has('KeyF');
    if (input.attack) input.aim = nearestEnemy() || direction();
    while (acc >= 1 / 60 && !modal) {
      game.tick(1 / 60, input);
      acc -= 1 / 60;
    }
    view.render(dt);
    uiClock += dt;
    autoSave += dt;
    if (uiClock >= 0.026) {
      updateUI();
      uiClock = 0;
    }
    if (autoSave >= 5) {
      save();
      autoSave = 0;
    }
  }
  requestAnimationFrame(frame);
}
async function boot() {
  if (location.protocol === 'file:' && !$('#floorImage').src.startsWith('data:')) {
    location.replace('Ashen-Choir.html');
    return;
  }
  await Promise.all([
    textures(),
    valley.load(),
    houndKit.load().catch((err) => console.warn('Гончие · используются резервные модели', err)),
    keeperKit.load().catch((err) => console.warn('Храмовник · используется резервная модель', err)),
  ]);
  const data = readSave();
  attachControls();
  if (data) {
    game = new Campaign(data, event);
    view = new GameView(game, $('#scene'));
    initUI();
    if (!game.f.box) queueLesson('walk');
    else if (!game.armed) queueLesson('equip');
    else if (!game.f.lira) queueLesson('meet');
    view.render(0);
    updateUI();
  } else choose();
  $('#loading').hidden = true;
  requestAnimationFrame(frame);
}
boot().catch((err) => {
  console.error(err);
  $('#loading').textContent = 'Ошибка запуска. Проверьте доступность WebGL и файлов игры.';
});
