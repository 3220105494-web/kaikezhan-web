'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getSelectedWordIds } from './selection-store'
import { ChevronRightIcon } from '@/components/icons'

/** 底部悬浮选词条：实时计数 + 去发布入口（桌面端避开左侧导航） */
export function SelectionBar() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const sync = () => setCount(getSelectedWordIds().length)
    sync()
    window.addEventListener('kkz-selection-changed', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('kkz-selection-changed', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  if (count === 0) return null

  return (
    <div className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 lg:left-[calc(50%+7rem)]">
      <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white py-2 pl-4 pr-2 shadow-lg shadow-slate-900/5">
        <span className="text-sm text-slate-600">
          已选 <span className="font-semibold tabular-nums text-brand-600" data-testid="selection-count">{count}</span> 词
        </span>
        <Link
          href="/teacher/assignments"
          className="inline-flex h-8 items-center gap-1 rounded-full bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700"
          data-testid="go-publish"
        >
          去发布 <ChevronRightIcon />
        </Link>
      </div>
    </div>
  )
}
