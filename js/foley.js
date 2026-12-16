'use strict';
// Original, seeded, layered game audio. Transients, inharmonic decays and filtered noise.
// The tiny church impulse response and variations are created locally, once per context.
const foley = (() => {
  let ctx,
    input,
    seed = 17593,
    cache,
    stamp = -1;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function attach(context, out) {
    if (ctx === context) return;
    ctx = context;
    cache = new Map();
    input = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 5.8;
    limiter.knee.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.18;
    input.connect(limiter);
    limiter.connect(out);
    const rate = ctx.sampleRate,
      ir = ctx.createBuffer(2, Math.round(rate * 1.63), rate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = ir.getChannelData(channel);
      let x = 0;
      for (let i = 0; i < samples.length; i++) {
        const t = i / rate;
        x += (rnd() - 0.5 - x) * 0.53;
        samples[i] = t < 0.023 ? 0 : x * Math.exp(-t * 4.4) * Math.min(1, (t - 0.023) * 19);
      }
      for (const d of [0.027, 0.037, 0.064, 0.093, 0.145])
        samples[Math.round((d + rnd() * 0.006) * rate)] += 0.73;
    }
    const cave = ctx.createConvolver(),
      send = ctx.createGain();
    cave.buffer = ir;
    send.gain.value = 0.26;
    input.connect(cave);
    cave.connect(send);
    send.connect(limiter);
  }
  function getSound(kind, variant) {
    const key = kind + variant;
    if (cache.has(key)) return cache.get(key);
    const R = 32000,
      len = {
        step: 0.36,
        cloth: 0.34,
        ring: 0.46,
        swish: 0.39,
        clang: 0.88,
        bone: 0.34,
        rush: 0.65,
        thump: 0.53,
        bright: 1.16,
        bell: 3.73,
        pluck: 0.41,
        storm: 1.21,
        growl: 0.524,
        howl: 1.32,
      }[kind];
    const buf = ctx.createBuffer(1, Math.floor(len * R), R);
    const out = buf.getChannelData(0);
    const variation = 0.93 + variant * 0.043;
    function partial(start, freq, amp, decay, bend = 0) {
      let phase = rnd() * Math.PI * 2;
      const offset = Math.floor(start * R);
      for (let i = offset; i < out.length; i++) {
        let t = (i - offset) / R;
        if (t > 7 * decay) break;
        phase += ((Math.PI * 2) / R) * (freq * variation + bend * Math.exp(-t * 56));
        out[i] += Math.sin(phase) * amp * Math.exp(-t / decay) * Math.min(t * 1300, 1);
      }
    }
    function air(start, dur, low, high, amp, shape = 0.07, end = 1) {
      const n = Math.round(R * dur),
        offset = Math.round(R * start);
      let b = 0,
        d = 0,
        p = 0;
      for (let i = 0; i < n && i + offset < out.length; i++) {
        const t = i / n,
          fr = 1 - t + end * t,
          w = rnd() * 2 - 1;
        b += (w - b) * (1 - Math.exp((-6.28 * high * fr) / R));
        d += (b - d) * (1 - Math.exp((-6.28 * low * fr) / R));
        const env = t < shape ? t / shape : Math.pow((1 - t) / (1 - shape), 3);
        p += (rnd() - p) * 0.025;
        out[i + offset] += (b - d) * amp * env * (0.54 + p * 0.91);
      }
    }
    function chime(start, f, amp, duration) {
      [1, 1.49, 2.09, 2.82, 4.24, 5.41].forEach((r, j) => {
        partial(start + 0.0008 * j, f * r, amp / (1 + j * 0.36), duration / (1 + j * 0.47), 4 * r);
      });
    }
    if (kind === 'step') {
      air(0.004, 0.126, 25, 640, 0.81);
      partial(0.001, 68, 0.19, 0.028, 84);
      air(0.025, 0.19, 160, 2330, 0.224, 0.09, 0.35);
      air(0.079, 0.116, 1300, 4400, 0.09);
      partial(0.047, 126, 0.051, 0.034, 109);
      for (let j = 0; j < 9; j++) air(0.019 + rnd() * 0.15, 0.009 + rnd() * 0.035, 540, 4100, 0.077, 0.014);
    }
    if (kind === 'cloth') {
      air(0, 0.29, 870, 5110, 0.26, 0.37, 0.42);
      air(0.032, 0.19, 290, 920, 0.46, 0.55, 0.63);
    }
    if (kind === 'ring') {
      for (let j = 0; j < 4; j++) {
        const s = j * 0.023 + rnd() * 0.015;
        air(s, 0.052, 2060, 7780, 0.17);
        chime(s, 1350 + rnd() * 990, 0.038, 0.032 + rnd() * 0.021);
      }
    }
    if (kind === 'swish' || kind === 'rush') {
      const d = kind === 'rush' ? 0.46 : 0.276;
      air(0, d, 330, 3320, 0.53, 0.418, 0.12);
      air(0.037, d, 95, 716, 0.99, 0.294, 0.42);
      air(0.052, d * 0.75, 1500, 7390, 0.12, 0.31, 0.22);
    }
    if (kind === 'thump' || kind === 'bone') {
      partial(0.001, kind === 'thump' ? 52 : 91, 0.51, 0.064, 152);
      partial(0.004, 121, 0.16, 0.049, 19);
      air(0.001, 0.128, 260, 4780, 0.52, 0.027, 0.12);
      air(0.018, 0.22, 40, 509, 0.86);
      if (kind === 'bone') for (let j = 0; j < 4; j++) air(rnd() * 0.049, 0.024, 1250, 5390, 0.34);
    }
    if (kind === 'clang') {
      air(0, 0.074, 400, 8820, 0.49);
      air(0.017, 0.26, 300, 2350, 0.4, 0.018, 0.3);
      chime(0.003, 431, 0.131, 0.179);
      chime(0.014, 1229, 0.072, 0.137);
      [3809, 4510, 5149].forEach((f) => partial(0.007, f, 0.05, 0.097));
    }
    if (kind === 'bright') {
      chime(0.018, 896, 0.161, 0.25);
      chime(0.107, 1344, 0.112, 0.231);
      air(0.013, 0.28, 2200, 6780, 0.16, 0.421);
    }
    if (kind === 'bell') {
      [55, 110, 221.6, 263, 331, 447.2, 621, 848, 929, 1243].forEach((f, i) => {
        partial(0, f, 0.49 / (1 + i * 0.43), 0.97 - i * 0.079, 0.41);
        partial(0.003, f * 1.005, 0.135 / (1 + i * 0.56), 0.763 - i * 0.066);
      });
      air(0.012, 0.36, 70, 836, 1.2, 0.033, 0.31);
    }
    if (kind === 'pluck') {
      air(0.003, 0.091, 1440, 5950, 0.52, 0.08, 0.32);
      for (let i = 1; i <= 8; i++) partial(0.003, 149 * i, 0.26 / i, 0.073 - i * 0.006, 74 * i);
    }
    if (kind === 'growl' || kind === 'howl') {
      // Vocal-fold pulses under a breath layer. Two broad formants follow the jaw.
      const long = kind === 'howl';
      let phase = 0,
        rough = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / R,
          u = t / len;
        rough += (rnd() - 0.5 - rough) * 0.106;
        const bend = long
          ? 187 + 173 * (1 - Math.exp(-6 * u)) - 143 * u ** 4
          : 69 + 92 * Math.exp(-(((u - 0.54) / 0.127) ** 2));
        const f = bend * variation * (1 + 0.016 * Math.sin(36 * t) + (long ? 0.051 : 0.68) * rough);
        phase += (6.283185 * f) / R;
        const amp = long
          ? Math.sin(u * Math.PI) ** 0.91
          : Math.sin(u * Math.PI) ** 0.71 * (0.62 + 0.32 * Math.sin(139 * t) + 0.1 * Math.sin(54 * t));
        const mouth = long ? 620 + 220 * Math.sin(3.14 * u) : 449 + 369 * Math.sin(Math.PI * u);
        for (let h = 1; h <= (long ? 6 : 14); h++) {
          const r = (f * h - mouth) / 194,
            s = (f * h - 1450) / 277;
          const a = 1.08 / h + 0.57 * Math.exp(-r * r) + 0.17 * Math.exp(-s * s);
          out[i] += amp * a * Math.sin(h * phase + 1.21 * Math.sin(phase * 0.481) * (long ? 0.06 : 0.3));
        }
        out[i] += rough * amp * (long ? 0.32 : 2.9);
      }
      air(0.014, len * 0.92, 94, 1166, long ? 0.3 : 1.17, 0.35);
    }
    if (kind === 'storm') {
      for (let j = 0; j < 19; j++) air(rnd() ** 3 * 0.26, 0.053 + rnd() * 0.09, 570, 8840, 0.35, 0.019, 0.24);
      air(0.031, 0.95, 48, 564, 1.7, 0.071, 0.27);
      partial(0.028, 49, 0.32, 0.19, 159);
    }
    let peak = 0.001;
    for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
    for (let i = 0; i < out.length; i++) out[i] = (out[i] / peak) * Math.min(1, (out.length - 1 - i) / 480);
    cache.set(key, buf);
    return buf;
  }
  function play(name, volume = 1, speed = 1, delay = 0, pan = 0) {
    if (!ctx || ctx.state === 'closed') return;
    const voice = ctx.createBufferSource(),
      amp = ctx.createGain();
    voice.buffer = getSound(name, name === 'bell' ? 1 : Math.floor(rnd() * 4));
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    amp.gain.value = volume;
    voice.playbackRate.value = speed * (name === 'bell' ? 1 : 0.958 + 0.084 * rnd());
    voice.connect(amp);
    amp.connect(stereo);
    stereo.connect(input);
    voice.start(ctx.currentTime + delay);
  }
  function step(armour, run, foot) {
    const pan = foot ? 0.133 : -0.133;
    play('step', run ? 0.31 : 0.24, run ? 0.95 : 0.83, 0, pan);
    play('cloth', 0.096, run ? 1.06 : 0.81, 0.026, pan);
    if (armour) play('ring', 0.107, 0.96, 0.017, pan);
  }
  function effect(name, data, hero = 0, armed = true) {
    if (!ctx) return false;
    switch (name) {
      case 'swing':
        if (!armed) {
          play('cloth', 0.29, 1.36);
          break;
        }
        if (hero === 1) {
          play('pluck', 0.39, 1, 0.08);
          play('swish', 0.16, 1.52, 0.09);
          break;
        }
        if (hero === 2) {
          play('rush', 0.29, 1.33);
          break;
        }
        play('swish', 0.47, [0.98, 1.14, 0.81][data] || 1, 0.016);
        play('ring', 0.108, 0.86, 0.047);
        break;
      case 'hit':
        if (ctx.currentTime - stamp < 0.045) break;
        stamp = ctx.currentTime;
        play(data?.e?.type < 3 ? 'bone' : 'thump', 0.53, data?.crit ? 0.72 : 1);
        if (data?.e?.type >= 3 && data?.e?.type !== 6) play('clang', 0.33, data?.crit ? 0.75 : 1, 0.011);
        break;
      case 'kill':
        play('rush', 0.25, 0.58, 0.078);
        break;
      case 'hurt':
        play('bone', 0.5, 0.7);
        play('cloth', 0.16, 0.6);
        break;
      case 'hound':
        if (data === 'howl') {
          play('howl', 0.329, 1, 0.127);
          play('howl', 0.111, 0.751, 0.226);
          play('bright', 0.08, 0.54, 0.243);
        } else {
          play('growl', 0.36, data === 'bite' ? 1.116 : 0.832, 0.066);
          if (data === 'leap') play('swish', 0.179, 0.7, 0.218);
        }
        break;
      case 'strike':
        if (data?.source?.type < 3) {
          const attack = data.source.attack;
          if (attack === 'howl') play('ring', 0.223, 0.53);
          else if (attack === 'bite') play('bone', 0.263, 1.4);
          else play('thump', 0.353, 0.76);
          break;
        }
        play('swish', 0.235, 0.76);
        break;
      case 'dash':
        play('rush', 0.4, 1.73);
        play('cloth', 0.14, 1.2);
        break;
      case 'bell':
      case 'phase':
        play('bell', 0.62, name === 'phase' ? 0.8 : 1);
        break;
      case 'arc':
      case 'thunder':
        play('storm', name === 'arc' ? 0.234 : 0.56, name === 'arc' ? 1.65 : 0.84);
        break;
      case 'pulse':
        play('rush', 0.42, 1.08);
        break;
      case 'nova':
        play('thump', 0.67, 0.72);
        play('bell', 0.29, 1.5);
        break;
      case 'equip':
        play('ring', 0.39, 0.61);
        play('thump', 0.24, 1.27, 0.064);
        break;
      case 'loot':
        play('ring', 0.28, 1.31);
        play('bright', 0.12, 1.3);
        break;
      case 'level':
      case 'learn':
      case 'power':
        play('rush', 0.29, 0.75);
        play('bright', 0.41, 0.739, 0.093);
        break;
      case 'story':
      case 'zone':
        play('cloth', 0.183, 0.43);
        break;
      case 'click':
        play('step', 0.067, 1.76);
        break;
      case 'heal':
        play('bright', 0.19, 1.132);
        break;
      default:
        return false;
    }
    return true;
  }
  return { attach, effect, step };
})();
