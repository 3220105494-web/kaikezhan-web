import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getDueReviews } from '@/server/queue'
import { ReviewFlow } from '@/components/review-flow'
import { PageHeader } from '@/components/ui'

export default async function ReviewPage() {
  const user = await requireUser()
  const queue = await getDueReviews(user.id)

  if (queue.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="今日复习" desc="FSRS 到期的复习词会出现在这里" />
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200/70 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold">今天没有到期的复习词</h2>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/dashboard" className="rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50">返回首页</Link>
            <Link href="/self-study" className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700">自学新词</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="今日复习" desc={'共 ' + queue.length + ' 词到期'} />
      <ReviewFlow words={queue} />
    </div>
  )
}
