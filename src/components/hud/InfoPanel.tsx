import { ALL_BODIES, findBody } from '../../data/planets'
import { useStore } from '../../store'
import HudPanel from './HudPanel'

export default function InfoPanel() {
  const selectedId = useStore((s) => s.selectedId)
  const resetView = useStore((s) => s.resetView)
  const body = findBody(selectedId)
  const index = body ? ALL_BODIES.findIndex((b) => b.id === body.id) : -1
  const code = index >= 0 ? `TARGET // ${String(index + 1).padStart(2, '0')}` : 'TARGET // SATELLITE'

  return (
    <HudPanel
      open={!!body}
      code={code}
      title={body?.name}
      en={body?.nameEn}
      tagline={body?.tagline}
      description={body?.description}
      facts={body?.facts}
      onClose={resetView}
      actions={
        <button type="button" className="btn btn-secondary hud-panel-block-btn" onClick={resetView}>
          返回全景
        </button>
      }
      footerNote="Space 暂停 · ←/→ 切换天体 · Esc 全景"
    />
  )
}
