import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getActivePlan } from '@/server/student'
import { PlanForm } from '@/components/plan-form'
import { PageHeader, btnPrimaryCls } from '@/components/ui'

export default async function PlanPage() {
  const user = await requireUser()
  const [plan, wordlists] = await Promise.all([
    getActivePlan(user.id),
    prisma.wordList.findMany({ select: { listId: true, name: true }, orderBy: { listId: 'asc' } }),
  ])

  return (
    <div className="space-y-6">
      <PageHeader title="学习计划" desc="设定每日目标词数，随时拖动滑块即时调整" />
      <div className="max-w-xl rounded-xl border border-slate-200/70 bg-white p-6">
        <PlanForm
          wordlists={wordlists}
          initial={{ dailyTarget: plan?.dailyTarget ?? 15, wordListId: plan?.wordListId ?? null, title: plan?.title ?? '我的自学计划' }}
        />
        {plan && (
          <Link
            href="/study"
            className={btnPrimaryCls + ' mt-4 w-full justify-center'}
            data-testid="plan-goto-learn"
          >
            开始今日过关
          </Link>
        )}
      </div>
    </div>
  )
}
