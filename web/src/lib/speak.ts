import { audioUrl, sentenceAudioUrl, type Accent } from '@/components/pronunciation'
import { emitSpeech } from './speech-status'

/**
 * 发音播放：全部走 edge-tts 本地 mp3（单词 3287 词、例句 2219 词均已全量生成），
 * 不依赖浏览器 speechSynthesis（已删除机械 TTS 兜底）。
 * mp3 缺失/失败时静默（emitSpeech(false)），不影响学习流。
 */

/** 朗读例句：mp3 按所属词定位（audio/sent/<声线>/<词>.mp3） */
export function speakExample(word: string, accent: Accent): void {
  if (typeof window === 'undefined') return
  try {
    emitSpeech(true)
    const audio = new Audio(sentenceAudioUrl(word, accent))
    const done = () => emitSpeech(false)
    audio.onerror = done
    audio.onended = done
    audio.play().catch(done)
  } catch {
    emitSpeech(false)
  }
}

/** 朗读单词：audio/<声线>/<词>.mp3 */
export function speakWord(text: string, accent: Accent): void {
  if (typeof window === 'undefined') return
  try {
    emitSpeech(true)
    const audio = new Audio(audioUrl(text, accent))
    const done = () => emitSpeech(false)
    audio.onerror = done
    audio.onended = done
    audio.play().catch(done)
  } catch {
    emitSpeech(false)
  }
}
