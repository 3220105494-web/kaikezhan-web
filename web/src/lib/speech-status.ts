type Listener = (speaking: boolean) => void
const listeners = new Set<Listener>()

/** 订阅全局「正在朗读」状态（SpeakButton 用它同步喇叭声波动画） */
export function subscribeSpeech(fn: Listener): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** 广播朗读开始/结束（speakWord / speakExample 与 SpeakButton 共用，保证所有语音播放都点亮图标） */
export function emitSpeech(speaking: boolean): void {
  listeners.forEach((fn) => fn(speaking))
}
