import { notFound } from 'next/navigation'
import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getSelfStudyQueue } from '@/server/student'
import { LearnFlow } from '@/components/learn-flow'
import { PageHeader } from '@/components/ui'

export default async function SelfStudyLearnPage({ params }: { params: Promise<{ listId: string }> }) {
  const user = await requireUser()
  const { listId } = await params

  const result = await getSelfStudyQueue(user.id, listId)
  if (!result) notFound()

  if (result.words.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={result.name} />
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200/70 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold">这个词库已全部学过</h2>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/self-study" className="rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50">换个词库</Link>
            <Link href="/review" className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700">去复习</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title={result.name} />
      <LearnFlow assignmentId="" assignmentTitle={result.name} words={result.words} />
    </div>
  )
}
