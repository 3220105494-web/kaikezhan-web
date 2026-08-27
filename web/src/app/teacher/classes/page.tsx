import { requireRole } from '@/lib/auth'
import { getClassRoster, getTeacherClasses } from '@/server/progress'
import { CreateClassForm } from '@/components/teacher/create-class-form'
import { ClassRosterPanel } from '@/components/teacher/class-roster-panel'
import { EmptyState, PageHeader } from '@/components/teacher/ui'

/** 班级管理（需求 T1）：创建班级 / 邀请码 / 批量建学生 / 学生名单 */
export default async function TeacherClassesPage() {
  const user = await requireRole('TEACHER')
  const classes = await getTeacherClasses(user.id)

  const classesWithRoster = await Promise.all(
    classes.map(async (c) => ({ ...c, students: await getClassRoster(c.id) })),
  )

  return (
    <div>
      <PageHeader title="班级管理" desc="创建班级、管理学生名单；学生凭邀请码入班" />

      <div className="rise-in mb-5">
        <CreateClassForm />
      </div>

      <div className="space-y-3">
        {classesWithRoster.length === 0 ? (
          <div className="rise-in rounded-xl border border-slate-200/80 bg-white">
            <EmptyState text="还没有班级" sub="创建第一个班级，生成邀请码发给学生" />
          </div>
        ) : (
          classesWithRoster.map((c, i) => (
            <div key={c.id} className="rise-in" style={{ animationDelay: `${i * 40}ms` }}>
              <ClassRosterPanel
                classId={c.id}
                name={c.name}
                inviteCode={c.inviteCode}
                students={c.students}
              />
            </div>
          ))
        )}
      </div>
    </div>
  )
}
