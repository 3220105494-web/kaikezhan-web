'use client'

import { logout } from '@/app/actions/auth'

/** 退出登录：加大触控面积便于手机点击 */
export function LogoutForm() {
  return (
    <form action={() => logout()}>
      <button
        type="submit"
        className="inline-flex items-center rounded-md px-2.5 py-1.5 text-sm text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
      >
        退出登录
      </button>
    </form>
  )
}
