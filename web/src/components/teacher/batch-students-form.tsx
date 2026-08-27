'use client'

import { useState, useTransition } from 'react'
import { batchCreateStudents } from '@/app/actions/teacher'
import { PlusIcon } from '@/components/icons'
import { btnPrimaryCls, inputCls, labelCls } from './ui'

/**
 * 批量创建学生账号：每行"姓名,邮箱"，统一初始密码。
 * 演示期老师一键建号（需求 C1），已注册邮箱自动并入班级而非报错。
 */
export function BatchStudentsForm({ classId }: { classId: string }) {
  const [pending, startTransition] = useTransition()
  const [rows, setRows] = useState('')
  const [password, setPassword] = useState('student1234')
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ created: number; skipped: string[] } | null>(null)

  function submit() {
    setError('')
    setResult(null)
    const students = rows
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, email] = line.split(/[,，\t]/).map((s) => s.trim())
        return { name: name ?? '', email: email ?? '' }
      })
    startTransition(async () => {
      const res = await batchCreateStudents({ classId, password, students })
      if (res.ok) {
        setResult({ created: res.created ?? 0, skipped: res.skipped ?? [] })
        setRows('')
      } else {
        setError(res.error ?? '导入失败，请检查格式')
      }
    })
  }

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="text-sm font-semibold text-slate-800">批量创建学生账号</h3>
        <p className="mt-0.5 text-xs text-slate-400">每行一个学生：「姓名,邮箱」；账号创建后自动入班</p>
      </div>
      <div className="space-y-3 px-5 py-4">
        <div>
          <label htmlFor={`student-rows-${classId}`} className={labelCls}>
            学生名单
          </label>
          <textarea
            id={`student-rows-${classId}`}
            value={rows}
            onChange={(e) => setRows(e.target.value)}
            rows={4}
            placeholder={'张三, zhangsan@example.com\n李四, lisi@example.com'}
            className={`${inputCls} w-full resize-y font-mono text-xs leading-relaxed`}
            data-testid="student-rows"
          />
        </div>
        <div className="max-w-56">
          <label htmlFor={`student-password-${classId}`} className={labelCls}>
            统一初始密码
          </label>
          <input
            id={`student-password-${classId}`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${inputCls} w-full`}
            data-testid="student-password"
          />
        </div>
        <button
          type="button"
          onClick={submit}
          disabled={pending || rows.trim().length === 0}
          className={btnPrimaryCls}
          data-testid="batch-create-btn"
        >
          <PlusIcon />
          创建并加入班级
        </button>
        {error && <p className="text-xs text-red-600">{error}</p>}
        {result && (
          <p
            className={`rounded-lg px-3 py-2 text-xs ${
              result.created > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
            data-testid="batch-result"
          >
            新增 {result.created} 人
            {result.skipped.length > 0 &&
              `，跳过 ${result.skipped.length} 个（已注册且非本老师学生，请改用邀请码入班）`}
          </p>
        )}
      </div>
    </div>
  )
}
