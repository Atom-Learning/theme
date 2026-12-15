import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { getContrast } from 'color2k'

import { BRANDS } from './formatters/all-themes-css.ts'

type RoleGroup = Record<string, { $value: string }>

const PROPERTY: Record<string, string> = {
  background: 'background-color',
  text: 'text-color',
  border: 'border-color',
  outline: 'outline-color'
}

// Text roles and the fill role each one sits on
const ON_FILL: Record<string, string> = {
  'on-accent': 'background.accent-solid',
  'on-accent-bold': 'background.accent-bold'
}

// The solid fill and its borders; a bright hue moves these up its scale
const SOLID_FILL = /^(background|border)\.accent-solid(-hover|-active)?$/
// Text in the accent colour, on a surface; a bright hue moves these down its scale
const ACCENT_TEXT = /^text\.accent(-hover|-active)?$/
const DARK_INK = '{color.grey.1200}'

// The scale each brand theme redefines
const BRAND_OWNED = /^color\.primary\./

const reference = (value: string): string => value.replace(/[{}]/g, '')

const toVar = (value: string): string =>
  `var(--${reference(value).replace(/\.base$/, '').replace(/\./g, '-')})`

const themeSelectors = (themesPath: string, theme: string): string[] => [
  ...(BRANDS[theme] ? [`[data-brand='${BRANDS[theme]}']`] : []),
  `.theme-${theme}`,
  ...(existsSync(join(themesPath, theme, 'reports'))
    ? [`.theme-${theme}-reports`]
    : [])
]

const brandSelectors = (themesPath: string): string[] =>
  readdirSync(themesPath).flatMap((theme) => [
    `.theme-${theme}`,
    ...(existsSync(join(themesPath, theme, 'reports'))
      ? [`.theme-${theme}-reports`]
      : [])
  ])

interface Accents {
  hues: string[]
  // Hues for telling items apart (avatars, tags, chart series) where none
  // means anything. Consumers pick by index, so the order is the contract:
  // only append, or every assigned colour shifts
  categoricalHues: string[]
  // Hues whose step 800 is a mid-tone that neither white nor dark text reads
  // well on: their solid fill sits at this lighter step, under dark text
  brightFills?: Record<string, string>
  // Hues whose step 800 is too light for text on a surface: accent text starts
  // at this darker step
  brightText?: Record<string, string>
  // A tone reads its own palette scale (color.<tone>.100–1200), or a hue's
  // when it has none
  tones: Record<string, { hue?: string; roles?: Record<string, string> }>
}

interface Role {
  group: string
  name: string
  value: string
}

const declare = ({ group, name, value }: Role): string =>
  `--${PROPERTY[group]}-${name}: ${toVar(value)};`

// Links and focus read the brand directly, so only roles named for the accent move
const isAccent = ({ name }: Role): boolean => /(^|-)accent(-|$)/.test(name)

// Only a role that reads the brand scale moves to the accent's scale: text on
// a fill is white whatever the hue
const remap = (value: string, to: (step: string) => string): string => {
  const [, step] = reference(value).match(/^color\.primary\.(\d+)$/) ?? []
  return step ? to(step) : value
}

const TEXT_CONTRAST = 4.5

// White unless it misses the ratio on this fill, then whichever reads better
const inkOn = (fill: string, dark: string): string => {
  const white = getContrast('#fff', fill)
  if (white >= TEXT_CONTRAST) return '{color.white}'
  return getContrast(dark, fill) >= white ? DARK_INK : '{color.white}'
}

const accentScope = (name: string, roles: Role[]): string =>
  `  [data-color-accent='${name}'] {\n    ${roles.map(declare).join('\n    ')}\n  }`

export const buildRoles = (): void => {
  const root = process.cwd()
  const roles: Record<string, RoleGroup> = JSON.parse(
    readFileSync(join(root, 'src', 'roles', 'light.json'), 'utf-8')
  )

  const accents: Accents = JSON.parse(
    readFileSync(join(root, 'src', 'roles', 'accents.json'), 'utf-8')
  )

  const unknownHues = accents.categoricalHues.filter(
    (hue) => !accents.hues.includes(hue)
  )
  if (unknownHues.length) {
    throw new Error(`categoricalHues has no accent scope for: ${unknownHues.join(', ')}`)
  }

  const { color: colors }: {
    color: Record<string, Record<string, { $value: string }>>
  } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  )

  const list: Role[] = Object.entries(roles).flatMap(([group, tokens]) =>
    Object.entries(tokens).map(([name, { $value }]) => ({
      group,
      name,
      value: $value
    }))
  )
  const all = list.map(declare)
  const brands: Record<string, Record<string, string>> = JSON.parse(
    readFileSync(join(root, 'src', 'roles', 'brands.json'), 'utf-8')
  )
  const overridden = new Set(Object.values(brands).flatMap(Object.keys))
  const key = ({ group, name }: Role): string => `${group}.${name}`

  // A role one brand overrides is reset in every brand scope, so a brand
  // nested in another doesn't inherit the outer brand's value
  const brandOwned = list
    .filter(
      (role) =>
        BRAND_OWNED.test(reference(role.value)) || overridden.has(key(role))
    )
    .map(declare)

  const shadows: Record<string, string> = JSON.parse(
    readFileSync(join(root, 'src', 'roles', 'shadows.json'), 'utf-8')
  )
  // In @theme so Tailwind makes shadow-floating-md and the rest. Tailwind
  // writes the value into each class, so no scope can change a role later
  const shadowTokens = Object.entries(shadows).map(
    ([name, value]) => `--shadow-${name}: ${value};`
  )

  const themesPath = join(root, 'src', 'themes')
  const brandOverrides = Object.entries(brands).map(
    ([theme, own]) =>
      `  ${themeSelectors(themesPath, theme).join(',\n  ')} {\n    ${list
        .filter((role) => own[key(role)])
        .map((role) => declare({ ...role, value: own[key(role)] }))
        .join('\n    ')}\n  }`
  )
  const accentRoles = list.filter(isAccent)

  const accentScopes = [
    accentScope('brand', accentRoles),
    ...accents.hues.map((hue) => {
      const fillShift = Number(accents.brightFills?.[hue] ?? 800) - 800
      const textShift = Number(accents.brightText?.[hue] ?? 800) - 800
      const shiftFor = (role: Role): number =>
        SOLID_FILL.test(key(role)) ? fillShift : ACCENT_TEXT.test(key(role)) ? textShift : 0
      const values = new Map(
        accentRoles.map((role) => [
          key(role),
          remap(role.value, (step) =>
            `{color.${hue}.${Math.min(Number(step) + shiftFor(role), 1200)}}`
          )
        ])
      )
      const colorOf = (value: string): string => {
        const [, scale, step] = reference(value).match(/^color\.(\w+)\.(\d+)$/) ?? []
        return colors[scale][step].$value
      }
      return accentScope(
        hue,
        accentRoles.map((role) => ({
          ...role,
          value: ON_FILL[role.name]
            ? inkOn(colorOf(values.get(ON_FILL[role.name])!), colors.grey['1200'].$value)
            : values.get(key(role))!
        }))
      )
    }),
    ...Object.entries(accents.tones).map(([tone, { hue, roles: own }]) => {
      const scale = hue ?? tone
      if (!colors[scale]?.['800']) {
        throw new Error(`Tone ${tone} has no color.${scale} scale`)
      }
      return accentScope(
        tone,
        accentRoles.map((role) => ({
          ...role,
          value:
            own?.[`${role.group}.${role.name}`] ??
            remap(role.value, (step) => `{color.${scale}.${step}}`)
        }))
      )
    })
  ]

  // A page colour set on a shell reaches every bg-page below it; accent
  // follows the nearest accent scope, a hue picks its own tint
  const pageScope = (selectors: string[], value: string): string =>
    `  ${selectors.join(',\n  ')} {\n    --background-color-page: ${value};\n  }`
  const subtle = roles.background['accent-subtle'].$value
  const pageScopes = [
    pageScope([`[data-color-page='neutral']`], toVar(roles.background.page.$value)),
    // Neutral resets to the brand's grey, not the base one
    ...Object.entries(brands)
      .filter(([, own]) => own['background.page'])
      .map(([theme, own]) =>
        pageScope(
          themeSelectors(themesPath, theme).flatMap((selector) => [
            `${selector}[data-color-page='neutral']`,
            `${selector} [data-color-page='neutral']`
          ]),
          toVar(own['background.page'])
        )
      ),
    pageScope([`[data-color-page='accent']`], 'var(--background-color-accent-subtle)'),
    ...accents.hues.map((hue) =>
      pageScope(
        [`[data-color-page='${hue}']`],
        toVar(remap(subtle, (step) => `{color.${hue}.${step}}`))
      )
    )
  ]

  const scopes = ['[data-brand]', ...brandSelectors(themesPath)]

  // A custom property resolves var() where it is declared, so a brand set
  // below <html> (a PDF body, a preview) needs its own copy of these
  const css = `
@theme static {
  ${[...all, ...shadowTokens].join('\n  ')}
}

@layer theme {
  ${scopes.join(',\n  ')} {
    ${brandOwned.join('\n    ')}
  }

${[...brandOverrides, ...accentScopes, ...pageScopes].join('\n\n')}
}
`

  writeFileSync(join(root, 'lib', 'roles.css'), css, 'utf-8')

  const names = {
    brands: Object.values(BRANDS),
    hues: accents.hues,
    categoricalHues: accents.categoricalHues,
    tones: Object.keys(accents.tones),
    accents: ['brand', ...accents.hues, ...Object.keys(accents.tones)],
    pages: ['neutral', 'accent', ...accents.hues],
    roles: Object.fromEntries(
      Object.entries(roles).map(([group, tokens]) => [group, Object.keys(tokens)])
    ),
    shadows: Object.keys(shadows)
  }
  const literal = (value: unknown): string => JSON.stringify(value, null, 2)
  const union = (values: string[]): string =>
    values.map((value) => `'${value}'`).join(' | ')

  writeFileSync(
    join(root, 'lib', 'roles.js'),
    Object.entries(names)
      .map(([name, value]) => `export const ${name} = ${literal(value)}\n`)
      .join('\n'),
    'utf-8'
  )

  writeFileSync(
    join(root, 'lib', 'roles.d.ts'),
    `export type Brand = ${union(names.brands)}
export type ColorHue = ${union(names.hues)}
export type CategoricalHue = ${union(names.categoricalHues)}
export type ColorTone = ${union(names.tones)}
export type ColorAccent = 'brand' | ColorHue | ColorTone
export type ColorPage = 'neutral' | 'accent' | ColorHue

export type BackgroundColorRole = ${union(names.roles.background)}
export type TextColorRole = ${union(names.roles.text)}
export type BorderColorRole = ${union(names.roles.border)}
export type OutlineColorRole = ${union(names.roles.outline)}

export type ShadowRole = ${union(names.shadows)}
export type ShadowRoleVariable = \`--shadow-\${ShadowRole}\`

export type ColorRoleVariable =
  | \`--background-color-\${BackgroundColorRole}\`
  | \`--text-color-\${TextColorRole}\`
  | \`--border-color-\${BorderColorRole}\`
  | \`--outline-color-\${OutlineColorRole}\`

export declare const brands: Brand[]
export declare const hues: ColorHue[]
/** Ordered for picking by index: new hues are only ever appended */
export declare const categoricalHues: readonly [${names.categoricalHues.map((h) => `'${h}'`).join(', ')}]
export declare const tones: ColorTone[]
export declare const accents: ColorAccent[]
export declare const pages: ColorPage[]
export declare const shadows: ShadowRole[]
export declare const roles: {
  background: BackgroundColorRole[]
  text: TextColorRole[]
  border: BorderColorRole[]
  outline: OutlineColorRole[]
}
`,
    'utf-8'
  )
  console.log(`Wrote ${all.length} role tokens to lib/roles.css`)
}
