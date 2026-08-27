'use client'

import { useEffect, useState } from 'react'

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(b64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

function bufToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let str = ''
  for (const b of bytes) str += String.fromCharCode(b)
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

type State = 'unsupported' | 'off' | 'on' | 'denied'

/** 复习提醒开关：请求通知权限 → 订阅 Web Push（仅 HTTPS 环境生效） */
export function PushSubscribe() {
  const [state, setState] = useState<State>('off')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !key) {
      setState('unsupported')
      return
    }
    navigator.serviceWorker.ready
      .then(async (reg) => {
        const sub = await reg.pushManager.getSubscription()
        if (sub) setState('on')
        else setState(Notification.permission === 'denied' ? 'denied' : 'off')
      })
      .catch(() => setState('unsupported'))
  }, [])

  async function toggle() {
    if (busy) return
    setBusy(true)
    try {
      if (state === 'on') {
        const reg = await navigator.serviceWorker.ready
        const sub = await reg.pushManager.getSubscription()
        if (sub) {
          await sub.unsubscribe()
          await fetch('/api/push/unsubscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          })
        }
        setState('off')
      } else {
        const perm = await Notification.requestPermission()
        if (perm !== 'granted') {
          setState(perm === 'denied' ? 'denied' : 'off')
          return
        }
        const reg = await navigator.serviceWorker.ready
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
        })
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: sub.endpoint,
            p256dh: sub.getKey('p256dh') ? bufToBase64Url(sub.getKey('p256dh')!) : '',
            auth: sub.getKey('auth') ? bufToBase64Url(sub.getKey('auth')!) : '',
          }),
        })
        setState('on')
      }
    } catch {
      /* 订阅失败静默，保持原状态 */
    } finally {
      setBusy(false)
    }
  }

  if (state === 'unsupported') return null

  const label = state === 'on' ? '复习提醒已开启' : state === 'denied' ? '通知被禁用' : '开启复习提醒'
  const active = state === 'on'

  return (
    <button
      type='button'
      onClick={toggle}
      disabled={busy || state === 'denied'}
      className={
        'w-full rounded-lg px-3 py-2 text-left text-sm transition ' +
        (active ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-600 hover:bg-slate-50')
      }
    >
      {label}
    </button>
  )
}
