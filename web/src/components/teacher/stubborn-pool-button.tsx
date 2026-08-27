'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { publishStubbornReview } from '@/app/actions/teacher'

/** 顽固词池"一键转复习任务"按钮 */
export function StubbornPoolButton({ assignmentId, count }: { assignmentId: string; count: number }) {
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; message?: string; assignmentId?: string; error?: string } | null>(null)

  if (count === 0) return null

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await publishStubbornReview({ assignmentId })
            setResult(res)
          })
        }
        className="inline-flex h-9 items-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
      >
        一键转复习任务（{count} 词）
      </button>
      {result && (
        <span className="text-xs">
          {result.ok ? (
            <span className="text-emerald-600">
              {result.message} ·{' '}
              <Link href={'/teacher/assignments'} className="underline hover:text-emerald-800">
                去发布页查看
              </Link>
            </span>
          ) : (
            <span className="text-red-500">{result.error}</span>
          )}
        </span>
      )}
    </div>
  )
}
