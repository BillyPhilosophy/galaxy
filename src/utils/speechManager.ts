let sessionToken = 0
let voicesListenerAttached = false

function getSynth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    return null
  }
  return window.speechSynthesis
}

function pickChineseVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  const voices = synth.getVoices()
  const zhVoices = voices.filter((v) => /^zh/i.test(v.lang))
  if (zhVoices.length === 0) return null
  const cnExact = zhVoices.find((v) => /zh-CN/i.test(v.lang))
  return cnExact ?? zhVoices[0]
}

export function isSystemSpeechSupported(): boolean {
  return getSynth() !== null
}

export function stopSystemSpeech(): void {
  sessionToken++
  const synth = getSynth()
  if (synth) synth.cancel()
}

export function speakWithSystemVoice(
  text: string,
  callbacks?: { onEnd?: () => void; onError?: (message: string) => void },
): boolean {
  const synth = getSynth()
  if (!synth) {
    callbacks?.onError?.('当前浏览器不支持系统临时语音朗读')
    return false
  }

  stopSystemSpeech()
  const token = sessionToken

  if (!voicesListenerAttached && typeof synth.addEventListener === 'function') {
    voicesListenerAttached = true
    synth.addEventListener('voiceschanged', () => pickChineseVoice(synth))
  }

  const sentences = text.match(/[^。！？；\n]+[。！？；]?/g) ?? [text]
  const chunks: string[] = []
  let buf = ''
  for (const s of sentences) {
    if ((buf + s).length <= 80) {
      buf += s
    } else {
      if (buf) chunks.push(buf)
      if (s.length <= 80) {
        buf = s
      } else {
        for (let i = 0; i < s.length; i += 60) chunks.push(s.slice(i, i + 60))
        buf = ''
      }
    }
  }
  if (buf) chunks.push(buf)

  const voice = pickChineseVoice(synth)
  let idx = 0
  let failed = false

  const speakNext = () => {
    if (token !== sessionToken || failed) return
    if (idx >= chunks.length) {
      callbacks?.onEnd?.()
      return
    }
    const utter = new SpeechSynthesisUtterance(chunks[idx++])
    utter.lang = voice?.lang || 'zh-CN'
    if (voice) utter.voice = voice
    utter.rate = 0.95
    utter.volume = 1
    utter.onend = () => {
      if (token === sessionToken) speakNext()
    }
    utter.onerror = (e) => {
      if (token !== sessionToken || e.error === 'canceled' || e.error === 'interrupted') return
      failed = true
      callbacks?.onError?.('系统临时语音播放失败（部分国产平板缺少中文语音引擎），可直接阅读屏幕字幕')
    }
    synth.speak(utter)
  }

  speakNext()
  return true
}
