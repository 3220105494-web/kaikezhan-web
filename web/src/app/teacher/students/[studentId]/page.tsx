import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { getStudentAssignmentDetail } from '@/server/progress'
import { EmptyState, PageHeader, STATUS_META, StatusBadge, tableCls, thCls, tdCls } from '@/components/teacher/ui'
import { ArrowLeftIcon } from '@/components/icons'

/** 单学生 × 单课课练逐词状态（需求 T4 学生下钻 / T7 简化版） */
export default async function TeacherStudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>
  searchParams: Promise<{ classId?: string; assignmentId?: string }>
}) {
  const user = await requireRole('TEACHER')
  const { studentId } = await params
  const { classId, assignmentId } = await searchParams
  if (!assignmentId) notFound()

  const detail = await getStudentAssignmentDetail(user.id, studentId, assignmentId)
  if (!detail) notFound()

  const backHref = classId
    ? `/teacher/progress?classId=${classId}&assignmentId=${assignmentId}`
    : '/teacher/progress'

  return (
    <div>
      <PageHeader
        title={`${detail.student.name} · 逐词状态`}
        desc={`${detail.student.email}${detail.student.grade ? ` · ${detail.student.grade} 年级` : ''}`}
        actions={
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeftIcon /> 返回矩阵
          </Link>
        }
      />

      {/* 四态汇总 */}
      <div className="rise-in mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(['NEW', 'LEARNING', 'REVIEWING', 'KNOCKED'] as const).map((st) => (
          <div key={st} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5">
            <p className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className={`h-1.5 w-1.5 rounded-full ${STATUS_META[st].dot}`} />
              {STATUS_META[st].label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
              {detail.summary[st]}
            </p>
          </div>
        ))}
      </div>

      <div className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white" style={{ animationDelay: '40ms' }}>
        {detail.words.length === 0 ? (
          <EmptyState text="该课课练没有单词" />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls} data-testid="student-word-table">
              <thead>
                <tr>
                  <th className={thCls}>单词</th>
                  <th className={thCls}>释义</th>
                  <th className={thCls}>状态</th>
                  <th className={`${thCls} text-right`}>连续答对</th>
                  <th className={`${thCls} text-right`}>累计答错</th>
                  <th className={thCls}>最近作答</th>
                </tr>
              </thead>
              <tbody>
                {detail.words.map((w) => (
                  <tr key={w.wordId} className="transition hover:bg-slate-50/60" data-testid={`student-word-${w.word}`}>
                    <td className={tdCls}>
                      <span className="font-medium text-slate-800">{w.word}</span>
                      {w.inKaogang && (
                        <span className="ml-2 rounded bg-purple-50 px-1.5 py-0.5 text-[11px] font-medium text-purple-600">考纲</span>
                      )}
                    </td>
                    <td className={`${tdCls} max-w-64 truncate text-slate-500`}>{w.translation}</td>
                    <td className={tdCls}>
                      <StatusBadge status={w.status} />
                    </td>
                    <td className={`${tdCls} text-right tabular-nums text-slate-600`}>{w.correctStreak}</td>
                    <td className={`${tdCls} text-right tabular-nums ${w.wrongCount > 0 ? 'font-medium text-red-500' : 'text-slate-400'}`}>
                      {w.wrongCount}
                    </td>
                    <td className={`${tdCls} text-xs text-slate-400`}>
                      {w.lastReviewedAt ? w.lastReviewedAt.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
