'use strict';
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');
const ctx = vm.createContext({});
const { newCampaign, beasts, Campaign, route, walkable, entities, relics, decks } = vm.runInContext(
  fs.readFileSync(path.join(__dirname, '../js/lore.js'), 'utf8') +
    '\n' +
    fs.readFileSync(path.join(__dirname, '../js/game.js'), 'utf8') +
    '\nMath.random=randomStream(925);({newCampaign,beasts,Campaign,route,walkable,entities,relics,decks})',
  ctx,
);
for (let zone = 0; zone < 2; zone++) {
  for (let cell of decks[zone].values()) {
    assert(walkable(zone, cell.x, cell.z));
    assert(route(zone, { x: 0, z: 0 }, cell).length > 0);
  }
}
for (const hero of [0, 1, 2])
  for (const order of [
    ['forge', 'archive'],
    ['archive', 'forge'],
  ]) {
    let deaths = 0,
      story = [],
      g = new Campaign(newCampaign(hero), notify);
    function notify(type, id) {
      if (type === 'film') story.push('scene' + id);
      if (type === 'story') story.push(id);
      if (type === 'dead') deaths++;
    }
    function playUntil(fn, limit = 600) {
      while (!fn() && limit-- > 0) {
        g.tick(1 / 60);
        assert.ok(g.p.hp > 0, 'death ' + [g.hero, g.p.x, g.p.z, g.target?.name, g.s.kills]);
        if (g.p.hp < g.st.hp * 0.57 && g.p.pots) g.use(3);
      }
      assert.ok(fn(), 'timeout near ' + [g.p.x, g.p.z] + ' target ' + g.target?.id);
    }
    function use(id) {
      const obj = g.interactives.find((o) => o.id === id);
      assert.ok(obj, id);
      g.interact(obj);
      playUntil(() => !g.target, 1100);
    }
    function visit(x, z) {
      g.moveTo({ x, z });
      playUntil(() => !g.path.length, 1100);
      assert.ok(Math.hypot(g.p.x - x, g.p.z - z) < 0.3);
    }
    function fight() {
      const near = () =>
        g.enemies
          .filter((e) => Math.hypot(e.x - g.p.x, e.z - g.p.z) < 10)
          .sort((a, b) => Math.hypot(a.x - g.p.x, a.z - g.p.z) - Math.hypot(b.x - g.p.x, b.z - g.p.z))[0];
      for (let e = near(); e; e = near()) {
        g.moveTo(e, e);
        playUntil(() => {
          if (e.hp > 0 && Math.hypot(e.x - g.p.x, e.z - g.p.z) < 4.1 && g.cd[1] === 0 && g.p.mana >= g.cost)
            g.use(1, e);
          if (e.hp > 0 && g.p.level > 1 && !g.cd[4]) g.use(4, e);
          return e.hp === 0;
        }, 1800);
      }
      for (const d of [...g.loot])
        if (Math.hypot(d.x - g.p.x, d.z - g.p.z) < 15) {
          use(d.id);
          const item = relics[d.item],
            prior = g.p.equipped[item.slot];
          if (prior === null || relics[prior].rank < item.rank) g.equip(d.item);
        }
      for (const id of [0, 3, 1, 4, 2, 5]) if (g.points && !g.skill(id)) g.learn(id);
    }
    g.harm(999);
    assert.equal(deaths, 1);
    g.respawn();
    assert.equal(g.p.hp, g.st.hp);
    assert(g.p.equipped.every((i) => i == null));
    assert.equal(g.p.bag.length, 0);
    assert.equal(g.p.pots, 0);
    use('box');
    g.equip(0);
    assert(g.armed);
    use('lira');
    assert.equal(g.f.lira, true);

    g.use(2, { x: -10, z: 0 });
    playUntil(() => g.dash <= 0);
    assert(g.safe > 0);
    for (const id of order) {
      const left = id === 'forge';
      visit(left ? -10 : 0, left ? 0 : -10);
      fight();
      visit(left ? -20 : 0, left ? 0 : -20);
      fight();
      use(id);
      assert.equal(g.f[id], true);
      use(left ? 'log1' : 'log2');
      g = new Campaign(JSON.parse(JSON.stringify(g.s)), notify);
      assert(g.f[id]);
      visit(0, 0);
    }
    assert.equal(g.notes, 2);
    assert.equal(g.beacons, 2);
    assert(g.p.bag.includes(9));
    visit(-21, 0);
    visit(-22, -11);
    fight();
    visit(-22, -21);
    fight();
    use('gate');
    assert.equal(g.zone, 1);
    use('exit');
    assert.equal(g.zone, 0);
    use('gate');
    assert.equal(g.zone, 1);
    visit(-7, 0);
    fight();
    visit(-14, -9);
    fight();
    assert(g.f.boss);
    assert(g.p.equipped.includes(11));
    use('core');
    assert.equal(Object.keys(g.s.book).length, 13);
    assert(g.f.done);
    assert(story.includes('scene1') && story.includes('scene2'));
    assert.equal(story.at(-1), 'end');
    assert.equal(g.points, g.p.level - 1 - g.p.skills.length);
    console.log(
      g.cls.name,
      Object.keys(g.s.book).length,
      order.join(' → '),
      'OK, level',
      g.p.level,
      'kills',
      g.s.kills,
      'health',
      g.p.hp,
    );
  }
const game = new Campaign();
game.p.x = -25;
game.p.z = -25;
game.interact(entities.find((e) => e.id === 'gate'));
assert.equal(game.zone, 0);
game.learn(0);
assert.equal(game.skill(0), false);
game.gain(50);
game.learn(3);
assert.equal(game.skill(3), false);
game.learn(0);
assert.equal(game.skill(0), true);
game.p.pots = 3;
game.harm(70);
const hp = game.p.hp;
game.use(3);
assert(game.p.hp > hp);
assert.equal(game.p.pots, 2);
console.log('Gate, potion and talent prerequisites OK');

// Reload a fight with active seals, then resolve both outcomes.
for (const destroy of [true, false]) {
  const session = new Campaign();
  session.travel(1);
  const lord = session.enemies.find((e) => e.type === 12);
  session.summon(lord);
  const restored = new Campaign(JSON.parse(JSON.stringify(session.s)));
  const active = restored.enemies.filter((e) => e.seal);
  assert.equal(active.length, 2);
  assert.equal(restored.marks.filter((m) => m.seal).length, 2);
  const malch = restored.enemies.find((e) => e.type === 12);
  if (destroy) {
    for (const seal of active) restored.hit(seal, 500);
    assert(malch.hp < malch.max);
    assert(malch.stun > 0);
  } else {
    restored.target = active[0];
    restored.effects(5);
    assert.equal(restored.target, null);
  }
  assert(!restored.enemies.some((e) => e.seal));
  assert(!restored.marks.length);
  assert(!restored.s.book[13]);
}
console.log('Seal reload, detonation and interruption OK');
