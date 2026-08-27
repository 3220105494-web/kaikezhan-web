import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getTeacherAssignmentList, getWordlistCatalog } from '@/server/progress'
import { AssignmentPublishForm } from '@/components/teacher/assignment-publish-form'
import { AssignmentRowActions } from '@/components/teacher/assignment-row-actions'
import { EmptyState, PageHeader, ProgressBar, tableCls, thCls, tdCls } from '@/components/teacher/ui'

/** 发布课课练 + 已发布管理（需求 T3/T6） */
export default async function TeacherAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ listId?: string }>
}) {
  const user = await requireRole('TEACHER')
  const { listId } = await searchParams

  const [classes, wordlists, assignments] = await Promise.all([
    prisma.class.findMany({
      where: { teacherId: user.id },
      select: { id: true, name: true },
      orderBy: { createdAt: 'asc' },
    }),
    getWordlistCatalog(),
    getTeacherAssignmentList(user.id),
  ])

  return (
    <div>
      <PageHeader title="发布课课练" desc="选词发布到班级，实时跟踪每个学生的完成度" />

      <div className="mb-6">
        <AssignmentPublishForm
          classes={classes}
          wordlists={wordlists.map((w) => ({ listId: w.listId, name: w.name, wordCount: w.wordCount }))}
          presetListId={listId}
        />
      </div>

      <div className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white" style={{ animationDelay: '80ms' }}>
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-800">已发布课课练</h2>
          <p className="mt-0.5 text-xs text-slate-400">{assignments.length} 份 · 词集已固化快照，不受词库后续修改影响</p>
        </div>
        {assignments.length === 0 ? (
          <EmptyState text="还没有发布过课课练" sub="在上方选择词库与班级，发布第一份" />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls} data-testid="assignment-table">
              <thead>
                <tr>
                  <th className={thCls}>课课练</th>
                  <th className={thCls}>班级</th>
                  <th className={thCls}>词数</th>
                  <th className={thCls}>截止时间</th>
                  <th className={thCls}>学生进度</th>
                  <th className={thCls}>状态</th>
                  <th className={`${thCls} text-right`}>操作</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id} className="transition hover:bg-slate-50/60" data-testid={`assignment-${a.title}`}>
                    <td className={tdCls}>
                      <Link
                        href={`/teacher/progress?classId=${a.classId}&assignmentId=${a.id}`}
                        className="font-medium text-slate-800 hover:text-brand-600"
                      >
                        {a.title}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {a.sourceType === 'WORDLIST' ? '整词库发布' : '自由选词'} · {a.createdAt.toLocaleDateString('zh-CN')}
                      </p>
                    </td>
                    <td className={`${tdCls} text-slate-600`}>{a.className}</td>
                    <td className={`${tdCls} tabular-nums text-slate-600`}>{a.totalWords}</td>
                    <td className={`${tdCls} text-slate-500`}>
                      {a.dueDate ? a.dueDate.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '未设'}
                    </td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-3">
                        <ProgressBar pct={a.avgLearnedPct} className="w-36" />
                        <span className="whitespace-nowrap text-xs text-slate-400">
                          {a.studentsStarted}/{a.studentCount} 人开始
                        </span>
                      </div>
                    </td>
                    <td className={tdCls}>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${
                          a.status === 'ACTIVE'
                            ? 'border-brand-200 bg-brand-50 text-brand-700'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${a.status === 'ACTIVE' ? 'bg-brand-500' : 'bg-slate-300'}`} />
                        {a.status === 'ACTIVE' ? '进行中' : '已关闭'}
                      </span>
                    </td>
                    <td className={`${tdCls} text-right`}>
                      <AssignmentRowActions assignmentId={a.id} status={a.status} dueDate={a.dueDate} />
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
