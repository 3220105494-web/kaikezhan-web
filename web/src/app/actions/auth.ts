'use server'

import { redirect } from 'next/navigation'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { createSession, deleteSession } from '@/lib/session'

const LoginSchema = z.object({
  email: z.string().trim().email({ message: '邮箱格式不正确' }),
  password: z.string().min(6, { message: '密码至少 6 位' }),
})

const RegisterSchema = LoginSchema.extend({
  name: z.string().trim().min(2, { message: '姓名至少 2 个字' }),
  role: z.enum(['STUDENT', 'TEACHER']),
  grade: z.coerce.number().int().min(7).max(9).optional(),
  inviteCode: z.string().trim().optional(),
})

export interface AuthFormState {
  error?: string
}

/** 登录 */
export async function login(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = LoginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? '输入有误' }
  }
  const { email, password } = parsed.data
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) return { error: '账号不存在' }
  const ok = await bcrypt.compare(password, user.passwordHash)
  if (!ok) return { error: '密码错误' }

  await createSession(user.id, user.role as 'TEACHER' | 'STUDENT')
  redirect(user.role === 'TEACHER' ? '/teacher' : '/dashboard')
}

/** 注册（学生可填邀请码入班） */
export async function register(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = RegisterSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    name: formData.get('name'),
    role: formData.get('role') ?? 'STUDENT',
    grade: formData.get('grade') || undefined,
    inviteCode: formData.get('inviteCode') || undefined,
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? '输入有误' }
  }
  const { email, password, name, role, grade, inviteCode } = parsed.data

  const exists = await prisma.user.findUnique({ where: { email } })
  if (exists) return { error: '该邮箱已注册' }

  const user = await prisma.user.create({
    data: {
      email,
      name,
      role,
      grade: role === 'STUDENT' ? grade ?? null : null,
      passwordHash: await bcrypt.hash(password, 10),
    },
  })

  // 学生 + 邀请码 → 自动入班
  if (role === 'STUDENT' && inviteCode) {
    const cls = await prisma.class.findUnique({ where: { inviteCode } })
    if (cls) {
      await prisma.classMember.create({ data: { classId: cls.id, studentId: user.id } })
    } else {
      return { error: '邀请码无效，请向老师确认' }
    }
  }

  await createSession(user.id, role)
  redirect(role === 'TEACHER' ? '/teacher' : '/dashboard')
}

/** 登出 */
export async function logout(): Promise<void> {
  await deleteSession()
  redirect('/login')
}
