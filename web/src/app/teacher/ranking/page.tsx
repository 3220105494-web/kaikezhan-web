import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { getClassRanking, getTeacherClasses, type RankingRow } from '@/server/progress'
import { PageHeader, EmptyState, tableCls, thCls, tdCls } from '@/components/teacher/ui'
import { ChevronRightIcon } from '@/components/icons'
import { RankingClassSelect } from '@/components/teacher/ranking-class-select'

type Metric = 'days' | 'words' | 'knocked'
const METRICS: { key: Metric; label: string }[] = [
  { key: 'days', label: '打开天数' },
  { key: 'words', label: '打卡单词总数' },
  { key: 'knocked', label: '完成情况（已斩）' },
]

function sortRows(rows: RankingRow[], metric: Metric, asc: boolean): RankingRow[] {
  return [...rows].sort((a, b) => (asc ? a[metric] - b[metric] : b[metric] - a[metric]))
}

export default async function TeacherRankingPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; sort?: string; order?: string }>
}) {
  const user = await requireRole('TEACHER')
  const { classId: rawClassId, sort: rawSort, order: rawOrder } = await searchParams
  const classes = await getTeacherClasses(user.id)
  const classId = rawClassId && classes.some((c) => c.id === rawClassId) ? rawClassId : classes[0]?.id ?? ''
  const metric: Metric = METRICS.some((m) => m.key === rawSort) ? (rawSort as Metric) : 'words'
  const asc = rawOrder === 'asc'

  const rows = classId ? sortRows(await getClassRanking(classId, user.id), metric, asc) : []

  return (
    <div>
      <PageHeader
        title="打卡排名"
        desc="班级学生按打卡情况排名，点表头切换升/降序"
        actions={<RankingClassSelect classes={classes} current={classId} />}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
        {rows.length === 0 ? (
          <EmptyState text="该班级暂无学生" sub="在班级管理里批量建号或让学生用邀请码入班" />
        ) : (
          <table className={tableCls}>
            <thead>
              <tr>
                <th className={thCls + ' w-12'}>#</th>
                <th className={thCls}>学生</th>
                {METRICS.map((m) => (
                  <th key={m.key} className={thCls + ' text-right'}>
                    <Link
                      href={'/teacher/ranking?classId=' + classId + '&sort=' + m.key + '&order=' + (metric === m.key && !asc ? 'asc' : 'desc')}
                      className={'inline-flex items-center gap-1 ' + (metric === m.key ? 'font-semibold text-brand-600' : '')}
                    >
                      {m.label}
                      {metric === m.key && <span>{asc ? '↑' : '↓'}</span>}
                    </Link>
                  </th>
                ))}
                <th className={thCls + ' text-right'}>详情</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.studentId} className="transition hover:bg-slate-50/60">
                  <td className={tdCls + ' tabular-nums text-slate-400'}>{i + 1}</td>
                  <td className={tdCls + ' font-medium text-slate-800'}>{r.name}</td>
                  <td className={tdCls + ' text-right tabular-nums text-slate-700'}>{r.days} 天</td>
                  <td className={tdCls + ' text-right tabular-nums text-slate-700'}>{r.words} 词</td>
                  <td className={tdCls + ' text-right tabular-nums text-emerald-600'}>{r.knocked} 词</td>
                  <td className={tdCls + ' text-right'}>
                    <Link
                      href={'/teacher/progress?classId=' + classId}
                      className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-600 hover:underline"
                    >
                      查看 <ChevronRightIcon />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
