import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import fs from 'fs';
import path from 'path'
import { fileURLToPath } from 'url'
import { getPrisma, getDbPath } from './db.js'
import { randomBytes } from 'crypto'

console.log('[main] start', new Date().toISOString(), 'pid=', process.pid)
console.log("DATABASE_URL =", process.env.DATABASE_URL);
console.log("DB Path =", getDbPath());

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
    icon: path.join(__dirname, '../public/icon.ico'),
    width: 2560,
    height: 1440,
    fullscreen: false,
    webPreferences: {
      // تغییر مسیر برای هماهنگی با Vite در نسخه بیلد شده
      preload: path.join(__dirname, '../electron/preload.js'),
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

ipcMain.handle('export-database', async (event) => {
  try {
    // گرفتن مسیر دیتابیس فعلی
    const dbPath = getDbPath(); 

    // باز کردن پنجره ذخیره فایل (Save As)
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'ذخیره فایل بک‌آپ دیتابیس',
      // پیشنهاد یک اسم پیش‌فرض با تاریخ و ساعت
      defaultPath: `cafe-backup-${new Date().toISOString().split('T')[0]}.sqlite`,
      filters: [
        { name: 'SQLite Database', extensions: ['sqlite', 'db'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    // اگر کاربر روی Cancel کلیک کرد
    if (canceled || !filePath) {
      return { canceled: true };
    }

    // کپی کردن فایل دیتابیس به مسیری که کاربر انتخاب کرده
    fs.copyFileSync(dbPath, filePath);
    
    return { success: true, filePath };
  } catch (error) {
    console.error('Export Error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('import-database', async (event) => {
  try {
    // ۱. گرفتن پنجره فعال برنامه تا پنجره ویندوز پشت آن باز نشود
    const mainWindow = BrowserWindow.getFocusedWindow();

    // ۲. باز کردن پنجره انتخاب فایل
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'انتخاب فایل بک‌آپ دیتابیس',
      properties: ['openFile'],
      filters: [
        { name: 'SQLite Database', extensions: ['sqlite', 'db'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    if (canceled || filePaths.length === 0) {
      return { canceled: true };
    }

    const sourceFilePath = filePaths[0];
    const dbPath = getDbPath();

    // ۳. قطع ارتباط با دیتابیس فعلی
    const prisma = await getPrisma();
    await prisma.$disconnect();

    // ۴. جایگزین کردن فایل بک‌آپ
    fs.copyFileSync(sourceFilePath, dbPath);
    
    // نکته: نیازی به بستن و ری‌استارت کل الکترون نیست!
    // با یک رفرش ساده در فرانت‌اند، Prisma دوباره با فایل جدید وصل می‌شود.
    return { success: true };
  } catch (error) {
    console.error('Import Error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('db:info', async () => {
  const prisma = await getPrisma()
  const productCount = await prisma.product.count()
  return { ok: true, dbPath: getDbPath(), productCount }
})

// ============== PRODUCT CATEGORIES ==============

ipcMain.handle("categories:list", async () => {
  const prisma = await getPrisma()

  return prisma.productCategory.findMany({
    where: {
      isActive: true
    },
    orderBy: [
      { sortOrder: "asc" },
      { id: "asc" }
    ]
  })
})

ipcMain.handle("categories:create", async (_e, data) => {
  const prisma = await getPrisma()

  const name = String(data?.name ?? "").trim()

  if (!name) {
    throw new Error("نام دسته‌بندی الزامی است")
  }

  return prisma.productCategory.create({
    data: {
      name,
      sortOrder: Number(data?.sortOrder ?? 0),
      isActive: true
    }
  })
})

ipcMain.handle("categories:update", async (_e, id, data) => {
  const prisma = await getPrisma()

  const name = String(data?.name ?? "").trim()

  if (!name) {
    throw new Error("نام دسته‌بندی الزامی است")
  }

  return prisma.productCategory.update({
    where: {
      id: Number(id)
    },
    data: {
      name,
      sortOrder: Number(data?.sortOrder ?? 0)
    }
  })
})

ipcMain.handle("categories:delete", async (_e, id) => {
  const prisma = await getPrisma()

  return prisma.productCategory.update({
    where: {
      id: Number(id)
    },
    data: {
      isActive: false
    }
  })
})


// ============== PRODUCTS ==============

ipcMain.handle("products:list", async () => {
  const prisma = await getPrisma()

  return prisma.product.findMany({
    orderBy: {
      id: "desc"
    },
    include: {
      category: true
    }
  })
})

ipcMain.handle("products:create", async (_e, data) => {
  const prisma = await getPrisma()

  return prisma.product.create({
    data: {
      name: String(data?.name ?? "").trim(),
      sku: data?.sku ? String(data.sku).trim() : null,
      price: Number(data?.price ?? 0),

      categoryId: data?.categoryId
        ? Number(data.categoryId)
        : null,

      image: data?.image || null
    },
    include: {
      category: true
    }
  })
})

ipcMain.handle("products:delete", async (_e, id) => {
  const prisma = await getPrisma()

  return prisma.product.delete({
    where: {
      id: Number(id)
    }
  })
})

ipcMain.handle("products:getById", async (_e, id) => {
  const prisma = await getPrisma()

  return prisma.product.findUnique({
    where: {
      id: Number(id)
    },
    include: {
      category: true
    }
  })
})

ipcMain.handle("products:update", async (_e, id, data) => {
  const prisma = await getPrisma()

  return prisma.product.update({
    where: {
      id: Number(id)
    },
    data: {
      name: String(data?.name ?? "").trim(),
      sku: data?.sku ? String(data.sku).trim() : null,
      price: Number(data?.price ?? 0),

      categoryId: data?.categoryId
        ? Number(data.categoryId)
        : null,

      image: data?.image || null
    },
    include: {
      category: true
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

// خواندن لیست کالاها + محاسبه موجودی درجا + قیمت میانگین خرید
ipcMain.handle('inventory:list', async () => {
  try {
    const prisma = await getPrisma()

    const rows = await prisma.inventoryItem.findMany({
      orderBy: { id: 'desc' },
      include: {
        transactions: true
      }
    })

    const safe = rows.map(r => {
      let currentCount = BigInt(0);
      let currentGrams = BigInt(0);

      r.transactions.forEach(t => {
        if (t.type === "IN") {
          if (t.quantityCount) currentCount += BigInt(t.quantityCount);
          if (t.quantityGrams) currentGrams += BigInt(t.quantityGrams);
        } else if (t.type === "OUT") {
          if (t.quantityCount) currentCount -= BigInt(t.quantityCount);
          if (t.quantityGrams) currentGrams -= BigInt(t.quantityGrams);
        }
      });

      return {
        id: r.id,
        name: r.name,
        unit: r.unit,
        quantityCount: bi(currentCount),
        quantityGrams: bi(currentGrams),
        sellingPrice: r.sellingPrice || 0,
        minStock: r.minStock || 0,
        averageCost: r.averageCost || 0, // ارسال قیمت میانگین خرید دقیق به فرانت‌آند
        createdAt: r.createdAt,
      }
    })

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
    const minStock = Number(data?.minStock ?? 0)
    const purchasePrice = Number(data?.purchasePrice ?? 0) // قیمت کل خرید اولیه

    if (!name) return { ok: false, error: "نام قلم الزامی است" }
    if (!Number.isFinite(qtyNum) || qtyNum < 0) return { ok: false, error: "مقدار اولیه نمی‌تواند منفی باشد" }
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) return { ok: false, error: "قیمت خرید نمی‌تواند منفی باشد" }

    const qCount = unit === "COUNT" ? BigInt(Math.round(qtyNum)) : null;
    const qGrams = unit === "KG" ? BigInt(Math.round(qtyNum * 1000)) : null;

    const result = await prisma.$transaction(async (tx) => {
      // محاسبه قیمت واقعی هر واحد: تقسیم قیمت کل فاکتور بر تعداد اولیه
      const initialAverageCost = qtyNum > 0 ? (purchasePrice / qtyNum) : 0;
      const autoSellingPrice = Math.round(initialAverageCost * 1.05);

      // ۱. ساخت کالا با محاسبات تراز قیمت واحد و فروش خودکار با سود ۵٪
      const createdItem = await tx.inventoryItem.create({
        data: {
          name,
          unit,
          sellingPrice: autoSellingPrice,
          minStock: minStock,
          averageCost: initialAverageCost,
        }
      });

      // ۲. ثبت سند ورود برای موجودی اولیه
      if (qtyNum > 0) {
        await tx.inventoryTransaction.create({
          data: {
            inventoryItemId: createdItem.id,
            type: "IN",
            quantityCount: qCount,
            quantityGrams: qGrams,
            purchasePrice: purchasePrice, // ثبت کل هزینه پرداخت شده فاکتور در لاگ
            description: "موجودی اولیه"
          }
        });
      }

      return createdItem;
    });

    return ok({
      id: result.id,
      name: result.name,
      unit: result.unit,
      quantityCount: bi(qCount || 0n),
      quantityGrams: bi(qGrams || 0n),
      sellingPrice: result.sellingPrice,
      minStock: result.minStock,
      averageCost: result.averageCost,
      createdAt: result.createdAt,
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
    const hasMinStock = data?.minStock !== undefined
    const minStock = hasMinStock ? Number(data.minStock) : undefined

    if (!Number.isFinite(id)) return { ok: false, error: "شناسه نامعتبر" }
    if (!name) return { ok: false, error: "نام قلم الزامی است" }

    const updateData = { name, unit }
    if (hasMinStock) updateData.minStock = minStock

    const updated = await prisma.inventoryItem.update({
      where: { id },
      data: updateData
    })

    return ok({
      id: updated.id,
      name: updated.name,
      unit: updated.unit,
      sellingPrice: updated.sellingPrice,
      minStock: updated.minStock,
      averageCost: updated.averageCost,
      createdAt: updated.createdAt,
    })
  } catch (e) {
    return fail(e, "خطا در ویرایش قلم")
  }
})

ipcMain.handle('inventory:delete', async (_e, id) => {
  try {
    const prisma = await getPrisma()
    const delId = Number(id)

    await prisma.inventoryTransaction.deleteMany({
      where: { inventoryItemId: delId }
    });

    await prisma.inventoryItem.delete({ where: { id: delId } })
    return ok(true)
  } catch (e) {
    if (e?.code === "P2025") {
      return { ok: false, error: "این قلم قبلاً حذف شده یا وجود ندارد", code: "P2025" }
    }
    return fail(e, "خطا در حذف قلم")
  }
})

ipcMain.handle('inventory:getTransactions', async (_e, itemId) => {
  try {
    const prisma = await getPrisma();
    const rows = await prisma.inventoryTransaction.findMany({
      where: { inventoryItemId: Number(itemId) },
      orderBy: { id: 'desc' }
    });

    const safe = rows.map(r => ({
      id: r.id,
      type: r.type,
      quantityCount: bi(r.quantityCount),
      quantityGrams: bi(r.quantityGrams),
      purchasePrice: r.purchasePrice || 0,
      description: r.description,
      createdAt: r.createdAt
    }));

    return ok(safe);
  } catch (e) {
    return fail(e, "خطا در دریافت تاریخچه کالا");
  }
});

// ثبت سند جدید + محاسبه اتوماتیک فرمول میانگین موزون متحرک واقعی
ipcMain.handle('inventory:addTransaction', async (_e, data) => {
  try {
    const prisma = await getPrisma();
    const itemId = Number(data.inventoryItemId);
    const type = data.type === "OUT" ? "OUT" : "IN";
    const qtyNum = Number(data.quantity || 0);
    const purchasePrice = Number(data.purchasePrice || 0); // قیمت کل خرید جدید فاکتور
    const description = String(data.description || "").trim();

    if (!itemId) return { ok: false, error: "کالا مشخص نشده است" };
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) return { ok: false, error: "مقدار باید بزرگ‌تر از صفر باشد" };
    if (type === "IN" && (!Number.isFinite(purchasePrice) || purchasePrice < 0)) {
      return { ok: false, error: "قیمت خرید وارد شده معتبر نیست" };
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({
        where: { id: itemId },
        include: { transactions: true }
      });
      if (!item) throw new Error("کالا یافت نشد");

      // ۱. محاسبه موجودی فعلی انبار قبل از اعمال سند جدید
      let currentCount = BigInt(0);
      let currentGrams = BigInt(0);

      item.transactions.forEach(t => {
        if (t.type === "IN") {
          if (t.quantityCount) currentCount += BigInt(t.quantityCount);
          if (t.quantityGrams) currentGrams += BigInt(t.quantityGrams);
        } else if (t.type === "OUT") {
          if (t.quantityCount) currentCount -= BigInt(t.quantityCount);
          if (t.quantityGrams) currentGrams -= BigInt(t.quantityGrams);
        }
      });

      const currentStockNum = item.unit === "KG" ? Number(currentGrams) / 1000 : Number(currentCount);

      // ۲. فرمول اصولی میانگین موزون بر مبنای هزینه کل خرید جدید
      let nextAverageCost = item.averageCost;
      if (type === "IN") {
        const currentStockSafe = currentStockNum < 0 ? 0 : currentStockNum;
        const totalPreviousValue = currentStockSafe * item.averageCost; // ارزش پولی موجودی قبلی
        const totalNewValue = purchasePrice; // قیمت کل فاکتور جدید مستقیماً جمع می‌شود
        const totalNewStock = currentStockSafe + qtyNum;

        // محاسبه قیمت میانگین هر واحد کالا
        nextAverageCost = totalNewStock > 0 ? (totalPreviousValue + totalNewValue) / totalNewStock : (purchasePrice / qtyNum);
      }

      // ۳. ثبت تراکنش در دفتر کل انبار
      const qCount = item.unit === "COUNT" ? BigInt(Math.round(qtyNum)) : null;
      const qGrams = item.unit === "KG" ? BigInt(Math.round(qtyNum * 1000)) : null;

      const newTx = await tx.inventoryTransaction.create({
        data: {
          inventoryItemId: itemId,
          type,
          quantityCount: qCount,
          quantityGrams: qGrams,
          purchasePrice: type === "IN" ? purchasePrice : null,
          description
        }
      });

      // محاسبه اتوماتیک ۵ درصد سود روی میانگین قیمت واحد جدید
      const newSellingPrice = Math.round(nextAverageCost * 1.05);

      // ۴. بروزرسانی نهایی قیمت میانگین خرید و قیمت فروش جدید در دیتابیس کالا
      await tx.inventoryItem.update({
        where: { id: itemId },
        data: {
          averageCost: nextAverageCost,
          sellingPrice: type === "IN" ? newSellingPrice : item.sellingPrice
        }
      });

      return newTx;
    });

    return ok({
      id: txResult.id,
      type: txResult.type,
      quantityCount: bi(txResult.quantityCount),
      quantityGrams: bi(txResult.quantityGrams),
      purchasePrice: txResult.purchasePrice,
      description: txResult.description,
      createdAt: txResult.createdAt
    });

  } catch (e) {
    return fail(e, e.message || "خطا در ثبت سند انبار");
  }
});

// =======================================================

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

// ==========================================================
// ============== NEW STAFF & SESSION SYSTEM ==============
// ==========================================================

// 1. مدیریت پرسنل
ipcMain.handle('staff:list', async () => {
  const prisma = await getPrisma()
  return prisma.staff.findMany({ orderBy: { id: 'desc' } })
})

ipcMain.handle('staff:create', async (_e, data) => {
  const prisma = await getPrisma()
  return prisma.staff.create({
    data: {
      fullName: String(data.fullName).trim(),
      phone: data.phone || null,
      nationalId: data.nationalId || null,
      address: data.address || null,
    }
  })
})

ipcMain.handle('staff:delete', async (_e, id) => {
  const prisma = await getPrisma()
  // برای جلوگیری از خطای کلید خارجی، اول سشن‌ها و لاگ‌ها رو پاک می‌کنیم
  await prisma.activityLog.deleteMany({ where: { staffId: Number(id) } })
  await prisma.workSession.deleteMany({ where: { staffId: Number(id) } })
  return prisma.staff.delete({ where: { id: Number(id) } })
})

ipcMain.handle('staff:chargeWallet', async (_e, { staffId, amount }) => {
  try {
    const prisma = await getPrisma()
    const targetStaff = await prisma.staff.findUnique({ where: { id: Number(staffId) } })

    if (!targetStaff) return { ok: false, error: "کارمند یافت نشد" }

    const updatedStaff = await prisma.staff.update({
      where: { id: Number(staffId) },
      data: { walletBalance: { increment: Number(amount) } }
    })

    // ثبت لاگ سیستم برای شارژ کیف پول
    await prisma.activityLog.create({
      data: {
        staffId: Number(staffId),
        actionType: "سیستم",
        description: `کیف پول کارمند توسط مدیریت به مبلغ ${Number(amount).toLocaleString()} تومان شارژ شد. موجودی جدید: ${updatedStaff.walletBalance.toLocaleString()} تومان`
      }
    })

    return { ok: true, staff: updatedStaff }
  } catch (e) {
    return { ok: false, error: "خطا در شارژ کیف پول" }
  }
})

// متد کسر موجودی از کیف پول پرسنل بابت خرید شخصی
ipcMain.handle('staff:useWallet', async (_e, { staffId, amount }) => {
  try {
    const prisma = await getPrisma()
    const staff = await prisma.staff.findUnique({ where: { id: Number(staffId) } })

    if (!staff) return { ok: false, error: "کارمند یافت نشد" }
    if (staff.walletBalance < amount) return { ok: false, error: "موجودی کیف پول شما کافی نیست" }

    const updatedStaff = await prisma.staff.update({
      where: { id: Number(staffId) },
      data: { walletBalance: { decrement: Number(amount) } }
    })

    return { ok: true, balance: updatedStaff.walletBalance }
  } catch (e) {
    return { ok: false, error: "خطا در پردازش کیف پول" }
  }
})

// 2. مدیریت شیفت و کیف پول (Work Sessions)
// ۲. اصلاح متد شروع شیفت (برداشت خودکار موجودی بدون دریافت ورودی دستی)
ipcMain.handle('session:start', async (_e, staffId) => {
  try {
    const prisma = await getPrisma()

    // بررسی شیفت باز فعال
    const activeSession = await prisma.workSession.findFirst({ where: { status: "OPEN" } })
    if (activeSession) {
      return { ok: false, error: "یک شیفت فعال از قبل وجود دارد. ابتدا آن را ببندید." }
    }

    // خواندن اطلاعات کارمند و موجودی کیف پول او
    const staff = await prisma.staff.findUnique({ where: { id: Number(staffId) } })
    if (!staff) return { ok: false, error: "کارمند یافت نشد" }

    // موجودی اولیه شیفت، دقیقاً برابر با موجودی کیف پول ماهانه کارمند قرار می‌گیرد
    const sessionStartCash = staff.walletBalance

    const session = await prisma.workSession.create({
      data: {
        staffId: Number(staffId),
        startCash: sessionStartCash, // 👈 مقداردهی خودکار
        status: "OPEN",
        startTime: new Date()
      },
      include: { staff: true }
    })

    await prisma.activityLog.create({
      data: {
        staffId: Number(staffId),
        actionType: "سیستم",
        description: `شروع شیفت کاری با موجودی کیف پول مصوب (${sessionStartCash.toLocaleString()} تومان)`
      }
    })
    return { ok: true, session }
  } catch (e) {
    return { ok: false, error: "خطا در شروع شیفت" }
  }
})

ipcMain.handle('session:end', async (_e, sessionId) => {
  const prisma = await getPrisma()
  const session = await prisma.workSession.findUnique({ where: { id: Number(sessionId) } })

  if (!session) return { ok: false, error: "شیفت یافت نشد" }

  const endTime = new Date()
  const diffMs = endTime - new Date(session.startTime)
  const workHours = parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2))

  const closedSession = await prisma.workSession.update({
    where: { id: Number(sessionId) },
    data: {
      endTime: endTime,
      workHours: workHours,
      status: "CLOSED"
    }
  })

  // ثبت لاگ خروج
  await prisma.activityLog.create({
    data: {
      staffId: session.staffId,
      actionType: "SYSTEM",
      description: `پایان شیفت. کارکرد: ${workHours} ساعت`
    }
  })
  return { ok: true, closedSession }
})

ipcMain.handle('session:getActive', async () => {
  const prisma = await getPrisma()
  return prisma.workSession.findFirst({
    where: { status: "OPEN" },
    include: { staff: true }
  })
})

ipcMain.handle('session:list', async () => {
  const prisma = await getPrisma()
  return prisma.workSession.findMany({
    include: { staff: true },
    orderBy: { startTime: 'desc' }
  })
})

// 3. دریافت لاگ فعالیت‌ها
ipcMain.handle('logs:list', async () => {
  const prisma = await getPrisma()
  return prisma.activityLog.findMany({
    include: { staff: true },
    orderBy: { createdAt: 'desc' },
    take: 200 // نمایش 200 فعالیت اخیر
  })
})

// تابع کمکی برای ثبت لاگ از صفحات دیگه (مثل فروش، انبار و...)
ipcMain.handle('logs:add', async (_e, staffId, actionType, description) => {
  const prisma = await getPrisma()
  return prisma.activityLog.create({
    data: { staffId: Number(staffId), actionType, description }
  })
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

// ============== EXPENSES (هزینه‌ها) ==============

ipcMain.handle('expenses:list', async (_e, filters) => {
  try {
    const prisma = await getPrisma()

    let dateFilter = undefined
    let createdAtFilter = undefined

    if (filters?.startDate && filters?.endDate) {
      const start = new Date(filters.startDate)
      start.setHours(0, 0, 0, 0)
      const end = new Date(filters.endDate)
      end.setHours(23, 59, 59, 999)

      dateFilter = { gte: start, lte: end }
      createdAtFilter = { gte: start, lte: end }
    }

    // ۱. دریافت هزینه‌های مستقیم
    const directExpenses = await prisma.expense.findMany({
      where: dateFilter ? { date: dateFilter } : {},
    })

    // ۲. دریافت هزینه‌های تنخواه
    const pettyCashExpenses = await prisma.pettyCash.findMany({
      where: dateFilter ? { type: "EXPENSE", date: dateFilter } : { type: "EXPENSE" },
    })

    // ۳. دریافت خریدهای انبار (تراکنش‌های ورود به انبار IN)
    const invPurchases = await prisma.inventoryTransaction.findMany({
      where: createdAtFilter ? { type: "IN", createdAt: createdAtFilter } : { type: "IN" },
      include: { inventoryItem: true }
    })

    // یکپارچه‌سازی و استاندارد کردن داده‌ها برای جدول
    const combined = [
      ...directExpenses.map(item => ({
        id: `exp_${item.id}`,
        realId: item.id,
        source: 'DIRECT',
        amount: item.amount,
        category: item.category,
        description: item.description,
        date: item.date || item.createdAt
      })),
      ...pettyCashExpenses.map(item => ({
        id: `petty_${item.id}`,
        realId: item.id,
        source: 'PETTY_CASH',
        amount: item.amount,
        category: item.category || "متفرقه",
        description: item.description,
        date: item.date || item.createdAt
      })),
      ...invPurchases.map(item => ({
        id: `inv_${item.id}`,
        realId: item.id,
        source: 'INVENTORY',
        amount: item.purchasePrice || 0,
        category: "تامین مواد اولیه",
        description: `فاکتور خرید: ${item.inventoryItem?.name || 'کالا'} - ${item.description || ''}`,
        date: item.createdAt
      }))
    ]

    // مرتب‌سازی بر اساس تاریخ (نزولی - جدیدترین اول)
    combined.sort((a, b) => new Date(b.date) - new Date(a.date))

    return ok(combined)
  } catch (e) {
    return fail(e, "خطا در خواندن لیست تجمیعی هزینه‌ها")
  }
})

ipcMain.handle('expenses:create', async (_e, data) => {
  try {
    const prisma = await getPrisma()
    const amount = Number(data?.amount ?? 0)
    const category = String(data?.category ?? "").trim()
    const description = String(data?.description ?? "").trim()
    const date = data?.date ? new Date(data.date) : new Date()

    if (amount <= 0) return { ok: false, error: "مبلغ هزینه باید بزرگ‌تر از صفر باشد" }
    if (!category) return { ok: false, error: "دسته‌بندی الزامی است" }

    const newExpense = await prisma.expense.create({
      data: { amount, category, description: description || null, date }
    })
    return ok(newExpense)
  } catch (e) {
    return fail(e, "خطا در ثبت هزینه جدید")
  }
})

ipcMain.handle('expenses:delete', async (_e, id) => {
  try {
    const prisma = await getPrisma()
    await prisma.expense.delete({ where: { id: Number(id) } })
    return ok(true)
  } catch (e) {
    return fail(e, "خطا در حذف هزینه")
  }
})


// ============== INCOMES (درآمدها) ==============

ipcMain.handle('incomes:list', async (_e, filters) => {
  try {
    const prisma = await getPrisma()
    const where = {}
    if (filters?.startDate && filters?.endDate) {
      where.date = {
        gte: new Date(filters.startDate),
        lte: new Date(filters.endDate)
      }
    }
    const rows = await prisma.income.findMany({
      where,
      orderBy: { date: 'desc' }
    })
    return ok(rows)
  } catch (e) {
    return fail(e, "خطا در خواندن لیست درآمدها")
  }
})

ipcMain.handle('incomes:create', async (_e, data) => {
  try {
    const prisma = await getPrisma()
    const amount = Number(data?.amount ?? 0)
    const category = String(data?.category ?? "").trim()
    const description = String(data?.description ?? "").trim()
    const date = data?.date ? new Date(data.date) : new Date()

    if (amount <= 0) return { ok: false, error: "مبلغ نامعتبر" }
    if (!category) return { ok: false, error: "دسته‌بندی الزامی است" }

    const newIncome = await prisma.income.create({
      data: { amount, category, description: description || null, date }
    })
    return ok(newIncome)
  } catch (e) {
    return fail(e, "خطا در ثبت درآمد")
  }
})

ipcMain.handle('incomes:delete', async (_e, id) => {
  try {
    const prisma = await getPrisma()
    await prisma.income.delete({ where: { id: Number(id) } })
    return ok(true)
  } catch (e) {
    return fail(e, "خطا در حذف درآمد")
  }
})

ipcMain.handle('incomes:getReport', async (_e, filters) => {
  try {
    const prisma = await getPrisma()
    const where = {}
    const saleWhere = {}

    if (filters?.startDate && filters?.endDate) {
      const start = new Date(filters.startDate)
      start.setHours(0, 0, 0, 0)
      const end = new Date(filters.endDate)
      end.setHours(23, 59, 59, 999)

      where.date = { gte: start, lte: end }
      saleWhere.createdAt = { gte: start, lte: end }
    }

    const manualIncomes = await prisma.income.findMany({ where })
    const totalManual = manualIncomes.reduce((sum, item) => sum + item.amount, 0)

    const sales = await prisma.sale.findMany({ where: saleWhere })
    const totalSales = sales.reduce((sum, item) => sum + item.totalAmount, 0)

    return ok({
      totalManual,
      totalSales,
      totalIncomes: totalManual + totalSales
    })
  } catch (e) {
    return fail(e, "خطا در محاسبه گزارش درآمد")
  }
})


// ============== PETTY CASH (تنخواه) ==============

ipcMain.handle('pettyCash:list', async (_e, filters) => {
  try {
    const prisma = await getPrisma()
    const where = {}
    if (filters?.startDate && filters?.endDate) {
      where.date = {
        gte: new Date(filters.startDate),
        lte: new Date(filters.endDate)
      }
    }
    const rows = await prisma.pettyCash.findMany({
      where,
      orderBy: { date: 'desc' }
    })

    // محاسبه موجودی کل تنخواه (شارژها منهای هزینه‌ها) در تمام زمان‌ها
    const allRecords = await prisma.pettyCash.findMany()
    const totalCharged = allRecords.filter(r => r.type === "CHARGE").reduce((sum, r) => sum + r.amount, 0)
    const totalSpent = allRecords.filter(r => r.type === "EXPENSE").reduce((sum, r) => sum + r.amount, 0)
    const currentBalance = totalCharged - totalSpent

    return ok({ rows, currentBalance, totalCharged, totalSpent })
  } catch (e) {
    return fail(e, "خطا در خواندن لیست تنخواه")
  }
})

ipcMain.handle('pettyCash:create', async (_e, data) => {
  try {
    const prisma = await getPrisma()
    const amount = Number(data?.amount ?? 0)
    const type = data?.type === "CHARGE" ? "CHARGE" : "EXPENSE"
    const category = data?.category || null
    const description = String(data?.description ?? "").trim()
    const date = data?.date ? new Date(data.date) : new Date()

    if (amount <= 0) return { ok: false, error: "مبلغ باید بیشتر از صفر باشد" }

    const newRecord = await prisma.pettyCash.create({
      data: { type, amount, category, description, date }
    })
    return ok(newRecord)
  } catch (e) {
    return fail(e, "خطا در ثبت رکورد تنخواه")
  }
})

ipcMain.handle('pettyCash:delete', async (_e, id) => {
  try {
    const prisma = await getPrisma()
    await prisma.pettyCash.delete({ where: { id: Number(id) } })
    return ok(true)
  } catch (e) {
    return fail(e, "خطا در حذف رکورد تنخواه")
  }
})

// ============== گزارش جامع هزینه‌ها (ترکیب هزینه‌های جاری + خریدهای انبار + تنخواه) ==============
// (توجه: این تنها متد expenses:getReport است که باید در فایل باشد)

ipcMain.handle('expenses:getReport', async (_e, filters) => {
  try {
    const prisma = await getPrisma()
    const expenseWhere = {}
    const txWhere = { type: "IN" }
    const pettyCashWhere = { type: "EXPENSE" } // فقط هزینه‌های تنخواه رو میخوایم

    if (filters?.startDate && filters?.endDate) {
      const start = new Date(filters.startDate)
      start.setHours(0, 0, 0, 0)
      const end = new Date(filters.endDate)
      end.setHours(23, 59, 59, 999)

      expenseWhere.date = { gte: start, lte: end }
      txWhere.createdAt = { gte: start, lte: end }
      pettyCashWhere.date = { gte: start, lte: end }
    }

    // ۱. هزینه‌های مستقیم
    const operationalExpenses = await prisma.expense.findMany({ where: expenseWhere })
    const totalOperational = operationalExpenses.reduce((sum, item) => sum + item.amount, 0)

    // ۲. هزینه‌های تنخواه
    const pettyCashExpenses = await prisma.pettyCash.findMany({ where: pettyCashWhere })
    const totalPettyCashExpenses = pettyCashExpenses.reduce((sum, item) => sum + item.amount, 0)

    // ۳. خریدهای انبار
    const inventoryTransactions = await prisma.inventoryTransaction.findMany({ where: txWhere })
    const totalInventoryPurchases = inventoryTransactions.reduce((sum, item) => sum + Number(item.purchasePrice || 0), 0)

    // جمع هزینه‌های عملیاتی (مستقیم + تنخواه)
    const combinedOperational = totalOperational + totalPettyCashExpenses

    return ok({
      totalOperational: combinedOperational, // تنخواه به صورت خودکار اینجا جمع شد
      totalInventoryPurchases,
      totalExpenses: combinedOperational + totalInventoryPurchases,
      operationalExpenses,
      pettyCashExpenses
    })
  } catch (e) {
    return fail(e, "خطا در محاسبه گزارش هزینه‌ها")
  }
})

app.whenReady().then(() => {
  console.log('[main] app.whenReady')
  createWindow()
})

app.on('window-all-closed', () => {
  console.log('[main] window-all-closed')
  if (process.platform !== 'darwin') app.quit()
})