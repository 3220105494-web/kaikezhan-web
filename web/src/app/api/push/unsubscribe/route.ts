import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'

/** 删除当前用户的某台设备订阅（按端点） */
export async function POST(req: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ ok: false, error: '未登录' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : ''
  if (!endpoint) return NextResponse.json({ ok: false, error: '参数错误' }, { status: 400 })

  await prisma.pushSubscription.deleteMany({ where: { userId: session.userId, endpoint } })
  return NextResponse.json({ ok: true })
}
