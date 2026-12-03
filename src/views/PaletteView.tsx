import { useEffect, useState } from 'react'
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react'
import { colorName, describe, isHex, lch, mixHex, normalizeHex, oklchHex, readableOn, rgbText, shades, simulate, uid, type Swatch, type Vision } from '../color'
import { ICopy, IGrip, ILock, IPlus, IShades, ISliders, ITag, ITrash, IUnlock, IX } from '../ui/icons'
import { ROLES, type Role, type RoleMap } from '../roles'

interface Props {
  swatches: Swatch[]
  vision: Vision
  selected: number
  onSelect: (i: number) => void
  onCommit: (fn: (s: Swatch[]) => Swatch[]) => void
  onLive: (fn: (s: Swatch[]) => Swatch[]) => void
  onMark: () => void
  onCopy: (text: string) => void
  roles: RoleMap
  /** Assign this colour to a role, or clear the role when `id` is null. */
  onRole: (role: Role, id: string | null) => void
}

function useVertical() {
  const q = '(max-width: 760px)'
  const [v, setV] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setV(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return v
}

function Slider({ label, value, min, max, step, track, fmt, onStart, onChange }: {
  label: string; value: number; min: number; max: number; step: number; track: string; fmt: (v: number) => string
  onStart: () => void; onChange: (v: number) => void
}) {
  return (
    <label className="ed-slider">
      <span className="ed-row"><span>{label}</span><output>{fmt(value)}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} style={{ '--track': track } as React.CSSProperties} onPointerDown={onStart} onKeyDown={onStart} onChange={(e) => onChange(+e.target.value)} />
    </label>
  )
}

function Editor({ s, onMark, onLive, onClose }: { s: Swatch; onMark: () => void; onLive: (hex: string) => void; onClose: () => void }) {
  const c = lch(s.hex)
  const [draft, setDraft] = useState(s.hex)
  useEffect(() => setDraft(s.hex), [s.hex])
  const stops = (f: (t: number) => string) => `linear-gradient(90deg, ${Array.from({ length: 9 }, (_, i) => f(i / 8)).join(', ')})`
  return (
    <motion.div
      className="editor"
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="ed-head">
        <span className="ed-chip" style={{ background: s.hex }} />
        <input
          className="ed-hex"
          value={draft}
          spellCheck={false}
          aria-label="Hex value"
          aria-invalid={!isHex(draft)}
          onFocus={onMark}
          onChange={(e) => { setDraft(e.target.value); if (isHex(e.target.value)) onLive(normalizeHex(e.target.value)) }}
        />
        <button className="ed-close" onClick={onClose} aria-label="Close editor"><IX size={14} /></button>
      </div>
      <Slider label="Lightness" value={c.l} min={0.05} max={0.99} step={0.005} fmt={(v) => `${Math.round(v * 100)}%`}
        track={stops((t) => oklchHex(0.05 + t * 0.94, c.c, c.h))} onStart={onMark} onChange={(v) => onLive(oklchHex(v, c.c, c.h))} />
      <Slider label="Chroma" value={c.c} min={0} max={0.37} step={0.002} fmt={(v) => v.toFixed(3)}
        track={stops((t) => oklchHex(c.l, t * 0.37, c.h))} onStart={onMark} onChange={(v) => onLive(oklchHex(c.l, v, c.h))} />
      <Slider label="Hue" value={c.h} min={0} max={360} step={1} fmt={(v) => `${Math.round(v)}°`}
        track={stops((t) => oklchHex(c.l, Math.max(0.1, c.c), t * 360))} onStart={onMark} onChange={(v) => onLive(oklchHex(c.l, c.c, v))} />
      <p className="ed-note">Chroma clips to what a normal screen can show.</p>
    </motion.div>
  )
}

function Column({ s, i, n, vertical, p }: { s: Swatch; i: number; n: number; vertical: boolean; p: Props }) {
  const drag = useDragControls()
  const [panel, setPanel] = useState<null | 'edit' | 'shades' | 'roles'>(null)
  const shown = simulate(s.hex, p.vision)
  const fg = readableOn(shown)
  const selected = p.selected === i
  const update = (hex: string) => p.onLive((all) => all.map((x) => (x.id === s.id ? { ...x, hex } : x)))

  return (
    <Reorder.Item
      value={s}
      dragListener={false}
      dragControls={drag}
      className={`col${selected ? ' sel' : ''}${s.locked ? ' locked' : ''}`}
      style={{ color: fg, '--fg': fg, '--bgc': shown } as React.CSSProperties}
      onClick={() => p.onSelect(i)}
      initial={{ opacity: 0, flexGrow: 0 }}
      animate={{ opacity: 1, flexGrow: panel ? 1.6 : 1 }}
      exit={{ opacity: 0, flexGrow: 0 }}
      transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <motion.div className="col-fill" animate={{ backgroundColor: shown }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }} />

      <div className="col-tools">
        <button className="tool grip" onPointerDown={(e) => { e.preventDefault(); p.onMark(); drag.start(e) }} aria-label="Drag to reorder" title="Drag to reorder"><IGrip /></button>
        <button className="tool" aria-pressed={s.locked} onClick={(e) => { e.stopPropagation(); p.onCommit((all) => all.map((x) => (x.id === s.id ? { ...x, locked: !x.locked } : x))) }} title={s.locked ? 'Unlock (L)' : 'Lock (L)'} aria-label={s.locked ? 'Unlock' : 'Lock'}>
          {s.locked ? <ILock /> : <IUnlock />}
        </button>
        <button className="tool" aria-pressed={panel === 'edit'} onClick={(e) => { e.stopPropagation(); p.onSelect(i); setPanel(panel === 'edit' ? null : 'edit') }} title="Adjust" aria-label="Adjust colour"><ISliders /></button>
        <button className="tool" aria-pressed={panel === 'shades'} onClick={(e) => { e.stopPropagation(); p.onSelect(i); setPanel(panel === 'shades' ? null : 'shades') }} title="Shades" aria-label="Show shades"><IShades /></button>
        <button className="tool" aria-pressed={panel === 'roles'} onClick={(e) => { e.stopPropagation(); p.onSelect(i); setPanel(panel === 'roles' ? null : 'roles') }} title="Use as text, button, background…" aria-label="Use this colour as"><ITag /></button>
        <button className="tool" onClick={(e) => { e.stopPropagation(); p.onCopy(s.hex) }} title="Copy hex" aria-label="Copy hex"><ICopy /></button>
        {n > 2 && (
          <button className="tool" onClick={(e) => { e.stopPropagation(); p.onCommit((all) => all.filter((x) => x.id !== s.id)) }} title="Remove" aria-label="Remove colour"><ITrash /></button>
        )}
      </div>

      <AnimatePresence>
        {panel === 'shades' && (
          <motion.ol className="shade-stack" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => e.stopPropagation()}>
            {shades(s.hex).map((sh) => {
              const v = simulate(sh.hex, p.vision)
              return (
                <li key={sh.stop} style={{ background: v, color: readableOn(v) }}>
                  <button className="sh-copy" onClick={() => p.onCopy(sh.hex)} title="Copy">
                    <b>{sh.stop}</b><span>{sh.hex}</span>
                  </button>
                  <button className="sh-use" onClick={() => { p.onCommit((all) => all.map((x) => (x.id === s.id ? { ...x, hex: sh.hex } : x))); setPanel(null) }}>Use</button>
                </li>
              )
            })}
          </motion.ol>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {panel === 'roles' && (
          <motion.div className="editor use-as" initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }} transition={{ duration: 0.18 }} onClick={(e) => e.stopPropagation()}>
            <div className="ed-head">
              <span className="ed-chip" style={{ background: s.hex }} />
              <strong className="ua-title">Use this colour for</strong>
              <button className="ed-close" onClick={() => setPanel(null)} aria-label="Close"><IX size={14} /></button>
            </div>
            <div className="ua-list">
              {ROLES.map((r) => {
                const on = p.roles[r.id]?.id === s.id
                return (
                  <button key={r.id} className={`ua-item${on ? ' on' : ''}`} role="checkbox" aria-checked={on} onClick={() => p.onRole(r.id, on ? null : s.id)}>
                    <i aria-hidden />
                    <span><b>{r.label}</b><small>{r.hint}</small></span>
                  </button>
                )
              })}
            </div>
            <p className="ed-note">See and fine-tune it in Preview.</p>
          </motion.div>
        )}
        {panel === 'edit' && <Editor s={s} onMark={p.onMark} onLive={update} onClose={() => setPanel(null)} />}
      </AnimatePresence>

      <div className="col-label">
        <button className="hex" onClick={(e) => { e.stopPropagation(); p.onCopy(s.hex) }} title="Copy hex">
          {s.hex.slice(1).toUpperCase()}
        </button>
        <span className="name">{colorName(s.hex)}{s.locked && <ILock size={12} />}</span>
        {ROLES.some((r) => p.roles[r.id]?.id === s.id) && (
          <span className="role-tags">{ROLES.filter((r) => p.roles[r.id]?.id === s.id).map((r) => <em key={r.id}>{r.label}</em>)}</span>
        )}
        <span className="vals">
          <span title="OKLCH lightness, chroma, hue">{describe(s.hex)}</span>
          <span title="RGB">{rgbText(s.hex)}</span>
        </span>
      </div>

      {i < n - 1 && n < 8 && !vertical && (
        <button
          className="insert"
          onClick={(e) => {
            e.stopPropagation()
            p.onCommit((all) => {
              const idx = all.findIndex((x) => x.id === s.id)
              const next = all.slice()
              next.splice(idx + 1, 0, { id: uid(), hex: mixHex(all[idx].hex, all[idx + 1].hex), locked: false })
              return next
            })
          }}
          title="Insert a colour between these two"
          aria-label="Insert colour"
        >
          <IPlus size={14} />
        </button>
      )}
    </Reorder.Item>
  )
}

export function PaletteView(p: Props) {
  const vertical = useVertical()
  return (
    <Reorder.Group
      axis={vertical ? 'y' : 'x'}
      values={p.swatches}
      onReorder={(next) => p.onLive(() => next)}
      className="columns"
    >
      <AnimatePresence initial={false}>
        {p.swatches.map((s, i) => <Column key={s.id} s={s} i={i} n={p.swatches.length} vertical={vertical} p={p} />)}
      </AnimatePresence>
    </Reorder.Group>
  )
}
