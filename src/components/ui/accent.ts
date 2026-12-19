import type { CSSProperties } from 'react'

/**
 * Hand a hobby's or a status's colour to everything inside an element. The
 * classes in ui.css (.ink, .chip, .tag, .btn-accent, .bar, .status) read it
 * and work out their tints, lines and text colour for the current theme.
 */
export function accentVar(color: string): CSSProperties {
  return { '--accent': color } as CSSProperties
}

/**
 * A colour for text, as written inline: unchanged on the dark theme, darkened
 * on the light one so it still reads (see --ink-mix in ui.css).
 */
export function ink(color: string): string {
  return `color-mix(in srgb, ${color} var(--ink-mix), black)`
}
