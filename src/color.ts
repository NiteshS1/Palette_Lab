import { clampChroma, colorsNamed, converter, differenceCiede2000, formatHex, nearest, wcagContrast } from 'culori'

const toOklch = converter('oklch')
const toOklab = converter('oklab')
const toRgb = converter('rgb')

export type Harmony = 'analogous' | 'complementary' | 'split' | 'triadic' | 'tetradic' | 'monochrome'

export const HARMONIES: { id: Harmony; label: string }[] = [
  { id: 'analogous', label: 'Analogous' },
  { id: 'complementary', label: 'Complementary' },
  { id: 'split', label: 'Split' },
  { id: 'triadic', label: 'Triadic' },
  { id: 'tetradic', label: 'Tetradic' },
  { id: 'monochrome', label: 'Mono' },
]

export interface Swatch {
  id: string
  hex: string
  locked: boolean
}

export const uid = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const wrap = (h: number) => ((h % 360) + 360) % 360

export function oklchHex(l: number, c: number, h: number) {
  return formatHex(clampChroma({ mode: 'oklch', l: clamp(l, 0, 1), c: Math.max(0, c), h: wrap(h) }, 'oklch'))
}

export function lch(hex: string) {
  const c = toOklch(hex)!
  return { l: c.l, c: c.c ?? 0, h: c.h ?? 0 }
}

export function randomBase() {
  return oklchHex(0.55 + Math.random() * 0.2, 0.09 + Math.random() * 0.13, Math.random() * 360)
}

/** Hue offset of the i-th colour of n for a harmony. */
function hueOffset(harmony: Harmony, i: number, n: number) {
  const t = n === 1 ? 0.5 : i / (n - 1)
  switch (harmony) {
    case 'analogous': return -60 + t * 120
    case 'complementary': return i < Math.ceil(n / 2) ? 0 : 180
    case 'split': return [0, 150, 210][i % 3]
    case 'triadic': return [0, 120, 240][i % 3]
    case 'tetradic': return [0, 90, 180, 270][i % 4]
    case 'monochrome': return 0
  }
}

/**
 * Builds n colours around a base. Lightness runs from light to dark across the
 * palette so it always has usable backgrounds and text colours. Locked
 * swatches stay where they are.
 */
export function generate(baseHex: string, harmony: Harmony, prev: Swatch[], n = prev.length || 5): Swatch[] {
  const base = lch(baseHex)
  return Array.from({ length: n }, (_, i) => {
    if (prev[i]?.locked) return prev[i]
    const t = n === 1 ? 0.5 : i / (n - 1)
    const spread = harmony === 'monochrome' ? 0.72 : 0.6
    const jitter = harmony === 'monochrome' ? 0 : (Math.random() - 0.5) * 0.05
    const mid = clamp(base.l, 0.4, 0.7)
    const l = clamp(mid + spread * (0.5 - t) + jitter, 0.16, 0.97)
    // Pull chroma down near the extremes, where it would clip anyway.
    const c = base.c * (1 - Math.pow(Math.abs(l - 0.62) / 0.62, 2) * 0.75) * (0.85 + Math.random() * 0.3)
    const hue = base.h + hueOffset(harmony, i, n) + (Math.random() - 0.5) * 10
    return { id: prev[i]?.id ?? uid(), hex: oklchHex(l, c, hue), locked: false }
  })
}

export const contrast = (a: string, b: string) => wcagContrast(a, b)

export function rating(ratio: number) {
  if (ratio >= 7) return 'AAA'
  if (ratio >= 4.5) return 'AA'
  if (ratio >= 3) return 'AA large'
  return 'Fail'
}

/** The text colour (near white or near black) that reads best on this swatch. */
export function readableOn(hex: string) {
  return contrast(hex, '#ffffff') >= contrast(hex, '#111111') ? '#ffffff' : '#111111'
}

export const SHADE_STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

export function shades(hex: string) {
  const c = lch(hex)
  return SHADE_STOPS.map((stop) => {
    const l = 0.975 - (stop / 1000) * 0.79
    const chroma = c.c * (1 - Math.pow(Math.abs(l - 0.6) / 0.6, 2) * 0.6)
    return { stop, hex: oklchHex(l, chroma, c.h) }
  })
}

export function rgb01(hex: string): [number, number, number] {
  const c = toRgb(hex)!
  return [c.r, c.g, c.b]
}

export function describe(hex: string) {
  const c = lch(hex)
  return `${(c.l * 100).toFixed(0)}  ${c.c.toFixed(2)}  ${c.h.toFixed(0)}°`
}

export function rgbText(hex: string) {
  const [r, g, b] = rgb01(hex).map((v) => Math.round(v * 255))
  return `${r} ${g} ${b}`
}

export const isHex = (v: string) => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim())

export function normalizeHex(v: string) {
  const t = v.trim().replace('#', '')
  const full = t.length === 3 ? t.split('').map((ch) => ch + ch).join('') : t
  return `#${full.toLowerCase()}`
}

const nameOf = nearest(Object.keys(colorsNamed), differenceCiede2000())
const nameCache = new Map<string, string>()
/** Closest CSS colour name, written as words: "Medium sea green". */
export function colorName(hex: string) {
  let n = nameCache.get(hex)
  if (!n) {
    const raw = nameOf(hex, 1)[0] ?? ''
    n = raw
      .replace(/(light|dark|medium|pale|deep|lawn|hot|dodger|navajo|old|lemon|alice|antique|blanched|cornflower|floral|ghost|indian|lavender|olive|powder|rosy|royal|saddle|sandy|sea|sky|slate|spring|steel|yellow|green|blue|white|violet|red|gray|grey|cream|smoke|wood|lace|orchid|purple|turquoise|aqua|goldenrod|salmon|pink|cyan|magenta|khaki|brown|orange)/g, ' $1')
      .trim()
      .replace(/\s+/g, ' ')
    n = n.charAt(0).toUpperCase() + n.slice(1)
    nameCache.set(hex, n)
  }
  return n
}

/* ---------- Colour vision simulation (Machado et al. 2009, severity 1) ---------- */

export type Vision = 'normal' | 'protan' | 'deutan' | 'tritan' | 'achroma'

export const VISIONS: { id: Vision; label: string; note: string }[] = [
  { id: 'normal', label: 'Normal', note: 'Typical colour vision' },
  { id: 'protan', label: 'Protanopia', note: 'No red cones, about 1% of men' },
  { id: 'deutan', label: 'Deuteranopia', note: 'No green cones, about 1% of men' },
  { id: 'tritan', label: 'Tritanopia', note: 'No blue cones, rare' },
  { id: 'achroma', label: 'Achromatopsia', note: 'No colour at all, very rare' },
]

const M: Record<Exclude<Vision, 'normal' | 'achroma'>, number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
}
const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
const toGam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)

export function simulate(hex: string, v: Vision) {
  if (v === 'normal') return hex
  const [r, g, b] = rgb01(hex).map(toLin)
  let out: number[]
  if (v === 'achroma') {
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    out = [y, y, y]
  } else {
    const m = M[v]
    out = [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b]
  }
  return formatHex({ mode: 'rgb', r: toGam(clamp(out[0], 0, 1)), g: toGam(clamp(out[1], 0, 1)), b: toGam(clamp(out[2], 0, 1)) })
}

/* ---------- Fast OKLCH to sRGB for drawing the wheel pixel by pixel ---------- */

/** Returns 0..255 sRGB, or null if the colour is outside the sRGB gamut. */
export function oklchToRgb255(l: number, c: number, hDeg: number): [number, number, number] | null {
  const h = (hDeg * Math.PI) / 180
  const a = c * Math.cos(h)
  const b = c * Math.sin(h)
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b
  const s_ = l - 0.0894841775 * a - 1.291485548 * b
  const L = l_ * l_ * l_, Mm = m_ * m_ * m_, S = s_ * s_ * s_
  const r = 4.0767416621 * L - 3.3077115913 * Mm + 0.2309699292 * S
  const g = -1.2684380046 * L + 2.6097574011 * Mm - 0.3413193965 * S
  const bb = -0.0041960863 * L - 0.7034186147 * Mm + 1.707614701 * S
  const e = 0.0005
  if (r < -e || r > 1 + e || g < -e || g > 1 + e || bb < -e || bb > 1 + e) return null
  return [toGam(clamp(r, 0, 1)) * 255, toGam(clamp(g, 0, 1)) * 255, toGam(clamp(bb, 0, 1)) * 255]
}

/* ---------- Palette from an image (k-means in OKLab) ---------- */

export async function paletteFromImage(file: Blob, k: number): Promise<string[]> {
  const bmp = await createImageBitmap(file)
  const S = 96
  const scale = Math.min(1, S / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d')!
  ctx.drawImage(bmp, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h).data
  const pts: [number, number, number][] = []
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const lab = toOklab({ mode: 'rgb', r: data[i] / 255, g: data[i + 1] / 255, b: data[i + 2] / 255 })!
    pts.push([lab.l, lab.a ?? 0, lab.b ?? 0])
  }
  if (!pts.length) return []
  const d2 = (p: number[], q: number[]) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2
  // k-means++ seeding spreads the starting centres out.
  const cents: number[][] = [pts[Math.floor(Math.random() * pts.length)].slice()]
  while (cents.length < k) {
    const ds = pts.map((p) => Math.min(...cents.map((c) => d2(p, c))))
    let r = Math.random() * ds.reduce((s, x) => s + x, 0)
    let idx = 0
    while (idx < ds.length - 1 && (r -= ds[idx]) > 0) idx++
    cents.push(pts[idx].slice())
  }
  for (let it = 0; it < 12; it++) {
    const sums = cents.map(() => [0, 0, 0, 0])
    for (const p of pts) {
      let best = 0, bd = Infinity
      cents.forEach((c, j) => { const d = d2(p, c); if (d < bd) { bd = d; best = j } })
      const s = sums[best]
      s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++
    }
    sums.forEach((s, j) => { if (s[3]) cents[j] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]] })
  }
  return cents
    .sort((a, b) => b[0] - a[0])
    .map((c) => formatHex(clampChroma({ mode: 'oklab', l: c[0], a: c[1], b: c[2] }, 'oklch')))
}

/** Midpoint of two colours in OKLab, used when inserting a colour between two. */
export function mixHex(a: string, b: string, t = 0.5) {
  const p = toOklab(a)!, q = toOklab(b)!
  return formatHex({ mode: 'oklab', l: p.l + (q.l - p.l) * t, a: (p.a ?? 0) + ((q.a ?? 0) - (p.a ?? 0)) * t, b: (p.b ?? 0) + ((q.b ?? 0) - (p.b ?? 0)) * t })
}
