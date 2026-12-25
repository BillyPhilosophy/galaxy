import { BADGE_DEFS } from './data'

interface BadgeTrayProps {
  earned: ReadonlySet<string>
  open: boolean
  unlockedAll: boolean
  onToggle(): void
}

export default function BadgeTray({ earned, open, unlockedAll, onToggle }: BadgeTrayProps) {
  if (!open) return null

  return (
    <div className="hud collision-badge-panel panel" role="dialog" aria-label="徽章收集">
      <div className="collision-badge-panel-head">
        <span className="collision-kicker mono">结局徽章 · BADGES</span>
        <button type="button" className="hud-panel-close" onClick={onToggle} aria-label="关闭徽章面板">
          ×
        </button>
      </div>
      {BADGE_DEFS.map((b) => (
        <div key={b.id} className={`collision-badge-row${earned.has(b.id) ? ' earned' : ''}`}>
          <span className="collision-badge-mark">{earned.has(b.id) ? b.mark : '·'}</span>
          <div>
            <b>{b.name}</b>
            <span className="mono">{b.en}</span>
            <p>{b.desc}</p>
          </div>
        </div>
      ))}
      <div className="collision-badge-hint">
        {unlockedAll
          ? '已解锁隐藏镜头：未来夜空（可在视角切换中选择）'
          : `已收集 ${earned.size} / ${BADGE_DEFS.length} 枚 · 集齐四枚可解锁隐藏镜头「未来夜空」`}
      </div>
    </div>
  )
}
