'use client'

import { useState, useTransition, type KeyboardEvent } from 'react'
import { searchWordsForPublish, type WordSuggestion } from '@/app/actions/teacher'
import { inputCls, labelCls } from './ui'

/**
 * 输入单词添加（T3 增强）：老师直接输入单词加入任务。
 * 精确命中 → 直接添加；不在词库 → 提示 + 相近词建议（点建议即换用该词）。
 * 注意：外层是发布 <form>，这里不能用嵌套 <form>（会破坏水合，见 HANDOFF 踩坑 16），
 * 用 div + 受控 input，回车由 onKeyDown 处理。
 */
export function WordInputAdd({ onAdd }: { onAdd: (wordId: string, word: string) => void }) {
  const [value, setValue] = useState('')
  const [pending, startTransition] = useTransition()
  const [state, setState] = useState<{
    exact?: WordSuggestion
    suggestions: WordSuggestion[]
    message: string
  } | null>(null)

  function submit() {
    const kw = value.trim()
    if (!kw || pending) return
    startTransition(async () => {
      const res = await searchWordsForPublish({ keyword: kw })
      if (res.exact) {
        onAdd(res.exact.wordId, res.exact.word)
        setState({ exact: res.exact, suggestions: [], message: '已添加：' + res.exact.word })
        setValue('')
      } else if (res.suggestions.length > 0) {
        setState({ suggestions: res.suggestions, message: '「' + kw + '」不在词库中，是否改用相近词？' })
      } else {
        setState({ suggestions: [], message: '「' + kw + '」不在词库中，也没找到相近词' })
      }
    })
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3">
      <label className={labelCls} htmlFor="word-input">
        输入单词添加
      </label>
      <div className="flex gap-2">
        <input
          id="word-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="直接输入单词，如 apple"
          className={inputCls + ' w-full'}
          data-testid="word-input"
        />
        <button
          type="button"
          disabled={pending || !value.trim()}
          onClick={submit}
          className="shrink-0 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-50"
          data-testid="word-input-add"
        >
          添加
        </button>
      </div>
      {state && (
        <div className="mt-2 space-y-2 text-xs">
          {state.message && (
            <p className={state.exact ? 'text-emerald-600' : 'text-amber-600'} data-testid="word-input-msg">
              {state.message}
            </p>
          )}
          {state.suggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {state.suggestions.map((s) => (
                <button
                  key={s.wordId}
                  type="button"
                  onClick={() => {
                    onAdd(s.wordId, s.word)
                    setState(null)
                    setValue('')
                  }}
                  className="rounded-md border border-brand-200 bg-white px-2.5 py-1 text-brand-600 transition hover:bg-brand-50"
                  data-testid="word-suggestion"
                >
                  {s.word} <span className="text-slate-400">（{s.translation.slice(0, 12)}）</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
