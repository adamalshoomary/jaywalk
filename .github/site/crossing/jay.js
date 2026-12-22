// The jay, sculpted. It faces +x. It is built in centimetres and scaled to metres.
import * as THREE from "three";
import { C, V, S, TAU, clamp, lerp, smooth, sculpt, add, mat, NOISE } from "./kit.js";
const lin = (h) => { const c = C(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const INK = lin("#0d1016"), BLUE = lin("#2f74e6"), DEEP = lin("#1a48b4"), SKY = lin("#6ba6f5"), WHITE = lin("#fbfbfb"), GREY = lin("#d3d8e0");
const PIVOT = V(3.4, 16.2, 0);                                                  // where the head turns on the neck

// Feathers are painted by a formula over the bird's own shape, so their edges stay sharp from close by.
// uTurn turns the head and uHead throws it forward. Both fade out down the neck.
function painted(code, uni) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .72, sheen: .5, sheenRoughness: .45, sheenColor: C("#bcd2ff") });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      varying vec3 vO, vNo; uniform vec3 uHead, uTurn; uniform float uHeadY;
      float hk(){ return smoothstep(13.6, 18.2, position.y - .6 * max(0., -position.x - 1.)) * uHeadY; }
      vec3 turned(vec3 p, vec3 a){ vec3 c = cos(a), s = sin(a); p.xy = vec2(p.x * c.z - p.y * s.z, p.x * s.z + p.y * c.z); p.yz = vec2(p.y * c.x - p.z * s.x, p.y * s.x + p.z * c.x); p.xz = vec2(p.x * c.y + p.z * s.y, -p.x * s.y + p.z * c.y); return p; }`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = turned(normal, uTurn * hk());")
      .replace("#include <begin_vertex>", "vO = position; vNo = normal; const vec3 PIV = vec3(3.4, 16.2, 0.); vec3 transformed = turned(position - PIV * uHeadY, uTurn * hk()) + PIV * uHeadY + uHead * hk();");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vO, vNo; uniform mat3 normalMatrix; const float uDown = .0016;\n${NOISE}\nfloat down_(vec2 q){ return vn(q) + .5 * vn(q * 2.3 + 5.); }
      float seg(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
      vec3 plumage(vec3 p){ vec3 c = vec3(1.); ${code} return c; }`).replace("#include <map_fragment>", "diffuseColor.rgb = plumage(vO);")
      .replace("#include <normal_fragment_maps>", `{ vec2 q = vO.xy * vec2(1.5, 3.4) + vO.z * 1.3; float e = .04, n0 = down_(q), nx = down_(q + vec2(e, 0.)) - n0, ny = down_(q + vec2(0., e)) - n0; vec3 bump = vec3(nx, ny, nx * .4) / e * uDown; normal = normalize(normal - normalMatrix * (bump - vNo * dot(bump, vNo))); }`);
  };
  m.customProgramCacheKey = () => code;
  return m;
}

export const STRIDE = 4.6;                                                      // centimetres a foot reaches in front of the body, and behind it
export function makeJay() {
  const root = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(.01); root.add(g);
  const uHead = { value: V() }, uTurn = { value: V() }, on = { uHead, uTurn, uHeadY: { value: 1 } }, off = { uHead, uTurn, uHeadY: { value: 0 } };

  // ---- body, neck, head, crest and folded wings, as one solid
  const core = (x, y, z) => {
    let d = S.egg(x, y, z, 1.7, 12.6, 0, 5.0, 4.7, 4.3);                                          // breast
    d = S.union(d, S.egg(x, y, z, -3.2, 11.3, 0, 4.6, 3.3, 3.2), 3);                              // rump
    d = S.union(d, S.rod(x, y, z, 2.6, 14.5, 0, 4.4, 19, 0, 3.5, 2.7), 2.4);                      // neck
    d = S.union(d, S.egg(x, y, z, 5.0, 19.8, 0, 3.5, 3.0, 2.85), 1.2);                            // head
    d = S.union(d, S.egg(x, y, z, 7.4, 19.2, 0, 1.6, 1.25, 1.3), 1.0);                            // the base of the beak
    d = S.union(d, S.rod(x, y, z * 1.25, 4.6, 21.6, 0, -.4, 25.9, 0, 1.75, .22), 1.3);            // crest
    d = S.union(d, S.rod(x, y, z * 1.4, 3.6, 21.3, 0, -1.2, 23.6, 0, 1.5, .2), .7);
    d = S.union(d, S.rod(x, y, z * .8, -5.4, 11.4, 0, -8.6, 11.6, 0, 1.9, .9), 1.6);              // where the tail starts
    return S.union(d, S.egg(x, y, Math.abs(z), .1, 8.4, 1.9, 1.8, 2.6, 1.5), 1.3);                // thighs
  };
  // The wing is the body's own surface, raised, inside an outline drawn from the side. Its tip runs on over the tail.
  const outline = (x, y) => S.union(S.egg(x, y, 0, -1.2, 12.5, 0, 5.1, 3.0, 9), S.rod(x, y, 0, -3.6, 12.3, 0, -10.6, 11.7, 0, 2.1, .45), .9);
  const solid = (x, y, z) => { const a = Math.abs(z), d = core(x, y, z), o = outline(x, y); let w = S.both(d - .52, o, .45); w = S.both(w, .8 - a, .2); w = S.union(w, S.both(S.rod(x, y, a, -4.2, 12.3, 2.5, -10.4, 11.75, 1.25, 1.35, .42), o, .3), .4); return S.union(d, w, .12); };
  const bodyMat = painted(`
    float az = abs(p.z), n = fbm(p.xy * 1.6 + p.z) - .5, f = n * .9;
    float belly = p.y - (12.9 + .12 * p.x) + f;                                        // the back is blue, the belly pale
    c = mix(mix(${WHITE}, ${GREY}, smoothstep(8., 14., p.y) * smoothstep(-6., 3., p.x) * .85), ${BLUE}, smoothstep(-.25, .25, belly));
    c = mix(c, ${WHITE}, smoothstep(10.2, 8.2, p.y) * .6);
    // the head: a white face and throat, a blue crown
    float crown = p.y - (20.75 + .05 * (p.x - 5.)) + f * .5, front = p.x - (2.6 + (p.y - 18.) * .12) + f * .5;
    vec3 h = mix(${WHITE}, ${BLUE}, max(smoothstep(-.2, .2, crown), smoothstep(.2, -.2, front)));
    h = mix(h, ${SKY}, smoothstep(21.2, 24.5, p.y) * .25);
    float neck = smoothstep(14.4, 15.4, p.y + (p.x - 4.) * .35 + f * .4); c = mix(c, h, neck);
    // the black collar, from the back of the crest down to the breast
    float col = min(min(seg(p.xy, vec2(1.1, 21.4), vec2(2.35, 18.2)), seg(p.xy, vec2(2.35, 18.2), vec2(4.3, 15.6))), seg(p.xy, vec2(4.3, 15.6), vec2(8., 14.4)));
    c = mix(c, ${INK}, smoothstep(.12, -.12, col - mix(.42, .85, smoothstep(20., 15., p.y)) + n * .5));
    // the line through the eye
    float eye = min(seg(p.xy, vec2(9., 19.75), vec2(6.8, 20.35)), seg(p.xy, vec2(6.8, 20.35), vec2(3.4, 20.7)));
    c = mix(c, ${INK}, smoothstep(.09, -.09, eye - mix(.13, .3, smoothstep(5., 8., p.x)) + n * .12) * step(1., az));
    c = mix(c, ${INK}, smoothstep(.1, -.1, length(p - vec3(8.7, 20.1, 0.)) - .75));
    // the wing: bars, two white bands, dark flight feathers, and a dark line where it ends
    vec2 e = (p.xy - vec2(-1.2, 12.5)) / vec2(5.1, 3.0); float k0 = length(e), k1 = length(e / vec2(5.1, 3.0)), o1 = k0 * (k0 - 1.) / max(k1, 1e-3), h1 = clamp(dot(p.xy - vec2(-3.6, 12.3), vec2(-7., -.6)) / 49.36, 0., 1.), o2 = length(p.xy - vec2(-3.6, 12.3) - vec2(-7., -.6) * h1) - mix(2.1, .45, h1), hh = clamp(.5 + .5 * (o2 - o1) / .9, 0., 1.), out_ = mix(o2, o1, hh) - .9 * hh * (1. - hh);
    float u = -p.x, v = p.y - 12.1 - .05 * u, onw = smoothstep(.10, -.02, out_ + n * .10) * step(.7, az);
    vec3 w = mix(${BLUE}, ${DEEP}, smoothstep(2., 9., u) * .5); w = mix(w, ${SKY}, smoothstep(.9, 2.6, v) * .28 * smoothstep(5., -2., u));
    float bars = smoothstep(.30, .42, abs(fract((u + v * .55) * .62 + n * .12) - .5)), zone = smoothstep(1.6, 2.6, u + v * .5) * smoothstep(1.7, .9, v); w = mix(w, ${INK}, bars * zone * .92);
    w = mix(w, ${WHITE}, smoothstep(.62, .4, abs(u + v * .75 - 1.6 + n * .5)) * smoothstep(1.9, .8, v)); w = mix(w, ${WHITE}, smoothstep(.55, .3, abs(u + v * .5 - 7.4 + n * .4)) * smoothstep(.9, .2, v));
    w = mix(w, ${INK}, smoothstep(.1, .02, abs(fract(v * 1.35 + u * .05) - .5)) * smoothstep(5., 8., u) * .75); w = mix(w, ${DEEP} * .45, smoothstep(-.34, -.06, out_) * .75);
    c = mix(c, w, onw);
    c *= .95 + .10 * vn(p.xy * vec2(2.2, 4.) + p.z * 2.);`, on);
  add(g, sculpt(solid, [-11.6, 5.2, -5.6, 10, 27, 5.6], .275, 2.2), bodyMat);

  // ---- beak and eyes ride with the head
  const neck = new THREE.Group(), head = new THREE.Group(); neck.rotation.order = "YXZ"; g.add(neck); neck.add(head); head.position.copy(PIVOT).negate();
  const horn = mat("#15171c", { roughness: .32 });
  add(head, sculpt((x, y, z) => S.union(S.rod(x, y, z, 7.5, 19.42, 0, 12.6, 18.78, 0, 1.12, .13), S.rod(x, y, z, 7.4, 18.85, 0, 11.9, 18.62, 0, .86, .1), .1), [6, 16.8, -1.7, 13.2, 21.2, 1.7], .12), horn);
  for (const s of [-1, 1]) { const e = add(head, new THREE.SphereGeometry(.95, 32, 24), new THREE.MeshPhysicalMaterial({ color: C("#0b0a0c"), roughness: .08, clearcoat: 1 }), 6.70, 20.30, s * 1.86); e.scale.z = .70; e.rotation.y = -s * .34;
    add(head, new THREE.SphereGeometry(.2, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) }), 7.06, 20.68, s * 2.40, false); }

  const lids = [-1, 1].map((s) => { const l = add(head, new THREE.SphereGeometry(1.03, 24, 16), mat("#20242e"), 6.70, 20.30, s * 1.88); l.scale.z = .74; l.rotation.y = -s * .34; l.visible = false; return l; });

  // ---- tail: long feathers, barred, laid over each other
  const tailMat = painted(`
    float u = -p.x, n = fbm(p.xz * 1.3) - .5; c = mix(${BLUE}, ${DEEP}, .15 + .3 * vn(p.xz * vec2(.6, 3.)));
    float b = smoothstep(.36, .44, abs(fract(u * .78 + n * .1) - .5)); c = mix(c, ${INK}, b * .82);
    c = mix(c, ${WHITE}, smoothstep(11.4, 12.1, u + abs(p.z) * .25 + n * .4)); c = mix(c, ${INK}, smoothstep(.07, .02, abs(p.z)) * .8);`, off);
  const tail = new THREE.Group(); tail.position.set(-6.6, 11.7, 0); g.add(tail);
  for (let i = 0; i < 7; i++) { const k = i - 3, L = 13 - Math.abs(k) * .9, f = add(tail, sculpt((x, y, z) => S.both(S.box(x, y, z, -L / 2, 0, 0, L / 2, .1, 1.02, .1), S.egg(x, 0, z, -L / 2 + .6, 0, 0, L / 2 + .6, 1, 1.35), .3), [-L - .6, -.45, -1.3, .8, .45, 1.3], .15), tailMat); f.rotation.set(k * .1, -k * .075, 0); f.position.set(0, -Math.abs(k) * .16, k * .42); }
  tail.rotation.z = -.13;

  // ---- legs: thin, dark, with three toes in front and one behind
  const shank = mat("#1b1d23", { roughness: .5 }), fluff = mat("#cfd4db", { roughness: .85 });
  const legs = [-1, 1].map((s) => {
    const mk = (r0, r1, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 14), m); q.castShadow = true; g.add(q); return q; };
    const L = { s, a: mk(1.45, .52, fluff), b: mk(.3, .27, shank), knob: add(g, new THREE.SphereGeometry(.52, 16, 12), fluff), foot: new THREE.Group() }; g.add(L.foot);
    const toe = (ang, len) => { const t = new THREE.Group(); t.rotation.y = ang; L.foot.add(t); add(t, sculpt((x, y, z) => S.union(S.union(S.rod(x, y, z, 0, .3, 0, len, .24, 0, .27, .2), S.ball(x, y, z, len * .52, .28, 0, .29), .12), S.rod(x, y, z, len, .28, 0, len + .75, .04, 0, .17, .04), .1), [-.5, -.15, -.5, len + 1, .8, .5], .1), shank); };
    toe(0, 2.3); toe(.42, 1.9); toe(-.42, 1.9); toe(Math.PI, 1.6); return L;
  });
  const UP = V(0, 1, 0), t = V(), hip = V(), knee = V(), foot = V(), top = V(), thigh = V();
  const span = (m, p, q) => { t.subVectors(q, p); const l = t.length(); m.position.addVectors(p, q).multiplyScalar(.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, t.divideScalar(l)); };
  const p_ = { phase: 0, go: 1, lift: 1, yaw: 0, pitch: 0, tilt: 0, breath: 0, blink: 0, flick: 0 };
  // phase runs from 0 to 1 over two steps. go is the length of the stride: 0 stands still, 1 is a full strut.
  // lift is how high the feet come. yaw, pitch and tilt turn the head.
  function pose(o) {
    Object.assign(p_, o); const { phase, go, lift, yaw, pitch, tilt, breath } = p_;
    const bob = Math.sin(phase * TAU * 2) * .28 * lift, roll = Math.sin(phase * TAU) * .055 * lift, crouch = (1 - lift) * .25 - breath * .12;
    g.position.y = (bob - crouch) * .01; g.rotation.x = roll;
    const h = (phase * 2) % 1, thrust = (h < .35 ? lerp(-1, 1, smooth(h / .35)) : lerp(1, -1, (h - .35) / .65)) * go;            // the head is thrown forward, then held as the body catches up
    uHead.value.set(thrust * .95, -Math.abs(thrust) * .12 - bob * .8, 0); uTurn.value.set(tilt, yaw, pitch);
    neck.position.copy(PIVOT).add(uHead.value); neck.rotation.set(tilt, yaw, pitch);
    tail.rotation.set(.30, Math.sin(phase * TAU) * .06 * lift, -.13 + Math.sin(phase * TAU * 2 + .8) * .05 * lift + p_.flick * .22); for (const l of lids) l.visible = p_.blink > .5;
    legs.forEach((L, i) => {
      const p = (phase + (i ? .5 : 0)) % 1, down = p < .58, k = down ? p / .58 : (p - .58) / .42, rest = (1 - lift) * (i ? 1.0 : -.7);
      const x = (down ? lerp(STRIDE, -STRIDE, k) : lerp(-STRIDE, STRIDE, smooth(k))) * go + rest, y = down ? 0 : Math.sin(k * Math.PI) * 3.1 * lift;
      foot.set(x + .3, y - bob + crouch, L.s * 1.65); hip.set(.2, 7.6, L.s * 1.9);
      L.foot.position.copy(foot); L.foot.rotation.z = (down ? (k > .8 ? -(k - .8) * 2.2 : 0) : lerp(-1.0, .35, smooth(k))) * Math.max(go, lift * .6);
      top.copy(foot); top.y += .3; const dx = top.x - hip.x, dy = top.y - hip.y, dd = Math.min(Math.hypot(dx, dy), 9.3), la = 4.0, lb = 5.4, aa = (la * la - lb * lb + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, la * la - aa * aa));
      knee.set(hip.x + dx / dd * aa + dy / dd * hh, hip.y + dy / dd * aa - dx / dd * hh, lerp(hip.z, foot.z, .5));                                     // a bird's ankle bends backward
      thigh.copy(hip); thigh.y += .9; span(L.a, thigh, knee); span(L.b, knee, top); L.knob.position.copy(knee);
    });
  }
  pose({ phase: .08 });
  return { root, pose };
}
