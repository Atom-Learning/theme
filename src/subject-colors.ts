import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Subjects store a hue name; apps read these shades of it (getSubjectColorVariants in atom-core)
const SHADES = ['100', '200', '300', '700', '800', '900']

// Status scales have the full ramp but aren't hues a subject can pick
const NOT_HUES = new Set(['info', 'success', 'danger', 'warning'])

// For tools outside the apps (Retool's subject manager) that fetch it from a CDN
export const buildSubjectColors = async (): Promise<void> => {
  const root = process.cwd()
  const { color } = JSON.parse(
    readFileSync(join(root, 'src', 'properties', 'colors.json'), 'utf-8')
  ) as { color: Record<string, unknown> }
  // Built values, so aliases are resolved
  const { theme } = (await import(
    pathToFileURL(join(root, 'lib', 'theme-base.js')).href
  )) as { theme: { colors: Record<string, string> } }

  const hues = Object.entries(color)
    .filter(
      ([name, group]) =>
        !NOT_HUES.has(name) &&
        typeof group === 'object' &&
        group !== null &&
        SHADES.every((shade) => shade in group)
    )
    .map(([name]) => name)

  const subjectColors = Object.fromEntries(
    hues.map((hue) => [
      hue,
      Object.fromEntries(
        SHADES.map((shade) => [shade, theme.colors[`${hue}${shade}`]])
      )
    ])
  )

  writeFileSync(
    join(root, 'lib', 'subject-colors.json'),
    `${JSON.stringify(subjectColors, null, 2)}\n`,
    'utf-8'
  )
  console.log(`Wrote ${hues.length} hues to lib/subject-colors.json`)
}
