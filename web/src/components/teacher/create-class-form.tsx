'use client'

import { useState, useTransition } from 'react'
import { createClass } from '@/app/actions/teacher'
import { PlusIcon, CopyIcon, CheckIcon } from '@/components/icons'
import { btnPrimaryCls, inputCls, labelCls } from './ui'

/**
 * 新建班级：成功后就地展示邀请码（复制到剪贴板）。
 * revalidatePath 会让页面班级列表刷新，本组件实例保留，故可安全展示结果。
 */
export function CreateClassForm() {
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ name: string; inviteCode: string } | null>(null)
  const [copied, setCopied] = useState(false)

  function submit() {
    // pending 守卫：Enter 与按钮点击都可能触发，防止双击/回车连击建两个班
    if (pending || name.trim().length < 2) return
    setError('')
    startTransition(async () => {
      const res = await createClass({ name })
      if (res.ok && res.inviteCode) {
        setResult({ name, inviteCode: res.inviteCode })
        setName('')
      } else {
        setError(res.error ?? '创建失败，请重试')
      }
    })
  }

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-800">新建班级</h2>
        <p className="mt-0.5 text-xs text-slate-400">创建后生成 6 位邀请码，学生凭码入班</p>
      </div>
      <div className="flex flex-wrap items-end gap-3 px-5 py-4">
        <div className="min-w-56 flex-1">
          <label htmlFor="class-name" className={labelCls}>
            班级名称
          </label>
          <input
            id="class-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="如：初二(3)班"
            className={`${inputCls} w-full`}
            data-testid="class-name-input"
          />
        </div>
        <button type="button" onClick={submit} disabled={pending || name.trim().length < 2} className={btnPrimaryCls} data-testid="create-class-btn">
          <PlusIcon />
          创建班级
        </button>
      </div>
      {error && <p className="px-5 pb-4 text-xs text-red-600">{error}</p>}
      {result && (
        <div className="mx-5 mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
          <CheckIcon className="text-emerald-600" />
          <span className="text-sm text-emerald-800">
            「{result.name}」已创建，邀请码
          </span>
          <code className="rounded bg-white px-2 py-0.5 font-mono text-sm font-semibold tracking-widest text-emerald-700" data-testid="new-invite-code">
            {result.inviteCode}
          </code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(result.inviteCode)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
            className="ml-auto inline-flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-800"
          >
            <CopyIcon /> {copied ? '已复制' : '复制'}
          </button>
        </div>
      )}
    </div>
  )
}
