'use strict';
const { chromium } = require('playwright');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const shots = mkdtempSync(join(require('node:os').tmpdir(), 'vesper-'));
console.log('Test screenshots', shots);
(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-gl=angle', '--use-angle=metal'] : [],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true });
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text().slice(0, 310));
        console.log(errors.at(-1));
      }
    });
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.stack?.slice(0, 420));
    });
    await page.goto(pathToFileURL(join(__dirname, '..', 'Templar-Viewer.html')).href);
    const pause = (ms) => page.waitForTimeout(ms);
    const shot = (n) => page.screenshot({ path: join(shots, n + '.jpg'), quality: 95 });
    await page.waitForFunction(() => document.querySelector('#load').hidden, null, { timeout: 14000 });
    await pause(360);
    await shot('regent');
    assert.equal(await page.evaluate(() => avatar.actions.Idle.getClip().duration), 3);
    assert.equal(await page.evaluate(() => avatar.actions.Cut.getClip().duration), 0.5);
    assert.equal(await page.evaluate(() => avatar.parts.Pilgrim.visible), true);
    await page.click('#audio');
    await page.click('#speed');
    await page.click('#speed');
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press(String(i + 1));
      await pause(170);
      const clip = await page.evaluate(() => keeperKit.names[active]);
      assert(clip);
      console.log(clip);
      if ([2, 3, 5, 6].includes(i)) {
        await page.evaluate(() => {
          setPlay(false);
          transition = 0;
          phase = 0.34;
        });
        await pause(73);
        await shot(clip);
      }
    }
    await page.click('[data-look="0"]');
    await page.keyboard.press('1');
    await pause(197);
    await shot('hood');
    assert(await page.evaluate(() => !avatar.parts.Pilgrim.visible && !avatar.parts.Harness.visible));
    await page.click('[data-look="2"]');
    await page.click('#items button:nth-child(3)');
    assert(await page.evaluate(() => avatar.parts.Cowl.visible && avatar.parts.Harness.visible));
    await page.mouse.move(773, 424);
    await page.mouse.down();
    await page.mouse.move(1070, 401, { steps: 8 });
    await page.mouse.up();
    await pause(466);
    await shot('back');
    await page.click('#reset');
    await page.setViewportSize({ width: 1030, height: 650 });
    await pause(463);
    await shot('compact');
    await page.setViewportSize({ width: 414, height: 896 });
    await pause(300);
    await shot('mobile');
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [role, name] of ['knight', 'ranger', 'scholar', 'lira'].entries()) {
      await page.selectOption('#role', String(role));
      if (role !== 3) await page.click('[data-look="2"]');
      await pause(420);
      await shot(name);
      assert.equal(await page.evaluate(() => avatar.hero), role);
      if (role === 1 || role === 2) {
        await page.evaluate(() => {
          select(3);
          setPlay(false);
          transition = 0;
          phase = 0.288;
        });
        await pause(156);
        await shot(name + '-cast');
      }
    }
    await page.click('#pack');
    await page.click('[data-look="2"]');
    await pause(442);
    await shot('alpha');
    await page.keyboard.press('6');
    await pause(282);
    assert.equal(await page.evaluate(() => avatar.type), 2);
    await page.click('#pack');
    await page.selectOption('#role', '0');
    const audioStats = await page.evaluate(async () => {
      const ac = new OfflineAudioContext({ numberOfChannels: 2, sampleRate: 32000, length: 32000 * 4 });
      foley.attach(ac, ac.destination);
      for (const e of ['swing', 'equip', 'hit', 'bell', 'thunder', 'nova', 'learn', 'dash'])
        foley.effect(e, 0, 0, true);
      foley.step(true, true, true);
      const b = await ac.startRendering();
      const out = b.getChannelData(0);
      return [
        out.reduce((p, a) => Math.max(p, Math.abs(a)), 0),
        Math.sqrt(out.reduce((p, a) => p + a * a, 0) / out.length),
      ];
    });
    console.log('Audio peak, RMS', audioStats);
    assert(audioStats[0] > 0.04 && audioStats[0] < 1.5);
    assert(audioStats[1] > 0.001);
    assert.deepEqual(errors, []);
    console.log('Animation, wardrobe, viewer and audio OK');
  } finally {
    await browser.close();
  }
})();
