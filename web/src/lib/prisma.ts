import 'server-only'
import path from 'node:path'
import { PrismaClient } from '@/generated/prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'

/**
 * 解析 SQLite 文件路径。
 * Prisma 7 CLI 将 "file:./dev.db" 相对 prisma.config.ts 所在目录（web/）解析，
 * 运行时 better-sqlite3 同样相对进程 CWD 解析 —— 保持一致即可，无需转换。
 * 保留函数以统一入口，未来换 PostgreSQL 时改 url 即可。
 */
function resolveDbUrl(url: string): string {
  return url
}

const adapter = new PrismaBetterSqlite3({ url: resolveDbUrl(process.env.DATABASE_URL ?? 'file:./dev.db') })

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
