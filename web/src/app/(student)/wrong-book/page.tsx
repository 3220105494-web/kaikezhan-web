import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getWrongBook } from '@/server/student'
import { WrongWordActions } from '@/components/wrong-word-actions'
import { PageHeader, EmptyState } from '@/components/ui'

export default async function WrongBookPage() {
  const user = await requireUser()
  const rows = await getWrongBook(user.id)

  return (
    <div className="space-y-6">
      <PageHeader title="错题本" desc="累计答错 3 次及以上的词会自动收录；重新复习答对 3 轮即可斩掉并移出" />

      <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-white">
        {rows.length === 0 ? (
          <EmptyState text="暂无错题" sub="连续答错会自动收录到这里" />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-xs text-slate-500">
                <th className="px-4 py-2.5 font-medium">单词</th>
                <th className="px-4 py-2.5 font-medium">释义</th>
                <th className="px-4 py-2.5 font-medium">累计答错</th>
                <th className="px-4 py-2.5 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.wordId} className="border-b border-slate-100">
                  <td className="px-4 py-2.5 font-medium text-slate-800">{r.word}</td>
                  <td className="px-4 py-2.5 text-slate-500">{r.translation}</td>
                  <td className="px-4 py-2.5 tabular-nums text-red-500">{r.totalWrong} 次</td>
                  <td className="px-4 py-2.5 text-right">
                    <WrongWordActions wordId={r.wordId} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {rows.length > 0 && (
        <p className="text-xs text-slate-400">
          提示：点击「重新复习」后，该词会立即进入 <Link href="/review" className="text-brand-600 hover:underline">复习队列</Link>。
        </p>
      )}
    </div>
  )
}
