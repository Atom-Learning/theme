// Dark scales: Radix's dark lightness and chroma curve in each hue's own hue,
// taken from its light step 800. Run `node src/dark-scales.ts --write` to
// regenerate the JSON the build reads.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseToHsla, parseToRgba } from 'color2k'

type Rgb = [number, number, number]
type Lch = [number, number, number]

const toLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
const toGamma = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055

const toRgb = (color: string): Rgb => {
  const [r, g, b] = parseToRgba(color)
  return [r / 255, g / 255, b / 255]
}

const toHex = (rgb: number[]) =>
  `#${rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`

// Björn Ottosson's OKLab, in polar form
export const toOklch = (color: string): Lch => {
  const [r, g, b] = toRgb(color).map(toLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360]
}

const oklchToLinear = ([L, C, H]: Lch): Rgb => {
  const a = C * Math.cos((H * Math.PI) / 180)
  const b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ]
}

// The most saturated in-gamut colour at this lightness and hue, up to C
const fromOklch = ([L, C, H]: Lch) => {
  const inGamut = (c: number) =>
    oklchToLinear([L, c, H]).every((v) => v >= -1e-4 && v <= 1 + 1e-4)
  let chroma = C
  if (!inGamut(chroma)) {
    let lo = 0
    let hi = C
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (inGamut(mid)) lo = mid
      else hi = mid
    }
    chroma = lo
  }
  return toHex(oklchToLinear([L, chroma, H]).map(toGamma))
}

/**
 * A dark scale with the reference's lightness on every step, and the colour's
 * hue and chroma, shaped by the reference's chroma curve
 */
export const generateScale = (
  color: string,
  reference: string[],
  {
    bright = false,
    chroma,
    fill,
    tintChroma = TINT_CHROMA,
    textSaturation = 1
  }: {
    bright?: boolean
    chroma?: number
    fill?: string
    tintChroma?: number
    textSaturation?: number
  } = {}
) => {
  const ref = reference.map(toOklch)
  const [, ownChroma, cH] = toOklch(color)
  const cC = chroma ?? ownChroma
  // A grey colour stays neutral whatever the reference's tint
  const scale = cC < 0.005 ? 0 : cC / (ref[8][1] || 1)
  // Radix's bright hues (lime, yellow) glow at steps 9-10, past step 11; ours
  // are deeper, so those steps sit evenly between 8 and 11 instead
  const lightness = ref.map(([L]) => L)
  if (lightness[9] >= lightness[10]) {
    const [from, to] = [lightness[7], lightness[10]]
    lightness[8] = from + (to - from) / 3
    lightness[9] = from + ((to - from) * 2) / 3
  }
  const steps = ref.map(([, C], i) => fromOklch([lightness[i], C * scale, cH]))
  // Step 9 is the solid fill. Radix's is too light for white text on most
  // hues, so it takes the colour's own chroma at the lightest step white
  // still reads on. Bright hues keep Radix's and take dark text instead
  if (!bright) steps[8] = solidForWhite(Math.max(ref[8][1] * scale, cC), cH, lightness[8])
  // A bright hue's solid is the light scheme's bright fill, under dark text,
  // so yellow stays yellow rather than turning mustard
  else if (fill) {
    // A touch darker than the light fill: the same colour reads brighter on dark
    const [fL, fC, fH] = toOklch(fill)
    steps[8] = fromOklch([fL - BRIGHT_STEP_DOWN, fC, fH])
  }
  if (cC >= 0.005) steps[10] = textOn([steps[3]], TEXT_ON_TINT, textSaturation, cH)
  // A bright solid already reads as text on dark, so its text (and the outlines
  // drawn in the text colour) match it
  if (bright && contrast(steps[8], steps[3]) >= SOLID_AS_TEXT) steps[10] = steps[8]
  // Rounded and checked before the ramp is built, so the ramp lands on it
  if (!bright) steps[8] = keepWhiteText(toHsl(steps[8]))
  return capTints(smoothAroundSolid(steps, cH), tintChroma).map(toHslNearest)
}

// Step 5 is the accent border, a line rather than a fill, so it can carry more
export const BORDER_CHROMA = 0.07

// Steps 2-5 fill large areas (tints, muted fills). Radix keeps a lot of chroma
// there, which reads heavy on dark; capped, they stay as quiet as light's tints.
// Steps 6-8 then climb evenly to the solid, so 6 isn't a lone jump in chroma
const capTints = (steps: string[], cap: number) => {
  const capped = steps.map((step, i) => {
    if (i < 1 || i > 4) return step
    const limit = i === 4 ? Math.max(cap, BORDER_CHROMA) : cap
    const [L, C, H] = toOklch(step)
    return C > limit ? fromOklch([L, limit, H]) : step
  })
  const C5 = toOklch(capped[4])[1]
  const C9 = toOklch(capped[8])[1]
  return capped.map((step, i) => {
    if (i < 5 || i > 7) return step
    const limit = lerp(C5, C9, (i - 4) / 4)
    const [L, C, H] = toOklch(step)
    return C > limit ? fromOklch([L, limit, H]) : step
  })
}

// Whole-number hsl, like the rest of colors.json
const toHsl = (color: string) => {
  const [h, s, l] = parseToHsla(color)
  return `hsl(${Math.round(h) % 360}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`
}

// Whole-number hsl moves deep, saturated colours by up to ~1.5 OKLCH lightness
// points, enough to make a ramp jerky. Of the neighbouring whole-number
// lightnesses, take the one nearest the intended colour's
const toHslNearest = (color: string) => {
  const target = toOklch(color)[0]
  const [h, s, l] = parseToHsla(color)
  const candidates = [-1, 0, 1].map((step) =>
    toHsl(`hsl(${h}, ${s * 100}%, ${Math.round(l * 100) + step}%)`)
  )
  return candidates.reduce((best, candidate) =>
    Math.abs(toOklch(candidate)[0] - target) < Math.abs(toOklch(best)[0] - target)
      ? candidate
      : best
  )
}

// Rounding can tip a solid that only just reached 4.5:1 below it
const keepWhiteText = (color: string) => {
  const [h, s, initial] = parseToHsla(color)
  let [l, value] = [initial, color]
  while (contrast('#fff', value) < WHITE_TEXT) {
    l -= 0.01
    value = toHsl(`hsl(${h}, ${s * 100}%, ${l * 100}%)`)
  }
  return value
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// Hue is an angle: blend the short way round, so 359° to 1° doesn't pass 180°
const lerpHue = (a: number, b: number, t: number) =>
  (a + ((((b - a) % 360) + 540) % 360 - 180) * t + 360) % 360

// Coloured text on its muted tint (step 4): lighter than text on a surface, so
// it stays bright on the tint
const TEXT_ON_TINT = 7
// Coloured text on a surface sits as close to the solid as stays readable
export const TEXT_ON_SURFACE = 4.6
// A bright solid that reaches this on its tint is its own text colour
const SOLID_AS_TEXT = 5

export const TINT_CHROMA = 0.05
// Red at the general cap still reads as an alarm-coloured fill behind errors
export const TINT_CHROMA_BY_SCALE: Record<string, number> = { danger: 0.035 }

const BRIGHT_STEP_DOWN = 0.05

// The most chroma sRGB can hold at this lightness and hue
const maxChroma = (L: number, H: number) => {
  let [lo, hi] = [0, 0.4]
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (oklchToLinear([L, mid, H]).every((v) => v >= -1e-4 && v <= 1 + 1e-4)) lo = mid
    else hi = mid
  }
  return lo
}

/** A colour's chroma as a share of the most its lightness and hue can hold */
export const relativeSaturation = (color: string) => {
  const [L, C, H] = toOklch(color)
  const max = maxChroma(L, H)
  return max ? Math.min(1, C / max) : 0
}

// Coloured text keeps light's relative saturation rather than its chroma: the
// same chroma at a higher lightness reads greyer (success text read minty).
// It takes the darkest lightness that reaches the ratio on every background
const textOn = (backgrounds: string[], ratio: number, saturation: number, hue: number) => {
  for (let L = 0.4; L <= 0.98; L += 0.0025) {
    const color = fromOklch([L, saturation * maxChroma(L, hue), hue])
    if (backgrounds.every((background) => contrast(color, background) >= ratio)) return color
  }
  return fromOklch([0.98, 0, hue])
}

// The most saturated step of a light scale: a hue's colourfulness, which its
// darker steps (800 among them) can't hold
const peakChroma = (values: string[]) => Math.max(...values.map((value) => toOklch(value)[1]))

// Steps 6-8 climb evenly from step 5 to the solid, and step 10 sits halfway to
// step 11, so the solid is the peak of a ramp rather than a lone bright step
export const HOVER_STEP = 0.06

const smoothAroundSolid = (steps: string[], hue: number) => {
  const [L5, C5] = toOklch(steps[4])
  const [L9, C9, H9] = toOklch(steps[8])
  const [L11, C11] = toOklch(steps[10])
  // A steep climb to a bright solid would leave the ramp pastel, so no step
  // drops below its own chroma; the hue turns toward the solid's as it climbs
  const ramped = [5, 6, 7].map((i) => {
    const t = (i - 4) / 4
    const chroma = Math.max(lerp(C5, C9, t), toOklch(steps[i])[1])
    return fromOklch([lerp(L5, L9, t), chroma, lerpHue(hue, C9 < 0.005 ? hue : H9, t)])
  })
  // Hover sits one ramp step from the solid, as Radix's step 10 does: lighter,
  // or darker for a bright solid that already outshines its text. At least one
  // light-scheme step (~6 L) either way: a shallow ramp's step is too faint to see
  // A bright solid's ramp climbs steeply, so its hover keeps to that one step
  const gap = (L9 - L5) / 4
  const hover = fromOklch([
    L9 > L11 ? L9 - Math.min(gap, HOVER_STEP) : L9 + Math.max(gap, HOVER_STEP),
    lerp(C9, C11, 1 / 4),
    C9 < 0.005 ? hue : H9
  ])
  return [...steps.slice(0, 5), ...ramped, steps[8], hover, ...steps.slice(10)]
}

// 6:1 rather than AA's 4.5:1: the same solid reads brighter on dark, so it sits
// darker than light's
const WHITE_TEXT = 6

// The most colourful in-gamut solid that white text reaches 4.5:1 on. The
// lightest such step isn't it: green, for one, holds more chroma a little darker
const solidForWhite = (chroma: number, hue: number, maxLightness: number) => {
  let best = fromOklch([0, 0, hue])
  let bestChroma = -1
  for (let L = maxLightness; L > maxLightness - 0.2; L -= 0.0025) {
    const candidate = fromOklch([L, chroma, hue])
    const reached = toOklch(candidate)[1]
    if (contrast('#fff', candidate) >= WHITE_TEXT && reached > bestChroma + 0.001) {
      best = candidate
      bestChroma = reached
    }
  }
  return best
}

const luminance = (color: string) => {
  const [r, g, b] = toRgb(color).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** Problems with a dark scale, or [] when it passes */
export const checkScale = (name: string, steps: string[], { bright = false } = {}) => {
  const problems: string[] = []
  const lightness = steps.map((step) => toOklch(step)[0])
  // A bright hue's solid and hover glow past its text step, as Radix's do
  const skip = bright ? [8, 9, 10] : []
  for (let i = 1; i < steps.length; i++) {
    if (skip.includes(i)) continue
    if (lightness[i] <= lightness[i - 1])
      problems.push(`${name}: step ${i + 1} is not lighter than step ${i}`)
  }
  if (contrast(steps[10], steps[1]) < 4.5)
    problems.push(`${name}: step 11 on step 2 is below 4.5:1`)
  if (contrast(steps[11], steps[1]) < 7)
    problems.push(`${name}: step 12 on step 2 is below 7:1`)
  return problems
}

// Radix Colors dark scales, steps 1-12
export const RADIX_DARK: Record<string, string[]> = {
  gray: ['#111111', '#191919', '#222222', '#2a2a2a', '#313131', '#3a3a3a', '#484848', '#606060', '#6e6e6e', '#7b7b7b', '#b4b4b4', '#eeeeee'],
  blue: ['#0d1520', '#111927', '#0d2847', '#003362', '#004074', '#104d87', '#205d9e', '#2870bd', '#0090ff', '#3b9eff', '#70b8ff', '#c2e6ff'],
  pink: ['#191117', '#21121d', '#37172f', '#4b143d', '#591c47', '#692955', '#833869', '#a84885', '#d6409f', '#de51a8', '#ff8dcc', '#fdd1ea'],
  grass: ['#0e1511', '#141a15', '#1b2a1e', '#1d3a24', '#25482d', '#2d5736', '#366740', '#3e7949', '#46a758', '#53b365', '#71d083', '#c2f0c2'],
  green: ['#0e1512', '#121b17', '#132d21', '#113b29', '#174933', '#20573e', '#28684a', '#2f7c57', '#30a46c', '#33b074', '#3dd68c', '#b1f1cb'],
  red: ['#191111', '#201314', '#3b1219', '#500f1c', '#611623', '#72232d', '#8c333a', '#b54548', '#e5484d', '#ec5d5e', '#ff9592', '#ffd1d9'],
  purple: ['#18111b', '#1e1523', '#301c3b', '#3d224e', '#48295c', '#54346b', '#664282', '#8457aa', '#8e4ec6', '#9a5cd0', '#d19dff', '#ecd9fa'],
  cyan: ['#0b161a', '#101b20', '#082c36', '#003848', '#004558', '#045468', '#12677e', '#11809c', '#00a2c7', '#23afd0', '#4ccce6', '#b6ecf7'],
  teal: ['#0d1514', '#111c1b', '#0d2d2a', '#023b37', '#084843', '#145750', '#1c6961', '#207e73', '#12a594', '#0eb39e', '#0bd8b6', '#adf0dd'],
  plum: ['#181118', '#201320', '#351a35', '#451d47', '#512454', '#5e3061', '#734079', '#92549c', '#ab4aba', '#b658c4', '#e796f3', '#f4d4f4'],
  lime: ['#11130c', '#151a10', '#1f2917', '#29371d', '#334423', '#3d522a', '#496231', '#577538', '#bdee63', '#d4ff70', '#bde56c', '#e3f7ba'],
  indigo: ['#11131f', '#141726', '#182449', '#1d2e62', '#253974', '#304384', '#3a4f97', '#435db1', '#3e63dd', '#5472e4', '#9eb1ff', '#d6e1ff'],
  ruby: ['#191113', '#1e1517', '#3a141e', '#4e1325', '#5e1a2e', '#6f2539', '#883447', '#b3445a', '#e54666', '#ec5a72', '#ff949d', '#fed2e1'],
  jade: ['#0d1512', '#121c18', '#0f2e22', '#0b3b2c', '#114837', '#1b5745', '#246854', '#2a7e68', '#29a383', '#27b08b', '#1fd8a4', '#adf0d4'],
  yellow: ['#14120b', '#1b180f', '#2d2305', '#362b00', '#433500', '#524202', '#665417', '#836a21', '#ffe629', '#ffff57', '#f5e147', '#f6eeb4'],
  amber: ['#16120c', '#1d180f', '#302008', '#3f2700', '#4d3000', '#5c3d05', '#714f19', '#8f6424', '#ffc53d', '#ffd60a', '#ffca16', '#ffe7b3'],
  orange: ['#17120e', '#1e160f', '#331e0b', '#462100', '#562800', '#66350c', '#7e451d', '#a35829', '#f76b15', '#ff801f', '#ffa057', '#ffe0c2']
}

// Each of our hues and the Radix scale whose curve it follows
export const REFERENCES: Record<string, string> = {
  grey: 'gray',
  blue: 'blue',
  pink: 'pink',
  marsh: 'grass',
  green: 'green',
  red: 'red',
  orange: 'orange',
  purple: 'purple',
  cyan: 'cyan',
  teal: 'teal',
  magenta: 'plum',
  lime: 'lime',
  lapis: 'indigo',
  maroon: 'ruby',
  emerald: 'jade',
  yellow: 'yellow',
  // Tones from their own light palettes, so warning stays amber, not orange
  success: 'green',
  warning: 'amber',
  danger: 'red'
}

export const STEPS = ['100', '200', '300', '400', '500', '600', '700', '800', '900', '1000', '1100', '1200']

type Colors = Record<string, Record<string, { $value: string }>>

const resolve = (colors: Colors, value: string): string => {
  const match = value.match(/^\{color\.([\w]+)\.([\w]+)\}$/)
  return match ? resolve(colors, colors[match[1]][match[2]].$value) : value
}

// Scales whose light solid fill takes dark text, and its step; in dark they do too
export const brightFills = (root = process.cwd()): Record<string, string> => {
  const accents = JSON.parse(readFileSync(join(root, 'src', 'roles', 'accents.json'), 'utf-8'))
  const tones = Object.entries(accents.tones as Record<string, { brightFill?: string }>)
    .filter(([, tone]) => tone.brightFill)
    .map(([name, tone]) => [name, tone.brightFill as string])
  return { ...(accents.brightFills ?? {}), ...Object.fromEntries(tones) }
}

export const darkScales = (root = process.cwd()) => {
  const { color: colors }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  )
  return Object.fromEntries(
    Object.entries(REFERENCES).map(([hue, reference]) => [
      hue,
      generateScale(resolve(colors, colors[hue]['800'].$value), RADIX_DARK[reference], {
        bright: hue in brightFills(root),
        fill: hue in brightFills(root)
          ? resolve(colors, colors[hue][brightFills(root)[hue]].$value)
          : undefined,
        chroma: peakChroma(STEPS.map((step) => resolve(colors, colors[hue][step].$value))),
        tintChroma: TINT_CHROMA_BY_SCALE[hue] ?? TINT_CHROMA,
        textSaturation: relativeSaturation(resolve(colors, colors[hue]['800'].$value))
      })
    ])
  )
}

// Bold fills (table headers, bold banners) take the light scheme's deep step
// 1000, so bold is the same colour in both schemes. Where that step is near
// black (grey, atom-school's navy) it would vanish on the page, so the dark
// scale's own 600 stands in
export const BOLD_ON_PAGE = 1.3

// A touch deeper than light's: the same fill reads lighter against dark
const BOLD_STEP_DOWN = 0.04

const darkBold = (light1000: string, darkSteps: string[], darkPage: string) => {
  const [L, C, H] = toOklch(light1000)
  const bold = toHsl(fromOklch([L - BOLD_STEP_DOWN, C, H]))
  return contrast(bold, darkPage) >= BOLD_ON_PAGE ? bold : darkSteps[5]
}

// Coloured text on a surface (text-accent, text-success…): as close to the
// solid as reads on the surfaces it sits on, at light's relative saturation.
// A bright solid already reads, so it is its own text
const darkText = (light800: string, steps: string[], surfaces: string[], bright: boolean) =>
  bright && surfaces.every((surface) => contrast(steps[8], surface) >= TEXT_ON_SURFACE)
    ? steps[8]
    : readableHsl(textOn(surfaces, TEXT_ON_SURFACE, relativeSaturation(light800), toOklch(steps[8])[2]), surfaces)

// Rounding to whole-number hsl can tip text that only just reached the ratio
// below 4.5:1, so it steps up a percent of lightness until it reads
const readableHsl = (color: string, backgrounds: string[]) => {
  const [h, s, l] = parseToHsla(color)
  let lightness = Math.round(l * 100)
  let value = toHsl(color)
  while (backgrounds.some((background) => contrast(value, background) < 4.5)) {
    lightness += 1
    value = toHsl(`hsl(${h}, ${s * 100}%, ${lightness}%)`)
  }
  return value
}

/** Each scale's coloured text on a surface */
export const darkTexts = (root = process.cwd()) => {
  const { color: colors }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  )
  const scales = darkScales(root)
  const surfaces = [scales.grey[1], scales.grey[2]]
  return Object.fromEntries(
    Object.entries(scales).map(([hue, steps]) => [
      hue,
      // Neutral accent text is light's grey-800, the subtle text step
      hue === 'grey'
        ? toHsl(fromOklch([TEXT_LADDER.subtle, 0, 0]))
        : darkText(resolve(colors, colors[hue]['800'].$value), steps, surfaces, hue in brightFills(root))
    ])
  )
}

// Grey text on dark, in four levels like light's: the 12-step scale jumps from
// lightness 59 to 77 to 95, so labels fell to the captions' grey
export const TEXT_LADDER = { icon: 0.88, subtle: 0.8, subtlest: 0.72 }

/** Dark grey text tokens, each readable on surface, overlay and input */
export const darkTextGreys = (root = process.cwd()) =>
  Object.fromEntries(
    Object.entries(TEXT_LADDER).map(([name, L]) => [name, toHsl(fromOklch([L, 0, 0]))])
  )

/** Each scale's bold fill, from its light step 1000 */
export const darkBolds = (root = process.cwd()) => {
  const { color: colors }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  )
  const scales = darkScales(root)
  return Object.fromEntries(
    Object.entries(scales).map(([hue, steps]) => [
      hue,
      darkBold(toHsl(resolve(colors, colors[hue]['1000'].$value)), steps, scales.grey[0])
    ])
  )
}

export const toTokens = (
  scales: Record<string, string[]>,
  bolds: Record<string, string> = {},
  texts: Record<string, string> = {},
  greys: Record<string, string> = {}
) => ({
  color: {
    $type: 'color',
    ...Object.fromEntries(
      Object.entries(scales).map(([hue, steps]) => [
        `dark-${hue}`,
        {
          ...Object.fromEntries(steps.map((value, i) => [STEPS[i], { $value: value }])),
          ...(bolds[hue] ? { bold: { $value: bolds[hue] } } : {}),
          ...(texts[hue] ? { text: { $value: texts[hue] } } : {})
        }
      ])
    ),
    ...(Object.keys(greys).length
      ? {
          'dark-text': Object.fromEntries(
            Object.entries(greys).map(([name, value]) => [name, { $value: value }])
          )
        }
      : {})
  }
})

// A brand's dark primary scale: atom's is blue's, the others are generated
// from the brand's solid colour
export const BRANDS: Record<string, { hue: string } | { solid: string; reference: string }> = {
  atom: { hue: 'blue' },
  'atom-school': { solid: '{color.blue.1000}', reference: 'indigo' },
  quest: { solid: 'hsl(162, 69%, 28%)', reference: 'jade' }
}

export const brandScale = (brand: string, root = process.cwd()) => {
  const source = BRANDS[brand]
  if ('hue' in source)
    return STEPS.map((step) => `{color.dark-${source.hue}.${step}}`)
  return generateBrandScale(brand, source, root)
}

/** A brand's dark bold fill: its light primary 1000, unless near black */
export const brandBold = (brand: string, root = process.cwd()) => {
  const source = BRANDS[brand]
  if ('hue' in source) return `{color.dark-${source.hue}.bold}`
  const { color: colors }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  )
  const { color: own }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'themes', brand, 'color.json'), 'utf-8')
  )
  const light1000 = toHsl(resolve({ ...colors, ...own }, own.primary['1000'].$value))
  return darkBold(light1000, generateBrandScale(brand, source, root), darkScales(root).grey[0])
}

/** A brand's dark coloured text on a surface */
export const brandText = (brand: string, root = process.cwd()) => {
  const source = BRANDS[brand]
  if ('hue' in source) return `{color.dark-${source.hue}.text}`
  const { color: colors }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  )
  const { color: own }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'themes', brand, 'color.json'), 'utf-8')
  )
  const grey = darkScales(root).grey
  return darkText(
    resolve({ ...colors, ...own }, own.primary['800'].$value),
    generateBrandScale(brand, source, root),
    [grey[1], grey[2]],
    false
  )
}

const generateBrandScale = (
  brand: string,
  source: { solid: string; reference: string },
  root: string
) => {
  const { color: colors }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  )
  const { color: own }: { color: Colors } = JSON.parse(
    readFileSync(join(root, 'src', 'themes', brand, 'color.json'), 'utf-8')
  )
  const all = { ...colors, ...own }
  return generateScale(resolve(all, source.solid), RADIX_DARK[source.reference], {
    chroma: peakChroma(STEPS.map((step) => resolve(all, own.primary[step].$value))),
    textSaturation: relativeSaturation(resolve(all, own.primary['800'].$value))
  })
}

const writeBrand = (brand: string, root = process.cwd()) => {
  const file = join(root, 'src', 'themes', brand, 'color.json')
  const tokens = JSON.parse(readFileSync(file, 'utf-8'))
  delete tokens.color.dark
  tokens.color['dark-primary'] = {
    ...Object.fromEntries(brandScale(brand, root).map((value, i) => [STEPS[i], { $value: value }])),
    bold: { $value: brandBold(brand, root) },
    text: { $value: brandText(brand, root) }
  }
  writeFileSync(file, `${JSON.stringify(tokens, null, 2)}\n`)
}

if (process.argv.includes('--write')) {
  Object.keys(BRANDS).forEach((brand) => writeBrand(brand))
  const scales = darkScales()
  const problems = Object.entries(scales).flatMap(([hue, steps]) =>
    checkScale(hue, steps, { bright: hue in brightFills(process.cwd()) })
  )
  if (problems.length) console.warn(problems.join('\n'))
  writeFileSync(
    join(process.cwd(), 'src', 'properties', 'colors-dark.json'),
    `${JSON.stringify(toTokens(scales, darkBolds(), darkTexts(), darkTextGreys()), null, 2)}\n`
  )
  console.log(`Wrote ${Object.keys(scales).length} dark scales`)
}
