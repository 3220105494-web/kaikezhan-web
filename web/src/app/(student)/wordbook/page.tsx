import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getRecentAttempts, getWordbook, getWordbookPlan } from '@/server/student'
import { FavoriteStar } from '@/components/favorite-star'
import { ProficiencyDot } from '@/components/proficiency-dot'
import { formatDue } from '@/lib/due'
import { PageHeader, EmptyState } from '@/components/ui'

export default async function WordbookPage() {
  const user = await requireUser()
  const rows = await getWordbook(user.id)
  const plan = await getWordbookPlan(user.id)
  const logs = await getRecentAttempts(user.id, rows.map((r) => r.wordId))

  return (
    <div className='space-y-6'>
      <PageHeader title='生词本' desc='手动收藏想重点记的词，含背诵计划表' />

      {plan.total > 0 && (
        <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
          <div className='rounded-xl border border-slate-200/70 bg-white p-4 text-center'>
            <p className='text-2xl font-semibold tabular-nums text-emerald-600'>{plan.knocked}</p>
            <p className='mt-0.5 text-xs text-slate-400'>已斩</p>
          </div>
          <div className='rounded-xl border border-slate-200/70 bg-white p-4 text-center'>
            <p className='text-2xl font-semibold tabular-nums text-brand-600'>{plan.dueToday}</p>
            <p className='mt-0.5 text-xs text-slate-400'>今天到期</p>
          </div>
          <div className='rounded-xl border border-slate-200/70 bg-white p-4 text-center'>
            <p className='text-2xl font-semibold tabular-nums text-amber-500'>{plan.dueSoon}</p>
            <p className='mt-0.5 text-xs text-slate-400'>3 天内</p>
          </div>
          <div className='rounded-xl border border-slate-200/70 bg-white p-4 text-center'>
            <p className='text-2xl font-semibold tabular-nums text-slate-600'>{plan.later}</p>
            <p className='mt-0.5 text-xs text-slate-400'>待学·更久</p>
          </div>
        </div>
      )}

      {plan.dueToday > 0 && (
        <Link href='/wordbook-review' className='block rounded-xl bg-brand-600 py-3 text-center text-sm font-medium text-white transition hover:bg-brand-700'>
          复习生词本（{plan.dueToday} 词到期）
        </Link>
      )}

      <div className='overflow-hidden rounded-xl border border-slate-200/70 bg-white'>
        {rows.length === 0 ? (
          <EmptyState text='生词本还是空的' sub='在词库 / 学习流里点右上角 ☆ 星标即可收藏' />
        ) : (
          <ul className='divide-y divide-slate-100'>
            {rows.map((r) => (
              <li key={r.wordId} className='flex items-center justify-between px-4 py-3'>
                <div className='flex min-w-0 items-center gap-2.5'>
                  <ProficiencyDot
                    wordId={r.wordId}
                    status={r.status}
                    wrongCount={r.wrongCount}
                    fsrsDue={r.fsrsDue ? r.fsrsDue.toISOString() : null}
                    recentLogs={logs.get(r.wordId) ?? []}
                  />
                  <div className='min-w-0'>
                    <span className='font-medium text-slate-800'>{r.word}</span>
                    <p className='mt-0.5 truncate text-xs text-slate-400'>{r.translation}</p>
                  </div>
                </div>
                <div className='flex shrink-0 items-center gap-3'>
                  <span className='text-xs text-slate-400'>{formatDue(r.fsrsDue ? r.fsrsDue.toISOString() : null)}</span>
                  <FavoriteStar wordId={r.wordId} favorited />
                  <Link href='/review' className='rounded-lg border border-brand-200 px-2.5 py-1 text-xs text-brand-600 hover:bg-brand-50'>去复习</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
