import { useEffect, useState } from 'react'

interface GuideGProps {
  line: string
  muted: boolean
  onToggle(): void
  autoHideMs?: number
}

function GuideGBubble({ line, onToggle, autoHideMs }: { line: string; onToggle: () => void; autoHideMs: number }) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), autoHideMs)
    return () => window.clearTimeout(timer)
  }, [autoHideMs])

  if (!visible) {
    return (
      <button type="button" className="hud collision-g-orb" onClick={() => setVisible(true)} title="重新显示小G提示">
        小G提示
      </button>
    )
  }

  return (
    <div className="hud collision-g">
      <span className="collision-g-tag mono">小G</span>
      <p className="collision-g-line">{line}</p>
      <button type="button" className="collision-g-mute" onClick={onToggle} aria-label="关闭引导提示" title="不再显示引导提示">
        ×
      </button>
    </div>
  )
}

export default function GuideG({ line, muted, onToggle, autoHideMs = 5000 }: GuideGProps) {
  if (muted) {
    return (
      <button type="button" className="hud collision-g-orb" onClick={onToggle} aria-label="开启引导提示" title="开启引导提示">
        小G提示 · 关
      </button>
    )
  }
  return <GuideGBubble key={line} line={line} onToggle={onToggle} autoHideMs={autoHideMs} />
}
