// Things found in a street: a car, a pedestrian signal, and the push button on its pole.
import * as THREE from "three";
import { C, V, S, TAU, clamp, sculpt, rbox, add, mat, flat, lit, paint, halo, word, GREEN, GREEN_INK } from "./kit.js";

// The two figures of the signal, drawn on a 24 by 24 grid.
const figure = (g, k, limbs, hx) => { g.scale(k, k); g.lineCap = g.lineJoin = "round"; g.beginPath(); g.arc(hx, 3.7, 2.35, 0, 7); g.fill(); for (const [w, ...q] of limbs) { g.lineWidth = w; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.stroke(); } };
const STANDING = [[4.6, 12, 9.2, 12, 13.4], [1.9, 8.6, 8.2, 8, 14.2], [1.9, 15.4, 8.2, 16, 14.2], [2.3, 10.8, 14, 10.7, 21.4], [2.3, 13.2, 14, 13.3, 21.4]];
const WALKING = [[3.6, 12.6, 8.8, 11.9, 13.4], [2.2, 11.7, 13.9, 14, 17.1, 16, 20.8], [2.2, 11.7, 13.9, 11.4, 17.5, 7.4, 20.4], [1.9, 12.7, 8.2, 9.8, 10.1, 8, 13.1], [1.9, 12.7, 8.2, 14.7, 10.9, 17.7, 11.8]];

// ---------------------------------------------------------------- a small round car from no maker. It faces +z.
let shapes = null;
export function makeCar({ color, power = 1 }) {
  const g = new THREE.Group();
  if (!shapes) {
    const cabin = (x, y, z, e = 0) => { const t = clamp((y - .85) / .6), a = Math.abs(x) * (1 + t * .2), zz = z + .28; return S.both(S.box(a, y, zz - (zz > 0 ? -t * .34 : t * .3), 0, 1.02, 0, .70 + e, .44 + e, 1.02 + e, .22), y - 1.44 - e + a * a * .12 + zz * zz * .03, .1); };
    const shell = (x, y, z) => {
      const a = Math.abs(x), t = clamp((y - .85) / .6); let d = S.box(a, y, z, 0, .56, 0, .80, .27, 2.0, .2);
      d = S.union(d, S.egg(x, y, z, 0, .62, .95, .66, .34, 1.12), .12);                                             // the bonnet
      d = S.union(d, S.rod(a, y, z, .60, .665, 1.78, .66, .70, .5, .215, .2), .09); d = S.union(d, S.rod(a, y, z, .66, .66, -.5, .60, .64, -1.75, .24, .2), .12);   // the wings
      d = S.union(d, cabin(x, y, z), .07);
      d = S.cut(d, S.both(Math.min(Math.hypot(y - .32, z - 1.22), Math.hypot(y - .32, z + 1.28)) - .37, .5 - a, .02), .04);       // over the wheels
      d = S.cut(d, S.both(Math.hypot(a - .60, y - .668) - .138, 1.945 - z, .01), .02); d = S.cut(d, S.box(a, y, z, 0, .55, 2.06, .33, .115, .14, .07), .03);   // the lamps and the grille
      d = S.cut(d, S.box(a * (1 + t * .16), y, z, 0, 1.13, .9, .55, .19, .75, .09), .015);                          // the windows
      d = S.cut(d, S.box(a, y, z + t * .02, .9, 1.13, .02, .5, .18, .42, .08), .015); return S.cut(d, S.box(a, y, z, .9, 1.13, -.78, .5, .17, .28, .08), .015);
    };
    shapes = { body: sculpt(shell, [-1, .16, -2.3, 1, 1.56, 2.3], .036), glass: sculpt((x, y, z) => S.both(cabin(x, y, z, -.022), .88 - y, .02), [-.8, .8, -1.6, .8, 1.5, 1.2], .055) };
  }
  add(g, shapes.body, mat(color, { roughness: .30 })); add(g, shapes.glass, mat("#0b0e11", { roughness: .06 }));
  const chrome = mat("#eef1f3", { metalness: 1, roughness: .16 }), black = flat("#0c0d0f"), rubber = flat("#121315");
  const bar = (pts, r, m = chrome) => add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 24, r, 10), m);
  bar([[-.86, .43, 1.55], [-.80, .43, 1.98], [-.45, .43, 2.12], [0, .43, 2.15], [.45, .43, 2.12], [.80, .43, 1.98], [.86, .43, 1.55]], .052);
  for (const s of [-1, 1]) add(g, new THREE.CapsuleGeometry(.045, .12, 6, 14), chrome, s * .36, .44, 2.16);
  add(g, rbox(.64, .2, .05, .05), black, 0, .55, 1.94); for (let i = 0; i < 4; i++) bar([[-.29, .49 + i * .042, 2.005], [0, .49 + i * .042, 2.03], [.29, .49 + i * .042, 2.005]], .008);
  const glows = [], glass = lit("#fff1d6", 7 * power);
  for (const s of [-1, 1]) {
    const h = new THREE.Group(); h.position.set(s * .60, .668, 1.985); h.rotation.set(-.06, s * .05, 0); g.add(h); add(h, new THREE.TorusGeometry(.142, .021, 12, 40), chrome);
    const face = add(h, new THREE.SphereGeometry(.137, 28, 14, 0, TAU, 0, Math.PI / 2), glass, 0, 0, -.02, false); face.rotation.x = Math.PI / 2; face.scale.set(1, .35, 1);
    const spark = halo("#ffe9c4", 1.3, 1.5 * power), wide = halo("#ffdcae", 4.2, .22 * power, { tight: 0 }); spark.position.z = wide.position.z = .14; h.add(spark, wide); glows.push(spark, wide);
    add(g, new THREE.SphereGeometry(.036, 14, 10), lit("#ffb25a", 2.2 * power), s * .60, .47, 1.985, false);
    for (const z of [1.22, -1.28]) { const w = add(g, new THREE.CylinderGeometry(.315, .315, .19, 32), rubber, s * .70, .315, z); w.rotation.z = Math.PI / 2; add(g, new THREE.SphereGeometry(.17, 22, 12), chrome, s * .775, .315, z).scale.x = .28; }
    const m = add(g, new THREE.SphereGeometry(.085, 20, 14), chrome, s * .86, 1.0, .48); m.scale.set(1.15, .85, .4); bar([[s * .74, .93, .5], [s * .82, .97, .49]], .012);
  }
  add(g, rbox(.40, .11, .012, .012), mat("#f3f1ea"), 0, .335, 2.145);
  const base = glass.color.clone(); return { group: g, light(k) { glass.color.copy(base).multiplyScalar(k); for (const h of glows) h.userData.set(k); } };
}

// ---------------------------------------------------------------- the signal: a red standing figure over a green walking one
export function makeSignal({ pole, size: w }) {
  const g = new THREE.Group(), black = mat("#14161a", { roughness: .45 }), RED = "#ff2a1f", GO = "#2dff8a";
  add(g, new THREE.CylinderGeometry(.045, .05, pole + w * 2.4, 20), mat("#3a3e44", { roughness: .45, metalness: .4 }), 0, (pole + w * 2.4) / 2, -.12); add(g, rbox(w * 1.34, w * 2.62, .16, .035), black, 0, pole + w * 1.2, 0);
  const dots = (limbs, hx, on) => paint(384, 384, (q, W) => { q.fillStyle = "#000"; q.fillRect(0, 0, W, W); q.fillStyle = q.strokeStyle = on; q.save(); q.translate(W / 26, W / 26); figure(q, W / 26, limbs, hx); q.restore(); q.globalCompositeOperation = "multiply"; const n = 34, c = W / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i + .5) * c, y = (j + .5) * c, r = q.createRadialGradient(x, y, 0, x, y, c * .62); r.addColorStop(0, "#fff"); r.addColorStop(.62, "#fff"); r.addColorStop(1, "#777"); q.fillStyle = r; q.fillRect(x - c / 2, y - c / 2, c + 1, c + 1); } });
  const lens = [[1.83, STANDING, 12, RED], [.57, WALKING, 13.1, GO]].map(([at, limbs, hx, hue]) => {
    const y = pole + w * at, m = new THREE.MeshBasicMaterial({ map: dots(limbs, hx, hue) }); add(g, new THREE.PlaneGeometry(w, w), m, 0, y, .083, false);
    add(g, new THREE.CylinderGeometry(w * .66, w * .66, .2, 32, 1, true, Math.PI * .62, Math.PI * .76), mat("#14161a", { side: THREE.DoubleSide, roughness: .6 }), 0, y - w * .06, .17).rotation.set(Math.PI / 2, Math.PI, 0);
    const near = halo(hue, 1.5, 1.25, { tight: .3 }), wide = halo(hue, 5, .36, { tight: 0 }); for (const h of [near, wide]) { h.position.set(0, y, .2); g.add(h); }
    return { set(k) { m.color.setScalar(.02 + 7 * k); near.userData.set(k); wide.userData.set(k); } };
  });
  return { group: g, at: V(0, pole + w * 1.83, .09), size: w, set(red, go) { lens[0].set(red); lens[1].set(go); } };
}

// ---------------------------------------------------------------- the push button: a small yellow box on a pole, with four keys
export function makeButtons() {
  const g = new THREE.Group(), W = .222, H = .19, PALE = "#eef2f4", DARK = "#1b1f24", keys = [];
  add(g, rbox(W, H, .05, .022, 5), mat("#f0b323", { roughness: .34 })); add(g, rbox(W - .02, H - .02, .006, .003), mat("#101317", { roughness: .5 }), 0, 0, .0245);
  const key = (id, text, x, y, w, h, main, o) => {
    const holder = new THREE.Group(), DEEP = .014; holder.position.set(x, y, .026); g.add(holder);
    const cap = mat(main ? GREEN : DARK, { emissive: C(main ? GREEN : "#8fb8d0"), emissiveIntensity: main ? .92 : 0, roughness: .42 }), solid = add(holder, rbox(w, h, DEEP, .016 * (main ? 1 : .7), 4), cap, 0, 0, DEEP / 2);
    const face = add(holder, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: word(text, w, h, { ink: main ? GREEN_INK : PALE, ...o }), transparent: true, depthWrite: false }), 0, 0, DEEP + .0006, false), home = face.material.map, words = new Map();
    const local = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => V(a * w / 2, b * h / 2, DEEP)), world = local.map((c) => c.clone()), k = { id, world, hot: false, down: false, on: false, hover: 0, push: 0, flash: 0, until: 0 };
    // Show another word on the key for a moment, such as COPIED. Then its own word returns.
    k.say = (text2, secs = 2.2) => { if (!words.has(text2)) words.set(text2, word(text2, w, h, { ink: main ? GREEN_INK : PALE, ...o, size: o.size * (main ? 1 : .86), arrow: false })); face.material.map = words.get(text2); k.until = secs; };
    k.update = (t, dt, still) => {
      if (k.until > 0 && (k.until -= dt) <= 0) face.material.map = home;
      k.hover += ((k.hot ? 1 : 0) - k.hover) * Math.min(1, dt * 14); k.push += ((k.down ? 1 : 0) - k.push) * Math.min(1, dt * 30); k.flash = Math.max(0, k.flash - dt * 2.4);
      cap.emissiveIntensity = main ? .88 + (still ? .04 : .06 * Math.sin(t * 2.2)) + k.hover * .22 + k.flash * .35 : k.hover * .18 + k.flash * .3 + (k.on ? .2 : 0);
      solid.position.z = DEEP / 2 - k.push * .005; face.position.z = DEEP + .0006 - k.push * .005; holder.updateWorldMatrix(true, false); for (let i = 0; i < 4; i++) holder.localToWorld(world[i].copy(local[i]));
    };
    keys.push(k);
  };
  key("install", "INSTALL", 0, .031, W - .036, .088, true, { arrow: true, size: .335, track: .02 });
  key("copy", "COPY", -.064, -.053, .058, .05, false, { size: .27 }); key("github", "GITHUB", .008, -.053, .078, .05, false, { size: .27 }); key("sound", "", .075, -.053, .046, .05, false, { note: true, size: .42 });
  return { group: g, keys };
}
