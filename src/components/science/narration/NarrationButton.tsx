import type { NarrationClip } from '../../../data/scienceNarration'
import { useNarration } from './narrationContext'

interface NarrationButtonProps {
  clip: NarrationClip
  queue?: NarrationClip[]
  label?: string
  idleText?: string
  className?: string
}

function SpeakerGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        d="M4 9v6h4l5 4V5L8 9H4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function NarrationButton({
  clip,
  queue,
  label,
  idleText = '听这段',
  className,
}: NarrationButtonProps) {
  const n = useNarration()
  const isThis = n.activeClipId === clip.id
  const text = isThis
    ? n.usingSystemFallback
      ? '停止临时朗读'
      : n.isPlaying || n.isBuffering
        ? '暂停朗读'
        : '继续朗读'
    : idleText

  return (
    <button
      type="button"
      className={`${className ?? 'sci-outline-btn sci-sm-btn'} sci-narration-trigger ${isThis ? 'is-narrating' : ''}`}
      onClick={() => n.toggleClip(clip, queue, label)}
      aria-pressed={isThis}
      aria-label={`${text}：${label || idleText}`}
    >
      <SpeakerGlyph />
      <span>{text}</span>
    </button>
  )
}

export function NarrationGuideBar({ guideClips, modeLabel }: { guideClips: NarrationClip[]; modeLabel: string }) {
  const n = useNarration()
  const introClip = guideClips[1] ?? guideClips[0]
  return (
    <div className="sci-narration-guide-bar">
      <div>
        <strong>配音版学习（女声海星）：</strong>
        <span>可以听整课导读，也可以每张卡片、每道题目单独点开听。</span>
      </div>
      <div className="sci-chip-group">
        <button
          type="button"
          className="sci-btn-accent sci-sm-btn"
          onClick={() => n.startClips(guideClips, 0, { continuous: true, label: `${modeLabel}导读` })}
        >
          ▶ 听这节课导读（当前 {modeLabel}）
        </button>
        <NarrationButton clip={introClip} queue={guideClips} label="实验怎么玩" idleText="只听实验怎么玩" />
      </div>
    </div>
  )
}
