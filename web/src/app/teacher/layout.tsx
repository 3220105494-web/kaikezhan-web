import { requireRole } from '@/lib/auth'
import { TeacherShell } from '@/components/teacher/teacher-shell'

/** 教师端布局：所有 /teacher/** 页面共用侧边导航壳，非老师角色一律拦截 */
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('TEACHER')
  return <TeacherShell userName={user.name}>{children}</TeacherShell>
}
