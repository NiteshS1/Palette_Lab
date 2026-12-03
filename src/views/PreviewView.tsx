import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { contrast, rating, readableOn, shades, simulate, type Swatch, type Vision } from '../color'
import { ROLES, resolveRoles, type Role, type RoleMap } from '../roles'
import { IMoon, ISun, IX } from '../ui/icons'

interface Props {
  swatches: Swatch[]
  vision: Vision
  roles: RoleMap
  onRoles: (r: RoleMap) => void
}

/** Picks a palette colour, or one of its shades, for a role. */
function RolePicker({ role, swatches, roles, onRoles, onClose }: { role: Role; swatches: Swatch[]; roles: RoleMap; onRoles: (r: RoleMap) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const cur = roles[role]
  useEffect(() => {
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    // Wait a tick so the click that opened the picker doesn't close it.
    const id = setTimeout(() => window.addEventListener('pointerdown', down))
    window.addEventListener('keydown', key)
    return () => { clearTimeout(id); window.removeEventListener('pointerdown', down); window.removeEventListener('keydown', key) }
  }, [onClose])
  const set = (id: string, stop: number | null) => onRoles({ ...roles, [role]: { id, stop } })
  return (
    <motion.div ref={ref} className="role-pop" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} role="dialog" aria-label={`Colour for ${ROLES.find((r) => r.id === role)!.label}`}>
      <div className="rp-head">
        <strong>{ROLES.find((r) => r.id === role)!.label}</strong>
        <button className={`rp-auto${cur ? '' : ' on'}`} onClick={() => { const n = { ...roles }; delete n[role]; onRoles(n) }}>Auto</button>
        <button className="rp-x" onClick={onClose} aria-label="Close"><IX size={13} /></button>
      </div>
      <p className="rp-note">Pick a colour, or a lighter or darker shade of it.</p>
      <div className="rp-grid">
        {swatches.map((s) => (
          <div key={s.id} className="rp-row">
            <button className={`rp-base${cur?.id === s.id && cur.stop == null ? ' sel' : ''}`} style={{ background: s.hex }} onClick={() => set(s.id, null)} title={s.hex} aria-label={s.hex} />
            {shades(s.hex).map((sh) => (
              <button key={sh.stop} className={`rp-shade${cur?.id === s.id && cur.stop === sh.stop ? ' sel' : ''}`} style={{ background: sh.hex }} onClick={() => set(s.id, sh.stop)} title={`${sh.stop} · ${sh.hex}`} aria-label={`${s.hex} shade ${sh.stop}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="rp-scale"><span /><span>50</span><span>500</span><span>950</span></div>
    </motion.div>
  )
}

export function PreviewView({ swatches, vision, roles, onRoles }: Props) {
  const [dark, setDark] = useState(false)
  const [open, setOpen] = useState<Role | null>(null)
  const hexes = swatches.map((s) => s.hex)
  const sim = (h: string) => simulate(h, vision)
  const r = resolveRoles(swatches, roles, dark)
  const v = Object.fromEntries(Object.entries(r).map(([k, h]) => [k, sim(h)])) as typeof r
  const bars = [62, 80, 45, 92, 70, 54, 86]
  const custom = Object.keys(roles).length > 0

  const checks: Partial<Record<Role, number>> = {
    ink: contrast(r.ink, r.bg),
    primary: contrast(readableOn(r.primary), r.primary),
    surface: contrast(r.ink, r.surface),
  }

  return (
    <div className="preview-view">
      <div className="pv-bar">
        <div>
          <h2>In a real interface</h2>
          <p className="muted">Choose which colour does each job. Anything left on Auto is picked for you from lightness and saturation.</p>
        </div>
        <div className="pv-actions">
          {custom && <button className="chip" onClick={() => onRoles({})}>Reset to auto</button>}
          <div className="seg">
            <button aria-pressed={!dark} onClick={() => setDark(false)}><ISun /> Light</button>
            <button aria-pressed={dark} onClick={() => setDark(true)}><IMoon /> Dark</button>
          </div>
        </div>
      </div>

      <div className="roles" role="list" aria-label="Colour roles">
        {ROLES.map((role) => {
          const hex = r[role.id]
          const ratio = checks[role.id]
          return (
            <div key={role.id} className="role-wrap" role="listitem">
              <button className={`role${open === role.id ? ' open' : ''}`} onClick={() => setOpen(open === role.id ? null : role.id)} title={role.hint} aria-expanded={open === role.id}>
                <span className="role-chip" style={{ background: sim(hex) }} />
                <span className="role-text">
                  <strong>{role.label}</strong>
                  <small>
                    {roles[role.id] ? hex : 'Auto'}
                    {ratio != null && <em className={`rk g-${rating(ratio).replace(' ', '-')}`}>{ratio.toFixed(1)} {rating(ratio)}</em>}
                  </small>
                </span>
              </button>
              <AnimatePresence>
                {open === role.id && <RolePicker role={role.id} swatches={swatches} roles={roles} onRoles={onRoles} onClose={() => setOpen(null)} />}
              </AnimatePresence>
            </div>
          )
        })}
      </div>

      <div className="pv-grid">
        <section className="mock site" style={{ background: v.bg, color: v.ink, borderColor: v.line }}>
          <nav>
            <span className="m-logo" style={{ background: v.primary }} />
            <b>Northwind</b>
            <span className="m-links" style={{ color: v.muted }}><span>Product</span><span>Pricing</span><span>Docs</span></span>
            <span className="m-btn sm" style={{ background: v.ink, color: v.bg }}>Sign in</span>
          </nav>
          <span className="m-badge" style={{ background: v.soft, color: v.ink }}>New · Shared workspaces</span>
          <h3>Plan, write and ship together.</h3>
          <p style={{ color: v.muted }}>One calm place for your team's documents, tasks and decisions. Free for up to five people.</p>
          <div className="m-actions">
            <span className="m-btn" style={{ background: v.primary, color: readableOn(v.primary) }}>Start for free</span>
            <span className="m-btn ghost" style={{ borderColor: v.line, color: v.ink }}>Book a demo</span>
          </div>
          <div className="m-stats">
            {[['12k', 'teams'], ['4.9', 'rating'], ['99.9%', 'uptime']].map(([a, b]) => (
              <div key={b} style={{ background: v.surface, borderColor: v.line }}><strong>{a}</strong><span style={{ color: v.muted }}>{b}</span></div>
            ))}
          </div>
        </section>

        <section className="mock dash" style={{ background: v.surface, color: v.ink, borderColor: v.line }}>
          <header><b>Revenue</b><span style={{ color: v.muted }}>Last 7 days</span></header>
          <strong className="m-big">$48,210</strong>
          <span className="m-delta" style={{ background: v.soft, color: v.ink }}>▲ 12.4%</span>
          <div className="m-chart">
            {bars.map((b, i) => (
              <i key={i} style={{ height: `${b}%`, background: i === 3 ? v.accent : v.primary, opacity: i === 3 ? 1 : 0.55 + i * 0.05 }} />
            ))}
          </div>
          <div className="m-legend">
            {hexes.map((h, i) => <span key={i} style={{ background: sim(h) }} />)}
          </div>
        </section>

        <section className="mock phone" style={{ background: v.bg, color: v.ink, borderColor: v.line }}>
          <div className="m-cover" style={{ background: `linear-gradient(135deg, ${hexes.map(sim).join(', ')})` }} />
          <b>Weekend in Lisbon</b>
          <span style={{ color: v.muted }}>3 nights · 2 guests</span>
          <div className="m-tags">
            <span style={{ background: v.accent, color: readableOn(v.accent) }}>Food</span>
            <span style={{ background: v.soft, color: v.ink }}>Beach</span>
            <span style={{ background: v.surface, color: v.ink, boxShadow: `inset 0 0 0 1px ${v.line}` }}>Old town</span>
          </div>
          <div className="m-row" style={{ borderColor: v.line }}><span>Total</span><b>€612</b></div>
          <span className="m-btn full" style={{ background: v.primary, color: readableOn(v.primary) }}>Reserve</span>
        </section>
      </div>

      <section className="contrast card">
        <div className="pv-bar">
          <div>
            <h2>Text contrast</h2>
            <p className="muted">Row colour as text on the column colour. Body text needs 4.5:1 (AA), large text 3:1.</p>
          </div>
        </div>
        <div className="matrix" style={{ gridTemplateColumns: `36px repeat(${hexes.length}, minmax(0, 1fr))` }}>
          <span />
          {hexes.map((h, i) => <span key={i} className="mx-head" style={{ background: sim(h) }} />)}
          {hexes.map((fg, i) => (
            <Row key={i} fg={fg} hexes={hexes} sim={sim} />
          ))}
        </div>
      </section>
    </div>
  )
}

function Row({ fg, hexes, sim }: { fg: string; hexes: string[]; sim: (h: string) => string }) {
  return (
    <>
      <span className="mx-head" style={{ background: sim(fg) }} />
      {hexes.map((bg, j) => {
        if (fg === bg) return <span key={j} className="mx-cell same" />
        const ratio = contrast(fg, bg)
        const g = rating(ratio)
        return (
          <span key={j} className={`mx-cell g-${g.replace(' ', '-')}`} style={{ background: sim(bg), color: sim(fg) }} title={`${ratio.toFixed(2)}:1`}>
            <b>Aa</b>
            <small>{ratio.toFixed(1)}<em>{g}</em></small>
          </span>
        )
      })}
    </>
  )
}
