# Colour roles

Colour UI with these role classes, not palette colours (`bg-white`, `text-grey-800`,
`text-primary-800`, `var(--color-*)`, hex). A role names what the colour is for; each brand, accent
scope and (later) mode gives it a value. Values: `lib/roles.css`. Names as types: `lib/roles.d.ts`.

Pick a role by purpose, never by finding one with the same value as the old colour.

## Accent scopes

`data-color-accent="<accent>"` on an element (a component's `accent` or `tone` prop sets it) points
every `accent-*` role inside it at that accent. Accents: `brand` (the default), the hues `grey`,
`blue`, `pink`, `marsh`, `green`, `red`, `orange`, `purple`, `cyan`, `teal`, `magenta`, `lime`,
`lapis`, `maroon`, `emerald`, `yellow`, and the tones `success`, `warning`, `danger`, `info`,
`neutral`. Want a hue? Set the scope and use accent roles; don't write `bg-purple-700`.

`on-accent*` text changes with the scope: it is dark on `orange`, `lime`, `yellow` and `warning`
solids. So use it only on the matching accent fill.

## Page colour

Set the page colour once, on the app shell: `data-color-page="<page>"` with `bg-page`. Everything
inside that blends into the page (404 and empty states, sticky bars that match the page) uses
`bg-page` too, never its own colour. Pages: `neutral` (the brand grey, and the default), `accent`
(the nearest accent scope's `bg-accent-subtle`), or any accent hue, such as `magenta` for a themed
page. It only moves `bg-page`; buttons and links keep their accent. To tint an element rather than
the page, use `bg-accent-subtle` or `bg-accent-muted` with an accent scope.

## Backgrounds (`bg-*`)

| Role | Use |
|---|---|
| `bg-page` | App background behind surfaces |
| `bg-surface` | Cards, panels, page headers and footers, sticky bars, nav |
| `bg-surface-hover` | Hover on a surface-coloured item |
| `bg-surface-overlay` | Floating layers (dialog, drawer, popover, menu) and the bars inside them that match the layer |
| `bg-hover`, `bg-active` | Translucent hover and pressed wash over any background |
| `bg-inset` | Recessed wells inside a surface |
| `bg-input` | Form field fill |
| `bg-neutral`, `bg-neutral-solid`, `bg-neutral-solid-hover` | Neutral fills (tags, counters), subtle and solid |
| `bg-disabled` | Disabled control fill |
| `bg-inverse` | Dark surface (tooltips, toasts); put `text-on-inverse` on it |
| `bg-scrim` | Modal backdrop over the UI |
| `bg-media-scrim`, `bg-media-scrim-hover` | Fixed dark veil over photos or video, and hover on controls on it; same in every theme |
| `bg-accent-subtle`, `bg-accent-subtle-hover`, `bg-accent-subtle-active` | Lightest accent tint: selected rows, chips |
| `bg-accent-muted`, `bg-accent-muted-hover`, `bg-accent-muted-active` | Stronger tint |
| `bg-accent-solid`, `bg-accent-solid-hover`, `bg-accent-solid-active` | Solid accent fill: primary buttons, selected controls |
| `bg-accent-bold` | Darkest accent fill: brand headers |
| `bg-success-subtle`, `bg-warning-subtle`, `bg-danger-subtle`, `bg-info-subtle` | Status tint: banners, inline messages |
| `bg-success-solid`, `bg-warning-solid`, `bg-danger-solid`, `bg-info-solid` | Solid status fill |
| `bg-success-solid-hover`, `bg-warning-solid-hover`, `bg-danger-solid-hover`, `bg-info-solid-hover` | Hover on a solid status fill |
| `bg-success-solid-active`, `bg-warning-solid-active`, `bg-danger-solid-active`, `bg-info-solid-active` | Pressed on a solid status fill |
| `bg-success-bold`, `bg-warning-bold`, `bg-danger-bold`, `bg-info-bold` | Darkest status fill |

## Text and icons (`text-*`)

Text on a fill uses that fill's `on-` role.

| Role | Use |
|---|---|
| `text-default` | Body text and headings |
| `text-subtle` | Supporting text people read: descriptions, secondary lines under a title |
| `text-subtlest` | Incidental details people scan: timestamps, counts, captions |
| `text-faint` | Quiet text that must stay usable: hints, a calendar's neighbouring days |
| `text-placeholder` | Input placeholders. Matches `text-subtlest` in light; a step dimmer in dark, where `text-subtlest` shares `text-subtle`'s step, so a placeholder doesn't read as typed text |
| `text-disabled` | Disabled control text |
| `text-icon`, `text-icon-subtle` | Icons, and quieter icons |
| `text-link`, `text-link-hover`, `text-link-visited` | Links only. The `Link` component sets these; use the class directly only where it can't go (HTML strings) |
| `text-accent`, `text-accent-hover`, `text-accent-active` | Accent-coloured text or icons on a surface: emphasis, selected states |
| `text-on-accent` | On `bg-accent-solid*` |
| `text-on-accent-subtle` | On `bg-accent-subtle*` and `bg-accent-muted*` |
| `text-on-accent-bold` | On `bg-accent-bold` |
| `text-on-inverse` | On `bg-inverse` |
| `text-on-media` | On `bg-media-scrim` or dark imagery; white in every theme. Not on arbitrary photos without a veil |
| `text-success`, `text-warning`, `text-danger`, `text-info` | Status text on a surface |
| `text-on-success`, `text-on-warning`, `text-on-danger`, `text-on-info` | On the solid status fill |
| `text-on-success-subtle`, `text-on-warning-subtle`, `text-on-danger-subtle`, `text-on-info-subtle` | On the status tint |

## Borders (`border-*`, also `divide-*`)

| Role | Use |
|---|---|
| `border-subtlest`, `border-subtle`, `border-default` | Dividers and card edges, lightest to strongest |
| `border-control`, `border-control-subtle` | Form control edges |
| `border-disabled` | Disabled control edge |
| `border-surface` | Separates an element from what's behind it (stacked avatars) |
| `border-overlay` | Edge of a floating surface (popover, menu, dialog). Components add it in dark only, where shadows barely show |
| `border-accent` | Accent tint edge, e.g. on `bg-accent-subtle` |
| `border-accent-solid`, `border-accent-solid-hover`, `border-accent-solid-active` | Edge matching a solid accent fill |
| `border-focus` | Focused or checked edge |
| `border-success`, `border-warning`, `border-danger`, `border-info` | Status edge |

## Outlines (`outline-*`)

| Role | Use |
|---|---|
| `outline-focus` | Focus ring |
| `outline-focus-inverse` | Focus ring on dark fills |
| `outline-accent` | Accent outline |
| `outline-danger` | Error outline |

## Shadows (`shadow-*`)

| Role | Use |
|---|---|
| `shadow-resting-sm`, `shadow-resting-md` | Raised cards at rest |
| `shadow-floating-sm`, `shadow-floating-md`, `shadow-floating-lg`, `shadow-floating-xl` | Floating layers, by height |
| `shadow-edge-top`, `shadow-edge-bottom`, `shadow-edge-end` | Sticky bar over scrolled content: footer (casts up), header (casts down), side panel (casts to the end side) |

## Subjects (`--subject-<hue>-<role>`)

A subject's colour is a hue name from data, so it can't set a scope ahead of time. Read
`var(--subject-<hue>-<role>)` instead: it follows the scheme wherever it is used. Hues: `primary`, every accent hue,
and `coolGrey` (dark mode uses the dark grey scale). Roles: `background-subtle`, `background-regular`, `background-bold` (tints, lightest
to strongest), `accent-subtle`, `accent-regular`, `accent-bold` (the subject's colour for marks, fills
and text). Names as types: `SubjectHue`, `SubjectRole`, `SubjectColorVariable` in `lib/roles.d.ts`.

## When a raw colour is right

Only where no role fits and the colour must not change with the theme:
- Report and print colours.
- Brand identity colours, and the fixed `subject-*` identity colours (not subject tints: use `--subject-*`).
- Translucent washes (`bg-white/20`).
- Data-viz series colours.
- White marks drawn over imagery or dark art.
