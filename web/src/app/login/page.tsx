'use client'

import { useActionState } from 'react'
import { login, register, type AuthFormState } from '@/app/actions/auth'

const initialState: AuthFormState = {}

export default function LoginPage() {
  const [loginState, loginAction, loginPending] = useActionState(login, initialState)
  const [regState, regAction, regPending] = useActionState(register, initialState)

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="w-full max-w-md space-y-8 rounded-2xl bg-white p-8 shadow-sm">
        <header className="text-center">
          <h1 className="text-2xl font-bold">开课斩</h1>
          <p className="mt-1 text-sm text-slate-500">初中英语课课练背单词系统</p>
        </header>

        {/* 登录 */}
        <form action={loginAction} className="space-y-4">
          <h2 className="font-medium">登录</h2>
          <input
            name="email" type="email" required placeholder="邮箱"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            name="password" type="password" required placeholder="密码"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          {loginState.error && <p className="text-sm text-red-600">{loginState.error}</p>}
          <button
            type="submit" disabled={loginPending}
            className="w-full rounded-lg bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loginPending ? '登录中…' : '登录'}
          </button>
          <p className="text-center text-xs text-slate-400">演示账号：teacher@demo.com / student@demo.com（密码 demo1234）</p>
        </form>

        <hr />

        {/* 注册 */}
        <form action={regAction} className="space-y-4">
          <h2 className="font-medium">注册</h2>
          <input
            name="name" required placeholder="姓名"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            name="email" type="email" required placeholder="邮箱"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            name="password" type="password" required placeholder="密码（至少 6 位）"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="flex gap-3">
            <select name="role" defaultValue="STUDENT" className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="STUDENT">学生</option>
              <option value="TEACHER">老师</option>
            </select>
            <input
              name="grade" type="number" min={7} max={9} placeholder="年级(7/8/9)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <input
            name="inviteCode" placeholder="班级邀请码（学生选填）"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          {regState.error && <p className="text-sm text-red-600">{regState.error}</p>}
          <button
            type="submit" disabled={regPending}
            className="w-full rounded-lg border border-blue-600 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50"
          >
            {regPending ? '注册中…' : '注册'}
          </button>
        </form>
      </div>
    </main>
  )
}
