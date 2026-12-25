const numberFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export function formatNumber(value: number, maxFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: maxFractionDigits }).format(value)
}

export { numberFmt }

export const SIM_EPOCH_MS = (() => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
})()

export function formatSimDate(simDays: number): string {
  const d = new Date(SIM_EPOCH_MS + simDays * 86_400_000)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function isNumericFact(value: string): boolean {
  const trimmed = value.replace(/^(约|≈|≤|≥|~)\s*/, '')
  return /^[+-]?\d/.test(trimmed)
}
