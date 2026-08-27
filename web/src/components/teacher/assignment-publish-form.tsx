'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { publishAssignment, queryWordlist, type QueryWordlistResult } from '@/app/actions/teacher'
import { takeSelectedWordIds } from './selection-store'
import { WordInputAdd } from './word-input-add'
import { CheckIcon, SearchIcon, SendIcon } from '@/components/icons'
import { btnPrimaryCls, inputCls, labelCls } from './ui'

interface ClassOption {
  id: string
  name: string
}

interface WordlistOption {
  listId: string
  name: string
  wordCount: number
}

type WordRow = NonNullable<QueryWordlistResult['words']>[number]

function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * 发布课课练（需求 T3）：标题/班级/截止时间 + 两种选词模式——
 * - 整词库发布（WORDLIST）：发布该词库全部单词，发布时服务端固化快照
 * - 自由勾选（CUSTOM）：分页词表勾选；挂载时自动带入词库页 localStorage 勾选
 */
export function AssignmentPublishForm({
  classes,
  wordlists,
  presetListId,
}: {
  classes: ClassOption[]
  wordlists: WordlistOption[]
  presetListId?: string
}) {
  const [pending, startTransition] = useTransition()
  const [title, setTitle] = useState('')
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [dueDate, setDueDate] = useState('')
  const [listId, setListId] = useState(presetListId ?? wordlists[0]?.listId ?? '')
  const [wholeList, setWholeList] = useState(Boolean(presetListId))
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [adoptedCount, setAdoptedCount] = useState(0)
  const [rows, setRows] = useState<WordRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [published, setPublished] = useState<{ id: string; title: string; classId: string } | null>(null)

  const listName = useMemo(
    () => wordlists.find((w) => w.listId === listId)?.name ?? '',
    [wordlists, listId],
  )

  // 挂载后带入词库页勾选的词（localStorage 一次性传递）
  useEffect(() => {
    const ids = takeSelectedWordIds()
    if (ids.length > 0) {
      setSelected(new Set(ids))
      setAdoptedCount(ids.length)
    }
  }, [])

  // 路由 query 变化但组件实例保留（踩坑 11）：?listId=A → ?listId=B 要跟进切换
  useEffect(() => {
    if (presetListId) {
      setListId(presetListId)
      setWholeList(true)
      setPage(1)
    }
  }, [presetListId])

  // 词表加载（选词模式）：listId/页码/关键词变化时重新取
  useEffect(() => {
    if (wholeList) return
    if (!listId) return
    let cancelled = false
    setLoading(true)
    queryWordlist({ listId, page, keyword })
      .then((res) => {
        if (cancelled) return
        if (res.ok && res.words && res.total !== undefined) {
          setRows(res.words)
          setTotal(res.total)
        } else {
          setError(res.error ?? '词表加载失败')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [listId, page, keyword, wholeList])

  const totalPages = Math.max(1, Math.ceil(total / 50))
  const pageIds = rows.map((r) => r.wordId)
  const allPageChecked = pageIds.length > 0 && pageIds.every((id) => selected.has(id))

  function togglePage() {
    const next = new Set(selected)
    if (allPageChecked) pageIds.forEach((id) => next.delete(id))
    else pageIds.forEach((id) => next.add(id))
    setSelected(next)
  }

  const valid =
    title.trim().length >= 2 &&
    Boolean(classId) &&
    (wholeList ? Boolean(listId) : selected.size > 0)

  function submit() {
    if (!valid) return
    setError('')
    setPublished(null)
    startTransition(async () => {
      const res = await publishAssignment({
        title: title.trim(),
        classId,
        dueDate: dueDate || undefined,
        wordListId: wholeList ? listId : undefined,
        wordIds: wholeList ? undefined : [...selected],
      })
      if (res.ok && res.assignmentId) {
        setPublished({ id: res.assignmentId, title: title.trim(), classId })
        setTitle('')
        setDueDate('')
        setSelected(new Set())
        setAdoptedCount(0)
      } else {
        setError(res.error ?? '发布失败，请重试')
      }
    })
  }

  return (
    <form
      className="rise-in overflow-hidden rounded-xl border border-slate-200/80 bg-white"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      data-testid="publish-form"
    >
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-800">发布新课课练</h2>
        <p className="mt-0.5 text-xs text-slate-400">选词 → 选班级 → 设截止时间 → 发布，学生端即刻可见</p>
      </div>

      <div className="space-y-5 px-5 py-5">
        {/* 基本信息 */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="assign-title" className={labelCls}>
              课课练标题
            </label>
            <input
              id="assign-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="如：Unit 2 单词过关"
              className={`${inputCls} w-full`}
              data-testid="assign-title"
            />
          </div>
          <div>
            <label htmlFor="assign-class" className={labelCls}>
              发布班级
            </label>
            <select
              id="assign-class"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className={`${inputCls} w-full`}
              data-testid="assign-class"
            >
              {classes.length === 0 && <option value="">（请先创建班级）</option>}
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="assign-due" className={labelCls}>
              截止时间（可选）
            </label>
            <input
              id="assign-due"
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`${inputCls} w-full`}
              data-testid="assign-due"
            />
          </div>
        </div>

        {/* 选词 */}
        <div>
          <label htmlFor="assign-list" className={labelCls}>
            词库来源
          </label>
          <select
            id="assign-list"
            value={listId}
            onChange={(e) => {
              setListId(e.target.value)
              setPage(1)
            }}
            className={`${inputCls} w-full sm:w-96`}
            data-testid="assign-list"
          >
            {wordlists.map((w) => (
              <option key={w.listId} value={w.listId}>
                {w.name}（{w.wordCount} 词）
              </option>
            ))}
          </select>

          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={wholeList}
              onChange={(e) => setWholeList(e.target.checked)}
              className="h-4 w-4 rounded accent-brand-600"
              data-testid="whole-list-toggle"
            />
            整词库发布（该词库全部单词，发布时固化词集）
          </label>

          {!wholeList && (
            <div className="mt-3">
              <WordInputAdd onAdd={(wordId) => setSelected((prev) => new Set(prev).add(wordId))} />
            </div>
          )}

          {wholeList ? (
            <p className="mt-3 rounded-lg bg-brand-50/70 px-3.5 py-2.5 text-xs text-brand-700">
              {listName
                ? `将发布「${listName}」全部单词（${wordlists.find((w) => w.listId === listId)?.wordCount ?? '?'} 词）`
                : '请选择词库'}
            </p>
          ) : (
            <div className="mt-3 rounded-lg border border-slate-200/80">
              {/* 词表工具行 */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-3 py-2.5">
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    placeholder="搜索单词或释义"
                    className={`${inputCls} w-44 py-1.5 pl-8 text-xs`}
                    data-testid="picker-search"
                    onChange={(e) => {
                      // 输入即搜索（本地词库，50 词/页无压力）
                      setPage(1)
                      setKeyword(e.target.value)
                    }}
                  />
                </div>
                <button type="button" onClick={togglePage} className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 transition hover:bg-slate-50">
                  {allPageChecked ? '取消本页全选' : '全选本页'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(new Set())}
                  className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 transition hover:bg-slate-50"
                >
                  清空已选
                </button>
                <span className="ml-auto text-xs text-slate-500">
                  已选 <span className="font-semibold tabular-nums text-brand-600" data-testid="publish-selected-count">{selected.size}</span> 词
                  {adoptedCount > 0 && <span className="ml-2 text-slate-400">（已带入词库页勾选的 {adoptedCount} 词）</span>}
                </span>
              </div>

              {/* 词表 */}
              {loading ? (
                <p className="px-4 py-10 text-center text-xs text-slate-400">加载中…</p>
              ) : rows.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-slate-400">该筛选下没有单词</p>
              ) : (
                <div className="max-h-80 overflow-y-auto">
                  <ul className="divide-y divide-slate-100">
                    {rows.map((w) => (
                      <li key={w.wordId} className="flex items-center gap-3 px-3.5 py-2 text-sm transition hover:bg-slate-50/60">
                        <input
                          type="checkbox"
                          checked={selected.has(w.wordId)}
                          onChange={() => {
                            const next = new Set(selected)
                            if (next.has(w.wordId)) next.delete(w.wordId)
                            else next.add(w.wordId)
                            setSelected(next)
                          }}
                          className="h-4 w-4 rounded accent-brand-600"
                        />
                        <span className="w-32 shrink-0 font-medium text-slate-800">{w.word}</span>
                        <span className="w-28 shrink-0 font-mono text-xs text-slate-400">{w.phoneticUs ?? ''}</span>
                        <span className="min-w-0 flex-1 truncate text-slate-500">{w.translation}</span>
                        {w.inKaogang && (
                          <span className="shrink-0 rounded bg-purple-50 px-1.5 py-0.5 text-[11px] font-medium text-purple-600">考纲</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 分页 */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 px-3.5 py-2 text-xs text-slate-500">
                  <span className="tabular-nums">第 {page} / {totalPages} 页</span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="text-brand-600 hover:underline disabled:opacity-40"
                    >
                      ← 上一页
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="text-brand-600 hover:underline disabled:opacity-40"
                    >
                      下一页 →
                    </button>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 提交与结果 */}
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <button type="submit" disabled={pending || !valid} className={btnPrimaryCls} data-testid="publish-btn">
            <SendIcon />
            发布课课练
          </button>
          <span className="text-xs text-slate-400">
            {classes.length === 0 ? '请先在班级管理中创建班级' : valid ? '发布后学生端即刻可见' : '请补全标题、班级与选词'}
          </span>
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>}
        {published && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
            <CheckIcon className="text-emerald-600" />
            <span className="text-sm text-emerald-800">「{published.title}」已发布</span>
            <Link
              href={`/teacher/progress?classId=${published.classId}&assignmentId=${published.id}`}
              className="ml-auto text-xs font-medium text-emerald-700 underline-offset-2 hover:underline"
              data-testid="go-progress"
            >
              查看完成度 →
            </Link>
          </div>
        )}
      </div>
    </form>
  )
}
