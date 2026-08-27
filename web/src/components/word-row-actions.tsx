'use client'

import { useTransition } from 'react'
import { knockWord, restoreWord } from '@/app/actions/learn'
import { playChime } from '@/lib/sound'

/**
 * 词库页单行操作：手动斩 / 恢复。
 * 按钮文本完全由 refresh 后的 status 驱动（revalidatePath('/words') 刷新行 props）。
 * 注意不要加"已斩/已恢复"式的本地 done 状态：路由刷新会保留组件实例，
 * done 一旦置位按钮将永远停留在确认文案，无法再点"恢复复习"。
 */
export function WordRowActions({
  wordId,
  assignmentId,
  status,
}: {
  wordId: string
  assignmentId: string
  status: string
}) {
  const [pending, startTransition] = useTransition()

  if (status === 'KNOCKED') {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await restoreWord({ wordId, assignmentId })
          })
        }
        className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-50 disabled:opacity-50"
      >
        恢复复习
      </button>
    )
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await knockWord({ wordId, assignmentId })
          if (res.ok) playChime('knock')
        })
      }
      className="shrink-0 rounded-lg border border-green-300 px-2.5 py-1 text-xs text-green-700 hover:bg-green-50 disabled:opacity-50"
    >
      手动斩
    </button>
  )
}
