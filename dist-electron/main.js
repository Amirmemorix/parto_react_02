import { app, ipcMain, dialog, BrowserWindow } from "electron";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "crypto";
let prisma = null;
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
function getTemplateDbPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "prisma", "template.sqlite");
  }
  return path.join(process.cwd(), "prisma", "template.sqlite");
}
function getDbPath() {
  return path.join(
    app.getPath("userData"),
    "db",
    "rel.sqlite"
  );
}
function ensureDatabaseExists() {
  const dbPath = getDbPath();
  if (fs.existsSync(dbPath)) {
    return dbPath;
  }
  ensureDir(path.dirname(dbPath));
  const template = getTemplateDbPath();
  if (!fs.existsSync(template)) {
    throw new Error(
      `Template database not found:
${template}`
    );
  }
  fs.copyFileSync(template, dbPath);
  console.log("Database created from template:");
  console.log(dbPath);
  return dbPath;
}
async function getPrisma() {
  if (prisma) {
    return prisma;
  }
  const dbPath = ensureDatabaseExists();
  prisma = new PrismaClient({
    datasources: {
      db: {
        url: `file:${dbPath}`
      }
    }
  });
  return prisma;
}
console.log("[main] start", (/* @__PURE__ */ new Date()).toISOString(), "pid=", process.pid);
console.log("DATABASE_URL =", process.env.DATABASE_URL);
console.log("DB Path =", getDbPath());
process.on("uncaughtException", (err) => {
  console.error("[main] uncaughtException:", err);
});
process.on("unhandledRejection", (reason) => {
  console.error("[main] unhandledRejection:", reason);
});
const gotLock = app.requestSingleInstanceLock();
console.log("[main] gotLock=", gotLock);
if (!gotLock) {
  console.log("[main] quitting because second instance");
  app.quit();
}
const __filename$1 = fileURLToPath(import.meta.url);
const __dirname$1 = path.dirname(__filename$1);
let mainWindow = null;
function createWindow() {
  console.log("[main] createWindow called. isPackaged=", app.isPackaged);
  mainWindow = new BrowserWindow({
    icon: path.join(__dirname$1, "../public/icon.ico"),
    width: 2560,
    height: 1440,
    fullscreen: true,
    webPreferences: {
      // تغییر مسیر برای هماهنگی با Vite در نسخه بیلد شده
      preload: path.join(__dirname$1, "../electron/preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.on("closed", () => {
    console.log("[main] window closed");
    mainWindow = null;
  });
  const devUrl = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
  console.log("[main] devUrl=", devUrl);
  if (!app.isPackaged) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname$1, "../dist/index.html"));
  }
  mainWindow.webContents.on("did-finish-load", () => {
    console.log("[main] did-finish-load");
  });
}
app.on("second-instance", () => {
  console.log("[main] second-instance event");
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});
ipcMain.on("app:close", () => {
  app.quit();
});
ipcMain.handle("export-database", async (event) => {
  try {
    const dbPath = getDbPath();
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: "ذخیره فایل بک‌آپ دیتابیس",
      // پیشنهاد یک اسم پیش‌فرض با تاریخ و ساعت
      defaultPath: `cafe-backup-${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.sqlite`,
      filters: [
        { name: "SQLite Database", extensions: ["sqlite", "db"] },
        { name: "All Files", extensions: ["*"] }
      ]
    });
    if (canceled || !filePath) {
      return { canceled: true };
    }
    fs.copyFileSync(dbPath, filePath);
    return { success: true, filePath };
  } catch (error) {
    console.error("Export Error:", error);
    return { success: false, error: error.message };
  }
});
ipcMain.handle("import-database", async (event) => {
  try {
    const mainWindow2 = BrowserWindow.getFocusedWindow();
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow2, {
      title: "انتخاب فایل بک‌آپ دیتابیس",
      properties: ["openFile"],
      filters: [
        { name: "SQLite Database", extensions: ["sqlite", "db"] },
        { name: "All Files", extensions: ["*"] }
      ]
    });
    if (canceled || filePaths.length === 0) {
      return { canceled: true };
    }
    const sourceFilePath = filePaths[0];
    const dbPath = getDbPath();
    const prisma2 = await getPrisma();
    await prisma2.$disconnect();
    fs.copyFileSync(sourceFilePath, dbPath);
    return { success: true };
  } catch (error) {
    console.error("Import Error:", error);
    return { success: false, error: error.message };
  }
});
ipcMain.handle("db:info", async () => {
  const prisma2 = await getPrisma();
  const productCount = await prisma2.product.count();
  return { ok: true, dbPath: getDbPath(), productCount };
});
ipcMain.handle("products:list", async () => {
  const prisma2 = await getPrisma();
  return prisma2.product.findMany({ orderBy: { id: "desc" } });
});
ipcMain.handle("products:create", async (_e, data) => {
  const prisma2 = await getPrisma();
  return prisma2.product.create({
    data: {
      name: String(data?.name ?? "").trim(),
      sku: data?.sku ? String(data.sku).trim() : null,
      price: Number(data?.price ?? 0)
    }
  });
});
ipcMain.handle("products:delete", async (_e, id) => {
  const prisma2 = await getPrisma();
  return prisma2.product.delete({ where: { id: Number(id) } });
});
ipcMain.handle("products:getById", async (_e, id) => {
  const prisma2 = await getPrisma();
  return prisma2.product.findUnique({ where: { id: Number(id) } });
});
ipcMain.handle("products:update", async (_e, id, data) => {
  const prisma2 = await getPrisma();
  return prisma2.product.update({
    where: { id: Number(id) },
    data: {
      name: String(data?.name ?? "").trim(),
      sku: data?.sku ? String(data.sku).trim() : null,
      price: Number(data?.price ?? 0)
    }
  });
});
function ok(data) {
  return { ok: true, data };
}
function fail(err, fallbackMessage = "خطای ناشناخته") {
  const msg = String(err?.message || err || fallbackMessage);
  const code = err?.code ? String(err.code) : void 0;
  return { ok: false, error: msg, code };
}
function bi(v) {
  if (v === null || v === void 0) return null;
  try {
    return v.toString();
  } catch {
    return String(v);
  }
}
ipcMain.handle("inventory:list", async () => {
  try {
    const prisma2 = await getPrisma();
    const rows = await prisma2.inventoryItem.findMany({
      orderBy: { id: "desc" },
      include: {
        transactions: true
      }
    });
    const safe = rows.map((r) => {
      let currentCount = BigInt(0);
      let currentGrams = BigInt(0);
      r.transactions.forEach((t) => {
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
        averageCost: r.averageCost || 0,
        // ارسال قیمت میانگین خرید دقیق به فرانت‌آند
        createdAt: r.createdAt
      };
    });
    return ok(safe);
  } catch (e) {
    return fail(e, "خطا در خواندن لیست انبار");
  }
});
ipcMain.handle("inventory:create", async (_e, data) => {
  try {
    const prisma2 = await getPrisma();
    const name = String(data?.name ?? "").trim();
    const unit = data?.unit === "KG" ? "KG" : "COUNT";
    const qtyNum = Number(data?.quantity ?? 0);
    const minStock = Number(data?.minStock ?? 0);
    const purchasePrice = Number(data?.purchasePrice ?? 0);
    if (!name) return { ok: false, error: "نام قلم الزامی است" };
    if (!Number.isFinite(qtyNum) || qtyNum < 0) return { ok: false, error: "مقدار اولیه نمی‌تواند منفی باشد" };
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) return { ok: false, error: "قیمت خرید نمی‌تواند منفی باشد" };
    const qCount = unit === "COUNT" ? BigInt(Math.round(qtyNum)) : null;
    const qGrams = unit === "KG" ? BigInt(Math.round(qtyNum * 1e3)) : null;
    const result = await prisma2.$transaction(async (tx) => {
      const initialAverageCost = qtyNum > 0 ? purchasePrice / qtyNum : 0;
      const autoSellingPrice = Math.round(initialAverageCost * 1.05);
      const createdItem = await tx.inventoryItem.create({
        data: {
          name,
          unit,
          sellingPrice: autoSellingPrice,
          minStock,
          averageCost: initialAverageCost
        }
      });
      if (qtyNum > 0) {
        await tx.inventoryTransaction.create({
          data: {
            inventoryItemId: createdItem.id,
            type: "IN",
            quantityCount: qCount,
            quantityGrams: qGrams,
            purchasePrice,
            // ثبت کل هزینه پرداخت شده فاکتور در لاگ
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
      createdAt: result.createdAt
    });
  } catch (e) {
    return fail(e, "خطا در افزودن قلم");
  }
});
ipcMain.handle("inventory:update", async (_e, data) => {
  try {
    const prisma2 = await getPrisma();
    const id = Number(data?.id);
    const name = String(data?.name ?? "").trim();
    const unit = data?.unit === "KG" ? "KG" : "COUNT";
    const hasMinStock = data?.minStock !== void 0;
    const minStock = hasMinStock ? Number(data.minStock) : void 0;
    if (!Number.isFinite(id)) return { ok: false, error: "شناسه نامعتبر" };
    if (!name) return { ok: false, error: "نام قلم الزامی است" };
    const updateData = { name, unit };
    if (hasMinStock) updateData.minStock = minStock;
    const updated = await prisma2.inventoryItem.update({
      where: { id },
      data: updateData
    });
    return ok({
      id: updated.id,
      name: updated.name,
      unit: updated.unit,
      sellingPrice: updated.sellingPrice,
      minStock: updated.minStock,
      averageCost: updated.averageCost,
      createdAt: updated.createdAt
    });
  } catch (e) {
    return fail(e, "خطا در ویرایش قلم");
  }
});
ipcMain.handle("inventory:delete", async (_e, id) => {
  try {
    const prisma2 = await getPrisma();
    const delId = Number(id);
    await prisma2.inventoryTransaction.deleteMany({
      where: { inventoryItemId: delId }
    });
    await prisma2.inventoryItem.delete({ where: { id: delId } });
    return ok(true);
  } catch (e) {
    if (e?.code === "P2025") {
      return { ok: false, error: "این قلم قبلاً حذف شده یا وجود ندارد", code: "P2025" };
    }
    return fail(e, "خطا در حذف قلم");
  }
});
ipcMain.handle("inventory:getTransactions", async (_e, itemId) => {
  try {
    const prisma2 = await getPrisma();
    const rows = await prisma2.inventoryTransaction.findMany({
      where: { inventoryItemId: Number(itemId) },
      orderBy: { id: "desc" }
    });
    const safe = rows.map((r) => ({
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
ipcMain.handle("inventory:addTransaction", async (_e, data) => {
  try {
    const prisma2 = await getPrisma();
    const itemId = Number(data.inventoryItemId);
    const type = data.type === "OUT" ? "OUT" : "IN";
    const qtyNum = Number(data.quantity || 0);
    const purchasePrice = Number(data.purchasePrice || 0);
    const description = String(data.description || "").trim();
    if (!itemId) return { ok: false, error: "کالا مشخص نشده است" };
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) return { ok: false, error: "مقدار باید بزرگ‌تر از صفر باشد" };
    if (type === "IN" && (!Number.isFinite(purchasePrice) || purchasePrice < 0)) {
      return { ok: false, error: "قیمت خرید وارد شده معتبر نیست" };
    }
    const txResult = await prisma2.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({
        where: { id: itemId },
        include: { transactions: true }
      });
      if (!item) throw new Error("کالا یافت نشد");
      let currentCount = BigInt(0);
      let currentGrams = BigInt(0);
      item.transactions.forEach((t) => {
        if (t.type === "IN") {
          if (t.quantityCount) currentCount += BigInt(t.quantityCount);
          if (t.quantityGrams) currentGrams += BigInt(t.quantityGrams);
        } else if (t.type === "OUT") {
          if (t.quantityCount) currentCount -= BigInt(t.quantityCount);
          if (t.quantityGrams) currentGrams -= BigInt(t.quantityGrams);
        }
      });
      const currentStockNum = item.unit === "KG" ? Number(currentGrams) / 1e3 : Number(currentCount);
      let nextAverageCost = item.averageCost;
      if (type === "IN") {
        const currentStockSafe = currentStockNum < 0 ? 0 : currentStockNum;
        const totalPreviousValue = currentStockSafe * item.averageCost;
        const totalNewValue = purchasePrice;
        const totalNewStock = currentStockSafe + qtyNum;
        nextAverageCost = totalNewStock > 0 ? (totalPreviousValue + totalNewValue) / totalNewStock : purchasePrice / qtyNum;
      }
      const qCount = item.unit === "COUNT" ? BigInt(Math.round(qtyNum)) : null;
      const qGrams = item.unit === "KG" ? BigInt(Math.round(qtyNum * 1e3)) : null;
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
      const newSellingPrice = Math.round(nextAverageCost * 1.05);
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
ipcMain.handle("recipe:getByProduct", async (_e, productId) => {
  const prisma2 = await getPrisma();
  const recipes = await prisma2.productRecipe.findMany({
    where: { productId: Number(productId) },
    include: { inventoryItem: true }
  });
  const formatted = recipes.map((recipe) => {
    let displayAmount = Number(recipe.requiredAmount);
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
    };
  });
  return formatted;
});
ipcMain.handle("recipe:create", async (_e, data) => {
  const prisma2 = await getPrisma();
  const inventoryItem = await prisma2.inventoryItem.findUnique({
    where: { id: Number(data.inventoryItemId) }
  });
  if (!inventoryItem) {
    return { error: "ماده اولیه یافت نشد" };
  }
  let finalAmount = Number(data.requiredAmount);
  if (inventoryItem.unit === "KG") {
    finalAmount = Number(data.requiredAmount);
  } else {
    finalAmount = Number(data.requiredAmount);
  }
  return prisma2.productRecipe.create({
    data: {
      productId: Number(data.productId),
      inventoryItemId: Number(data.inventoryItemId),
      requiredAmount: BigInt(Math.round(finalAmount)),
      isOverhead: data.isOverhead ?? false,
      isOptional: data.isOptional ?? false
    }
  });
});
ipcMain.handle("recipe:delete", async (_e, id) => {
  const prisma2 = await getPrisma();
  return prisma2.productRecipe.delete({ where: { id: Number(id) } });
});
ipcMain.handle("settings:get", async () => {
  const prisma2 = await getPrisma();
  const row = await prisma2.appSettings.findFirst({ orderBy: { id: "asc" } });
  return { ok: true, cafeName: row?.cafeName ?? null };
});
ipcMain.handle("settings:setCafeName", async (_e, cafeName) => {
  const prisma2 = await getPrisma();
  const name = String(cafeName ?? "").trim();
  const existing = await prisma2.appSettings.findFirst({ orderBy: { id: "asc" } });
  if (!existing) {
    await prisma2.appSettings.create({ data: { cafeName: name || null } });
  } else {
    await prisma2.appSettings.update({
      where: { id: existing.id },
      data: { cafeName: name || null }
    });
  }
  return { ok: true, cafeName: name || null };
});
ipcMain.handle("debts:list", async () => {
  const prisma2 = await getPrisma();
  return prisma2.debt.findMany({
    orderBy: { createdAt: "desc" }
  });
});
ipcMain.handle("debts:getById", async (_e, id) => {
  const prisma2 = await getPrisma();
  return prisma2.debt.findUnique({
    where: { id: Number(id) }
  });
});
ipcMain.handle("debts:create", async (_e, data) => {
  const prisma2 = await getPrisma();
  return prisma2.debt.create({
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
  });
});
ipcMain.handle("debts:partialPay", async (_e, id, payAmount, method) => {
  const prisma2 = await getPrisma();
  const debt = await prisma2.debt.findUnique({
    where: { id: Number(id) }
  });
  if (!debt) {
    return { error: "نسیه یافت نشد" };
  }
  const newPaidAmount = debt.paidAmount + Number(payAmount);
  const newRemainingAmount = debt.amount - newPaidAmount;
  let newStatus = "partially_paid";
  if (newRemainingAmount <= 0) {
    newStatus = "paid";
  }
  const updated = await prisma2.debt.update({
    where: { id: Number(id) },
    data: {
      paidAmount: newPaidAmount,
      remainingAmount: newRemainingAmount,
      status: newStatus
    }
  });
  return updated;
});
ipcMain.handle("debts:delete", async (_e, id) => {
  const prisma2 = await getPrisma();
  return prisma2.debt.delete({ where: { id: Number(id) } });
});
ipcMain.handle("staff:list", async () => {
  const prisma2 = await getPrisma();
  return prisma2.staff.findMany({ orderBy: { id: "desc" } });
});
ipcMain.handle("staff:create", async (_e, data) => {
  const prisma2 = await getPrisma();
  return prisma2.staff.create({
    data: {
      fullName: String(data.fullName).trim(),
      phone: data.phone || null,
      nationalId: data.nationalId || null,
      address: data.address || null
    }
  });
});
ipcMain.handle("staff:delete", async (_e, id) => {
  const prisma2 = await getPrisma();
  await prisma2.activityLog.deleteMany({ where: { staffId: Number(id) } });
  await prisma2.workSession.deleteMany({ where: { staffId: Number(id) } });
  return prisma2.staff.delete({ where: { id: Number(id) } });
});
ipcMain.handle("staff:chargeWallet", async (_e, { staffId, amount }) => {
  try {
    const prisma2 = await getPrisma();
    const targetStaff = await prisma2.staff.findUnique({ where: { id: Number(staffId) } });
    if (!targetStaff) return { ok: false, error: "کارمند یافت نشد" };
    const updatedStaff = await prisma2.staff.update({
      where: { id: Number(staffId) },
      data: { walletBalance: { increment: Number(amount) } }
    });
    await prisma2.activityLog.create({
      data: {
        staffId: Number(staffId),
        actionType: "سیستم",
        description: `کیف پول کارمند توسط مدیریت به مبلغ ${Number(amount).toLocaleString()} تومان شارژ شد. موجودی جدید: ${updatedStaff.walletBalance.toLocaleString()} تومان`
      }
    });
    return { ok: true, staff: updatedStaff };
  } catch (e) {
    return { ok: false, error: "خطا در شارژ کیف پول" };
  }
});
ipcMain.handle("staff:useWallet", async (_e, { staffId, amount }) => {
  try {
    const prisma2 = await getPrisma();
    const staff = await prisma2.staff.findUnique({ where: { id: Number(staffId) } });
    if (!staff) return { ok: false, error: "کارمند یافت نشد" };
    if (staff.walletBalance < amount) return { ok: false, error: "موجودی کیف پول شما کافی نیست" };
    const updatedStaff = await prisma2.staff.update({
      where: { id: Number(staffId) },
      data: { walletBalance: { decrement: Number(amount) } }
    });
    return { ok: true, balance: updatedStaff.walletBalance };
  } catch (e) {
    return { ok: false, error: "خطا در پردازش کیف پول" };
  }
});
ipcMain.handle("session:start", async (_e, staffId) => {
  try {
    const prisma2 = await getPrisma();
    const activeSession = await prisma2.workSession.findFirst({ where: { status: "OPEN" } });
    if (activeSession) {
      return { ok: false, error: "یک شیفت فعال از قبل وجود دارد. ابتدا آن را ببندید." };
    }
    const staff = await prisma2.staff.findUnique({ where: { id: Number(staffId) } });
    if (!staff) return { ok: false, error: "کارمند یافت نشد" };
    const sessionStartCash = staff.walletBalance;
    const session = await prisma2.workSession.create({
      data: {
        staffId: Number(staffId),
        startCash: sessionStartCash,
        // 👈 مقداردهی خودکار
        status: "OPEN",
        startTime: /* @__PURE__ */ new Date()
      },
      include: { staff: true }
    });
    await prisma2.activityLog.create({
      data: {
        staffId: Number(staffId),
        actionType: "سیستم",
        description: `شروع شیفت کاری با موجودی کیف پول مصوب (${sessionStartCash.toLocaleString()} تومان)`
      }
    });
    return { ok: true, session };
  } catch (e) {
    return { ok: false, error: "خطا در شروع شیفت" };
  }
});
ipcMain.handle("session:end", async (_e, sessionId) => {
  const prisma2 = await getPrisma();
  const session = await prisma2.workSession.findUnique({ where: { id: Number(sessionId) } });
  if (!session) return { ok: false, error: "شیفت یافت نشد" };
  const endTime = /* @__PURE__ */ new Date();
  const diffMs = endTime - new Date(session.startTime);
  const workHours = parseFloat((diffMs / (1e3 * 60 * 60)).toFixed(2));
  const closedSession = await prisma2.workSession.update({
    where: { id: Number(sessionId) },
    data: {
      endTime,
      workHours,
      status: "CLOSED"
    }
  });
  await prisma2.activityLog.create({
    data: {
      staffId: session.staffId,
      actionType: "SYSTEM",
      description: `پایان شیفت. کارکرد: ${workHours} ساعت`
    }
  });
  return { ok: true, closedSession };
});
ipcMain.handle("session:getActive", async () => {
  const prisma2 = await getPrisma();
  return prisma2.workSession.findFirst({
    where: { status: "OPEN" },
    include: { staff: true }
  });
});
ipcMain.handle("session:list", async () => {
  const prisma2 = await getPrisma();
  return prisma2.workSession.findMany({
    include: { staff: true },
    orderBy: { startTime: "desc" }
  });
});
ipcMain.handle("logs:list", async () => {
  const prisma2 = await getPrisma();
  return prisma2.activityLog.findMany({
    include: { staff: true },
    orderBy: { createdAt: "desc" },
    take: 200
    // نمایش 200 فعالیت اخیر
  });
});
ipcMain.handle("logs:add", async (_e, staffId, actionType, description) => {
  const prisma2 = await getPrisma();
  return prisma2.activityLog.create({
    data: { staffId: Number(staffId), actionType, description }
  });
});
ipcMain.handle("login", async (_e, username, password) => {
  const prisma2 = await getPrisma();
  const user = await prisma2.user.findFirst({
    where: {
      username: String(username).trim(),
      isActive: true
    }
  });
  if (!user) {
    return { success: false, error: "کاربر یافت نشد" };
  }
  if (user.password !== password) {
    return { success: false, error: "رمز عبور اشتباه است" };
  }
  const token = randomBytes(64).toString("hex");
  const session = await prisma2.session.create({
    data: {
      userId: user.id,
      token,
      isActive: true,
      loginAt: /* @__PURE__ */ new Date()
    }
  });
  return {
    success: true,
    token: session.token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role
    }
  };
});
ipcMain.handle("validateToken", async (_e, token) => {
  const prisma2 = await getPrisma();
  const session = await prisma2.session.findFirst({
    where: {
      token,
      isActive: true,
      logoutAt: null
    },
    include: { user: true }
  });
  if (!session) {
    return { valid: false };
  }
  const now = /* @__PURE__ */ new Date();
  const loginTime = new Date(session.loginAt);
  const hoursDiff = (now - loginTime) / (1e3 * 60 * 60);
  if (hoursDiff > 24) {
    await prisma2.session.update({
      where: { id: session.id },
      data: { isActive: false }
    });
    return { valid: false };
  }
  return {
    valid: true,
    user: {
      id: session.user.id,
      fullName: session.user.fullName,
      role: session.user.role
    }
  };
});
ipcMain.handle("logout", async (_e, token) => {
  const prisma2 = await getPrisma();
  await prisma2.session.updateMany({
    where: { token, isActive: true },
    data: { isActive: false, logoutAt: /* @__PURE__ */ new Date() }
  });
  return { success: true };
});
ipcMain.handle("getOnlineStatus", async (_e, userId) => {
  const prisma2 = await getPrisma();
  const activeSessions = await prisma2.session.count({
    where: {
      userId: Number(userId),
      isActive: true,
      logoutAt: null
    }
  });
  return { isOnline: activeSessions > 0 };
});
ipcMain.handle("checkAdminExists", async () => {
  const prisma2 = await getPrisma();
  const admin = await prisma2.user.findFirst({
    where: { role: "admin", isActive: true }
  });
  return { exists: !!admin };
});
ipcMain.handle("createAdmin", async (_e, data) => {
  const prisma2 = await getPrisma();
  const existingAdmin = await prisma2.user.findFirst({
    where: { role: "admin" }
  });
  if (existingAdmin) {
    return { success: false, error: "ادمین قبلاً ایجاد شده است" };
  }
  const existingUser = await prisma2.user.findUnique({
    where: { username: String(data.username).trim() }
  });
  if (existingUser) {
    return { success: false, error: "این نام کاربری قبلاً ثبت شده است" };
  }
  const user = await prisma2.user.create({
    data: {
      username: String(data.username).trim(),
      password: String(data.password),
      fullName: String(data.fullName).trim(),
      role: "admin",
      isActive: true
    }
  });
  const token = randomBytes(64).toString("hex");
  const session = await prisma2.session.create({
    data: {
      userId: user.id,
      token,
      isActive: true,
      loginAt: /* @__PURE__ */ new Date()
    }
  });
  return {
    success: true,
    token: session.token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role
    }
  };
});
ipcMain.handle("getSalesReports", async (_e, filters) => {
  const prisma2 = await getPrisma();
  const startDate = new Date(filters.startDate);
  startDate.setHours(0, 0, 0, 0);
  const endDate = new Date(filters.endDate);
  endDate.setHours(23, 59, 59, 999);
  const sales = await prisma2.sale.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate }
    },
    include: { saleItems: true }
  });
  const totalSales = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalOrders = sales.length;
  const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;
  const totalCost = 0;
  const totalProfit = totalSales - totalCost;
  const dailyMap = /* @__PURE__ */ new Map();
  sales.forEach((sale) => {
    const date = sale.createdAt.toISOString().split("T")[0];
    dailyMap.set(date, (dailyMap.get(date) || 0) + sale.totalAmount);
  });
  const dailySales = Array.from(dailyMap.entries()).map(([date, amount]) => ({ date, amount })).sort((a, b) => a.date.localeCompare(b.date));
  const productMap = /* @__PURE__ */ new Map();
  sales.forEach((sale) => {
    sale.saleItems.forEach((item) => {
      const existing = productMap.get(item.name);
      if (existing) {
        existing.quantity += item.quantity;
        existing.totalAmount += item.total;
      } else {
        productMap.set(item.name, {
          name: item.name,
          quantity: item.quantity,
          totalAmount: item.total
        });
      }
    });
  });
  const topProducts = Array.from(productMap.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 10);
  const mostSoldProduct = topProducts[0] || { name: "", quantity: 0, totalAmount: 0 };
  const shiftMap = /* @__PURE__ */ new Map();
  sales.forEach((sale) => {
    const shiftName = sale.shiftName || "شیفت نامشخص";
    shiftMap.set(shiftName, (shiftMap.get(shiftName) || 0) + sale.totalAmount);
  });
  const shiftSales = Array.from(shiftMap.entries()).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  const bestShift = shiftSales[0] || { name: "", amount: 0 };
  const paymentBreakdown = {
    cash: sales.filter((s) => s.paymentMethod === "cash").reduce((sum, s) => sum + s.totalAmount, 0),
    card: sales.filter((s) => s.paymentMethod === "card").reduce((sum, s) => sum + s.totalAmount, 0),
    cart: sales.filter((s) => s.paymentMethod === "cart").reduce((sum, s) => sum + s.totalAmount, 0),
    debt: sales.filter((s) => s.paymentMethod === "debt").reduce((sum, s) => sum + s.totalAmount, 0)
  };
  const invoices = sales.map((sale) => ({
    id: sale.id,
    invoiceNumber: sale.invoiceNumber,
    date: sale.createdAt,
    totalAmount: sale.totalAmount,
    paymentMethod: sale.paymentMethod,
    customerName: sale.customerName,
    itemsCount: sale.saleItems.length
  }));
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
  };
});
ipcMain.handle("createSale", async (_e, data) => {
  console.log("[createSale] received data:", JSON.stringify(data, null, 2));
  try {
    const prisma2 = await getPrisma();
    const invoiceNumber = `INV-${Date.now()}-${Math.floor(Math.random() * 1e3)}`;
    console.log("[createSale] invoiceNumber:", invoiceNumber);
    const sale = await prisma2.sale.create({
      data: {
        invoiceNumber,
        totalAmount: data.totalAmount,
        paymentMethod: data.paymentMethod,
        customerName: data.customerName || null,
        shiftName: data.shiftName || null,
        items: JSON.stringify(data.items),
        cashierName: data.cashierName || null
      }
    });
    console.log("[createSale] sale created:", sale.id);
    for (const item of data.items) {
      await prisma2.saleItem.create({
        data: {
          saleId: sale.id,
          productId: item.type === "product" ? Number(item.id) : null,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          total: item.total,
          type: item.type
        }
      });
    }
    console.log("[createSale] sale items created successfully");
    return { success: true, sale };
  } catch (error) {
    console.error("[createSale] error:", error);
    return { success: false, error: error.message };
  }
});
ipcMain.handle("customers:list", async () => {
  const prisma2 = await getPrisma();
  return prisma2.customer.findMany({
    orderBy: { id: "desc" },
    include: { debts: true, purchases: true }
  });
});
ipcMain.handle("customers:getById", async (_e, id) => {
  const prisma2 = await getPrisma();
  return prisma2.customer.findUnique({
    where: { id: Number(id) },
    include: { debts: true, purchases: { orderBy: { createdAt: "desc" } } }
  });
});
ipcMain.handle("customers:create", async (_e, data) => {
  const prisma2 = await getPrisma();
  return prisma2.customer.create({
    data: {
      fullName: String(data.fullName).trim(),
      phone: String(data.phone).trim(),
      email: data.email || null,
      address: data.address || null,
      birthDate: data.birthDate ? new Date(data.birthDate) : null,
      note: data.note || null
    }
  });
});
ipcMain.handle("customers:update", async (_e, id, data) => {
  const prisma2 = await getPrisma();
  return prisma2.customer.update({
    where: { id: Number(id) },
    data: {
      fullName: String(data.fullName).trim(),
      phone: String(data.phone).trim(),
      email: data.email || null,
      address: data.address || null,
      birthDate: data.birthDate ? new Date(data.birthDate) : null,
      note: data.note || null
    }
  });
});
ipcMain.handle("customers:delete", async (_e, id) => {
  const prisma2 = await getPrisma();
  await prisma2.customerPurchase.deleteMany({ where: { customerId: Number(id) } });
  return prisma2.customer.delete({ where: { id: Number(id) } });
});
ipcMain.handle("expenses:list", async (_e, filters) => {
  try {
    const prisma2 = await getPrisma();
    let dateFilter = void 0;
    let createdAtFilter = void 0;
    if (filters?.startDate && filters?.endDate) {
      const start = new Date(filters.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter = { gte: start, lte: end };
      createdAtFilter = { gte: start, lte: end };
    }
    const directExpenses = await prisma2.expense.findMany({
      where: dateFilter ? { date: dateFilter } : {}
    });
    const pettyCashExpenses = await prisma2.pettyCash.findMany({
      where: dateFilter ? { type: "EXPENSE", date: dateFilter } : { type: "EXPENSE" }
    });
    const invPurchases = await prisma2.inventoryTransaction.findMany({
      where: createdAtFilter ? { type: "IN", createdAt: createdAtFilter } : { type: "IN" },
      include: { inventoryItem: true }
    });
    const combined = [
      ...directExpenses.map((item) => ({
        id: `exp_${item.id}`,
        realId: item.id,
        source: "DIRECT",
        amount: item.amount,
        category: item.category,
        description: item.description,
        date: item.date || item.createdAt
      })),
      ...pettyCashExpenses.map((item) => ({
        id: `petty_${item.id}`,
        realId: item.id,
        source: "PETTY_CASH",
        amount: item.amount,
        category: item.category || "متفرقه",
        description: item.description,
        date: item.date || item.createdAt
      })),
      ...invPurchases.map((item) => ({
        id: `inv_${item.id}`,
        realId: item.id,
        source: "INVENTORY",
        amount: item.purchasePrice || 0,
        category: "تامین مواد اولیه",
        description: `فاکتور خرید: ${item.inventoryItem?.name || "کالا"} - ${item.description || ""}`,
        date: item.createdAt
      }))
    ];
    combined.sort((a, b) => new Date(b.date) - new Date(a.date));
    return ok(combined);
  } catch (e) {
    return fail(e, "خطا در خواندن لیست تجمیعی هزینه‌ها");
  }
});
ipcMain.handle("expenses:create", async (_e, data) => {
  try {
    const prisma2 = await getPrisma();
    const amount = Number(data?.amount ?? 0);
    const category = String(data?.category ?? "").trim();
    const description = String(data?.description ?? "").trim();
    const date = data?.date ? new Date(data.date) : /* @__PURE__ */ new Date();
    if (amount <= 0) return { ok: false, error: "مبلغ هزینه باید بزرگ‌تر از صفر باشد" };
    if (!category) return { ok: false, error: "دسته‌بندی الزامی است" };
    const newExpense = await prisma2.expense.create({
      data: { amount, category, description: description || null, date }
    });
    return ok(newExpense);
  } catch (e) {
    return fail(e, "خطا در ثبت هزینه جدید");
  }
});
ipcMain.handle("expenses:delete", async (_e, id) => {
  try {
    const prisma2 = await getPrisma();
    await prisma2.expense.delete({ where: { id: Number(id) } });
    return ok(true);
  } catch (e) {
    return fail(e, "خطا در حذف هزینه");
  }
});
ipcMain.handle("incomes:list", async (_e, filters) => {
  try {
    const prisma2 = await getPrisma();
    const where = {};
    if (filters?.startDate && filters?.endDate) {
      where.date = {
        gte: new Date(filters.startDate),
        lte: new Date(filters.endDate)
      };
    }
    const rows = await prisma2.income.findMany({
      where,
      orderBy: { date: "desc" }
    });
    return ok(rows);
  } catch (e) {
    return fail(e, "خطا در خواندن لیست درآمدها");
  }
});
ipcMain.handle("incomes:create", async (_e, data) => {
  try {
    const prisma2 = await getPrisma();
    const amount = Number(data?.amount ?? 0);
    const category = String(data?.category ?? "").trim();
    const description = String(data?.description ?? "").trim();
    const date = data?.date ? new Date(data.date) : /* @__PURE__ */ new Date();
    if (amount <= 0) return { ok: false, error: "مبلغ نامعتبر" };
    if (!category) return { ok: false, error: "دسته‌بندی الزامی است" };
    const newIncome = await prisma2.income.create({
      data: { amount, category, description: description || null, date }
    });
    return ok(newIncome);
  } catch (e) {
    return fail(e, "خطا در ثبت درآمد");
  }
});
ipcMain.handle("incomes:delete", async (_e, id) => {
  try {
    const prisma2 = await getPrisma();
    await prisma2.income.delete({ where: { id: Number(id) } });
    return ok(true);
  } catch (e) {
    return fail(e, "خطا در حذف درآمد");
  }
});
ipcMain.handle("incomes:getReport", async (_e, filters) => {
  try {
    const prisma2 = await getPrisma();
    const where = {};
    const saleWhere = {};
    if (filters?.startDate && filters?.endDate) {
      const start = new Date(filters.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      where.date = { gte: start, lte: end };
      saleWhere.createdAt = { gte: start, lte: end };
    }
    const manualIncomes = await prisma2.income.findMany({ where });
    const totalManual = manualIncomes.reduce((sum, item) => sum + item.amount, 0);
    const sales = await prisma2.sale.findMany({ where: saleWhere });
    const totalSales = sales.reduce((sum, item) => sum + item.totalAmount, 0);
    return ok({
      totalManual,
      totalSales,
      totalIncomes: totalManual + totalSales
    });
  } catch (e) {
    return fail(e, "خطا در محاسبه گزارش درآمد");
  }
});
ipcMain.handle("pettyCash:list", async (_e, filters) => {
  try {
    const prisma2 = await getPrisma();
    const where = {};
    if (filters?.startDate && filters?.endDate) {
      where.date = {
        gte: new Date(filters.startDate),
        lte: new Date(filters.endDate)
      };
    }
    const rows = await prisma2.pettyCash.findMany({
      where,
      orderBy: { date: "desc" }
    });
    const allRecords = await prisma2.pettyCash.findMany();
    const totalCharged = allRecords.filter((r) => r.type === "CHARGE").reduce((sum, r) => sum + r.amount, 0);
    const totalSpent = allRecords.filter((r) => r.type === "EXPENSE").reduce((sum, r) => sum + r.amount, 0);
    const currentBalance = totalCharged - totalSpent;
    return ok({ rows, currentBalance, totalCharged, totalSpent });
  } catch (e) {
    return fail(e, "خطا در خواندن لیست تنخواه");
  }
});
ipcMain.handle("pettyCash:create", async (_e, data) => {
  try {
    const prisma2 = await getPrisma();
    const amount = Number(data?.amount ?? 0);
    const type = data?.type === "CHARGE" ? "CHARGE" : "EXPENSE";
    const category = data?.category || null;
    const description = String(data?.description ?? "").trim();
    const date = data?.date ? new Date(data.date) : /* @__PURE__ */ new Date();
    if (amount <= 0) return { ok: false, error: "مبلغ باید بیشتر از صفر باشد" };
    const newRecord = await prisma2.pettyCash.create({
      data: { type, amount, category, description, date }
    });
    return ok(newRecord);
  } catch (e) {
    return fail(e, "خطا در ثبت رکورد تنخواه");
  }
});
ipcMain.handle("pettyCash:delete", async (_e, id) => {
  try {
    const prisma2 = await getPrisma();
    await prisma2.pettyCash.delete({ where: { id: Number(id) } });
    return ok(true);
  } catch (e) {
    return fail(e, "خطا در حذف رکورد تنخواه");
  }
});
ipcMain.handle("expenses:getReport", async (_e, filters) => {
  try {
    const prisma2 = await getPrisma();
    const expenseWhere = {};
    const txWhere = { type: "IN" };
    const pettyCashWhere = { type: "EXPENSE" };
    if (filters?.startDate && filters?.endDate) {
      const start = new Date(filters.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      expenseWhere.date = { gte: start, lte: end };
      txWhere.createdAt = { gte: start, lte: end };
      pettyCashWhere.date = { gte: start, lte: end };
    }
    const operationalExpenses = await prisma2.expense.findMany({ where: expenseWhere });
    const totalOperational = operationalExpenses.reduce((sum, item) => sum + item.amount, 0);
    const pettyCashExpenses = await prisma2.pettyCash.findMany({ where: pettyCashWhere });
    const totalPettyCashExpenses = pettyCashExpenses.reduce((sum, item) => sum + item.amount, 0);
    const inventoryTransactions = await prisma2.inventoryTransaction.findMany({ where: txWhere });
    const totalInventoryPurchases = inventoryTransactions.reduce((sum, item) => sum + Number(item.purchasePrice || 0), 0);
    const combinedOperational = totalOperational + totalPettyCashExpenses;
    return ok({
      totalOperational: combinedOperational,
      // تنخواه به صورت خودکار اینجا جمع شد
      totalInventoryPurchases,
      totalExpenses: combinedOperational + totalInventoryPurchases,
      operationalExpenses,
      pettyCashExpenses
    });
  } catch (e) {
    return fail(e, "خطا در محاسبه گزارش هزینه‌ها");
  }
});
app.whenReady().then(() => {
  console.log("[main] app.whenReady");
  createWindow();
});
app.on("window-all-closed", () => {
  console.log("[main] window-all-closed");
  if (process.platform !== "darwin") app.quit();
});
