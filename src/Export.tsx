import { useState } from 'react'
import { shades, type Swatch } from './color'

type Format = 'css' | 'tailwind' | 'json'

const NAMES = ['primary', 'secondary', 'accent', 'muted', 'ink']

function build(format: Format, swatches: Swatch[]) {
  if (format === 'css') {
    const lines = swatches.flatMap((s, i) => [
      `  --${NAMES[i]}: ${s.hex};`,
      ...shades(s.hex).map((sh) => `  --${NAMES[i]}-${sh.stop}: ${sh.hex};`),
    ])
    return `:root {\n${lines.join('\n')}\n}`
  }
  if (format === 'tailwind') {
    const body = swatches
      .map((s, i) => {
        const scale = shades(s.hex).map((sh) => `        ${sh.stop}: '${sh.hex}',`).join('\n')
        return `      ${NAMES[i]}: {\n        DEFAULT: '${s.hex}',\n${scale}\n      },`
      })
      .join('\n')
    return `// tailwind.config.js\nexport default {\n  theme: {\n    extend: {\n      colors: {\n${body}\n      },\n    },\n  },\n}`
  }
  return JSON.stringify(Object.fromEntries(swatches.map((s, i) => [NAMES[i], s.hex])), null, 2)
}

export function Export({ swatches, onCopied }: { swatches: Swatch[]; onCopied: (msg: string) => void }) {
  const [format, setFormat] = useState<Format>('css')
  const code = build(format, swatches)

  return (
    <section className="panel export" aria-labelledby="export-title">
      <div className="panel-head">
        <h2 id="export-title">Use it in code</h2>
        <div className="seg" role="tablist" aria-label="Export format">
          {(['css', 'tailwind', 'json'] as Format[]).map((f) => (
            <button key={f} role="tab" aria-selected={f === format} onClick={() => setFormat(f)}>
              {f === 'css' ? 'CSS variables' : f === 'tailwind' ? 'Tailwind' : 'JSON'}
            </button>
          ))}
        </div>
      </div>
      <pre tabIndex={0}>
        <code>{code}</code>
      </pre>
      <button
        className="btn"
        onClick={() => {
          navigator.clipboard.writeText(code).then(
            () => onCopied('Code copied'),
            () => onCopied('Copy failed. Select the code and copy it manually.'),
          )
        }}
      >
        Copy code
      </button>
    </section>
  )
}
