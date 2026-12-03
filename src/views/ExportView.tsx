import { useState } from 'react'
import { colorName, readableOn, shades, type Swatch } from '../color'
import { ICopy, IDownload } from '../ui/icons'

type Format = 'css' | 'scss' | 'tw4' | 'tw3' | 'json' | 'svg'

const FORMATS: { id: Format; label: string; ext: string }[] = [
  { id: 'css', label: 'CSS variables', ext: 'css' },
  { id: 'scss', label: 'SCSS', ext: 'scss' },
  { id: 'tw4', label: 'Tailwind v4', ext: 'css' },
  { id: 'tw3', label: 'Tailwind v3', ext: 'js' },
  { id: 'json', label: 'JSON', ext: 'json' },
  { id: 'svg', label: 'SVG', ext: 'svg' },
]

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function names(swatches: Swatch[], style: 'named' | 'numbered') {
  const used = new Map<string, number>()
  return swatches.map((s, i) => {
    if (style === 'numbered') return `color-${i + 1}`
    const base = slug(colorName(s.hex))
    const n = (used.get(base) ?? 0) + 1
    used.set(base, n)
    return n > 1 ? `${base}-${n}` : base
  })
}

function build(f: Format, sw: Swatch[], nm: string[], withShades: boolean) {
  const scale = (s: Swatch) => (withShades ? shades(s.hex) : [])
  switch (f) {
    case 'css':
      return `:root {\n${sw.flatMap((s, i) => [`  --${nm[i]}: ${s.hex};`, ...scale(s).map((x) => `  --${nm[i]}-${x.stop}: ${x.hex};`)]).join('\n')}\n}\n`
    case 'scss':
      return sw.flatMap((s, i) => [`$${nm[i]}: ${s.hex};`, ...scale(s).map((x) => `$${nm[i]}-${x.stop}: ${x.hex};`)]).join('\n') + '\n'
    case 'tw4':
      return `@import "tailwindcss";\n\n@theme {\n${sw.flatMap((s, i) => [`  --color-${nm[i]}: ${s.hex};`, ...scale(s).map((x) => `  --color-${nm[i]}-${x.stop}: ${x.hex};`)]).join('\n')}\n}\n`
    case 'tw3': {
      const body = sw.map((s, i) => {
        if (!withShades) return `        '${nm[i]}': '${s.hex}',`
        return `        '${nm[i]}': {\n          DEFAULT: '${s.hex}',\n${scale(s).map((x) => `          ${x.stop}: '${x.hex}',`).join('\n')}\n        },`
      }).join('\n')
      return `// tailwind.config.js\nexport default {\n  theme: {\n    extend: {\n      colors: {\n${body}\n      },\n    },\n  },\n}\n`
    }
    case 'json':
      return JSON.stringify(Object.fromEntries(sw.map((s, i) => [nm[i], withShades ? { DEFAULT: s.hex, ...Object.fromEntries(scale(s).map((x) => [x.stop, x.hex])) } : s.hex])), null, 2) + '\n'
    case 'svg': {
      const w = 120
      const rects = sw.map((s, i) => `  <rect x="${i * w}" width="${w}" height="160" fill="${s.hex}"/>\n  <text x="${i * w + 12}" y="146" font-family="monospace" font-size="13" fill="${readableOn(s.hex)}">${s.hex}</text>`).join('\n')
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${sw.length * w}" height="160" viewBox="0 0 ${sw.length * w} 160">\n${rects}\n</svg>\n`
    }
  }
}

export function ExportView({ swatches, onCopy, onToast }: { swatches: Swatch[]; onCopy: (t: string, label?: string) => void; onToast: (t: string) => void }) {
  const [format, setFormat] = useState<Format>('css')
  const [style, setStyle] = useState<'named' | 'numbered'>('named')
  const [withShades, setWithShades] = useState(true)
  const nm = names(swatches, style)
  const code = build(format, swatches, nm, withShades && format !== 'svg')
  const meta = FORMATS.find((f) => f.id === format)!

  const download = () => {
    const blob = new Blob([code], { type: format === 'svg' ? 'image/svg+xml' : 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `palette.${meta.ext}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    onToast(`Saved palette.${meta.ext}`)
  }

  return (
    <div className="export-view">
      <aside className="ex-side card">
        <h2>Use it in code</h2>
        <div className="gv-label">Format</div>
        <div className="ex-formats">
          {FORMATS.map((f) => <button key={f.id} className="chip" aria-pressed={f.id === format} onClick={() => setFormat(f.id)}>{f.label}</button>)}
        </div>
        <div className="gv-label">Names</div>
        <div className="seg">
          <button aria-pressed={style === 'named'} onClick={() => setStyle('named')}>Colour names</button>
          <button aria-pressed={style === 'numbered'} onClick={() => setStyle('numbered')}>Numbered</button>
        </div>
        <button className="toggle" role="switch" aria-checked={withShades && format !== 'svg'} onClick={() => setWithShades(!withShades)} disabled={format === 'svg'}>
          <span><strong>Include shade scales</strong><small>50 to 950 for every colour</small></span><i aria-hidden />
        </button>
        <ul className="ex-list">
          {swatches.map((s, i) => (
            <li key={s.id}>
              <span style={{ background: s.hex }} />
              <code>{nm[i]}</code>
              <code className="muted">{s.hex}</code>
            </li>
          ))}
        </ul>
      </aside>
      <section className="ex-code card">
        <header>
          <span className="muted">palette.{meta.ext} · {code.split('\n').length - 1} lines</span>
          <div className="ex-actions">
            <button className="btn" onClick={download}><IDownload />Download</button>
            <button className="btn primary" onClick={() => onCopy(code, 'Code copied')}><ICopy />Copy</button>
          </div>
        </header>
        <pre tabIndex={0}><code>{code}</code></pre>
      </section>
    </div>
  )
}
