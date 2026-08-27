import { requireRole } from '@/lib/auth'
import { StudentShell } from '@/components/student/student-shell'
import { PronunciationProvider } from '@/components/pronunciation'

/** 学生端布局：所有 (student)/** 页面共用侧边导航壳，非学生角色一律拦截 */
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('STUDENT')
  return (
    <PronunciationProvider>
      <StudentShell userName={user.name}>{children}</StudentShell>
    </PronunciationProvider>
  )
}
