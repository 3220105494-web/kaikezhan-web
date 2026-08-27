'use client'

import { useState, type FormEvent } from 'react'

/** 词库浏览搜索框：回车即搜，保留 listId/status 上下文（HANDOFF 踩坑 18） */
export function WordlistSearch({ listId, tab, q }: { listId: string; tab: string; q: string }) {
  const [value, setValue] = useState(q)

  function submit(e: FormEvent) {
    e.preventDefault()
    const v = value.trim()
    window.location.href = v
      ? '/words?listId=' + listId + '&status=' + tab + '&q=' + encodeURIComponent(v)
      : '/words?listId=' + listId + '&status=' + tab
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="搜索单词或释义…"
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none"
      />
      <button type="submit" className="shrink-0 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">
        搜索
      </button>
    </form>
  )
}
