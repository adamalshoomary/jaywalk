// The sound of the street, all made here in the browser. Nothing is downloaded.
// A walking bass, because this is a walk: one note for each step the jay takes. Fingers snap on two and four, brushes keep time,
// and the signal ticks over the road. It starts only when you press the sound key.
export const BPM = 108; const BEAT = 60 / BPM, SWING = .64;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
// Eight bars, four notes in each. Then the soft chord that answers in every other bar.
const BASS = [[36, 39, 43, 45], [41, 45, 48, 47], [48, 46, 43, 39], [36, 40, 43, 46], [41, 44, 48, 44], [46, 44, 41, 38], [39, 43, 44, 47], [43, 41, 38, 37]];
const CHORDS = [[63, 67, 70, 74], null, [62, 67, 70, 75], null, [63, 68, 72, 75], null, [62, 67, 70, 74], [59, 65, 68, 75]];

// Everything that makes a sound, on any audio clock, so it can also be drawn to a file and measured.
export function band(ac, out) {
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const bus = (level, to = out) => { const g = ac.createGain(); g.gain.value = level; g.connect(to); return g; };
  const filter = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const len = ac.sampleRate * 2, hiss = ac.createBuffer(1, len, ac.sampleRate), d = hiss.getChannelData(0); for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
  const echo = ac.createDelay(1), back = bus(.22, echo), wet = bus(.30); echo.delayTime.value = .11; echo.connect(filter("lowpass", 2600, .4, back)); echo.connect(wet);
  const bassBus = bus(.62), snapBus = bus(.20), brushBus = bus(.085), chordBus = bus(.10), tickBus = bus(.09); for (const b of [snapBus, chordBus, tickBus]) b.connect(echo);
  const noise = (when, secs, type, f, q, level, to, rise = .002) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = hiss; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level, when + rise); g.gain.exponentialRampToValueAtTime(.0008, when + secs); s.connect(filter(type, f, q, g)); g.connect(to); s.start(when, rnd() * 1.5, secs + .05); };
  function bass(when, note, secs, level) {
    const f = hz(note), g = ac.createGain(), low = filter("lowpass", 1250, .8, g); low.frequency.setValueAtTime(1500, when); low.frequency.exponentialRampToValueAtTime(320, when + .28);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level, when + .008); g.gain.exponentialRampToValueAtTime(level * .42, when + .16); g.gain.exponentialRampToValueAtTime(.001, when + secs); g.connect(bassBus);
    for (const [m, a, type] of [[1, .8, "sine"], [1, .34, "triangle"], [2, .32, "sine"], [3, .13, "sine"]]) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f * m * 1.012, when); o.frequency.exponentialRampToValueAtTime(f * m, when + .05); v.gain.value = a; o.connect(v); v.connect(low); o.start(when); o.stop(when + secs + .05); }
    noise(when, .035, "bandpass", 700, 1.2, level * .22, bassBus);                  // the finger on the string
  }
  function chord(when, notes) { for (const [i, n] of notes.entries()) for (const [m, a] of [[1, 1], [2, .16]]) { const o = ac.createOscillator(), g = ac.createGain(), w = when + i * .012; o.frequency.value = hz(n) * m; g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(.34 * a, w + .02); g.gain.exponentialRampToValueAtTime(.001, w + 1.5); o.connect(g); g.connect(chordBus); o.start(w); o.stop(w + 1.6); } }
  const tick = (when, f = 940, level = 1) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f, when); o.frequency.exponentialRampToValueAtTime(f * .7, when + .03); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level, when + .0015); g.gain.exponentialRampToValueAtTime(.001, when + .05); o.connect(g); g.connect(tickBus); o.start(when); o.stop(when + .07); };
  return {
    tick,
    // One bar of music, starting at `when`.
    bar(n, when) {
      const line = BASS[n % 8], c = CHORDS[n % 8];
      line.forEach((note, i) => { const w = when + i * BEAT + rnd() * .006; bass(w, note, BEAT * 1.02, .8 + (i % 2 ? .1 : 0)); if (i % 2) { noise(w, .05, "bandpass", 2300, 2.6, 1, snapBus); noise(w + .009, .07, "bandpass", 1500, 2, .6, snapBus); } noise(w, .20, "highpass", 5200, .5, i % 2 ? .9 : .6, brushBus, .035); if (i % 2) noise(w + BEAT * SWING, .11, "highpass", 6000, .5, .5, brushBus, .015); });
      if (n % 4 === 3) bass(when + BEAT * (1 + SWING), line[1] + 12, .16, .28);     // a skipped note, now and then
      if (c && n > 1) chord(when + BEAT * (1 + SWING), c);
      tick(when, 940, .9); tick(when + BEAT * 2, 940, .7);
    },
    hush(level) { const s = ac.createBufferSource(); s.buffer = hiss; s.loop = true; const g = bus(level); s.connect(filter("lowpass", 240, .3, g)); s.start(); return g; },   // the city, far off
  };
}

export function createSound() {
  let ac = null, master, music, on = false, timer = null, n = 0, next = 0, start = 0;
  const schedule = () => { while (next < ac.currentTime + .5) { music.bar(n++, next); next += BEAT * 4; } };
  function fresh() { const g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination); return g; }
  return {
    get on() { return on; },
    get beat() { return on ? Math.max(0, (ac.currentTime - start) / BEAT) : null; },   // how many beats have gone by, for the jay's feet
    toggle() {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume(); on = !on; const now = ac.currentTime;
      if (on) { master = fresh(); music = band(ac, master); music.hush(.05); master.gain.setTargetAtTime(.85, now, .12); n = 0; start = next = now + .12; timer = setInterval(schedule, 120); schedule(); }
      else { clearInterval(timer); timer = null; const old = master; old.gain.cancelScheduledValues(now); old.gain.setTargetAtTime(0, now, .18); setTimeout(() => old.disconnect(), 1500); }
      return on;
    },
    // The quick ticks a signal makes when it is time to walk.
    go() { if (!on) return; const now = ac.currentTime; for (let i = 0; i < 14; i++) music.tick(now + .05 + i * .105, 1180, 1.2 * (1 - i / 18)); },
    click() { if (on) music.tick(ac.currentTime, 520, 1.3); },
    hush(hidden) { if (on) master.gain.setTargetAtTime(hidden ? 0 : .85, ac.currentTime, .2); },
  };
}
