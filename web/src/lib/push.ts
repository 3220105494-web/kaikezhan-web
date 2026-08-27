import 'server-only'
import webpush from 'web-push'

/** Web Push 订阅结构（与 DB 存储字段对应） */
export interface PushSub {
  endpoint: string
  p256dh: string
  auth: string
}

export interface PushPayload {
  title: string
  body: string
  url: string
}

/** 是否已配置 VAPID 密钥（缺则静默跳过，不影响其它功能） */
export function pushConfigured(): boolean {
  return Boolean(process.env.VAPID_PRIVATE_KEY && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY)
}

function configuredWebPush() {
  if (!pushConfigured()) return null
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  )
  return webpush
}

/**
 * 发送一条推送；订阅失效（410 Gone / 404 Not Found）时返回 false 供调用方清理。
 */
export async function sendPush(sub: PushSub, payload: PushPayload): Promise<boolean> {
  const wp = configuredWebPush()
  if (!wp) return false
  try {
    await wp.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
    )
    return true
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode
    // 410/404：订阅已失效；其它错误（网络/超时）暂保留订阅
    return status !== 410 && status !== 404
  }
}
