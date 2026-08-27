'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { submitReview } from '@/app/actions/learn'
import type { ReviewWordItem, WordOption } from '@/server/queue'
import { SpeakButton } from '@/components/speak-button'
import { playChime } from '@/lib/sound'

/**
 * 复习流（HANDOFF §6 Phase 3 已拍板规则）：
 * 只考释义四选一（+发音），一次作答定档：答错 Again、答对按用时 Easy/Good/Hard（fsrs.gradeFromAnswer）。
 * 答对一轮 streak+1，连续 3 轮全对自动斩（服务端状态机判定，返回 knockedNow）。
 */

interface AnswerResult {
  correct: boolean
  knockedNow: boolean
  error?: string
}

export function ReviewFlow({ words }: { words: ReviewWordItem[] }) {
  const [index, setIndex] = useState(0)
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [answer, setAnswer] = useState<AnswerResult | null>(null)
  const [stats, setStats] = useState({ total: 0, correct: 0, knocked: 0 })
  const [finished, setFinished] = useState(false)
  const [pending, startTransition] = useTransition()
  // 同帧双击防护：pending/answer 是渲染闭包，双击第二下仍读到旧值（submitReview 非幂等）
  const submittedRef = useRef(false)

  // 快照：与 LearnFlow 同理（防御当前路由 props 刷新，见 actions/learn.ts 顶部注释）；
  // 挂载后只读 queue，勿再读 words；复习会话只认挂载时的到期队列。
  // 答错的词会插回队列「当前 + 30% 总长」的位置重播（短间隔复习），每词限 1 次。
  const [queue, setQueue] = useState(() => words)
  const replayedOnce = useRef<Set<string>>(new Set())
  const word = queue[index]
  if (!word) return null

  function requeue(item: ReviewWordItem) {
    if (replayedOnce.current.has(item.wordId)) return
    replayedOnce.current.add(item.wordId)
    setQueue((q) => {
      const offset = Math.max(1, Math.ceil(q.length * 0.3))
      const next = [...q]
      const at1 = Math.min(next.length, index + offset)
      next.splice(at1, 0, item)
      const at2 = Math.min(next.length, index + offset * 2)
      next.splice(at2, 0, item)
      return next
    })
  }

  function answerQuiz(opt: WordOption) {
    if (submittedRef.current) return
    submittedRef.current = true
    if (pending || answer) return
    const durationMs = Date.now() - startedAt
    startTransition(async () => {
      const res = await submitReview({
        wordId: word.wordId,
        assignmentId: word.assignmentId,
        correct: opt.correct,
        durationMs,
      })
      // 服务端拒绝（如词已在别处被斩）：显示错误但仍可"下一词"，不死锁在本词
      if (!res.ok) {
        setAnswer({ correct: false, knockedNow: false, error: res.error ?? '该词当前无法复习' })
        return
      }
      setAnswer({ correct: opt.correct, knockedNow: res.knockedNow ?? false })
      if (res.knockedNow) playChime('knock') // 斩词音效
      if (!opt.correct) requeue(word) // 答错 → 30% 位置重播
      setStats((s) => ({
        total: s.total + 1,
        correct: s.correct + (opt.correct ? 1 : 0),
        knocked: s.knocked + (res.knockedNow ? 1 : 0),
      }))
    })
  }

  function next() {
    submittedRef.current = false
    setAnswer(null)
    setStartedAt(Date.now())
    if (index + 1 >= queue.length) setFinished(true)
    else setIndex((i) => i + 1)
  }

  if (finished) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-3xl bg-white p-8 text-center shadow-sm">
        <h2 className="mt-3 text-xl font-bold">今日复习完成</h2>
        <p className="mt-2 text-sm text-slate-500">共 {stats.total} 词 · 斩 {stats.knocked} 词</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/dashboard" className="rounded-full border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50">
            返回首页
          </Link>
          <Link href="/words" className="rounded-full bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700">
            我的词库
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>复习中</span>
        <span>
          {index + 1} / {queue.length}
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
        <div
          className="h-1.5 rounded-full bg-amber-500 transition-all"
          style={{ width: `${(index / queue.length) * 100}%` }}
        />
      </div>

      <div className="mt-6 rounded-2xl bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <h2 className="text-3xl font-bold">{word.word}</h2>
          <SpeakButton text={word.word} />
        </div>
        <p className="mt-1 text-sm text-slate-500">{word.phoneticUs ? `/ ${word.phoneticUs} /` : ''}</p>

        <div className="mt-6">
          <div className="grid grid-cols-2 gap-3">
            {word.options.map((opt, i) => (
              <button
                key={opt.label + '-' + i}
                type="button"
                disabled={pending || answer !== null}
                onClick={() => answerQuiz(opt)}
                data-correct={opt.correct ? 'true' : 'false'}
                className={`rounded-2xl border px-4 py-3 text-left text-sm transition disabled:opacity-60 ${
                  answer && opt.correct
                    ? 'border-green-500 bg-green-50 font-medium'
                    : answer
                      ? 'border-slate-200 opacity-40'
                      : 'border-slate-200 hover:border-blue-400 hover:bg-blue-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {answer && (
            <div className="mt-4">
              <p
                className={`rounded-2xl p-3 text-sm ${answer.error ? 'bg-slate-50 text-slate-600' : answer.correct ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}
                data-result={answer.error ? 'error' : answer.correct ? 'correct' : 'wrong'}
              >
                {answer.error ? answer.error : `${word.translation}${answer.knockedNow ? ' · 已斩' : ''}`}
              </p>
              <button
                type="button"
                onClick={next}
                className="mt-3 w-full rounded-full bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                下一词
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
