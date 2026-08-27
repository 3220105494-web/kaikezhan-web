import type { MetadataRoute } from 'next'

/** PWA Manifest：学生端手机"添加到主屏幕"全屏使用 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '开课斩 · 初中英语课课练背单词',
    short_name: '开课斩',
    description: '面向英语老师与学生的课课练背单词系统',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#2b54e8',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
