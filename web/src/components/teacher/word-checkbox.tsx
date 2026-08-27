'use client'

import { useEffect, useState } from 'react'
import { getSelectedWordIds, setSelectedWordIds } from './selection-store'

/** 词表行勾选框：勾选状态落 localStorage（跨词库页/发布页传递） */
export function WordCheckbox({ wordId }: { wordId: string }) {
  const [checked, setChecked] = useState(false)

  // 挂载时同步一次（分页切换组件重挂载，每次都要读最新存储）
  useEffect(() => {
    setChecked(getSelectedWordIds().includes(wordId))
  }, [wordId])

  function toggle() {
    const ids = getSelectedWordIds()
    const next = checked ? ids.filter((id) => id !== wordId) : [...ids, wordId]
    setSelectedWordIds(next)
    setChecked(!checked)
  }

  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={toggle}
      aria-label={`选择 ${wordId}`}
      className="h-4 w-4 cursor-pointer rounded accent-brand-600"
    />
  )
}
