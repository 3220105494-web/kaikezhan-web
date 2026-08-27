/**
 * 教师端导航/操作图标集：16px 线性图标（stroke 1.8 圆角端点），
 * 风格对齐飞书/钉钉一类后台产品，禁用 emoji 与填充式彩色图标。
 */
import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

function Svg({ children, ...rest }: P) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  )
}

/** 工作台：四宫格 */
export function GridIcon(p: P) {
  return (
    <Svg {...p}>
      <rect x="1.5" y="1.5" width="5.2" height="5.2" rx="1.4" />
      <rect x="9.3" y="1.5" width="5.2" height="5.2" rx="1.4" />
      <rect x="1.5" y="9.3" width="5.2" height="5.2" rx="1.4" />
      <rect x="9.3" y="9.3" width="5.2" height="5.2" rx="1.4" />
    </Svg>
  )
}

/** 班级管理：双人 */
export function UsersIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="5.6" cy="5.2" r="2.4" />
      <path d="M1.6 13.6c.6-2 2.1-3 4-3s3.4 1 4 3" />
      <circle cx="11.4" cy="5.6" r="1.9" />
      <path d="M10.4 10.8c1.5-.2 2.7.7 3.2 2.6" />
    </Svg>
  )
}

/** 词库选词：打开的册子 */
export function BookIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M8 3.6c-1.5-1-3.4-1.3-5.4-1.1v10.4c2-.2 3.9.1 5.4 1.1 1.5-1 3.4-1.3 5.4-1.1V2.5c-2-.2-3.9.1-5.4 1.1Z" />
      <path d="M8 3.6v10.4" />
    </Svg>
  )
}

/** 发布课课练：纸飞机 */
export function SendIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M13.9 2.1 2.3 7.2c-.4.2-.4.7 0 .9l3.9 1.6 1.6 3.9c.2.4.7.4.9 0l5.1-11.6c.1-.4-.2-.7-.6-.6l-.4.1Z" />
      <path d="m6.2 9.7 7.7-7.6" />
    </Svg>
  )
}

/** 完成度：柱状图 */
export function ChartIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M2.5 13.5h11" />
      <rect x="3.2" y="8.4" width="2" height="5.1" rx="0.6" />
      <rect x="7" y="5.4" width="2" height="8.1" rx="0.6" />
      <rect x="10.8" y="2.8" width="2" height="10.7" rx="0.6" />
    </Svg>
  )
}

/** 加号 */
export function PlusIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M8 3v10M3 8h10" />
    </Svg>
  )
}

/** 复制 */
export function CopyIcon(p: P) {
  return (
    <Svg {...p}>
      <rect x="5.4" y="5.4" width="8" height="8" rx="1.6" />
      <path d="M10.6 2.6H4A1.4 1.4 0 0 0 2.6 4v6.6" />
    </Svg>
  )
}

/** 关闭/移除 */
export function XIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="m3.5 3.5 9 9m0-9-9 9" />
    </Svg>
  )
}

/** 搜索 */
export function SearchIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="7" cy="7" r="4.4" />
      <path d="m10.4 10.4 3.1 3.1" />
    </Svg>
  )
}

/** 右箭头 */
export function ChevronRightIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </Svg>
  )
}

/** 左箭头 */
export function ArrowLeftIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M13.5 8H2.5M6 3.5 2.5 8 6 12.5" />
    </Svg>
  )
}

/** 对勾 */
export function CheckIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="m3 8.5 3.2 3.2L13 4.8" />
    </Svg>
  )
}

/** 时钟（截止时间） */
export function ClockIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="8" cy="8" r="6.3" />
      <path d="M8 4.8V8l2.2 1.4" />
    </Svg>
  )
}

/** 学生（单人头像） */
export function UserIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="8" cy="5.4" r="2.7" />
      <path d="M2.8 14c.7-2.4 2.6-3.6 5.2-3.6s4.5 1.2 5.2 3.6" />
    </Svg>
  )
}

/** 刷新 */
export function RefreshIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M13.2 5.2A5.8 5.8 0 0 0 2.6 4.8M2.6 4.8V1.9m0 2.9H5.5" />
      <path d="M2.8 10.8a5.8 5.8 0 0 0 10.6.4m0 0V14m0-2.8H10.5" />
    </Svg>
  )
}

/** 生词本/收藏：星标 */
export function StarIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M8 2.2 9.8 6l4.2.6-3 3 .7 4.2L8 11.9l-3.7 1.9.7-4.2-3-3L6.2 6 8 2.2Z" />
    </Svg>
  )
}

/** 资料库：档案盒 */
export function ArchiveIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M2.6 5.2h10.8v8.6a1 1 0 0 1-1 1H3.6a1 1 0 0 1-1-1V5.2Z" />
      <path d="M2.6 5.2c0-.8.6-1.4 1.4-1.4h8c.8 0 1.4.6 1.4 1.4M5.4 8.2h5.2" />
    </Svg>
  )
}

/** 目标（学习计划） */
export function TargetIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="8" cy="8" r="5.2" />
      <circle cx="8" cy="8" r="2.4" />
      <circle cx="8" cy="8" r="0.4" fill="currentColor" stroke="none" />
    </Svg>
  )
}

/** 日历（打卡统计） */
export function CalendarIcon(p: P) {
  return (
    <Svg {...p}>
      <rect x="2" y="2.8" width="12" height="11.2" rx="1.6" />
      <path d="M2 6h12M5.2 1.6v2.4M10.8 1.6v2.4" />
      <path d="M5 9.4h.01M8 9.4h.01M11 9.4h.01M5 12h.01M8 12h.01" />
    </Svg>
  )
}

/** 警示（错题本） */
export function AlertIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M8 1.9 14.4 13H1.6L8 1.9Z" />
      <path d="M8 6.4v3M8 11.4h.01" />
    </Svg>
  )
}

/** 更多：三点 */
export function MoreIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="3.4" cy="8" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="12.6" cy="8" r="1.1" fill="currentColor" stroke="none" />
    </Svg>
  )
}

/** 喇叭（发音）：机身实心 + 两道声波弧线 */
export function SpeakerIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M2.5 6.2h2.6l3-2.4v8.4l-3-2.4H2.5a1 1 0 0 1-1-1V7.2a1 1 0 0 1 1-1Z" fill="currentColor" stroke="none" />
      <path d="M11 6.3a3.2 3.2 0 0 1 0 3.4" />
      <path d="M12.9 4.5a5.4 5.4 0 0 1 0 7" />
    </Svg>
  )
}

/** 提示：灯泡 */
export function LightbulbIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M8 2.4a4 4 0 0 0-1.7 7.66c.62.42 1.05 1.06 1.15 1.94h1.1c.1-.88.53-1.52 1.15-1.94A4 4 0 0 0 8 2.4Z" />
      <path d="M7.35 12.9h1.3M7.7 14.5h.6" />
    </Svg>
  )
}

/** 看答案：眼睛 */
export function EyeIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M1.8 8S4 4.6 8 4.6 14.2 8 14.2 8 12 11.4 8 11.4 1.8 8 1.8 8Z" />
      <circle cx="8" cy="8" r="1.7" />
    </Svg>
  )
}

/** 斩（斜切一刀） */
export function CutIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M2.5 13.5 13.5 2.5" />
      <path d="m8.9 2.5 4.6 4.6" />
    </Svg>
  )
}

/** 品牌标记：圆角方块 + 一道"斩"痕 */
export function BrandMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden>
      <rect width="28" height="28" rx="7" fill="#2b54e8" />
      <path d="M9.2 18.8 18.8 9.2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="m15.4 9.2 3.4 3.4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
