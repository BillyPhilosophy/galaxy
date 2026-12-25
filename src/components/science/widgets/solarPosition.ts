const DEG = Math.PI / 180

export interface SunPosition {
  hour: number
  /** 太阳高度角（度），负值表示在地平线下 */
  altitudeDeg: number
  /** 太阳方位角（度，自正北顺时针 0–360） */
  azimuthDeg: number
  /** 太阳在水平面东方向单位向量分量（乘以 cos 高度角前投影） */
  east: number
  /** 太阳在水平面北方向分量 */
  north: number
  /** sin(高度角) */
  up: number
  isDaylight: boolean
  /** 影子指向方位角（与太阳方位相反） */
  shadowAzimuthDeg: number
  /** 影子长度 / 立杆高度（夜晚为 null） */
  shadowLengthRatio: number | null
  sunDirectionLabel: string
  shadowDirectionLabel: string
}

const DIRECTIONS_8 = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']

export function direction8Label(azimuthDeg: number): string {
  const normalized = ((azimuthDeg % 360) + 360) % 360
  const idx = Math.round(normalized / 45) % 8
  return DIRECTIONS_8[idx]
}

export function computeSunPosition(hour: number, latitudeDeg = 40, declinationDeg = 0): SunPosition {
  const h = ((hour % 24) + 24) % 24
  const lat = latitudeDeg * DEG
  const dec = declinationDeg * DEG
  const hourAngle = (h - 12) * 15 * DEG

  const east = -Math.cos(dec) * Math.sin(hourAngle)
  const north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(hourAngle)
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle)

  const altitudeDeg = Math.asin(Math.max(-1, Math.min(1, up))) / DEG
  const azimuthDeg = ((Math.atan2(east, north) / DEG) + 360) % 360
  const isDaylight = altitudeDeg >= -0.3
  const shadowAzimuthDeg = (azimuthDeg + 180) % 360
  const shadowLengthRatio = isDaylight ? 1 / Math.max(Math.tan(up), 0.04) : null

  return {
    hour: h,
    altitudeDeg,
    azimuthDeg,
    east,
    north,
    up,
    isDaylight,
    shadowAzimuthDeg,
    shadowLengthRatio,
    sunDirectionLabel: direction8Label(azimuthDeg),
    shadowDirectionLabel: direction8Label(shadowAzimuthDeg),
  }
}

export function formatClock(hour: number): string {
  const totalMinutes = Math.round((((hour % 24) + 24) % 24) * 60)
  const wrapped = totalMinutes === 1440 ? 0 : totalMinutes
  const hh = Math.floor(wrapped / 60)
  const mm = wrapped % 60
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export function shadowLengthWord(ratio: number | null): string {
  if (ratio === null) return '太阳在地平线下'
  if (ratio < 0.8) return '很短'
  if (ratio < 1.8) return '较短'
  if (ratio < 3.5) return '较长'
  return '很长'
}

export function findShortestShadowHour(latitudeDeg: number, declinationDeg: number): number {
  let bestHour = 12
  let bestRatio = Number.POSITIVE_INFINITY
  for (let t = 0; t <= 24; t += 0.05) {
    const pos = computeSunPosition(t, latitudeDeg, declinationDeg)
    if (pos.shadowLengthRatio !== null && pos.shadowLengthRatio < bestRatio) {
      bestRatio = pos.shadowLengthRatio
      bestHour = t
    }
  }
  return Math.round(bestHour * 4) / 4
}
