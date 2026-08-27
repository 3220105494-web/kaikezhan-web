/**
 * "下次复习"人性化文案：今天到期 / 明天 / N 天后 / 具体日期。
 * 服务端与客户端共用（无 'use client' 指令）。
 */
export function formatDue(iso: string | null): string {
  if (!iso) return '未安排'
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return '未安排'
  const days = Math.ceil((t - Date.now()) / 86400000)
  if (days <= 0) return '今天到期'
  if (days === 1) return '明天'
  if (days <= 7) return days + ' 天后'
  return new Date(iso).toLocaleDateString('zh-CN')
}
