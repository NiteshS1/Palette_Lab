import { useEffect, useRef, useState } from 'react'
import { colorName, lch, oklchHex, oklchToRgb255, readableOn, simulate, type Swatch, type Vision } from '../color'

const RES = 380

interface Props {
  swatches: Swatch[]
  vision: Vision
  selected: number
  onSelect: (i: number) => void
  onLive: (fn: (s: Swatch[]) => Swatch[]) => void
  onMark: () => void
}

/** Hue and chroma wheel at one lightness. Points outside sRGB are left dark. */
function drawWheel(cv: HTMLCanvasElement, l: number, CMAX: number) {
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(RES, RES)
  const d = img.data
  const R = RES / 2
  for (let y = 0; y < RES; y++) {
    for (let x = 0; x < RES; x++) {
      const dx = x - R + 0.5, dy = R - y - 0.5
      const r = Math.hypot(dx, dy)
      const o = (y * RES + x) * 4
      if (r > R) continue
      const c = (r / R) * CMAX
      const h = (Math.atan2(dy, dx) * 180) / Math.PI
      const rgb = oklchToRgb255(l, c, h)
      if (rgb) {
        d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255
      } else {
        // Out of gamut: faint hatching so the edge of what screens can show is visible.
        const hatch = ((x + y) >> 2) & 1
        d[o] = d[o + 1] = d[o + 2] = hatch ? 30 : 22; d[o + 3] = 255
      }
    }
  }
  ctx.putImageData(img, 0, 0)
}

export function WheelView({ swatches, vision, selected, onSelect, onLive, onMark }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const bars = useRef<HTMLDivElement>(null)
  const sel = swatches[Math.min(selected, swatches.length - 1)]
  const selL = lch(sel.hex).l
  const [rot, setRot] = useState(0)
  const rotBase = useRef<Swatch[] | null>(null)

  // Scale the wheel to the widest chroma a screen can show at this lightness,
  // so the colourful part fills the circle instead of a small patch.
  const gamutMax = (() => {
    let m = 0
    for (let h = 0; h < 360; h += 6) {
      let lo = 0, hi = 0.4
      for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (oklchToRgb255(selL, mid, h)) lo = mid; else hi = mid }
      m = Math.max(m, lo)
    }
    return m
  })()
  const CMAX = Math.max(0.05, gamutMax, ...swatches.map((s) => lch(s.hex).c)) * 1.04

  useEffect(() => {
    const id = requestAnimationFrame(() => canvas.current && drawWheel(canvas.current, selL, CMAX))
    return () => cancelAnimationFrame(id)
  }, [selL, CMAX])

  const setAt = (i: number, hex: string) => onLive((all) => all.map((x, j) => (j === i ? { ...x, hex } : x)))

  const dragDot = (i: number) => (e: React.PointerEvent) => {
    e.preventDefault()
    onMark()
    onSelect(i)
    const el = wrap.current!
    const { l } = lch(swatches[i].hex)
    const move = (ev: PointerEvent) => {
      const b = el.getBoundingClientRect()
      const dx = ev.clientX - (b.left + b.width / 2)
      const dy = b.top + b.height / 2 - ev.clientY
      const c = Math.min(1, Math.hypot(dx, dy) / (b.width / 2)) * CMAX
      const h = (Math.atan2(dy, dx) * 180) / Math.PI
      setAt(i, oklchHex(l, c, h))
    }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const dragBar = (i: number) => (e: React.PointerEvent) => {
    e.preventDefault()
    onMark()
    onSelect(i)
    const { c, h } = lch(swatches[i].hex)
    const move = (ev: PointerEvent) => {
      const b = bars.current!.getBoundingClientRect()
      const l = Math.min(0.99, Math.max(0.05, 1 - (ev.clientY - b.top) / b.height))
      setAt(i, oklchHex(l, c, h))
    }
    move(e.nativeEvent)
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div className="wheel-view">
      <div className="wheel-stage">
        <div className="wheel" ref={wrap}>
          <canvas ref={canvas} width={RES} height={RES} />
          <svg viewBox="-1 -1 2 2" className="wheel-lines" aria-hidden>
            <circle r="0.5" className="ring" />
            <circle r="1" className="ring" />
            <polygon
              points={swatches.map((s) => { const { c, h } = lch(s.hex); const r = c / CMAX; return `${Math.cos((h * Math.PI) / 180) * r},${-Math.sin((h * Math.PI) / 180) * r}` }).join(' ')}
              className="shape"
            />
          </svg>
          {swatches.map((s, i) => {
            const { c, h } = lch(s.hex)
            const r = Math.min(1, c / CMAX)
            const x = 50 + Math.cos((h * Math.PI) / 180) * r * 50
            const y = 50 - Math.sin((h * Math.PI) / 180) * r * 50
            const shown = simulate(s.hex, vision)
            return (
              <button
                key={s.id}
                className={`dot${i === selected ? ' sel' : ''}`}
                style={{ left: `${x}%`, top: `${y}%`, background: shown, color: readableOn(shown) }}
                onPointerDown={dragDot(i)}
                aria-label={`${s.hex}, drag to change hue and chroma`}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
        <p className="wheel-cap">
          Showing every hue and chroma at <b>{Math.round(selL * 100)}% lightness</b>, the lightness of colour {selected + 1}. Hatched areas can't be shown on a normal screen.
        </p>
      </div>

      <aside className="wheel-side">
        <div className="card">
          <h3>Lightness</h3>
          <p className="muted">Drag a bar up or down. A good palette spreads from light to dark.</p>
          <div className="lbars" ref={bars}>
            {[25, 50, 75].map((g) => <i key={g} className="lgrid" style={{ bottom: `${g}%` }} />)}
            {swatches.map((s, i) => {
              const shown = simulate(s.hex, vision)
              return (
                <button key={s.id} className={`lbar${i === selected ? ' sel' : ''}`} onPointerDown={dragBar(i)} aria-label={`Lightness of ${s.hex}`}>
                  <span style={{ height: `${lch(s.hex).l * 100}%`, background: shown }}>
                    <em style={{ color: readableOn(shown) }}>{Math.round(lch(s.hex).l * 100)}</em>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="card">
          <h3>Rotate every hue</h3>
          <p className="muted">Turns the whole palette around the wheel. Locked colours stay put.</p>
          <input
            type="range"
            className="rot"
            min={-180}
            max={180}
            value={rot}
            onPointerDown={() => { onMark(); rotBase.current = swatches }}
            onKeyDown={() => { if (!rotBase.current) { onMark(); rotBase.current = swatches } }}
            onChange={(e) => {
              const d = +e.target.value
              setRot(d)
              const base = rotBase.current ?? swatches
              onLive(() => base.map((s) => { if (s.locked) return s; const c = lch(s.hex); return { ...s, hex: oklchHex(c.l, c.c, c.h + d) } }))
            }}
            onPointerUp={() => { rotBase.current = null; setRot(0) }}
            onBlur={() => { rotBase.current = null; setRot(0) }}
            aria-label="Rotate hues"
          />
          <div className="rot-scale"><span>−180°</span><span>0</span><span>+180°</span></div>
        </div>

        <div className="card sel-card" style={{ background: simulate(sel.hex, vision), color: readableOn(simulate(sel.hex, vision)) }}>
          <span className="sc-k">Colour {selected + 1}</span>
          <strong>{sel.hex.toUpperCase()}</strong>
          <span>{colorName(sel.hex)}</span>
        </div>
      </aside>
    </div>
  )
}
