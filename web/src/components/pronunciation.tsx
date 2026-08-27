'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

/** 口音：美音 / 英音（用户拍板 us-aria + uk-sonia） */
export type Accent = 'us' | 'uk'

const VOICE_DIR: Record<Accent, string> = { us: 'us-aria', uk: 'uk-sonia' }

interface PronunciationValue {
  accent: Accent
  setAccent: (a: Accent) => void
  /** 纯文字模式（C3）：关闭听音辨义等"非文字辅助"，强制释义四选一 */
  textOnly: boolean
  setTextOnly: (v: boolean) => void
}

const Ctx = createContext<PronunciationValue | null>(null)

/** 口音偏好：设备级 UI 偏好，存 localStorage（不进数据库） */
export function PronunciationProvider({ children }: { children: ReactNode }) {
  const [accent, setAccentState] = useState<Accent>('us')
  const [textOnly, setTextOnlyState] = useState(false)

  useEffect(() => {
    const saved = window.localStorage.getItem('accent')
    if (saved === 'us' || saved === 'uk') setAccentState(saved)
    if (window.localStorage.getItem('textOnly') === '1') setTextOnlyState(true)
  }, [])

  function setAccent(a: Accent) {
    setAccentState(a)
    window.localStorage.setItem('accent', a)
  }

  function setTextOnly(v: boolean) {
    setTextOnlyState(v)
    window.localStorage.setItem('textOnly', v ? '1' : '0')
  }

  return <Ctx.Provider value={{ accent, setAccent, textOnly, setTextOnly }}>{children}</Ctx.Provider>
}

export function usePronunciation(): PronunciationValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePronunciation must be used within PronunciationProvider')
  return v
}

/** 与 data/scripts/generate_audio.py 的 sanitize 完全一致：小写 + 非字母数字转下划线 */
export function sanitizeWord(word: string): string {
  const s = word.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  return s || 'word'
}

/** 由单词文本推导 mp3 路径（文件名是单词的纯函数，不落库） */
export function audioUrl(word: string, accent: Accent): string {
  return '/audio/' + VOICE_DIR[accent] + '/' + sanitizeWord(word) + '.mp3'
}

/** 由单词文本推导「例句」mp3 路径（sent 子目录，文件名仍是该词的纯函数） */
export function sentenceAudioUrl(word: string, accent: Accent): string {
  return '/audio/sent/' + VOICE_DIR[accent] + '/' + sanitizeWord(word) + '.mp3'
}
