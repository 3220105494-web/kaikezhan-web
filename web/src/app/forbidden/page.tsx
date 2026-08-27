export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-slate-700">403</h1>
        <p className="mt-2 text-slate-500">无权访问该页面</p>
        <a href="/" className="mt-4 inline-block text-sm text-blue-600 hover:underline">返回首页</a>
      </div>
    </main>
  )
}
