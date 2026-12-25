export function collapseNarrationDock() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('science:collapse-narration-dock'))
}

export function scrollToScienceAnchor(id: string) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ block: 'start' })
}
