import {
  DAY_NIGHT_CARDS,
  DAY_NIGHT_GLOSSARY,
  DAY_NIGHT_HOOKS,
  DAY_NIGHT_QUESTIONS,
  type ScienceAgeMode,
} from './science.ts'

export interface NarrationClip {
  id: string
  text: string
}

export const TTS_VOICE_DEFAULT = 'stella'

const textEncoder = new TextEncoder()

export function narrationHash(text: string, voiceId: string): string {
  const bytes = textEncoder.encode(`${voiceId}|${text}`)
  let hash = 0x811c9dc5
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i]
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export function billingCharsOf(text: string): number {
  let total = 0
  for (const ch of text) {
    total += /[\u3400-\u9fff]/u.test(ch) ? 2 : 1
  }
  return total
}

const FORMULA_SPOKEN_REPLACEMENTS: [string, string][] = [
  ['1 / tan(太阳高度角)', '杆高除以太阳高度角的正切值'],
  [
    'sin h = sin φ sin δ + cos φ cos δ cos H',
    '把纬度、太阳赤纬和时角代入正弦与余弦公式，就能精确算出太阳高度角，页面上的实验代码已经替你算好了',
  ],
]

export function toSpokenText(raw: string): string {
  let text = raw.replace(/[*`#]/g, '').replace(/\s+/g, ' ').trim()
  for (const [from, to] of FORMULA_SPOKEN_REPLACEMENTS) {
    text = text.split(from).join(to)
  }
  text = text
    .replace(/(\d+(?:\.\d+)?)\s*°\s*\/\s*小时/g, '$1度每小时')
    .replace(/(\d+(?:\.\d+)?)\s*°N/g, '北纬$1度')
    .replace(/(\d+(?:\.\d+)?)\s*°/g, '$1度')
  return text
}

export const DAY_NIGHT_LAB_GUIDES: Record<ScienceAgeMode, string> = {
  family: '现在我们来当小观测员。下面这个圆圆的钟盘可以看到影子朝哪边，右边红红的点在地球模型上就是你的位置。请爸爸妈妈帮你拖动时间条，看看早上和下午影子哪里不一样。',
  explore: '实验有两个窗口：左边是站在操场上抬头看太阳和影子，右边是从太空看地球在转。请拖动时间滑块，或者按减一小时、加一小时按钮，看看早晨九点和中午十二点，影子朝向和长短有什么变化。看完别忘了点记录这次观测。',
  researcher: '实验台把地面视角的影长罗盘和太空视角的自转地球同步联动。模型采用地方太阳时，把当地太阳升到最高的时刻近似放在十二点。你可以拖滑块、设固定整点，观察太阳方位角、高度角与影长比值之间的对应关系，并记录至少三组数据。',
}

export function buildDayNightClipMaps(): Map<string, NarrationClip> {
  const map = new Map<string, NarrationClip>()
  const put = (id: string, text: string) => {
    const spoken = toSpokenText(text)
    if (spoken.length === 0) throw new Error(`Empty narration text for ${id}`)
    map.set(id, { id, text: spoken })
  }

  for (const mode of ['family', 'explore', 'researcher'] as const) {
    put(`day-night:hook:${mode}`, DAY_NIGHT_HOOKS[mode])
    put(`day-night:lab-guide:${mode}`, DAY_NIGHT_LAB_GUIDES[mode])
    for (const card of DAY_NIGHT_CARDS) {
      put(`day-night:card:${card.id}:${mode}`, card.body[mode])
    }
  }

  for (const card of DAY_NIGHT_CARDS) {
    put(`day-night:adv:${card.id}`, card.advancedExtra)
  }

  DAY_NIGHT_GLOSSARY.forEach((g, idx) => {
    put(`day-night:glossary:${idx}`, `${g.term}。${g.plain}`)
  })

  for (const q of DAY_NIGHT_QUESTIONS) {
    for (const mode of ['family', 'explore', 'researcher'] as const) {
      put(`day-night:quiz:${q.id}:${mode}`, q.prompt[mode])
    }
  }

  return map
}

export function getAllDayNightSynthesisClips(): NarrationClip[] {
  return [...buildDayNightClipMaps().values()]
}

export function getDayNightGuideClips(mode: ScienceAgeMode, advanced: boolean): NarrationClip[] {
  const map = buildDayNightClipMaps()
  const ids = [`day-night:hook:${mode}`, `day-night:lab-guide:${mode}`]
  for (const card of DAY_NIGHT_CARDS) {
    ids.push(`day-night:card:${card.id}:${mode}`)
    if (advanced) ids.push(`day-night:adv:${card.id}`)
  }
  return ids.map((id) => map.get(id)!)
}

export function getDayNightCardQueue(mode: ScienceAgeMode, advanced: boolean): NarrationClip[] {
  const map = buildDayNightClipMaps()
  const ids: string[] = []
  for (const card of DAY_NIGHT_CARDS) {
    ids.push(`day-night:card:${card.id}:${mode}`)
    if (advanced) ids.push(`day-night:adv:${card.id}`)
  }
  return ids.map((id) => map.get(id)!)
}

export function getDayNightQuizQueue(
  questions: { id: string }[],
  mode: ScienceAgeMode,
): NarrationClip[] {
  const map = buildDayNightClipMaps()
  return questions.map((q) => map.get(`day-night:quiz:${q.id}:${mode}`)!)
}

export function getDayNightGlossaryQueue(): NarrationClip[] {
  const map = buildDayNightClipMaps()
  return DAY_NIGHT_GLOSSARY.map((_, idx) => map.get(`day-night:glossary:${idx}`)!)
}
