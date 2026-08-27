'use client'

import { useTransition } from 'react'
import { reReviewWrong } from '@/app/actions/student'

/** 错题本/薄弱词行的"重新复习"按钮：置回 REVIEWING 并立即到期 */
export function WrongWordActions({ wordId }: { wordId: string }) {
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(async () => { await reReviewWrong({ wordId }) })}
      className="shrink-0 rounded-lg border border-brand-200 px-2.5 py-1 text-xs text-brand-600 hover:bg-brand-50 disabled:opacity-50"
    >
      重新复习
    </button>
  )
}
