// The walking person, in Claude clay. Claude's own working icons grow out of
// one small dot and draw back into it, so the dot here becomes the head: it
// rises, the body draws down out of it, the person walks over a crossing, and
// goes back into the dot. Solid colour only, as in the app's icons. CSS only:
// the desktop app keeps the frame of an unchanged source across redraws.

export const CLAY = '#D97757'

// The person stands in for the app's own mark in the working row. Measured on
// photos of both rows, desktop app 19.39161.7, 2026-12-22: the mark is centred
// 9.3 px in, the words start at 31.6, and the mark's middle is level with theirs.

/** CSS pixels: the frame's width, which is where the row's words start, and its height. */
export const ROW_W = 31.6
export const ROW_H = 20
/** CSS pixels: how far in the person is centred, and what one unit of the drawing measures. */
const ROW_MID = 9.3
const UNIT = 0.75
/** Units: the height in the drawing that sits in the middle of the frame. */
const MIDDLE = 11

type Point = readonly [number, number]
/** One moment of a step: how far the joints sit from the hip or the shoulder. */
type Limb = { mid: Point; end: Point }

const HEAD: Point = [13.1, 3.7]
const NECK: Point = [12.7, 8.2]
const HIP: Point = [11.7, 13.9]

// One leg over a whole stride, a quarter apart: heel down in front, under the
// body, toe behind, swinging through. The other leg runs half a stride later.
const LEG: readonly Limb[] = [
  { mid: [2.3, 3.2], end: [4.3, 6.9] },
  { mid: [0.7, 3.6], end: [0.1, 7.3] },
  { mid: [-0.3, 3.6], end: [-4.3, 6.5] },
  { mid: [2.4, 2.9], end: [-0.4, 5.7] },
]
// Each arm swings against the leg on its side.
const ARM: readonly Limb[] = [
  { mid: [-2.9, 1.9], end: [-4.7, 4.9] },
  { mid: [-0.9, 3.0], end: [-0.5, 6.0] },
  { mid: [2.0, 2.7], end: [5.0, 3.6] },
  { mid: [0.2, 3.1], end: [1.9, 5.8] },
]
/** The body rises a little as a leg passes under it. */
const BOB = [0, -0.55, 0, -0.55]

const n = (value: number) => String(Math.round(value * 100) / 100)
const limb = (from: Point, { mid, end }: Limb) =>
  `M${n(from[0])} ${n(from[1])}L${n(from[0] + mid[0])} ${n(from[1] + mid[1])}L${n(from[0] + end[0])} ${n(from[1] + end[1])}`

const LINE = (color: string) => `fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"`

/** The row's frame around the drawing. */
const frame = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${ROW_W}" height="${ROW_H}" viewBox="${n(12 - ROW_MID / UNIT)} ${n(MIDDLE - ROW_H / UNIT / 2)} ${n(ROW_W / UNIT)} ${n(ROW_H / UNIT)}">${body}</svg>`

/** Seconds: the dot, the body drawing out of it, the walk, the crossing going, a moment at rest, and back into the dot. */
const DOT_S = 0.2
const RISE_S = 0.45
const STRIDE_S = 0.84
const STRIDES = 2
const WALK_AT = DOT_S + RISE_S * 0.75
const WALK_S = STRIDE_S * STRIDES
const CLEAR_S = 0.35
const REST_S = 0.4
const LEAVE_AT = WALK_AT + WALK_S + CLEAR_S + REST_S
const LEAVE_S = 0.6
/** CSS pixels: the dot the app's own mark starts from when it comes back, and its small dot. Read from the app's `grow` strip, 2026-12-22. */
const APP_DOT = 6.96
const APP_SMALL_DOT = 3.1
/** Units: the head's radius. */
const HEAD_R = 2.4
const scaleTo = (px: number) => n(px / 2 / UNIT / HEAD_R)
/** Seconds from the first dot to the last. */
export const CROSS_S = LEAVE_AT + LEAVE_S
/** Milliseconds: the visit, and time for a drawing that started late to reach its last dot, which holds. */
export const WALK_MS = Math.ceil(CROSS_S * 1000) + 200

/** Where the dot is: the middle of the frame. */
const LOW = `translate(${n(12 - HEAD[0])}px,${n(MIDDLE - HEAD[1])}px)`
const OUT = 'cubic-bezier(.3,0,.2,1)'
/** Stripes of the crossing, in 24ths: how wide, how far apart, and how far the ground moves in one stride. */
const STRIPE_W = 4.4
const PITCH = 8.6
const STRIDE = PITCH * 2

function strideOf(name: string, from: Point, poses: readonly Limb[], shift: number): string {
  const steps = [0, 1, 2, 3, 4].map(i => `${i * 25}%{d:path("${limb(from, poses[(i + shift) % 4]!)}")}`)
  return `@keyframes ${name}{${steps.join('')}}`
}

/** The person's whole visit: a dot, a head, a body, two strides over a crossing, a moment at rest, and the dot again. */
function visit(): string {
  const at = (s: number) => `${n(s)}s`
  const walk = (name: string) => `${name} ${STRIDE_S}s linear ${at(WALK_AT)} ${STRIDES}`
  const draw = (s: number, forS: number) => `draw ${n(forS)}s ${OUT} ${at(s)} both`
  const undraw = (s: number, forS: number) => `undraw ${forS}s ${OUT} ${at(LEAVE_AT + s)} forwards`
  const limbs = `${draw(DOT_S + 0.2, 0.28)},${undraw(0, 0.18)}`
  const css = [
    // The dot is there from the first frame, where the app's working icon starts and ends, and rises into the head.
    // At the end it swells to the dot the app's icon comes back as, and stays until the app takes over, so the row is never empty.
    `.h{transform-box:fill-box;transform-origin:center;animation:dot ${DOT_S}s ${OUT} ${at(0)} both,land .22s ${OUT} ${at(LEAVE_AT + LEAVE_S - 0.22)} forwards}`,
    `.r{animation:rise ${RISE_S}s ${OUT} ${at(DOT_S)} both,sink .35s ${OUT} ${at(LEAVE_AT + 0.12)} forwards}`,
    `@keyframes dot{from{transform:scale(${scaleTo(APP_SMALL_DOT)})}}@keyframes land{to{transform:scale(${scaleTo(APP_DOT)})}}`,
    `@keyframes rise{from{transform:${LOW}}}@keyframes sink{to{transform:${LOW}}}`,
    `@keyframes draw{0%{stroke-dashoffset:100;stroke-width:0}1%{stroke-dashoffset:99.5;stroke-width:0}12%{stroke-width:2.1px}100%{stroke-dashoffset:0}}@keyframes undraw{70%{stroke-width:2.1px}100%{stroke-dashoffset:99.5;stroke-width:0}}`,
    // The body draws downwards, then each limb steps. On the way out, the limbs go first.
    `.b{animation:${draw(DOT_S + 0.1, 0.25)},${undraw(0.12, 0.22)}}`,
    ['l1', 'l2', 'a1', 'a2'].map(name => `.${name}{animation:${walk(name)},${limbs}}`).join(''),
    strideOf('l1', HIP, LEG, 0),
    strideOf('l2', HIP, LEG, 2),
    strideOf('a1', NECK, ARM, 0),
    strideOf('a2', NECK, ARM, 2),
    `.p{animation:${walk('bob')}}@keyframes bob{${BOB.concat(0).map((y, i) => `${i * 25}%{transform:translateY(${y}px)}`).join('')}}`,
    // The crossing: stripes grow up from the ground, pass under the feet, and go.
    `.g{animation:ground ${n(WALK_S)}s linear ${at(WALK_AT)} both}@keyframes ground{to{transform:translateX(${n(-STRIDE * STRIDES)}px)}}`,
    `.z{transform-origin:0 22.9px;animation:up .3s ${OUT} ${at(WALK_AT - 0.1)} backwards,down ${CLEAR_S}s ${OUT} ${at(WALK_AT + WALK_S - 0.1)} forwards}`,
    // Someone who asked their Mac for less motion gets the person at rest.
    `@media(prefers-reduced-motion:reduce){*{animation:none!important}.z{display:none}}`,
    `@keyframes up{from{transform:scaleY(0)}}@keyframes down{to{transform:scaleY(0)}}`,
  ].join('')
  const stripes = Array.from({ length: Math.ceil((24 + STRIDE * STRIDES) / PITCH) + 1 }, (_, i) => {
    const x = n(i * PITCH - 1)
    return `M${x} 22.9h${STRIPE_W}`
  }).join('')
  const line = LINE(CLAY)
  const dash = 'pathLength="100" stroke-dasharray="100 101"'
  const body =
    `<style>${css}</style><defs><clipPath id="c"><rect x="0" y="20" width="24" height="4" rx="1"/></clipPath></defs>` +
    `<g clip-path="url(#c)"><g class="z"><path class="g" d="${stripes}" fill="none" stroke="${CLAY}" stroke-width="1.9"/></g></g>` +
    `<g class="p"><g class="r"><circle class="h" cx="${HEAD[0]}" cy="${HEAD[1]}" r="${HEAD_R}" fill="${CLAY}"/></g>` +
    `<path class="b" d="M${NECK.join(' ')}L${HIP.join(' ')}" ${dash} ${line}/>` +
    [['l1', HIP, LEG[0]!], ['l2', HIP, LEG[2]!], ['a1', NECK, ARM[0]!], ['a2', NECK, ARM[2]!]]
      .map(([name, from, pose]) => `<path class="${name as string}" d="${limb(from as Point, pose as Limb)}" ${dash} ${line}/>`)
      .join('') +
    `</g>`
  return frame(body)
}

export const crossing = visit()

// The update line's arrow, the same in each of my mods.

export const arrow = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path d=\"M12.3 19.8 C12.1 15.2 11.8 10.4 12.1 5.2 M7.1 10.1 C8.9 8.2 10.6 6.4 12.1 4.6 C13.7 6.1 15.4 7.9 17.2 9.4\" fill=\"none\" stroke=\"#D97757\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"

const EASE_OUT = 'cubic-bezier(.3,0,.2,1)'
const EASE_IN_OUT = 'cubic-bezier(.45,0,.55,1)'

// The band's icons, the same block in each of my mods. An icon draws at
// ICON_PX in a frame INSET pixels wider on the left, so it sits centred over
// the prompt box's + and the row's words start where the working row's do.
// Measured in desktop app 4.29.0.

/** CSS pixels: the icon's size, and the empty room left of it. */
export const ICON_PX = 16
export const INSET = 5.8
/** The frame's width, for the Svg's `width`. */
export const BAND_W = ICON_PX + INSET

const ORIGIN = 'transform-box:view-box;transform-origin:12px 12px'

/** One band frame's markup: a 24-unit drawing, widened on the left. */
function bandFrame(style: string, body: string): string {
  const units = (INSET * 24) / ICON_PX
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BAND_W}" height="${ICON_PX}" viewBox="${-units} 0 ${24 + units} 24">${style}${body}</svg>`
}

/** A still 24 by 24 icon in the band's frame. */
export function banded(svg: string): string {
  const units = (INSET * 24) / ICON_PX
  return svg.replace(
    'width="24" height="24" viewBox="0 0 24 24"',
    `width="${BAND_W}" height="${ICON_PX}" viewBox="${-units} 0 ${24 + units} 24"`,
  )
}

const SHAFT = 'M12.3 19.8 C12.1 15.2 11.8 10.4 12.1 5.2'
const ARROW_HEAD = 'M7.1 10.1 C8.9 8.2 10.6 6.4 12.1 4.6 C13.7 6.1 15.4 7.9 17.2 9.4'
const ARROW_LINE = 'fill="none" stroke="#D97757" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100 101"'
// A dash offset of 99.5 leaves one round dot where a stroke starts; 0 shows it whole.
const ARROW_IN = '@keyframes i{0%{stroke-dashoffset:99.5;stroke-width:0}20%{stroke-dashoffset:99.5;stroke-width:2.3px}100%{stroke-dashoffset:0;stroke-width:2.3px}}'

/** The update arrow as its line shows: it grows from a dot at its foot over 1.2 s, then stays. */
export const arrowIn = bandFrame(
  `<style>.a{animation:i .7s ${EASE_OUT} both}.h{animation:i .6s ${EASE_OUT} .6s both}${ARROW_IN}</style>`,
  `<path class="a" d="${SHAFT}" ${ARROW_LINE}/><path class="h" d="${ARROW_HEAD}" ${ARROW_LINE}/>`,
)

/** The update arrow while Update runs: it rises and settles every 1.6 s. */
export const arrowBusy = bandFrame(
  `<style>.u{${ORIGIN};animation:u 1.6s ${EASE_IN_OUT} infinite}@keyframes u{0%,100%{transform:translateY(0)}50%{transform:translateY(-2.4px)}}</style>`,
  `<g class="u"><path d="${SHAFT} ${ARROW_HEAD}" ${ARROW_LINE.replace(' pathLength="100" stroke-dasharray="100 101"', '')}/></g>`,
)

/** The update arrow, still. */
export const arrowStill = banded(arrow)
