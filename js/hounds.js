'use strict';
// Gameplay translates the root horizontally. The skeleton supplies anticipation, lift and recovery.
const houndKit = (() => {
  const files = ['Ash', 'Briar', 'Moon'];
  const names = ['Rest', 'Prowl', 'Trot', 'Bite', 'Leap', 'Howl', 'Stagger', 'Fall'];
  const moves = { bite: 'Bite', leap: 'Leap', howl: 'Howl' };
  let libraries, loading;
  const load = () =>
    (loading ??= Promise.all(files.map((file) => keeperKit.read(file + 'Data', file, names))).then(
      (data) => (libraries = data),
    ));
  function create(type) {
    const a = {
      ...keeperKit.animated(libraries[type]),
      hound: true,
      type,
      rank: type,
      family: 0,
      run: 0,
      pace: 0,
      time: 0,
      phase: 0,
      size: [0.914, 1.036, 1.175][type],
    };
    a.sample([['Rest', 0, 1]]);
    return a;
  }
  function inGame(parent, type) {
    const a = create(type);
    a.root.scale.setScalar(a.size);
    a.body.position.y = -0.05;
    parent.add(a.root);
    floorShade(a.root, 0, -0.026, 0, 1.93, 2.94, 0x080408, 0.88);
    floorShade(a.root, 0, -0.024, 0.04, 1.11, 2.1, 0x030204, 0.91);
    return a;
  }
  function advance(a, o, dt) {
    if (a.lastX == null) a.time = Math.abs(o.x * 1.105 + o.z * 0.283) % 3;
    a.time += dt;
    const travel = a.lastX == null ? 0 : Math.hypot(o.x - a.lastX, o.z - a.lastZ);
    a.lastX = o.x;
    a.lastZ = o.z;
    const slow = o.slow > 0;
    const clip = moves[o.attack];
    const attack = clip && (o.wind > 0 || o.strike > 0);
    if (!attack && o.moving) a.phase += Math.min(travel, dt * 4) / ((slow ? 1.04 : 1.93) * a.size);
    const u = attack ? (o.wind > 0 ? 0.78 * (1 - o.wind / o.duration) : 1 - (0.22 * o.strike) / 0.36) : 0;
    const weight = attack ? Math.max(0, Math.min(1, u / 0.082, (1 - u) / 0.13)) : 0;
    const hit = o.flash > 0 ? 1 - Math.min(1, o.flash / 0.17) : 0;
    const hurt = Math.sin(hit * Math.PI) * (0.92 - 0.79 * weight);
    const base = (1 - weight) * (1 - hurt);
    const poses = [
      ['Rest', (a.time / 3) % 1, base * (1 - a.run)],
      [slow ? 'Prowl' : 'Trot', a.phase % 1, base * a.run],
    ];
    if (hurt) poses.push(['Stagger', hit, hurt]);
    if (weight) poses.push([clip, u, weight * (1 - hurt)]);
    a.sample(poses);
  }
  function fall(a, t) {
    a.sample([['Fall', Math.min(1, t * 1.22), 1]]);
    a.root.position.y = 0.071 - 0.58 * Math.pow(t, 4);
    a.root.scale.setScalar(a.size * (1 - Math.pow(t, 6)));
  }
  return {
    names,
    load,
    create,
    inGame,
    advance,
    fall,
    get ready() {
      return !!libraries;
    },
  };
})();
