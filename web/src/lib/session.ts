import 'server-only'
import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'
import type { SessionPayload } from '@/types/domain'

/**
 * 无状态会话：JWT 签名 + HttpOnly Cookie（Next.js 官方认证指南推荐模式）
 * 见 node_modules/next/dist/docs/01-app/02-guides/authentication.md §Stateless Sessions
 */

const SESSION_COOKIE = 'kkz_session'
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7 // 7 天

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET
  if (!secret) {
    throw new Error('SESSION_SECRET 未设置，请在 .env 中配置')
  }
  return new TextEncoder().encode(secret)
}

export async function createSession(userId: string, role: 'TEACHER' | 'STUDENT'): Promise<void> {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(getSecretKey())

  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    // Secure cookie 只在 HTTPS 发送；局域网/本地是 HTTP，Safari/WebKit 无 localhost 豁免，
    // secure:true 会导致登录态丢失（点课课练被弹回 /login）。故用显式开关：
    // 部署在 HTTPS 后设置环境变量 COOKIE_SECURE=true 再开启。
    secure: process.env.COOKIE_SECURE === 'true',
    sameSite: 'lax',
    expires: expiresAt * 1000,
    path: '/',
  })
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE)
}

/** 校验会话并返回载荷；无效返回 null */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: ['HS256'] })
    if (typeof payload.sub !== 'string') return null
    if (payload.role !== 'TEACHER' && payload.role !== 'STUDENT') return null
    return {
      userId: payload.sub,
      role: payload.role,
      expiresAt: payload.exp ?? 0,
    }
  } catch {
    return null
  }
}
