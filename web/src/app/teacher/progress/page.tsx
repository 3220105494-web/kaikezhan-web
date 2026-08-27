import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import {
  getAssignmentMatrix,
  getClassAssignmentAggregates,
  getStubbornWords,
  getTeacherClasses,
} from '@/server/progress'
import { StubbornPoolButton } from '@/components/teacher/stubborn-pool-button'
import {
  EmptyState,
  PageHeader,
  ProgressBar,
  STATUS_META,
  Tag,
  progressTone,
  tableCls,
  thCls,
  tdCls,
} from '@/components/teacher/ui'
import { ArrowLeftIcon, ChevronRightIcon, UserIcon } from '@/components/icons'

/** 完成度查看（需求 T4/T5"背了没有"）：班级 → 课课练 → 学生逐词状态矩阵 */
export default async function TeacherProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; assignmentId?: string }>
}) {
  const user = await requireRole('TEACHER')
  const { classId, assignmentId } = await searchParams

  const classes = await getTeacherClasses(user.id)
  if (!classId) return <Level1 classes={classes} />

  const cls = classes.find((c) => c.id === classId)
  if (!cls) notFound()

  if (!assignmentId) {
    const assignments = await getClassAssignmentAggregates(classId, user.id)
    return <Level2 cls={cls} assignments={assignments} />
  }

  const matrix = await getAssignmentMatrix(classId, assignmentId)
  if (!matrix) notFound()
  return <Level3 cls={cls} matrix={matrix} />
}

/** 一级：选班级 */
function Level1({ classes }: { classes: Awaited<ReturnType<typeof getTeacherClasses>> }) {
  return (
    <div>
      <PageHeader title="完成度" desc="选择班级查看每份课课练的学生掌握情况" />
      <div className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white">
        {classes.length === 0 ? (
          <EmptyState text="还没有班级" sub="先去班级管理创建班级并加入学生" />
        ) : (
          <table className={tableCls} data-testid="class-pick-table">
            <thead>
              <tr>
                <th className={thCls}>班级</th>
                <th className={thCls}>邀请码</th>
                <th className={thCls}>学生数</th>
                <th className={thCls}>课课练数</th>
                <th className={`${thCls} text-right`}>操作</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id} className="transition hover:bg-slate-50/60">
                  <td className={`${tdCls} font-medium text-slate-800`}>{c.name}</td>
                  <td className={`${tdCls} font-mono text-xs tracking-widest text-slate-500`}>{c.inviteCode}</td>
                  <td className={`${tdCls} tabular-nums text-slate-600`}>{c.studentCount}</td>
                  <td className={`${tdCls} tabular-nums text-slate-600`}>{c.assignmentCount}</td>
                  <td className={`${tdCls} text-right`}>
                    <Link
                      href={`/teacher/progress?classId=${c.id}`}
                      className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-600 hover:underline"
                      data-testid={`pick-class-${c.name}`}
                    >
                      查看完成度 <ChevronRightIcon />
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

/** 二级：选课课练 */
function Level2({
  cls,
  assignments,
}: {
  cls: { id: string; name: string }
  assignments: Awaited<ReturnType<typeof getClassAssignmentAggregates>>
}) {
  return (
    <div>
      <PageHeader
        title={`${cls.name} · 完成度`}
        desc="每份课课练的班级整体进度"
        actions={
          <Link
            href="/teacher/progress"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeftIcon /> 换班级
          </Link>
        }
      />
      <div className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white">
        {assignments.length === 0 ? (
          <EmptyState text="该班级还没有课课练" sub="去发布页为该班级发布第一份" />
        ) : (
          <table className={tableCls} data-testid="assignment-pick-table">
            <thead>
              <tr>
                <th className={thCls}>课课练</th>
                <th className={thCls}>词数</th>
                <th className={thCls}>截止时间</th>
                <th className={thCls}>已开始学生</th>
                <th className={thCls}>平均进度</th>
                <th className={thCls}>平均已斩率</th>
                <th className={thCls}>状态</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a.id} className="transition hover:bg-slate-50/60">
                  <td className={tdCls}>
                    <Link
                      href={`/teacher/progress?classId=${cls.id}&assignmentId=${a.id}`}
                      className="font-medium text-slate-800 hover:text-brand-600"
                      data-testid={`pick-assignment-${a.title}`}
                    >
                      {a.title}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-slate-400">{a.createdAt.toLocaleDateString('zh-CN')} 发布</p>
                  </td>
                  <td className={`${tdCls} tabular-nums text-slate-600`}>{a.totalWords}</td>
                  <td className={`${tdCls} text-slate-500`}>
                    {a.dueDate ? a.dueDate.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '未设'}
                  </td>
                  <td className={`${tdCls} tabular-nums text-slate-600`}>{a.studentsStarted}</td>
                  <td className={tdCls}>
                    <ProgressBar pct={a.avgLearnedPct} className="w-32" />
                  </td>
                  <td className={tdCls}>
                    <ProgressBar pct={a.avgKnockedPct} className="w-32" />
                  </td>
                  <td className={tdCls}>
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${
                        a.status === 'ACTIVE'
                          ? 'border-brand-200 bg-brand-50 text-brand-700'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      {a.status === 'ACTIVE' ? '进行中' : '已关闭'}
                    </span>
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

/** 三级：学生 × 词矩阵 + 顽固词池 + 薄弱词 */
async function Level3({
  cls,
  matrix,
}: {
  cls: { id: string; name: string }
  matrix: NonNullable<Awaited<ReturnType<typeof getAssignmentMatrix>>>
}) {
  const { assignment, students, words } = matrix
  const stubborn = await getStubbornWords(assignment.id)
  const totalStudents = students.length
  const started = students.filter((s) => s.learnedPct > 0).length
  const avgLearned = totalStudents === 0 ? 0 : students.reduce((x, s) => x + s.learnedPct, 0) / totalStudents
  const allKnocked = students.filter((s) => s.knockedPct === 100).length
  const weakWords = words.filter((w) => w.knockedPct < 100).slice(0, 15)

  const backHref = `/teacher/progress?classId=${cls.id}`

  return (
    <div>
      <PageHeader
        title={assignment.title}
        desc={`${cls.name} · 学生完成度明细`}
        actions={
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeftIcon /> 返回班级
          </Link>
        }
      />

      {/* 概览指标 */}
      <div className="rise-in mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: '词数', value: String(words.length) },
          { label: '已开始学生', value: `${started}/${totalStudents}` },
          { label: '平均进度', value: `${Math.round(avgLearned)}%` },
          { label: '全部已斩', value: `${allKnocked} 人` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5">
            <p className="text-xs text-slate-400">{kpi.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* 学生矩阵 */}
      <div className="rise-in mb-6 overflow-hidden rounded-xl border border-slate-200/80 bg-white" style={{ animationDelay: '40ms' }}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">学生完成度</h2>
            <p className="mt-0.5 text-xs text-slate-400">未开始高亮显示，点击学生查看逐词状态</p>
          </div>
          {assignment.status === 'CLOSED' && (
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-500">已关闭</span>
          )}
        </div>
        {students.length === 0 ? (
          <EmptyState text="该班级没有学生" sub="去班级管理添加学生" />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls} data-testid="student-matrix">
              <thead>
                <tr>
                  <th className={thCls}>学生</th>
                  <th className={`${thCls} text-right`}>未学</th>
                  <th className={`${thCls} text-right`}>学习中</th>
                  <th className={`${thCls} text-right`}>复习中</th>
                  <th className={`${thCls} text-right`}>已斩</th>
                  <th className={thCls}>进度</th>
                  <th className={thCls}>最近学习</th>
                  <th className={`${thCls} text-right`}>详情</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const tone = progressTone(s.learnedPct, s.knockedPct)
                  return (
                    <tr key={s.studentId} className="transition hover:bg-slate-50/60" data-testid={`matrix-${s.name}`}>
                      <td className={tdCls}>
                        <span className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-medium text-slate-500">
                            {s.name.slice(0, 1)}
                          </span>
                          <span>
                            <span className="block font-medium text-slate-800">{s.name}</span>
                            <span className="block text-[11px] text-slate-400">{s.email}</span>
                          </span>
                        </span>
                      </td>
                      {(['NEW', 'LEARNING', 'REVIEWING', 'KNOCKED'] as const).map((st) => (
                        <td key={st} className={`${tdCls} text-right tabular-nums`}>
                          <span className="inline-flex items-center gap-1.5 text-sm text-slate-600">
                            <span className={`h-1.5 w-1.5 rounded-full ${STATUS_META[st].dot}`} />
                            {s.counts[st]}
                          </span>
                        </td>
                      ))}
                      <td className={tdCls}>
                        <ProgressBar pct={s.learnedPct} className="w-32" />
                      </td>
                      <td className={`${tdCls} text-xs text-slate-400`}>
                        {s.lastLearnedAt ? s.lastLearnedAt.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className={`${tdCls} text-right`}>
                        <span className="flex items-center justify-end gap-2">
                          <Tag label={tone.label} cls={tone.cls} />
                          <Link
                            href={`/teacher/students/${s.studentId}?classId=${cls.id}&assignmentId=${assignment.id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                            data-testid={`student-detail-${s.name}`}
                          >
                            <UserIcon /> 逐词
                          </Link>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 顽固词池（7 日错误率 > 40%） */}
      <div className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white" style={{ animationDelay: '80ms' }}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">顽固词池</h2>
            <p className="mt-0.5 text-xs text-slate-400">近 7 日全班作答错误率 &gt; 40% 的词，一键转复习任务</p>
          </div>
          <StubbornPoolButton assignmentId={assignment.id} count={stubborn.length} />
        </div>
        {stubborn.length === 0 ? (
          <EmptyState text="没有顽固词" sub="近 7 日没有错误率超过 40% 的词" />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls} data-testid="stubborn-words">
              <thead>
                <tr>
                  <th className={thCls}>单词</th>
                  <th className={thCls}>释义</th>
                  <th className={'text-right ' + thCls}>作答</th>
                  <th className={'text-right ' + thCls}>答错</th>
                  <th className={'text-right ' + thCls}>错误率</th>
                </tr>
              </thead>
              <tbody>
                {stubborn.map((w) => (
                  <tr key={w.wordId} className="transition hover:bg-slate-50/60">
                    <td className={'font-medium text-slate-800 ' + tdCls}>{w.word}</td>
                    <td className={'max-w-56 truncate text-slate-500 ' + tdCls}>{w.translation}</td>
                    <td className={'text-right tabular-nums text-slate-600 ' + tdCls}>{w.totalAttempts}</td>
                    <td className={'text-right tabular-nums font-medium text-red-500 ' + tdCls}>{w.wrongAttempts}</td>
                    <td className={'text-right tabular-nums font-medium text-red-600 ' + tdCls}>{Math.round(w.errorRate * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 薄弱词 */}
      <div className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white" style={{ animationDelay: '120ms' }}>
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-800">薄弱词</h2>
          <p className="mt-0.5 text-xs text-slate-400">按已斩率升序（全班最没掌握的在最前）</p>
        </div>
        {weakWords.length === 0 ? (
          <EmptyState text="没有薄弱词" sub="全班已全部斩掉这份课课练的所有单词" />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls} data-testid="weak-words">
              <thead>
                <tr>
                  <th className={thCls}>单词</th>
                  <th className={thCls}>释义</th>
                  <th className={`${thCls} text-right`}>已斩</th>
                  <th className={`${thCls} text-right`}>学习中</th>
                  <th className={`${thCls} text-right`}>复习中</th>
                  <th className={`${thCls} text-right`}>未学</th>
                  <th className={`${thCls} text-right`}>累计答错</th>
                </tr>
              </thead>
              <tbody>
                {weakWords.map((w) => (
                  <tr key={w.wordId} className="transition hover:bg-slate-50/60">
                    <td className={`${tdCls} font-medium text-slate-800`}>{w.word}</td>
                    <td className={`${tdCls} max-w-56 truncate text-slate-500`}>{w.translation}</td>
                    <td className={`${tdCls} text-right tabular-nums text-emerald-600`}>{w.counts.KNOCKED}</td>
                    <td className={`${tdCls} text-right tabular-nums text-amber-600`}>{w.counts.LEARNING}</td>
                    <td className={`${tdCls} text-right tabular-nums text-brand-600`}>{w.counts.REVIEWING}</td>
                    <td className={`${tdCls} text-right tabular-nums text-slate-500`}>{w.counts.NEW}</td>
                    <td className={`${tdCls} text-right tabular-nums ${w.totalWrong > 0 ? 'font-medium text-red-500' : 'text-slate-400'}`}>
                      {w.totalWrong}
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
