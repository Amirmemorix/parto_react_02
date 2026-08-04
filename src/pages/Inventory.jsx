// src/pages/Inventory.jsx

import { useEffect, useMemo, useState } from "react"

// حذف فیلد دستی sellingPrice از مقادیر اولیه فرم ساخت
const emptyRow = () => ({ name: "", unit: "COUNT", quantity: "", minStock: "", purchasePrice: "" })

const toNumber = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function formatQty(item) {
  if (item.unit === "KG") {
    const grams = Number(item.quantityGrams || 0)
    return `${(grams / 1000).toLocaleString("fa-IR", { minimumFractionDigits: 0, maximumFractionDigits: 3 })} کیلوگرم`
  }
  return `${Number(item.quantityCount || 0).toLocaleString("fa-IR")} عدد`
}

function formatPrice(item) {
  const price = Number(item.sellingPrice || 0)
  if (price === 0) return "—"
  return `${price.toLocaleString("fa-IR")} تومان`
}

// 👈 تابع اصلاح‌شده: محاسبه ارزش کل موجودی فعلی در انبار
function formatTotalCost(item) {
  let currentQty = 0;
  if (item.unit === "KG") {
    currentQty = Number(item.quantityGrams || 0) / 1000;
  } else {
    currentQty = Number(item.quantityCount || 0);
  }
  
  // ضرب مقدار موجودی در میانگین قیمت هر واحد
  const totalCost = Math.round(currentQty * Number(item.averageCost || 0));
  if (totalCost === 0) return "—";
  return `${totalCost.toLocaleString("fa-IR")} تومان`;
}

function isLowStock(item) {
  const min = Number(item.minStock || 0)
  if (item.unit === "KG") {
    const current = Number(item.quantityGrams || 0) / 1000
    return current <= min
  }
  const current = Number(item.quantityCount || 0)
  return current <= min
}

function UnitBadge({ unit }) {
  return (
    <span
      className={[
        "inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-medium border",
        unit === "KG"
          ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
          : "bg-sky-500/10 text-sky-300 border-sky-500/20",
      ].join(" ")}
    >
      {unit === "KG" ? "کیلوگرم" : "تعداد"}
    </span>
  )
}

export default function Inventory() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [errMsg, setErrMsg] = useState("")

  const [isOpen, setIsOpen] = useState(false)
  const [mode, setMode] = useState("add") 
  const [editId, setEditId] = useState(null)

  const [rows, setRows] = useState([emptyRow()])
  const [editRow, setEditRow] = useState({ name: "", unit: "COUNT", minStock: "" })

  const [txOpen, setTxOpen] = useState(false)
  const [txTarget, setTxTarget] = useState(null)
  const [txForm, setTxForm] = useState({ type: "IN", quantity: "", purchasePrice: "", description: "" })

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const title = useMemo(
    () => (mode === "edit" ? "ویرایش مشخصات کالا" : "تعریف اقلام جدید در سیستم"),
    [mode]
  )

  const lowStockCount = useMemo(() => items.filter(isLowStock).length, [items])

  async function load() {
    setLoading(true)
    try {
      const res = await window.api.inventoryList()
      if (!res?.ok) {
        setErrMsg(res?.error || "خطا در دریافت لیست")
        return
      }
      setErrMsg("")
      setItems(res.data || [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function openAdd() {
    setErrMsg("")
    setMode("add")
    setRows([emptyRow()])
    setIsOpen(true)
  }

  function openEdit(item) {
    setErrMsg("")
    setMode("edit")
    setEditId(item.id)

    setEditRow({
      name: item.name,
      unit: item.unit,
      minStock: String(item.minStock || 0)
    })

    setIsOpen(true)
  }

  function openTx(item) {
    setErrMsg("")
    setTxTarget(item)
    setTxForm({ type: "IN", quantity: "", purchasePrice: "", description: "" })
    setTxOpen(true)
  }

  function closeAll() {
    setIsOpen(false)
    setTxOpen(false)
    setEditId(null)
    setTxTarget(null)
  }

  function setRow(i, patch) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()])
  }

  function removeRow(i) {
    setRows((prev) => prev.filter((_, idx) => idx !== i))
  }

  function isValid(r, isEdit = false) {
    const nameOk = String(r.name || "").trim() !== ""
    const minStockOk = toNumber(r.minStock) >= 0
    if (isEdit) return nameOk && minStockOk
    
    const purchasePriceOk = toNumber(r.purchasePrice) >= 0
    return nameOk && minStockOk && purchasePriceOk && toNumber(r.quantity) >= 0
  }

  async function submitAdd() {
    const valid = rows.filter((r) => isValid(r, false))
    if (valid.length === 0) {
      setErrMsg("حداقل یک قلم معتبر با اطلاعات کامل وارد کنید.")
      return
    }

    setLoading(true)
    try {
      for (const r of valid) {
        const res = await window.api.inventoryCreate({
          name: String(r.name || "").trim(),
          unit: r.unit,
          quantity: toNumber(r.quantity),
          minStock: toNumber(r.minStock),
          purchasePrice: toNumber(r.purchasePrice),
          sellingPrice: 0,
        })
        if (!res?.ok) {
          setErrMsg(res?.error || "خطا در افزودن کالا")
          return
        }
      }
      closeAll()
      await load()
    } finally {
      setLoading(false)
    }
  }

  async function submitEdit() {
    if (!editId) return

    if (!isValid(editRow, true)) {
      setErrMsg("اطلاعات وارد شده معتبر نیست.")
      return
    }

    setLoading(true)
    try {
      const res = await window.api.inventoryUpdate({
        id: editId,
        name: String(editRow.name || "").trim(),
        unit: editRow.unit,
        minStock: toNumber(editRow.minStock)
      })

      if (!res?.ok) {
        setErrMsg(res?.error || "خطا در ویرایش اطلاعات")
        return
      }

      closeAll()
      await load()
    } finally {
      setLoading(false)
    }
  }

  async function submitTx() {
    if (!txTarget?.id) return
    if (toNumber(txForm.quantity) <= 0) {
      setErrMsg("مقدار باید بزرگ‌تر از صفر باشد.")
      return
    }
    if (txForm.type === "IN" && toNumber(txForm.purchasePrice) <= 0) {
      setErrMsg("برای ورود کالا، وارد کردن قیمت خرید الزامی است.")
      return
    }

    setLoading(true)
    try {
      const res = await window.api.inventoryAddTransaction({
        inventoryItemId: txTarget.id,
        type: txForm.type,
        quantity: toNumber(txForm.quantity),
        purchasePrice: txForm.type === "IN" ? toNumber(txForm.purchasePrice) : undefined,
        description: String(txForm.description || "").trim(),
      })

      if (!res?.ok) {
        setErrMsg(res?.error || "خطا در ثبت تراکنش")
        return
      }

      closeAll()
      await load()
    } finally {
      setLoading(false)
    }
  }

  function askDelete(item) {
    setErrMsg("")
    setDeleteTarget({ id: item.id, name: item.name })
    setConfirmOpen(true)
  }

  async function confirmDelete() {
    if (!deleteTarget?.id) return
    setLoading(true)
    try {
      const res = await window.api.inventoryDelete(deleteTarget.id)
      if (!res?.ok) {
        setErrMsg(res?.error || "خطا در حذف")
        return
      }
      setConfirmOpen(false)
      setDeleteTarget(null)
      await load()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            موجودی انبار
            {lowStockCount > 0 && (
              <span className="text-sm font-bold bg-red-500 text-white px-3 py-1 rounded-full animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.5)]">
                {lowStockCount} قلم نیاز به شارژ
              </span>
            )}
          </h1>
          <div className="text-sm text-zinc-400 mt-2">مدیریت اقلام مصرفی، ارزش‌گذاری میانگین متحرک و قیمت‌گذاری خودکار هوشمند</div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={load}
            className="px-4 py-2.5 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 text-zinc-200 text-sm font-medium transition-all active:scale-95"
          >
            ↻ بروزرسانی
          </button>

          <button
            onClick={openAdd}
            className="px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-600/20 transition-all active:scale-95"
          >
            + تعریف کالا جدید
          </button>
        </div>
      </div>

      {errMsg && (
        <div className="mb-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm font-medium text-red-200 flex items-center gap-3">
          <span className="text-xl">⚠️</span> {errMsg}
        </div>
      )}

      {/* TABLE CARD */}
      <div className="rounded-3xl border border-white/10 bg-zinc-900/50 backdrop-blur-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <div className="font-medium text-zinc-200">
            {loading ? "در حال همگام‌سازی..." : `لیست اقلام انبار (${items.length})`}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-zinc-950/50 text-zinc-400 font-medium">
              <tr>
                <th className="p-5">نام کالا</th>
                <th className="p-5">واحد شمارش</th>
                <th className="p-5">نقطه سفارش</th>
                <th className="p-5">موجودی لحظه‌ای</th>
                {/* 👈 تغییر عناوین جدول */}
                <th className="p-5">ارزش کل موجودی (خرید)</th>
                <th className="p-5">ارزش فروش / واحد (با ۵٪ سود)</th>
                <th className="p-5 text-center">عملیات مدیریت</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/5">
              {items.map((item) => {
                const isLow = isLowStock(item);
                return (
                  <tr 
                    key={item.id} 
                    className={`transition-colors group ${isLow ? "bg-red-500/[0.03] hover:bg-red-500/[0.06]" : "hover:bg-white/[0.02]"}`}
                  >
                    <td className="p-5 font-bold text-zinc-100">{item.name}</td>
                    <td className="p-5">
                      <UnitBadge unit={item.unit} />
                    </td>
                    <td className="p-5 font-mono text-zinc-400 text-xs">
                      زیر {item.minStock || 0} {item.unit === "KG" ? "کیلو" : "عدد"}
                    </td>
                    <td className={`p-5 font-mono text-base tracking-tight flex items-center gap-2 ${isLow ? 'text-red-400 font-bold' : 'text-zinc-200'}`}>
                      {formatQty(item)}
                      {isLow && (
                        <span className="inline-flex items-center rounded-lg bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400 border border-red-500/20">
                          نیاز به شارژ ⚠️
                        </span>
                      )}
                    </td>
                    {/* 👈 فراخوانی تابع جدید */}
                    <td className="p-5 font-mono text-yellow-500/90 font-medium">
                      {formatTotalCost(item)}
                    </td>
                    <td className="p-5 text-emerald-400 font-bold tracking-tight">
                      {formatPrice(item)}
                    </td>
                    <td className="p-5">
                      <div className="flex items-center justify-center gap-2 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => openTx(item)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-xs font-bold transition-colors border border-indigo-500/20"
                        >
                          ± تغییر موجودی
                        </button>

                        <button
                          onClick={() => openEdit(item)}
                          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-medium transition-colors border border-white/5"
                        >
                          ویرایش
                        </button>

                        <button
                          onClick={() => askDelete(item)}
                          className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-medium transition-colors border border-red-500/20"
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {items.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="p-16 text-center text-zinc-500">
                    <div className="text-4xl mb-3">📦</div>
                    <div className="text-base font-medium text-zinc-300">انبار خالی است</div>
                    <div className="mt-1">برای شروع روی «تعریف کالا جدید» کلیک کنید.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD/EDIT MODAL */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="w-full max-w-5xl overflow-hidden rounded-[32px] border border-white/10 bg-zinc-950 shadow-[0_0_100px_rgba(0,0,0,0.8)] my-8">
            <div className="flex items-center justify-between border-b border-white/10 px-8 py-6 bg-white/[0.02]">
              <div>
                <div className="text-2xl font-extrabold text-white">{title}</div>
                <div className="mt-1.5 text-sm text-zinc-400">
                  {mode === "edit"
                    ? "ویرایش اطلاعات پایه‌ای کالا و تنظیمات هشدار (موجودی و قیمت فقط از بخش تراکنش تغییر می‌کند)"
                    : "اطلاعات کالا، موجودی اولیه و قیمت خرید کل را وارد کنید تا قیمت فروش خودکار تنظیم شود"}
                </div>
              </div>
              <button
                onClick={closeAll}
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto px-8 py-6">
              {mode === "edit" ? (
                <ItemFormCard
                  index={0}
                  row={editRow}
                  onChange={(patch) => setEditRow((prev) => ({ ...prev, ...patch }))}
                  removable={false}
                  isEdit={true}
                />
              ) : (
                <div className="space-y-4">
                  {rows.map((r, i) => (
                    <ItemFormCard
                      key={i}
                      index={i}
                      row={r}
                      onChange={(patch) => setRow(i, patch)}
                      removable={rows.length > 1}
                      onRemove={() => removeRow(i)}
                      isEdit={false}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 bg-zinc-900/50 px-8 py-5">
              {mode === "add" ? (
                <button
                  onClick={addRow}
                  className="rounded-2xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-medium text-blue-300 hover:bg-white/10 transition-colors"
                >
                  + افزودن ردیف جدید
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-3">
                <button
                  onClick={closeAll}
                  className="rounded-2xl px-5 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5 transition-colors"
                >
                  انصراف
                </button>
                <button
                  disabled={loading}
                  onClick={mode === "edit" ? submitEdit : submitAdd}
                  className="rounded-2xl bg-white text-black px-8 py-2.5 text-sm font-bold hover:bg-zinc-200 transition-colors disabled:opacity-50"
                >
                  {mode === "edit" ? "ذخیره تغییرات" : "ثبت سیستم کل"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TRANSACTION MODAL (ثبت سند انبار) */}
      {txOpen && txTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md overflow-hidden rounded-[32px] border border-white/10 bg-zinc-950 shadow-2xl">
            <div className="px-8 py-6 border-b border-white/10 bg-white/[0.02] flex justify-between items-start">
              <div>
                <div className="text-xl font-extrabold text-white">ثبت تراکنش انبار</div>
                <div className="mt-1 text-sm text-zinc-400">کالا: <span className="text-white font-bold">{txTarget.name}</span></div>
              </div>
              <div className="text-left">
                <div className="text-[10px] text-zinc-500 mb-0.5">موجودی فعلی</div>
                <div className={`text-sm font-mono px-2 py-1 rounded-lg border ${isLowStock(txTarget) ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-white/5 text-zinc-200 border-white/5'}`}>
                  {formatQty(txTarget)}
                </div>
              </div>
            </div>

            <div className="px-8 py-6 space-y-6">
              {/* Type Toggle */}
              <div className="flex p-1 bg-black/50 rounded-2xl border border-white/5">
                <button
                  onClick={() => setTxForm(p => ({ ...p, type: "IN" }))}
                  className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all ${
                    txForm.type === "IN" 
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.1)]" 
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  + ورود به انبار
                </button>
                <button
                  onClick={() => setTxForm(p => ({ ...p, type: "OUT" }))}
                  className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all ${
                    txForm.type === "OUT" 
                      ? "bg-orange-500/20 text-orange-400 border border-orange-500/30 shadow-[0_0_20px_rgba(249,115,22,0.1)]" 
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  - خروج از انبار
                </button>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-2">
                  مقدار ({txTarget.unit === "KG" ? "کیلوگرم" : "تعداد"})
                </label>
                <input
                  type="number"
                  step={txTarget.unit === "KG" ? "0.001" : "1"}
                  value={txForm.quantity}
                  onChange={(e) => setTxForm(p => ({ ...p, quantity: e.target.value }))}
                  placeholder={txTarget.unit === "KG" ? "مثلاً 1.5" : "مثلاً 10"}
                  className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-white outline-none focus:border-white/30 focus:bg-white/10 transition-all font-mono"
                  autoFocus
                />
              </div>

              {/* Purchase Price */}
              {txForm.type === "IN" && (
                <div className="animate-in slide-in-from-top-2">
                  <label className="block text-xs font-medium text-zinc-400 mb-2">
                    قیمت کل خرید جدید (تومان)
                  </label>
                  <input
                    type="number"
                    step="1000"
                    value={txForm.purchasePrice}
                    onChange={(e) => setTxForm(p => ({ ...p, purchasePrice: e.target.value }))}
                    placeholder="مبلغ پرداختی کل فاکتور"
                    className="w-full rounded-2xl bg-yellow-500/5 border border-yellow-500/20 px-4 py-3.5 text-white outline-none focus:border-yellow-500/40 focus:bg-yellow-500/10 transition-all font-mono"
                  />
                  <div className="text-[10px] text-zinc-400 mt-1.5 mr-1">
                    💡 سیستم با این عدد، میانگین قیمت واحد را پیدا کرده و ارزش موجودی و فروش را آپدیت می‌کند.
                  </div>
                </div>
              )}

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-2">توضیحات / بابت (اختیاری)</label>
                <input
                  type="text"
                  value={txForm.description}
                  onChange={(e) => setTxForm(p => ({ ...p, description: e.target.value }))}
                  placeholder={txForm.type === "IN" ? "مثلاً: شارژ مجدد / خرید فاکتور ۱۲" : "مثلاً: مصرف سالن / ضایعات بارگیری"}
                  className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-white outline-none focus:border-white/30 focus:bg-white/10 transition-all text-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 px-8 py-5 border-t border-white/10 bg-zinc-900/50">
              <button
                onClick={closeAll}
                className="flex-1 rounded-2xl px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-white/5 transition-colors border border-transparent hover:border-white/10"
              >
                انصراف
              </button>
              <button
                disabled={loading || !txForm.quantity || Number(txForm.quantity) <= 0 || (txForm.type === "IN" && (!txForm.purchasePrice || Number(txForm.purchasePrice) <= 0))}
                onClick={submitTx}
                className={`flex-1 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-lg transition-all disabled:opacity-50 ${
                  txForm.type === "IN" 
                    ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/50" 
                    : "bg-orange-600 hover:bg-orange-500 shadow-orange-900/50"
                }`}
              >
                ثبت سند
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in zoom-in-95 duration-200">
          <div className="w-full max-w-sm rounded-[32px] border border-white/10 bg-zinc-950 shadow-2xl p-6 text-center">
            <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-4 border border-red-500/20">
              🗑️
            </div>
            <h3 className="text-xl font-bold text-white mb-2">حذف کالا</h3>
            <p className="text-sm text-zinc-400 mb-6">
              آیا از حذف «<strong className="text-white">{deleteTarget?.name}</strong>» اطمینان دارید؟ تمام تاریخچه تراکنش‌های این کالا نیز پاک خواهد شد.
            </p>
            
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmOpen(false)}
                className="flex-1 rounded-2xl bg-white/5 py-3 text-sm font-medium text-zinc-300 hover:bg-white/10 transition-colors"
              >
                انصراف
              </button>
              <button
                disabled={loading}
                onClick={confirmDelete}
                className="flex-1 rounded-2xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-500 transition-colors shadow-lg shadow-red-900/50"
              >
                بله، حذف شود
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ItemFormCard({ index, row, onChange, removable, onRemove, isEdit }) {
  const unit = row.unit === "KG" ? "KG" : "COUNT"
  const nameOk = String(row.name || "").trim().length > 0
  
  const min = Number(row.minStock)
  const minStockOk = Number.isFinite(min) && min >= 0

  const q = Number(row.quantity)
  const qtyOk = Number.isFinite(q) && q >= 0

  const pCost = Number(row.purchasePrice)
  const pCostOk = Number.isFinite(pCost) && pCost >= 0

  const step = unit === "KG" ? "0.01" : "1"

  return (
    <div className="rounded-[24px] border border-white/5 bg-white/[0.02] p-5 relative overflow-hidden group">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white">
            {index + 1}
          </div>
          <div className="text-sm font-bold text-white">مشخصات فنی کالا</div>
        </div>

        {removable && (
          <button
            onClick={onRemove}
            className="rounded-xl bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20 transition-colors border border-red-500/20"
          >
            حذف ردیف
          </button>
        )}
      </div>

      <div className={`grid grid-cols-1 gap-4 ${isEdit ? "md:grid-cols-[1fr_180px_160px]" : "sm:grid-cols-2 lg:grid-cols-[1fr_140px_140px_160px_160px]"}`}>
        {/* Name */}
        <div className={!isEdit ? "sm:col-span-2 lg:col-span-1" : ""}>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">نام قلم <span className="text-red-500">*</span></label>
          <input
            value={row.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="مثلاً: دانه قهوه عربیکا"
            className={`w-full rounded-2xl px-4 py-3 bg-black/40 border outline-none transition-all text-sm ${
              nameOk ? "border-white/10 focus:border-white/30 focus:bg-black/60" : "border-red-500/40 focus:border-red-500/60"
            }`}
          />
        </div>

        {/* Quantity (Hidden in Edit Mode) */}
        {!isEdit && (
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">موجودی اولیه</label>
            <input
              type="number"
              step={step}
              value={row.quantity}
              onChange={(e) => onChange({ quantity: e.target.value })}
              placeholder={unit === "KG" ? "مثلاً 10" : "مثلاً 24"}
              className={`w-full rounded-2xl px-4 py-3 bg-black/40 border outline-none transition-all text-sm font-mono ${
                qtyOk ? "border-white/10 focus:border-white/30 focus:bg-black/60" : "border-red-500/40 focus:border-red-500/60"
              }`}
            />
          </div>
        )}

        {/* Min Stock (Reorder Point) */}
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5 flex items-center gap-1">
            نقطه سفارش (حداقل)
          </label>
          <input
            type="number"
            step={step}
            value={row.minStock}
            onChange={(e) => onChange({ minStock: e.target.value })}
            placeholder={unit === "KG" ? "مثلاً 2" : "مثلاً 5"}
            className={`w-full rounded-2xl px-4 py-3 bg-black/40 border outline-none transition-all text-sm font-mono ${
              minStockOk ? "border-white/10 focus:border-white/30 focus:bg-black/60" : "border-red-500/40 focus:border-red-500/60"
            }`}
          />
        </div>

        {/* Purchase Price (Hidden in Edit Mode) */}
        {!isEdit && (
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5 flex items-center gap-1">
              قیمت کل خرید (تومان)
            </label>
            <input
              type="number"
              step="1000"
              value={row.purchasePrice}
              onChange={(e) => onChange({ purchasePrice: e.target.value })}
              placeholder="ارزش ریالی فاکتور"
              className={`w-full rounded-2xl px-4 py-3 bg-black/40 border outline-none transition-all text-sm font-mono ${
                pCostOk ? "border-white/10 focus:border-white/30 focus:bg-black/60" : "border-red-500/40 focus:border-red-500/60"
              }`}
            />
          </div>
        )}

        {/* Unit Selector & Price Info Card */}
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">واحد و ساختار کالا</label>
          <div className="flex bg-black/40 border border-white/10 rounded-2xl p-1 focus-within:border-white/30 transition-all h-[46px] items-center justify-between">
            <span className="text-[11px] text-zinc-500 mr-2 select-none">
              {!isEdit ? "سود خودکار: ۵٪" : "واحد کالا"}
            </span>
            <div className="flex bg-white/5 rounded-xl p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onChange({ unit: "COUNT" })}
                className={`text-[10px] px-3 py-1.5 font-medium rounded-lg transition-colors ${
                  unit === "COUNT" ? "bg-white text-black shadow-sm" : "text-zinc-400 hover:text-white"
                }`}
              >
                عدد
              </button>
              <button
                type="button"
                onClick={() => onChange({ unit: "KG" })}
                className={`text-[10px] px-3 py-1.5 font-medium rounded-lg transition-colors ${
                  unit === "KG" ? "bg-white text-black shadow-sm" : "text-zinc-400 hover:text-white"
                }`}
              >
                کیلو
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}