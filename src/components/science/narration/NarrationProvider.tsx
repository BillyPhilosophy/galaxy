import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { narrationHash, type NarrationClip } from '../../../data/scienceNarration'
import { SCIENCE_AUDIO_MANIFEST, SCIENCE_AUDIO_VOICE_ID } from '../../../data/scienceAudioManifest'
import { useSciencePrefs } from '../../../utils/scienceProgress'
import { speakWithSystemVoice, stopSystemSpeech } from '../../../utils/speechManager'
import { NarrationContext, type NarrationContextValue } from './narrationContext'

const RATES = [1, 1.15, 0.9]

function resolveClipAudio(clip: NarrationClip): string | null {
  const entry = SCIENCE_AUDIO_MANIFEST[clip.id as keyof typeof SCIENCE_AUDIO_MANIFEST]
  if (!entry || entry.voiceId !== SCIENCE_AUDIO_VOICE_ID) return null
  if (entry.textHash !== narrationHash(clip.text, entry.voiceId)) return null
  return entry.src
}

export default function NarrationProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const { ageMode, advanced } = useSciencePrefs()
  const [queue, setQueue] = useState<NarrationClip[]>([])
  const [queueIndex, setQueueIndex] = useState(0)
  const [label, setLabel] = useState('')
  const [sessionOpen, setSessionOpen] = useState(false)
  const [dockCompact, setDockCompact] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isBuffering, setIsBuffering] = useState(false)
  const [usingSystemFallback, setUsingSystemFallback] = useState(false)
  const [missingOrError, setMissingOrError] = useState<string | null>(null)
  const [rate, setRate] = useState(1)
  const [continuous, setContinuous] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [duration, setDuration] = useState(0)

  const currentClip = queue[queueIndex] ?? null

  useEffect(() => {
    audioRef.current?.pause()
    stopSystemSpeech()
  }, [ageMode, advanced])

  useEffect(() => {
    const collapse = () => setDockCompact(true)
    window.addEventListener('science:collapse-narration-dock', collapse)
    return () => window.removeEventListener('science:collapse-narration-dock', collapse)
  }, [])

  useLayoutEffect(() => {
    const audio = audioRef.current
    return () => {
      stopSystemSpeech()
      if (audio) {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      }
    }
  }, [])

  const loadAndPlay = (
    nextQueue: NarrationClip[],
    index: number,
    nextContinuous: boolean,
    nextLabel: string,
    autoplay: boolean,
  ) => {
    if (index < 0 || index >= nextQueue.length) return
    const clip = nextQueue[index]
    const audio = audioRef.current
    stopSystemSpeech()

    setQueue(nextQueue)
    setQueueIndex(index)
    setContinuous(nextContinuous)
    setLabel(nextLabel)
    setSessionOpen(true)
    setUsingSystemFallback(false)
    setMissingOrError(null)
    setElapsed(0)

    const src = resolveClipAudio(clip)
    if (!src || !audio) {
      if (audio) {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      }
      setIsPlaying(false)
      setIsBuffering(false)
      setDuration(0)
      setMissingOrError('这段配音尚未生成或文案刚修改待同步（屏幕文字不受影响）。')
      return
    }

    setDuration(0)
    if (autoplay) {
      setIsBuffering(true)
      audio.src = src
      audio.playbackRate = rate
      const withPitch = audio as HTMLAudioElement & { webkitPreservesPitch?: boolean }
      audio.preservesPitch = true
      withPitch.webkitPreservesPitch = true
      audio.load()
      void audio.play().catch((err: unknown) => {
        const name = err instanceof DOMException ? err.name : ''
        if (name === 'AbortError') return
        setIsBuffering(false)
        setIsPlaying(false)
        setMissingOrError('音频播放被浏览器拦截或网络异常，可点播放重试，或切系统临时语音。')
      })
    } else {
      audio.pause()
      audio.src = src
      audio.load()
      setIsPlaying(false)
      setIsBuffering(false)
    }
  }

  const togglePlay = () => {
    const audio = audioRef.current
    if (usingSystemFallback) {
      stopSystemSpeech()
      setUsingSystemFallback(false)
      setIsPlaying(false)
      return
    }
    if (!audio || !currentClip || missingOrError) return
    if (audio.paused) {
      setIsBuffering(true)
      void audio.play().catch(() => {
        setIsBuffering(false)
        setMissingOrError('浏览器阻止了音频播放，请再点一次播放按钮。')
      })
    } else {
      audio.pause()
    }
  }

  const value: NarrationContextValue = {
    sessionOpen,
    dockCompact,
    toggleDockCompact: () => setDockCompact((v) => !v),
    activeClipId: currentClip?.id ?? null,
    activeText: currentClip?.text ?? null,
    activeLabel: label,
    queueIndex,
    queueLength: queue.length,
    isPlaying,
    isBuffering,
    usingSystemFallback,
    missingOrError,
    rate,
    continuous,
    elapsed,
    duration,
    startClips: (nextQueue, startIndex = 0, opts) => {
      loadAndPlay(nextQueue, startIndex, opts?.continuous ?? true, opts?.label ?? '', true)
    },
    toggleClip: (clip, customQueue, itemLabel) => {
      if (sessionOpen && currentClip?.id === clip.id && !usingSystemFallback) {
        togglePlay()
        return
      }
      const nextQueue = customQueue && customQueue.length > 0 ? customQueue : [clip]
      const found = nextQueue.findIndex((c) => c.id === clip.id)
      const idx = found >= 0 ? found : 0
      loadAndPlay(nextQueue, idx, false, itemLabel ?? label, true)
    },
    togglePlay,
    pausePlayback: () => {
      stopSystemSpeech()
      audioRef.current?.pause()
      if (usingSystemFallback) {
        setUsingSystemFallback(false)
        setIsPlaying(false)
      }
    },
    playNext: () => {
      if (queueIndex + 1 < queue.length) loadAndPlay(queue, queueIndex + 1, continuous, label, true)
    },
    playPrev: () => {
      if (queueIndex > 0) loadAndPlay(queue, queueIndex - 1, continuous, label, true)
    },
    replay: () => {
      loadAndPlay(queue, queueIndex, continuous, label, true)
    },
    seekTo: (ratio: number) => {
      const audio = audioRef.current
      if (!audio || missingOrError || usingSystemFallback) return
      const target = Math.max(0, Math.min(1, ratio))
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = target * audio.duration
        setElapsed(audio.currentTime)
      }
    },
    cycleRate: () => {
      const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length]
      setRate(next)
      if (audioRef.current) audioRef.current.playbackRate = next
    },
    toggleContinuous: () => {
      setContinuous((v) => !v)
    },
    close: () => {
      stopSystemSpeech()
      const audio = audioRef.current
      if (audio) {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      }
      setSessionOpen(false)
      setIsPlaying(false)
      setIsBuffering(false)
      setUsingSystemFallback(false)
      setMissingOrError(null)
    },
    playWithSystemFallback: () => {
      if (!currentClip) return
      const audio = audioRef.current
      if (audio) audio.pause()
      setMissingOrError(null)
      setUsingSystemFallback(true)
      setIsPlaying(true)
      const ok = speakWithSystemVoice(currentClip.text, {
        onEnd: () => {
          setUsingSystemFallback(false)
          setIsPlaying(false)
          if (continuous && queueIndex + 1 < queue.length) {
            loadAndPlay(queue, queueIndex + 1, continuous, label, true)
          }
        },
        onError: (msg) => {
          setUsingSystemFallback(false)
          setIsPlaying(false)
          setMissingOrError(msg)
        },
      })
      if (!ok) setIsPlaying(false)
    },
  }

  return (
    <NarrationContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        style={{ display: 'none' }}
        onPlay={() => {
          setIsPlaying(true)
          setIsBuffering(false)
        }}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          if (Number.isFinite(d) && d > 0) setDuration(d)
        }}
        onEnded={() => {
          if (continuous && queueIndex + 1 < queue.length) {
            loadAndPlay(queue, queueIndex + 1, continuous, label, true)
          } else {
            setIsPlaying(false)
          }
        }}
        onError={() => {
          setIsBuffering(false)
          setIsPlaying(false)
          setMissingOrError('音频文件加载失败（可能是网络波动），可重试或切系统临时语音。')
        }}
      />
    </NarrationContext.Provider>
  )
}
