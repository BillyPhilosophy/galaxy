import { ALL_BODIES } from '../../data/planets'
import { useStore } from '../../store'

export default function PlanetNav() {
  const selectedId = useStore((s) => s.selectedId)
  const select = useStore((s) => s.select)
  const resetView = useStore((s) => s.resetView)
  return (
    <nav className="hud hud-nav panel" aria-label="天体目标">
      {ALL_BODIES.map((b) => (
        <div key={b.id} className="nav-group">
          <button
            type="button"
            className={`nav-item${selectedId === b.id ? ' active' : ''}`}
            aria-pressed={selectedId === b.id}
            onClick={() => (selectedId === b.id ? resetView() : select(b.id))}
          >
            <span className="nav-dot" style={{ background: b.color }} />
            <span className="nav-name">{b.name}</span>
            {b.id === 'pluto' && <span className="nav-dwarf">矮行星</span>}
            <span className="nav-en mono">{b.nameEn}</span>
          </button>
          {b.id === 'sun' && <div className="nav-sep" aria-hidden="true" />}
        </div>
      ))}
    </nav>
  )
}
