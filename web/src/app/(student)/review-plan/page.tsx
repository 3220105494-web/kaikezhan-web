import { requireUser } from '@/lib/auth'
import { getReviewPlan } from '@/server/student'
import { formatDue } from '@/lib/due'
import { PageHeader, EmptyState } from '@/components/ui'

export default async function ReviewPlanPage() {
  const user = await requireUser()
  const plan = await getReviewPlan(user.id)
  const buckets = [
    { label: '今天到期', rows: plan.today, dot: 'bg-red-500' },
    { label: '明天', rows: plan.tomorrow, dot: 'bg-amber-400' },
    { label: '3 天内', rows: plan.within3, dot: 'bg-yellow-300' },
    { label: '本周', rows: plan.thisWeek, dot: 'bg-brand-300' },
    { label: '更久之后', rows: plan.later, dot: 'bg-slate-300' },
  ]
  const total = buckets.reduce((s, b) => s + b.rows.length, 0)

  return (
    <div className="space-y-6">
      <PageHeader title="复习计划" desc={'按遗忘曲线（FSRS）排期，共 ' + total + ' 词待复习'} />
      {total === 0 ? (
        <EmptyState text="没有待复习的词" sub="新学的词明天会进入复习计划" />
      ) : (
        buckets.map((b) => (
          <section key={b.label} className="overflow-hidden rounded-xl border border-slate-200/70 bg-white">
            <p className="border-b border-slate-100 px-4 py-2.5 text-sm font-medium text-slate-700">
              <span className={'mr-2 inline-block h-2 w-2 rounded-full ' + b.dot} />
              {b.label}
              <span className="ml-1 text-xs tabular-nums text-slate-400">{b.rows.length} 词</span>
            </p>
            {b.rows.length === 0 ? (
              <p className="px-4 py-3 text-sm text-slate-400">暂无</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {b.rows.map((r) => (
                  <li key={r.wordId} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="font-medium text-slate-800">{r.word}</span>
                      <span className="ml-2 text-xs text-slate-400">{r.translation}</span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-slate-400">{formatDue(r.fsrsDue.toISOString())}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))
      )}
    </div>
  )
}
