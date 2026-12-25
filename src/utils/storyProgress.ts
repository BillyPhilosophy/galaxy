const STORAGE_KEY = 'story-visited-chapters'
export const STORY_PROGRESS_EVENT = 'story-progress-change'

export function readVisitedChapters(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function markStoryVisited(id: string) {
  try {
    const list = readVisitedChapters()
    if (list.includes(id)) return
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...list, id]))
    window.dispatchEvent(new Event(STORY_PROGRESS_EVENT))
  } catch {
    // localStorage 不可用时静默降级
  }
}
