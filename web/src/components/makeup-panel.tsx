'use client'

import { useTransition } from 'react'
import { makeupCheckIn } from '@/app/actions/student'

/** 补签面板（S9）：近 7 天错过的日期 + 剩余额度 */
export function MakeupPanel({ candidates, remaining }: { candidates: string[]; remaining: number }) {
  const [pending, startTransition] = useTransition()

  if (candidates.length === 0) {
    return <p className="text-sm text-slate-400">近 7 天没有可补签的日期</p>
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-400">
        本月剩余补签额度 <span className="font-semibold tabular-nums text-brand-600">{remaining}</span> 次
      </p>
      <div className="flex flex-wrap gap-2">
        {candidates.map((date) => (
          <button
            key={date}
            type="button"
            disabled={pending || remaining <= 0}
            onClick={() =>
              startTransition(async () => {
                await makeupCheckIn({ date })
              })
            }
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-brand-200 hover:text-brand-600 disabled:opacity-50"
            data-makeup-date={date}
          >
            补签 {date.slice(5)}
          </button>
        ))}
      </div>
    </div>
  )
}
