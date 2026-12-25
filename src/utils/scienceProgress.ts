import { useEffect, useState } from 'react'
import type { ScienceAgeMode, ScienceTheme } from '../data/science'

const PREFS_KEY = 'science:prefs:v1'
const PROGRESS_KEY = 'science:progress:v1'
const CHANGE_EVENT = 'science:progress-change'

export interface SciencePrefs {
  theme: ScienceTheme
  ageMode: ScienceAgeMode
  advanced: boolean
  codename: string
}

export interface DayNightRecord {
  id: string
  clock: string
  hour: number
  latitudeDeg: number
  declinationDeg: number
  sunLabel: string
  shadowLabel: string
  shadowWord: string
}

export interface ScienceProgressData {
  predictions: Record<string, string>
  completedSlugs: string[]
  badges: string[]
  dayNightRecords: DayNightRecord[]
}

export const SCIENCE_CODENAMES = ['追光小狐', '北斗领航员', '星际蒲公英', '猎户座邮差'] as const

export const DEFAULT_SCIENCE_PREFS: SciencePrefs = {
  theme: 'observatory',
  ageMode: 'explore',
  advanced: false,
  codename: SCIENCE_CODENAMES[0],
}

const DEFAULT_PROGRESS: ScienceProgressData = {
  predictions: {},
  completedSlugs: [],
  badges: [],
  dayNightRecords: [],
}

function isAgeMode(v: unknown): v is ScienceAgeMode {
  return v === 'family' || v === 'explore' || v === 'researcher'
}

function isTheme(v: unknown): v is ScienceTheme {
  return v === 'observatory' || v === 'picturebook'
}

function emitChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function readSciencePrefs(): SciencePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_SCIENCE_PREFS
    const parsed = JSON.parse(raw) as Partial<SciencePrefs>
    return {
      theme: isTheme(parsed.theme) ? parsed.theme : DEFAULT_SCIENCE_PREFS.theme,
      ageMode: isAgeMode(parsed.ageMode) ? parsed.ageMode : DEFAULT_SCIENCE_PREFS.ageMode,
      advanced: typeof parsed.advanced === 'boolean' ? parsed.advanced : false,
      codename:
        typeof parsed.codename === 'string' && parsed.codename.trim().length > 0
          ? parsed.codename.slice(0, 12)
          : DEFAULT_SCIENCE_PREFS.codename,
    }
  } catch {
    return DEFAULT_SCIENCE_PREFS
  }
}

export function saveSciencePrefs(patch: Partial<SciencePrefs>): SciencePrefs {
  const next = { ...readSciencePrefs(), ...patch }
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next))
  } catch {
    // localStorage 不可用时仅更新内存并派发事件
  }
  emitChange()
  return next
}

export function readScienceProgress(): ScienceProgressData {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY)
    if (!raw) return DEFAULT_PROGRESS
    const parsed = JSON.parse(raw) as Partial<ScienceProgressData>
    return {
      predictions:
        parsed.predictions && typeof parsed.predictions === 'object' ? parsed.predictions : {},
      completedSlugs: Array.isArray(parsed.completedSlugs)
        ? parsed.completedSlugs.filter((x): x is string => typeof x === 'string')
        : [],
      badges: Array.isArray(parsed.badges)
        ? parsed.badges.filter((x): x is string => typeof x === 'string')
        : [],
      dayNightRecords: Array.isArray(parsed.dayNightRecords)
        ? parsed.dayNightRecords.filter(
            (r): r is DayNightRecord =>
              !!r && typeof r.id === 'string' && typeof r.clock === 'string',
          ).slice(0, 12)
        : [],
    }
  } catch {
    return DEFAULT_PROGRESS
  }
}

export function saveScienceProgress(patch: Partial<ScienceProgressData>): ScienceProgressData {
  const next = { ...readScienceProgress(), ...patch }
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next))
  } catch {
    // 静默降级到内存状态
  }
  emitChange()
  return next
}

export function clearScienceStorage() {
  try {
    localStorage.removeItem(PREFS_KEY)
    localStorage.removeItem(PROGRESS_KEY)
  } catch {
    // 忽略隐私模式限制
  }
  emitChange()
}

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

function useLocalValueVersion() {
  const [version, setVersion] = useState(0)
  useEffect(() => subscribe(() => setVersion((v) => v + 1)), [])
  return version
}

export function useSciencePrefs(): SciencePrefs {
  useLocalValueVersion()
  return readSciencePrefs()
}

export function useScienceProgress(): ScienceProgressData {
  useLocalValueVersion()
  return readScienceProgress()
}
