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

// Dark fills sit at fixed dark steps; bright hues need no shift as text is
// picked by contrast
const DARK_ON_FILL: Record<string, string> = {
  'on-accent': '900',
  'on-accent-bold': 'bold'
}
const DARK_INK = '{color.grey.1200}'

// The scale each brand theme redefines
const BRAND_OWNED = /^color\.(dark-)?primary\./

const DARK = "[data-color-scheme='dark']"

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
  // darkHue: the dark scale for a tone whose light palette is a hue's alias (info).
  // brightFill: the light step a tone's solid uses under dark text (warning)
  tones: Record<
    string,
    { hue?: string; darkHue?: string; brightFill?: string; roles?: Record<string, string> }
  >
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

// Dark roles read the dark scales, which have no status tokens to swap in
const remapDark = (value: string, hue: string): string => {
  const [, step] =
    reference(value).match(/^color\.dark-primary\.(\d+|bold|text)$/) ?? []
  return step ? `{color.dark-${hue}.${step}}` : value
}

const TEXT_CONTRAST = 4.5

// White unless it misses the ratio on this fill, then whichever reads better
const inkOn = (fill: string, dark: string): string => {
  const white = getContrast('#fff', fill)
  if (white >= TEXT_CONTRAST) return '{color.white}'
  return getContrast(dark, fill) >= white ? DARK_INK : '{color.white}'
}

const accentScope = (selector: string, roles: Role[]): string =>
  `  ${selector} {\n    ${roles.map(declare).join('\n    ')}\n  }`

const lightAccent = (name: string): string => `[data-color-accent='${name}']`

// Descendant and same-element forms both outrank a light accent scope
const darkAccent = (name: string): string =>
  `${DARK} [data-color-accent='${name}'],\n  ${DARK}[data-color-accent='${name}']`

const readRoles = (file: string): Role[] => {
  const groups: Record<string, RoleGroup> = JSON.parse(readFileSync(file, 'utf-8'))
  return Object.entries(groups).flatMap(([group, tokens]) =>
    Object.entries(tokens).map(([name, { $value }]) => ({ group, name, value: $value }))
  )
}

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

  type Scales = Record<string, Record<string, { $value: string }>>
  const { color: colors }: { color: Scales } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  )
  const { color: darkScales }: { color: Scales } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors-dark.json'), 'utf-8')
  )
  const darkColors: Scales = Object.fromEntries(
    Object.entries(darkScales)
      .filter(([name]) => name.startsWith('dark-'))
      .map(([name, scale]) => [name.slice('dark-'.length), scale])
  )
  const ink = colors.grey['1200'].$value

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
  // writes a theme value into each class, so the value is a variable a scheme
  // can change; a var() also keeps the class composing with ring-*
  const shadowTokens = Object.keys(shadows).map(
    (name) => `--shadow-${name}: var(--elevation-${name});`
  )
  const elevations = (values: Record<string, string>): string[] =>
    Object.entries(values).map(([name, value]) => `--elevation-${name}: ${value};`)

  // Dark surfaces need deeper shadows to show at all; overlays lean on
  // border-overlay for their edge
  const darkShadows: Record<string, string> = JSON.parse(
    readFileSync(join(root, 'src', 'roles', 'shadows-dark.json'), 'utf-8')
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
  const lightScopes = [
    accentScope(lightAccent('brand'), accentRoles),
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
        lightAccent(hue),
        accentRoles.map((role) => ({
          ...role,
          value: ON_FILL[role.name]
            ? inkOn(colorOf(values.get(ON_FILL[role.name])!), ink)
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
        lightAccent(tone),
        accentRoles.map((role) => ({
          ...role,
          value:
            own?.[`${role.group}.${role.name}`] ??
            remap(role.value, (step) => `{color.${scale}.${step}}`)
        }))
      )
    })
  ]

  const darkList = readRoles(join(root, 'src', 'roles', 'dark.json'))
  const darkAccentRoles = darkList.filter(isAccent)
  const lightValue = new Map(list.map((role) => [key(role), role.value]))
  const darkHueScope = (name: string, hue: string): string => {
    if (!darkColors[hue]) throw new Error(`${name} has no color.dark-${hue} scale`)
    return accentScope(
      darkAccent(name),
      darkAccentRoles.map((role) => ({
        ...role,
        value: DARK_ON_FILL[role.name]
          ? inkOn(darkColors[hue][DARK_ON_FILL[role.name]].$value, ink)
          : remapDark(role.value, hue)
      }))
    )
  }
  const darkScopes = [
    accentScope(darkAccent('brand'), darkAccentRoles),
    ...accents.hues.map((hue) => darkHueScope(hue, hue)),
    ...Object.entries(accents.tones).map(([tone, { hue, darkHue }]) =>
      darkHueScope(tone, darkHue ?? hue ?? tone)
    )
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

  // Dark has no brand greys, so neutral is the one dark page colour
  const darkBackground = (name: string): string =>
    darkList.find((role) => role.group === 'background' && role.name === name)!.value
  const darkSubtle = darkBackground('accent-subtle')
  const darkPageScopes = [
    pageScope(
      [`${DARK} [data-color-page='neutral']`, `${DARK}[data-color-page='neutral']`],
      toVar(darkBackground('page'))
    ),
    ...accents.hues.map((hue) =>
      pageScope(
        [`${DARK} [data-color-page='${hue}']`, `${DARK}[data-color-page='${hue}']`],
        toVar(remapDark(darkSubtle, hue))
      )
    )
  ]

  const scopes = ['[data-brand]', ...brandSelectors(themesPath)]

  // Subjects carry a hue name from data, not a scope, so each hue gets its own
  // variables that follow the scheme wherever they are read
  const subjectRoles: Record<string, { light: string; dark: string }> = JSON.parse(
    readFileSync(join(root, 'src', 'roles', 'subjects.json'), 'utf-8')
  )
  // Palette scales subjects use that have no dark scale of their own read one
  // that does in dark
  const SUBJECT_DARK_SCALE: Record<string, string> = { coolGrey: 'grey' }
  const subjectHues = ['primary', ...accents.hues, ...Object.keys(SUBJECT_DARK_SCALE)]
  const subjectVars = (scheme: 'light' | 'dark'): string[] =>
    subjectHues.flatMap((hue) =>
      Object.entries(subjectRoles).map(([role, steps]) => {
        const step = steps[scheme]
        // primary is brand-owned: each brand theme defines its scales
        if (hue !== 'primary') {
          const steps =
            scheme === 'light' ? colors[hue] : darkColors[SUBJECT_DARK_SCALE[hue] ?? hue]
          if (!steps?.[step]) {
            throw new Error(`Subject ${role} has no ${scheme} ${hue} step ${step}`)
          }
        }
        const scale =
          scheme === 'light' ? hue : `dark-${SUBJECT_DARK_SCALE[hue] ?? hue}`
        return `--subject-${hue}-${role}: ${toVar(`{color.${scale}.${step}}`)};`
      })
    )

  // Repeated on every brand scope below it, which would otherwise reset the
  // brand-owned roles to their light values
  const darkScope = `  ${[DARK, ...scopes.map((scope) => `${DARK} ${scope}`)].join(',\n  ')} {
    color-scheme: dark;
    ${[
      // A role dark leaves as it is already holds that value, unless a brand
      // scope below could have changed it
      ...darkList
        .filter(
          (role) =>
            lightValue.get(key(role)) !== role.value || overridden.has(key(role))
        )
        .map(declare),
      ...subjectVars('dark'),
      ...elevations(darkShadows),
      // --shadow-* resolved its var() on :root, above this scope
      ...Object.keys(darkShadows).map(
        (name) => `--shadow-${name}: var(--elevation-${name});`
      )
    ].join('\n    ')}
  }`

  // A custom property resolves var() where it is declared, so a brand set
  // below <html> (a PDF body, a preview) needs its own copy of these
  const css = `
@theme static {
  ${[...all, ...shadowTokens].join('\n  ')}
}

@layer theme {
  :root {
    ${elevations(shadows).join('\n    ')}
  }

  ${scopes.join(',\n  ')} {
    ${brandOwned.join('\n    ')}
  }

  ${[':root', ...scopes].join(',\n  ')} {
    ${subjectVars('light').join('\n    ')}
  }

${[
  ...brandOverrides,
  ...lightScopes,
  darkScope,
  ...darkScopes,
  ...pageScopes,
  ...darkPageScopes
].join('\n\n')}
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
    shadows: Object.keys(shadows),
    subjectHues,
    subjectRoles: Object.keys(subjectRoles)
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

export type SubjectHue = ${union(names.subjectHues)}
export type SubjectRole = ${union(names.subjectRoles)}
export type SubjectColorVariable = \`--subject-\${SubjectHue}-\${SubjectRole}\`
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
export declare const subjectHues: SubjectHue[]
export declare const subjectRoles: SubjectRole[]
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
