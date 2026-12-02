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
      expect(checkScale(hue, darkScales()[hue])).toEqual([])
    }
  )

  it.each(Object.keys(REFERENCES).filter((hue) => hue !== 'grey'))(
    '%s ramps evenly into its solid step, not a lone bright step',
    (hue) => {
      const [L, C] = [0, 1].map((at) => darkScales()[hue].map((step) => toOklch(step)[at]))
      for (let i = 5; i <= 8; i++) expect(C[i]).toBeGreaterThan(C[i - 1])
      // Whole-number hsl jitters each step a little, so gaps are near, not equal
      const gaps = [5, 6, 7, 8].map((i) => L[i] - L[i - 1])
      expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(1.6)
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
