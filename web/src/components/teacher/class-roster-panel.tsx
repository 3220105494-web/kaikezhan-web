'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BatchStudentsForm } from './batch-students-form'
import { RemoveStudentButton } from './remove-student-button'
import { CopyIcon, ChevronRightIcon } from '@/components/icons'
import { EmptyState, tableCls, thCls, tdCls } from './ui'

export interface RosterRowProps {
  studentId: string
  name: string
  email: string
  grade: number | null
  joinedAt: Date
}

/** 班级卡片：邀请码复制 + 展开学生名单管理（批量建号/移出） */
export function ClassRosterPanel({
  classId,
  name,
  inviteCode,
  students,
}: {
  classId: string
  name: string
  inviteCode: string
  students: RosterRowProps[]
}) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white" data-testid={`class-card-${name}`}>
      {/* 班级头行 */}
      <div className="flex items-center gap-4 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-sm font-semibold text-brand-600">
          {name.slice(0, 1)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-800" data-testid="class-name">{name}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
            邀请码
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold tracking-widest text-slate-600" data-testid="invite-code">
              {inviteCode}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(inviteCode)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
              className="inline-flex items-center gap-1 text-slate-400 transition hover:text-brand-600"
            >
              <CopyIcon /> {copied ? '已复制' : ''}
            </button>
          </p>
        </div>
        <span className="hidden text-xs text-slate-400 sm:block">{students.length} 名学生</span>
        <Link
          href={`/teacher/progress?classId=${classId}`}
          className="hidden items-center gap-0.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 sm:inline-flex"
        >
          完成度 <ChevronRightIcon />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className={`rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium transition ${
            open ? 'bg-slate-50 text-slate-700' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          {open ? '收起' : '学生名单'}
        </button>
      </div>

      {/* 展开区：名单 + 批量建号 */}
      {open && (
        <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-4">
          {students.length === 0 ? (
            <EmptyState text="还没有学生" sub="用下方批量创建，或把邀请码发给学生自行注册" />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200/80 bg-white">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th className={thCls}>姓名</th>
                    <th className={thCls}>邮箱</th>
                    <th className={thCls}>年级</th>
                    <th className={thCls}>入班时间</th>
                    <th className={`${thCls} text-right`}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.studentId} className="transition hover:bg-slate-50/60">
                      <td className={`${tdCls} font-medium text-slate-800`}>{s.name}</td>
                      <td className={`${tdCls} text-slate-500`}>{s.email}</td>
                      <td className={`${tdCls} text-slate-500`}>{s.grade != null ? `${s.grade} 年级` : '—'}</td>
                      <td className={`${tdCls} text-slate-400`}>
                        {new Date(s.joinedAt).toLocaleDateString('zh-CN')}
                      </td>
                      <td className={`${tdCls} text-right`}>
                        <RemoveStudentButton classId={classId} studentId={s.studentId} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4">
            <BatchStudentsForm classId={classId} />
          </div>
        </div>
      )}
    </div>
  )
}
