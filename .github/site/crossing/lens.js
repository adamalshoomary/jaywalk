// The last steps of every frame: drifting haze, glows, depth of field, then a film look.
// The street is drawn once at full size. Haze, focus and glow are worked out at half size, and one full-size pass puts it all together.
import * as THREE from "three";
import { C, V, NOISE, glowU } from "./kit.js";
const VS = "varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }";
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: "precision highp float; varying vec2 vUv;\n" + fragmentShader, uniforms, depthTest: false, depthWrite: false });

export function createLens(renderer) {
  const ext = renderer.extensions, type = ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType, LEVELS = 6;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), v2 = () => ({ value: new THREE.Vector2() }), tex = () => ({ value: null });
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); tri.frustumCulled = false; scene.add(tri);
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
  // The picture and its distances are made anew for each size, because a depth texture does not take a new size well.
  let samples = 0, main = null, W = 4, H = 4;
  const remake = () => { if (main) { main.depthTexture.dispose(); main.dispose(); } main = new THREE.WebGLRenderTarget(W, H, { type, depthBuffer: true, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); };
  remake();
  const half = rt(), glow = rt(), rough = rt(), soft = rt(), plain = rt({ type: THREE.UnsignedByteType }), down = Array.from({ length: LEVELS }, () => rt()), up = Array.from({ length: LEVELS - 1 }, () => rt());

  // Haze: thicker with distance and near the ground, lighter toward the headlights, and never quite still.
  const depth = { tDepth: tex(), uNear: { value: .1 }, uFar: { value: 200 } }, DEPTH = "uniform sampler2D tDepth; uniform float uNear, uFar; float zAt(vec2 uv){ float z = texture2D(tDepth, uv).r * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }\n";
  const air = { uInvP: { value: new THREE.Matrix4() }, uCamW: { value: new THREE.Matrix4() }, uFogA: { value: C("#fff") }, uFogB: { value: C("#fff") }, uSun: { value: V(0, 0, -1) }, uEye: { value: V() }, uDense: { value: 0 }, uTall: { value: 0 }, uStart: { value: 0 }, uCap: { value: 1 }, uT: { value: 0 } };
  const AIR = `uniform mat4 uInvP, uCamW; uniform vec3 uFogA, uFogB, uSun, uEye; uniform float uDense, uTall, uStart, uCap, uT; ${NOISE}
    vec3 haze(vec3 c, vec2 uv, float z){ if (z < uStart) return c; vec4 v = uInvP * vec4(uv * 2. - 1., 0., 1.); vec3 vr = normalize(v.xyz / v.w), ray = (uCamW * vec4(vr, 0.)).xyz; float d = z / max(.001, -vr.z);
      float a = max(d - uStart, 0.), dy = ray.y, col = uDense * a * exp(-uTall * max(uEye.y, 0.)); if (abs(dy) > .0005 && uTall > 0.) col *= clamp((1. - exp(-uTall * a * dy)) / (uTall * a * dy + 1e-6), 0., 40.);
      vec3 w = uEye + ray * min(d, 9.); float n = vn(vec2(w.x * .55 - uT * .11, w.y * .9 + w.z * .3 + uT * .02)) * .62 + vn(vec2(w.x * 1.5 - uT * .19, w.y * 2.2 + w.z * .7)) * .38; col *= mix(.72, 1.3, n);
      return mix(c, mix(uFogA, uFogB, pow(clamp(dot(ray, uSun) * .5 + .5, 0., 1.), 5.)), min(1. - exp(-col), uCap)); }\n`;
  const dof = { uFocus: { value: 1 }, uRange: { value: 0 }, uMax: { value: 20 } }, COC = "uniform float uFocus, uRange, uMax; float coc(float z){ return clamp(abs(z - uFocus) / z * uRange, 0., 1.) * uMax; }\n";
  const mHalf = pass(`uniform sampler2D t; uniform vec2 px; ${DEPTH}${AIR} void main(){ vec3 c = min(texture2D(t, vUv - .5 * px).rgb, vec3(24.)) + min(texture2D(t, vUv + .5 * px).rgb, vec3(24.)); float z = zAt(vUv); gl_FragColor = vec4(haze(c * .5, vUv, z), z); }`, { t: tex(), px: v2(), ...depth, ...air });
  // Focus: each point out of focus spreads into a disc. The distance is kept beside the colour.
  const mSoft = pass(`uniform sampler2D t; uniform vec2 px; uniform float uN; ${COC}
    void main(){ vec4 c0 = texture2D(t, vUv); float cz = c0.a, cs = coc(cz), tot = 1., nearA = 0., r = 1.6, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, k = uMax * uMax / uN * .5; vec3 col = c0.rgb;
      for (int i = 0; i < 170; i++) { if (r > uMax) break; vec4 s = texture2D(t, vUv + vec2(cos(a), sin(a)) * px * r); float ss = coc(s.a); if (s.a > cz) ss = min(ss, cs * 2.); float m = smoothstep(r - 1., r + 1., ss); col += mix(col / tot, s.rgb, m); tot += 1.; if (s.a < cz - .05) nearA += m * ss; r += k / r; a += 2.39996323; }
      gl_FragColor = vec4(col / tot, nearA / tot * 3.); }`, { t: tex(), px: v2(), uN: { value: 34 }, ...dof });
  const mCalm = pass("uniform sampler2D t; uniform vec2 px; void main(){ vec4 c = texture2D(t, vUv) * 2.; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708 + .46; c += texture2D(t, vUv + vec2(cos(a), sin(a)) * px * 1.5) * 1.5; } gl_FragColor = c / 8.; }", { t: tex(), px: v2() });   // takes the grain out of the soft picture
  const mFirst = pass(`uniform sampler2D tHalf, tSoft, tGlow; uniform vec2 px; ${COC} vec3 at(vec2 uv){ vec4 h = texture2D(tHalf, uv), s = texture2D(tSoft, uv); return mix(h.rgb, s.rgb, smoothstep(.8, 2.8, max(coc(h.a), s.a))) + texture2D(tGlow, uv).rgb; }
    void main(){ vec3 c = min(at(vUv) * .5 + (at(vUv - px) + at(vUv + px)) * .25, vec3(24.)); gl_FragColor = vec4(c * smoothstep(1.1, 2.64, max(c.r, max(c.g, c.b))), 1.); }`, { tHalf: tex(), tSoft: tex(), tGlow: tex(), px: v2(), ...dof });
  const mDown = pass("uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, vUv).rgb * 4. + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb + texture2D(t, vUv + px * vec2(-1., 1.)).rgb + texture2D(t, vUv + px).rgb; gl_FragColor = vec4(c / 8., 1.); }", { t: tex(), px: v2() });
  const mUp = pass(`uniform sampler2D lo, here; uniform vec2 px;
    void main(){ vec3 c = texture2D(lo, vUv + px * vec2(-2., 0.)).rgb + texture2D(lo, vUv + px * vec2(2., 0.)).rgb + texture2D(lo, vUv + px * vec2(0., 2.)).rgb + texture2D(lo, vUv + px * vec2(0., -2.)).rgb; c += 2. * (texture2D(lo, vUv + px * vec2(-1., 1.)).rgb + texture2D(lo, vUv + px).rgb + texture2D(lo, vUv - px).rgb + texture2D(lo, vUv + px * vec2(1., -1.)).rgb); gl_FragColor = vec4(c / 12. + texture2D(here, vUv).rgb, 1.); }`, { lo: tex(), here: tex(), px: v2() });
  const U = { tMain: tex(), tSoft: tex(), tGlow: tex(), tBloom: tex(), uRes: v2(), uTime: { value: 0 }, uExposure: { value: 1 }, uBloom: { value: .12 }, uFade: { value: 1 }, uFadeTo: { value: C("#fff") }, uGrain: { value: .03 }, uSat: { value: 1.08 }, uShade: { value: V(1, 1, 1) }, uLight: { value: V(1, 1, 1) }, uVig: { value: .5 }, uCon: { value: 1 } };
  const mOut = pass(`uniform sampler2D tMain, tSoft, tGlow, tBloom; uniform vec2 uRes; uniform vec3 uFadeTo, uShade, uLight; uniform float uTime, uExposure, uBloom, uFade, uGrain, uSat, uVig, uCon; ${DEPTH}${AIR}${COC}
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main(){ float z = zAt(vUv); vec4 s = texture2D(tSoft, vUv); float k = smoothstep(.8, 2.8, max(coc(z), s.a)); vec3 c = k > .996 ? s.rgb : mix(haze(texture2D(tMain, vUv).rgb, vUv, z), s.rgb, k); c += texture2D(tGlow, vUv).rgb;
      vec3 b = texture2D(tBloom, vUv).rgb / ${LEVELS}.; c = mix(c, b * 2.5, .03) + b * uBloom;
      vec2 d = vUv - .5; c *= mix(1. - uVig, 1., smoothstep(1.3, .2, length(d * vec2(1.05, 1.)) * 1.6)); c = aces(c * uExposure); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uSat); c *= mix(uShade, uLight, smoothstep(0., .7, l)); c = pow(max(c, 0.), vec3(uCon));
      c = pow(max(c, 0.), vec3(1. / 2.2)); c += (h(vUv * uRes + fract(uTime) * 91.) - .5) * uGrain; gl_FragColor = vec4(mix(c, uFadeTo, uFade), 1.); }`, { ...U, ...depth, ...air, ...dof });
  // Smooths the stair-steps that are left on edges.
  const mEdge = pass(`uniform sampler2D t; uniform vec2 px; float L(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
    void main(){ vec3 m = texture2D(t, vUv).rgb; float nw = L(texture2D(t, vUv - px).rgb), ne = L(texture2D(t, vUv + px * vec2(1., -1.)).rgb), sw = L(texture2D(t, vUv + px * vec2(-1., 1.)).rgb), se = L(texture2D(t, vUv + px).rgb), c = L(m), lo = min(c, min(min(nw, ne), min(sw, se))), hi = max(c, max(max(nw, ne), max(sw, se)));
      if (hi - lo < max(.06, hi * .14)) { gl_FragColor = vec4(m, 1.); return; }
      vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); d = clamp(d / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * .03, .008)), -8., 8.) * px;
      vec3 a = .5 * (texture2D(t, vUv - d / 6.).rgb + texture2D(t, vUv + d / 6.).rgb), b = a * .5 + .25 * (texture2D(t, vUv - d * .5).rgb + texture2D(t, vUv + d * .5).rgb); float lb = L(b); gl_FragColor = vec4(lb < lo || lb > hi ? a : b, 1.); }`, { t: tex(), px: v2() });
  const run = (m, to) => { tri.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };

  return { get main() { return main; }, U, air, dof, quality: mSoft.uniforms.uN,
    setSamples(n) { if (samples !== n) { samples = n; remake(); } },
    resize(w, h) {
      if (W === w && H === h) return; W = w; H = h; remake(); plain.setSize(w, h); U.uRes.value.set(w, h); const a = Math.max(2, Math.round(w / 2)), b = Math.max(2, Math.round(h / 2)); for (const t of [half, glow, rough, soft]) t.setSize(a, b);
      for (let i = 0; i < LEVELS; i++) { const k = 4 << i, p = Math.max(2, Math.round(w / k)), q = Math.max(2, Math.round(h / k)); down[i].setSize(p, q); if (i < LEVELS - 1) up[i].setSize(p, q); }
    },
    render(t, eye, world) {
      U.uTime.value = air.uT.value = t; depth.uNear.value = eye.near; depth.uFar.value = eye.far; depth.tDepth.value = main.depthTexture; air.uInvP.value.copy(eye.projectionMatrixInverse); air.uCamW.value.copy(eye.matrixWorld); eye.getWorldPosition(air.uEye.value);
      mHalf.uniforms.t.value = main.texture; mHalf.uniforms.px.value.set(1 / W, 1 / H); run(mHalf, half);
      // the glows lie over the haze
      glowU.tDepth.value = main.depthTexture; glowU.uRes.value.set(half.width, half.height); glowU.uNear.value = eye.near; glowU.uFar.value = eye.far; const bg = world.background, sh = renderer.shadowMap.autoUpdate; world.background = null; renderer.shadowMap.autoUpdate = false; eye.layers.set(2); renderer.setRenderTarget(glow); renderer.clear(); renderer.render(world, eye); eye.layers.set(0); world.background = bg; renderer.shadowMap.autoUpdate = sh;
      mSoft.uniforms.t.value = half.texture; mSoft.uniforms.px.value.set(1 / W, 1 / H); run(mSoft, rough); mCalm.uniforms.t.value = rough.texture; mCalm.uniforms.px.value.set(1 / half.width, 1 / half.height); run(mCalm, soft);
      Object.assign(mFirst.uniforms.tHalf, { value: half.texture }); mFirst.uniforms.tSoft.value = soft.texture; mFirst.uniforms.tGlow.value = glow.texture; mFirst.uniforms.px.value.set(1 / half.width, 1 / half.height); run(mFirst, down[0]);
      for (let i = 1; i < LEVELS; i++) { const s = down[i - 1]; mDown.uniforms.t.value = s.texture; mDown.uniforms.px.value.set(1 / s.width, 1 / s.height); run(mDown, down[i]); }
      for (let i = LEVELS - 2; i >= 0; i--) { const lo = i === LEVELS - 2 ? down[i + 1] : up[i + 1]; mUp.uniforms.lo.value = lo.texture; mUp.uniforms.here.value = down[i].texture; mUp.uniforms.px.value.set(.5 / lo.width, .5 / lo.height); run(mUp, up[i]); }
      U.tMain.value = main.texture; U.tSoft.value = soft.texture; U.tGlow.value = glow.texture; U.tBloom.value = up[0].texture; run(mOut, plain);
      mEdge.uniforms.t.value = plain.texture; mEdge.uniforms.px.value.set(1 / W, 1 / H); run(mEdge, null);
    } };
}
