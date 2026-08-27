'use client'

import { useEffect } from 'react'

/** 注册 Service Worker（PWA 安装/离线缓存前置条件），静默失败不影响使用 */
export function PwaRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return null
}
