// The ones who wait: people at the kerb, and a dog on a lead. All of them are sculpted, and equal parts share one shape.
import * as THREE from "three";
import { C, V, S, clamp, smooth, sculpt, add, flat } from "./kit.js";
const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };

// A person who stands with their hands in their pockets. They face +z and are 1.76 m tall.
export function makePerson({ coat, legs, skin = "#c98d68", hair = "#2a1c17", shoes, long = false }) {
  const g = new THREE.Group(), R = S.rod, E = S.egg;
  add(g, once("legs", () => sculpt((x, y, z) => { let d = E(x, y, z, 0, .97, -.005, .145, .13, .10); for (const [s, k, a] of [[1, .02, .015], [-1, 0, -.02]]) { d = S.union(d, R(x, y, z, s * .095, .91, 0, s * .095, .52, k, .092, .072), .05); d = S.union(d, R(x, y, z, s * .095, .52, k, s * .095, .11, a, .072, .07), .025); } return d; }, [-.3, .02, -.2, .3, 1.2, .2], .03)), flat(legs));
  for (const [s, a] of [[1, .015], [-1, -.02]]) add(g, once("shoe", () => sculpt((x, y, z) => S.both(S.union(E(x, y, z, 0, 0, .075, .052, .055, .155), S.ball(x, y, z, 0, .035, -.02, .058), .04), -.045 - y, .01), [-.08, -.08, -.16, .08, .12, .26], .022)), flat(shoes), s * .095, .05, a);
  add(g, once("coat" + long, () => sculpt((x, y, z) => {
    let d = R(x * .82, y, z, 0, 1.08, -.005, 0, 1.36, 0, .148, .144); d = S.union(d, R(x, y, z, -.14, 1.415, 0, .14, 1.415, 0, .075, .075), .06); d = S.union(d, R(x, y, z, 0, 1.42, 0, 0, 1.51, .01, .085, .066), .04);
    const hem = long ? .56 : .93; d = S.union(d, S.both(R(x * .86, y, z, 0, 1.1, -.01, 0, hem - .1, long ? -.02 : -.005, .152, long ? .212 : .168), hem - y, .01), .05);
    const a = Math.abs(x); d = S.union(d, R(a, y, z, .185, 1.40, 0, .235, 1.13, -.09, .062, .056), .035); return S.union(d, R(a, y, z, .235, 1.13, -.09, .17, .97, .10, .056, .046), .03);
  }, [-.36, long ? .5 : .85, -.38, .36, 1.6, .38], .028)), flat(coat));
  const col = add(g, once("collar", () => new THREE.TorusGeometry(.066, .017, 10, 30)), flat(coat), 0, 1.522, .008); col.rotation.x = Math.PI / 2 + .12;
  const head = new THREE.Group(); head.position.set(0, 1.55, .02); g.add(head);
  add(head, once("head", () => sculpt((x, y, z) => { let d = E(x, y, z, 0, 0, 0, .082, .112, .098); d = S.union(d, R(x, y, z, 0, -.05, -.015, 0, -.13, -.02, .05, .052), .03); d = S.union(d, E(x, y, z, 0, -.012, .098, .014, .02, .02), .018); d = S.union(d, E(Math.abs(x), y, z, .083, -.005, -.005, .012, .026, .018), .008); return S.union(d, E(x, y, z, 0, -.075, .035, .045, .035, .045), .03); }, [-.13, -.2, -.13, .13, .14, .14], .014)), flat(skin), 0, .085, 0);
  add(head, once("hair", () => sculpt((x, y, z) => { let d = E(x, y, z, 0, .035, -.014, .096, .104, .104); d = S.union(d, E(x, y, z, 0, .105, .03, .08, .045, .07), .03); d = S.cut(d, S.box(x, y, z, 0, -.055, .11, .075, .10, .085, .04), .02); return S.both(d, -(y + .062 + z * .25), .012); }, [-.13, -.12, -.15, .13, .18, .13], .014)), flat(hair), 0, .085, 0);
  return { group: g, head };
}

// The dog sits, looks along +x, and waits as it was told to.
export function makeDog({ coat = "#d9b98a", dark = "#6b4a30", collar = "#c0392b" } = {}) {
  const g = new THREE.Group(), fur = flat(coat), NX = .055, NY = .40;
  add(g, sculpt((x, y, z) => { const a = Math.abs(z); let d = S.egg(x, y, z, -.10, .17, 0, .155, .165, .125); d = S.union(d, S.rod(x, y, z, -.02, .22, 0, .062, .40, 0, .105, .077), .08);
    d = S.union(d, S.rod(x, y, a, .07, .30, .062, .10, .03, .062, .036, .027), .05); d = S.union(d, S.egg(x, y, a, .125, .022, .062, .045, .024, .03), .02); d = S.union(d, S.egg(x, y, a, -.10, .11, .11, .10, .10, .05), .05); d = S.union(d, S.egg(x, y, a, .02, .022, .115, .07, .024, .032), .03); return Math.max(d, -y); }, [-.3, -.02, -.22, .22, .54, .22], .0175), fur);
  const head = new THREE.Group(); head.position.set(NX, NY, 0); head.rotation.order = "YXZ"; g.add(head); const inner = new THREE.Group(); inner.position.set(-NX, -NY, 0); head.add(inner);
  add(inner, sculpt((x, y, z) => { let d = S.rod(x, y, z, .055, .39, 0, .085, .47, 0, .076, .072); d = S.union(d, S.egg(x, y, z, .10, .52, 0, .088, .078, .076), .05); return S.union(d, S.rod(x, y, z, .14, .50, 0, .235, .475, 0, .05, .036), .04); }, [-.06, .28, -.12, .32, .64, .12], .013), fur);
  for (const s of [-1, 1]) { const e = add(inner, once("ear", () => sculpt((x, y, z) => S.egg(x, y, z, 0, -.045, 0, .036, .07, .014), [-.05, -.13, -.03, .05, .04, .03], .010)), flat(dark), .075, .575, s * .072); e.rotation.set(s * -.25, 0, .15); add(inner, new THREE.SphereGeometry(.0135, 16, 12), flat("#0a0808"), .168, .538, s * .046); }
  add(inner, new THREE.SphereGeometry(.019, 16, 12), flat("#0f0b0a"), .268, .485, 0);
  const c = add(g, new THREE.TorusGeometry(.082, .011, 10, 36), flat(collar), .062, .40, 0); c.rotation.set(Math.PI / 2, .42, 0);
  const tail = new THREE.Group(); tail.position.set(-.22, .06, 0); g.add(tail); add(tail, sculpt((x, y, z) => S.rod(x, y, z, 0, 0, 0, -.17, .06, .02, .032, .016), [-.22, -.05, -.06, .05, .11, .07], .013), fur);
  return { group: g, head, tail };
}
