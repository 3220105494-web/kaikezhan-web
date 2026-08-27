import 'server-only'
import { cache } from 'react'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'
import type { Role } from '@/types/domain'

/** 当前登录用户（DAL 模式，组件与 Server Action 共用） */
export const getCurrentUser = cache(async () => {
  const session = await getSession()
  if (!session) return null
  const user = await prisma.user.findUnique({ where: { id: session.userId } })
  if (!user) return null
  return {
    id: user.id,
    role: user.role as Role,
    name: user.name,
    email: user.email,
    grade: user.grade,
  }
})

/** 未登录 → 登录页 */
export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

/** 角色不符 → 无权限页 */
export async function requireRole(role: Role) {
  const user = await requireUser()
  if (user.role !== role) redirect('/forbidden')
  return user
}

/** 老师班级归属校验（防止越权访问其他老师的班级） */
export async function requireOwnClass(classId: string) {
  const user = await requireRole('TEACHER')
  const cls = await prisma.class.findFirst({ where: { id: classId, teacherId: user.id } })
  if (!cls) redirect('/forbidden')
  return cls
}
