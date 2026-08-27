'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { completeLearnWord, learnKnock, logAttempt } from '@/app/actions/learn'
import type { LearnWordItem, WordOption } from '@/server/queue'
import { SpeakButton } from '@/components/speak-button'
import { usePronunciation } from '@/components/pronunciation'
import { playChime } from '@/lib/sound'
import { speakExample, speakWord } from '@/lib/speak'
import { toggleFavorite } from '@/app/actions/student'
import { CutIcon, EyeIcon, LightbulbIcon, RefreshIcon, SpeakerIcon, StarIcon } from '@/components/icons'

/**
 * 学习流（百词斩式）：
 * - 学习轮：词 + 音标 + 例句（自动读）+ 释义四选一 + 底部[斩/提示/再读]
 *   答错不判死：该选项标红可继续选（可连错几次）；答对过关。
 *   答错过的词插回队列 30% 位置重播（短间隔复习）。
 * - 拼写轮：学习轮全部结束后，统一来一轮全拼写（听发音拼词），加深印象。
 */
type Phase = 'learn' | 'spell'
type CardPhase = 'idle' | 'hinted' | 'correct'

interface SpellTile {
  id: number
  letter: string
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function LearnFlow({ assignmentId, assignmentTitle, words }: { assignmentId: string; assignmentTitle: string; words: LearnWordItem[] }) {
  const [phase, setPhase] = useState<Phase>('learn')
  const [index, setIndex] = useState(0)
  // 学习轮队列（可追加：答错词插 30% 位置重播）
  const [queue, setQueue] = useState<LearnWordItem[]>(() => words)
  const replayedOnce = useRef<Set<string>>(new Set())
  const [wrongTapped, setWrongTapped] = useState<Set<string>>(new Set())
  const [cardPhase, setCardPhase] = useState<CardPhase>('idle')
  const [spellPool, setSpellPool] = useState<SpellTile[]>([])
  const [spellAnswer, setSpellAnswer] = useState<SpellTile[]>([])
  const [spellWrong, setSpellWrong] = useState(false)
  const [spellRevealed, setSpellRevealed] = useState(false)
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [stats, setStats] = useState({ correct: 0, wrong: 0, knocked: 0, spelled: 0 })
  const [finished, setFinished] = useState(false)
  const [pending, startTransition] = useTransition()
  const completeRef = useRef(false)
  const spellDoneRef = useRef(false)
  const { accent } = usePronunciation()
  const [favSet, setFavSet] = useState<Set<string>>(() => new Set(words.filter((w) => w.favorited).map((w) => w.wordId)))

  const word = phase === 'learn' ? queue[index] : words[index]
  const total = phase === 'learn' ? queue.length : words.length
  const phonetic = word ? ((accent === 'uk' ? word.phoneticUk : word.phoneticUs) ?? word.phoneticUs ?? word.phoneticUk) : null

  // 学习轮：新词自动读例句
  useEffect(() => {
    if (phase === 'learn' && word?.exampleEn) speakExample(word.word, accent)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, phase, word?.wordId])

  // 拼写轮：切词自动读单词
  useEffect(() => {
    if (phase === 'spell' && word) speakWord(word.word, accent)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, word?.wordId])

  useEffect(() => {
    if (finished) playChime('done')
  }, [finished])

  // 切词时重置字母块（学习轮也用同一套数据，无副作用）
  useEffect(() => {
    if (word) {
      setSpellPool(shuffle(word.word.split('').map((letter, id) => ({ letter, id }))))
      setSpellAnswer([])
      setSpellWrong(false)
      setSpellRevealed(false)
      spellDoneRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word?.word, phase])

  if (!word) return null

  const isFav = favSet.has(word.wordId)

  function toggleFav() {
    const next = new Set(favSet)
    if (next.has(word.wordId)) next.delete(word.wordId)
    else next.add(word.wordId)
    setFavSet(next)
    void toggleFavorite({ wordId: word.wordId })
  }

  function advance() {
    if (phase === 'learn') {
      if (index + 1 >= queue.length) {
        // 学习轮结束 → 拼写轮
        setPhase('spell')
        setIndex(0)
        completeRef.current = false
        setStartedAt(Date.now())
      } else {
        setIndex((i) => i + 1)
        completeRef.current = false
        setCardPhase('idle')
        setWrongTapped(new Set())
        setStartedAt(Date.now())
      }
    } else {
      if (index + 1 >= words.length) setFinished(true)
      else {
        setIndex((i) => i + 1)
        setStartedAt(Date.now())
      }
    }
  }

  function completeWord() {
    if (completeRef.current) return
    completeRef.current = true
    startTransition(async () => {
      const res = await completeLearnWord({ wordId: word.wordId, assignmentId })
      if (!res.ok) {
        completeRef.current = false
        return
      }
      advance()
    })
  }

  function knock() {
    if (completeRef.current || pending) return
    if (cardPhase === 'correct') return
    completeRef.current = true
    setStats((s) => ({ ...s, knocked: s.knocked + 1 }))
    startTransition(async () => {
      const res = await learnKnock({ wordId: word.wordId, assignmentId })
      if (!res.ok) {
        completeRef.current = false
        return
      }
      playChime('knock')
      advance()
    })
  }

  function answerQuiz(opt: WordOption) {
    if (pending || completeRef.current) return
    if (cardPhase === 'correct' || wrongTapped.has(opt.label)) return
    const durationMs = Date.now() - startedAt
    if (opt.correct) {
      void logAttempt({ wordId: word.wordId, assignmentId, questionType: 'DEFINITION', correct: true, durationMs })
      setCardPhase('correct')
      setStats((s) => ({ ...s, correct: s.correct + 1 }))
      playChime('correct')
      if (wrongTapped.size > 0) requeue() // 答错过 → 30% 位置重播
      window.setTimeout(() => completeWord(), 450)
    } else {
      void logAttempt({ wordId: word.wordId, assignmentId, questionType: 'DEFINITION', correct: false, durationMs })
      setWrongTapped((prev) => new Set(prev).add(opt.label))
      setStats((s) => ({ ...s, wrong: s.wrong + 1 }))
      playChime('error')
      if (word.exampleEn) speakExample(word.word, accent)
    }
  }

  // 短间隔复习：答错过的词插回队列「当前 + 30%」和「当前 + 60%」两个位置重播（每词一次，共 2 次）
  function requeue() {
    if (replayedOnce.current.has(word.wordId)) return
    replayedOnce.current.add(word.wordId)
    setQueue((q) => {
      const offset = Math.max(1, Math.ceil(q.length * 0.3))
      const next = [...q]
      const at1 = Math.min(next.length, index + offset)
      next.splice(at1, 0, word)
      const at2 = Math.min(next.length, index + offset * 2)
      next.splice(at2, 0, word)
      return next
    })
  }

  function hint() {
    if (cardPhase === 'correct') return
    setCardPhase('hinted')
  }

  function reRead() {
    if (word.exampleEn) speakExample(word.word, accent)
    else speakWord(word.word, accent)
  }

  function optionClass(opt: WordOption): string {
    const base = 'rounded-2xl border px-3 py-4 text-left text-sm transition '
    if (cardPhase === 'correct') {
      return opt.correct ? base + 'border-green-500 bg-green-50 font-medium text-green-800' : base + 'border-slate-200 opacity-50'
    }
    if (cardPhase === 'hinted') {
      return opt.correct ? base + 'border-green-500 bg-green-50 font-medium text-green-800' : base + 'border-slate-200 opacity-60'
    }
    if (wrongTapped.has(opt.label)) {
      return base + 'border-red-300 bg-red-50 text-red-500 opacity-70'
    }
    return base + 'border-slate-200 hover:border-brand-400 hover:bg-brand-50'
  }

  // ---------- 拼写 ----------

  function addSpellLetter(tile: SpellTile) {
    if (pending) return
    const next = [...spellAnswer, tile]
    setSpellPool(spellPool.filter((t) => t.id !== tile.id))
    setSpellAnswer(next)
    if (next.length === word.word.length) judgeSpell(next)
  }

  function judgeSpell(answer: SpellTile[]) {
    if (spellDoneRef.current) return
    const guess = answer.map((t) => t.letter).join('').toLowerCase()
    const durationMs = Date.now() - startedAt
    if (guess === word.word.toLowerCase()) {
      spellDoneRef.current = true
      void logAttempt({ wordId: word.wordId, assignmentId, questionType: 'SPELL', correct: true, durationMs })
      setStats((s) => ({ ...s, spelled: s.spelled + 1 }))
      playChime('correct')
      window.setTimeout(() => advance(), 350)
    } else {
      void logAttempt({ wordId: word.wordId, assignmentId, questionType: 'SPELL', correct: false, durationMs })
      setStats((s) => ({ ...s, wrong: s.wrong + 1 }))
      playChime('error')
      if (word.exampleEn) speakExample(word.word, accent)
      setSpellWrong(true)
      setStartedAt(Date.now())
    }
  }

  function removeSpellLetter(tile: SpellTile) {
    if (pending) return
    setSpellAnswer(spellAnswer.filter((t) => t.id !== tile.id))
    setSpellPool([...spellPool, tile])
  }

  function clearSpell() {
    if (pending) return
    setSpellPool([...spellPool, ...spellAnswer])
    setSpellAnswer([])
    setSpellWrong(false)
  }

  function revealSpell() {
    setSpellRevealed(true)
    setSpellWrong(false)
    setSpellAnswer([])
    setSpellPool(shuffle(word.word.split('').map((letter, id) => ({ letter, id }))))
    setStartedAt(Date.now())
  }

  if (finished) {
    return (
      <div className='mx-auto mt-16 max-w-md rounded-3xl bg-white p-8 text-center shadow-sm'>
        <h2 className='mt-3 text-xl font-bold'>{assignmentTitle} 学习完成</h2>
        <p className='mt-2 text-sm text-slate-500'>
          共 {words.length} 词 · 释义答对 {stats.correct} · 拼写 {stats.spelled} · 斩 {stats.knocked}
        </p>
        <div className='mt-6 flex justify-center gap-3'>
          <Link href='/dashboard' className='rounded-full border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50'>返回首页</Link>
          <Link href='/review' className='rounded-full bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700'>去复习</Link>
        </div>
      </div>
    )
  }

  return (
    <div className='mx-auto max-w-xl'>
      <div className='flex items-center justify-between text-xs text-slate-400'>
        <span>{phase === 'learn' ? assignmentTitle : '拼写复习'}</span>
        <span>{index + 1} / {total}</span>
      </div>
      <div className='mt-1 h-1.5 w-full rounded-full bg-slate-100'>
        <div className='h-1.5 rounded-full bg-brand-500 transition-all' style={{ width: (index / total) * 100 + '%' }} />
      </div>

      <div className='mt-6 rounded-3xl bg-white p-6 shadow-sm sm:p-8'>
        {/* 词 + 词下音标 */}
        <div className='flex items-start justify-between gap-3'>
          <div className='min-w-0'>
            <div className='flex items-center gap-2'>
              <h2 className='text-3xl font-bold'>{word.word}</h2>
              {phase === 'learn' && <SpeakButton text={word.word} />}
            </div>
            <p className='mt-1 text-sm text-slate-500'>
              {phonetic ? '/' + phonetic + '/' : ''}
            </p>
          </div>
          {phase === 'learn' && (
            <button
              type='button'
              onClick={toggleFav}
              aria-label={isFav ? '取消收藏' : '收藏到生词本'}
              title={isFav ? '取消收藏' : '收藏到生词本'}
              className={'shrink-0 rounded-full p-2 transition ' + (isFav ? 'bg-amber-50 text-amber-400' : 'text-slate-300 hover:bg-slate-50 hover:text-amber-400')}
            >
              <StarIcon className='h-5 w-5' fill={isFav ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        {phase === 'learn' ? (
          <>
            {/* 例句（只显示英文，中文等点「提示」才出现） */}
            {word.exampleEn && (
              <div className='mt-4 rounded-2xl bg-brand-50 p-4'>
                <div className='flex items-start justify-between gap-2'>
                  <p className='text-lg text-slate-800'>{word.exampleEn}</p>
                  <SpeakButton text={word.exampleEn} />
                </div>
              </div>
            )}

            {/* 四个意思卡片（释义四选一） */}
            <div className='mt-5 grid grid-cols-2 gap-3'>
              {word.options.map((opt, i) => (
                <button
                  key={opt.label + '-' + i}
                  type='button'
                  disabled={cardPhase === 'correct' || wrongTapped.has(opt.label)}
                  onClick={() => answerQuiz(opt)}
                  data-correct={opt.correct ? 'true' : 'false'}
                  className={optionClass(opt)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 提示：例句中文 + 英释 + 词性 */}
            {cardPhase === 'hinted' && (
              <div className='mt-4 rounded-2xl bg-brand-50 p-4 text-sm text-slate-600' data-hint>
                {word.exampleCn && <p className='text-slate-800'>{word.exampleCn}</p>}
                {word.enDefinition && <p className='mt-1'>{word.enDefinition}</p>}
                {word.pos && <p className='mt-1 text-xs text-slate-400'>{word.pos}</p>}
              </div>
            )}

            {/* 底部三按钮：斩 / 提示 / 再读（纯图标） */}
            <div className='mt-6 grid grid-cols-3 gap-3'>
              <button
                type='button'
                onClick={knock}
                disabled={pending || cardPhase === 'correct'}
                aria-label='斩词'
                title='斩词'
                className='flex items-center justify-center rounded-full border border-slate-200 py-3 text-slate-500 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 disabled:opacity-50'
              >
                <CutIcon className='h-6 w-6' />
              </button>
              <button
                type='button'
                onClick={hint}
                disabled={cardPhase === 'correct'}
                aria-label='提示'
                title='提示'
                className='flex items-center justify-center rounded-full border border-slate-200 py-3 text-slate-500 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-600 disabled:opacity-50'
              >
                <LightbulbIcon className='h-6 w-6' />
              </button>
              <button
                type='button'
                onClick={reRead}
                aria-label='再读'
                title='再读'
                className='flex items-center justify-center rounded-full border border-slate-200 py-3 text-slate-500 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600'
              >
                <SpeakerIcon className='h-6 w-6' />
              </button>
            </div>
          </>
        ) : (
          <>
            {/* 拼写轮：释义提示 + 自动朗读 */}
            <div className='mt-4 flex flex-col items-center gap-3'>
              <p className='text-lg font-medium text-slate-700'>{word.translation}</p>
              <SpeakButton text={word.word} />
            </div>

            {word.isPhrase ? (
              /* 多词短语不做拼写检测，直接过 */
              <div className='mt-6 text-center'>
                <button type='button' onClick={advance} className='rounded-full bg-brand-600 px-8 py-2.5 text-sm font-medium text-white hover:bg-brand-700'>
                  下一词
                </button>
              </div>
            ) : (
              <>
                {spellRevealed && (
              <p className='mt-3 rounded-xl bg-amber-50 p-3 text-center text-sm' data-spell-reveal>
                正确拼写：<span className='font-bold' data-correct-spelling>{word.word}</span>
              </p>
            )}

            {spellWrong && (
              <div className='mt-3 flex justify-center gap-2' data-spell-wrong>
                <button type='button' onClick={clearSpell} aria-label='清空重试' title='清空重试' className='rounded-full border border-slate-200 p-2.5 text-slate-500 transition hover:bg-slate-50'>
                  <RefreshIcon className='h-5 w-5' />
                </button>
                <button type='button' onClick={revealSpell} aria-label='看答案' title='看答案' className='rounded-full bg-amber-500 p-2.5 text-white transition hover:bg-amber-600'>
                  <EyeIcon className='h-5 w-5' />
                </button>
              </div>
            )}

            <div className='mt-4 flex flex-wrap justify-center gap-2' data-spell-answer>
              {Array.from({ length: word.word.length }).map((_, i) => {
                const t = spellAnswer[i]
                return t ? (
                  <button key={t.id} type='button' onClick={() => removeSpellLetter(t)} data-spell-slot className='h-11 w-11 rounded-xl border border-brand-300 bg-brand-50 text-lg font-bold text-brand-700'>
                    {t.letter}
                  </button>
                ) : (
                  <span key={'e' + i} data-spell-slot-empty className='h-11 w-11 rounded-xl border border-dashed border-slate-200' />
                )
              })}
            </div>

            <div className='mt-4 flex flex-wrap justify-center gap-2' data-spell-letters>
              {spellPool.map((t) => (
                <button key={t.id} type='button' disabled={pending} onClick={() => addSpellLetter(t)} data-spell-letter={t.letter} className='h-11 w-11 rounded-xl border border-slate-200 bg-slate-50 text-lg font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 disabled:opacity-50'>
                  {t.letter}
                </button>
              ))}
            </div>

            {spellAnswer.length > 0 && !spellWrong && (
              <button type='button' onClick={clearSpell} aria-label='清空' title='清空' className='mx-auto mt-3 flex rounded-full p-1.5 text-slate-300 transition hover:bg-slate-50 hover:text-slate-500'>
                <RefreshIcon className='h-4 w-4' />
              </button>
            )}
            </>
          )}
        </>
      )}
      </div>
    </div>
  )
}
