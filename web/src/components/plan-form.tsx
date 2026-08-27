'use client'

import { useRef, useState, useTransition, type FormEvent } from 'react'
import { savePlan } from '@/app/actions/student'
import { inputCls, labelCls, btnPrimaryCls } from '@/components/ui'

/**
 * 学习计划表单（S6）：每日目标滑块 + 可选词库 + 标题。
 * 单活动计划：保存即 upsert（服务端找 ACTIVE 计划更新或新建）。
 */
export function PlanForm({
  wordlists,
  initial,
}: {
  wordlists: { listId: string; name: string }[]
  initial: { dailyTarget: number; wordListId: string | null; title: string }
}) {
  const [dailyTarget, setDailyTarget] = useState(initial.dailyTarget)
  const [wordListId, setWordListId] = useState(initial.wordListId ?? '')
  const [title, setTitle] = useState(initial.title)
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (pending) return
    startTransition(async () => {
      const res = await savePlan({ dailyTarget, wordListId: wordListId || null, title })
      setMessage(res.ok ? '计划已保存' : res.error ?? '保存失败')
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setMessage(null), 2500)
    })
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label className={labelCls} htmlFor="plan-title">计划名称</label>
        <input
          id="plan-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputCls + ' w-full'}
          placeholder="我的自学计划"
        />
      </div>

      <div>
        <label className={labelCls} htmlFor="plan-list">词库来源（可选，留空=不限词库）</label>
        <select id="plan-list" value={wordListId} onChange={(e) => setWordListId(e.target.value)} className={inputCls + ' w-full'}>
          <option value="">不限词库</option>
          {wordlists.map((l) => (
            <option key={l.listId} value={l.listId}>{l.name}</option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label className={labelCls} htmlFor="plan-target">每日目标词数</label>
          <span className="text-sm font-semibold tabular-nums text-brand-600" data-daily-target>{dailyTarget} 词</span>
        </div>
        <input
          id="plan-target"
          type="range"
          min={5}
          max={50}
          step={5}
          value={dailyTarget}
          onChange={(e) => setDailyTarget(Number(e.target.value))}
          className="w-full accent-brand-600"
        />
        <div className="mt-1 flex justify-between text-xs text-slate-400">
          <span>5</span>
          <span>50</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={btnPrimaryCls}>
          保存计划
        </button>
        {message && <span className="text-sm text-slate-500">{message}</span>}
      </div>
    </form>
  )
}
