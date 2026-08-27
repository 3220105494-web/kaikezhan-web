/**
 * WebAudio 合成音效（无需音频文件，离线可用，纯客户端）：
 * - knock（斩）：短促"唰"的下滑噪声 + 剑刃余韵，对标百词斩斩词手感
 * - correct（答对）：轻柔短促的"叮"
 * - done（完成）：上行三音祝贺（C5 E5 G5）
 * - error（答错）：柔和下降两音
 */
export function playChime(type: 'knock' | 'done' | 'error' | 'correct' = 'knock'): void {
  if (typeof window === 'undefined') return
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})

    const now = ctx.currentTime
    if (type === 'knock') {
      slash(ctx, now)
    } else if (type === 'correct') {
      tone(ctx, now, 880, 'sine', 0.09, 0, 0.12)
    } else if (type === 'done') {
      tone(ctx, now, 523.25, 'sine', 0.16, 0, 0.16)
      tone(ctx, now, 659.25, 'sine', 0.16, 0.12, 0.16)
      tone(ctx, now, 783.99, 'sine', 0.16, 0.24, 0.32)
    } else {
      // error：柔和下降两音
      tone(ctx, now, 392.0, 'triangle', 0.09, 0, 0.12)
      tone(ctx, now, 329.63, 'triangle', 0.09, 0.12, 0.16)
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {})
    }, 1200)
  } catch {
    /* 音效失败静默，不影响功能 */
  }
}

/** 单个振荡音：快速起音 + 指数衰减 */
function tone(
  ctx: AudioContext,
  now: number,
  freq: number,
  type: OscillatorType,
  vol: number,
  at: number,
  dur: number,
): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, now + at)
  gain.gain.exponentialRampToValueAtTime(vol, now + at + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + at + dur)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now + at)
  osc.stop(now + at + dur + 0.05)
}

/** 斩：噪声经带通滤波频率下滑（唰）+ 高音剑刃余韵（shing） */
function slash(ctx: AudioContext, now: number): void {
  const dur = 0.16
  const bufferSize = Math.floor(ctx.sampleRate * dur)
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1

  const src = ctx.createBufferSource()
  src.buffer = buffer
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.value = 1.0
  bp.frequency.setValueAtTime(5200, now)
  bp.frequency.exponentialRampToValueAtTime(420, now + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, now)
  g.gain.exponentialRampToValueAtTime(0.5, now + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
  src.connect(bp)
  bp.connect(g)
  g.connect(ctx.destination)
  src.start(now)
  src.stop(now + dur)

  // 剑刃余韵
  tone(ctx, now, 2600, 'triangle', 0.1, dur * 0.6, 0.2)
  tone(ctx, now, 1300, 'triangle', 0.07, dur * 0.75, 0.22)
}
