/**
 * 学生端导航项（纯数据，无 'use client'）：侧边栏（student-nav.tsx）与移动端顶栏共用。
 * 图标组件在客户端按 key 映射（与老师端 nav-items 同规则）。
 */
export const NAV_ITEMS = [
  { href: '/dashboard', label: '首页', key: 'dashboard' },
  { href: '/review', label: '今日复习', key: 'review' },
  { href: '/review-plan', label: '复习计划', key: 'reviewplan' },
  { href: '/words', label: '我的词库', key: 'words' },
  { href: '/self-study', label: '自学选词', key: 'selfstudy' },
  { href: '/plan', label: '学习计划', key: 'plan' },
  { href: '/stats', label: '打卡统计', key: 'stats' },
  { href: '/wrong-book', label: '错题本', key: 'wrongbook' },
  { href: '/wordbook', label: '生词本', key: 'wordbook' },
  { href: '/archive', label: '资料库', key: 'archive' },
] as const

export type StudentNavKey = (typeof NAV_ITEMS)[number]['key']
