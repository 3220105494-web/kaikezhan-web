'use client'

/**
 * 词库选择下拉（必须是客户端组件：RSC 不能渲染带事件处理器的元素，
 * Next 16 会报 "Event handlers cannot be passed to Client Component props."）
 */
export function WordlistSelect({
  wordlists,
  currentListId,
  tab,
}: {
  wordlists: { listId: string; name: string }[]
  currentListId: string
  tab: string
}) {
  return (
    <select
      id="wordlist"
      defaultValue={currentListId}
      onChange={(e) => {
        const v = e.target.value
        window.location.href = v ? `/words?listId=${v}&status=${tab}` : `/words?status=${tab}`
      }}
      className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
    >
      <option value="">我的学习记录</option>
      {wordlists.map((l) => (
        <option key={l.listId} value={l.listId}>
          {l.name}
        </option>
      ))}
    </select>
  )
}
