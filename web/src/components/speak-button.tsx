'use client'

import { useEffect, useState } from 'react'
import { audioUrl, usePronunciation } from './pronunciation'
import { SpeakerIcon } from './icons'
import { emitSpeech, subscribeSpeech } from '@/lib/speech-status'

/**
 * 发音按钮：播放 edge-tts 本地 mp3（不依赖浏览器 TTS）。
 * 喇叭图标后带三条声波条，播放时上下跳动（全局同步：任何语音播放都会点亮）。
 */
export function SpeakButton({ text, label }: { text: string; label?: string }) {
  const { accent } = usePronunciation()
  const [speaking, setSpeaking] = useState(false)

  // 订阅全局朗读状态：例句自动朗读/答错自动读等也同步点亮本按钮声波
  useEffect(() => subscribeSpeech(setSpeaking), [])

  function speak() {
    if (typeof window === 'undefined') return
    const audio = new Audio(audioUrl(text, accent))
    const done = () => {
      setSpeaking(false)
      emitSpeech(false)
    }
    audio.onerror = done
    audio.onended = done
    setSpeaking(true)
    emitSpeech(true)
    audio.play().catch(done)
  }

  return (
    <button
      type='button'
      onClick={speak}
      aria-label={label || '播放发音'}
      title={label || '播放发音'}
      className={
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 transition ' +
        (speaking
          ? 'border-brand-300 bg-brand-50 text-brand-600'
          : 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-brand-600')
      }
    >
      <SpeakerIcon className='h-4 w-4' />
      <span className='flex h-3.5 items-end gap-[2px]' aria-hidden>
        <span className={'speak-bar w-[3px] h-full rounded-full bg-current ' + (speaking ? 'speak-wave' : '')} style={{ animationDelay: '0ms' }} />
        <span className={'speak-bar w-[3px] h-full rounded-full bg-current ' + (speaking ? 'speak-wave' : '')} style={{ animationDelay: '140ms' }} />
        <span className={'speak-bar w-[3px] h-full rounded-full bg-current ' + (speaking ? 'speak-wave' : '')} style={{ animationDelay: '280ms' }} />
      </span>
      {label ? <span className='text-xs font-medium'>{label}</span> : null}
    </button>
  )
}
