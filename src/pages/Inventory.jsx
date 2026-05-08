// src/pages/Inventory.jsx

import { useEffect, useMemo, useState } from "react"

const emptyRow = () => ({ name: "", unit: "COUNT", quantity: "", sellingPrice: "" })

const toNumber = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function formatQty(item) {
  if (item.unit === "KG") {
    const grams = Number(item.quantityGrams || 0)
    return `${grams.toLocaleString()} گرم`
  }
  return `${Number(item.quantityCount || 0).toLocaleString()} عدد`
}

function formatPrice(item) {
  const price = Number(item.sellingPrice || 0)
  if (price === 0) return "—"
  return `${price.toLocaleString()} تومان`
}

function unitLabel(unit) {
  return unit === "KG" ? "کیلوگرم" : "تعداد"
}

function UnitBadge({ unit }) {
  return (
    <span
      className={[
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs border",
        unit === "KG"
          ? "bg-emerald-500/10 text-emerald-200 border-emerald-500/20"
          : "bg-sky-500/10 text-sky-200 border-sky-500/20",
      ].join(" ")}
    >
      {unitLabel(unit)}
    </span>
  )
}

export default function Inventory() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [errMsg, setErrMsg] = useState("")

  // add/edit modal
  const [isOpen, setIsOpen] = useState(false)
  const [mode, setMode] = useState("add") // add | edit
  const [editId, setEditId] = useState(null)

  const [rows, setRows] = useState([emptyRow()])
  const [editRow, setEditRow] = useState(emptyRow())

  // delete confirm modal
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const title = useMemo(
    () => (mode === "edit" ? "ویرایش قلم" : "افزودن اقلام"),
    [mode]
  )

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

    const grams = toNumber(item.quantityGrams)
    const count = toNumber(item.quantityCount)

    setEditRow({
      name: item.name,
      unit: item.unit,
      quantity: item.unit === "KG" ? String(grams / 1000) : String(count),
      sellingPrice: String(item.sellingPrice || 0),
    })

    setIsOpen(true)
  }

  function close() {
    setIsOpen(false)
    setEditId(null)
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

  function isValid(r) {
    return String(r.name || "").trim() !== "" && toNumber(r.quantity) > 0
  }

  async function submitAdd() {
    const valid = rows.filter(isValid)
    if (valid.length === 0) {
      setErrMsg("حداقل یک قلم معتبر وارد کن.")
      return
    }

    setLoading(true)
    try {
      for (const r of valid) {
        const res = await window.api.inventoryCreate({
          name: String(r.name || "").trim(),
          unit: r.unit,
          quantity: toNumber(r.quantity),
          sellingPrice: toNumber(r.sellingPrice),
        })
        if (!res?.ok) {
          setErrMsg(res?.error || "خطا در افزودن")
          return
        }
      }
      close()
      await load()
    } finally {
      setLoading(false)
    }
  }

  async function submitEdit() {
    if (!editId) return

    if (!isValid(editRow)) {
      setErrMsg("اطلاعات وارد شده معتبر نیست.")
      return
    }

    setLoading(true)
    try {
      const res = await window.api.inventoryUpdate({
        id: editId,
        name: String(editRow.name || "").trim(),
        unit: editRow.unit,
        quantity: toNumber(editRow.quantity),
        sellingPrice: toNumber(editRow.sellingPrice),
      })

      if (!res?.ok) {
        setErrMsg(res?.error || "خطا در ویرایش")
        return
      }

      close()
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
    <div className="p-6">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-white">انبار</h1>
          <div className="text-sm text-zinc-400 mt-1">مدیریت اقلام مصرفی و مواد اولیه</div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={load}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 text-sm"
          >
            رفرش
          </button>

          <button
            onClick={openAdd}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm shadow-lg shadow-blue-600/20"
          >
            + افزودن قلم
          </button>
        </div>
      </div>

      {errMsg && (
        <div className="mb-4 rounded-2xl border border-red-500/25 bg-red-500/10 p-3 text-sm text-red-200">
          {errMsg}
        </div>
      )}

      {/* TABLE CARD */}
      <div className="rounded-3xl border border-white/10 bg-zinc-950/60 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="text-sm text-zinc-300">
            {loading ? "در حال بارگذاری..." : `${items.length} قلم`}
          </div>
          <div className="text-xs text-zinc-500">آخرین بروزرسانی: {new Date().toLocaleTimeString("fa-IR")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/5 text-zinc-300">
              <tr>
                <th className="p-4 text-right font-semibold">نام</th>
                <th className="p-4 text-right font-semibold">واحد</th>
                <th className="p-4 text-right font-semibold">موجودی</th>
                <th className="p-4 text-right font-semibold">قیمت فروش</th>
                <th className="p-4 text-center font-semibold">عملیات</th>
              </tr>
            </thead>

            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-white/10 hover:bg-white/[0.03]">
                  <td className="p-4 text-zinc-100">{item.name}</td>
                  <td className="p-4">
                    <UnitBadge unit={item.unit} />
                  </td>
                  <td className="p-4 text-zinc-200">{formatQty(item)}</td>
                  <td className="p-4 text-emerald-400 font-medium">{formatPrice(item)}</td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => openEdit(item)}
                        className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-yellow-200 text-xs"
                      >
                        ویرایش
                      </button>

                      <button
                        onClick={() => askDelete(item)}
                        className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-red-200 text-xs"
                      >
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-zinc-400">
                    هنوز قلمی ثبت نشده. از «افزودن قلم» شروع کن 🙂
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD/EDIT MODAL */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-[26px] border border-white/10 bg-zinc-950 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
              <div>
                <div className="text-xl font-extrabold text-white">{title}</div>
                <div className="mt-1 text-xs text-zinc-400">
                  {mode === "edit"
                    ? "اطلاعات قلم را ویرایش کن و ذخیره بزن"
                    : "چند قلم اضافه کن؛ آخرش ثبت همه را بزن"}
                </div>
              </div>

              <button
                onClick={close}
                className="rounded-2xl bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10"
              >
                بستن
              </button>
            </div>

            {/* Body */}
            <div className="max-h-[70vh] overflow-auto px-6 py-5">
              {mode === "edit" ? (
                <ItemFormCard
                  index={0}
                  row={editRow}
                  onChange={(patch) => setEditRow((prev) => ({ ...prev, ...patch }))}
                  removable={false}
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
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-white/10 px-6 py-4">
              {mode === "add" ? (
                <button
                  onClick={addRow}
                  className="rounded-2xl bg-white/5 px-4 py-2 text-sm text-blue-200 hover:bg-white/10"
                >
                  + افزودن قلم جدید
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  onClick={close}
                  className="rounded-2xl bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10"
                >
                  انصراف
                </button>

                <button
                  disabled={loading}
                  onClick={mode === "edit" ? submitEdit : submitAdd}
                  className="rounded-2xl bg-green-600 px-5 py-2 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-60"
                >
                  {mode === "edit" ? "ذخیره تغییرات" : "ثبت همه"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-white/10">
              <div className="text-lg font-extrabold text-white">حذف قلم</div>
              <div className="text-xs text-zinc-400 mt-1">
                مطمئنی می‌خوای این قلم رو حذف کنی؟
              </div>
            </div>

            <div className="px-6 py-5">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="text-sm text-zinc-300">قلم انتخاب‌شده</div>
                <div className="mt-1 text-base font-bold text-white">
                  {deleteTarget?.name || "-"}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  onClick={() => {
                    setConfirmOpen(false)
                    setDeleteTarget(null)
                  }}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 text-sm"
                >
                  انصراف
                </button>

                <button
                  disabled={loading}
                  onClick={confirmDelete}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm disabled:opacity-60"
                >
                  بله، حذف کن
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SegmentedUnit({ value, onChange }) {
  return (
    <div className="inline-flex rounded-2xl border border-white/10 bg-white/5 p-1">
      <button
        type="button"
        onClick={() => onChange("COUNT")}
        className={[
          "px-3 py-2 rounded-xl text-xs transition",
          value === "COUNT" ? "bg-white/10 text-white" : "text-zinc-300 hover:bg-white/5",
        ].join(" ")}
      >
        تعداد
      </button>

      <button
        type="button"
        onClick={() => onChange("KG")}
        className={[
          "px-3 py-2 rounded-xl text-xs transition",
          value === "KG" ? "bg-white/10 text-white" : "text-zinc-300 hover:bg-white/5",
        ].join(" ")}
      >
        کیلوگرم
      </button>
    </div>
  )
}

function ItemFormCard({ index, row, onChange, removable, onRemove }) {
  const unit = row.unit === "KG" ? "KG" : "COUNT"

  const nameOk = String(row.name || "").trim().length > 0
  const q = Number(row.quantity)
  const qtyOk = Number.isFinite(q) && q > 0

  const qtyHint = unit === "KG" ? "مثلاً 2.50" : "مثلاً 200"
  const step = unit === "KG" ? "0.01" : "1"

  return (
    <div className="rounded-[22px] border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent p-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="text-sm font-bold text-white">قلم {index + 1}</div>

        {removable && (
          <button
            onClick={onRemove}
            className="rounded-xl bg-white/5 px-3 py-1.5 text-xs text-red-200 hover:bg-white/10"
          >
            حذف ردیف
          </button>
        )}
      </div>

      {/* ROW: name + quantity + price */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_200px_180px]">
        {/* Name */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs text-zinc-400">نام قلم</label>
            {!nameOk && <span className="text-[11px] text-red-300">الزامی</span>}
          </div>

          <input
            value={row.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="مثلاً: قهوه / شیر / لیوان"
            className={[
              "mt-1 w-full rounded-2xl px-4 py-3 bg-black/30 border outline-none transition",
              nameOk ? "border-white/10 focus:border-white/20" : "border-red-500/40 focus:border-red-500/60",
            ].join(" ")}
          />
        </div>

        {/* Quantity */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs text-zinc-400">مقدار اولیه</label>
            {!qtyOk && <span className="text-[11px] text-red-300">بزرگ‌تر از صفر</span>}
          </div>

          <div className="relative mt-1">
            <input
              type="number"
              step={step}
              value={row.quantity}
              onChange={(e) => onChange({ quantity: e.target.value })}
              placeholder={qtyHint}
              className={[
                "w-full rounded-2xl bg-black/30 border outline-none transition",
                "px-4 py-3",
                qtyOk ? "border-white/10 focus:border-white/20" : "border-red-500/40 focus:border-red-500/60",
              ].join(" ")}
            />
          </div>

          <div className="mt-1 text-[11px] text-zinc-500">
            {unit === "KG" ? "ورودی بر حسب کیلوگرم" : "ورودی بر حسب تعداد"}
          </div>
        </div>

        {/* Selling Price */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs text-zinc-400">قیمت فروش (تومان)</label>
          </div>

          <input
            type="number"
            step="100"
            value={row.sellingPrice}
            onChange={(e) => onChange({ sellingPrice: e.target.value })}
            placeholder="مثلاً 5000"
            className="mt-1 w-full rounded-2xl px-4 py-3 bg-black/30 border border-white/10 outline-none focus:border-white/20"
          />
          
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              onClick={() => onChange({ unit: "COUNT" })}
              className={[
                "text-[10px] px-2 py-0.5 rounded transition",
                unit === "COUNT" ? "bg-blue-600/50 text-white" : "bg-white/5 text-zinc-400 hover:bg-white/10",
              ].join(" ")}
            >
              تعداد
            </button>
            <button
              type="button"
              onClick={() => onChange({ unit: "KG" })}
              className={[
                "text-[10px] px-2 py-0.5 rounded transition",
                unit === "KG" ? "bg-blue-600/50 text-white" : "bg-white/5 text-zinc-400 hover:bg-white/10",
              ].join(" ")}
            >
              کیلوگرم
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}