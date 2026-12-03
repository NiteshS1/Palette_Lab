import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HARMONIES, VISIONS, generate, isHex, normalizeHex, paletteFromImage, randomBase, readableOn, simulate, uid, type Swatch, type Vision } from './color'
import { useLibrary, usePalette } from './store'
import { MeshGradient } from './MeshGradient'
import { PaletteView } from './views/PaletteView'
import { WheelView } from './views/WheelView'
import { PreviewView } from './views/PreviewView'
import { GradientView } from './views/GradientView'
import { ExportView } from './views/ExportView'
import { CustomPalette } from './ui/CustomPalette'
import type { Role, RoleMap } from './roles'
import { IPalette, IEye, IHeart, ILibrary, IImage, IKeys, ILink, IRedo, IShuffle, IUndo, IX } from './ui/icons'

type View = 'palette' | 'wheel' | 'preview' | 'gradient' | 'export'
const VIEWS: [View, string][] = [['palette', 'Palette'], ['wheel', 'Wheel'], ['preview', 'Preview'], ['gradient', 'Gradient'], ['export', 'Export']]

const KEYS: [string, string][] = [
  ['Space', 'Shuffle unlocked colours'],
  ['← →', 'Select a colour'],
  ['L', 'Lock or unlock it'],
  ['C', 'Copy its hex'],
  ['+ −', 'More or fewer colours'],
  ['H', 'Next harmony'],
  ['B', 'Next colour vision'],
  ['Ctrl Z', 'Undo (Shift for redo)'],
  ['S', 'Save to library'],
  ['1–5', 'Switch view'],
]

export default function App() {
  const pal = usePalette()
  const lib = useLibrary()
  const [view, setView] = useState<View>('palette')
  const [selected, setSelected] = useState(Math.floor(pal.swatches.length / 2))
  const [vision, setVision] = useState<Vision>('normal')
  const [menu, setMenu] = useState<null | 'vision' | 'library' | 'keys' | 'custom'>(null)
  const [roles, setRoles] = useState<RoleMap>(() => { try { return JSON.parse(localStorage.getItem('pl.roles') ?? '{}') } catch { return {} } })
  useEffect(() => { try { localStorage.setItem('pl.roles', JSON.stringify(roles)) } catch { /* ignore */ } }, [roles])
  const setRole = (role: Role, id: string | null) => {
    setRoles((r) => { const n = { ...r }; if (id) n[role] = { id, stop: null }; else delete n[role]; return n })
  }
  const [toast, setToast] = useState<string | null>(null)
  const [dropping, setDropping] = useState(false)
  const [baseDraft, setBaseDraft] = useState(pal.base)
  const fileInput = useRef<HTMLInputElement>(null)

  const n = pal.swatches.length
  const sel = Math.min(selected, n - 1)
  const hexes = pal.swatches.map((s) => s.hex)
  const saved = lib.items.some((x) => x.colors.join() === hexes.join())

  useEffect(() => setBaseDraft(pal.base), [pal.base])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 2000)
    return () => clearTimeout(id)
  }, [toast])

  const copy = useCallback((text: string, label = `Copied ${text}`) => {
    navigator.clipboard.writeText(text).then(() => setToast(label), () => setToast('Copy failed: the browser blocked clipboard access.'))
  }, [])

  const setSwatches = (fn: (s: Swatch[]) => Swatch[]) => pal.commit((st) => ({ ...st, swatches: fn(st.swatches) }))
  const liveSwatches = (fn: (s: Swatch[]) => Swatch[]) => pal.live((st) => ({ ...st, swatches: fn(st.swatches) }))

  const shuffle = () => {
    const b = randomBase()
    pal.commit((st) => ({ ...st, base: b, swatches: generate(b, st.harmony, st.swatches) }))
  }
  const setHarmony = (h: (typeof HARMONIES)[number]['id']) => pal.commit((st) => ({ ...st, harmony: h, swatches: generate(st.base, h, st.swatches) }))
  const setBase = (hex: string) => pal.commit((st) => ({ ...st, base: hex, swatches: generate(hex, st.harmony, st.swatches) }))
  const setCount = (k: number) => {
    const next = Math.max(2, Math.min(8, k))
    if (next === n) return
    pal.commit((st) => {
      if (next < n) return { ...st, swatches: st.swatches.slice(0, next) }
      // New colours are generated; the existing ones stay as they are.
      const fresh = generate(st.base, st.harmony, [], next)
      return { ...st, swatches: fresh.map((f, i) => st.swatches[i] ?? f) }
    })
  }

  const save = () => {
    if (saved) {
      lib.setItems((it) => it.filter((x) => x.colors.join() !== hexes.join()))
      setToast('Removed from library')
    } else {
      lib.setItems((it) => [{ id: uid(), name: `${HARMONIES.find((h) => h.id === pal.harmony)?.label} palette`, colors: hexes, at: Date.now() }, ...it])
      setToast('Saved to library')
    }
  }

  const loadColors = (colors: string[], label: string) => {
    pal.commit((st) => ({ ...st, base: colors[Math.floor(colors.length / 2)], swatches: colors.map((hex) => ({ id: uid(), hex, locked: false })) }))
    setSelected(Math.floor(colors.length / 2))
    setToast(label)
  }

  const fromImage = async (file: File) => {
    if (!file.type.startsWith('image/')) return setToast('That file is not an image.')
    try {
      const colors = await paletteFromImage(file, n)
      if (colors.length) loadColors(colors, `Picked ${colors.length} colours from ${file.name}`)
    } catch {
      setToast('Could not read that image.')
    }
  }

  // Keyboard shortcuts read the latest state through a ref.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {})
  onKey.current = (e) => {
    const t = e.target as HTMLElement
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)) return
    const k = e.key.toLowerCase()
    if (menu === 'custom') { if (k === 'escape') setMenu(null); return }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) pal.redo(); else pal.undo(); return }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); pal.redo(); return }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Space') { if (t.tagName === 'BUTTON') return; e.preventDefault(); shuffle() }
    else if (k === 'arrowright') setSelected((s) => Math.min(n - 1, s + 1))
    else if (k === 'arrowleft') setSelected((s) => Math.max(0, s - 1))
    else if (k === 'l') setSwatches((all) => all.map((x, i) => (i === sel ? { ...x, locked: !x.locked } : x)))
    else if (k === 'c') copy(hexes[sel])
    else if (k === '+' || k === '=') setCount(n + 1)
    else if (k === '-') setCount(n - 1)
    else if (k === 'h') setHarmony(HARMONIES[(HARMONIES.findIndex((h) => h.id === pal.harmony) + 1) % HARMONIES.length].id)
    else if (k === 'b') { const v = VISIONS[(VISIONS.findIndex((x) => x.id === vision) + 1) % VISIONS.length]; setVision(v.id); setToast(`Seeing as: ${v.label}`) }
    else if (k === 's') save()
    else if (/^[1-5]$/.test(k)) setView(VIEWS[+k - 1][0])
    else if (k === '?') setMenu((m) => (m === 'keys' ? null : 'keys'))
    else if (k === 'escape') setMenu(null)
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKey.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  // Drop an image anywhere to pull a palette out of it.
  useEffect(() => {
    let depth = 0
    const enter = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) { depth++; setDropping(true) } }
    const leave = () => { depth = Math.max(0, depth - 1); if (!depth) setDropping(false) }
    const over = (e: DragEvent) => e.preventDefault()
    const drop = (e: DragEvent) => {
      e.preventDefault()
      depth = 0
      setDropping(false)
      const f = e.dataTransfer?.files[0]
      if (f) void fromImage(f)
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragleave', leave)
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragleave', leave); window.removeEventListener('dragover', over); window.removeEventListener('drop', drop) }
  })

  const shown = hexes.map((h) => simulate(h, vision))
  const accent = shown[sel]

  return (
    <div className={`app view-${view}`} style={{ '--sel': accent, '--sel-ink': readableOn(accent) } as React.CSSProperties}>
      {view !== 'palette' && view !== 'gradient' && <MeshGradient colors={shown} options={{ speed: 0.4, grain: 0.02 }} className="ambient" />}

      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden>{shown.slice(0, 4).map((h, i) => <i key={i} style={{ background: h }} />)}</span>
          <h1>Palette<em>Lab</em></h1>
        </div>
        <nav className="views" role="tablist" aria-label="View">
          {VIEWS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)}>{label}</button>
          ))}
        </nav>
        <div className="tools">
          <button className="icon-btn" onClick={pal.undo} disabled={!pal.canUndo} title="Undo (Ctrl Z)" aria-label="Undo"><IUndo /></button>
          <button className="icon-btn" onClick={pal.redo} disabled={!pal.canRedo} title="Redo (Ctrl Shift Z)" aria-label="Redo"><IRedo /></button>
          <span className="sep" />
          <button className={`icon-btn${saved ? ' on' : ''}`} onClick={save} title={saved ? 'Remove from library (S)' : 'Save to library (S)'} aria-pressed={saved} aria-label="Save"><IHeart on={saved} /></button>
          <button className={`icon-btn lib-btn${menu === 'library' ? ' active' : ''}`} onClick={() => setMenu(menu === 'library' ? null : 'library')} title="Library" aria-label="Library" aria-expanded={menu === 'library'}>
            <ILibrary />{lib.items.length > 0 && <span className="lib-count">{lib.items.length}</span>}
          </button>
          <button className="icon-btn" onClick={() => copy(location.href, 'Share link copied')} title="Copy share link" aria-label="Copy share link"><ILink /></button>
          <button className={`icon-btn hide-sm${menu === 'keys' ? ' active' : ''}`} onClick={() => setMenu(menu === 'keys' ? null : 'keys')} title="Shortcuts (?)" aria-label="Keyboard shortcuts"><IKeys /></button>
          <AnimatePresence>
            {menu === 'keys' && (
              <motion.div className="pop keys" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                {KEYS.map(([k, d]) => <div key={k}><kbd>{k}</kbd><span>{d}</span></div>)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <main className="stage">
        <AnimatePresence mode="wait">
          <motion.div key={view} className="stage-inner" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {view === 'palette' && (
              <PaletteView swatches={pal.swatches} vision={vision} selected={sel} onSelect={setSelected} onCommit={setSwatches} onLive={liveSwatches} onMark={pal.mark} onCopy={copy} roles={roles} onRole={(role, id) => { setRole(role, id); if (id) setToast('Role set. Open Preview to see it.') }} />
            )}
            {view === 'wheel' && <WheelView swatches={pal.swatches} vision={vision} selected={sel} onSelect={setSelected} onLive={liveSwatches} onMark={pal.mark} />}
            {view === 'preview' && <PreviewView swatches={pal.swatches} vision={vision} roles={roles} onRoles={setRoles} />}
            {view === 'gradient' && <GradientView swatches={pal.swatches} vision={vision} onCopy={copy} onToast={setToast} />}
            {view === 'export' && <ExportView swatches={pal.swatches} onCopy={copy} onToast={setToast} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="dock">
        <label className="base" title="Starting colour">
          <input type="color" value={pal.base} onChange={(e) => setBase(e.target.value)} aria-label="Pick starting colour" />
          <input
            className="mono"
            value={baseDraft}
            onChange={(e) => { setBaseDraft(e.target.value); if (isHex(e.target.value)) setBase(normalizeHex(e.target.value)) }}
            aria-invalid={!isHex(baseDraft)}
            aria-label="Starting colour hex"
            spellCheck={false}
          />
        </label>

        <div className="harmonies" role="radiogroup" aria-label="Harmony">
          {HARMONIES.map((h) => (
            <button key={h.id} role="radio" aria-checked={pal.harmony === h.id} onClick={() => setHarmony(h.id)}>{h.label}</button>
          ))}
        </div>

        <div className="count" aria-label="Number of colours">
          <button onClick={() => setCount(n - 1)} disabled={n <= 2} aria-label="Fewer colours">−</button>
          <span><b>{n}</b><span className="count-word"> colours</span></span>
          <button onClick={() => setCount(n + 1)} disabled={n >= 8} aria-label="More colours">+</button>
        </div>

        {view !== 'palette' && (
          <div className="mini" aria-label="Palette">
            {pal.swatches.map((s, i) => (
              <button key={s.id} className={i === sel ? 'sel' : ''} style={{ background: shown[i] }} onClick={() => setSelected(i)} aria-label={`Select ${s.hex}`} />
            ))}
          </div>
        )}

        <div className="dock-right">
          <div className="pop-wrap">
            <button className={`dock-btn${vision !== 'normal' ? ' on' : ''}`} onClick={() => setMenu(menu === 'vision' ? null : 'vision')} aria-expanded={menu === 'vision'} title="Colour vision (B)">
              <IEye /><span>{vision === 'normal' ? 'Vision' : VISIONS.find((v) => v.id === vision)!.label}</span>
            </button>
            <AnimatePresence>
              {menu === 'vision' && (
                <motion.div className="pop up vision" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} role="radiogroup" aria-label="Colour vision">
                  {VISIONS.map((v) => (
                    <button key={v.id} role="radio" aria-checked={vision === v.id} onClick={() => { setVision(v.id); setMenu(null) }}>
                      <span className="v-strip">{hexes.map((h, i) => <i key={i} style={{ background: simulate(h, v.id) }} />)}</span>
                      <span><b>{v.label}</b><small>{v.note}</small></span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button className="dock-btn" onClick={() => setMenu('custom')} title="Make your own palette from colour codes">
            <IPalette /><span>Your own</span>
          </button>
          <button className="dock-btn" onClick={() => fileInput.current?.click()} title="Pick colours from an image (or drop one anywhere)">
            <IImage /><span>From image</span>
          </button>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromImage(f); e.target.value = '' }} />
          <motion.button className="shuffle" onClick={shuffle} whileTap={{ scale: 0.95 }} title="Shuffle (Space)">
            <IShuffle /><span>Shuffle</span><kbd>Space</kbd>
          </motion.button>
        </div>
      </footer>

      <AnimatePresence>
        {menu === 'library' && (
          <>
            <motion.div className="scrim" onClick={() => setMenu(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.aside className="drawer" initial={{ x: '105%' }} animate={{ x: 0 }} exit={{ x: '105%' }} transition={{ type: 'spring', bounce: 0, duration: 0.4 }} aria-label="Library">
              <header>
                <h2>Library</h2>
                <button className="icon-btn" onClick={() => setMenu(null)} aria-label="Close"><IX /></button>
              </header>
              <button className="btn primary lib-new" onClick={() => setMenu('custom')}><IPalette />Make your own palette</button>
              {lib.items.length === 0 ? (
                <div className="empty"><IHeart size={22} /><p>Palettes you save with the heart, or with <kbd>S</kbd>, show up here. They stay in this browser.</p></div>
              ) : (
                <ul className="lib">
                  {lib.items.map((x) => (
                    <li key={x.id}>
                      <button className="lib-strip" onClick={() => { loadColors(x.colors, 'Palette loaded'); setMenu(null) }} aria-label={`Load ${x.colors.join(', ')}`}>
                        {x.colors.map((h, i) => <i key={i} style={{ background: h }} />)}
                      </button>
                      <div className="lib-meta">
                        <span>{x.colors.length} colours · {new Date(x.at).toLocaleDateString()}</span>
                        <button onClick={() => lib.setItems((it) => it.filter((y) => y.id !== x.id))} aria-label="Delete">Delete</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {menu === 'custom' && (
          <CustomPalette
            current={hexes}
            onClose={() => setMenu(null)}
            onApply={(colors, keep) => {
              loadColors(colors, `Using your ${colors.length} colours`)
              if (keep && !lib.items.some((x) => x.colors.join() === colors.join())) {
                lib.setItems((it) => [{ id: uid(), name: 'My palette', colors, at: Date.now() }, ...it])
              }
              setMenu(null)
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {dropping && (
          <motion.div className="dropzone" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <IImage size={40} />
            <strong>Drop an image</strong>
            <span>Its {n} main colours become your palette.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" role="status" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }}>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
