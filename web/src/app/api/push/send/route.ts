import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { endOfToday } from '@/lib/fsrs'
import { pushConfigured, sendPush } from '@/lib/push'

/**
 * 定时复习提醒（由 cron 调用）：向今天有到期复习词的学生推送一条通知。
 * 鉴权：请求头 x-push-secret 必须等于环境变量 PUSH_SECRET。
 * 用法：curl -X POST https://域名/api/push/send -H "x-push-secret: $PUSH_SECRET"
 */
export async function POST(req: Request) {
  const secret = req.headers.get('x-push-secret')
  if (!process.env.PUSH_SECRET || secret !== process.env.PUSH_SECRET) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }
  if (!pushConfigured()) {
    return NextResponse.json({ ok: false, error: 'VAPID 未配置' }, { status: 500 })
  }

  const end = endOfToday(new Date())
  const dueStates = await prisma.wordState.findMany({
    where: { status: { in: ['LEARNING', 'REVIEWING'] }, fsrsDue: { lte: end } },
    select: { userId: true },
  })
  const dueByUser = new Map<string, number>()
  for (const s of dueStates) dueByUser.set(s.userId, (dueByUser.get(s.userId) ?? 0) + 1)

  const subs = await prisma.pushSubscription.findMany()
  let sent = 0
  let removed = 0
  for (const sub of subs) {
    const due = dueByUser.get(sub.userId) ?? 0
    if (due <= 0) continue
    const ok = await sendPush(
      { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
      { title: '开课斩 · 该复习啦', body: `今天有 ${due} 个单词到期，快来巩固`, url: '/review' },
    )
    if (ok) {
      sent++
    } else {
      await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {})
      removed++
    }
  }

  return NextResponse.json({ ok: true, sent, removed })
}
