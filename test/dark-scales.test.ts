import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

import {
  BRANDS,
  REFERENCES,
  brandScale,
  checkScale,
  contrast,
  toOklch,
  darkScales,
  toTokens
} from '../src/dark-scales.ts'

const read = (...parts: string[]) =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), ...parts), 'utf-8'))

const BRIGHT: Record<string, string> = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'src', 'roles', 'accents.json'), 'utf-8')
).brightFills

describe('Dark scales', () => {
  it('match what the generator writes', () => {
    expect(read('src', 'properties', 'colors-dark.json')).toEqual(
      toTokens(darkScales())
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
      const ramp = (L[8] - L[4]) / 4
      expect(Math.abs(L[9] - L[8])).toBeLessThanOrEqual(ramp + 0.01)
      // Short way round the hue circle, so magenta's 359° and 1° are 2° apart.
      // Only the solid's neighbours: orange's ramp turns ~20° from 500 to 900,
      // as its light bright fill is yellower than its base
      const apart = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180)
      for (const i of [6, 7, 9]) expect(apart(H[i], H[8])).toBeLessThan(12)
    }
  )

  // Yellow, lime and orange take dark text on a bright fill in light; dark keeps
  // that fill rather than a muted mid-tone
  it.each(Object.keys(BRIGHT))("%s's dark solid is its light bright fill", (hue) => {
    const light = read('src', 'properties', 'colors.json').color[hue][BRIGHT[hue]].$value
    expect(toOklch(darkScales()[hue][8])[1]).toBeCloseTo(toOklch(light)[1], 2)
  })

  it.each(Object.keys(REFERENCES).filter((hue) => hue !== 'grey'))(
    "%s's text step reads at 4.5:1 on its muted tint",
    (hue) => {
      const steps = darkScales()[hue]
      expect(contrast(steps[10], steps[3])).toBeGreaterThanOrEqual(4.5)
    }
  )

  // The brand scope's text on its solid fill is always white
  it.each(Object.keys(BRANDS))('%s takes white text on its dark solid fill', (brand) => {
    const scale = 'hue' in BRANDS[brand] ? darkScales()[BRANDS[brand].hue] : brandScale(brand)
    expect(contrast('#fff', scale[8])).toBeGreaterThanOrEqual(4.5)
  })

  it.each(Object.keys(BRANDS))('%s has the dark primary scale the generator writes', (brand) => {
    const written = read('src', 'themes', brand, 'color.json').color['dark-primary']
    expect(Object.values(written).map((step) => (step as { $value: string }).$value)).toEqual(
      brandScale(brand)
    )
  })
})
