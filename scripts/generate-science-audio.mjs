#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Mp3Encoder } from '@breezystack/lamejs'
import {
  TTS_VOICE_DEFAULT,
  billingCharsOf,
  getAllDayNightSynthesisClips,
  narrationHash,
} from '../src/data/scienceNarration.ts'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const AUDIO_PUBLIC_DIR = path.join(REPO_ROOT, 'public/science-audio/day-and-night')
const AUDIO_URL_BASE = '/science-audio/day-and-night'
const MANIFEST_PATH = path.join(REPO_ROOT, 'src/data/scienceAudioManifest.ts')
const API_URL = 'https://api.deepseek.com/v1/tools/tts'
const LESSON_SLUG = 'day-and-night'

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const optValue = (name) => {
  const eq = args.find((a) => a.startsWith(`${name}=`))
  return eq ? eq.slice(name.length + 1) : undefined
}

const DRY_RUN = flag('--dry-run')
const FORCE = flag('--force')
const PRUNE = flag('--prune')

function redact(msg, secret) {
  const s = String(msg)
  return secret ? s.split(secret).join('***REDACTED***') : s
}

function loadKeyFromEnvLocal() {
  if (process.env.TTS_API_KEY || process.env.DEEPSEEK_API_KEY) return
  const envPath = path.join(REPO_ROOT, '.env.local')
  if (!existsSync(envPath)) return
  try {
    process.loadEnvFile(envPath)
  } catch (err) {
    throw new Error(`读取 .env.local 失败：${err.message}`)
  }
}

function parseWavToMonoInt16(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('返回内容不是有效的 RIFF/WAVE 音频（可能为提前断流或错误响应）')
  }
  let offset = 12
  let fmt = null
  let dataBytes = null
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4)
    const declaredSize = buf.readUInt32LE(offset + 4)
    const remaining = buf.length - (offset + 8)
    const size =
      declaredSize === 0 || declaredSize === 0xffffffff || declaredSize > remaining
        ? id === 'data'
          ? remaining
          : declaredSize
        : declaredSize
    if (id === 'fmt ' && offset + 24 <= buf.length) {
      fmt = {
        audioFormat: buf.readUInt16LE(offset + 8),
        channels: buf.readUInt16LE(offset + 10),
        sampleRate: buf.readUInt32LE(offset + 12),
        bitsPerSample: buf.readUInt16LE(offset + 22),
      }
    } else if (id === 'data') {
      dataBytes = buf.subarray(offset + 8, offset + 8 + size)
    }
    if (dataBytes && fmt) break
    offset += 8 + size + (size % 2)
  }
  if (!fmt || !dataBytes || dataBytes.length === 0) {
    throw new Error('WAV 缺少 fmt 或 data 数据块')
  }
  if (fmt.audioFormat !== 1 && fmt.audioFormat !== 0xfffe) {
    throw new Error(`不支持的 WAV 编码格式：${fmt.audioFormat}（预期 PCM16）`)
  }
  if (fmt.bitsPerSample !== 16 || (fmt.channels !== 1 && fmt.channels !== 2)) {
    throw new Error(`不支持的位深/声道：${fmt.bitsPerSample}bit / ${fmt.channels}ch`)
  }
  const supportedRates = [16000, 22050, 24000, 32000, 44100, 48000]
  if (!supportedRates.includes(fmt.sampleRate)) {
    throw new Error(`编码器不支持的采样率：${fmt.sampleRate}`)
  }
  const frameBytes = 2 * fmt.channels
  const frames = Math.floor(dataBytes.length / frameBytes)
  const mono = new Int16Array(frames)
  for (let i = 0; i < frames; i++) {
    const base = i * frameBytes
    if (fmt.channels === 1) {
      mono[i] = dataBytes.readInt16LE(base)
    } else {
      const l = dataBytes.readInt16LE(base)
      const r = dataBytes.readInt16LE(base + 2)
      mono[i] = Math.round((l + r) / 2)
    }
  }
  return { samples: mono, sampleRate: fmt.sampleRate }
}

function normalizePcm(samples, targetRms = 0.1) {
  let sumSq = 0
  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i] / 32768
    sumSq += v * v
    if (Math.abs(v) > peak) peak = Math.abs(v)
  }
  const rms = Math.sqrt(sumSq / Math.max(1, samples.length))
  const gain = Math.min(targetRms / Math.max(rms, 1e-5), peak > 0 ? 0.89 / peak : 1, 4)
  const out = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) {
    out[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i] * gain)))
  }
  return out
}

function encodeMp3Mono(samples, sampleRate) {
  const encoder = new Mp3Encoder(1, sampleRate, 64)
  const parts = []
  const step = 1152 * 10
  for (let off = 0; off < samples.length; off += step) {
    const chunk = encoder.encodeBuffer(samples.subarray(off, Math.min(off + step, samples.length)))
    if (chunk.length > 0) parts.push(Buffer.from(chunk))
  }
  const tail = encoder.flush()
  if (tail.length > 0) parts.push(Buffer.from(tail))
  const out = Buffer.concat(parts)
  if (out.length < 500) throw new Error(`MP3 编码输出过小：${out.length} 字节`)
  let syncFound = false
  for (let i = 0; i < Math.min(256, out.length - 1); i++) {
    if (out[i] === 0xff && (out[i + 1] & 0xe0) === 0xe0) {
      syncFound = true
      break
    }
  }
  if (!syncFound) throw new Error('MP3 帧同步头校验失败')
  return out
}

async function fetchTtsWav(text, apiKey, attemptLabel) {
  const maxAttempts = 4
  let lastErr = null
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 120000)
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          voice_id: VOICE_ID_RUNTIME.current,
          format: 'wav',
          filter_markdown: true,
        }),
        signal: controller.signal,
      })
      if (res.status === 400) {
        const bodyText = (await res.text()).slice(0, 300)
        const err = new Error(`400 参数或内容审核未通过：${redact(bodyText, apiKey)}`)
        err.retryable = false
        throw err
      }
      if (!res.ok) {
        const bodyText = (await res.text()).slice(0, 300)
        const err = new Error(`HTTP ${res.status}：${redact(bodyText, apiKey)}`)
        err.retryable = res.status === 429 || res.status >= 500
        throw err
      }
      const arrayBuf = await res.arrayBuffer()
      const contentLength = Number(res.headers.get('content-length'))
      if (Number.isFinite(contentLength) && contentLength > 0 && arrayBuf.byteLength !== contentLength) {
        throw new Error(`响应字节不完整（收到 ${arrayBuf.byteLength}，预期 ${contentLength}）`)
      }
      return Buffer.from(arrayBuf)
    } catch (err) {
      lastErr = err
      const retryable = err.retryable !== false
      if (!retryable || attempt === maxAttempts) break
      const delay = Math.min(20000, 1500 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 500)
      console.log(`  [重试 ${attempt}/${maxAttempts - 1}] ${attemptLabel}：${redact(err.message, apiKey)}，${delay}ms 后重试`)
      await new Promise((r) => setTimeout(r, delay))
    } finally {
      clearTimeout(timer)
    }
  }
  throw new Error(`${attemptLabel} 合成失败：${redact(lastErr?.message || '未知错误', apiKey)}`)
}

const VOICE_ID_RUNTIME = { current: TTS_VOICE_DEFAULT }

function readExistingManifest() {
  if (!existsSync(MANIFEST_PATH)) return {}
  try {
    const code = readFileSync(MANIFEST_PATH, 'utf8')
    const match = code.match(/export const SCIENCE_AUDIO_MANIFEST = (\{[\s\S]*?\n\}) as const/)
    if (!match) return {}
    return JSON.parse(match[1])
  } catch {
    return {}
  }
}

function writeManifestFile(manifest) {
  const body = JSON.stringify(manifest, null, 2)
  const content = `// Auto-generated by scripts/generate-science-audio.mjs. Do not edit manually.
export interface ScienceAudioManifestEntry {
  src: string
  duration: number
  textHash: string
  voiceId: string
}

export const SCIENCE_AUDIO_VOICE_ID = '${VOICE_ID_RUNTIME.current}'

export const SCIENCE_AUDIO_MANIFEST = ${body} as const satisfies Record<string, ScienceAudioManifestEntry>
`
  return writeFile(MANIFEST_PATH, content, 'utf8')
}

async function main() {
  loadKeyFromEnvLocal()
  const voiceId = optValue('--voice') || process.env.TTS_VOICE_ID || TTS_VOICE_DEFAULT
  VOICE_ID_RUNTIME.current = voiceId
  const concurrency = Math.max(1, Math.min(10, Number(optValue('--concurrency') || process.env.TTS_CONCURRENCY || 4)))
  const maxBillingChars = Number(optValue('--max-chars') || process.env.TTS_MAX_BILLING_CHARS || 30000)

  const allClips = getAllDayNightSynthesisClips()
  const existing = readExistingManifest()

  const results = {}
  const planned = []
  let cachedCount = 0

  for (const clip of allClips) {
    const hash = narrationHash(clip.text, voiceId)
    const entry = existing[clip.id]
    const cachedFile = entry?.src ? path.join(REPO_ROOT, 'public', entry.src.replace(/^\//, '')) : ''
    const isFresh =
      !FORCE &&
      entry &&
      entry.voiceId === voiceId &&
      entry.textHash === hash &&
      cachedFile &&
      existsSync(cachedFile)
    if (isFresh) {
      results[clip.id] = entry
      cachedCount++
    } else {
      const safeId = clip.id.replace(/[^a-zA-Z0-9-_]/g, '-')
      const fileName = `${safeId}-${hash}.mp3`
      planned.push({
        clip,
        hash,
        relUrl: `${AUDIO_URL_BASE}/${fileName}`,
        filePath: path.join(AUDIO_PUBLIC_DIR, fileName),
        billingChars: billingCharsOf(clip.text),
      })
    }
  }

  const newBillingChars = planned.reduce((sum, item) => sum + item.billingChars, 0)
  const priceList = (newBillingChars / 10000) * 3
  const pricePromo = (newBillingChars / 10000) * 1.5

  console.log(`音色 voice_id：${voiceId}`)
  console.log(`课程 ${LESSON_SLUG} 共需 ${allClips.length} 段配音：命中缓存 ${cachedCount} 段，待合成 ${planned.length} 段`)
  console.log(
    `待合成计费字符约 ${newBillingChars}（汉字按 2 字符计），预计费用：刊例约 ¥${priceList.toFixed(3)}，5 折价约 ¥${pricePromo.toFixed(3)}`,
  )

  if (DRY_RUN) {
    for (const item of planned.slice(0, 6)) {
      console.log(`  示例 ${item.clip.id}：${item.clip.text.slice(0, 52)}…`)
    }
    console.log('（--dry-run 模式未发起任何 API 请求）')
    return
  }

  if (newBillingChars > maxBillingChars) {
    console.error(
      `超过单次预算上限：${newBillingChars} 计费字符 > ${maxBillingChars}。如确认需要，请用 --max-chars=${newBillingChars + 1000} 显式放宽。`,
    )
    process.exit(1)
  }

  if (planned.length > 0) {
    const keyEnvName = optValue('--key-env') || process.env.TTS_KEY_ENV
    const apiKey = keyEnvName ? process.env[keyEnvName] : process.env.TTS_API_KEY || process.env.DEEPSEEK_API_KEY
    if (!apiKey) {
      console.error(
        '未检测到 TTS_API_KEY 或 DEEPSEEK_API_KEY（也可用 --key-env=变量名 指定）。请在 .env.local 配置且不带 VITE_ 前缀。',
      )
      process.exit(1)
    }

    await mkdir(AUDIO_PUBLIC_DIR, { recursive: true })
    let cursor = 0
    let completedCount = 0
    let fatalError = null

    async function worker() {
      while (!fatalError && cursor < planned.length) {
        const item = planned[cursor++]
        const t0 = Date.now()
        try {
          const wav = await fetchTtsWav(item.clip.text, apiKey, item.clip.id)
          const { samples, sampleRate } = parseWavToMonoInt16(wav)
          const duration = samples.length / sampleRate
          const minExpected = Math.min(4, Math.max(0.8, item.clip.text.length * 0.05))
          if (duration < minExpected) {
            throw new Error(`${item.clip.id} 音频时长异常偏短（${duration.toFixed(2)}s，文案 ${item.clip.text.length} 字，疑似提前断流）`)
          }
          const mp3 = encodeMp3Mono(normalizePcm(samples), sampleRate)
          const tmpPath = `${item.filePath}.tmp-${process.pid}-${Math.floor(Math.random() * 1e6)}`
          await writeFile(tmpPath, mp3)
          await rename(tmpPath, item.filePath)
          results[item.clip.id] = {
            src: item.relUrl,
            duration: Number(duration.toFixed(3)),
            textHash: item.hash,
            voiceId,
          }
          completedCount++
          console.log(
            `  [${completedCount}/${planned.length}] OK ${item.clip.id}（${duration.toFixed(1)}s，${(mp3.length / 1024).toFixed(0)}KB，${((Date.now() - t0) / 1000).toFixed(1)}s）`,
          )
        } catch (err) {
          fatalError = err
        }
      }
    }

    const workers = Array.from({ length: Math.min(concurrency, planned.length) }, () => worker())
    await Promise.allSettled(workers)

    const ordered = {}
    for (const clip of [...allClips].sort((a, b) => a.id.localeCompare(b.id))) {
      if (results[clip.id]) ordered[clip.id] = results[clip.id]
    }
    await writeManifestFile(ordered)

    if (fatalError) {
      console.error(`部分合成失败，已保留成功结果与对应清单（下次重跑只补缺失片段）：${fatalError.message}`)
      process.exit(2)
    }
  }

  if (PRUNE) {
    const keepFiles = new Set(Object.values(results).map((e) => path.basename(e.src)))
    if (existsSync(AUDIO_PUBLIC_DIR)) {
      const files = await readdir(AUDIO_PUBLIC_DIR)
      for (const f of files) {
        if (f.endsWith('.mp3') && !keepFiles.has(f)) {
          await unlink(path.join(AUDIO_PUBLIC_DIR, f))
          console.log(`  [prune] 清理未引用音频 ${f}`)
        }
      }
    }
  }

  const ordered = {}
  for (const clip of [...allClips].sort((a, b) => a.id.localeCompare(b.id))) {
    if (results[clip.id]) ordered[clip.id] = results[clip.id]
  }
  if (planned.length === 0) {
    await writeManifestFile(ordered)
  }
  console.log(`完成：清单已写入 ${path.relative(REPO_ROOT, MANIFEST_PATH)}，共 ${Object.keys(ordered).length} 段。`)
}

main().catch((err) => {
  console.error(`脚本异常中止：${err.message}`)
  process.exit(1)
})
