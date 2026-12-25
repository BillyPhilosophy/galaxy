import { createContext, useContext } from 'react'
import type { NarrationClip } from '../../../data/scienceNarration'

export interface NarrationContextValue {
  sessionOpen: boolean
  dockCompact: boolean
  toggleDockCompact: () => void
  activeClipId: string | null
  activeText: string | null
  activeLabel: string
  queueIndex: number
  queueLength: number
  isPlaying: boolean
  isBuffering: boolean
  usingSystemFallback: boolean
  missingOrError: string | null
  rate: number
  continuous: boolean
  elapsed: number
  duration: number
  startClips: (queue: NarrationClip[], startIndex?: number, opts?: { continuous?: boolean; label?: string }) => void
  toggleClip: (clip: NarrationClip, queue?: NarrationClip[], label?: string) => void
  togglePlay: () => void
  pausePlayback: () => void
  playNext: () => void
  playPrev: () => void
  replay: () => void
  seekTo: (ratio: number) => void
  cycleRate: () => void
  toggleContinuous: () => void
  close: () => void
  playWithSystemFallback: () => void
}

export const NarrationContext = createContext<NarrationContextValue | null>(null)

export function useNarration(): NarrationContextValue {
  const ctx = useContext(NarrationContext)
  if (!ctx) throw new Error('useNarration must be used within NarrationProvider')
  return ctx
}
