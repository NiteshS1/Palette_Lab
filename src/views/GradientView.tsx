import { useRef, useState } from 'react'
import { MeshGradient, type MeshHandle, type MeshOptions } from '../MeshGradient'
import { simulate, type Swatch, type Vision } from '../color'
import { ICopy, IDownload } from '../ui/icons'

const STYLES: { id: string; label: string; o: MeshOptions }[] = [
  { id: 'silk', label: 'Silk', o: { speed: 0.6, warp: 0.18, grain: 0.02, soft: 2.6 } },
  { id: 'paint', label: 'Paint', o: { speed: 1, warp: 0.5, grain: 0.04, soft: 3.4 } },
  { id: 'blobs', label: 'Blobs', o: { speed: 0.8, warp: 0.08, grain: 0.03, soft: 7 } },
  { id: 'film', label: 'Film', o: { speed: 0.4, warp: 0.3, grain: 0.12, soft: 2.4 } },
]

const SIZES: [string, number, number][] = [['Desktop 1920×1080', 1920, 1080], ['Phone 1170×2532', 1170, 2532], ['Square 2048', 2048, 2048]]

export function GradientView({ swatches, vision, onCopy, onToast }: { swatches: Swatch[]; vision: Vision; onCopy: (t: string, label?: string) => void; onToast: (t: string) => void }) {
  const mesh = useRef<MeshHandle>(null)
  const [style, setStyle] = useState(STYLES[1])
  const [speed, setSpeed] = useState(1)
  const hexes = swatches.map((s) => simulate(s.hex, vision))
  const css = `background: linear-gradient(135deg, ${swatches.map((s) => s.hex).join(', ')});`

  const download = (w: number, h: number) => {
    const url = mesh.current?.snapshot(w, h)
    if (!url) return onToast('Could not render the image.')
    const a = document.createElement('a')
    a.href = url
    a.download = `palette-${swatches.map((s) => s.hex.slice(1)).join('-')}-${w}x${h}.png`
    a.click()
    onToast(`Saved a ${w}×${h} PNG`)
  }

  return (
    <div className="gradient-view">
      <MeshGradient ref={mesh} colors={hexes} options={{ ...style.o, speed: style.o.speed * speed }} className="poster" />
      <div className="gv-panel">
        <h2>Gradient poster</h2>
        <p className="muted">A live mesh of your palette. Save it as a wallpaper or use the CSS fallback.</p>
        <div className="gv-label">Style</div>
        <div className="seg four">
          {STYLES.map((s) => <button key={s.id} aria-pressed={style.id === s.id} onClick={() => setStyle(s)}>{s.label}</button>)}
        </div>
        <label className="gv-label row">Motion <input type="range" min={0} max={3} step={0.05} value={speed} onChange={(e) => setSpeed(+e.target.value)} /></label>
        <div className="gv-label">Download</div>
        <div className="gv-dl">
          {SIZES.map(([l, w, h]) => <button key={l} className="btn" onClick={() => download(w, h)}><IDownload />{l}</button>)}
        </div>
        <div className="gv-label">CSS fallback</div>
        <button className="code-line" onClick={() => onCopy(css, 'CSS copied')}><code>{css}</code><ICopy /></button>
      </div>
    </div>
  )
}
