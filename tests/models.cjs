'use strict';
// Offline GLTFLoader and rig/animation regression test. No browser or GPU required.
const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
global.THREE = require('../vendor/three.min.js');
global.self = global;
global.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
require('../vendor/gltf.js');
const embedded = {};
for (const page of ['Ashen-Choir.html', 'Templar-Viewer.html']) {
  const html = read(page);
  for (const [id, name] of Object.entries({ knight: 'order', Ash: 'Ash', Briar: 'Briar', Moon: 'Moon' })) {
    const key = id + 'Data';
    const start = 'id="' + key + '">';
    const pos = html.indexOf(start);
    assert(pos >= 0, key);
    const content = html.slice(pos + start.length, html.indexOf('</script>', pos));
    assert(
      Buffer.from(content, 'base64').equals(
        fs.readFileSync(path.join(__dirname, '../assets/models', name + '.glb')),
      ),
      name + ' should be current in ' + page,
    );
    embedded[key] = { textContent: content };
  }
}
global.document = {
  getElementById: (id) => embedded[id],
  createElement: () => ({
    getContext: () =>
      new Proxy(
        {
          createRadialGradient: () => ({ addColorStop() {} }),
          getImageData: () => ({ data: new Uint8ClampedArray(512 * 512 * 4) }),
        },
        { get: (o, k) => o[k] || (() => {}) },
      ),
  }),
};
const src = ['lore', 'game', 'foley', 'keeper', 'hounds', 'art', 'view']
  .map((n) => read('js/' + n + '.js'))
  .join('\n');
const api = vm.runInThisContext(src + '\n;({Campaign,keeperKit,houndKit,actor,poseActor,foley})');
const { Campaign: CampaignType, keeperKit: hero, houndKit: pack, actor: make, poseActor: pose } = api;
function check(a, names, count) {
  const meshes = [];
  a.body.traverse((o) => {
    if (o.isSkinnedMesh) meshes.push(o);
  });
  assert(meshes.length > 4);
  const bones = meshes[0].skeleton.bones;
  assert.equal(bones.length, count);
  assert(meshes.every((m) => !!m.material.stencilWrite === (!!a.keeper && !a.guide)));
  for (const name of names) {
    const clip = a.actions[name].getClip();
    assert(clip.duration > 0.2);
    for (const t of [0, 0.38, 0.56, 0.78, 1]) {
      a.sample([[name, t, 1]]);
      a.root.updateMatrixWorld(true);
      for (const b of bones) assert(b.matrixWorld.elements.every(Number.isFinite), name + ' ' + b.name);
      for (const m of meshes) {
        m.skeleton.update();
        const v = new THREE.Vector3();
        for (let i = 0; i < m.geometry.attributes.position.count; i += 135) {
          m.getVertexPosition(i, v);
          assert(v.length() < 4, name + ' invalid vertices');
        }
      }
    }
  }
  console.log(count, 'bones', names.length, 'actions', meshes.length, 'skinned draws');
}
(async () => {
  await Promise.all([hero.load(), pack.load()]);
  const scene = new THREE.Scene();
  const knight = make(scene, -1, 0, []);
  check(knight, hero.names, 20);
  assert(knight.parts.Cowl.visible && !knight.armed);
  knight.dress([11, 10, 13, 14]);
  assert(knight.parts.Armet.visible && knight.parts.Dawn.visible && knight.parts.Harness.visible);
  for (let i = 1; i < 4; i++) {
    const a = make(scene, i === 3 ? -2 : -1, i, [11, 10, 13, 14]);
    assert(a.keeper && a.hero === i);
    assert(a.parts[['Pilgrim', 'Windbow', 'Censer', 'Antiphon'][i]].visible);
    check(a, hero.roles[i], 20);
    a.dress([]);
    assert(!a.parts.Pilgrim.visible && !a.parts.Windbow.visible && !a.parts.Censer.visible);
  }
  const notices = [];
  const game = new CampaignType(undefined, (e, data) => {
    if (e === 'hound') notices.push(data);
  });
  for (let type = 0; type < 3; type++) {
    const a = make(scene, type),
      b = make(scene, type);
    assert(a.hound && b.hound);
    check(a, pack.names, 24);
    const hip = a.body.getObjectByName('Pelvis'),
      hip2 = b.body.getObjectByName('Pelvis');
    assert.notEqual(hip, hip2);
    const initial = hip2.position.clone();
    const e = { id: 'e' + type, x: game.p.x - 1, z: game.p.z, angle: 1.57, type, damage: 10, turn: 0 };
    game.plan(e);
    const clip = ['Bite', 'Leap', 'Howl'][type];
    e.wind = e.duration * 0.34;
    pose(a, e, 1 / 60, 0);
    assert.equal(a.actions[clip].getEffectiveWeight(), 1);
    assert(hip2.position.equals(initial));
    if (type === 1) assert(hip.position.y - initial.y > 0.38);
    e.strike = 0.36;
    e.wind = 0;
    pose(a, e, 1 / 60, 1);
    assert(Math.abs(a.actions[clip].time / a.actions[clip].getClip().duration - 0.78) < 1e-5);
    assert(hip.position.y - initial.y < 0.07);
    if (type === 2) game.plan(e);
    pack.fall(a, 0.82);
    assert.equal(a.actions.Fall.getEffectiveWeight(), 1);
  }
  assert.deepEqual(notices, ['bite', 'leap', 'howl', 'leap']);
  checkGallery();
  checkSignal();
  console.log('Both bundles, independent skeletons, equipment, attack cues, leap height and landing OK');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

// Exercise the controller separately from WebGL. The model loader, scene and mixers are real.
function checkGallery() {
  const nodes = new Map();
  const element = () => ({
    style: { setProperty() {} },
    classList: { toggle() {} },
    setAttribute(k, v) {
      this[k] = v;
    },
    getAttribute(k) {
      return this[k];
    },
    addEventListener() {},
  });
  function get(q) {
    if (!nodes.has(q)) nodes.set(q, element());
    return nodes.get(q);
  }
  const buttons = {
    '.looks button': Array.from({ length: 3 }, element),
    '#items button': Array.from({ length: 4 }, element),
    '#takes button': Array.from({ length: 9 }, element),
  };
  const mock = { body: element(), querySelector: get, querySelectorAll: (q) => buttons[q] };
  const script = read('js/icons.js') + '\n' + read('js/workshop.js').split('async function openWorkshop')[0];
  const scene = new THREE.Scene();
  const gallery = vm.runInNewContext(
    script +
      '\navatar=keeperKit.create(gear);controls($("#stage"),scene);({animate,select,get(){return avatar;}})',
    {
      THREE,
      document: mock,
      keeperKit: hero,
      houndKit: pack,
      scene,
    },
  );
  get('#pack').onclick();
  assert(get('#items').hidden);
  for (let i = 0; i < 3; i++) {
    buttons['.looks button'][i].onclick();
    assert.equal(gallery.get().type, i);
    for (let j = 0; j < pack.names.length; j++) {
      gallery.select(j);
      gallery.animate(0.2);
      assert.equal(gallery.get().actions[pack.names[j]].getEffectiveWeight(), 1);
    }
  }
  get('#pack').onclick();
  assert(gallery.get().keeper && !get('#items').hidden);
  assert.equal(scene.children.length, 1);
  console.log('Workshop model switching and playback OK');
}
function checkSignal() {
  const sounds = [];
  const unit = () => ({
    connect() {},
    gain: {},
    pan: {},
    threshold: {},
    ratio: {},
    knee: {},
    attack: {},
    release: {},
    playbackRate: {},
    start() {
      sounds.push(this.buffer.getChannelData(0));
    },
  });
  const context = {
    currentTime: 1,
    sampleRate: 32000,
    createGain: unit,
    createDynamicsCompressor: unit,
    createConvolver: unit,
    createBufferSource: unit,
    createStereoPanner: unit,
    createBuffer(n, len) {
      const channels = Array.from({ length: n }, () => new Float32Array(len));
      return { getChannelData: (i) => channels[i] };
    },
  };
  api.foley.attach(context, unit());
  for (const attack of ['bite', 'leap', 'howl']) {
    assert(api.foley.effect('hound', attack));
    assert(api.foley.effect('strike', { source: { type: 0, attack } }));
  }
  assert(sounds.length >= 8);
  for (const data of sounds) {
    assert(data.every(Number.isFinite));
    const peak = data.reduce((prev, sample) => Math.max(prev, Math.abs(sample)), 0);
    assert(peak > 0.05 && peak < 1.001);
  }
  console.log(sounds.length, 'synthesized voice and impact layers OK');
}
