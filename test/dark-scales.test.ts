import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

import {
  BORDER_CHROMA,
  BRANDS,
  HOVER_STEP,
  REFERENCES,
  TINT_CHROMA,
  TINT_CHROMA_BY_SCALE,
  brandBold,
  brandText,
  darkTexts,
  darkTextGreys,
  relativeSaturation,
  brandScale,
  darkBolds,
  BOLD_ON_PAGE,
  brightFills,
  checkScale,
  contrast,
  toOklch,
  darkScales,
  toTokens
} from '../src/dark-scales.ts'

const read = (...parts: string[]) =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), ...parts), 'utf-8'))

const BRIGHT = brightFills()

describe('Dark scales', () => {
  it('match what the generator writes', () => {
    expect(read('src', 'properties', 'colors-dark.json')).toEqual(
      toTokens(darkScales(), darkBolds(), darkTexts(), darkTextGreys())
    )
  })

  it('give every hue a scale', () => {
    expect(Object.keys(darkScales())).toEqual(Object.keys(REFERENCES))
  })

  it.each(Object.keys(REFERENCES))(
    '%s gets lighter at every step and keeps its text steps readable',
    (hue) => {
      expect(checkScale(hue, darkScales()[hue], { bright: hue in BRIGHT })).toEqual([])
    }
  )

  it.each(Object.keys(REFERENCES).filter((hue) => hue !== 'grey'))(
    '%s ramps evenly into its solid step, not a lone bright step',
    (hue) => {
      const [L, C] = [0, 1].map((at) => darkScales()[hue].map((step) => toOklch(step)[at]))
      for (let i = 5; i <= 8; i++) expect(C[i]).toBeGreaterThan(C[i - 1])
      // Whole-number hsl jitters each step, most at high saturation, so gaps
      // are near, not equal; a lone bright step is ~3x
      const gaps = [5, 6, 7, 8].map((i) => L[i] - L[i - 1])
      expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(2)
    }
  )

  it.each(Object.keys(REFERENCES).filter((hue) => hue !== 'grey'))(
    "%s's hover sits next to its solid, in the solid's hue",
    (hue) => {
      const [L, , H] = [0, 1, 2].map((at) => darkScales()[hue].map((step) => toOklch(step)[at]))
      // At least one light-scheme step, so a shallow ramp's hover still shows
      const ramp = (L[8] - L[4]) / 4
      const distance = Math.abs(L[9] - L[8])
      expect(distance).toBeGreaterThanOrEqual(HOVER_STEP - 0.01)
      expect(distance).toBeLessThanOrEqual(Math.max(ramp, HOVER_STEP) + 0.01)
      // Short way round the hue circle, so magenta's 359° and 1° are 2° apart.
      // Only the solid's neighbours: orange's ramp turns ~20° from 500 to 900,
      // as its light bright fill is yellower than its base
      const apart = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180)
      for (const i of [6, 7, 9]) expect(apart(H[i], H[8])).toBeLessThan(12)
    }
  )

  // Yellow, lime, orange and warning take dark text on a bright fill in light;
  // dark keeps that fill, a touch darker
  // that fill rather than a muted mid-tone
  it.each(Object.keys(BRIGHT))("%s's dark solid is its light bright fill, a touch darker", (hue) => {
    const light = toOklch(read('src', 'properties', 'colors.json').color[hue][BRIGHT[hue]].$value)
    const solid = toOklch(darkScales()[hue][8])
    expect(light[0] - solid[0]).toBeCloseTo(0.03, 1)
    expect(solid[1]).toBeCloseTo(light[1], 1)
  })

  it.each(Object.keys(REFERENCES).filter((hue) => hue !== 'grey'))(
    "%s's text step reads at 4.5:1 on its muted tint",
    (hue) => {
      const steps = darkScales()[hue]
      expect(contrast(steps[10], steps[3])).toBeGreaterThanOrEqual(4.5)
    }
  )

  // Whole-number hsl rounding can nudge chroma a hair over
  it.each(Object.keys(REFERENCES))("%s's tint steps (200-400) are capped in chroma", (hue) => {
    const cap = TINT_CHROMA_BY_SCALE[hue] ?? TINT_CHROMA
    for (const step of darkScales()[hue].slice(1, 4)) {
      expect(toOklch(step)[1]).toBeLessThanOrEqual(cap + 0.005)
    }
  })

  // 500 is the accent border, so a little more; 600-800 then climb to the solid
  // without a lone jump at 600
  it.each(Object.keys(REFERENCES))("%s's chroma climbs evenly from 500 to its solid", (hue) => {
    const C = darkScales()[hue].map((step) => toOklch(step)[1])
    const cap = Math.max(TINT_CHROMA_BY_SCALE[hue] ?? TINT_CHROMA, BORDER_CHROMA)
    expect(C[4]).toBeLessThanOrEqual(cap + 0.005)
    for (const i of [5, 6, 7]) {
      expect(C[i]).toBeLessThanOrEqual(C[4] + ((C[8] - C[4]) * (i - 4)) / 4 + 0.005)
    }
  })

  // Light warning is amber; only its text is orange-brown, for contrast on white
  it('keeps the tones in their own light palette hue', () => {
    const colors = read('src', 'properties', 'colors.json').color
    const apart = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180)
    for (const tone of ['success', 'warning', 'danger']) {
      const hue = toOklch(colors[tone]['800'].$value)[2]
      expect(apart(toOklch(darkScales()[tone][8])[2], hue), tone).toBeLessThan(10)
    }
  })

  // Outlines draw in the text colour, so a bright solid's outline matches it
  it.each(Object.keys(BRIGHT))("%s's text step is its solid where that reads on its tint", (hue) => {
    const steps = darkScales()[hue]
    if (contrast(steps[8], steps[3]) >= 5) expect(steps[10]).toBe(steps[8])
  })

  // Bold is the light scheme's deep step 1000, a touch deeper, unless that is
  // near black on the dark page (grey, atom-school's navy)
  it('takes bold fills from the light 1000 step where they show on the page', () => {
    const bolds = darkBolds()
    const page = darkScales().grey[0]
    const blue1000 = toOklch(read('src', 'properties', 'colors.json').color.blue['1000'].$value)
    expect(blue1000[0] - toOklch(bolds.blue)[0]).toBeCloseTo(0.04, 1)
    expect(toOklch(bolds.blue)[2]).toBeCloseTo(blue1000[2], -1)
    expect(bolds.grey).toBe(darkScales().grey[5])
    expect(brandBold('atom-school')).toBe(brandScale('atom-school')[5])
    for (const [scale, bold] of Object.entries(bolds)) {
      expect(contrast(bold, page), scale).toBeGreaterThanOrEqual(BOLD_ON_PAGE)
    }
  })

  // The brand scope's text on its solid fill is always white, at 6:1 so the
  // solid sits darker than light's
  it.each(Object.keys(BRANDS))('%s takes white text on its dark solid fill', (brand) => {
    const scale = 'hue' in BRANDS[brand] ? darkScales()[BRANDS[brand].hue] : brandScale(brand)
    expect(contrast('#fff', scale[8])).toBeGreaterThanOrEqual(6)
  })

  it('keeps every grey text level readable on surface, overlay and input', () => {
    const grey = darkScales().grey
    const levels = [grey[11], ...Object.values(darkTextGreys())]
    for (let i = 1; i < levels.length; i++) {
      expect(toOklch(levels[i])[0]).toBeLessThan(toOklch(levels[i - 1])[0])
    }
    for (const level of levels) {
      for (const background of [grey[1], grey[2], grey[3]]) {
        expect(contrast(level, background)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it.each(Object.keys(REFERENCES))("%s's text on a surface reads on surface and overlay", (hue) => {
    const grey = darkScales().grey
    const text = darkTexts()[hue]
    expect(contrast(text, grey[1])).toBeGreaterThanOrEqual(4.5)
    expect(contrast(text, grey[2])).toBeGreaterThanOrEqual(4.5)
  })

  // Same chroma at a higher lightness reads greyer, so text keeps light's share
  // of the most chroma its lightness can hold (success text had read minty)
  it("keeps success text at light's relative saturation", () => {
    const light = read('src', 'properties', 'colors.json').color.success['800'].$value
    const steps = darkScales().success
    for (const text of [darkTexts().success, steps[10]]) {
      expect(relativeSaturation(text)).toBeCloseTo(relativeSaturation(light), 1)
    }
  })

  it.each(Object.keys(BRANDS))('%s has the dark primary scale the generator writes', (brand) => {
    const { bold, text, ...steps } = read('src', 'themes', brand, 'color.json').color['dark-primary']
    expect(Object.values(steps).map((step) => (step as { $value: string }).$value)).toEqual(
      brandScale(brand)
    )
    expect(bold.$value).toBe(brandBold(brand))
    expect(text.$value).toBe(brandText(brand))
  })
})
