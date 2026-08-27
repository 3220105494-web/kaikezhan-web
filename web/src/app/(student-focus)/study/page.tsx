import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getPlanSession } from '@/server/student'
import { LearnFlow } from '@/components/learn-flow'
import { PageHeader } from '@/components/ui'

/** 今日过关：按学习计划（词源+每日目标）直接开始，无需再选词 */
export default async function StudyPage() {
  const user = await requireUser()
  const session = await getPlanSession(user.id)

  if (!session) {
    return (
      <div className="space-y-6">
        <PageHeader title="今日过关" desc="按学习计划直接开始背词" />
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200/70 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold">还没有学习计划</h2>
          <Link href="/plan" className="mt-6 inline-block rounded-lg bg-brand-600 px-5 py-2 text-sm text-white hover:bg-brand-700">
            去设置计划
          </Link>
        </div>
      </div>
    )
  }

  if (session.words.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="今日过关" desc={session.title} />
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200/70 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold">今天的词已经全部学过了</h2>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/review" className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700">去复习</Link>
            <Link href="/self-study" className="rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50">自学选词</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="今日过关"
        desc={session.title + ' · 今日 ' + session.words.length + ' 词（每日目标 ' + session.dailyTarget + ' 词）'}
      />
      <LearnFlow assignmentId="" assignmentTitle={'今日过关 · ' + session.title} words={session.words} />
    </div>
  )
}
