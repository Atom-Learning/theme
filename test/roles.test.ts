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
      // roles.css declares the --elevation-* variables its shadow tokens read
      const available = new Set([...base, ...declared(read(`theme-${brand}.css`)), ...declared(css)])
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
    expect(themeBlock).toContain('--shadow-floating-md: var(--elevation-floating-md);')
    expect(themeBlock).toContain('--shadow-edge-top: var(--elevation-edge-top);')
  })

  // Tailwind writes a theme value into its class, so the class can only follow
  // a scheme through a variable
  it('read light values from --elevation-* variables a scheme can change', () => {
    const root = css.slice(css.indexOf('  :root {'), css.indexOf('}', css.indexOf('  :root {')))
    expect(root).toContain(
      '--elevation-floating-md: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);'
    )
    expect(root).toContain(
      '--elevation-resting-sm: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);'
    )
    expect(root).toContain('--elevation-edge-top: 0 -6px 6px -1px hsla(0, 0%, 20%, 0.05);')
    expect(root).not.toContain('--shadow-')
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

  it('reads the dark scales in dark', async () => {
    const { hues } = await import(path.join(process.cwd(), 'lib', 'roles.js'))

    expect(page("[data-color-scheme='dark'][data-color-page='neutral']")).toContain(
      'var(--color-dark-grey-100)'
    )
    for (const hue of hues) {
      expect(page(`[data-color-scheme='dark'][data-color-page='${hue}']`)).toContain(
        `--background-color-page: var(--color-dark-${hue}-300);`
      )
    }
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


describe('Dark scheme', () => {
  const darkStart = css.indexOf("[data-color-scheme='dark'],")
  const dark = css.slice(darkStart, css.indexOf('}', darkStart))
  const darkAccent = (name: string) => {
    const start = css.indexOf(`[data-color-scheme='dark'] [data-color-accent='${name}'],`)
    expect(start, `dark ${name} missing`).toBeGreaterThan(-1)
    return css.slice(start, css.indexOf('}', start))
  }
  const groups = (file: string) =>
    JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src', 'roles', file), 'utf-8'))

  it('gives every role a dark value', () => {
    const light = groups('light.json')
    const darkRoles = groups('dark.json')

    for (const group of Object.keys(light)) {
      expect(Object.keys(darkRoles[group]), group).toEqual(Object.keys(light[group]))
    }
  })

  it('flips surfaces and text onto the dark grey scale, and tells the browser', () => {
    expect(dark).toContain('color-scheme: dark;')
    expect(dark).toContain('--background-color-page: var(--color-dark-grey-100);')
    expect(dark).toContain('--background-color-surface: var(--color-dark-grey-200);')
    expect(dark).toContain('--text-color-default: var(--color-dark-grey-1200);')
  })

  it('wins over a brand scope set below it', () => {
    expect(dark).toContain("[data-color-scheme='dark'] [data-brand],")
    expect(dark).toContain("[data-color-scheme='dark'] .theme-quest-reports {")
    expect(darkStart).toBeGreaterThan(css.indexOf("[data-brand='school']"))
  })

  it('reads the brand from its dark primary scale', () => {
    expect(dark).toContain('--background-color-accent-solid: var(--color-dark-primary-900);')
    expect(dark).toContain('--text-color-accent: var(--color-dark-primary-text);')
  })

  it("points the accent roles at the hue's dark scale", () => {
    expect(darkAccent('pink')).toContain('--background-color-accent-subtle: var(--color-dark-pink-300);')
    expect(darkAccent('pink')).toContain('--background-color-accent-solid: var(--color-dark-pink-900);')
    expect(darkAccent('pink')).toContain('--background-color-accent-bold: var(--color-dark-pink-bold);')
    expect(darkAccent('pink')).toContain('--text-color-on-accent-subtle: var(--color-dark-pink-1100);')
  })

  it("gives a tone its own dark scale, with no light status tokens", () => {
    expect(darkAccent('warning')).toContain('--text-color-accent: var(--color-dark-warning-text);')
    expect(darkAccent('warning')).not.toContain('--color-warning-text')
    expect(darkAccent('danger')).toContain('--background-color-accent-solid: var(--color-dark-danger-900);')
    // info's light palette is blue's, so it reads blue's dark scale
    expect(darkAccent('info')).toContain('--background-color-accent-solid: var(--color-dark-blue-900);')
  })

  // The dark grey scale jumps from lightness 59 to 77 to 95 at 1000-1200, so
  // grey text reads a ladder of its own, in four levels like light's
  it('gives grey text its own ladder in dark', () => {
    expect(dark).toContain('--text-color-default: var(--color-dark-grey-1200);')
    expect(dark).toContain('--text-color-icon: var(--color-dark-text-icon);')
    expect(dark).toContain('--text-color-subtle: var(--color-dark-text-subtle);')
    expect(dark).toContain('--text-color-subtlest: var(--color-dark-text-subtlest);')
  })

  it('reads coloured text on a surface from each scale\'s text step', () => {
    expect(darkAccent('pink')).toContain('--text-color-accent: var(--color-dark-pink-text);')
    expect(dark).toContain('--text-color-success: var(--color-dark-success-text);')
    // On a tint, text stays on the lighter step 1100
    expect(darkAccent('pink')).toContain('--text-color-on-accent-subtle: var(--color-dark-pink-1100);')
  })

  // Light's alpha.600 is grey: on a near-black page it lightens, so dark's is black
  it('darkens the page behind a scrim in dark', () => {
    expect(dark).toContain('--background-color-scrim: var(--color-shade-600);')
  })

  // Placeholders sit below the quietest text, so they don't read as typed text
  it('dims placeholders below subtlest text in dark, and only placeholders', () => {
    expect(themeBlock).toContain('--text-color-placeholder: var(--color-grey-700);')
    expect(dark).toContain('--text-color-placeholder: var(--color-dark-grey-1000);')
    expect(dark).toContain('--text-color-subtlest: var(--color-dark-text-subtlest);')
  })

  it('keeps hover translucent in dark, so it shows on any surface', () => {
    expect(dark).toContain('--background-color-hover: var(--color-dark-alpha-100);')
    expect(dark).toContain('--background-color-active: var(--color-dark-alpha-150);')
  })

  // Grey steps read closer together in dark, so neutral fills (skeletons,
  // tracks) sit a step further from the surface than light's do
  it('lifts neutral fills clear of the surface in dark', () => {
    expect(dark).toContain('--background-color-neutral: var(--color-dark-grey-500);')
  })

  it('keeps accent borders in the quiet tint range in dark', () => {
    expect(dark).toContain('--border-color-accent: var(--color-dark-primary-500);')
    expect(darkAccent('pink')).toContain('--border-color-accent: var(--color-dark-pink-500);')
  })

  // Icons need 3:1, and dark-grey.900 gave 2.85:1 on a modern input
  it('keeps subtle icons at 3:1 on every dark background', () => {
    expect(dark).toContain('--text-color-icon-subtle: var(--color-dark-grey-1000);')
  })

  // Dark greys need a bigger step than light ones to read as separate, so a
  // borderless input sits two steps above the surface rather than one
  it('raises inputs clear of the surface and page in dark', () => {
    expect(dark).toContain('--background-color-input: var(--color-dark-grey-400);')
    expect(dark).toContain('--background-color-surface: var(--color-dark-grey-200);')
    expect(dark).toContain('--background-color-page: var(--color-dark-grey-100);')
  })

  // A faint white keyline: an opaque grey edge read heavy on dark overlays
  it('gives overlays a faint keyline in dark', () => {
    expect(themeBlock).toContain('--border-color-overlay: var(--color-grey-200);')
    expect(dark).toContain('--border-color-overlay: var(--color-dark-alpha-40);')
  })

  it('deepens every shadow role in dark', () => {
    const light = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src', 'roles', 'shadows.json'), 'utf-8'))
    const darkShadows = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src', 'roles', 'shadows-dark.json'), 'utf-8'))

    expect(Object.keys(darkShadows)).toEqual(Object.keys(light))
    for (const [name, value] of Object.entries(darkShadows)) {
      expect(dark).toContain(`--elevation-${name}: ${value};`)
      expect(dark).toContain(`--shadow-${name}: var(--elevation-${name});`)
    }
  })

  it('reaches 4.5:1 for text on every solid and bold fill in dark', async () => {
    const { getContrast } = await import('color2k')
    const { accents } = await import(path.join(process.cwd(), 'lib', 'roles.js'))
    const base = read('theme-base.css')
    const value = (variable: string) =>
      base.match(new RegExp(`${variable}: ([^;]+);`))?.[1] ?? variable

    for (const name of accents.filter((accent: string) => accent !== 'brand')) {
      const scope = darkAccent(name)
      for (const [fill, text] of [['accent-solid', 'on-accent'], ['accent-bold', 'on-accent-bold']]) {
        const fillVar = scope.match(new RegExp(`--background-color-${fill}: var\\((--[\\w-]+)\\)`))![1]
        const textVar = scope.match(new RegExp(`--text-color-${text}: var\\((--[\\w-]+)\\)`))![1]
        expect(getContrast(value(textVar), value(fillVar)), `${name} ${text}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('has a dark scope for every accent', async () => {
    const { accents } = await import(path.join(process.cwd(), 'lib', 'roles.js'))
    for (const name of accents) darkAccent(name)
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

  it('gives every subject hue a light and a dark value', async () => {
    const { subjectHues, subjectRoles } = await import('../lib/roles.js')
    const lightStart = css.indexOf(':root,\n  [data-brand]')
    const light = css.slice(lightStart, css.indexOf('}', lightStart))
    const darkStart = css.indexOf("[data-color-scheme='dark'],")
    const dark = css.slice(darkStart, css.indexOf('}', darkStart))

    for (const hue of subjectHues) {
      for (const role of subjectRoles) {
        expect(light).toMatch(new RegExp(`--subject-${hue}-${role}: var\\(--color-${hue}-`))
        const darkScale = hue === 'coolGrey' ? 'grey' : hue
        expect(dark).toMatch(
          new RegExp(`--subject-${hue}-${role}: var\\(--color-dark-${darkScale}-`)
        )
      }
    }
    // Light values are the palette steps subjects used before they had roles
    expect(light).toContain('--subject-blue-background-subtle: var(--color-blue-100);')
    expect(light).toContain('--subject-blue-accent-subtle: var(--color-blue-700);')
  })
})
