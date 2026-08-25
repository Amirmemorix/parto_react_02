import { app as I, ipcMain as o, dialog as O, BrowserWindow as G } from "electron";
import D from "fs";
import A from "path";
import { fileURLToPath as R } from "url";
import { PrismaClient as L } from "@prisma/client";
import { randomBytes as U } from "crypto";
let M = null;
function $(r) {
  D.existsSync(r) || D.mkdirSync(r, { recursive: !0 });
}
function H() {
  return I.isPackaged ? A.join(process.resourcesPath, "prisma", "template.sqlite") : A.join(process.cwd(), "prisma", "template.sqlite");
}
function C() {
  return A.join(
    I.getPath("userData"),
    "db",
    "rel.sqlite"
  );
}
function W() {
  const r = C();
  if (D.existsSync(r))
    return r;
  $(A.dirname(r));
  const e = H();
  if (!D.existsSync(e))
    throw new Error(
      `Template database not found:
${e}`
    );
  return D.copyFileSync(e, r), console.log("Database created from template:"), console.log(r), r;
}
async function c() {
  if (M)
    return M;
  const r = W();
  return M = new L({
    datasources: {
      db: {
        url: `file:${r}`
      }
    }
  }), M;
}
console.log("[main] start", (/* @__PURE__ */ new Date()).toISOString(), "pid=", process.pid);
console.log("DATABASE_URL =", process.env.DATABASE_URL);
console.log("DB Path =", C());
process.on("uncaughtException", (r) => {
  console.error("[main] uncaughtException:", r);
});
process.on("unhandledRejection", (r) => {
  console.error("[main] unhandledRejection:", r);
});
const F = I.requestSingleInstanceLock();
console.log("[main] gotLock=", F);
F || (console.log("[main] quitting because second instance"), I.quit());
const j = R(import.meta.url), T = A.dirname(j);
let v = null;
function V() {
  console.log("[main] createWindow called. isPackaged=", I.isPackaged), v = new G({
    icon: A.join(T, "../public/icon.ico"),
    width: 2560,
    height: 1440,
    fullscreen: !1,
    webPreferences: {
      // تغییر مسیر برای هماهنگی با Vite در نسخه بیلد شده
      preload: A.join(T, "../electron/preload.js"),
      contextIsolation: !0,
      nodeIntegration: !1
    }
  }), v.on("closed", () => {
    console.log("[main] window closed"), v = null;
  });
  const r = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
  console.log("[main] devUrl=", r), I.isPackaged ? v.loadFile(A.join(T, "../dist/index.html")) : v.loadURL(r), v.webContents.on("did-finish-load", () => {
    console.log("[main] did-finish-load");
  });
}
I.on("second-instance", () => {
  console.log("[main] second-instance event"), v && (v.isMinimized() && v.restore(), v.focus());
});
o.on("app:close", () => {
  I.quit();
});
o.handle("export-database", async (r) => {
  try {
    const e = C(), { canceled: t, filePath: n } = await O.showSaveDialog({
      title: "ذخیره فایل بک‌آپ دیتابیس",
      // پیشنهاد یک اسم پیش‌فرض با تاریخ و ساعت
      defaultPath: `cafe-backup-${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.sqlite`,
      filters: [
        { name: "SQLite Database", extensions: ["sqlite", "db"] },
        { name: "All Files", extensions: ["*"] }
      ]
    });
    return t || !n ? { canceled: !0 } : (D.copyFileSync(e, n), { success: !0, filePath: n });
  } catch (e) {
    return console.error("Export Error:", e), { success: !1, error: e.message };
  }
});
o.handle("import-database", async (r) => {
  try {
    const e = G.getFocusedWindow(), { canceled: t, filePaths: n } = await O.showOpenDialog(e, {
      title: "انتخاب فایل بک‌آپ دیتابیس",
      properties: ["openFile"],
      filters: [
        { name: "SQLite Database", extensions: ["sqlite", "db"] },
        { name: "All Files", extensions: ["*"] }
      ]
    });
    if (t || n.length === 0)
      return { canceled: !0 };
    const s = n[0], a = C();
    return await (await c()).$disconnect(), D.copyFileSync(s, a), { success: !0 };
  } catch (e) {
    return console.error("Import Error:", e), { success: !1, error: e.message };
  }
});
o.handle("db:info", async () => {
  const e = await (await c()).product.count();
  return { ok: !0, dbPath: C(), productCount: e };
});
o.handle("categories:list", async () => (await c()).productCategory.findMany({
  where: {
    isActive: !0
  },
  orderBy: [
    { sortOrder: "asc" },
    { id: "asc" }
  ]
}));
o.handle("categories:create", async (r, e) => {
  const t = await c(), n = String(e?.name ?? "").trim();
  if (!n)
    throw new Error("نام دسته‌بندی الزامی است");
  return t.productCategory.create({
    data: {
      name: n,
      sortOrder: Number(e?.sortOrder ?? 0),
      isActive: !0
    }
  });
});
o.handle("categories:update", async (r, e, t) => {
  const n = await c(), s = String(t?.name ?? "").trim();
  if (!s)
    throw new Error("نام دسته‌بندی الزامی است");
  return n.productCategory.update({
    where: {
      id: Number(e)
    },
    data: {
      name: s,
      sortOrder: Number(t?.sortOrder ?? 0)
    }
  });
});
o.handle("categories:delete", async (r, e) => (await c()).productCategory.update({
  where: {
    id: Number(e)
  },
  data: {
    isActive: !1
  }
}));
o.handle("products:list", async () => (await c()).product.findMany({
  orderBy: {
    id: "desc"
  },
  include: {
    category: !0
  }
}));
o.handle("products:create", async (r, e) => (await c()).product.create({
  data: {
    name: String(e?.name ?? "").trim(),
    sku: e?.sku ? String(e.sku).trim() : null,
    price: Number(e?.price ?? 0),
    categoryId: e?.categoryId ? Number(e.categoryId) : null,
    image: e?.image || null
  },
  include: {
    category: !0
  }
}));
o.handle("products:delete", async (r, e) => (await c()).product.delete({
  where: {
    id: Number(e)
  }
}));
o.handle("products:getById", async (r, e) => (await c()).product.findUnique({
  where: {
    id: Number(e)
  },
  include: {
    category: !0
  }
}));
o.handle("products:update", async (r, e, t) => (await c()).product.update({
  where: {
    id: Number(e)
  },
  data: {
    name: String(t?.name ?? "").trim(),
    sku: t?.sku ? String(t.sku).trim() : null,
    price: Number(t?.price ?? 0),
    categoryId: t?.categoryId ? Number(t.categoryId) : null,
    image: t?.image || null
  },
  include: {
    category: !0
  }
}));
function h(r) {
  return { ok: !0, data: r };
}
function g(r, e = "خطای ناشناخته") {
  const t = String(r?.message || r || e), n = r?.code ? String(r.code) : void 0;
  return { ok: !1, error: t, code: n };
}
function k(r) {
  if (r == null) return null;
  try {
    return r.toString();
  } catch {
    return String(r);
  }
}
o.handle("inventory:list", async () => {
  try {
    const t = (await (await c()).inventoryItem.findMany({
      orderBy: { id: "desc" },
      include: {
        transactions: !0
      }
    })).map((n) => {
      let s = BigInt(0), a = BigInt(0);
      return n.transactions.forEach((u) => {
        u.type === "IN" ? (u.quantityCount && (s += BigInt(u.quantityCount)), u.quantityGrams && (a += BigInt(u.quantityGrams))) : u.type === "OUT" && (u.quantityCount && (s -= BigInt(u.quantityCount)), u.quantityGrams && (a -= BigInt(u.quantityGrams)));
      }), {
        id: n.id,
        name: n.name,
        unit: n.unit,
        quantityCount: k(s),
        quantityGrams: k(a),
        sellingPrice: n.sellingPrice || 0,
        minStock: n.minStock || 0,
        averageCost: n.averageCost || 0,
        // ارسال قیمت میانگین خرید دقیق به فرانت‌آند
        createdAt: n.createdAt
      };
    });
    return h(t);
  } catch (r) {
    return g(r, "خطا در خواندن لیست انبار");
  }
});
o.handle("inventory:create", async (r, e) => {
  try {
    const t = await c(), n = String(e?.name ?? "").trim(), s = e?.unit === "KG" ? "KG" : "COUNT", a = Number(e?.quantity ?? 0), u = Number(e?.minStock ?? 0), p = Number(e?.purchasePrice ?? 0);
    if (!n) return { ok: !1, error: "نام قلم الزامی است" };
    if (!Number.isFinite(a) || a < 0) return { ok: !1, error: "مقدار اولیه نمی‌تواند منفی باشد" };
    if (!Number.isFinite(p) || p < 0) return { ok: !1, error: "قیمت خرید نمی‌تواند منفی باشد" };
    const y = s === "COUNT" ? BigInt(Math.round(a)) : null, i = s === "KG" ? BigInt(Math.round(a * 1e3)) : null, l = await t.$transaction(async (b) => {
      const S = a > 0 ? p / a : 0, f = Math.round(S * 1.05), w = await b.inventoryItem.create({
        data: {
          name: n,
          unit: s,
          sellingPrice: f,
          minStock: u,
          averageCost: S
        }
      });
      return a > 0 && await b.inventoryTransaction.create({
        data: {
          inventoryItemId: w.id,
          type: "IN",
          quantityCount: y,
          quantityGrams: i,
          purchasePrice: p,
          // ثبت کل هزینه پرداخت شده فاکتور در لاگ
          description: "موجودی اولیه"
        }
      }), w;
    });
    return h({
      id: l.id,
      name: l.name,
      unit: l.unit,
      quantityCount: k(y || 0n),
      quantityGrams: k(i || 0n),
      sellingPrice: l.sellingPrice,
      minStock: l.minStock,
      averageCost: l.averageCost,
      createdAt: l.createdAt
    });
  } catch (t) {
    return g(t, "خطا در افزودن قلم");
  }
});
o.handle("inventory:update", async (r, e) => {
  try {
    const t = await c(), n = Number(e?.id), s = String(e?.name ?? "").trim(), a = e?.unit === "KG" ? "KG" : "COUNT", u = e?.minStock !== void 0, p = u ? Number(e.minStock) : void 0;
    if (!Number.isFinite(n)) return { ok: !1, error: "شناسه نامعتبر" };
    if (!s) return { ok: !1, error: "نام قلم الزامی است" };
    const y = { name: s, unit: a };
    u && (y.minStock = p);
    const i = await t.inventoryItem.update({
      where: { id: n },
      data: y
    });
    return h({
      id: i.id,
      name: i.name,
      unit: i.unit,
      sellingPrice: i.sellingPrice,
      minStock: i.minStock,
      averageCost: i.averageCost,
      createdAt: i.createdAt
    });
  } catch (t) {
    return g(t, "خطا در ویرایش قلم");
  }
});
o.handle("inventory:delete", async (r, e) => {
  try {
    const t = await c(), n = Number(e);
    return await t.inventoryTransaction.deleteMany({
      where: { inventoryItemId: n }
    }), await t.inventoryItem.delete({ where: { id: n } }), h(!0);
  } catch (t) {
    return t?.code === "P2025" ? { ok: !1, error: "این قلم قبلاً حذف شده یا وجود ندارد", code: "P2025" } : g(t, "خطا در حذف قلم");
  }
});
o.handle("inventory:getTransactions", async (r, e) => {
  try {
    const s = (await (await c()).inventoryTransaction.findMany({
      where: { inventoryItemId: Number(e) },
      orderBy: { id: "desc" }
    })).map((a) => ({
      id: a.id,
      type: a.type,
      quantityCount: k(a.quantityCount),
      quantityGrams: k(a.quantityGrams),
      purchasePrice: a.purchasePrice || 0,
      description: a.description,
      createdAt: a.createdAt
    }));
    return h(s);
  } catch (t) {
    return g(t, "خطا در دریافت تاریخچه کالا");
  }
});
o.handle("inventory:addTransaction", async (r, e) => {
  try {
    const t = await c(), n = Number(e.inventoryItemId), s = e.type === "OUT" ? "OUT" : "IN", a = Number(e.quantity || 0), u = Number(e.purchasePrice || 0), p = String(e.description || "").trim();
    if (!n) return { ok: !1, error: "کالا مشخص نشده است" };
    if (!Number.isFinite(a) || a <= 0) return { ok: !1, error: "مقدار باید بزرگ‌تر از صفر باشد" };
    if (s === "IN" && (!Number.isFinite(u) || u < 0))
      return { ok: !1, error: "قیمت خرید وارد شده معتبر نیست" };
    const y = await t.$transaction(async (i) => {
      const l = await i.inventoryItem.findUnique({
        where: { id: n },
        include: { transactions: !0 }
      });
      if (!l) throw new Error("کالا یافت نشد");
      let b = BigInt(0), S = BigInt(0);
      l.transactions.forEach((N) => {
        N.type === "IN" ? (N.quantityCount && (b += BigInt(N.quantityCount)), N.quantityGrams && (S += BigInt(N.quantityGrams))) : N.type === "OUT" && (N.quantityCount && (b -= BigInt(N.quantityCount)), N.quantityGrams && (S -= BigInt(N.quantityGrams)));
      });
      const f = l.unit === "KG" ? Number(S) / 1e3 : Number(b);
      let w = l.averageCost;
      if (s === "IN") {
        const N = f < 0 ? 0 : f, B = N * l.averageCost, d = u, m = N + a;
        w = m > 0 ? (B + d) / m : u / a;
      }
      const q = l.unit === "COUNT" ? BigInt(Math.round(a)) : null, P = l.unit === "KG" ? BigInt(Math.round(a * 1e3)) : null, _ = await i.inventoryTransaction.create({
        data: {
          inventoryItemId: n,
          type: s,
          quantityCount: q,
          quantityGrams: P,
          purchasePrice: s === "IN" ? u : null,
          description: p
        }
      }), E = Math.round(w * 1.05);
      return await i.inventoryItem.update({
        where: { id: n },
        data: {
          averageCost: w,
          sellingPrice: s === "IN" ? E : l.sellingPrice
        }
      }), _;
    });
    return h({
      id: y.id,
      type: y.type,
      quantityCount: k(y.quantityCount),
      quantityGrams: k(y.quantityGrams),
      purchasePrice: y.purchasePrice,
      description: y.description,
      createdAt: y.createdAt
    });
  } catch (t) {
    return g(t, t.message || "خطا در ثبت سند انبار");
  }
});
o.handle("recipe:getByProduct", async (r, e) => (await (await c()).productRecipe.findMany({
  where: { productId: Number(e) },
  include: { inventoryItem: !0 }
})).map((a) => {
  let u = Number(a.requiredAmount);
  return {
    id: a.id,
    productId: a.productId,
    inventoryItemId: a.inventoryItemId,
    requiredAmount: u,
    isOverhead: a.isOverhead,
    isOptional: a.isOptional,
    inventoryItem: {
      ...a.inventoryItem,
      sellingPrice: a.inventoryItem?.sellingPrice || 0
    }
  };
}));
o.handle("recipe:create", async (r, e) => {
  const t = await c(), n = await t.inventoryItem.findUnique({
    where: { id: Number(e.inventoryItemId) }
  });
  if (!n)
    return { error: "ماده اولیه یافت نشد" };
  let s = Number(e.requiredAmount);
  return n.unit, s = Number(e.requiredAmount), t.productRecipe.create({
    data: {
      productId: Number(e.productId),
      inventoryItemId: Number(e.inventoryItemId),
      requiredAmount: BigInt(Math.round(s)),
      isOverhead: e.isOverhead ?? !1,
      isOptional: e.isOptional ?? !1
    }
  });
});
o.handle("recipe:delete", async (r, e) => (await c()).productRecipe.delete({ where: { id: Number(e) } }));
o.handle("settings:get", async () => ({ ok: !0, cafeName: (await (await c()).appSettings.findFirst({ orderBy: { id: "asc" } }))?.cafeName ?? null }));
o.handle("settings:setCafeName", async (r, e) => {
  const t = await c(), n = String(e ?? "").trim(), s = await t.appSettings.findFirst({ orderBy: { id: "asc" } });
  return s ? await t.appSettings.update({
    where: { id: s.id },
    data: { cafeName: n || null }
  }) : await t.appSettings.create({ data: { cafeName: n || null } }), { ok: !0, cafeName: n || null };
});
o.handle("debts:list", async () => (await c()).debt.findMany({
  orderBy: { createdAt: "desc" }
}));
o.handle("debts:getById", async (r, e) => (await c()).debt.findUnique({
  where: { id: Number(e) }
}));
o.handle("debts:create", async (r, e) => (await c()).debt.create({
  data: {
    customerName: String(e.customerName).trim(),
    phone: e.phone ? String(e.phone).trim() : null,
    amount: Number(e.amount),
    paidAmount: 0,
    remainingAmount: Number(e.amount),
    description: e.description || null,
    items: e.items || null,
    status: "active"
  }
}));
o.handle("debts:partialPay", async (r, e, t, n) => {
  const s = await c(), a = await s.debt.findUnique({
    where: { id: Number(e) }
  });
  if (!a)
    return { error: "نسیه یافت نشد" };
  const u = a.paidAmount + Number(t), p = a.amount - u;
  let y = "partially_paid";
  return p <= 0 && (y = "paid"), await s.debt.update({
    where: { id: Number(e) },
    data: {
      paidAmount: u,
      remainingAmount: p,
      status: y
    }
  });
});
o.handle("debts:delete", async (r, e) => (await c()).debt.delete({ where: { id: Number(e) } }));
o.handle("staff:list", async () => (await c()).staff.findMany({ orderBy: { id: "desc" } }));
o.handle("staff:create", async (r, e) => (await c()).staff.create({
  data: {
    fullName: String(e.fullName).trim(),
    phone: e.phone || null,
    nationalId: e.nationalId || null,
    address: e.address || null
  }
}));
o.handle("staff:delete", async (r, e) => {
  const t = await c();
  return await t.activityLog.deleteMany({ where: { staffId: Number(e) } }), await t.workSession.deleteMany({ where: { staffId: Number(e) } }), t.staff.delete({ where: { id: Number(e) } });
});
o.handle("staff:chargeWallet", async (r, { staffId: e, amount: t }) => {
  try {
    const n = await c();
    if (!await n.staff.findUnique({ where: { id: Number(e) } })) return { ok: !1, error: "کارمند یافت نشد" };
    const a = await n.staff.update({
      where: { id: Number(e) },
      data: { walletBalance: { increment: Number(t) } }
    });
    return await n.activityLog.create({
      data: {
        staffId: Number(e),
        actionType: "سیستم",
        description: `کیف پول کارمند توسط مدیریت به مبلغ ${Number(t).toLocaleString()} تومان شارژ شد. موجودی جدید: ${a.walletBalance.toLocaleString()} تومان`
      }
    }), { ok: !0, staff: a };
  } catch {
    return { ok: !1, error: "خطا در شارژ کیف پول" };
  }
});
o.handle("staff:useWallet", async (r, { staffId: e, amount: t }) => {
  try {
    const n = await c(), s = await n.staff.findUnique({ where: { id: Number(e) } });
    return s ? s.walletBalance < t ? { ok: !1, error: "موجودی کیف پول شما کافی نیست" } : { ok: !0, balance: (await n.staff.update({
      where: { id: Number(e) },
      data: { walletBalance: { decrement: Number(t) } }
    })).walletBalance } : { ok: !1, error: "کارمند یافت نشد" };
  } catch {
    return { ok: !1, error: "خطا در پردازش کیف پول" };
  }
});
o.handle("session:start", async (r, e) => {
  try {
    const t = await c();
    if (await t.workSession.findFirst({ where: { status: "OPEN" } }))
      return { ok: !1, error: "یک شیفت فعال از قبل وجود دارد. ابتدا آن را ببندید." };
    const s = await t.staff.findUnique({ where: { id: Number(e) } });
    if (!s) return { ok: !1, error: "کارمند یافت نشد" };
    const a = s.walletBalance, u = await t.workSession.create({
      data: {
        staffId: Number(e),
        startCash: a,
        // 👈 مقداردهی خودکار
        status: "OPEN",
        startTime: /* @__PURE__ */ new Date()
      },
      include: { staff: !0 }
    });
    return await t.activityLog.create({
      data: {
        staffId: Number(e),
        actionType: "سیستم",
        description: `شروع شیفت کاری با موجودی کیف پول مصوب (${a.toLocaleString()} تومان)`
      }
    }), { ok: !0, session: u };
  } catch {
    return { ok: !1, error: "خطا در شروع شیفت" };
  }
});
o.handle("session:end", async (r, e) => {
  const t = await c(), n = await t.workSession.findUnique({ where: { id: Number(e) } });
  if (!n) return { ok: !1, error: "شیفت یافت نشد" };
  const s = /* @__PURE__ */ new Date(), a = s - new Date(n.startTime), u = parseFloat((a / (1e3 * 60 * 60)).toFixed(2)), p = await t.workSession.update({
    where: { id: Number(e) },
    data: {
      endTime: s,
      workHours: u,
      status: "CLOSED"
    }
  });
  return await t.activityLog.create({
    data: {
      staffId: n.staffId,
      actionType: "SYSTEM",
      description: `پایان شیفت. کارکرد: ${u} ساعت`
    }
  }), { ok: !0, closedSession: p };
});
o.handle("session:getActive", async () => (await c()).workSession.findFirst({
  where: { status: "OPEN" },
  include: { staff: !0 }
}));
o.handle("session:list", async () => (await c()).workSession.findMany({
  include: { staff: !0 },
  orderBy: { startTime: "desc" }
}));
o.handle("logs:list", async () => (await c()).activityLog.findMany({
  include: { staff: !0 },
  orderBy: { createdAt: "desc" },
  take: 200
  // نمایش 200 فعالیت اخیر
}));
o.handle("logs:add", async (r, e, t, n) => (await c()).activityLog.create({
  data: { staffId: Number(e), actionType: t, description: n }
}));
o.handle("login", async (r, e, t) => {
  const n = await c(), s = await n.user.findFirst({
    where: {
      username: String(e).trim(),
      isActive: !0
    }
  });
  if (!s)
    return { success: !1, error: "کاربر یافت نشد" };
  if (s.password !== t)
    return { success: !1, error: "رمز عبور اشتباه است" };
  const a = U(64).toString("hex");
  return {
    success: !0,
    token: (await n.session.create({
      data: {
        userId: s.id,
        token: a,
        isActive: !0,
        loginAt: /* @__PURE__ */ new Date()
      }
    })).token,
    user: {
      id: s.id,
      username: s.username,
      fullName: s.fullName,
      role: s.role
    }
  };
});
o.handle("validateToken", async (r, e) => {
  const t = await c(), n = await t.session.findFirst({
    where: {
      token: e,
      isActive: !0,
      logoutAt: null
    },
    include: { user: !0 }
  });
  if (!n)
    return { valid: !1 };
  const s = /* @__PURE__ */ new Date(), a = new Date(n.loginAt);
  return (s - a) / (1e3 * 60 * 60) > 24 ? (await t.session.update({
    where: { id: n.id },
    data: { isActive: !1 }
  }), { valid: !1 }) : {
    valid: !0,
    user: {
      id: n.user.id,
      fullName: n.user.fullName,
      role: n.user.role
    }
  };
});
o.handle("logout", async (r, e) => (await (await c()).session.updateMany({
  where: { token: e, isActive: !0 },
  data: { isActive: !1, logoutAt: /* @__PURE__ */ new Date() }
}), { success: !0 }));
o.handle("getOnlineStatus", async (r, e) => ({ isOnline: await (await c()).session.count({
  where: {
    userId: Number(e),
    isActive: !0,
    logoutAt: null
  }
}) > 0 }));
o.handle("checkAdminExists", async () => ({ exists: !!await (await c()).user.findFirst({
  where: { role: "admin", isActive: !0 }
}) }));
o.handle("createAdmin", async (r, e) => {
  const t = await c();
  if (await t.user.findFirst({
    where: { role: "admin" }
  }))
    return { success: !1, error: "ادمین قبلاً ایجاد شده است" };
  if (await t.user.findUnique({
    where: { username: String(e.username).trim() }
  }))
    return { success: !1, error: "این نام کاربری قبلاً ثبت شده است" };
  const a = await t.user.create({
    data: {
      username: String(e.username).trim(),
      password: String(e.password),
      fullName: String(e.fullName).trim(),
      role: "admin",
      isActive: !0
    }
  }), u = U(64).toString("hex");
  return {
    success: !0,
    token: (await t.session.create({
      data: {
        userId: a.id,
        token: u,
        isActive: !0,
        loginAt: /* @__PURE__ */ new Date()
      }
    })).token,
    user: {
      id: a.id,
      username: a.username,
      fullName: a.fullName,
      role: a.role
    }
  };
});
o.handle("getSalesReports", async (r, e) => {
  const t = await c(), n = new Date(e.startDate);
  n.setHours(0, 0, 0, 0);
  const s = new Date(e.endDate);
  s.setHours(23, 59, 59, 999);
  const a = await t.sale.findMany({
    where: {
      createdAt: { gte: n, lte: s }
    },
    include: { saleItems: !0 }
  }), u = a.reduce((d, m) => d + m.totalAmount, 0), p = a.length, y = p > 0 ? u / p : 0, i = 0, l = u - i, b = /* @__PURE__ */ new Map();
  a.forEach((d) => {
    const m = d.createdAt.toISOString().split("T")[0];
    b.set(m, (b.get(m) || 0) + d.totalAmount);
  });
  const S = Array.from(b.entries()).map(([d, m]) => ({ date: d, amount: m })).sort((d, m) => d.date.localeCompare(m.date)), f = /* @__PURE__ */ new Map();
  a.forEach((d) => {
    d.saleItems.forEach((m) => {
      const x = f.get(m.name);
      x ? (x.quantity += m.quantity, x.totalAmount += m.total) : f.set(m.name, {
        name: m.name,
        quantity: m.quantity,
        totalAmount: m.total
      });
    });
  });
  const w = Array.from(f.values()).sort((d, m) => m.quantity - d.quantity).slice(0, 10), q = w[0] || { name: "", quantity: 0, totalAmount: 0 }, P = /* @__PURE__ */ new Map();
  a.forEach((d) => {
    const m = d.shiftName || "شیفت نامشخص";
    P.set(m, (P.get(m) || 0) + d.totalAmount);
  });
  const _ = Array.from(P.entries()).map(([d, m]) => ({ name: d, amount: m })).sort((d, m) => m.amount - d.amount), E = _[0] || { name: "", amount: 0 }, N = {
    cash: a.filter((d) => d.paymentMethod === "cash").reduce((d, m) => d + m.totalAmount, 0),
    card: a.filter((d) => d.paymentMethod === "card").reduce((d, m) => d + m.totalAmount, 0),
    cart: a.filter((d) => d.paymentMethod === "cart").reduce((d, m) => d + m.totalAmount, 0),
    debt: a.filter((d) => d.paymentMethod === "debt").reduce((d, m) => d + m.totalAmount, 0)
  }, B = a.map((d) => ({
    id: d.id,
    invoiceNumber: d.invoiceNumber,
    date: d.createdAt,
    totalAmount: d.totalAmount,
    paymentMethod: d.paymentMethod,
    customerName: d.customerName,
    itemsCount: d.saleItems.length
  }));
  return {
    success: !0,
    stats: {
      totalSales: u,
      totalOrders: p,
      averageOrderValue: Math.round(y),
      totalProfit: Math.round(l),
      totalCost: i,
      mostSoldProduct: {
        name: q.name,
        quantity: q.quantity,
        totalAmount: q.totalAmount
      },
      bestShift: E,
      paymentBreakdown: N
    },
    dailySales: S,
    topProducts: w,
    shiftSales: _,
    invoices: B
  };
});
o.handle("createSale", async (r, e) => {
  console.log("[createSale] received data:", JSON.stringify(e, null, 2));
  try {
    const t = await c(), n = `INV-${Date.now()}-${Math.floor(Math.random() * 1e3)}`;
    console.log("[createSale] invoiceNumber:", n);
    const s = await t.sale.create({
      data: {
        invoiceNumber: n,
        totalAmount: e.totalAmount,
        paymentMethod: e.paymentMethod,
        customerName: e.customerName || null,
        shiftName: e.shiftName || null,
        items: JSON.stringify(e.items),
        cashierName: e.cashierName || null
      }
    });
    console.log("[createSale] sale created:", s.id);
    for (const a of e.items)
      await t.saleItem.create({
        data: {
          saleId: s.id,
          productId: a.type === "product" ? Number(a.id) : null,
          name: a.name,
          quantity: a.quantity,
          price: a.price,
          total: a.total,
          type: a.type
        }
      });
    return console.log("[createSale] sale items created successfully"), { success: !0, sale: s };
  } catch (t) {
    return console.error("[createSale] error:", t), { success: !1, error: t.message };
  }
});
o.handle("customers:list", async () => (await c()).customer.findMany({
  orderBy: { id: "desc" },
  include: { debts: !0, purchases: !0 }
}));
o.handle("customers:getById", async (r, e) => (await c()).customer.findUnique({
  where: { id: Number(e) },
  include: { debts: !0, purchases: { orderBy: { createdAt: "desc" } } }
}));
o.handle("customers:create", async (r, e) => (await c()).customer.create({
  data: {
    fullName: String(e.fullName).trim(),
    phone: String(e.phone).trim(),
    email: e.email || null,
    address: e.address || null,
    birthDate: e.birthDate ? new Date(e.birthDate) : null,
    note: e.note || null
  }
}));
o.handle("customers:update", async (r, e, t) => (await c()).customer.update({
  where: { id: Number(e) },
  data: {
    fullName: String(t.fullName).trim(),
    phone: String(t.phone).trim(),
    email: t.email || null,
    address: t.address || null,
    birthDate: t.birthDate ? new Date(t.birthDate) : null,
    note: t.note || null
  }
}));
o.handle("customers:delete", async (r, e) => {
  const t = await c();
  return await t.customerPurchase.deleteMany({ where: { customerId: Number(e) } }), t.customer.delete({ where: { id: Number(e) } });
});
o.handle("expenses:list", async (r, e) => {
  try {
    const t = await c();
    let n, s;
    if (e?.startDate && e?.endDate) {
      const i = new Date(e.startDate);
      i.setHours(0, 0, 0, 0);
      const l = new Date(e.endDate);
      l.setHours(23, 59, 59, 999), n = { gte: i, lte: l }, s = { gte: i, lte: l };
    }
    const a = await t.expense.findMany({
      where: n ? { date: n } : {}
    }), u = await t.pettyCash.findMany({
      where: n ? { type: "EXPENSE", date: n } : { type: "EXPENSE" }
    }), p = await t.inventoryTransaction.findMany({
      where: s ? { type: "IN", createdAt: s } : { type: "IN" },
      include: { inventoryItem: !0 }
    }), y = [
      ...a.map((i) => ({
        id: `exp_${i.id}`,
        realId: i.id,
        source: "DIRECT",
        amount: i.amount,
        category: i.category,
        description: i.description,
        date: i.date || i.createdAt
      })),
      ...u.map((i) => ({
        id: `petty_${i.id}`,
        realId: i.id,
        source: "PETTY_CASH",
        amount: i.amount,
        category: i.category || "متفرقه",
        description: i.description,
        date: i.date || i.createdAt
      })),
      ...p.map((i) => ({
        id: `inv_${i.id}`,
        realId: i.id,
        source: "INVENTORY",
        amount: i.purchasePrice || 0,
        category: "تامین مواد اولیه",
        description: `فاکتور خرید: ${i.inventoryItem?.name || "کالا"} - ${i.description || ""}`,
        date: i.createdAt
      }))
    ];
    return y.sort((i, l) => new Date(l.date) - new Date(i.date)), h(y);
  } catch (t) {
    return g(t, "خطا در خواندن لیست تجمیعی هزینه‌ها");
  }
});
o.handle("expenses:create", async (r, e) => {
  try {
    const t = await c(), n = Number(e?.amount ?? 0), s = String(e?.category ?? "").trim(), a = String(e?.description ?? "").trim(), u = e?.date ? new Date(e.date) : /* @__PURE__ */ new Date();
    if (n <= 0) return { ok: !1, error: "مبلغ هزینه باید بزرگ‌تر از صفر باشد" };
    if (!s) return { ok: !1, error: "دسته‌بندی الزامی است" };
    const p = await t.expense.create({
      data: { amount: n, category: s, description: a || null, date: u }
    });
    return h(p);
  } catch (t) {
    return g(t, "خطا در ثبت هزینه جدید");
  }
});
o.handle("expenses:delete", async (r, e) => {
  try {
    return await (await c()).expense.delete({ where: { id: Number(e) } }), h(!0);
  } catch (t) {
    return g(t, "خطا در حذف هزینه");
  }
});
o.handle("incomes:list", async (r, e) => {
  try {
    const t = await c(), n = {};
    e?.startDate && e?.endDate && (n.date = {
      gte: new Date(e.startDate),
      lte: new Date(e.endDate)
    });
    const s = await t.income.findMany({
      where: n,
      orderBy: { date: "desc" }
    });
    return h(s);
  } catch (t) {
    return g(t, "خطا در خواندن لیست درآمدها");
  }
});
o.handle("incomes:create", async (r, e) => {
  try {
    const t = await c(), n = Number(e?.amount ?? 0), s = String(e?.category ?? "").trim(), a = String(e?.description ?? "").trim(), u = e?.date ? new Date(e.date) : /* @__PURE__ */ new Date();
    if (n <= 0) return { ok: !1, error: "مبلغ نامعتبر" };
    if (!s) return { ok: !1, error: "دسته‌بندی الزامی است" };
    const p = await t.income.create({
      data: { amount: n, category: s, description: a || null, date: u }
    });
    return h(p);
  } catch (t) {
    return g(t, "خطا در ثبت درآمد");
  }
});
o.handle("incomes:delete", async (r, e) => {
  try {
    return await (await c()).income.delete({ where: { id: Number(e) } }), h(!0);
  } catch (t) {
    return g(t, "خطا در حذف درآمد");
  }
});
o.handle("incomes:getReport", async (r, e) => {
  try {
    const t = await c(), n = {}, s = {};
    if (e?.startDate && e?.endDate) {
      const i = new Date(e.startDate);
      i.setHours(0, 0, 0, 0);
      const l = new Date(e.endDate);
      l.setHours(23, 59, 59, 999), n.date = { gte: i, lte: l }, s.createdAt = { gte: i, lte: l };
    }
    const u = (await t.income.findMany({ where: n })).reduce((i, l) => i + l.amount, 0), y = (await t.sale.findMany({ where: s })).reduce((i, l) => i + l.totalAmount, 0);
    return h({
      totalManual: u,
      totalSales: y,
      totalIncomes: u + y
    });
  } catch (t) {
    return g(t, "خطا در محاسبه گزارش درآمد");
  }
});
o.handle("pettyCash:list", async (r, e) => {
  try {
    const t = await c(), n = {};
    e?.startDate && e?.endDate && (n.date = {
      gte: new Date(e.startDate),
      lte: new Date(e.endDate)
    });
    const s = await t.pettyCash.findMany({
      where: n,
      orderBy: { date: "desc" }
    }), a = await t.pettyCash.findMany(), u = a.filter((i) => i.type === "CHARGE").reduce((i, l) => i + l.amount, 0), p = a.filter((i) => i.type === "EXPENSE").reduce((i, l) => i + l.amount, 0), y = u - p;
    return h({ rows: s, currentBalance: y, totalCharged: u, totalSpent: p });
  } catch (t) {
    return g(t, "خطا در خواندن لیست تنخواه");
  }
});
o.handle("pettyCash:create", async (r, e) => {
  try {
    const t = await c(), n = Number(e?.amount ?? 0), s = e?.type === "CHARGE" ? "CHARGE" : "EXPENSE", a = e?.category || null, u = String(e?.description ?? "").trim(), p = e?.date ? new Date(e.date) : /* @__PURE__ */ new Date();
    if (n <= 0) return { ok: !1, error: "مبلغ باید بیشتر از صفر باشد" };
    const y = await t.pettyCash.create({
      data: { type: s, amount: n, category: a, description: u, date: p }
    });
    return h(y);
  } catch (t) {
    return g(t, "خطا در ثبت رکورد تنخواه");
  }
});
o.handle("pettyCash:delete", async (r, e) => {
  try {
    return await (await c()).pettyCash.delete({ where: { id: Number(e) } }), h(!0);
  } catch (t) {
    return g(t, "خطا در حذف رکورد تنخواه");
  }
});
o.handle("expenses:getReport", async (r, e) => {
  try {
    const t = await c(), n = {}, s = { type: "IN" }, a = { type: "EXPENSE" };
    if (e?.startDate && e?.endDate) {
      const f = new Date(e.startDate);
      f.setHours(0, 0, 0, 0);
      const w = new Date(e.endDate);
      w.setHours(23, 59, 59, 999), n.date = { gte: f, lte: w }, s.createdAt = { gte: f, lte: w }, a.date = { gte: f, lte: w };
    }
    const u = await t.expense.findMany({ where: n }), p = u.reduce((f, w) => f + w.amount, 0), y = await t.pettyCash.findMany({ where: a }), i = y.reduce((f, w) => f + w.amount, 0), b = (await t.inventoryTransaction.findMany({ where: s })).reduce((f, w) => f + Number(w.purchasePrice || 0), 0), S = p + i;
    return h({
      totalOperational: S,
      // تنخواه به صورت خودکار اینجا جمع شد
      totalInventoryPurchases: b,
      totalExpenses: S + b,
      operationalExpenses: u,
      pettyCashExpenses: y
    });
  } catch (t) {
    return g(t, "خطا در محاسبه گزارش هزینه‌ها");
  }
});
I.whenReady().then(() => {
  console.log("[main] app.whenReady"), V();
});
I.on("window-all-closed", () => {
  console.log("[main] window-all-closed"), process.platform !== "darwin" && I.quit();
});
