'use client'

import { usePronunciation, type Accent } from './pronunciation'

/** 美音/英音分段开关（放在学生端侧边栏） */
export function AccentToggle() {
  const { accent, setAccent } = usePronunciation()
  const options: { key: Accent; label: string }[] = [
    { key: 'us', label: '美音' },
    { key: 'uk', label: '英音' },
  ]
  return (
    <div className="flex w-full rounded-lg border border-slate-200 p-0.5 text-xs" data-testid="accent-toggle">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => setAccent(o.key)}
          aria-pressed={accent === o.key}
          className={`flex-1 rounded-md py-1 text-center font-medium transition ${
            accent === o.key ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
