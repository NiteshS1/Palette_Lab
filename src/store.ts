import { useCallback, useEffect, useRef, useState } from 'react'
import { generate, isHex, normalizeHex, randomBase, uid, type Harmony, type Swatch } from './color'

export interface PaletteState {
  base: string
  harmony: Harmony
  swatches: Swatch[]
}

function fromUrl(): PaletteState {
  // Palettes live in the URL so any palette can be shared as a link.
  const params = new URLSearchParams(location.search)
  const colors = params.get('c')?.split('-').filter(isHex).map(normalizeHex)
  const harmony = (params.get('h') as Harmony) || 'analogous'
  if (colors && colors.length >= 2 && colors.length <= 8) {
    return { base: colors[Math.floor(colors.length / 2)], harmony, swatches: colors.map((hex) => ({ id: uid(), hex, locked: false })) }
  }
  const base = randomBase()
  return { base, harmony, swatches: generate(base, harmony, [], 5) }
}

/** Palette state with undo and redo. */
export function usePalette() {
  const [hist, setHist] = useState(() => ({ past: [] as PaletteState[], now: fromUrl(), future: [] as PaletteState[] }))

  const commit = useCallback((fn: (s: PaletteState) => PaletteState) => {
    setHist((h) => {
      const next = fn(h.now)
      if (next === h.now) return h
      return { past: [...h.past.slice(-79), h.now], now: next, future: [] }
    })
  }, [])

  /** Change without a new undo step, for slider drags. Call commit-like `mark` first. */
  const live = useCallback((fn: (s: PaletteState) => PaletteState) => setHist((h) => ({ ...h, now: fn(h.now) })), [])
  const mark = useCallback(() => setHist((h) => (h.past[h.past.length - 1] === h.now ? h : { past: [...h.past.slice(-79), h.now], now: h.now, future: [] })), [])

  const undo = useCallback(() => setHist((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h)), [])
  const redo = useCallback(() => setHist((h) => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h)), [])

  const s = hist.now
  const key = s.swatches.map((x) => x.hex.slice(1)).join('-')
  useEffect(() => {
    history.replaceState(null, '', `?c=${key}&h=${s.harmony}`)
  }, [key, s.harmony])

  return { ...s, commit, live, mark, undo, redo, canUndo: hist.past.length > 0, canRedo: hist.future.length > 0 }
}

export interface Saved {
  id: string
  name: string
  colors: string[]
  at: number
}

export function useLibrary() {
  const [items, setItems] = useState<Saved[]>(() => {
    try { return JSON.parse(localStorage.getItem('pl.saved') ?? '[]') } catch { return [] }
  })
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    try { localStorage.setItem('pl.saved', JSON.stringify(items)) } catch { /* ignore */ }
  }, [items])
  return { items, setItems }
}
