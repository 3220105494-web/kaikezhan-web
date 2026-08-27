'use client'

import { useRef, useState, useTransition } from 'react'
import { closeAssignment, extendDueDate, reopenAssignment } from '@/app/actions/teacher'
import { btnGhostCls } from './ui'

/**
 * 课课练行操作（需求 T6）：关闭/重开（两步确认）+ 延长截止时间。
 * 按钮状态完全由 refresh 后的 status/dueDate props 驱动（踩坑 11：不要本地 done 状态）。
 */
export function AssignmentRowActions({
  assignmentId,
  status,
  dueDate,
}: {
  assignmentId: string
  status: string
  dueDate: Date | null
}) {
  const [pending, startTransition] = useTransition()
  const [confirmClose, setConfirmClose] = useState(false)
  const [extending, setExtending] = useState(false)
  const [dueInput, setDueInput] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function onCloseClick() {
    if (!confirmClose) {
      setConfirmClose(true)
      timer.current = setTimeout(() => setConfirmClose(false), 3000)
      return
    }
    if (timer.current) clearTimeout(timer.current)
    setConfirmClose(false)
    startTransition(async () => {
      await closeAssignment({ assignmentId })
    })
  }

  function onExtend() {
    if (!dueInput) return
    setExtending(false)
    startTransition(async () => {
      await extendDueDate({ assignmentId, dueDate: dueInput })
    })
  }

  const active = status === 'ACTIVE'

  return (
    <span className="flex items-center justify-end gap-1.5">
      {extending ? (
        <span className="flex items-center gap-1.5">
          <input
            type="datetime-local"
            value={dueInput}
            onChange={(e) => setDueInput(e.target.value)}
            className="h-8 w-44 rounded-md border border-slate-200 px-2 text-xs"
            data-testid={`extend-input-${assignmentId}`}
          />
          <button
            type="button"
            disabled={pending || !dueInput}
            onClick={onExtend}
            className="inline-flex h-8 items-center rounded-md bg-brand-600 px-2.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            保存
          </button>
          <button type="button" onClick={() => setExtending(false)} className={btnGhostCls}>
            取消
          </button>
        </span>
      ) : (
        <>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setDueInput('')
              setExtending(true)
            }}
            className={btnGhostCls}
            data-testid={`extend-${assignmentId}`}
          >
            延长期限
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={active ? onCloseClick : () => startTransition(async () => { await reopenAssignment({ assignmentId }) })}
            className={
              confirmClose
                ? 'inline-flex h-8 items-center rounded-md bg-red-50 px-2.5 text-xs font-medium text-red-600'
                : btnGhostCls
            }
            data-testid={`toggle-${assignmentId}`}
          >
            {active ? (confirmClose ? '确认关闭？' : '关闭') : '重新开放'}
          </button>
        </>
      )}
    </span>
  )
}
