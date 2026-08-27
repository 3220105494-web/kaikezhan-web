'use client'

import { useTransition } from 'react'
import { toggleFavorite } from '@/app/actions/student'

/** 生词本收藏星标：☆ 收藏 / ★ 已收藏（幂等切换） */
export function FavoriteStar({ wordId, favorited }: { wordId: string; favorited: boolean }) {
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(async () => { await toggleFavorite({ wordId }) })}
      aria-label={favorited ? '取消收藏' : '加入生词本'}
      className={
        'shrink-0 text-lg leading-none transition ' +
        (favorited ? 'text-amber-400' : 'text-slate-300 hover:text-amber-400')
      }
    >
      {favorited ? '★' : '☆'}
    </button>
  )
}
