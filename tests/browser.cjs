// Run against the offline build in a temporary browser profile.
// Progress is staged with fixtures for the gallery and later scenes.
// tests/campaign.cjs independently checks the actual routes and fights.
'use strict';
const { chromium } = require('playwright');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { mkdtempSync } = require('node:fs');
const shots = mkdtempSync(join(require('node:os').tmpdir(), 'choir-'));
console.log('Test screenshots', shots);
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-gl=angle', '--use-angle=metal'] : [],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true }),
      errors = [];
    page.on('pageerror', (e) => {
      errors.push(e);
      console.log('exception', e.stack?.slice(0, 700));
    });
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('резервная модель')) {
        errors.push(m.text());
        console.log(m.text().slice(0, 520));
      }
    });
    await page.goto(pathToFileURL(join(__dirname, '..', 'Ashen-Choir.html')).href);
    const shot = async (n) => {
      await page.screenshot({ path: join(shots, n + '.jpg'), quality: 92, timeout: 30000 });
      console.log(
        n,
        await page.evaluate(() => [
          modal,
          view?.renderer.info.render.frame,
          view?.renderer.info.render.triangles,
          game?.time,
          view?.stage?.time,
        ]),
      );
    };
    const wait = async (f) => page.waitForFunction(f, undefined, { timeout: 40000 });
    const key = async (k) => page.keyboard.press(k);
    page.setDefaultTimeout(20000);
    const click = async (selector) => page.locator(selector).click();
    const pause = async (t = 340) => page.waitForTimeout(t);
    for (let h = 0; h < 3; h++) {
      await wait(() => modal === 'choose');
      if (h === 0) {
        await shot('choose');
        await page.setViewportSize({ width: 1120, height: 680 });
        await pause(170);
        await shot('compact');
        await page.setViewportSize({ width: 1440, height: 900 });
      }
      assert(await page.evaluate(() => Boolean(threshold && document.querySelector('#terrace'))));
      await click('[data-class="' + h + '"]');
      await click('[data-act=begin]');
      await wait(() => modal === 'film' && view.stage.time > 0.75);
      assert(
        await page.evaluate(
          () =>
            view.stage.lira.guide &&
            view.stage.lira.keeper &&
            view.stage.hero.keeper &&
            !view.stage.hero.armed,
        ),
      );
      if (h === 0) {
        assert(
          await page.evaluate(() => keeperKit.ready && view.stage.hero.keeper && !view.stage.hero.armed),
        );
        await shot('prologue');
        await page.evaluate(() => (view.stage.time = 7.92));
        await pause(115);
        await shot('arrival');
        await page.evaluate(() => (view.stage.time = 13.2));
        await pause(165);
        await shot('guide');
      }
      await click('#skip');
      await wait(() => game.time > 0.4);
      assert.equal(await page.evaluate(() => game.hero), h);
      assert(await page.evaluate(() => !game.armed && game.p.pots === 0));
      if (h === 0) await shot('start');
      await key('e');
      await wait(() => game.f.box);
      await key('i');
      await click('[data-act=equip]');
      await key('i');

      assert(
        await page.evaluate(
          () => view.actors.get('p').parts[['Pilgrim', 'Windbow', 'Censer'][game.hero]].visible,
        ),
      );
      await page.evaluate(() => game.moveTo({ x: 3, z: -1 }));
      await click('#labels [data-target="lira"]');
      await wait(() => modal === 'story');
      await key('Enter');
      await pause(420);
      if (h === 0) {
        await shot('hub');
        assert(
          await page.evaluate(
            () => view.actors.get('p').keeper && view.actors.get('p').parts.Pilgrim.visible,
          ),
        );
        await page.evaluate(() => {
          for (const id of [11, 10, 13, 9]) {
            game.give(id);
            game.equip(id);
          }
          game.p.angle = 0.12;
        });
        await pause(460);
        await shot('plated');
        assert(
          await page.evaluate(
            () => view.actors.get('p').parts.Harness.visible && !view.actors.get('p').parts.Cowl.visible,
          ),
        );
      }
      await page.evaluate(() => game.gain(55));
      await key('k');
      await click('[data-learn="0"]');
      await key('Escape');
      await key('m');
      await key('Escape');
      await key('j');
      await click('[data-film="0"]');
      await wait(() => modal === 'film');
      await key('Escape');
      await wait(() => modal === 'journal');
      await key('Escape');
      await page.evaluate(() => {
        const player = game.p;
        player.x = -7.5;
        player.z = 0;
        view.focus.set(-7.5, 1, 0);
        game.moveTo(game.enemies[0], game.enemies[0]);
      });
      await pause(340);
      await key('r');
      await key('1');
      await pause(250);
      await shot('attack' + h);
      assert(await page.evaluate(() => game.f.special && game.f.power));
      await key('Space');
      await pause(540);
      if (h !== 2) {
        await key('Escape');
        await click('[data-act=reset]');
        await click('[data-act=restart]');
        continue;
      }
      await page.evaluate(() => {
        game.enemies.forEach((e) => game.encounter(e));
        game.s.enemies.filter((e) => e.zone === 1).forEach((e) => game.encounter(e));
        Object.assign(game.f, { archive: true, forge: true, log1: true, log2: true });
        game.gain(510);
        for (const id of [7, 10, 13, 9]) {
          game.give(id);
          game.equip(id);
        }
        for (const e of game.s.enemies) if (e.type !== 12) e.hp = 0;
        game.sync();
        game.p.x = -22;
        game.p.z = -22;
        view.focus.set(-22, 1, -22);
        movie(1);
        view.stage.time = 8;
      });
      await pause(200);
      await shot('malch');
      await page.evaluate(() => (view.stage.time = 14));
      await pause(110);
      await shot('vow');
      await key('Escape');
      await key('b');
      await wait(() => modal === 'bestiary');
      for (let i = 0; i < 13; i++) {
        await click('.indexList [data-monster="' + i + '"]');
        assert.equal(await page.evaluate(() => specimen.figure.type), i);
        await pause(180);
        if ([2, 8, 11, 12].includes(i)) await shot('book' + i);
      }
      const box = await page.locator('#specimen').boundingBox(),
        sx = box.x + box.width / 2,
        sy = box.y + box.height / 2;
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      await page.mouse.move(sx + 102, sy, { steps: 4 });
      await page.mouse.up();
      assert(await page.evaluate(() => specimen.yaw > 1));
      await key('Escape');
      await page.evaluate(() => {
        game.travel(1);
        game.p.x = -11;
        game.p.z = -11;
        view.focus.set(-11, 1, -11);
        resetGuide();
        game.s.tutorial = true;
        game.s.lessons = [];
        lastMap = -1;
      });
      await pause(750);
      await shot('crypt');
      await page.evaluate(() => {
        const b = game.enemies[0];
        b.hp = b.max * 0.61;
      });
      await wait(() => game.enemies.some((e) => e.seal));
      await pause(450);
      await shot('seals');
      await page.evaluate(() => save());
      await page.reload();
      await wait(() => view && game.time > 0.15);
      assert(await page.evaluate(() => game.marks.filter((m) => m.seal).length === 2));
      await page.evaluate(() => {
        for (const e of game.enemies.filter((e) => e.seal)) game.hit(e, 99);
        game.hit(game.enemies[0], 10000);
      });
      await wait(() => modal === 'film' && view.stage.id === 2);
      await page.evaluate(() => (view.stage.time = 8));
      await pause(160);
      await shot('finale');
      await page.evaluate(() => (view.stage.time = 15));
      await pause(110);
      await shot('ending');
      await page.evaluate(() => (view.stage.time = 18.97));
      await wait(() => !modal);
      await key('j');
      await click('[data-film="0"]');
      await pause();
      await key('Escape');
      await key('Escape');
      assert(
        await page.evaluate(() => game.zone === 1 && view.zone === 1 && view.actors.get('p').root.visible),
      );
      await page.evaluate(() => game.interact(game.objects.find((o) => o.id === 'core')));
      await wait(() => game.f.done);
      await pause();
      await shot('final');
    }
    assert.deepEqual(errors, []);
    console.log('UI, 3 classes, 13 monsters, boss refresh, film replays and ending OK');
  } finally {
    await browser.close();
  }
})();
