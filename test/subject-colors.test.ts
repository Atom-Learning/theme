import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const SHADES = ['100', '200', '300', '700', '800', '900']

const readSubjectColors = (): Record<string, Record<string, string>> =>
  JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'lib', 'subject-colors.json'), 'utf-8')
  )

describe('subject-colors.json', () => {
  it('lists every palette hue, and no status, alpha or subject groups', () => {
    expect(Object.keys(readSubjectColors())).toEqual([
      'grey',
      'blue',
      'pink',
      'purple',
      'cyan',
      'green',
      'magenta',
      'red',
      'teal',
      'orange',
      'yellow',
      'lime',
      'lapis',
      'maroon',
      'marsh',
      'coolGrey',
      'emerald'
    ])
  })

  it('gives each hue exactly the shades a subject uses, resolved', () => {
    Object.values(readSubjectColors()).forEach((shades) => {
      expect(Object.keys(shades)).toEqual(SHADES)
      Object.values(shades).forEach((value) => {
        expect(value).toMatch(/^hsl\(/)
      })
    })
  })

  it('matches the base theme the apps read', async () => {
    const { theme } = (await import(
      path.join(process.cwd(), 'lib', 'theme-base.js')
    )) as { theme: { colors: Record<string, string> } }

    Object.entries(readSubjectColors()).forEach(([hue, shades]) => {
      SHADES.forEach((shade) => {
        expect(shades[shade]).toBe(theme.colors[`${hue}${shade}`])
      })
    })
  })

  it('is importable from the package', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf-8'))
    expect(pkg.exports['./subject-colors.json']).toBe('./lib/subject-colors.json')
  })
})
