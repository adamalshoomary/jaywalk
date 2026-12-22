// A foggy morning, seen from the height of a small bird. The light is red. Cars, people and a dog all wait, and a jay walks across.
// Measures are metres. x runs right, along the crossing. y is up from the road. z runs toward you, along the traffic.
import * as THREE from "three";
import { C, V, TAU, clamp, lerp, smooth, sstep, ease, mulberry, rbox, add, mat, flat, lit, paint, halo, word, surround, wetGround, CLAY } from "./kit.js";
import { makeJay, STRIDE } from "./jay.js";
import { makePerson, makeDog } from "./people.js";
import { makeCar, makeSignal, makeButtons } from "./props.js";

const pause = () => new Promise((go) => setTimeout(go, 0));                      // lets the title keep moving while the street is built
const near = (a, b) => { a = (a - b) % TAU; return b + (a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a); };   // the same angle, as close to b as it can be

export async function create({ renderer, mir, lens, still }) {
  const scene = new THREE.Scene(), FOG = "#98a6b0";
  scene.background = C(FOG); scene.environmentIntensity = .46;
  scene.environment = surround(renderer, { top: "#dfe7ec", side: "#b4bfc6", low: "#33373c", lamps: [["#fff6e8", 5, 5, 12, 3, 9, 5], ["#ffffff", 2.5, -9, 6, 4, 4, 8]] });

  // ---------------------------------------------------------------- the road, with the crossing painted over it and rain still lying on it
  const ground = add(scene, new THREE.PlaneGeometry(60, 60), wetGround(mir, `
    float g = fbm(p * 38.), g2 = fbm(p * 9.), big = fbm(p * 1.15 + 3.7);
    base = vec3(.026, .028, .032) * (.55 + g * 1.1); rough = .78; wet = .30 + .25 * smoothstep(.35, .7, g2);
    float pud = smoothstep(.53, .62, big + (g2 - .5) * .10);
    float bx = fract((p.x + .185) / .64), bar = smoothstep(.0, .014, bx) * smoothstep(.53, .516, bx) * smoothstep(-1.42, -1.405, p.y) * smoothstep(1.92, 1.905, p.y);
    float worn = smoothstep(.30, .52, fbm(p * 13. + 40.) * .62 + fbm(p * 55.) * .38 + .10);
    base = mix(base, vec3(.42, .43, .43) * (.72 + .42 * g), bar * worn); wet = mix(wet, .22, bar * worn);
    float line = smoothstep(-1.98, -1.965, p.y) * smoothstep(-1.76, -1.775, p.y); base = mix(base, vec3(.5), line * worn);
    wet = max(wet, pud); rough = mix(rough, .12, pud); base *= mix(1., .55, pud);
    slope = (vec2(vn(p * 26. + uT * .35), vn(p * 26. + 9. - uT * .3)) - .5) * mix(.030, .0045, pud) + (vec2(g, g2) - .5) * .02 * (1. - pud);`, { strength: .56, blur: 4.2 }), 0, 0, -12); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;

  // ---------------------------------------------------------------- the kerb, with the name stencilled on it
  const kerb = new THREE.Group(); scene.add(kerb);                               // its own x = 0 is the edge of the road
  add(kerb, rbox(.16, .13, 14, .02), flat("#5a6166"), -.08, .05, -4);
  add(kerb, new THREE.BoxGeometry(8, .12, 14), flat("#646b70", { map: paint(512, 512, (g, w) => { const r = mulberry(4); g.fillStyle = "#d6d8d9"; g.fillRect(0, 0, w, w); for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(60,66,72,${.1 + r() * .22})`; g.fillRect((i % 4) * 128 + 2, (i >> 2) * 128 + 2, 124, 124); } g.fillStyle = "#4b5157"; for (let i = 0; i < 4; i++) { g.fillRect(0, i * 128, w, 3); g.fillRect(i * 128, 0, 3, w); } }, { repeat: [6, 10] }) }), -4.16, .05, -4);
  const L = .62, stencil = add(kerb, new THREE.PlaneGeometry(L, .098), new THREE.MeshLambertMaterial({ map: word("jaywalk", L, .098, { ink: "#f6f4ee", size: 1.02, track: -.01, px: 2600 }), transparent: true, depthWrite: false }), .0012, .057, .56, false); stencil.rotation.y = Math.PI / 2;
  await pause();

  // ---------------------------------------------------------------- the ones who wait
  const crowd = [[-.80, -1.55, { coat: "#b9a37c", legs: "#232a36", shoes: "#4a2a1c", long: true }, 1.35], [-1.45, -1.30, { coat: "#7b2f2a", legs: "#1b1e26", shoes: "#111214" }, 1.75], [-.36, -2.75, { coat: "#3d4650", legs: "#8b8478", shoes: "#e8e6e0" }, 1.5], [-1.15, -2.7, { coat: "#d8d3c6", legs: "#3a3430", shoes: "#2a1c14", long: true, skin: "#8d5a3e" }, 1.45], [-.55, -4.0, { coat: "#4e3b46", legs: "#20232b", shoes: "#151518", long: true, skin: "#e0b08e", hair: "#8a5a34" }, 1.6]].map(([x, z, o, yaw], i) => { const p = makePerson(o); p.group.position.set(x, .11, z); p.group.rotation.y = yaw; kerb.add(p.group); return { ...p, yaw, seed: i * 2.4 }; });
  await pause();
  const dog = makeDog(); dog.group.position.set(-.27, .11, -.95); dog.group.rotation.y = -.55; kerb.add(dog.group);
  add(kerb, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-.28, .53, -.98), V(-.40, .62, -1.05), V(-.62, .88, -1.32), V(-.74, 1.08, -1.46)]), 30, .006, 8), flat("#c0392b"));   // the dog's lead
  await pause();

  // ---------------------------------------------------------------- the cars, and the far street that fades into the fog
  const CAR = V(.80, 0, -4.25), car = makeCar({ color: CLAY }); car.group.position.copy(CAR); car.group.rotation.y = -.05; scene.add(car.group); await pause();
  const car2 = makeCar({ color: "#e6e1d4", power: .8 }); car2.group.position.set(3.35, 0, -4.9); scene.add(car2.group);
  const rnd = mulberry(8), lampFace = new THREE.CircleGeometry(.13, 20), lampPaint = lit("#fff0d4", 5), farCar = flat("#5d666d"), pole = flat("#3c4248");
  for (let i = 0; i < 7; i++) for (const lane of [.62, 3.35]) { const z = -10.5 - i * 6 - rnd(); for (const s of [-1, 1]) { const h = halo("#ffe7c2", 1.7 + i * .16, Math.pow(.8, i)); h.position.set(lane + s * .6, .67, z); scene.add(h); add(scene, lampFace, lampPaint, lane + s * .6, .67, z, false); } add(scene, rbox(1.6, 1.1, 3.4, .3), farCar, lane, .75, z - 1.9, false); }
  const windows = (seed) => paint(256, 512, (g, w, h) => { const r = mulberry(seed); g.fillStyle = "#000"; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 7; x++) if (r() < .3) { g.fillStyle = r() < .7 ? "#ffd9a0" : "#dfeaf0"; g.globalAlpha = .35 + r() * .65; g.fillRect(x * 36 + 8, y * 32 + 7, 20, 17); } });
  for (const [x, z, w, h, d, c] of [[-7.5, -11, 7, 13, 9, "#59626a"], [-8, -23, 8, 19, 10, "#636d75"], [9.6, -10, 7, 11, 9, "#5f5a58"], [10, -22, 8, 22, 11, "#667078"], [-6.5, -38, 7, 26, 9, "#6d777f"], [8.5, -40, 7, 17, 9, "#737c83"]]) add(scene, new THREE.BoxGeometry(w, h, d), flat(c, { emissive: C("#fff"), emissiveMap: windows(Math.round(h * 7 + z)), emissiveIntensity: 1.5 }), x, h / 2, z, false);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = -7 - i * 7, x = s * 4.4 + .9; add(scene, new THREE.CylinderGeometry(.05, .07, 5.2, 10), pole, x, 2.6, z, false); const l = halo("#ffe3bb", 3.4, .5 * Math.pow(.85, i)); l.position.set(x - s * .7, 5.1, z); scene.add(l); add(scene, new THREE.SphereGeometry(.13, 12, 8), lampPaint, x - s * .7, 5.1, z, false); add(scene, rbox(.9, .05, .08, .02), pole, x - s * .35, 5.2, z, false); }

  // ---------------------------------------------------------------- the signal, and the push button on its pole
  const signal = makeSignal({ pole: 1.42, size: .38 }); scene.add(signal.group); const signalLight = new THREE.PointLight(C("#ff3420"), 5, 7, 1.8); scene.add(signalLight);
  const post = new THREE.Group(); scene.add(post); add(post, new THREE.CylinderGeometry(.036, .036, 3.4, 28), mat("#c9ced2", { roughness: .3, metalness: .85 }), 0, 1.7, -.055); add(post, new THREE.CylinderGeometry(.06, .07, .035, 28), mat("#83898e", { metalness: .6, roughness: .5 }), 0, .13, -.055);
  const box = makeButtons(); box.group.rotation.y = .16; post.add(box.group);
  await pause();

  // ---------------------------------------------------------------- the jay
  const jay = makeJay(), SIZE = 1.22; jay.root.scale.setScalar(SIZE); scene.add(jay.root);
  const cheek = new THREE.PointLight(C("#eef4ff"), .22, 1.6, 1.6); scene.add(cheek);                                              // a little light from your side, so its white feathers read as white

  // ---------------------------------------------------------------- light: a white sky overhead, and the headlights behind
  scene.add(new THREE.HemisphereLight(C("#e8eff4"), C("#2a2d32"), .34));
  const sky = new THREE.DirectionalLight(C("#f4f7fa"), .9); sky.position.set(-1.6, 4, 2.6); sky.castShadow = true; sky.shadow.mapSize.set(1536, 1536); Object.assign(sky.shadow.camera, { left: -1.7, right: 1.7, top: 1.6, bottom: -1.6, near: .5, far: 10 }); sky.shadow.radius = 7; sky.shadow.normalBias = .004; scene.add(sky);
  const beam = new THREE.SpotLight(C("#ffe2b6"), 20, 12, .56, .7, 1.5); beam.position.set(CAR.x - .35, .67, CAR.z + 2.05); beam.target.position.set(.30, 0, 1.2); beam.castShadow = true; beam.shadow.mapSize.set(1024, 1024); beam.shadow.camera.near = .3; beam.shadow.camera.far = 6; beam.shadow.normalBias = .003; beam.shadow.radius = 3; scene.add(beam, beam.target);   // one light stands in for both lamps
  // only the bird, the dog, the pole and the kerb throw real shadows; the crowd and the cars stand on soft dark patches
  for (const o of [...crowd.map((p) => p.group), car.group, car2.group, signal.group]) o.traverse((m) => { m.castShadow = false; });
  const patch = new THREE.MeshBasicMaterial({ color: 0x0b0d10, transparent: true, depthWrite: false, map: paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,.9)"); r.addColorStop(.55, "rgba(255,255,255,.62)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }) }), under = (parent, x, y, z, w, d) => { const m = add(parent, new THREE.PlaneGeometry(w, d), patch, x, y, z, false); m.rotation.x = -Math.PI / 2; };
  under(car.group, 0, .006, 0, 2.6, 5.2); under(car2.group, 0, .006, 0, 2.6, 5.2); for (const p of crowd) under(kerb, p.group.position.x, .114, p.group.position.z, .62, .62);

  // ---------------------------------------------------------------- the look of the film
  const U = lens.U; U.uExposure.value = 1; U.uBloom.value = .11; U.uGrain.value = still ? .012 : .028; U.uSat.value = 1.12; U.uShade.value.set(.90, .99, 1.08); U.uLight.value.set(1.03, 1, .96); U.uVig.value = .42; U.uCon.value = 1.22;
  const A = lens.air; A.uFogA.value = C(FOG).multiplyScalar(.95); A.uFogB.value = C("#c3c6c4"); A.uDense.value = .046; A.uTall.value = .05; A.uStart.value = 2.6; A.uSun.value.set(.12, .06, -1).normalize(); A.uCap.value = .985;

  // ---------------------------------------------------------------- where things stand, for a wide window and for a phone held upright
  const view = { pos: V(), target: V(), fov: 33, sway: .03, focus: 1.24, far: 6, range: 1 };
  let KX = -.27, path = null, tall = false;
  function frame(aspect) {
    const was = tall; tall = aspect < .9; KX = tall ? -.13 : -.27; kerb.position.x = KX; stencil.position.z = tall ? .98 : .56;
    if (tall) {
      view.pos.set(.03, .26, 2.25); view.target.set(.03, .50, 0); view.fov = clamp(44 + (.46 - aspect) * 60, 38, 56); view.focus = 1.93; view.range = .9; view.sway = .02;
      post.position.set(-.185, 0, .16); box.group.position.set(0, .64, 0); box.group.scale.setScalar(1.4); signal.group.position.set(.80, 0, -4.2); signal.group.rotation.y = -.1;
    } else {
      view.pos.set(.04, .135, 1.42); view.target.set(.07, .295, 0); view.fov = clamp(2 * Math.atan(Math.tan(18.2 * Math.PI / 180) * Math.max(1, 1.72 / aspect)) * 180 / Math.PI, 36, 64); view.focus = 1.24; view.range = 1; view.sway = .03;
      post.position.set(-.42, 0, .20); box.group.position.set(0, .30, 0); box.group.scale.setScalar(1); signal.group.position.set(2.12, 0, -4.2); signal.group.rotation.y = -.32;
    }
    scene.updateMatrixWorld(); signal.group.localToWorld(signalAt.copy(signal.at)); signalLight.position.copy(signalAt); signalLight.position.z += .4; view.far = signalAt.distanceTo(view.pos);
    path = tall ? { start: V(-.52, 0, .34), home: V(.06, 0, .53), far: V(.13, 0, .08), back: V(-.01, 0, .50) } : { start: V(-.57, 0, -.05), home: V(.11, 0, .14), far: V(.40, 0, .04), back: V(-.03, 0, .10) };
    if (was !== tall && placed) { at.copy(path.home); yaw = -.3; plan = script(); act = null; }
  }

  // ---------------------------------------------------------------- what the jay does: it walks on, stops, looks about, and strolls back. It never leaves the crossing.
  const signalAt = V(), at = V(), eye = V(), to = V(), local = V(); let yaw = -.28, phase = .08, go = 0, lift = 0, act = null, plan = [], placed = false, headY = 0, headP = 0, headT = 0, seek = null, wait = 0, flash = 0, blinkAt = 2, blink = 0, wag = 0, pace = .9;
  const script = () => [{ look: "you", secs: 2.6 }, { walk: "far" }, { look: "car", secs: 1.0 }, { flash: 1, look: "car", secs: 1.9 }, { look: "you", secs: 1.2 }, { walk: "back" }, { look: "dog", secs: 2.4 }, { look: "light", secs: 1.6 }, { walk: "home" }];
  const spots = { you: () => eye, car: () => to.set(CAR.x - .1, .9, CAR.z + 2), dog: () => to.set(KX - .2, .5, -.95), light: () => signalAt, key: () => to.copy(post.position).setY(box.group.position.y + .04), point: () => to.copy(state.point) };
  const state = { point: V(), pointing: 0, onKey: false, beat: null };
  function stroll(t, dt) {
    if (!act) { act = plan.shift() || (plan = script()).shift(); wait = act.secs || 0; if (act.flash) flash = 1; }
    let want = 0, turn = 0;
    if (act.walk) {
      const goal = path[act.walk], dx = goal.x - at.x, dz = goal.z - at.z, d = Math.hypot(dx, dz), aim = near(Math.atan2(-dz, dx), -Math.PI / 2), off = aim - yaw;   // it always turns through the side that faces you
      turn = Math.min(1, Math.abs(off) * 1.6); yaw += clamp(off, -dt * 2.6, dt * 2.6); want = Math.abs(off) > .5 ? 0 : sstep(0, .07, d) * (1 - Math.abs(off)); if (d < .012) act = null;
    } else if ((wait -= dt) <= 0) act = null;
    go = ease(go, want, dt, 7); lift = ease(lift, Math.max(want, turn * .55), dt, 8);
    // with the sound on, each step lands on a beat of the bass
    let rate = pace; if (state.beat !== null && lift > .3) { const err = ((state.beat / 2 - phase) % 1 + 1.5) % 1 - .5; rate = pace * (1 + clamp(err * 1.6, -.35, .35)); }
    if (lift > .02) phase = (phase + dt * rate) % 1;
    const step = go * 2 * STRIDE / .58 * SIZE * .01 * rate * dt; at.x += Math.cos(yaw) * step; at.z -= Math.sin(yaw) * step;
  }
  function setJay(t, dt) {
    // the hop off the kerb
    const over = at.x + .05 - KX, y = tall && !placed ? 0 : over < -.03 ? .11 : over < .10 ? .11 * (1 - smooth((over + .03) / .13)) + Math.sin((over + .03) / .13 * Math.PI) * .03 : 0;
    jay.root.position.set(at.x, y, at.z); jay.root.rotation.y = yaw; cheek.position.set(at.x - .15, .42, at.z + .75);
    // where it looks: at a key you are on, at your pointer, or at what the script says
    const idle = act && act.look, name = state.onKey ? "key" : idle && state.pointing > 0 ? "point" : idle ? act.look : null; let wy = 0, wp = 0, wt = 0;
    if (name) { local.copy(spots[name]()).sub(jay.root.position); local.y -= .24; const h = Math.hypot(local.x, local.z); wy = clamp(near(Math.atan2(-local.z, local.x), yaw) - yaw, -1.35, 1.35); wp = clamp(Math.atan2(local.y, h), -.35, .42); wt = Math.sin(t * .8) > .55 ? .26 : Math.sin(t * .8 + 2) > .7 ? -.2 : 0; }
    else if (go > .5) wt = 0;
    headY = ease(headY, wy, dt, 11); headP = ease(headP, wp, dt, 11); headT = ease(headT, wt, dt, 13);                              // a bird turns its head in quick jumps
    if (t > blinkAt) { blink = .11; blinkAt = t + 1.6 + (Math.sin(t * 91) * .5 + .5) * 3.4; } blink -= dt;
    jay.pose({ phase, go, lift, yaw: headY, pitch: headP, tilt: headT, breath: Math.sin(t * 2.4), blink: blink > 0 ? 1 : 0, flick: Math.max(0, Math.sin(t * .9) - .93) * 14 * Math.sin(t * 22) });
  }

  // ---------------------------------------------------------------- the light changes to green for a few seconds when Install is pressed
  let green = 0; const press = () => { green = 5.2; };
  const TT = { shadow: 0 };
  return {
    scene, view, ground, keys: box.keys, signalAt, state, frame, press, lampSize: signal.size,
    // Put the jay where it starts, or straight at its place on the crossing.
    place(home) { placed = true; at.copy(home ? path.home : path.start); yaw = home ? -.28 : Math.atan2(-(path.home.z - path.start.z), path.home.x - path.start.x); go = lift = home && !still ? 0 : 1; phase = .045; act = null; plan = home ? script() : [{ walk: "home" }, ...script()]; },
    update(t, dt, cam) {
      eye.copy(cam.position); ground.material.userData.U.uT.value = t; state.pointing = Math.max(0, state.pointing - dt);
      if (!still) stroll(t, dt); else { go = 1; lift = 1; } setJay(t, dt);
      for (const k of box.keys) k.update(t, dt, still);
      green = Math.max(0, green - dt); const g = sstep(0, .25, green), hum = still ? 1 : 1 + .02 * Math.sin(t * 31); signal.set((1 - g) * hum, g * hum); signalLight.color.set(g > .5 ? "#2dff8a" : "#ff3420"); signalLight.intensity = 5 * (g > .5 ? .7 : 1);
      if (still) return;
      flash = Math.max(0, flash - dt / 1.5); const f = 1 + 1.3 * Math.max(0, Math.sin(clamp((1 - flash) * 2.2, 0, 1) * TAU * 2 - .6)) * (flash > 0 ? 1 : 0); car.light(f); beam.intensity = 20 * f;   // the driver flashes twice
      for (const [c, s] of [[car, 0], [car2, 2]]) { c.group.position.y = Math.sin(t * 43 + s) * .0007; c.group.rotation.z = Math.sin(t * 1.3 + s) * .0014; }
      // the dog cannot take its eyes off the bird
      local.set(at.x - dog.group.position.x - KX, 0, at.z - dog.group.position.z); const a = clamp(near(Math.atan2(-local.z, local.x), dog.group.rotation.y) - dog.group.rotation.y, -1.1, 1.1); dog.head.rotation.y = ease(dog.head.rotation.y, a, dt, 4); dog.head.rotation.z = ease(dog.head.rotation.z, -.16, dt, 3); dog.head.rotation.x = ease(dog.head.rotation.x, Math.sin(t * .5) > .6 ? .28 : 0, dt, 4);
      wag = ease(wag, act && act.look === "dog" ? 1 : .15, dt, 3); dog.tail.rotation.y = Math.sin(t * 14) * .55 * wag; dog.group.scale.y = 1 + Math.sin(t * 3.1) * .004;
      for (const p of crowd) { const q = t * .31 + p.seed, down = sstep(.35, .8, Math.sin(q)); p.group.rotation.y = p.yaw + Math.sin(q * .7) * .03; p.group.rotation.z = Math.sin(q * 1.1) * .006; p.head.rotation.x = ease(p.head.rotation.x, down * .42, dt, 3); p.head.rotation.y = ease(p.head.rotation.y, down * -.55 + Math.sin(q * .6) * .14, dt, 3); }
    },
  };
}
