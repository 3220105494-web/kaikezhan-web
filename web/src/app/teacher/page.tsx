import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { getTeacherDashboardStats, getTeacherAssignmentList, getTeacherClasses } from '@/server/progress'
import { EmptyState, PageHeader, ProgressBar, tableCls, thCls, tdCls } from '@/components/teacher/ui'
import { ChevronRightIcon, PlusIcon, SendIcon } from '@/components/icons'

/** 教师工作台：核心指标 + 班级/最近课课练总览 + 快捷入口 */
export default async function TeacherPage() {
  const user = await requireRole('TEACHER')
  const [stats, classes, assignments] = await Promise.all([
    getTeacherDashboardStats(user.id),
    getTeacherClasses(user.id),
    getTeacherAssignmentList(user.id),
  ])
  const recent = assignments.slice(0, 5)

  const kpis = [
    { label: '我的班级', value: String(stats.classCount), href: '/teacher/classes' },
    { label: '学生总数', value: String(stats.studentCount), href: '/teacher/classes' },
    { label: '进行中课课练', value: String(stats.activeAssignmentCount), href: '/teacher/assignments' },
    { label: '全班已斩单词', value: String(stats.totalKnocked), href: '/teacher/progress' },
  ]

  return (
    <div>
      <PageHeader
        title="工作台"
        desc={`${new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })} · 你好，${user.name}`}
        actions={
          <Link
            href="/teacher/assignments"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700"
            data-testid="quick-publish"
          >
            <SendIcon />
            发布课课练
          </Link>
        }
      />

      {/* 核心指标 */}
      <div className="rise-in mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className="group rounded-xl border border-slate-200/80 bg-white px-4 py-4 transition hover:border-brand-200 hover:shadow-sm"
          >
            <p className="text-xs text-slate-400">{kpi.label}</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{kpi.value}</p>
            <p className="mt-1 flex items-center gap-0.5 text-[11px] text-slate-300 transition group-hover:text-brand-500">
              查看详情 <ChevronRightIcon />
            </p>
          </Link>
        ))}
      </div>

      {/* 最近课课练 */}
      <div className="rise-in mb-6 overflow-hidden rounded-xl border border-slate-200/80 bg-white" style={{ animationDelay: '40ms' }}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">最近课课练</h2>
            <p className="mt-0.5 text-xs text-slate-400">班级整体学习进度</p>
          </div>
          <Link href="/teacher/assignments" className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-600 hover:underline">
            全部 <ChevronRightIcon />
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState text="还没有发布过课课练" sub="发布第一份课课练，学生端即刻开始过关" />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableCls} data-testid="recent-assignments">
              <thead>
                <tr>
                  <th className={thCls}>课课练</th>
                  <th className={thCls}>班级</th>
                  <th className={thCls}>截止时间</th>
                  <th className={thCls}>学生进度</th>
                  <th className={`${thCls} text-right`}>查看</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((a) => (
                  <tr key={a.id} className="transition hover:bg-slate-50/60">
                    <td className={`${tdCls} font-medium text-slate-800`}>{a.title}</td>
                    <td className={`${tdCls} text-slate-500`}>{a.className}</td>
                    <td className={`${tdCls} text-xs text-slate-400`}>
                      {a.dueDate
                        ? a.dueDate.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                        : '未设'}
                    </td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-3">
                        <ProgressBar pct={a.avgLearnedPct} className="w-32" />
                        <span className="whitespace-nowrap text-xs tabular-nums text-slate-400">
                          {a.studentsStarted}/{a.studentCount} 人开始
                        </span>
                      </div>
                    </td>
                    <td className={`${tdCls} text-right`}>
                      <Link
                        href={`/teacher/progress?classId=${a.classId}&assignmentId=${a.id}`}
                        className="text-xs font-medium text-brand-600 hover:underline"
                      >
                        完成度 →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 班级一览 + 快捷入口 */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white" style={{ animationDelay: '80ms' }}>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-800">我的班级</h2>
            <Link href="/teacher/classes" className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-600 hover:underline">
              管理 <ChevronRightIcon />
            </Link>
          </div>
          {classes.length === 0 ? (
            <EmptyState text="还没有班级" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {classes.map((c) => (
                <li key={c.id} className="flex items-center justify-between px-5 py-3 text-sm transition hover:bg-slate-50/60">
                  <span>
                    <span className="font-medium text-slate-800">{c.name}</span>
                    <span className="ml-2 text-xs tabular-nums text-slate-400">{c.studentCount} 人</span>
                  </span>
                  <Link
                    href={`/teacher/progress?classId=${c.id}`}
                    className="text-xs font-medium text-brand-600 hover:underline"
                  >
                    完成度 →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rise-in space-y-3" style={{ animationDelay: '120ms' }}>
          {[
            { href: '/teacher/wordlists', title: '词库选词', desc: '考纲库与教材单元，勾选带去发布', action: '去选词' },
            { href: '/teacher/classes', title: '班级管理', desc: '创建班级、邀请码、批量建学生账号', action: '去管理' },
            { href: '/teacher/progress', title: '完成度', desc: '每个学生每个词的掌握状态', action: '去查看' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-5 py-4 transition hover:border-brand-200"
            >
              <span>
                <span className="block text-sm font-medium text-slate-800">{item.title}</span>
                <span className="mt-0.5 block text-xs text-slate-400">{item.desc}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition group-hover:text-brand-600">
                {item.action} <ChevronRightIcon />
              </span>
            </Link>
          ))}
          {classes.length === 0 && (
            <Link
              href="/teacher/classes"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-200 bg-brand-50/40 px-5 py-4 text-sm font-medium text-brand-600 transition hover:bg-brand-50"
              data-testid="first-class-hint"
            >
              <PlusIcon />
              创建第一个班级
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
