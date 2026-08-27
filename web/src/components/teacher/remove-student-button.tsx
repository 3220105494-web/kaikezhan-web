'use client'

import { useRef, useState, useTransition } from 'react'
import { removeStudent } from '@/app/actions/teacher'
import { btnGhostCls } from './ui'

/**
 * 移出班级（两步确认，避免误触）：点一次变"确认移出？"，3 秒内再点执行。
 * revalidatePath('/teacher/classes') 后该行随页面刷新消失。
 */
export function RemoveStudentButton({ classId, studentId }: { classId: string; studentId: string }) {
  const [pending, startTransition] = useTransition()
  const [confirming, setConfirming] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function onClick() {
    if (!confirming) {
      setConfirming(true)
      timer.current = setTimeout(() => setConfirming(false), 3000)
      return
    }
    if (timer.current) clearTimeout(timer.current)
    startTransition(async () => {
      await removeStudent({ classId, studentId })
    })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={confirming ? 'inline-flex h-8 items-center rounded-md bg-red-50 px-2.5 text-xs font-medium text-red-600' : btnGhostCls}
      data-testid={`remove-student-${studentId}`}
    >
      {confirming ? '确认移出？' : '移出班级'}
    </button>
  )
}
