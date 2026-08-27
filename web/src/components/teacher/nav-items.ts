/**
 * 教师端导航项（纯数据，无 'use client'）：侧边栏（teacher-nav.tsx）与
 * 移动端顶栏（teacher-shell.tsx）共用。图标组件在客户端按 key 映射——
 * 函数组件既不能作为 props 跨服务器/客户端边界，也不能从 'use client'
 * 模块导出给服务器组件使用。
 */
export const NAV_ITEMS = [
  { href: '/teacher', label: '工作台', key: 'dashboard' },
  { href: '/teacher/classes', label: '班级管理', key: 'classes' },
  { href: '/teacher/wordlists', label: '词库选词', key: 'wordlists' },
  { href: '/teacher/assignments', label: '发布课课练', key: 'assignments' },
  { href: '/teacher/progress', label: '完成度', key: 'progress' },
  { href: '/teacher/ranking', label: '打卡排名', key: 'ranking' },
] as const

export type NavKey = (typeof NAV_ITEMS)[number]['key']
