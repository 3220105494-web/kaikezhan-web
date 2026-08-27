import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { getSelfStudyCatalog, type SelfStudyList } from '@/server/student'
import { PageHeader, EmptyState } from '@/components/ui'

export default async function SelfStudyPage() {
  const user = await requireUser()
  const lists = await getSelfStudyCatalog()

  const kaogang = lists.filter((l) => l.type === 'KAOGANG')
  const textbook = lists.filter((l) => l.type === 'TEXTBOOK')
  const volumes = [...new Set(textbook.map((l) => l.volume).filter(Boolean) as string[])].sort()

  return (
    <div className="space-y-6">
      <PageHeader title="自学选词" />

      {lists.length === 0 ? (
        <EmptyState text="暂无可用词库" />
      ) : (
        <div className="space-y-6">
          {/* 考纲库 */}
          <section>
            <h2 className="mb-3 text-sm font-medium text-slate-700">考纲库</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {kaogang.map((l) => (
                <ListCard key={l.listId} l={l} />
              ))}
            </div>
          </section>

          {/* 教材单元库（按册分组） */}
          {volumes.map((vol) => {
            const unitLists = textbook.filter((l) => l.volume === vol)
            return (
              <section key={vol}>
                <h2 className="mb-3 text-sm font-medium text-slate-700">
                  教材 · {vol} <span className="text-xs text-slate-400">（{vol === '9' ? '2012 旧版' : '2024 新版'}）</span>
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {unitLists.map((l) => (
                    <ListCard key={l.listId} l={l} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ListCard({ l }: { l: SelfStudyList }) {
  return (
    <Link
      href={`/self-study/${l.listId}`}
      className="group flex items-center justify-between rounded-xl border border-slate-200/70 bg-white p-4 transition hover:border-brand-200"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-slate-800">{l.name}</p>
        <p className="mt-0.5 text-xs tabular-nums text-slate-400">{l.wordCount} 词</p>
      </div>
      <span className="shrink-0 text-xs font-medium text-brand-600 opacity-0 transition group-hover:opacity-100">开始学习 →</span>
    </Link>
  )
}
