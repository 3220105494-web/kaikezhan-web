/**
 * 选词跨页传递：词库页勾选的 wordId 暂存 localStorage，
 * 发布页挂载时读取并清空（单向一次性传递）。
 * 事件名 kkz-selection-changed 供页面内计数徽章同步。
 */
const KEY = 'kkz.selected-word-ids'

export function getSelectedWordIds(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

export function setSelectedWordIds(ids: string[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(KEY, JSON.stringify(ids))
  window.dispatchEvent(new CustomEvent('kkz-selection-changed'))
}

export function takeSelectedWordIds(): string[] {
  const ids = getSelectedWordIds()
  if (ids.length > 0) {
    try {
      window.localStorage.removeItem(KEY)
    } catch {
      /* 忽略清除失败 */
    }
    window.dispatchEvent(new CustomEvent('kkz-selection-changed'))
  }
  return ids
}
