import { lch, mixHex, shades, type Swatch } from './color'

export type Role = 'bg' | 'surface' | 'ink' | 'primary' | 'accent' | 'soft'

export const ROLES: { id: Role; label: string; hint: string }[] = [
  { id: 'bg', label: 'Background', hint: 'The page behind everything' },
  { id: 'surface', label: 'Cards', hint: 'Panels and cards on the page' },
  { id: 'ink', label: 'Text', hint: 'Headings and body text' },
  { id: 'primary', label: 'Buttons', hint: 'Main buttons and links' },
  { id: 'accent', label: 'Highlights', hint: 'Charts, tags and highlights' },
  { id: 'soft', label: 'Badges', hint: 'Soft badges and selected states' },
]

/** A role points at a palette colour (by id) and optionally one of its shades. */
export interface RoleRef {
  id: string
  stop: number | null
}

export type RoleMap = Partial<Record<Role, RoleRef>>

export function refHex(ref: RoleRef | undefined, swatches: Swatch[]): string | null {
  if (!ref) return null
  const s = swatches.find((x) => x.id === ref.id)
  if (!s) return null
  if (ref.stop == null) return s.hex
  return shades(s.hex).find((x) => x.stop === ref.stop)?.hex ?? s.hex
}

/**
 * Colour for every role. Roles you set win; the rest are picked
 * automatically from lightness and saturation.
 */
export function resolveRoles(swatches: Swatch[], map: RoleMap, dark: boolean) {
  const hexes = swatches.map((s) => s.hex)
  const byL = [...hexes].sort((a, b) => lch(b).l - lch(a).l)
  const lightest = byL[0]
  const darkest = byL[byL.length - 1]
  const light = lch(lightest).l > 0.9 ? lightest : mixHex(lightest, '#ffffff', 0.6)
  const deep = lch(darkest).l < 0.25 ? darkest : mixHex(darkest, '#000000', 0.55)
  const mids = byL.length > 2 ? byL.slice(1, -1) : byL
  const byC = [...mids].sort((a, b) => lch(b).c - lch(a).c)

  const pick = (r: Role) => refHex(map[r], swatches)
  const bg = pick('bg') ?? (dark ? deep : light)
  const ink = pick('ink') ?? (dark ? light : deep)
  const primary = pick('primary') ?? byC[0]
  const accent = pick('accent') ?? byC[1] ?? byC[0]
  return {
    bg,
    ink,
    primary,
    accent,
    surface: pick('surface') ?? mixHex(bg, ink, 0.06),
    soft: pick('soft') ?? mixHex(bg, primary, 0.16),
    line: mixHex(bg, ink, 0.14),
    muted: mixHex(ink, bg, 0.38),
  }
}
