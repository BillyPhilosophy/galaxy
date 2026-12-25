import { useNarration } from './narrationContext'

function formatSec(s: number): string {
  if (!Number.isFinite(s) || s < 0) return '0:00'
  const total = Math.floor(s)
  const m = Math.floor(total / 60)
  const sec = String(total % 60).padStart(2, '0')
  return `${m}:${sec}`
}

export default function NarrationDock() {
  const n = useNarration()
  if (!n.sessionOpen || !n.activeText) return null

  const statusText = n.usingSystemFallback
    ? '系统临时语音朗读中'
    : n.missingOrError
      ? '配音待更新 / 暂不可用'
      : n.isBuffering
        ? '正在缓冲…'
        : n.isPlaying
          ? '正在朗读'
          : '已暂停'

  if (n.dockCompact) {
    return (
      <section className="sci-narration-dock is-compact" aria-label="语音朗读播放器（紧凑模式）" data-playing={n.isPlaying ? 'true' : 'false'}>
        <div className="sci-dock-compact-main">
          <span className="sci-narration-status">
            <span className={`sci-narration-dot ${n.isPlaying ? 'is-on' : ''}`} aria-hidden="true" />
            {statusText}
            {n.queueLength > 1 ? `（${n.queueIndex + 1}/${n.queueLength}）` : ''}
          </span>
          <span className="sci-dock-compact-line">{n.activeText}</span>
        </div>
        <div className="sci-dock-compact-actions">
          <button type="button" className="sci-btn-accent sci-dock-btn" onClick={n.togglePlay} disabled={!!n.missingOrError}>
            {n.isPlaying ? '暂停' : '播放'}
          </button>
          <button type="button" className="sci-outline-btn sci-dock-btn" onClick={n.replay} disabled={!!n.missingOrError}>
            重听
          </button>
          <button type="button" className="sci-outline-btn sci-dock-btn" onClick={n.toggleDockCompact}>
            展开字幕
          </button>
          <button type="button" className="sci-outline-btn sci-dock-btn" onClick={n.close} aria-label="关闭语音朗读">
            关闭
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="sci-narration-dock" aria-label="语音朗读播放器" data-playing={n.isPlaying ? 'true' : 'false'}>
      <div className="sci-narration-head">
        <span className="sci-narration-status">
          <span className={`sci-narration-dot ${n.isPlaying ? 'is-on' : ''}`} aria-hidden="true" />
          {statusText}
          {n.activeLabel ? ` · ${n.activeLabel}` : ''}
          {n.queueLength > 1 ? `（第 ${n.queueIndex + 1}/${n.queueLength} 段）` : ''}
        </span>
        <div className="sci-chip-group sci-dock-head-btns">
          <button type="button" className="sci-narration-close" onClick={n.toggleDockCompact}>
            收起字幕
          </button>
          <button type="button" className="sci-narration-close" onClick={n.close} aria-label="关闭语音朗读">
            关闭 ×
          </button>
        </div>
      </div>

      <p className="sci-narration-subtitle">{n.activeText}</p>

      {n.missingOrError && (
        <div className="sci-narration-notice" role="status">
          <span>{n.missingOrError}</span>
          <button type="button" className="sci-outline-btn sci-sm-btn" onClick={n.playWithSystemFallback}>
            用系统临时语音读这段
          </button>
        </div>
      )}

      <div className="sci-narration-progress-row">
        <span className="sci-mono">{formatSec(n.elapsed)}</span>
        <input
          type="range"
          min={0}
          max={1000}
          value={n.duration > 0 && !n.missingOrError ? Math.round((n.elapsed / n.duration) * 1000) : 0}
          disabled={!!n.missingOrError || n.usingSystemFallback || n.duration <= 0}
          aria-label="当前句播放进度"
          onChange={(e) => n.seekTo(Number(e.target.value) / 1000)}
        />
        <span className="sci-mono">{formatSec(n.duration)}</span>
      </div>

      <div className="sci-narration-controls">
        <button type="button" className="sci-outline-btn sci-sm-btn" onClick={n.playPrev} disabled={n.queueIndex <= 0}>
          上一段
        </button>
        <button
          type="button"
          className="sci-btn-accent sci-narration-play"
          onClick={n.togglePlay}
          disabled={!!n.missingOrError}
        >
          {n.usingSystemFallback ? '停止' : n.isPlaying ? '暂停' : n.isBuffering ? '缓冲中…' : '播放'}
        </button>
        <button type="button" className="sci-outline-btn sci-sm-btn" onClick={n.replay} disabled={!!n.missingOrError}>
          重听
        </button>
        <button
          type="button"
          className="sci-outline-btn sci-sm-btn"
          onClick={n.playNext}
          disabled={n.queueIndex >= n.queueLength - 1}
        >
          下一段
        </button>
        <button type="button" className="sci-outline-btn sci-sm-btn" onClick={n.cycleRate} aria-label="切换朗读语速">
          {n.rate}x 语速
        </button>
        {n.queueLength > 1 && (
          <button
            type="button"
            className={`sci-outline-btn sci-sm-btn ${n.continuous ? 'is-active' : ''}`}
            onClick={n.toggleContinuous}
            aria-pressed={n.continuous}
          >
            {n.continuous ? '连续播放：开' : '连续播放：关'}
          </button>
        )}
      </div>
    </section>
  )
}
