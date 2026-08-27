'use client'

import { usePronunciation } from './pronunciation'

/** 纯文字模式开关（C3）：关闭听音辨义等非文字辅助 */
export function TextOnlyToggle() {
  const { textOnly, setTextOnly } = usePronunciation()
  return (
    <button
      type="button"
      onClick={() => setTextOnly(!textOnly)}
      aria-pressed={textOnly}
      data-testid="textonly-toggle"
      className={
        'flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ' +
        (textOnly ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50')
      }
    >
      <span>纯文字模式</span>
      <span className={'rounded-full px-2 py-0.5 ' + (textOnly ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-400')}>
        {textOnly ? '开' : '关'}
      </span>
    </button>
  )
}
