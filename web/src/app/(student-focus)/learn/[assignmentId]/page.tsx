import { notFound } from 'next/navigation'
import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getLearnQueue } from '@/server/queue'
import { LearnFlow } from '@/components/learn-flow'
import { PageHeader } from '@/components/ui'

export default async function LearnPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const user = await requireUser()
  const { assignmentId } = await params

  // 越权防护：课课练必须属于学生所在班级
  const assignment = await prisma.assignment.findFirst({
    where: {
      id: assignmentId,
      status: 'ACTIVE',
      class: { members: { some: { studentId: user.id } } },
    },
    select: { id: true, title: true },
  })
  if (!assignment) notFound()

  const queue = await getLearnQueue(user.id, assignment.id)

  if (queue.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={assignment.title} />
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200/70 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold">新词已全部学过</h2>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/dashboard" className="rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50">返回首页</Link>
            <Link href="/review" className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700">去复习</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title={assignment.title} />
      <LearnFlow assignmentId={assignment.id} assignmentTitle={assignment.title} words={queue} />
    </div>
  )
}
