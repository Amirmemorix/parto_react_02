import { app } from "electron"
import path from "path"
import fs from "fs"
import { execSync } from "child_process"

let prisma = null

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true })
}

function copyIfMissing(src, dest) {
  if (fs.existsSync(dest)) return
  ensureDir(path.dirname(dest))
  fs.copyFileSync(src, dest)
}

function getTemplateDbPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "prisma", "dev.sqlite")
  }

  return path.join(app.getAppPath(), "..", "prisma", "dev.sqlite")
}

export function getDbPath() {
  const userData = app.getPath("userData")
  return path.join(userData, "db", "cafeolga.sqlite")
}

export async function getPrisma() {
  if (prisma) return prisma

  const dbPath = getDbPath()
  ensureDir(path.dirname(dbPath))

  const isNewDb = !fs.existsSync(dbPath)

  // اگر دیتابیس وجود نداره، از template کپی کن
  const templatePath = getTemplateDbPath()
  if (isNewDb && fs.existsSync(templatePath)) {
    copyIfMissing(templatePath, dbPath)
  }

  // قبل از لود Prisma باید DATABASE_URL ست بشه
  process.env.DATABASE_URL = `file:${dbPath}`

  const { PrismaClient } = await import("@prisma/client")
  prisma = new PrismaClient()

  // 🔥 اگر جدول وجود نداشت، migration اجرا کن
  try {
    await prisma.product.count()
  } catch (err) {
    console.log("Running prisma migrate deploy...")
    try {
      execSync("npx prisma migrate deploy", {
        stdio: "inherit",
      })
    } catch (e) {
      console.error("Migration failed:", e)
    }
  }

  return prisma
}