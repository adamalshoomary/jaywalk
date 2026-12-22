// Parts the street is built from: numbers, a sculpting tool, shapes, materials, words, glows, and a wet road that mirrors.
import * as THREE from "three";
export const C = (h) => new THREE.Color(h);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const sstep = (a, b, x) => smooth(clamp((x - a) / (b - a)));
export const ease = (from, to, dt, rate) => from + (to - from) * (1 - Math.exp(-dt * rate));
export function mulberry(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// The page's colours. Green is kept for the things you can press, and nothing else in the street uses it.
export const GREEN = "#19e36b", GREEN_INK = "#02150a", CLAY = "#D97757";
export const FACE = "Bricolage, 'Helvetica Neue', Arial, sans-serif";

// ---------------------------------------------------------------- sculpting
// A solid is a function that gives the distance to its surface. These join, cut and shape such solids.
export const S = {
  union: (a, b, k = 0) => { if (!k) return Math.min(a, b); const h = clamp(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); },
  cut: (a, b, k = 0) => { if (!k) return Math.max(a, -b); const h = clamp(.5 - .5 * (b + a) / k); return a + (-b - a) * h + k * h * (1 - h); },
  both: (a, b, k = 0) => { if (!k) return Math.max(a, b); const h = clamp(.5 - .5 * (b - a) / k); return b + (a - b) * h + k * h * (1 - h); },
  ball: (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r,
  egg: (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz); return k0 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; },
  box: (x, y, z, cx, cy, cz, hx, hy, hz, r = 0) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; },
  rod: (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t); },   // a tapered rod from a to b
};
// This turns a solid into a smooth mesh. `box` is [x0, y0, z0, x1, y1, z1] and `cell` is the size of one cell.
// Whole blocks that lie far from the surface are skipped. `slack` says how much the function may overstate a distance.
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], CX = [0, 1, 0, 1, 0, 1, 0, 1], CY = [0, 0, 1, 1, 0, 0, 1, 1], CZ = [0, 0, 0, 0, 1, 1, 1, 1];
export function sculpt(f, box, cell, slack = 1.5) {
  const [x0, y0, z0] = box, nx = Math.ceil((box[3] - x0) / cell) + 1, ny = Math.ceil((box[4] - y0) / cell) + 1, nz = Math.ceil((box[5] - z0) / cell) + 1, B = 5, R = B * cell * .87 * slack;
  const d = new Float32Array(nx * ny * nz), sx_ = nx, sxy = nx * ny, open = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const i1 = Math.min(nx, i + B), j1 = Math.min(ny, j + B), k1 = Math.min(nz, k + B), m = f(x0 + (i + i1 - 1) / 2 * cell, y0 + (j + j1 - 1) / 2 * cell, z0 + (k + k1 - 1) / 2 * cell), far = Math.abs(m) > R;
    for (let c = k; c < k1; c++) for (let b = j; b < j1; b++) for (let a = i; a < i1; a++) d[a + b * sx_ + c * sxy] = far ? m : f(x0 + a * cell, y0 + b * cell, z0 + c * cell);
    if (!far) open.push(i, j, k);
  }
  const vert = new Map(), pos = [], idx = [], v = new Float32Array(8), at = (i, j, k) => i + j * sx_ + k * sxy;
  // the cells of an open block, and of the row just before it, can hold a piece of the surface
  for (let q = 0; q < open.length; q += 3) for (let k = Math.max(0, open[q + 2] - 1); k < Math.min(nz - 1, open[q + 2] + B); k++) for (let j = Math.max(0, open[q + 1] - 1); j < Math.min(ny - 1, open[q + 1] + B); j++) for (let i = Math.max(0, open[q] - 1); i < Math.min(nx - 1, open[q] + B); i++) {
    const id = at(i, j, k); if (vert.has(id)) continue;
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = d[id + CX[c] + CY[c] * sx_ + CZ[c] * sxy]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let n = 0, sx = 0, sy = 0, sz = 0;
    for (const [a, b] of EDGES) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += CX[a] + (CX[b] - CX[a]) * t; sy += CY[a] + (CY[b] - CY[a]) * t; sz += CZ[a] + (CZ[b] - CZ[a]) * t; n++; }
    vert.set(id, pos.length / 3); pos.push(x0 + (i + sx / n) * cell, y0 + (j + sy / n) * cell, z0 + (k + sz / n) * cell);
  }
  const quad = (a, b, c, e, flip) => { a = vert.get(a); b = vert.get(b); c = vert.get(c); e = vert.get(e); if (a === undefined || b === undefined || c === undefined || e === undefined) return; if (flip) idx.push(a, c, b, a, e, c); else idx.push(a, b, c, a, c, e); };
  for (const id of vert.keys()) {
    const i = id % sx_, j = Math.floor(id / sx_) % ny, k = Math.floor(id / sxy), a = d[id] < 0; if (!i || !j || !k) continue;
    if (a !== (d[id + 1] < 0)) quad(at(i, j - 1, k - 1), at(i, j, k - 1), id, at(i, j - 1, k), !a);
    if (a !== (d[id + sx_] < 0)) quad(at(i - 1, j, k - 1), at(i - 1, j, k), id, at(i, j, k - 1), !a);
    if (a !== (d[id + sxy] < 0)) quad(at(i - 1, j - 1, k), at(i, j - 1, k), id, at(i - 1, j, k), !a);
  }
  const nor = new Float32Array(pos.length), e = cell * .35;
  for (let i = 0; i < pos.length; i += 3) {                                      // pull each point onto the true surface, and take its slope from there
    let x = pos[i], y = pos[i + 1], z = pos[i + 2], gx, gy, gz, l;
    for (let r = 0; r < 2; r++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (r === 0) { const q = clamp(f(x, y, z), -cell, cell); x -= gx * q; y -= gy * q; z -= gz * q; } }
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; nor[i] = gx; nor[i + 1] = gy; nor[i + 2] = gz;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

// ---------------------------------------------------------------- shapes and materials
export function rbox(w, h, d, r, m = 3) {                                       // a box with rounded edges
  r = Math.max(.0004, Math.min(r, w / 2, h / 2, d / 2)); const n = 2 * m + 1, g = new THREE.BoxGeometry(w, h, d, n, n, n), p = g.attributes.position, nor = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < p.count; i++) { v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i); let len = 0;
    for (let a = 0; a < 3; a++) { const k = Math.round((v[a] + H[a]) / (2 * H[a]) * n), off = k <= m ? -H[a] + r - r * Math.tan((m - k) / m * Math.PI / 4) : H[a] - r + r * Math.tan((k - m - 1) / m * Math.PI / 4); c[a] = clamp(off, -H[a] + r, H[a] - r); v[a] = off - c[a]; len += v[a] * v[a]; }
    len = Math.sqrt(len) || 1; p.setXYZ(i, c[0] + v[0] / len * r, c[1] + v[1] / len * r, c[2] + v[2] / len * r); nor.setXYZ(i, v[0] / len, v[1] / len, v[2] / len); }
  g.computeBoundingSphere(); return g;
}
export const add = (parent, geo, material, x = 0, y = 0, z = 0, shadow = true) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; };
export const mat = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: C(hex), roughness: .6, metalness: 0, ...o });
export const flat = (hex, o = {}) => new THREE.MeshLambertMaterial({ color: C(hex), emissive: C(hex), emissiveIntensity: .17, ...o });                             // for things that are far off or out of focus, which take less work to light
export const lit = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: C(hex).multiplyScalar(k), ...o });   // a thing that gives its own light
export function paint(w, h, draw, { srgb = true, repeat, mips = true } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } t.anisotropy = 8; t.generateMipmaps = mips; if (!mips) t.minFilter = THREE.LinearFilter; return t;
}
// Words on a key, a kerb or a sign.
export function word(text, w, h, { weight = 700, ink = "#fff", size = .4, track = .04, arrow = false, note = false, px = 0 } = {}) {
  const k = px || Math.min(1800 / w, 700 / h); return paint(Math.round(w * k), Math.round(h * k), (g, W, H) => {
    g.fillStyle = g.strokeStyle = ink; g.lineCap = g.lineJoin = "round"; const s = H * size;
    if (note) { const cx = W / 2 - s * .05, cy = H / 2, u = s * .19; g.beginPath(); g.ellipse(cx - u * .9, cy + u * 2.1, u * 1.25, u * .95, -.35, 0, 7); g.fill(); g.lineWidth = u * .6; g.beginPath(); g.moveTo(cx + u * .15, cy + u * 2); g.lineTo(cx + u * .15, cy - u * 2.7); g.quadraticCurveTo(cx + u * 2.2, cy - u * 2.1, cx + u * 1.9, cy - u * .3); g.stroke(); return; }   // a quaver, for the sound key
    g.font = `${weight} ${s}px ${FACE}`; try { g.letterSpacing = s * track + "px"; } catch (e) { /* older browsers keep the default spacing */ }
    g.textBaseline = "alphabetic"; const m = g.measureText(text), tri = arrow ? s * .56 : 0, gap = arrow ? s * .34 : 0, tw = m.width - s * track, x = (W - tri - gap - tw) / 2, y = H / 2 + s * .36;
    if (arrow) { const q = tri * .62, cy = H / 2; g.lineWidth = s * .06; g.beginPath(); g.moveTo(x, cy - q); g.lineTo(x + tri, cy); g.lineTo(x, cy + q); g.closePath(); g.fill(); g.stroke(); }
    g.fillText(text, x + tri + gap, y);
  });
}

// ---------------------------------------------------------------- light
// A soft glow round a lamp. It is laid over the haze, and it hides behind things that stand in front of the lamp.
export const glowU = { tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: .1 }, uFar: { value: 100 }, uTest: { value: 1 } };
const quad = new THREE.PlaneGeometry(1, 1);
export function halo(hex, size, k = 1, { tight = 1 } = {}) {
  const base = C(hex).multiplyScalar(k), m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...glowU, uC: { value: base.clone() }, uS: { value: size }, uP: { value: tight } },
    vertexShader: "uniform float uS; varying vec2 vQ; varying float vZ; void main(){ vQ = position.xy * 2.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); vZ = -c.z; c.xy += position.xy * uS; gl_Position = projectionMatrix * c; }",
    fragmentShader: "precision highp float; varying vec2 vQ; varying float vZ; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear, uFar, uTest, uP; uniform vec3 uC; void main(){ float d = length(vQ); if (d > 1.) discard; float e = 1. - d, a = pow(e, 2.) * .22 + pow(e, 5.) * .8 + pow(e, 16.) * 1.6 * uP; if (uTest > .5) { float z = texture2D(tDepth, gl_FragCoord.xy / uRes).r * 2. - 1.; z = 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); a *= smoothstep(vZ - .5, vZ - .12, z); } gl_FragColor = vec4(uC * a, 1.); }" }));
  m.layers.set(2); m.frustumCulled = false; m.userData.set = (v, hue) => m.material.uniforms.uC.value.copy(hue ? C(hue).multiplyScalar(k) : base).multiplyScalar(v); return m;
}
// The light every material sees around it: a sky, a ground, and soft lamps for the highlights.
export function surround(renderer, { top, side, low, lamps = [] }) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: C(top) }, b: { value: C(side) }, c: { value: C(low) } },
    vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec3 d; uniform vec3 a, b, c; void main(){ float h = normalize(d).y; gl_FragColor = vec4(h > 0. ? mix(b, a, smoothstep(0., .8, h)) : mix(b, c, smoothstep(0., .25, -h)), 1.); }" })));
  for (const [hex, power, x, y, z, w, h] of lamps) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(hex, power, { side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}

export const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(.8, .6, -.6, .8) * p * 2.03 + 17.1; a *= .5; } return s / .97; }
`;

// ---------------------------------------------------------------- the wet road
// What a flat ground at y = 0 mirrors: the scene drawn again from under the ground.
export function mirror(renderer) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const cam = new THREE.PerspectiveCamera(), M = new THREE.Matrix4(), p = V(), q = V(), u = V();
  return { texture: rt.texture, matrix: M, setSize(a, b) { rt.setSize(Math.max(2, Math.round(a)), Math.max(2, Math.round(b))); },
    render(scene, eye, hide) {
      eye.getWorldPosition(p); eye.getWorldDirection(q).add(p); u.set(0, 1, 0).applyQuaternion(eye.quaternion);
      cam.position.set(p.x, -p.y, p.z); cam.up.set(u.x, -u.y, u.z); cam.lookAt(q.x, -q.y, q.z); cam.projectionMatrix.copy(eye.projectionMatrix); cam.projectionMatrixInverse.copy(eye.projectionMatrixInverse); cam.updateMatrixWorld(); cam.layers.set(0); cam.layers.enable(2);
      M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      const auto = renderer.shadowMap.autoUpdate; for (const o of hide) o.visible = false; renderer.shadowMap.autoUpdate = false; glowU.uTest.value = 0;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
      glowU.uTest.value = 1; renderer.shadowMap.autoUpdate = auto; for (const o of hide) o.visible = true;
    } };
}
// `code` is GLSL that sets, from vec2 p in metres: vec3 base, float wet (0 dry to 1 a puddle), vec2 slope (tilt of the water), float rough.
export function wetGround(mir, code, { strength = 1, blur = 5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, metalness: 0, envMapIntensity: .55 }), U = { uMir: { value: mir.texture }, uMirM: { value: mir.matrix }, uT: { value: 0 }, uStr: { value: strength } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec4 vMir; uniform mat4 uMirM;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz; vMir = uMirM * vec4(vW, 1.);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec4 vMir; uniform sampler2D uMir; uniform float uT, uStr;\n${NOISE}\nvec3 gBase; float gWet, gRough; vec2 gSlope;\nvoid ground(vec2 p){ vec3 base = vec3(.05); float wet = .3, rough = .6; vec2 slope = vec2(0.);\n${code}\n gBase = base; gWet = wet; gRough = rough; gSlope = slope; }`)
      .replace("#include <map_fragment>", "ground(vW.xz); diffuseColor.rgb = gBase;").replace("#include <roughnessmap_fragment>", "float roughnessFactor = gRough;")
      .replace("#include <opaque_fragment>", `
        vec3 eyeW = normalize(cameraPosition - vW); float fres = .03 + .97 * pow(1. - clamp(eyeW.y, 0., 1.), 4.2);
        vec2 mu = vMir.xy / vMir.w; vec3 r = vec3(0.); float sw = 0., sp = mix(.085, .0, gWet), lod = mix(${blur.toFixed(1)}, .2, smoothstep(.45, 1., gWet));
        for (int i = 0; i < 7; i++) { float k = (float(i) - 3.) / 3., w = exp(-k * k * 2.); r += textureLod(uMir, mu + gSlope + vec2(0., k * sp), lod).rgb * w; sw += w; }
        outgoingLight += min(r / sw, vec3(3.2)) * fres * mix(.34, 1., gWet) * uStr;
        #include <opaque_fragment>`);
  };
  m.userData.U = U; return m;
}
