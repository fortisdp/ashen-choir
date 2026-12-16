'use strict';
// World coordinates live on the XZ plane. Each square is a two-metre deck plate.
const TAU = Math.PI * 2,
  clamp = (v, l, h) => Math.min(h, Math.max(l, v)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function randomStream(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
const rarities = [
  ['Обычный', '#d2d8da'],
  ['Необычный', '#82dfac'],
  ['Редкий', '#73bbff'],
  ['Эпический', '#cc93ff'],
  ['Легендарный', '#ffb450'],
];
const slots = ['Оружие', 'Броня', 'Шлем', 'Реликвия'];
const statsNames = { atk: 'Урон', armor: 'Защита', hp: 'Здоровье', crit: 'Шанс крита', mana: 'Энергия' };
const relics = [
  ['Клинок дозорного', 0, 0, { atk: 4 }],
  ['Латы изгнанника', 1, 0, { armor: 2 }],
  ['Кожаный капюшон', 2, 0, { hp: 8 }],
  ['Осколок звезды', 3, 1, { crit: 6, mana: 10 }],
  ['Певчий сплав', 0, 1, { atk: 9, crit: 3 }],
  ['Сталь кантора', 1, 2, { armor: 5, hp: 18 }],
  ['Венец скитальца', 2, 1, { hp: 16, armor: 1 }],
  ['Язык пламени', 0, 2, { atk: 14, crit: 6 }],
  ['Венец аббата', 2, 2, { hp: 22, mana: 20 }],
  ['Память Веспера', 3, 3, { crit: 14, atk: 6, mana: 20 }],
  ['Панцирь регента', 1, 3, { armor: 8, hp: 28 }],
  ['Глас рассвета', 0, 4, { atk: 25, crit: 15, hp: 30 }],
  ['Сердце кузнеца', 3, 2, { hp: 24, crit: 9 }],
  ['Терновый нимб', 2, 3, { hp: 30, armor: 3, crit: 5 }],
  ['Линза затмения', 3, 3, { mana: 40, armor: 4, atk: 10 }],
].map(([name, slot, rank, stats]) => ({ name, slot, rank, stats }));
const talents = [
  ['Заточка', 'Урон оружия +6', 'sword', -1],
  ['Резонанс', 'Урон умения ПКМ +60%', 'pulse', -1],
  ['Бастион', 'Здоровье +35, защита +2', 'armor', -1],
  ['Приговор', 'Шанс крита +18%', 'star', 0],
  ['Эхо', 'Умение ПКМ стоит на 12 ед. меньше. Перезарядка быстрее на 1 с', 'echo', 1],
  ['Свет внутри', 'Каждая победа восстанавливает 18 здоровья', 'heart', 2],
];
const stages = ['Двор паломников', 'Крипта хора'];
const expLevels = [0, 50, 125, 235, 375, 535, 745];
const entities = [
  ['lira', 0, 0.35, -4.15, 'Сестра Лира'],
  ['box', 0, 8, -1.25, 'Дорожный сундук'],
  ['forge', 0, -24, 0, 'Алтарь углей'],
  ['archive', 0, 0, -24, 'Алтарь памяти'],
  ['log1', 0, -22, 5, 'Дневник кузнеца'],
  ['log2', 0, 5, -22, 'Свиток кантора'],
  ['gate', 0, -25, -25, 'Крипта хора'],
  ['exit', 1, 3, 3, 'Вернуться во двор'],
  ['core', 1, -16, -16, 'Сердце хора'],
  ['cache', 1, -11, -18, 'Реликварий'],
].map(([id, zone, x, z, name]) => ({ id, zone, x, z, name }));
function buildDeck(zone) {
  const cells = new Map();
  function rect(x, z, w, d, kind) {
    for (let a = x - w; a <= x + w; a++)
      for (let b = z - d; b <= z + d; b++) cells.set(a + ',' + b, { x: a * 2, z: b * 2, kind });
  }
  if (zone === 0) {
    rect(6, 0, 2, 1, 'approach');
    rect(-5, 0, 3, 1, 'bridge');
    rect(0, -5, 1, 3, 'bridge');
    rect(-11, -6, 1, 3, 'bridge');
    rect(-6, -11, 3, 1, 'bridge');
    rect(0, 0, 3, 3, 'start');
    rect(-11, 0, 3, 3, 'forge');
    rect(0, -11, 3, 3, 'archive');
    rect(-11, -11, 3, 3, 'gate');
  } else {
    rect(0, 0, 2, 2, 'entry');
    rect(-4, 0, 2, 1, 'bridge');
    rect(-7, -3, 1, 3, 'bridge');
    rect(-7, 0, 2, 2, 'crypt');
    rect(-7, -7, 3, 3, 'boss');
  }
  return cells;
}
const decks = [buildDeck(0), buildDeck(1)];
const tileAt = (zone, x, z) => decks[zone].get(Math.round(x / 2) + ',' + Math.round(z / 2));
function walkable(zone, x, z, r = 0.46) {
  for (let a of [-r, r]) for (let b of [-r, r]) if (!tileAt(zone, x + a, z + b)) return false;
  return true;
}
// Shared by the scenery builder and navigation so artists can move landmarks safely.
function fixtures(zone, { brazier, tower, altar, arch }) {
  if (zone === 0) {
    brazier(10, 2.49, 1);
    brazier(13.7, -2.49, 1);
    arch(-5.33, -5.33);
    arch(-26, -26);
    for (const k of [0, 1]) {
      const t = (x, z) => (k ? [z, x] : [x, z]);
      tower(...t(-5.88, -3.55), 4.38);
      tower(...t(-5.95, 4.16), 4.61, true);
      brazier(...t(-4.15, -2.11), 0.97);
      brazier(...t(-4.69, 2.99), 1.28);
      brazier(...t(5.1, 2.34), 1.01);
      tower(...t(6.12, -3.48), 2.42);
      tower(...t(6.07, 3.39), 1.9, true);
      for (const n of [-22, 0])
        for (const j of [-1, 1]) {
          brazier(...t(-15.78, n + j * 3.46), 1, true);
          tower(...t(-28, n + j * 5.55), 4.91, !k);
        }
      tower(...t(-26, 4.18), 4.5, !k);
      brazier(...t(-19, 4));
      brazier(...t(-26, -2.83));
      for (let i = 0; i < 3; i++) brazier(...t(-16.213 - i * 3.7, -27.67), 1.4, true);
    }
    altar('forge', -24, 0);
    altar('archive', 0, -24);
  } else {
    altar('core', -16, -16);
    arch(-18.6, -18.6);
    for (const [x, z] of [
      [-4, -4],
      [2, -4],
      [-18, 3],
      [-18, -3],
      [-10, 3],
      [-20, -10],
      [-10, -20],
      [4, -3],
      [-15, -20],
      [-20, -15],
    ]) {
      tower(x, z, 4, true);
      brazier(x + 0.7, z + 0.61, 1);
    }
    for (let j = 0; j < 4; j++) brazier(-9, -18 + j * 3, 0.77, true);
  }
}
const obstacles = [0, 1].map((zone) => {
  const out = [],
    add = (x, z, r) => out.push({ x, z, r });
  fixtures(zone, {
    brazier: (x, z, h, small) => add(x, z, small ? 0.26 : 0.42),
    tower: (x, z) => add(x, z, 0.73),
    altar: (id, x, z) => add(x, z, 0.83),
    arch: (x, z) => {
      for (let j = -2; j <= 2; j++) add(x + j * 0.76, z - j * 0.76, 0.47);
    },
  });
  if (!zone)
    for (let j = 0; j < 5; j++) {
      add(-27.62, -2.4 + j * 1.13, 0.5);
      add(-2.4 + j * 1.13, -27.62, 0.5);
    }
  return out;
});
function clearDeck(zone, x, z, r = 0.46) {
  if (!walkable(zone, x, z, r)) return false;
  for (const o of obstacles[zone]) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (r + o.r) ** 2) return false;
  return true;
}
function visiblePath(zone, a, b, r = 0.46) {
  const n = Math.ceil(dist(a, b) / 0.21);
  for (let i = 1; i <= n; i++)
    if (!clearDeck(zone, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, r)) return false;
  return true;
}
// Cache half-metre waypoints. Straight segments take priority, then smooth the grid path.
const nav = decks.map((deck, zone) => {
  const nodes = new Map(),
    key = (x, z) => x * 512 + z * 2;
  for (const c of deck.values())
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const x = c.x + i / 2,
          z = c.z + j / 2;
        if (clearDeck(zone, x, z, 0.5)) nodes.set(key(x, z), { x, z, adj: [] });
      }
  for (const n of nodes.values())
    for (const [i, j] of [
      [0, 0.5],
      [0, -0.5],
      [0.5, 0],
      [-0.5, 0],
    ]) {
      const next = nodes.get(key(n.x + i, n.z + j));
      if (next && clearDeck(zone, n.x + i / 2, n.z + j / 2, 0.485)) n.adj.push(next);
    }
  return Array.from(nodes.values());
});
function route(zone, a, b) {
  if (!tileAt(zone, b.x, b.z)) return [];
  if (visiblePath(zone, a, b)) return [b];
  let start,
    best = Infinity;
  for (const n of nav[zone]) {
    const d = (a.x - n.x) ** 2 + (a.z - n.z) ** 2;
    if (d < best && d < 3 && visiblePath(zone, a, n)) {
      start = n;
      best = d;
    }
  }
  if (!start) return [];
  const queue = [start],
    prev = new Map([[start, null]]);
  let end = start;
  best = Infinity;
  for (const n of queue) {
    const d = (b.x - n.x) ** 2 + (b.z - n.z) ** 2;
    if (d < best) {
      best = d;
      end = n;
      if (d < 0.067) break;
    }
    for (const next of n.adj)
      if (!prev.has(next)) {
        prev.set(next, n);
        queue.push(next);
      }
  }
  const path = visiblePath(zone, end, b) ? [b] : [];
  for (let n = end; n; n = prev.get(n)) path.unshift({ x: n.x, z: n.z });
  const out = [];
  let anchor = a;
  for (let i = 0; i < path.length; i++) {
    if (i + 1 === path.length || !visiblePath(zone, anchor, path[i + 1], 0.48)) {
      anchor = path[i];
      out.push(anchor);
    }
  }
  return out;
}
const bossType = 12;
function newCampaign(hero = 0) {
  const enemies = [];
  function mob(zone, x, z, type, item = -1, guard = '') {
    const { name, hp, damage, speed, range, xp } = beasts[type];
    enemies.push({
      id: 'e' + enemies.length,
      zone,
      x,
      z,
      ox: x,
      oz: z,
      type,
      item,
      name,
      hp,
      max: hp,
      damage,
      speed,
      range,
      xp,
      guard,
      cd: 0.75,
      wind: 0,
      flash: 0,
      angle: 0.78,
      turn: 0,
      phase: 1,
    });
  }
  mob(0, -10, 1, 0, 1);
  mob(0, 1, -10, 3, 2);
  for (const [id, k] of [
    ['forge', 0],
    ['archive', 1],
  ]) {
    const add = (x, z, t, i) => mob(0, k ? z : x, k ? x : z, t, i, id);
    add(-16.9, -1, k ? 6 : 1, k ? 6 : 4);
    add(-21, 2, k ? 9 : 4);
    add(-21.9, -2, k ? 7 : 3, k ? 8 : 5);
    add(-25, 2, k ? 8 : 2);
    mob(0, k ? -11 : -22, k ? -22 : -11, k ? 10 : 5, k ? 12 : 7);
  }
  mob(0, -20, -18, 4, 3);
  mob(0, -18, -21, 6);
  mob(0, -22, -22, 11, 10, 'gate');
  mob(0, -25, -20, 9);
  mob(1, -7.7, 0, 1);
  mob(1, -10, -1, 7);
  mob(1, -13, 1, 5, 13);
  mob(1, -14, -5, 10);
  mob(1, -15, -15, bossType, 11, 'boss');
  return {
    hero,
    zone: 0,
    player: {
      x: 12,
      z: 0,
      angle: -Math.PI / 2,
      hp: classes[hero].hp,
      mana: classes[hero].energy,
      xp: 0,
      level: 1,
      pots: 0,
      skills: [],
      equipped: [null, null, null, null],
      bag: [],
    },
    flags: {},
    drops: [],
    enemies,
    seen: {},
    kills: 0,
    book: {},
    lessons: [],
    tutorial: true,
    films: [],
  };
}
const point = (o) => ({ x: o.x, z: o.z });
const towards = (origin, angle, len) => ({
  x: origin.x + Math.sin(angle) * len,
  z: origin.z + Math.cos(angle) * len,
});
const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
function insideMark(h, p) {
  if (h.shape === 'line') {
    const a = p.x - h.x,
      b = p.z - h.z,
      c = Math.cos(h.angle),
      s = Math.sin(h.angle);
    return Math.abs(a * c - b * s) < h.width && Math.abs(a * s + b * c) < h.r;
  }
  const d = dist(h, p);
  return d < h.r && d >= (h.inner || 0);
}
class Campaign {
  constructor(data = newCampaign(), notify = () => {}) {
    this.s = data;
    this.p = data.player;
    this.emit = notify;
    this.path = [];
    this.time = 0;
    this.cd = [0, 0, 0, 0, 0];
    this.combo = 0;
    this.lastHit = -2;
    this.counter = 0;
    this.clearCombat();
    this.refresh();
    this.sync();
  }
  clearCombat() {
    this.stop();
    this.combo = 0;
    this.lastHit = -2;
    this.moving = false;
    this.counterReady = false;
    this.swing = this.dash = this.safe = this.power = this.slow = this.bleed = this.shield = this.cast = 0;
    this.marks = [];
    this.bolts = [];
    this.pending = [];
    this.cd.fill(0);
    this.nextStorm = 0;
    this.nextBleed = 0;
    for (const e of this.s.enemies) {
      e.wind = e.stun = e.slow = e.leap = e.flash = e.air = e.rooted = e.strike = 0;
      if (e.zone === this.zone && e.seal && e.hp > 0) this.mark(e, e, 5.65, 4.4, { seal: true });
      e.volley = null;
      e.times = 0;
      e.waypoint = null;
      e.aggro = false;
      e.reroute = 0;
      e.cd = 0.8;
    }
  }
  get hero() {
    return this.s.hero;
  }
  get cls() {
    return classes[this.hero];
  }
  get armed() {
    return this.p.equipped[0] != null;
  }
  get reach() {
    return this.armed ? this.cls.range : 1.9;
  }
  get f() {
    return this.s.flags;
  }
  get area() {
    return (
      { forge: 'Литейная', archive: 'Архив', gate: 'Врата хора', approach: 'Мост изгнанников' }[
        tileAt(this.zone, this.p.x, this.p.z)?.kind
      ] || stages[this.zone]
    );
  }
  get zone() {
    return this.s.zone;
  }
  get beacons() {
    return +!!this.f.forge + +!!this.f.archive;
  }
  get notes() {
    return +!!this.f.log1 + +!!this.f.log2;
  }
  get points() {
    return this.p.level - 1 - this.p.skills.length;
  }
  skill(i) {
    return this.p.skills.includes(i);
  }
  stats(gear = this.p.equipped) {
    const n = this.p.level - 1,
      st = {
        hp: this.cls.hp + n * 10,
        mana: this.cls.energy + n * 4,
        atk: [13, 10, 13][this.hero] + 2 * n,
        armor: this.hero === 0 ? 2 : 0,
        crit: 5,
      };
    for (const id of gear) if (id != null) for (const [k, v] of Object.entries(relics[id].stats)) st[k] += v;
    if (this.skill(0)) st.atk += 6;
    if (this.skill(2)) {
      st.hp += 35;
      st.armor += 2;
    }
    if (this.skill(3)) st.crit += 18;
    return st;
  }
  refresh() {
    this.st = this.stats();
    this.p.hp = Math.min(this.p.hp, this.st.hp);
    this.p.mana = Math.min(this.p.mana, this.st.mana);
    this.cost = this.skill(4) ? 16 : 28;
    this.rates = [this.cls.attack, this.skill(4) ? 2.6 : 3.6, 1.85, 5, 11];
  }
  sync() {
    this.enemies = this.s.enemies.filter((e) => e.zone === this.zone && e.hp > 0);
    this.objects = entities.filter(
      (e) => e.zone === this.zone && (!this.f[e.id] || ['lira', 'exit', 'gate', 'core'].includes(e.id)),
    );
    this.loot = this.s.drops.filter((e) => e.zone === this.zone);
    this.interactives = [...this.loot, ...this.objects];
  }
  objective() {
    if (this.f.done) return ['Чёрное солнце', 'Акт I завершён'];
    if (!this.f.box) return ['Первый огонь', 'Откройте дорожный сундук'];
    if (!this.armed) return ['Первый огонь', 'Наденьте оружие в рюкзаке  ·  I'];
    if (!this.f.lira) return ['Слово певчей', 'Поговорите с Лирой во дворе'];
    if (this.beacons < 2) return ['Два алтаря', 'Пробудите алтари  ·  ' + this.beacons + ' / 2'];
    if (!this.zone)
      return [
        'Последний звон',
        this.enemies.some((e) => e.guard === 'gate') ? 'Победите грифа у врат' : 'Войдите в Крипту хора',
      ];
    return ['Последний звон', this.f.boss ? 'Коснитесь Сердца хора' : 'Одолейте Малха'];
  }
  marked(id) {
    if (this.f.done) return false;
    if (!this.f.box) return id === 'box';
    if (!this.f.lira) return this.armed && id === 'lira';
    if (this.beacons < 2) return ['forge', 'archive'].includes(id) && !this.f[id];
    return this.zone ? id === (this.f.boss ? 'core' : 'boss') : id === 'gate';
  }
  teach(key) {
    if (this.s.lessons.includes(key)) return;
    this.s.lessons.push(key);
    if (this.s.tutorial) this.emit('teach', key);
  }
  encounter(e) {
    if (e.seal || this.s.book[e.type]) return;
    this.s.book[e.type] = { kills: 0, read: false };
    this.emit('discover', e.type);
    this.emit('save');
  }
  gain(xp) {
    const p = this.p;
    p.xp += xp;
    if (p.xp >= expLevels[p.level]) {
      while (p.xp >= expLevels[p.level]) p.level++;
      this.refresh();
      p.hp = this.st.hp;
      p.mana = this.st.mana;
      this.emit('level', p.level);
      this.teach('talent');
      if (p.level >= 2) this.teach('power');
    }
  }
  equip(id) {
    const p = this.p,
      i = p.bag.indexOf(id);
    if (i < 0) return;
    const slot = relics[id].slot,
      old = p.equipped[slot],
      prev = this.st;
    p.bag.splice(i, 1);
    if (old != null) p.bag.push(old);
    p.equipped[slot] = id;
    this.refresh();
    p.hp += Math.max(0, this.st.hp - prev.hp);
    p.mana += Math.max(0, this.st.mana - prev.mana);
    if (this.armed && !this.f.gear) {
      this.f.gear = true;
      this.teach('meet');
    }
    this.emit('equip', id);
    this.emit('save');
  }
  learn(id) {
    if (!this.points || this.skill(id) || (talents[id][3] >= 0 && !this.skill(talents[id][3]))) return;
    const hp = this.st.hp;
    this.p.skills.push(id);
    this.refresh();
    this.p.hp += this.st.hp - hp;
    this.emit('learn', id);
    this.emit('save');
  }
  give(id) {
    this.p.bag.push(id);
    this.emit('loot', id);
  }
  travel(zone) {
    this.s.zone = zone;
    this.clearCombat();
    Object.assign(this.p, zone ? { x: 0, z: 0, angle: -2.35 } : { x: -22, z: -22, angle: 0.8 });
    this.sync();
    this.safe = 1;
    this.emit('zone');
    if (zone) this.teach('descent');
    this.emit('save');
  }
  stop() {
    this.path = [];
    this.target = null;
  }
  near() {
    return this.interactives
      .filter((o) => dist(this.p, o) < (o.item != null ? 2.3 : 2.85))
      .sort((a, b) => (a.item == null) - (b.item == null) || dist(a, this.p) - dist(b, this.p))[0];
  }
  interact(o = this.near()) {
    if (!o || !this.interactives.includes(o)) return;
    this.stop();
    const f = this.f,
      id = o.id;
    if (dist(o, this.p) > 2.85) {
      this.moveTo(o, o);
      return;
    }
    if (o.item != null) {
      this.s.drops.splice(this.s.drops.indexOf(o), 1);
      this.give(o.item);
    } else if (id === 'lira') {
      if (!this.armed) return this.emit('tip', this.objective()[1]);
      if (!f.lira) {
        f.lira = true;
        this.emit('story', 'intro');
        this.teach('map');
      } else {
        this.p.hp = this.st.hp;
        this.p.pots = 3;
        this.emit('story', 'lira');
      }
    } else if (id === 'box' || id === 'cache') {
      f[id] = true;
      this.give(id === 'box' ? 0 : 14);
      this.p.pots = 3;
      if (id === 'box') this.teach('equip');
    } else if (id === 'log1' || id === 'log2') {
      f[id] = true;
      if (this.notes === 2) {
        this.give(9);
        this.gain(40);
      }
      this.emit('story', id);
    } else if (id === 'forge' || id === 'archive') {
      if (!f.lira) return this.emit('tip', 'Сперва найдите Лиру во дворе');
      const count = this.enemies.filter((e) => e.guard === id).length;
      if (count) return this.emit('tip', 'Устраните охрану алтаря · Осталось ' + count);
      f[id] = true;
      this.gain(35);
      this.p.pots = 3;
      if (this.beacons === 2) this.emit('film', 1);
      else this.emit('story', id);
    } else if (id === 'gate') {
      if (this.beacons < 2) return this.emit('tip', 'Зажгите оба алтаря');
      if (this.enemies.some((e) => e.guard === 'gate')) return this.emit('tip', 'Убейте обсидианового грифа');
      this.travel(1);
    } else if (id === 'exit') this.travel(0);
    else if (id === 'core') {
      if (!f.boss) return this.emit('tip', 'Звонарь охраняет Сердце');
      if (!f.done) {
        f.done = true;
        this.gain(80);
      }
      this.emit('story', 'end');
    }
    this.sync();
    this.emit('save');
  }
  moveTo(v, target = null) {
    this.stop();
    this.path = route(this.zone, this.p, v);
    this.target = target;
    if (this.path.length) this.emit('click', v);
  }
  move(o, dx, dz) {
    if (clearDeck(this.zone, o.x + dx, o.z)) o.x += dx;
    if (clearDeck(this.zone, o.x, o.z + dz)) o.z += dz;
  }
  closest(origin = this.p, range = this.reach) {
    return this.enemies
      .filter((e) => dist(e, origin) <= range && visiblePath(this.zone, origin, e, 0))
      .sort((a, b) => dist(a, origin) - dist(b, origin))[0];
  }
  hit(e, base) {
    if (e.hp <= 0) return;
    this.encounter(e);
    const p = this.p,
      crit = Math.random() * 100 < this.st.crit;
    if (e.type === 4 && !e.wind && !e.stun && Math.cos(e.angle - bearing(e, p)) > 0.14) base *= 0.35;
    const n = Math.round(base * (crit ? 1.8 : 1) * (0.94 + Math.random() * 0.12));
    e.hp = Math.max(0, e.hp - n);
    e.flash = 0.17;
    this.emit('hit', { e, n, crit });
    if (e.hp > 0) return;
    this.marks = this.marks.filter((h) => h.owner !== e.id || h.pool);
    if (this.target === e) this.stop();
    this.sync();
    this.emit('kill', e);
    if (e.seal) {
      const boss = this.enemies.find((o) => o.type === bossType);
      if (boss) {
        this.hit(boss, 80);
        if (!this.enemies.some((t) => t.seal)) {
          boss.stun = 1.8;
          boss.wind = 0;
          this.marks = this.marks.filter((h) => h.owner !== boss.id);
        }
      }
      return;
    }
    this.s.book[e.type].kills++;
    this.s.kills++;
    this.gain(e.xp);
    if (this.skill(5)) p.hp = Math.min(this.st.hp, p.hp + 18);
    if (e.item >= 0) {
      this.s.drops.push({
        id: 'd' + e.id,
        zone: this.zone,
        x: e.x,
        z: e.z,
        item: e.item,
        name: itemName(e.item, this.hero),
      });
      this.teach('collect');
    }
    if (e.type === bossType) {
      this.f.boss = true;
      this.marks = [];
      this.bleed = 0;
      this.stop();
      this.s.enemies = this.s.enemies.filter((o) => !o.seal);
      this.teach('end');
      this.emit('film', 2);
    }
    this.sync();
    this.emit('save');
  }
  harm(n) {
    if (this.safe > 0 || this.p.hp <= 0) return;
    const damage = Math.max(
      2,
      Math.round((n - this.st.armor) * (this.hero === 0 && this.power > 0 ? 0.4 : 1)),
    );
    const d = Math.max(0, damage - this.shield);
    this.shield = Math.max(0, this.shield - damage);
    this.p.hp = Math.max(0, this.p.hp - d);
    this.emit('hurt', d);
    if (!this.p.hp) {
      this.stop();
      this.emit('dead');
    }
  }
  respawn() {
    this.p.hp = this.st.hp;
    this.p.mana = this.st.mana;
    this.p.pots = this.f.box ? 3 : 0;
    this.s.enemies = this.s.enemies.filter((o) => !o.seal);
    this.clearCombat();
    this.sync();
    this.safe = 1.6;
    Object.assign(this.p, { x: this.f.box || this.zone ? 0 : 12, z: 0, angle: 0.12 });
    for (const e of this.enemies) Object.assign(e, { x: e.ox, z: e.oz, hp: e.max, phase: 1, turn: 0 });
    this.emit('zone');
    this.emit('save');
  }

  use(i, aim) {
    const p = this.p;
    if (p.hp <= 0 || this.cd[i] > 0 || this.dash > 0) return;
    if ((i === 1 || i === 4) && !this.armed) return this.emit('tip', 'Сначала наденьте оружие  ·  I');
    if (i === 3) {
      if (!p.pots || p.hp === this.st.hp)
        return this.emit('tip', !p.pots ? 'Нет фляг' : 'Здоровье уже полное');
      p.pots--;
      p.hp = Math.min(this.st.hp, p.hp + Math.ceil(this.st.hp * 0.55));
      this.emit('heal');
    } else if (i === 2) {
      if (aim) p.angle = bearing(p, aim);
      this.stop();
      this.dash = 0.215;
      this.safe = 0.37;
      this.emit('dash');
      this.f.dodged = true;
    } else {
      const target = aim || this.closest(p, 9) || towards(p, p.angle, 3),
        angle = bearing(p, target);
      p.angle = angle;
      if (i === 4) {
        if (p.level < 2) return this.emit('tip', 'Способность откроется на уровне 2');
        this.power = 5;
        this.nextStorm = 0;
        this.snare = dist(target, p) < 9 ? point(target) : towards(p, angle, 8);
        this.f.power = true;
        this.emit('power', this.hero);
        if (this.hero === 0) {
          this.shield = Math.max(this.shield, 24);
          this.counterReady = true;
        }
      } else if (i === 1) {
        if (p.mana < this.cost) return this.emit('tip', 'Недостаточно энергии');
        p.mana -= this.cost;
        this.f.special = true;
        this.cast = 0.42;
        const damage = this.st.atk * (this.skill(1) ? 1.6 : 1);
        const pos = dist(p, target) < 8 ? point(target) : towards(p, angle, 8);
        this.emit('pulse', { pos, angle });
        if (this.hero === 0) this.pending.push({ kind: 'sun', at: 0.19, damage: damage * 2.45 });
        if (this.hero === 1) {
          const group = ++this.counter;
          for (let a = -3; a <= 3; a++) this.arrow(angle + a * 0.172, damage * 1.45, true, group);
        }
        if (this.hero === 2)
          this.marks.push({
            id: ++this.counter,
            ...pos,
            r: 3.4,
            duration: 0.48,
            wait: 0.48,
            friendly: true,
            damage: damage * 3.4,
          });
      } else {
        this.combo = this.time - this.lastHit > 1.2 ? 0 : (this.combo + 1) % 3;
        this.swing = this.cls.attack * 0.93;
        this.lastHit = this.time;
        this.emit('swing', this.combo);
        this.pending.push({
          kind: 'basic',
          at: this.cls.attack * 0.32,
          angle,
          target: target.id,
          combo: this.combo,
          armed: this.armed,
          damage: this.armed ? this.st.atk : 5,
        });
      }
    }
    this.cd[i] = this.rates[i];
  }
  arrow(angle, damage, pierce = false, group = 0) {
    this.bolts.push({
      ...point(this.p),
      angle,
      damage,
      pierce,
      group,
      hit: [],
      id: ++this.counter,
      left: 10.3,
    });
  }
  resolve(a) {
    const p = this.p,
      third = a.combo === 2;
    if (a.kind === 'sun') {
      this.emit('nova', p);
      for (const e of this.enemies)
        if (dist(e, p) < 4.65 && visiblePath(this.zone, p, e, 0)) {
          if (!e.seal && e.type !== bossType) {
            e.stun = 1;
            e.wind = e.leap = e.air = 0;
            this.marks = this.marks.filter((h) => h.owner !== e.id || h.pool);
          }
          this.hit(e, a.damage);
        }
      return;
    }
    const t = this.enemies.find((e) => e.id === a.target);
    if (t && dist(t, p) < this.reach + 1) a.angle = bearing(p, t);
    if (a.armed && this.hero === 1) this.arrow(a.angle, a.damage * (third ? 1.6 : 1), third);
    else if (a.armed && this.hero === 2) {
      let start = p,
        end = t || this.closest(),
        hit = [];
      if (!end) this.emit('arc', { from: p, to: towards(p, a.angle, 6) });
      for (let k = 0; k < 3 && end; k++) {
        if (dist(start, end) > (k === 0 ? 8 : 3.8) || !visiblePath(this.zone, start, end, 0)) break;
        this.emit('arc', { from: start, to: end });
        this.hit(end, a.damage * (third ? 2 : 1) * 0.78 ** k);
        hit.push(end);
        start = end;
        end = this.enemies.filter((o) => !hit.includes(o)).sort((l, r) => dist(l, start) - dist(r, start))[0];
      }
      if (hit.length) p.mana = Math.min(this.st.mana, p.mana + 7);
    } else {
      this.emit('slash', a);
      let count = 0;
      for (const e of this.enemies)
        if (
          dist(e, p) < this.reach + (e.type === bossType ? 1.02 : 0.53) &&
          (third || Math.cos(bearing(p, e) - a.angle) > -0.12 || dist(p, e) < 1.25)
        ) {
          count++;
          this.hit(e, a.damage * (third ? 1.65 : 1));
        }
      if (count) {
        if (third && a.armed) this.shield = Math.min(24, this.shield + 12);
        p.mana = Math.min(this.st.mana, p.mana + 7);
        if (this.power > 0 && this.counterReady) {
          this.counterReady = false;
          this.resolve({ kind: 'sun', damage: this.st.atk * 2 });
        }
      }
    }
  }
  effects(dt) {
    const p = this.p;
    for (const t of this.pending) {
      t.at -= dt;
      if (t.at <= 0) this.resolve(t);
    }
    this.pending = this.pending.filter((t) => t.at > 0);
    for (const b of this.bolts) {
      const pos = towards(b, b.angle, 19 * dt);
      Object.assign(b, pos);
      b.left -= 19 * dt;
      if (!clearDeck(this.zone, b.x, b.z, 0)) b.left = 0;
      for (const e of this.enemies) {
        if (b.left <= 0 || dist(e, b) > (e.type === bossType ? 1.12 : 0.68) || b.hit.includes(e.id)) continue;
        b.hit.push(e.id);
        if (b.group && b.group === e.volley && e.times >= 3) continue;
        e.times = b.group === e.volley ? e.times + 1 : 1;
        e.volley = b.group;
        this.hit(e, b.damage);
        if (!b.group) p.mana = Math.min(this.st.mana, p.mana + 5);
        if (!b.pierce) b.left = 0;
      }
    }
    this.bolts = this.bolts.filter((b) => b.left > 0);
    if (this.power > 0 && this.hero !== 0 && (this.nextStorm -= dt) <= 0) {
      this.nextStorm = 0.5;
      const center = this.hero === 2 ? p : this.snare;
      this.emit('vortex', center);
      for (const e of this.enemies)
        if (dist(e, center) < (this.hero === 2 ? 4.2 : 3.35)) {
          if (this.hero === 1 && e.type !== bossType) e.rooted = 0.62;
          if (this.hero === 2) this.emit('arc', { from: p, to: e });
          this.hit(e, this.st.atk * (this.hero === 2 ? 0.68 : 0.52));
        }
    }
    if (this.bleed > 0 && (this.nextBleed -= dt) <= 0) {
      this.harm(6);
      this.nextBleed = 1;
    }
    for (const h of [...this.marks]) {
      if (!this.marks.includes(h)) continue;
      h.wait -= dt;
      if (h.wait > 0) continue;
      if (h.friendly) {
        this.emit('thunder', h);
        for (const e of this.enemies)
          if (dist(e, h) < h.r) {
            this.hit(e, h.damage);
            e.slow = 2.8;
          }
      } else {
        const owner = this.enemies.find((e) => e.id === h.owner);
        if (!h.pool && owner) {
          owner.strike = 0.36;
          this.emit('strike', { ...h, source: owner });
        }
        if (h.heal) {
          for (const e of this.enemies)
            if (e !== owner && dist(e, h) < h.r) e.hp = Math.min(e.max, e.hp + 28);
        } else if (insideMark(h, p) && this.safe <= 0) {
          this.harm(h.damage);
          this.safe = 0.18;
          if (h.ice) this.slow = 2;
          if (h.bite) {
            this.bleed = 3;
            this.nextBleed = 0.8;
          }
        }
        if (h.poison && !h.pool) {
          h.pool = true;
          h.ticks = 6;
          h.damage = 8;
        }
        if (h.pool && --h.ticks > 0) {
          h.wait = h.duration = 0.74;
          continue;
        }
        if (owner?.seal) {
          owner.hp = 0;
          if (this.target === owner) this.stop();
          this.sync();
        }
      }
      this.marks = this.marks.filter((a) => a !== h);
    }
  }
  mark(e, at, r, wait, opts = {}) {
    const h = {
      id: ++this.counter,
      owner: e.id,
      ...point(at),
      r,
      wait,
      duration: wait,
      damage: e.damage,
      ...opts,
    };
    this.marks.push(h);
    return h;
  }
  summon(e) {
    this.teach('seal');
    for (const k of [-1, 1]) {
      const a = towards(e, e.angle + k * 1.37, 2.82),
        pos = clearDeck(this.zone, a.x, a.z) ? a : towards(e, e.angle + k * 0.75, 1.54);
      const s = {
        ...pos,
        id: 'seal' + ++this.counter + '_' + this.time,
        ox: pos.x,
        oz: pos.z,
        zone: 1,
        type: 13,
        angle: 0,
        name: 'Печать Малха',
        hp: 50,
        max: 50,
        damage: 34,
        seal: true,
        flash: 0,
      };
      this.s.enemies.push(s);
      this.mark(s, s, 5.65, 4.4, { seal: true });
    }
    this.sync();
    this.emit('summon', e);
  }
  plan(e) {
    const p = this.p,
      d = dist(e, p),
      type = e.type,
      n = e.turn++,
      angle = e.angle;
    const mark = (a, r, w, opt) => this.mark(e, a, r, w, opt);
    const line = (a, len, w, time, center = e) =>
      mark(center, len, time, { shape: 'line', angle: a, width: w });
    const leap = (at, r, delay, opt) => {
      e.aim = point(at);
      e.leap = delay;
      e.origin = point(e);
      mark(at, r, delay, opt);
    };
    let delay = 0.77;
    e.cd = 1.4;
    e.attack = type === 0 ? 'bite' : type === 1 || type === 2 ? 'leap' : 'swing';
    switch (type) {
      case 0:
        delay = 0.54;
        mark(p, 1.22, delay);
        break;
      case 1:
        delay = 0.81;
        leap(p, 1.68, delay, { bite: true });
        break;
      case 2:
        delay = 1.06;
        if (n % 2) leap(p, 1.84, delay);
        else {
          e.attack = 'howl';
          mark(e, 5.8, delay, { inner: 1.74, ice: true });
        }
        break;
      case 3:
        mark(p, 1.57, delay);
        break;
      case 4:
        delay = 1.14;
        mark(towards(e, angle, 1), 2, delay);
        e.attack = 'bash';
        break;
      case 5:
        delay = 0.94;
        line(angle, 4, 0.94, delay);
        line(angle + Math.PI / 2, 4, 0.94, delay + 0.51);
        break;
      case 6:
        delay = 1;
        mark(p, 1.63, delay, { orb: true });
        break;
      case 7:
        delay = 1.11;
        mark(p, 2, delay, { poison: true });
        e.cd = 2.25;
        break;
      case 8:
        delay = 1.07;
        if (n % 2 && this.enemies.some((a) => a !== e && dist(a, e) < 5 && a.hp < a.max))
          mark(e, 5, delay, { heal: true });
        else mark(p, 2.07, delay, { orb: true });
        break;
      case 9:
        delay = 0.83;
        e.aim = towards(e, angle, d + 1);
        e.origin = point(e);
        e.leap = delay;
        line(angle, d / 2 + 1, 0.88, delay, towards(e, angle, d * 0.5));
        break;
      case 10:
        delay = 0.98;
        for (const k of [-1, 1]) mark(towards(p, angle + k * Math.PI * 0.5, 1.1), 1.7, delay, { ice: true });
        break;
      case 11:
        delay = 1.03;
        leap(p, 1.87, delay);
        mark(p, 4, delay + 0.66, { inner: 1.92 });
        break;
      case bossType: {
        delay = [0, 1.27, 1.09, 0.89][e.phase];
        e.cd = e.phase === 3 ? 0.63 : 1.06;
        const move = n % 3;
        e.attack = ['toll', 'choir', 'cross'][move];
        if (move === 0) mark(p, 2.56, delay);
        if (move === 1) mark(e, 9.25, delay, { inner: 2.9 });
        if (move === 2) for (let j = 0; j < 2; j++) line(angle + j * Math.PI * 0.5, 9.7, 1.1, delay);
        if (e.phase === 3) mark(p, 1.87, delay + 0.67, { damage: 25 });
        this.emit('bell', move);
        break;
      }
    }
    if (type < 3) this.emit('hound', e.attack);
    e.wind = e.duration = delay;
    e.aimAngle = angle;
    this.teach('dodge');
  }
  enemyTick(e, dt) {
    const p = this.p,
      d = dist(e, p),
      boss = e.type === bossType;
    e.flash = Math.max(0, (e.flash || 0) - dt);
    if (e.seal) return;
    for (const key of ['strike', 'rooted', 'stun', 'slow']) e[key] = Math.max(0, (e[key] || 0) - dt);
    e.moving = false;
    if (e.stun > 0) return;
    if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - dt);
      if (e.leap > 0) {
        const u = clamp(1 - e.wind / (e.duration * 0.64), 0, 1);
        this.move(
          e,
          (e.aim.x - e.origin.x) * (u - (e.air || 0)),
          (e.aim.z - e.origin.z) * (u - (e.air || 0)),
        );
        e.air = u;
        if (!e.wind) {
          e.air = 0;
          e.leap = 0;
        }
      }
      return;
    }
    e.cd = Math.max(0, e.cd - dt);
    if (d > 15 || (d > (boss ? 8 : 7.6) && !e.aggro)) {
      e.aggro = false;
      return;
    }
    if (!this.armed && !this.zone && p.x > 1.1 && p.z > -5) return;
    this.encounter(e);
    e.aggro = true;
    e.angle = bearing(e, p);
    if (boss) {
      this.teach('boss');
      const next = e.hp / e.max < 0.3 ? 3 : e.hp / e.max < 0.65 ? 2 : 1;
      if (next > e.phase) {
        e.phase = next;
        e.cd = 1.65;
        e.attack = 'choir';
        e.wind = e.duration = 1;
        this.emit('phase', e);
        this.summon(e);
        return;
      }
    } else {
      this.teach('attack');
      this.teach('special');
      this.teach('book');
    }
    const can = visiblePath(this.zone, e, p, 0.14);
    if (d < e.range && can && !e.cd) {
      this.plan(e);
      return;
    }
    if (e.rooted) return;
    const speed = e.speed * dt * (e.slow ? 0.44 : 1);
    if (!can || d > e.range * (boss ? 0.38 : 0.76)) {
      if (!can) {
        if (!e.waypoint || dist(e, e.waypoint) < 0.1 || this.time > e.reroute) {
          e.reroute = this.time + 0.42;
          e.waypoint = route(this.zone, e, p).find((n) => dist(n, e) > 0.13);
        }
        if (e.waypoint) e.angle = bearing(e, e.waypoint);
      }
      this.move(e, Math.sin(e.angle) * speed, Math.cos(e.angle) * speed);
      e.moving = true;
    } else if (d < 2.35 && e.type >= 6 && e.type <= 8) {
      this.move(e, -Math.sin(e.angle) * speed * 0.66, -Math.cos(e.angle) * speed * 0.66);
      e.moving = true;
    }
    for (const a of this.enemies)
      if (a !== e) {
        const h = dist(e, a);
        if (h < 1.33 && h > 0.001) this.move(e, ((e.x - a.x) / h) * dt * 1.45, ((e.z - a.z) / h) * dt * 1.45);
      }
  }
  tick(dt, input = {}) {
    const p = this.p;
    if (p.hp <= 0) return;
    this.time += dt;
    for (const k of ['safe', 'bleed', 'cast', 'power', 'swing', 'slow']) this[k] = Math.max(0, this[k] - dt);
    this.cd = this.cd.map((x) => Math.max(0, x - dt));
    p.mana = Math.min(this.st.mana, p.mana + dt * 5);
    this.moving = false;
    if (this.dash > 0) {
      const u = this.dash / 0.215;
      const len = (0.42 + 1.1 * Math.sin(Math.PI * u)) * dt * 17.2;
      this.move(p, Math.sin(p.angle) * len, Math.cos(p.angle) * len);
      this.dash -= dt;
    } else {
      let dx = input.x || 0,
        dz = input.z || 0;
      if (dx || dz) this.stop();
      const t = this.target;
      if (t) {
        if (t.hp != null && dist(t, p) < this.reach && visiblePath(this.zone, p, t, 0)) {
          this.use(0, t);
          this.path = [];
        } else if (t.hp == null && dist(t, p) < 2.25) {
          this.interact(t);
          return;
        } else if (!this.path.length || (t.hp != null && visiblePath(this.zone, p, t)))
          this.path = route(this.zone, p, t);
      }
      if (this.path.length) {
        dx = this.path[0].x - p.x;
        dz = this.path[0].z - p.z;
        if (Math.hypot(dx, dz) < 0.044) {
          this.path.shift();
          dx = 0;
          dz = 0;
        }
      }
      const d = Math.hypot(dx, dz);
      if (d > 0) {
        const n =
          Math.min(this.cls.speed * dt * (this.slow ? 0.61 : 1) * (this.swing > 0.16 ? 0.65 : 1), d) / d;
        this.move(p, dx * n, dz * n);
        this.moving = true;
        if (!this.swing) p.angle = Math.atan2(dx, dz);
      }
      if (input.attack) this.use(0, input.aim);
    }
    if (!this.f.box && dist(p, entities[1]) < 3.3) this.teach('chest');
    if (!this.f.box && p.x < 5) {
      p.x = 5;
      this.stop();
      this.teach('chest');
    }
    if (!this.armed && p.x < 4) {
      p.x = 4;
      this.stop();
      this.teach('equip');
    }
    for (const e of this.enemies) this.enemyTick(e, dt);
    this.effects(dt);
    if (p.hp < this.st.hp * 0.69) this.teach('flask');
  }
}
