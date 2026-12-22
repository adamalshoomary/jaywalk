// Starts the page: films the street, pulls the focus from the red light to the jay, and joins the push button's keys to the page's real links.
import * as THREE from "three";
import { V, clamp, smooth, mirror } from "./kit.js";
import { createLens } from "./lens.js";
import { create } from "./scene.js";
import { createSound } from "./sound.js";

const root = document.documentElement, canvas = document.getElementById("view"), params = new URLSearchParams(location.search);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("still"), card = params.has("card");   // ?card holds one frame, for the link preview picture
const LINE = "Install the jaywalk mod from https://github.com/adamalshoomary/jaywalk.";
let BLACK = .9;                                                                  // seconds the name stands alone, less what the street took to build
const DARK = "#121417", IN = 1.5, HOLD = 2.5, PULL = 1.5;             // seconds: the street coming up, the hold on the red light, and the pull to the jay

function fail(err) { root.classList.remove("live", "boot", "told"); root.classList.add("fallback"); if (err) console.error(err); }

async function start() {
  if (params.has("plain")) return fail();                       // ?plain shows the page without the street
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }); } catch (err) { return fail(err); }
  if (!renderer.capabilities.isWebGL2) return fail();
  root.classList.add("boot"); const born = performance.now();   // the street is on its way: hold the plain buttons back
  renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let lost = false; canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; fail(); });
  if (document.fonts && document.fonts.load) await document.fonts.load("700 64px Bricolage").catch(() => {});

  const lens = createLens(renderer), mir = mirror(renderer), sound = createSound(), frozen = still || card, street = await create({ renderer, mir, lens, still: frozen });
  const cam = new THREE.PerspectiveCamera(33, 1, .05, 120), { view } = street; lens.U.uFadeTo.value.set(DARK).convertLinearToSRGB(); if (frozen) { lens.quality.value = 160; lens.setSamples(4); }

  // ---------------------------------------------------------------- size, and how sharp to draw
  let W = 1, H = 1, scale = 1;
  function resize() {
    W = card ? 1280 : innerWidth; H = card ? 640 : innerHeight; const most = card ? 4e6 : 2.1e6, dpr = Math.min(card ? 2 : devicePixelRatio || 1, 2, Math.sqrt(most / (W * H)));   // never more than about 2.1 million points
    const w = Math.max(2, Math.round(W * dpr * scale)), h = Math.max(2, Math.round(H * dpr * scale));
    renderer.setSize(w, h, false); lens.resize(w, h); mir.setSize(w * .45, h * .45); lens.dof.uMax.value = h * .0125;
    street.frame(W / H); root.classList.toggle("tall", W / H < .9); root.style.setProperty("--u", H * Math.tan(18.2 * Math.PI / 180) / Math.tan(view.fov * Math.PI / 360) + "px"); cam.fov = view.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
  }
  addEventListener("resize", resize); resize(); street.place(frozen);

  // ---------------------------------------------------------------- where you look
  const look = { x: 0, y: 0, sx: 0, sy: 0 }, ray = V(); let drag = null;
  const point = (x, y) => { ray.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position).normalize(); street.state.point.copy(cam.position).addScaledVector(ray, view.focus * .9); street.state.pointing = 2.5; };
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") { look.x = clamp(e.clientX / W * 2 - 1, -1, 1); look.y = clamp(e.clientY / H * 2 - 1, -1, 1); } else if (drag) { look.x = clamp(drag.lx - (e.clientX - drag.x) / W * 2.4, -1, 1); look.y = clamp(drag.ly - (e.clientY - drag.y) / H * 2.4, -1, 1); }
    point(e.clientX, e.clientY);
  }, { passive: true });
  addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") drag = { x: e.clientX, y: e.clientY, lx: look.x, ly: look.y }; point(e.clientX, e.clientY); }, { passive: true });
  for (const up of ["pointerup", "pointercancel"]) addEventListener(up, () => { drag = null; });
  document.addEventListener("mouseleave", () => { look.x = look.y = 0; });

  // ---------------------------------------------------------------- the button's keys are the page's real links
  const say = document.getElementById("say"), byId = Object.fromEntries(street.keys.map((k) => [k.id, k])), keys = street.keys.map((key) => ({ key, el: document.getElementById("k-" + key.id) }));
  const hot = () => { street.state.onKey = street.keys.some((k) => k.hot); };
  for (const { key, el } of keys) {
    el.addEventListener("pointerenter", () => { key.hot = true; hot(); }); el.addEventListener("pointerleave", () => { key.hot = key.down = false; hot(); });
    el.addEventListener("focus", () => { if (el.matches(":focus-visible")) { key.hot = true; hot(); } }); el.addEventListener("blur", () => { key.hot = false; hot(); });
    el.addEventListener("pointerdown", () => { key.down = true; }); for (const up of ["pointerup", "pointercancel"]) el.addEventListener(up, () => { key.down = false; });
    el.addEventListener("click", () => { sound.click(); key.flash = 1; });
  }
  document.getElementById("k-install").addEventListener("click", () => { byId.install.say("OPENING"); byId.copy.flash = 1; street.press(); sound.go(); say.textContent = "Opening Claude Code. If nothing opens, copy the install line and paste it into Claude Code."; });
  document.getElementById("k-copy").addEventListener("click", async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(LINE); }
    catch (err) {                                                               // an older way, for a browser that refuses the first
      const box = document.createElement("textarea"); box.value = LINE; box.setAttribute("readonly", ""); box.style.cssText = "position:fixed;left:-99px;top:0;opacity:0"; document.body.append(box); box.select(); try { ok = document.execCommand("copy"); } catch (e) { ok = false; } box.remove();
    }
    byId.copy.say(ok ? "COPIED" : "FAILED"); say.textContent = ok ? "Copied. Paste it into Claude Code." : "Copy failed. The line is: " + LINE;
  });
  document.getElementById("k-sound").addEventListener("click", (e) => { const on = sound.toggle(); e.currentTarget.setAttribute("aria-pressed", on); byId.sound.on = on; say.textContent = on ? "Sound on." : "Sound off."; });
  document.addEventListener("visibilitychange", () => sound.hush(document.hidden));
  // Lay each real link over its key, so a click, a tap or the Tab key reaches it.
  const p3 = V();
  function place() {
    for (const { key, el } of keys) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of key.world) { p3.copy(q).project(cam); const x = (p3.x + 1) / 2 * W, y = (1 - p3.y) / 2 * H; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const pad = key.id === "install" ? 0 : Math.max(0, (W < 700 ? 44 : 0) - (y1 - y0));                                          // a finger needs a taller target than a mouse, so the small keys reach down
      el.style.transform = `translate(${x0.toFixed(1)}px, ${y0.toFixed(1)}px)`; el.style.width = (x1 - x0).toFixed(1) + "px"; el.style.height = (y1 - y0 + pad).toFixed(1) + "px";
    }
  }
  // The red dot of the j flies to the signal and becomes its lamp.
  function fly() {
    const dot = document.querySelector(".dot"); if (!dot || !dot.animate) return; const r = dot.getBoundingClientRect(); p3.copy(street.signalAt).project(cam);
    const x = (p3.x + 1) / 2 * W - r.left - r.width / 2, y = (1 - p3.y) / 2 * H - r.top - r.height / 2, k = street.lampSize / (2 * view.far * Math.tan(cam.fov * Math.PI / 360)) * H / r.height;
    dot.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${x}px, ${y}px) scale(${k})`, opacity: 1, offset: .74 }, { transform: `translate(${x}px, ${y}px) scale(${k * 1.12})`, opacity: 0 }], { duration: 1450, easing: "cubic-bezier(.5, 0, .2, 1)", fill: "forwards" });
  }

  // ---------------------------------------------------------------- one frame
  const right = V(), upv = V(), fwd = V(), eye = V(), UP = V(0, 1, 0), at = params.has("at") ? parseFloat(params.get("at")) || 0 : null;   // ?at=3.5 runs the shot to that second and holds it
  let last = performance.now(), t = 0, frames = 0, slow = 0, fast = 0, climbs = 0, shown = false, told = false, focus = frozen ? 1 : 0, up = 0;
  function step(dt) {
    t += dt; look.sx += (look.x - look.sx) * Math.min(1, dt * 2.2); look.sy += (look.y - look.sy) * Math.min(1, dt * 2.2);
    const v = view, move = frozen ? 0 : 1, back = move * (1 - smooth(clamp((t - BLACK) / 7))) * .16;                                // the camera starts a little farther off and moves in
    fwd.subVectors(v.target, v.pos).normalize(); right.crossVectors(fwd, UP).normalize(); upv.crossVectors(right, fwd);
    eye.copy(v.pos).addScaledVector(fwd, -back).addScaledVector(right, look.sx * v.sway + move * Math.sin(t * .23) * v.sway * .3).addScaledVector(upv, -look.sy * v.sway * .4 + move * Math.sin(t * .19 + 1) * v.sway * .14);
    cam.position.copy(eye); cam.lookAt(v.target); cam.updateMatrixWorld();
    if (!frozen) { up += ((look.sy < -.62 && !street.state.onKey ? 1 : 0) - up) * Math.min(1, dt * 4); const want = t < BLACK + HOLD ? 0 : up > .6 ? 0 : 1; focus = clamp(focus + Math.sign(want - focus) * Math.min(Math.abs(want - focus), dt / (t < BLACK + HOLD + PULL + .5 ? PULL : .7))); }   // look up at the light, and it comes sharp
    street.state.beat = sound.beat;
    if (t > BLACK + .2 || frozen) street.update(t, dt, cam); else street.update(t, 0, cam);
  }
  function draw() {
    const k = smooth(focus), dist = 1 / (1 / view.far + (1 / view.focus - 1 / view.far) * k); lens.dof.uFocus.value = dist; lens.dof.uRange.value = view.range * (focus < 1 ? 1 + (1 - k) * .4 : 1);
    lens.U.uFade.value = frozen ? 0 : 1 - smooth(clamp((t - BLACK) / IN));
    street.scene.updateMatrixWorld(); mir.render(street.scene, cam, [street.ground]);
    renderer.setRenderTarget(lens.main); renderer.clear(); renderer.render(street.scene, cam); lens.render(t, cam, street.scene); place();
    if (!shown && ++frames > 2 && (frozen || t > BLACK)) { shown = true; if (!frozen) fly(); root.classList.add("live"); }
    if (!told && (frozen || t > BLACK + HOLD + PULL)) { told = true; root.classList.add("told"); }
  }
  // Draw less sharply while the machine is slow.
  function pace(raw) {
    if (t < BLACK + IN) return; if (raw > .0215 && raw < .12) slow++; else if (raw < .0175) fast++;                                 // a much slower frame comes from a hidden tab, so it is left out
    if (slow > 45) { if (lens.quality.value > 22) lens.quality.value = 22; else if (scale > .6) { scale = Math.max(.6, scale * .87); resize(); } slow = fast = 0; }
    else if (fast > 480 && slow < 10 && climbs < 3 && (scale < 1 || lens.quality.value < 34)) { climbs++; if (scale < 1) { scale = Math.min(1, scale / .87); resize(); } else lens.quality.value = 34; slow = fast = 0; }   // and more sharply again once it keeps up
    else if (slow + fast > 700) slow = fast = 0;
  }
  function frame(now) { if (lost) return; const raw = (now - last) / 1000; last = now; step(Math.min(.05, raw)); draw(); pace(raw); requestAnimationFrame(frame); }

  if (card) root.classList.add("card"); if (frozen) root.classList.add("cut");
  // ?debug hands the page's parts to the console.
  if (params.has("debug")) window.__street = { street, cam, lens, renderer, sound, look, step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); }, draw, get t() { return t; }, get scale() { return scale; }, built: performance.now() - born };
  if (at !== null || frozen) { if (at !== null) { root.classList.add("cut"); for (let i = 0; i < at * 60; i++) step(1 / 60); } else step(1 / 60); const hold = () => { if (lost) return; if (at === null) step(0); draw(); }; for (let i = 0; i < 4; i++) hold(); if (at === null) { addEventListener("resize", hold); for (const e of ["pointermove", "pointerdown", "pointerup", "click", "focusin", "focusout"]) addEventListener(e, () => requestAnimationFrame(() => { step(1 / 20); draw(); })); } return; }
  step(0); draw(); frames = 0;                                                   // one frame in the dark first, so nothing stutters as the picture comes up
  BLACK = clamp(1.5 - (performance.now() - born) / 1000, .25, .9); requestAnimationFrame((n) => { last = n; frame(n); });
}
start().catch(fail);
