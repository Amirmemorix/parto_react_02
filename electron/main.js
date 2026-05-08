import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'
import { getPrisma, getDbPath } from './db.js'
import { randomBytes } from 'crypto'

console.log('[main] start', new Date().toISOString(), 'pid=', process.pid)

process.on('uncaughtException', (err) => {
  console.error('[main] uncaughtException:', err)
})

process.on('unhandledRejection', (reason) => {
  console.error('[main] unhandledRejection:', reason)
})

// Single instance
const gotLock = app.requestSingleInstanceLock()
console.log('[main] gotLock=', gotLock)

if (!gotLock) {
  console.log('[main] quitting because second instance')
  app.quit()
}

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let mainWindow = null

function createWindow() {
  console.log('[main] createWindow called. isPackaged=', app.isPackaged)

  mainWindow = new BrowserWindow({
    width: 2560,
    height: 1440,
    fullscreen: false,
    webPreferences: {
      preload: path.join(process.cwd(), 'electron/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.on('closed', () => {
    console.log('[main] window closed')
    mainWindow = null
  })

  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'
  console.log('[main] devUrl=', devUrl)

  if (!app.isPackaged) {
    mainWindow.loadURL(devUrl)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.webContents.on('did-finish-load', () => {
    console.log('[main] did-finish-load')
  })
}

app.on('second-instance', () => {
  console.log('[main] second-instance event')
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  }
})

ipcMain.on("app:close", () => {
  app.quit()
})

ipcMain.handle('db:info', async () => {
  const prisma = await getPrisma()
  const productCount = await prisma.product.count()
  return { ok: true, dbPath: getDbPath(), productCount }
})

ipcMain.handle('products:list', async () => {
  const prisma = await getPrisma()
  return prisma.product.findMany({ orderBy: { id: 'desc' } })
})

ipcMain.handle('products:create', async (_e, data) => {
  const prisma = await getPrisma()
  return prisma.product.create({
    data: {
      name: String(data?.name ?? '').trim(),
      sku: data?.sku ? String(data.sku).trim() : null,
      price: Number(data?.price ?? 0),
    },
  })
})

ipcMain.handle('products:delete', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.product.delete({ where: { id: Number(id) } })
})

// products:getById
ipcMain.handle('products:getById', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.product.findUnique({ where: { id: Number(id) } })
})

// products:update
ipcMain.handle('products:update', async (_e, id, data) => {
  const prisma = await getPrisma()
  return prisma.product.update({
    where: { id: Number(id) },
    data: {
      name: String(data?.name ?? '').trim(),
      sku: data?.sku ? String(data.sku).trim() : null,
      price: Number(data?.price ?? 0),
    }
  })
})

// ============== INVENTORY ==============

function ok(data) {
  return { ok: true, data }
}

function fail(err, fallbackMessage = "خطای ناشناخته") {
  const msg = String(err?.message || err || fallbackMessage)
  const code = err?.code ? String(err.code) : undefined
  return { ok: false, error: msg, code }
}

function bi(v) {
  if (v === null || v === undefined) return null
  try {
    return v.toString()
  } catch {
    return String(v)
  }
}

ipcMain.handle('inventory:list', async () => {
  try {
    const prisma = await getPrisma()
    const rows = await prisma.inventoryItem.findMany({ orderBy: { id: 'desc' } })

    const safe = rows.map(r => ({
      id: r.id,
      name: r.name,
      unit: r.unit,
      quantityCount: bi(r.quantityCount),
      quantityGrams: bi(r.quantityGrams),
      sellingPrice: r.sellingPrice || 0,
      createdAt: r.createdAt,
    }))

    return ok(safe)
  } catch (e) {
    return fail(e, "خطا در خواندن لیست انبار")
  }
})

ipcMain.handle('inventory:create', async (_e, data) => {
  try {
    const prisma = await getPrisma()

    const name = String(data?.name ?? "").trim()
    const unit = data?.unit === "KG" ? "KG" : "COUNT"
    const qtyNum = Number(data?.quantity ?? 0)
    const sellingPrice = Number(data?.sellingPrice ?? 0)

    if (!name) return { ok: false, error: "نام قلم الزامی است" }
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) return { ok: false, error: "مقدار باید بزرگ‌تر از صفر باشد" }

    const created = await prisma.inventoryItem.create({
      data: {
        name,
        unit,
        quantityCount: unit === "COUNT" ? BigInt(Math.round(qtyNum)) : null,
        quantityGrams: unit === "KG" ? BigInt(Math.round(qtyNum * 1000)) : null,
        sellingPrice: sellingPrice,
      }
    })

    return ok({
      id: created.id,
      name: created.name,
      unit: created.unit,
      quantityCount: bi(created.quantityCount),
      quantityGrams: bi(created.quantityGrams),
      sellingPrice: created.sellingPrice,
      createdAt: created.createdAt,
    })
  } catch (e) {
    return fail(e, "خطا در افزودن قلم")
  }
})

ipcMain.handle('inventory:update', async (_e, data) => {
  try {
    const prisma = await getPrisma()

    const id = Number(data?.id)
    const name = String(data?.name ?? "").trim()
    const unit = data?.unit === "KG" ? "KG" : "COUNT"
    const qtyNum = Number(data?.quantity ?? 0)

    // فقط اگر sellingPrice در data وجود داشته باشد، آن را به‌روزرسانی کن
    const hasSellingPrice = data?.sellingPrice !== undefined
    const sellingPrice = hasSellingPrice ? Number(data.sellingPrice) : undefined

    console.log(`[inventory:update] received:`, { id, name, unit, qtyNum, sellingPrice, hasSellingPrice })

    if (!Number.isFinite(id)) return { ok: false, error: "شناسه نامعتبر" }
    if (!name) return { ok: false, error: "نام قلم الزامی است" }
    if (!Number.isFinite(qtyNum) || qtyNum < 0) return { ok: false, error: "مقدار نمی‌تواند منفی باشد" }

    // آماده‌سازی داده‌های به‌روزرسانی
    const updateData = {
      name,
      unit,
      quantityCount: unit === "COUNT" ? BigInt(Math.round(qtyNum)) : null,
      quantityGrams: unit === "KG" ? BigInt(Math.round(qtyNum * 1000)) : null,
    }

    // فقط اگر sellingPrice ارسال شده باشد، آن را به‌روزرسانی کن
    if (hasSellingPrice) {
      updateData.sellingPrice = sellingPrice
    }

    const updated = await prisma.inventoryItem.update({
      where: { id },
      data: updateData
    })

    console.log(`[inventory:update] updated:`, {
      id: updated.id,
      quantityCount: updated.quantityCount?.toString(),
      quantityGrams: updated.quantityGrams?.toString(),
      sellingPrice: updated.sellingPrice
    })

    return ok({
      id: updated.id,
      name: updated.name,
      unit: updated.unit,
      quantityCount: bi(updated.quantityCount),
      quantityGrams: bi(updated.quantityGrams),
      sellingPrice: updated.sellingPrice,
      createdAt: updated.createdAt,
    })
  } catch (e) {
    console.error(`[inventory:update] error:`, e)
    return fail(e, "خطا در ویرایش قلم")
  }
})

ipcMain.handle('inventory:delete', async (_e, id) => {
  try {
    const prisma = await getPrisma()
    const delId = Number(id)

    await prisma.inventoryItem.delete({ where: { id: delId } })
    return ok(true)
  } catch (e) {
    if (e?.code === "P2025") {
      return { ok: false, error: "این قلم قبلاً حذف شده یا وجود ندارد", code: "P2025" }
    }
    return fail(e, "خطا در حذف قلم")
  }
})

// ============== RECIPE ==============

ipcMain.handle('recipe:getByProduct', async (_e, productId) => {
  const prisma = await getPrisma()
  const recipes = await prisma.productRecipe.findMany({
    where: { productId: Number(productId) },
    include: { inventoryItem: true }
  })

  const formatted = recipes.map(recipe => {
    let displayAmount = Number(recipe.requiredAmount)

    return {
      id: recipe.id,
      productId: recipe.productId,
      inventoryItemId: recipe.inventoryItemId,
      requiredAmount: displayAmount,
      isOverhead: recipe.isOverhead,
      isOptional: recipe.isOptional,
      inventoryItem: {
        ...recipe.inventoryItem,
        sellingPrice: recipe.inventoryItem?.sellingPrice || 0
      }
    }
  })

  return formatted
})

ipcMain.handle('recipe:create', async (_e, data) => {
  const prisma = await getPrisma()

  const inventoryItem = await prisma.inventoryItem.findUnique({
    where: { id: Number(data.inventoryItemId) }
  })

  if (!inventoryItem) {
    return { error: "ماده اولیه یافت نشد" }
  }

  let finalAmount = Number(data.requiredAmount)

  if (inventoryItem.unit === "KG") {
    finalAmount = Number(data.requiredAmount)
  } else {
    finalAmount = Number(data.requiredAmount)
  }

  return prisma.productRecipe.create({
    data: {
      productId: Number(data.productId),
      inventoryItemId: Number(data.inventoryItemId),
      requiredAmount: BigInt(Math.round(finalAmount)),
      isOverhead: data.isOverhead ?? false,
      isOptional: data.isOptional ?? false
    }
  })
})

ipcMain.handle('recipe:delete', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.productRecipe.delete({ where: { id: Number(id) } })
})

// ============== SETTINGS ==============

ipcMain.handle("settings:get", async () => {
  const prisma = await getPrisma()
  const row = await prisma.appSettings.findFirst({ orderBy: { id: "asc" } })
  return { ok: true, cafeName: row?.cafeName ?? null }
})

ipcMain.handle("settings:setCafeName", async (_e, cafeName) => {
  const prisma = await getPrisma()
  const name = String(cafeName ?? "").trim()

  const existing = await prisma.appSettings.findFirst({ orderBy: { id: "asc" } })
  if (!existing) {
    await prisma.appSettings.create({ data: { cafeName: name || null } })
  } else {
    await prisma.appSettings.update({
      where: { id: existing.id },
      data: { cafeName: name || null },
    })
  }

  return { ok: true, cafeName: name || null }
})

// ============== DEBTS (نسیه) ==============

// دریافت لیست نسیه‌ها
ipcMain.handle('debts:list', async () => {
  const prisma = await getPrisma()
  return prisma.debt.findMany({
    orderBy: { createdAt: 'desc' }
  })
})

// دریافت یک نسیه
ipcMain.handle('debts:getById', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.debt.findUnique({
    where: { id: Number(id) }
  })
})

// ایجاد نسیه جدید
ipcMain.handle('debts:create', async (_e, data) => {
  const prisma = await getPrisma()
  return prisma.debt.create({
    data: {
      customerName: String(data.customerName).trim(),
      phone: data.phone ? String(data.phone).trim() : null,
      amount: Number(data.amount),
      paidAmount: 0,
      remainingAmount: Number(data.amount),
      description: data.description || null,
      items: data.items || null,
      status: "active"
    }
  })
})

// تسویه بخشی از نسیه
ipcMain.handle('debts:partialPay', async (_e, id, payAmount, method) => {
  const prisma = await getPrisma()

  const debt = await prisma.debt.findUnique({
    where: { id: Number(id) }
  })

  if (!debt) {
    return { error: "نسیه یافت نشد" }
  }

  const newPaidAmount = debt.paidAmount + Number(payAmount)
  const newRemainingAmount = debt.amount - newPaidAmount
  let newStatus = "partially_paid"

  if (newRemainingAmount <= 0) {
    newStatus = "paid"
  }

  const updated = await prisma.debt.update({
    where: { id: Number(id) },
    data: {
      paidAmount: newPaidAmount,
      remainingAmount: newRemainingAmount,
      status: newStatus
    }
  })

  return updated
})

// حذف نسیه
ipcMain.handle('debts:delete', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.debt.delete({ where: { id: Number(id) } })
})

// ============== STAFF (کارکنان) ==============

// دریافت لیست کارکنان
ipcMain.handle('staff:list', async () => {
  const prisma = await getPrisma()
  return prisma.staff.findMany({
    orderBy: { id: 'desc' },
    include: {
      attendances: { take: 10, orderBy: { date: 'desc' } },
      salaries: true  // ✅ فقط salaries را include کنید، shifts را حذف کنید
    }
  })
})

// دریافت یک کارمند
ipcMain.handle('staff:getById', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.staff.findUnique({
    where: { id: Number(id) },
    include: { attendances: true, salaries: true }  // ✅ اصلاح شد
  })
})

// ایجاد کارمند جدید
ipcMain.handle('staff:create', async (_e, data) => {
  const prisma = await getPrisma()
  return prisma.staff.create({
    data: {
      fullName: String(data.fullName).trim(),
      phone: data.phone || null,
      email: data.email || null,
      position: data.position || "staff",
      hourlyWage: Number(data.hourlyWage) || 0,
      monthlySalary: Number(data.monthlySalary) || 0,
      payType: data.payType || "hourly",
      hireDate: data.hireDate ? new Date(data.hireDate) : new Date(),
      isActive: data.isActive !== false
    }
  })
})

// ویرایش کارمند
ipcMain.handle('staff:update', async (_e, id, data) => {
  const prisma = await getPrisma()
  return prisma.staff.update({
    where: { id: Number(id) },
    data: {
      fullName: String(data.fullName).trim(),
      phone: data.phone || null,
      email: data.email || null,
      position: data.position,
      hourlyWage: Number(data.hourlyWage) || 0,
      monthlySalary: Number(data.monthlySalary) || 0,
      payType: data.payType,
      isActive: data.isActive
    }
  })
})

// حذف کارمند
// حذف کارمند (به همراه رکوردهای مرتبط)
ipcMain.handle('staff:delete', async (_e, id) => {
  const prisma = await getPrisma()

  try {
    // 1. حذف تمام حضور و غیاب‌های مرتبط با این کارمند
    await prisma.attendance.deleteMany({
      where: { staffId: Number(id) }
    })

    // 2. حذف تمام حقوق‌های مرتبط با این کارمند
    await prisma.salary.deleteMany({
      where: { staffId: Number(id) }
    })

    // 3. حذف خود کارمند
    const deleted = await prisma.staff.delete({
      where: { id: Number(id) }
    })

    return { ok: true, data: deleted }
  } catch (e) {
    if (e?.code === "P2025") {
      return { ok: false, error: "این کارمند قبلاً حذف شده یا وجود ندارد", code: "P2025" }
    }
    return fail(e, "خطا در حذف کارمند")
  }
})

// ============== SHIFT (شیفت‌ها) ==============

// دریافت لیست شیفت‌ها
ipcMain.handle('shifts:list', async () => {
  const prisma = await getPrisma()
  return prisma.shift.findMany({ orderBy: { startTime: 'asc' } })
})

// ایجاد شیفت جدید
ipcMain.handle('shifts:create', async (_e, data) => {
  const prisma = await getPrisma()
  return prisma.shift.create({
    data: {
      name: String(data.name).trim(),
      startTime: data.startTime,
      endTime: data.endTime,
      description: data.description || null,
      isActive: data.isActive !== false
    }
  })
})

// ویرایش شیفت
ipcMain.handle('shifts:update', async (_e, id, data) => {
  const prisma = await getPrisma()
  return prisma.shift.update({
    where: { id: Number(id) },
    data: {
      name: String(data.name).trim(),
      startTime: data.startTime,
      endTime: data.endTime,
      description: data.description || null,
      isActive: data.isActive
    }
  })
})

// حذف شیفت
ipcMain.handle('shifts:delete', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.shift.delete({ where: { id: Number(id) } })
})

// ============== ATTENDANCE (حضور و غیاب) ==============

// دریافت لیست حضور و غیاب
ipcMain.handle('attendance:list', async (_e, filters) => {
  const prisma = await getPrisma()
  const where = {}
  if (filters?.staffId) where.staffId = Number(filters.staffId)
  if (filters?.startDate) where.date = { gte: new Date(filters.startDate) }
  if (filters?.endDate) where.date = { lte: new Date(filters.endDate) }

  return prisma.attendance.findMany({
    where,
    include: { staff: true, shift: true },
    orderBy: { date: 'desc' }
  })
})

// ثبت ورود (Check In)
ipcMain.handle('attendance:checkIn', async (_e, data) => {
  const prisma = await getPrisma()

  // بررسی اینکه امروز قبلاً ثبت نکرده باشد
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const existing = await prisma.attendance.findFirst({
    where: {
      staffId: Number(data.staffId),
      date: { gte: today }
    }
  })

  if (existing) {
    return { error: "امروز قبلاً ورود ثبت شده است" }
  }

  return prisma.attendance.create({
    data: {
      staffId: Number(data.staffId),
      shiftId: Number(data.shiftId),
      date: new Date(),
      checkIn: new Date(),
      status: data.status || "present",
      note: data.note || null
    }
  })
})

// ثبت خروج (Check Out)
ipcMain.handle('attendance:checkOut', async (_e, attendanceId) => {
  const prisma = await getPrisma()

  const attendance = await prisma.attendance.findUnique({
    where: { id: Number(attendanceId) },
    include: { staff: true }
  })

  if (!attendance) {
    return { error: "ثبت ورود یافت نشد" }
  }

  const checkOutTime = new Date()
  const checkInTime = new Date(attendance.checkIn)
  const diffMs = checkOutTime - checkInTime
  const workHours = diffMs / (1000 * 60 * 60) // تبدیل به ساعت

  return prisma.attendance.update({
    where: { id: Number(attendanceId) },
    data: {
      checkOut: checkOutTime,
      workHours: parseFloat(workHours.toFixed(2))
    }
  })
})

// ویرایش حضور و غیاب
ipcMain.handle('attendance:update', async (_e, id, data) => {
  const prisma = await getPrisma()

  const updateData = {}
  if (data.checkIn) updateData.checkIn = new Date(data.checkIn)
  if (data.checkOut) updateData.checkOut = new Date(data.checkOut)
  if (data.status) updateData.status = data.status
  if (data.note !== undefined) updateData.note = data.note

  if ((updateData.checkIn || updateData.checkOut) && updateData.checkIn && updateData.checkOut) {
    const diffMs = new Date(updateData.checkOut) - new Date(updateData.checkIn)
    updateData.workHours = parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2))
  } else if (updateData.checkOut && data.checkIn) {
    const checkIn = data.checkIn ? new Date(data.checkIn) : (await prisma.attendance.findUnique({ where: { id } })).checkIn
    const diffMs = new Date(updateData.checkOut) - new Date(checkIn)
    updateData.workHours = parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2))
  }

  return prisma.attendance.update({
    where: { id: Number(id) },
    data: updateData
  })
})

// حذف حضور و غیاب
ipcMain.handle('attendance:delete', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.attendance.delete({ where: { id: Number(id) } })
})

// ============== SALARY (حقوق) ==============

// دریافت لیست حقوق
ipcMain.handle('salary:list', async (_e, filters) => {
  const prisma = await getPrisma()
  const where = {}
  if (filters?.staffId) where.staffId = Number(filters.staffId)
  if (filters?.year) where.year = filters.year
  if (filters?.month) where.month = filters.month
  if (filters?.status) where.status = filters.status

  return prisma.salary.findMany({
    where,
    include: { staff: true },
    orderBy: [{ year: 'desc' }, { month: 'desc' }]
  })
})

// محاسبه حقوق یک کارمند برای ماه مشخص
// محاسبه حقوق یک کارمند برای ماه مشخص
ipcMain.handle('salary:calculate', async (_e, staffId, year, month) => {
  const prisma = await getPrisma()

  const staff = await prisma.staff.findUnique({
    where: { id: Number(staffId) }
  })

  if (!staff) {
    return { error: "کارمند یافت نشد" }
  }

  // دریافت تمام حضور و غیاب‌های ماه
  const startDate = new Date(year, month - 1, 1)
  const endDate = new Date(year, month, 0)

  const attendances = await prisma.attendance.findMany({
    where: {
      staffId: Number(staffId),
      date: { gte: startDate, lte: endDate },
      checkOut: { not: null }
    }
  })

  const totalHours = attendances.reduce((sum, a) => sum + (a.workHours || 0), 0)

  let baseAmount = 0
  if (staff.payType === "hourly") {
    baseAmount = Math.round(totalHours * staff.hourlyWage)
  } else {
    baseAmount = staff.monthlySalary
  }

  return {
    staffId: staff.id,
    staffName: staff.fullName,
    year,
    month,
    totalHours: parseFloat(totalHours.toFixed(2)),
    baseAmount,
    existingSalary: null
  }
})

// ایجاد یا به‌روزرسانی حقوق
ipcMain.handle('salary:save', async (_e, data) => {
  const prisma = await getPrisma()

  const existing = await prisma.salary.findFirst({
    where: {
      staffId: Number(data.staffId),
      year: data.year,
      month: data.month
    }
  })

  const salaryData = {
    staffId: Number(data.staffId),
    year: data.year,
    month: data.month,
    totalHours: data.totalHours || 0,
    baseAmount: data.baseAmount || 0,
    bonus: data.bonus || 0,
    deduction: data.deduction || 0,
    netAmount: (data.baseAmount || 0) + (data.bonus || 0) - (data.deduction || 0),
    status: data.status || "pending",
    description: data.description || null
  }

  if (existing) {
    return prisma.salary.update({
      where: { id: existing.id },
      data: salaryData
    })
  } else {
    return prisma.salary.create({ data: salaryData })
  }
})

// پرداخت حقوق
ipcMain.handle('salary:pay', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.salary.update({
    where: { id: Number(id) },
    data: {
      status: "paid",
      paidAt: new Date()
    }
  })
})

// حذف حقوق
ipcMain.handle('salary:delete', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.salary.delete({ where: { id: Number(id) } })
})

// ============== AUTH (احراز هویت) ==============

// لاگین کاربر
ipcMain.handle('login', async (_e, username, password) => {
  const prisma = await getPrisma()

  const user = await prisma.user.findFirst({
    where: {
      username: String(username).trim(),
      isActive: true
    }
  })

  if (!user) {
    return { success: false, error: "کاربر یافت نشد" }
  }

  if (user.password !== password) {
    return { success: false, error: "رمز عبور اشتباه است" }
  }

  // تولید توکن
  const token = randomBytes(64).toString('hex')

  // ثبت سشن
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      token: token,
      isActive: true,
      loginAt: new Date()
    }
  })

  return {
    success: true,
    token: session.token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role
    }
  }
})

// اعتبارسنجی توکن
ipcMain.handle('validateToken', async (_e, token) => {
  const prisma = await getPrisma()

  const session = await prisma.session.findFirst({
    where: {
      token: token,
      isActive: true,
      logoutAt: null
    },
    include: { user: true }
  })

  if (!session) {
    return { valid: false }
  }

  // بررسی انقضای سشن (مثلاً 24 ساعت)
  const now = new Date()
  const loginTime = new Date(session.loginAt)
  const hoursDiff = (now - loginTime) / (1000 * 60 * 60)

  if (hoursDiff > 24) {
    await prisma.session.update({
      where: { id: session.id },
      data: { isActive: false }
    })
    return { valid: false }
  }

  return {
    valid: true,
    user: {
      id: session.user.id,
      fullName: session.user.fullName,
      role: session.user.role
    }
  }
})

// خروج کاربر
ipcMain.handle('logout', async (_e, token) => {
  const prisma = await getPrisma()

  await prisma.session.updateMany({
    where: { token: token, isActive: true },
    data: { isActive: false, logoutAt: new Date() }
  })

  return { success: true }
})

// دریافت وضعیت آنلاین بودن کاربر (تعداد سشن‌های فعال)
ipcMain.handle('getOnlineStatus', async (_e, userId) => {
  const prisma = await getPrisma()

  const activeSessions = await prisma.session.count({
    where: {
      userId: Number(userId),
      isActive: true,
      logoutAt: null
    }
  })

  return { isOnline: activeSessions > 0 }
})

// ============== ADMIN CHECK & CREATE ==============

// بررسی وجود ادمین در دیتابیس
ipcMain.handle('checkAdminExists', async () => {
  const prisma = await getPrisma()
  const admin = await prisma.user.findFirst({
    where: { role: "admin", isActive: true }
  })
  return { exists: !!admin }
})

// ایجاد ادمین جدید (فقط در حالت اولیه)
ipcMain.handle('createAdmin', async (_e, data) => {
  const prisma = await getPrisma()

  // بررسی نبودن ادمین قبلی
  const existingAdmin = await prisma.user.findFirst({
    where: { role: "admin" }
  })

  if (existingAdmin) {
    return { success: false, error: "ادمین قبلاً ایجاد شده است" }
  }

  // بررسی تکراری نبودن نام کاربری
  const existingUser = await prisma.user.findUnique({
    where: { username: String(data.username).trim() }
  })

  if (existingUser) {
    return { success: false, error: "این نام کاربری قبلاً ثبت شده است" }
  }

  // ایجاد کاربر ادمین
  const user = await prisma.user.create({
    data: {
      username: String(data.username).trim(),
      password: String(data.password),
      fullName: String(data.fullName).trim(),
      role: "admin",
      isActive: true
    }
  })

  // ایجاد سشن و توکن
  const token = randomBytes(64).toString('hex')

  const session = await prisma.session.create({
    data: {
      userId: user.id,
      token: token,
      isActive: true,
      loginAt: new Date()
    }
  })

  return {
    success: true,
    token: session.token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role
    }
  }
})

// ============== REPORTS (گزارشات) ==============

// دریافت گزارشات فروش
// ============== REPORTS (گزارشات) ==============

// دریافت گزارشات فروش
ipcMain.handle('getSalesReports', async (_e, filters) => {
  const prisma = await getPrisma()
  
  // تاریخ‌ها به صورت میلادی از فرانت می‌آیند
  const startDate = new Date(filters.startDate)
  startDate.setHours(0, 0, 0, 0)
  
  const endDate = new Date(filters.endDate)
  endDate.setHours(23, 59, 59, 999)
  
  // دریافت تمام فروش‌ها در بازه زمانی
  const sales = await prisma.sale.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate }
    },
    include: { saleItems: true }
  })
  
  // محاسبه آمار
  const totalSales = sales.reduce((sum, s) => sum + s.totalAmount, 0)
  const totalOrders = sales.length
  const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0
  
  // محاسبه سود و هزینه (تخمینی)
  // برای محاسبه دقیق‌تر، باید قیمت تمام شده محصولات را محاسبه کنید
  const totalCost = 0 // قیمت تمام شده - نیاز به محاسبه از مواد اولیه
  const totalProfit = totalSales - totalCost
  
  // فروش روزانه (گروه‌بندی بر اساس روز)
  const dailyMap = new Map()
  sales.forEach(sale => {
    const date = sale.createdAt.toISOString().split('T')[0]
    dailyMap.set(date, (dailyMap.get(date) || 0) + sale.totalAmount)
  })
  const dailySales = Array.from(dailyMap.entries())
    .map(([date, amount]) => ({ date, amount }))
    .sort((a, b) => a.date.localeCompare(b.date))
  
  // محصولات پر فروش
  const productMap = new Map()
  sales.forEach(sale => {
    sale.saleItems.forEach(item => {
      const existing = productMap.get(item.name)
      if (existing) {
        existing.quantity += item.quantity
        existing.totalAmount += item.total
      } else {
        productMap.set(item.name, {
          name: item.name,
          quantity: item.quantity,
          totalAmount: item.total
        })
      }
    })
  })
  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 10)
  
  const mostSoldProduct = topProducts[0] || { name: "", quantity: 0, totalAmount: 0 }
  
  // فروش بر اساس شیفت (از جدول sale، فیلد shiftName)
  const shiftMap = new Map()
  sales.forEach(sale => {
    const shiftName = sale.shiftName || "شیفت نامشخص"
    shiftMap.set(shiftName, (shiftMap.get(shiftName) || 0) + sale.totalAmount)
  })
  const shiftSales = Array.from(shiftMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
  
  const bestShift = shiftSales[0] || { name: "", amount: 0 }
  
  // تفکیک روش پرداخت
  const paymentBreakdown = {
    cash: sales.filter(s => s.paymentMethod === "cash").reduce((sum, s) => sum + s.totalAmount, 0),
    card: sales.filter(s => s.paymentMethod === "card").reduce((sum, s) => sum + s.totalAmount, 0),
    cart: sales.filter(s => s.paymentMethod === "cart").reduce((sum, s) => sum + s.totalAmount, 0),
    debt: sales.filter(s => s.paymentMethod === "debt").reduce((sum, s) => sum + s.totalAmount, 0)
  }
  
  // دریافت لیست فاکتورها برای نمایش
  const invoices = sales.map(sale => ({
    id: sale.id,
    invoiceNumber: sale.invoiceNumber,
    date: sale.createdAt,
    totalAmount: sale.totalAmount,
    paymentMethod: sale.paymentMethod,
    customerName: sale.customerName,
    itemsCount: sale.saleItems.length
  }))
  
  return {
    success: true,
    stats: {
      totalSales,
      totalOrders,
      averageOrderValue: Math.round(averageOrderValue),
      totalProfit: Math.round(totalProfit),
      totalCost,
      mostSoldProduct: {
        name: mostSoldProduct.name,
        quantity: mostSoldProduct.quantity,
        totalAmount: mostSoldProduct.totalAmount
      },
      bestShift,
      paymentBreakdown
    },
    dailySales,
    topProducts,
    shiftSales,
    invoices
  }
})

// ============== SALES (ثبت فاکتور) ==============

// ایجاد فاکتور جدید
// در createSale هندلر
// ============== SALES (ثبت فاکتور) ==============

ipcMain.handle('createSale', async (_e, data) => {
  console.log('[createSale] received data:', JSON.stringify(data, null, 2))
  
  try {
    const prisma = await getPrisma()
    
    const invoiceNumber = `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`
    
    console.log('[createSale] invoiceNumber:', invoiceNumber)
    
    const sale = await prisma.sale.create({
      data: {
        invoiceNumber: invoiceNumber,
        totalAmount: data.totalAmount,
        paymentMethod: data.paymentMethod,
        customerName: data.customerName || null,
        shiftName: data.shiftName || null,
        items: JSON.stringify(data.items),
        cashierName: data.cashierName || null,
      }
    })
    
    console.log('[createSale] sale created:', sale.id)
    
    for (const item of data.items) {
      await prisma.saleItem.create({
        data: {
          saleId: sale.id,
          productId: item.type === "product" ? Number(item.id) : null,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          total: item.total,
          type: item.type
        }
      })
    }
    
    console.log('[createSale] sale items created successfully')
    return { success: true, sale }
    
  } catch (error) {
    console.error('[createSale] error:', error)
    return { success: false, error: error.message }
  }
})

// ============== CUSTOMERS (مشتریان) ==============

// دریافت لیست مشتریان
ipcMain.handle('customers:list', async () => {
  const prisma = await getPrisma()
  return prisma.customer.findMany({
    orderBy: { id: 'desc' },
    include: { debts: true, purchases: true }
  })
})

// دریافت یک مشتری
ipcMain.handle('customers:getById', async (_e, id) => {
  const prisma = await getPrisma()
  return prisma.customer.findUnique({
    where: { id: Number(id) },
    include: { debts: true, purchases: { orderBy: { createdAt: 'desc' } } }
  })
})

// ایجاد مشتری جدید
ipcMain.handle('customers:create', async (_e, data) => {
  const prisma = await getPrisma()
  return prisma.customer.create({
    data: {
      fullName: String(data.fullName).trim(),
      phone: String(data.phone).trim(),
      email: data.email || null,
      address: data.address || null,
      birthDate: data.birthDate ? new Date(data.birthDate) : null,
      note: data.note || null
    }
  })
})

// ویرایش مشتری
ipcMain.handle('customers:update', async (_e, id, data) => {
  const prisma = await getPrisma()
  return prisma.customer.update({
    where: { id: Number(id) },
    data: {
      fullName: String(data.fullName).trim(),
      phone: String(data.phone).trim(),
      email: data.email || null,
      address: data.address || null,
      birthDate: data.birthDate ? new Date(data.birthDate) : null,
      note: data.note || null
    }
  })
})

// حذف مشتری
ipcMain.handle('customers:delete', async (_e, id) => {
  const prisma = await getPrisma()
  
  // حذف سوابق مرتبط
  await prisma.customerPurchase.deleteMany({ where: { customerId: Number(id) } })
  
  return prisma.customer.delete({ where: { id: Number(id) } })
})

app.whenReady().then(() => {
  console.log('[main] app.whenReady')
  createWindow()
})

app.on('window-all-closed', () => {
  console.log('[main] window-all-closed')
  if (process.platform !== 'darwin') app.quit()
})