'use client'

import { useState, useTransition } from 'react'
import { reReviewWrong } from '@/app/actions/student'

export interface RecentAttempt {
  correct: boolean
  questionType: string
  reviewedAt: string
}

const LEVEL_META: Record<string, { label: string; cls: string }> = {
  green: { label: '牢固', cls: 'bg-emerald-500' },
  yellow: { label: '需巩固', cls: 'bg-amber-400' },
  red: { label: '易错', cls: 'bg-red-500' },
  grey: { label: '未学', cls: 'bg-slate-300' },
}

function dotLevel(status: string | null, wrongCount: number, fsrsDue: string | null): string {
  if (!status || status === 'NEW') return 'grey'
  if (status === 'KNOCKED') return 'green'
  if (wrongCount >= 3) return 'red'
  if (status === 'REVIEWING' && fsrsDue) {
    const t = new Date(fsrsDue).getTime()
    const days = Math.ceil((t - Date.now()) / 86400000)
    if (!Number.isNaN(days) && days > 3) return 'green'
  }
  return 'yellow'
}

import { formatDue } from '@/lib/due'

export { formatDue }

const TYPE_LABEL: Record<string, string> = { DEFINITION: '释义', SPELL: '拼写', SOUND: '听音', IMAGE: '看图' }

/** 三色熟练度圆点：点开看近3次作答 + 下次复习 + 加推复习 */
export function ProficiencyDot({
  wordId,
  status,
  wrongCount,
  fsrsDue,
  recentLogs,
}: {
  wordId: string
  status: string | null
  wrongCount: number
  fsrsDue: string | null
  recentLogs: RecentAttempt[]
}) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const level = dotLevel(status, wrongCount, fsrsDue)
  const meta = LEVEL_META[level]

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={'熟练度：' + meta.label}
        title={meta.label + ' · 下次复习：' + formatDue(fsrsDue)}
        className={'h-3 w-3 shrink-0 rounded-full ' + meta.cls}
      />
      {open && (
        <span className="absolute right-0 top-5 z-20 w-56 rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
          <p>
            掌握度：<span className="font-medium">{meta.label}</span>
            <span className="ml-2 text-slate-400">下次复习：{formatDue(fsrsDue)}</span>
          </p>
          <p className="mt-2 text-slate-400">近 3 次作答：</p>
          {recentLogs.length === 0 ? (
            <p className="text-slate-400">暂无记录</p>
          ) : (
            recentLogs.map((l, i) => (
              <p key={i} className={l.correct ? 'text-emerald-600' : 'text-red-500'}>
                {l.correct ? '答对' : '答错'} · {TYPE_LABEL[l.questionType] ?? l.questionType} · {l.reviewedAt.slice(0, 10)}
              </p>
            ))
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(async () => { await reReviewWrong({ wordId }); setOpen(false) })}
            className="mt-2 w-full rounded-md border border-brand-200 px-2 py-1 text-brand-600 hover:bg-brand-50 disabled:opacity-50"
          >
            加推复习
          </button>
        </span>
      )}
    </span>
  )
}
