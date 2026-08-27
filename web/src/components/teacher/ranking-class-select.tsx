'use client'

/** 打卡排名页班级选择（RSC 不能渲染带事件处理器的元素，须抽客户端组件） */
export function RankingClassSelect({ classes, current }: { classes: { id: string; name: string }[]; current: string }) {
  return (
    <select
      value={current}
      onChange={(e) => {
        window.location.href = '/teacher/ranking?classId=' + e.target.value
      }}
      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-brand-400"
    >
      {classes.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  )
}
