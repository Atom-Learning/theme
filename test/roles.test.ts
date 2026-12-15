import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) =>
  fs.readFileSync(path.join(process.cwd(), 'lib', file), 'utf-8')

const declared = (css: string) =>
  new Set([...css.matchAll(/(--[\w-]+):/g)].map((match) => match[1]))

const css = read('roles.css')
const [themeBlock, scopes] = css.split('@layer theme')
const brandBlock = scopes.slice(
  scopes.indexOf('[data-brand],'),
  scopes.indexOf('[data-color-accent=')
)

const palette = (): Record<string, Record<string, { $value: string }>> =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src', 'properties', 'colors.json'), 'utf-8'))
    .color

const accent = (name: string) => {
  const start = css.indexOf(`[data-color-accent='${name}'] {`)
  expect(start, `${name} missing`).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

describe('Role tokens', () => {
  // A role class such as border-danger shadows the colour class of the same
  // name, so the two must agree or existing markup changes colour.
  it('keeps the value of any colour class a role shares a name with', () => {
    // The warning base fails contrast as text, so the role is the darker text shade
    const deliberate = ['--text-color-warning']
    const base = read('theme-base.css')
    const changed = [
      ...themeBlock.matchAll(
        /(--(?:background|text|border|outline)-color-([\w-]+)): ([^;]+);/g
      )
    ]
      .filter(([, , name]) => base.includes(`--color-${name}:`))
      .filter(([, , name, value]) => value !== `var(--color-${name})`)
      .map(([, role]) => role)

    expect(changed).toEqual(deliberate)
  })

  it('names each role by the property it is for', () => {
    expect(themeBlock).toContain('--background-color-surface: var(--color-white);')
    expect(themeBlock).toContain('--text-color-default: var(--color-grey-1000);')
    expect(themeBlock).toContain('--border-color-control: var(--color-grey-700);')
    expect(themeBlock).toContain('--outline-color-focus: var(--color-blue-800);')
    expect(themeBlock).toContain('--background-color-danger-solid: var(--color-danger);')
  })

  it('only points at colours that every brand defines', () => {
    // Page scopes may point at another role
    const base = new Set([...declared(read('theme-base.css')), ...declared(themeBlock)])
    const used = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1])

    for (const brand of ['atom', 'atom-school', 'quest']) {
      const available = new Set([...base, ...declared(read(`theme-${brand}.css`))])
      const missing = used.filter((name) => !available.has(name))

      expect(missing, `missing in ${brand}`).toEqual([])
    }
  })

  it('reads none of the old alias properties', () => {
    expect(css).not.toMatch(/--color-(text|background)/)
  })

  it('gives school its own page colour, after the shared brand scope', () => {
    const school = css.indexOf("[data-brand='school'],\n  .theme-atom-school,\n  .theme-atom-school-reports {")

    expect(school).toBeGreaterThan(css.indexOf('[data-brand],'))
    expect(css.slice(school, css.indexOf('}', school))).toContain(
      '--background-color-page: var(--color-grey-50);'
    )
  })

  it('re-declares the roles a brand changes inside every brand scope', () => {
    expect(brandBlock).toContain("[data-brand],\n  .theme-atom,")
    expect(brandBlock).toContain('.theme-quest-reports')
    expect(brandBlock).toContain('--background-color-accent-solid: var(--color-primary-800);')
    expect(brandBlock).toContain('--background-color-page: var(--color-grey-100);')
    expect(brandBlock).not.toContain('--text-color-default')
    expect(brandBlock).not.toContain('--background-color-danger-solid')
  })
})

describe('Surface border', () => {
  it('matches the surface fill, so it separates an element from what is behind it', () => {
    expect(themeBlock).toContain('--border-color-surface: var(--color-white);')
    expect(themeBlock).toContain('--background-color-surface: var(--color-white);')
  })
})

describe('Faint text', () => {
  it('is a role of its own, for quiet content that stays usable', () => {
    expect(themeBlock).toContain('--text-color-faint: var(--color-grey-600);')
  })
})

describe('Media roles', () => {
  // Photos and video look the same in every theme, so the veil over them and
  // the text on it must not change with brand, accent or mode
  it('are a fixed black veil with white text on it', () => {
    expect(themeBlock).toContain('--background-color-media-scrim: var(--color-shade-600);')
    expect(themeBlock).toContain('--background-color-media-scrim-hover: var(--color-shade-750);')
    expect(themeBlock).toContain('--text-color-on-media: var(--color-white);')
  })

  it('no brand or accent scope overrides them', () => {
    expect(scopes).not.toMatch(/--(background|text)-color-(media-scrim|on-media)/)
  })
})

describe('Shadow roles', () => {
  // Tailwind's default values, not the deprecated --shadow-sm…xl scale, so
  // the roles can move on while the scale stays for existing users
  it('are @theme tokens, so Tailwind makes a class for each', () => {
    expect(themeBlock).toContain(
      '--shadow-floating-md: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);'
    )
    expect(themeBlock).toContain(
      '--shadow-resting-sm: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);'
    )
    expect(themeBlock).toContain('--shadow-edge-top: 0 -6px 6px -1px hsla(0, 0%, 20%, 0.05);')
    expect(scopes).not.toContain('--shadow-')
  })
})

describe('Accent scopes', () => {
  it('points the accent roles at a hue', () => {
    expect(accent('pink')).toContain('--background-color-accent-solid: var(--color-pink-800);')
    expect(accent('pink')).toContain('--background-color-accent-subtle: var(--color-pink-100);')
    expect(accent('pink')).toContain('--text-color-on-accent-subtle: var(--color-pink-1000);')
    expect(accent('pink')).toContain('--border-color-accent: var(--color-pink-300);')
  })

  it('reads a tone from its own scale, which keeps the status colours and borrows the steps they lack', () => {
    expect(accent('danger')).toContain('--background-color-accent-solid: var(--color-danger-800);')
    expect(accent('danger')).toContain('--background-color-accent-solid-hover: var(--color-danger-900);')
    expect(accent('danger')).toContain('--background-color-accent-subtle: var(--color-danger-100);')
    expect(accent('danger')).toContain('--background-color-accent-subtle-hover: var(--color-danger-200);')

    const danger = palette().danger
    // The status colours live on the scale; the named tokens alias them
    expect(danger.base.$value).toBe('{color.danger.800}')
    expect(danger.mid.$value).toBe('{color.danger.900}')
    expect(danger.light.$value).toBe('{color.danger.100}')
    expect(danger['800'].$value).toMatch(/^hsl\(/)
    expect(danger['200'].$value).toBe('{color.red.200}')
  })

  it.each(['success', 'warning', 'danger', 'info'])(
    'keeps the %s scope to its own scale, apart from the grey and white text inks',
    (tone) => {
      const scales = [...accent(tone).matchAll(/var\(--color-([a-z]+)/g)].map(([, scale]) => scale)
      expect(new Set(scales.filter((scale) => !['grey', 'white'].includes(scale)))).toEqual(
        new Set([tone])
      )
    }
  )

  it('gives the neutral tone the same values as the grey hue', () => {
    expect(accent('neutral')).toContain('--background-color-accent-solid: var(--color-grey-800);')
    expect(accent('neutral').replace("'neutral'", "'grey'")).toBe(accent('grey'))
  })

  it('keeps warning text readable on its fills', () => {
    expect(accent('warning')).toContain('--text-color-on-accent: var(--color-grey-1200);')
    // The warning fills are too light for text, so its text is the orange hue's
    expect(accent('warning')).toContain('--text-color-accent: var(--color-warning-text);')
    expect(palette().warning.text.$value).toBe('{color.orange.1000}')
  })

  it('steps warning accent text down the scale like the orange hue', () => {
    expect(accent('warning')).toContain('--text-color-accent-hover: var(--color-warning-1100);')
    expect(accent('warning')).toContain('--text-color-accent-active: var(--color-warning-1200);')
    expect(palette().warning['1100'].$value).toBe('{color.orange.1100}')
    expect(palette().warning['1200'].$value).toBe('{color.orange.1200}')

    const text = (scope: string) =>
      [...accent(scope).matchAll(/--text-color-accent(?:-hover|-active)?: (var\([^)]+\));/g)].map(
        ([, value]) => value
      )
    // Same colours as orange's accent text, at rest, hover and pressed
    expect(text('warning').map((value) => value.replace('warning-text', 'warning-1000').replace('warning', 'orange'))).toEqual(
      text('orange')
    )
  })

  it.each(['orange', 'yellow', 'lime'])('puts the darkest grey on a %s fill', (hue) => {
    expect(accent(hue)).toContain('--text-color-on-accent: var(--color-grey-1200);')
  })

  it.each([
    ['yellow', 500],
    ['lime', 600],
    ['orange', 600]
  ])('moves the %s solid fill and its borders up to step %i, leaving the bold fill', (hue, step) => {
    expect(accent(hue)).toContain(`--background-color-accent-solid: var(--color-${hue}-${step});`)
    expect(accent(hue)).toContain(`--background-color-accent-solid-hover: var(--color-${hue}-${step + 100});`)
    expect(accent(hue)).toContain(`--background-color-accent-solid-active: var(--color-${hue}-${step + 200});`)
    expect(accent(hue)).toContain(`--border-color-accent-solid: var(--color-${hue}-${step});`)
    expect(accent(hue)).toContain(`--background-color-accent-bold: var(--color-${hue}-1000);`)
  })

  it('uses the darkest step for the bold fill, with white text on every hue', () => {
    expect(accent('pink')).toContain('--background-color-accent-bold: var(--color-pink-1000);')
    for (const hue of ['yellow', 'lime', 'orange']) {
      expect(accent(hue)).toContain('--text-color-on-accent-bold: var(--color-white);')
    }
  })

  it('keeps dark text on the warning bold fill', () => {
    expect(accent('warning')).toContain('--background-color-accent-bold: var(--color-warning-1000);')
    expect(accent('warning')).toContain('--text-color-on-accent-bold: var(--color-grey-1200);')
  })

  it('keeps white text where the fill is dark enough for it', () => {
    expect(accent('pink')).toContain('--text-color-on-accent: var(--color-white);')
  })

  it('reaches 4.5:1 for text on every hue\'s solid fill', async () => {
    const { getContrast } = await import('color2k')
    const { hues } = await import(path.join(process.cwd(), 'lib', 'roles.js'))
    const colors = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'src', 'properties', 'colors.json'), 'utf-8')
    ).color

    for (const hue of hues) {
      const ink = accent(hue).includes('--text-color-on-accent: var(--color-grey-1200)')
        ? colors.grey['1200'].$value
        : '#fff'

      const [, step] = accent(hue).match(/--background-color-accent-solid: var\(--color-\w+-(\d+)\)/)!
      expect(getContrast(ink, colors[hue][step].$value), hue).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('reaches 4.5:1 for every hue\'s accent text on a surface', async () => {
    const { getContrast } = await import('color2k')
    const { hues } = await import(path.join(process.cwd(), 'lib', 'roles.js'))
    const colors = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'src', 'properties', 'colors.json'), 'utf-8')
    ).color

    for (const hue of hues) {
      const [, step] = accent(hue).match(/--text-color-accent: var\(--color-\w+-(\d+)\)/)!
      expect(getContrast('#fff', colors[hue][step].$value), hue).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('moves orange accent text down the scale with its hover and pressed steps', () => {
    expect(accent('orange')).toContain('--text-color-accent: var(--color-orange-1000);')
    expect(accent('orange')).toContain('--text-color-accent-hover: var(--color-orange-1100);')
    expect(accent('orange')).toContain('--text-color-accent-active: var(--color-orange-1200);')
    // Their 800 is dark enough for text, so they keep it
    expect(accent('yellow')).toContain('--text-color-accent: var(--color-yellow-800);')
    expect(accent('lime')).toContain('--text-color-accent: var(--color-lime-800);')
    // Fills keep their own shift
    expect(accent('orange')).toContain('--background-color-accent-solid: var(--color-orange-600);')
  })

  it('returns to the brand colour', () => {
    expect(accent('brand')).toContain('--background-color-accent-solid: var(--color-primary-800);')
  })

  it('leaves links, focus and neutral roles alone', () => {
    for (const name of ['pink', 'danger', 'brand']) {
      expect(accent(name)).not.toMatch(/link|focus|surface|text-color-default/)
    }
  })

  it('comes after the brand scopes so it wins on the same element', () => {
    expect(css.indexOf("[data-color-accent='brand']")).toBeGreaterThan(css.indexOf('.theme-quest-reports'))
  })
})

describe('Page colour', () => {
  const page = (selector: string) => {
    const start = css.indexOf(`${selector} {`)
    expect(start, `${selector} missing`).toBeGreaterThan(-1)
    return css.slice(start, css.indexOf('}', start))
  }

  // Resolves where it is declared, so it follows the nearest accent scope
  it('takes the accent tint from the nearest accent scope', () => {
    expect(page("[data-color-page='accent']")).toContain(
      '--background-color-page: var(--background-color-accent-subtle);'
    )
  })

  it('gives every hue its own page tint', async () => {
    const { hues } = await import(path.join(process.cwd(), 'lib', 'roles.js'))

    for (const hue of hues) {
      expect(page(`[data-color-page='${hue}']`)).toContain(
        `--background-color-page: var(--color-${hue}-100);`
      )
    }
  })

  it("resets to the brand's own grey", () => {
    expect(page("[data-color-page='neutral']")).toContain('var(--color-grey-100)')
    expect(page(".theme-atom-school-reports [data-color-page='neutral']")).toContain(
      'var(--color-grey-50)'
    )
  })

  it('comes after the accent scopes', () => {
    expect(css.indexOf("[data-color-page='accent']")).toBeGreaterThan(
      css.lastIndexOf('[data-color-accent=')
    )
  })
})

describe('Names for consumers', () => {
  it('lists the brands, accents and roles the CSS defines', async () => {
    const names = await import(path.join(process.cwd(), 'lib', 'roles.js'))

    expect(names.brands).toEqual(['atom', 'school', 'quest'])
    expect(names.tones).toEqual(['success', 'warning', 'danger', 'info', 'neutral'])
    expect(names.accents).toHaveLength(22)
    expect(names.pages).toEqual(['neutral', 'accent', ...names.hues])
    for (const name of names.accents) accent(name)
    for (const role of names.roles.border) {
      expect(css).toContain(`--border-color-${role}:`)
    }
  })

  it('lists the categorical hues in a fixed order, each with an accent scope', async () => {
    const { categoricalHues, hues } = await import(
      path.join(process.cwd(), 'lib', 'roles.js')
    )

    // Consumers pick by index (Avatar by initial), so reordering or removing
    // one changes colours already shown to users
    expect(categoricalHues).toEqual([
      'maroon', 'red', 'magenta', 'pink', 'purple', 'lapis', 'blue',
      'cyan', 'teal', 'green', 'lime', 'yellow', 'orange'
    ])
    for (const hue of categoricalHues) {
      expect(hues).toContain(hue)
      accent(hue)
    }
  })

  it('types them as unions', () => {
    const types = read('roles.d.ts')

    expect(types).toContain("export type Brand = 'atom' | 'school' | 'quest'")
    expect(types).toContain("export type ColorTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'")
    expect(types).toContain("export type ColorAccent = 'brand' | ColorHue | ColorTone")
    expect(types).toContain("export type ColorPage = 'neutral' | 'accent' | ColorHue")
    expect(types).toMatch(/BorderColorRole = .*'control' \| 'control-subtle'/)
    expect(types).toContain("export type CategoricalHue = 'maroon' | 'red' |")
    expect(types).toContain("export declare const categoricalHues: readonly ['maroon', 'red',")
  })
})


describe('Role guide', () => {
  // roles.md ships in the package for people and coding agents choosing a role,
  // so a role the guide doesn't mention is a role nobody is told how to use
  it('covers every role and accent', async () => {
    const guide = fs.readFileSync(path.join(process.cwd(), 'roles.md'), 'utf-8')
    const names = await import(path.join(process.cwd(), 'lib', 'roles.js'))
    const utilities = { background: 'bg', text: 'text', border: 'border', outline: 'outline' }
    const expected = [
      ...Object.entries(utilities).flatMap(([namespace, utility]) =>
        names.roles[namespace].map((role: string) => `\`${utility}-${role}\``)
      ),
      ...names.shadows.map((role: string) => `\`shadow-${role}\``),
      ...names.accents.map((accent: string) => `\`${accent}\``)
    ]

    expect(expected.filter((name) => !guide.includes(name))).toEqual([])
  })
})
