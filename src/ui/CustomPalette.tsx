import { useState } from 'react'
import { motion } from 'motion/react'
import { isHex, normalizeHex, readableOn } from '../color'
import { IPlus, IX } from './icons'

/** Finds colour codes in any text: "#ff8800", "ff8800", "#f80", Coolors links, CSS. */
function parse(text: string) {
  const out: string[] = []
  const re = /#([0-9a-f]{6}|[0-9a-f]{3})\b|\b([0-9a-f]{6})\b/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const hex = normalizeHex(m[1] ?? m[2])
    if (!out.includes(hex)) out.push(hex)
  }
  return out
}

interface Props {
  current: string[]
  onApply: (colors: string[], save: boolean) => void
  onClose: () => void
}

export function CustomPalette({ current, onApply, onClose }: Props) {
  const [colors, setColors] = useState<string[]>(current)
  const [text, setText] = useState('')
  const [pick, setPick] = useState('#ff7a45')
  const [save, setSave] = useState(true)
  const found = parse(text)
  const room = 8 - colors.length

  const add = (list: string[]) => setColors((c) => [...c, ...list.filter((h) => !c.includes(h))].slice(0, 8))

  return (
    <>
      <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div className="modal" role="dialog" aria-label="Make your own palette" initial={{ opacity: 0, y: 20, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.98 }} transition={{ duration: 0.22 }}>
        <header>
          <div>
            <h2>Your own palette</h2>
            <p className="muted">Paste colour codes from anywhere, or pick colours one by one. 2 to 8 colours.</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><IX /></button>
        </header>

        <div className="cp-strip" aria-label="Colours in this palette">
          {colors.length === 0 && <span className="cp-empty">No colours yet</span>}
          {colors.map((h, i) => (
            <div key={h} className="cp-sw" style={{ background: h, color: readableOn(h) }}>
              <input
                defaultValue={h}
                aria-label={`Colour ${i + 1}`}
                spellCheck={false}
                onBlur={(e) => { if (isHex(e.target.value)) { const v = normalizeHex(e.target.value); setColors((c) => c.map((x, j) => (j === i ? v : x))) } else e.target.value = h }}
              />
              <button onClick={() => setColors((c) => c.filter((_, j) => j !== i))} aria-label={`Remove ${h}`}><IX size={12} /></button>
            </div>
          ))}
        </div>
        <div className="cp-row">
          <button className="chip" onClick={() => setColors([])} disabled={!colors.length}>Clear all</button>
          <span className="muted small">{colors.length} of 8</span>
        </div>

        <label className="cp-label" htmlFor="cp-paste">Paste colour codes</label>
        <textarea
          id="cp-paste"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={'#264653, #2a9d8f, #e9c46a, #f4a261, #e76f51\nor a link like coolors.co/264653-2a9d8f-e9c46a'}
          rows={3}
          spellCheck={false}
        />
        <div className="cp-found">
          {found.length > 0 ? (
            <>
              <span className="cp-dots">{found.slice(0, 12).map((h) => <i key={h} style={{ background: h }} />)}</span>
              <span className="muted small">{found.length} found</span>
              <button className="btn" onClick={() => { setColors(found.slice(0, 8)); setText('') }}>Replace</button>
              <button className="btn" onClick={() => { add(found); setText('') }} disabled={room <= 0}>Add</button>
            </>
          ) : <span className="muted small">Colour codes you paste show up here.</span>}
        </div>

        <label className="cp-label">Or add one colour</label>
        <div className="cp-pick">
          <input type="color" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Pick a colour" />
          <input className="mono" value={pick} onChange={(e) => setPick(e.target.value)} aria-invalid={!isHex(pick)} spellCheck={false} aria-label="Hex code" />
          <button className="btn" onClick={() => isHex(pick) && add([normalizeHex(pick)])} disabled={!isHex(pick) || room <= 0}><IPlus />Add colour</button>
        </div>

        <footer>
          <button className="toggle-mini" role="switch" aria-checked={save} onClick={() => setSave(!save)}><i aria-hidden />Also save to library</button>
          <button className="btn primary" disabled={colors.length < 2} onClick={() => onApply(colors, save)}>
            Use {colors.length} colour{colors.length === 1 ? '' : 's'}
          </button>
        </footer>
      </motion.div>
    </>
  )
}
