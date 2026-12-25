export function scrollToScienceAnchor(id: string) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ block: 'start' })
}
