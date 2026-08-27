import { requireUser } from '@/lib/auth'
import { getStudentArchive, type ArchiveRow } from '@/server/student'
import { PageHeader, EmptyState, ProgressBar } from '@/components/ui'

/** 按课课练日期推导学期（学年以 9 月开学为界）：8~12 月=本学期上学期，1 月=上学期收尾，2~7 月=下学期 */
function semesterOf(d: Date): string {
  const y = d.getFullYear()
  const m = d.getMonth() + 1
  if (m >= 8) return y + ' 学年上学期'
  if (m === 1) return (y - 1) + ' 学年上学期'
  return (y - 1) + ' 学年下学期'
}

export default async function ArchivePage() {
  const user = await requireUser()
  const rows = await getStudentArchive(user.id)

  const groups = new Map<string, ArchiveRow[]>()
  for (const r of rows) {
    const key = semesterOf(r.dueDate ?? r.createdAt)
    const arr = groups.get(key) ?? []
    arr.push(r)
    groups.set(key, arr)
  }

  return (
    <div className="space-y-6">
      <PageHeader title="个人资料库" desc="按学期查看每份课课练的完成度、斩词数与正确率" />
      {rows.length === 0 ? (
        <EmptyState text="还没有课课练记录" sub="完成老师发布的课课练后会出现在这里" />
      ) : (
        [...groups.entries()].map(([sem, list]) => (
          <section key={sem}>
            <h2 className="mb-3 text-sm font-medium text-slate-700">{sem}</h2>
            <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-white">
              <ul className="divide-y divide-slate-100">
                {list.map((r) => {
                  const pct = r.totalWords === 0 ? 0 : Math.round((r.learnedWords / r.totalWords) * 100)
                  return (
                    <li key={r.assignmentId} className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-slate-800">{r.title}</span>
                          <span className="ml-2 text-xs text-slate-400">{r.className}</span>
                          {r.status === 'CLOSED' && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">已关闭</span>}
                        </div>
                        <span className="text-xs tabular-nums text-slate-400">
                          {r.learnedWords}/{r.totalWords} 词 · 已斩 {r.knockedWords} · 正确率 {Math.round(r.accuracy * 100)}%
                        </span>
                      </div>
                      <ProgressBar pct={pct} className="mt-2" />
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>
        ))
      )}
    </div>
  )
}
