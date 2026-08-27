import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getWordbookDueReviews } from '@/server/queue'
import { ReviewFlow } from '@/components/review-flow'
import { PageHeader } from '@/components/ui'

export default async function WordbookReviewPage() {
  const user = await requireUser()
  const queue = await getWordbookDueReviews(user.id)

  if (queue.length === 0) {
    return (
      <div className='space-y-6'>
        <PageHeader title='生词本复习' desc='生词本中到期的词会出现在这里' />
        <div className='mx-auto max-w-md rounded-2xl border border-slate-200/70 bg-white p-10 text-center'>
          <p className='text-4xl'>📖</p>
          <h2 className='mt-3 text-lg font-semibold'>生词本暂无到期词</h2>
          <p className='mt-2 text-sm text-slate-500'>继续收藏新词，学习后到期再来复习</p>
          <div className='mt-6 flex justify-center gap-3'>
            <Link href='/wordbook' className='rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50'>返回生词本</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      <PageHeader title='生词本复习' desc={'共 ' + queue.length + ' 词到期'} />
      <ReviewFlow words={queue} />
    </div>
  )
}
