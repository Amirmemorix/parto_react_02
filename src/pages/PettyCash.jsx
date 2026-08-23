// src/pages/PettyCash.jsx

import { useEffect, useState } from "react"
import Swal from "sweetalert2"
import { IoAddCircleOutline, IoRemoveCircleOutline } from "react-icons/io5"

const CATEGORIES = [
  "مواد مصرفی بهداشتی",
  "خرید خرد آشپزخانه",
  "کرایه و حمل و نقل",
  "پذیرایی و انعام",
  "تعمیرات جزئی",
  "متفرقه"
]

const FILTERS = [
  { value: "this_month", label: "۳۰ روز اخیر" },
  { value: "last_6_months", label: "۶ ماه اخیر" },
  { value: "this_year", label: "یکسال اخیر" },
  { value: "all", label: "تمام زمان‌ها" },
  { value: "custom", label: "بازه سفارشی" }
]

function formatMoney(amount) {
  return `${Number(amount || 0).toLocaleString("fa-IR")} تومان`
}

function formatDate(dateString) {
  if (!dateString) return "—"
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(new Date(dateString))
}

export default function PettyCash() {
  const [records, setRecords] = useState([])
  const [report, setReport] = useState({ currentBalance: 0, totalCharged: 0, totalSpent: 0 })
  const [loading, setLoading] = useState(false)
  
  // Filters
  const [timeFilter, setTimeFilter] = useState("this_month")
  const [customStart, setCustomStart] = useState("")
  const [customEnd, setCustomEnd] = useState("")

  // Modals
  const [isOpen, setIsOpen] = useState(false)
  const [modalType, setModalType] = useState("CHARGE") // "CHARGE" یا "EXPENSE"
  const [formData, setFormData] = useState({ amount: "", category: "متفرقه", description: "", date: "" })

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  function getFilterDates() {
    if (timeFilter === "all") return {}
    if (timeFilter === "custom") return { startDate: customStart, endDate: customEnd }

    const end = new Date()
    const start = new Date()

    if (timeFilter === "this_month") start.setDate(start.getDate() - 30)
    if (timeFilter === "last_6_months") start.setMonth(start.getMonth() - 6)
    if (timeFilter === "this_year") start.setFullYear(start.getFullYear() - 1)

    return {
      startDate: start.toISOString(),
      endDate: end.toISOString()
    }
  }

  async function loadData() {
    const dates = getFilterDates()
    if (timeFilter === "custom" && (!dates.startDate || !dates.endDate)) return

    setLoading(true)
    try {
      const res = await window.api.pettyCashList(dates)
      if (res?.ok) {
        setRecords(res.data.rows || [])
        setReport({
          currentBalance: res.data.currentBalance || 0,
          totalCharged: res.data.totalCharged || 0,
          totalSpent: res.data.totalSpent || 0
        })
      }
    } catch (e) {
      Swal.fire({ icon: "error", title: "خطای ارتباط با سرور", background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [timeFilter])

  function openModal(type) {
    setModalType(type)
    setFormData({ 
      amount: "", 
      category: type === "EXPENSE" ? "متفرقه" : "", 
      description: type === "CHARGE" ? "شارژ تنخواه توسط مدیریت" : "", 
      date: new Date().toISOString().split('T')[0] 
    })
    setIsOpen(true)
  }

  async function submitForm() {
    const amountNum = Number(formData.amount)
    if (!amountNum || amountNum <= 0) {
      Swal.fire({ icon: "error", title: "مبلغ نامعتبر است", background: '#18181b', color: '#fff' })
      return
    }

    if (modalType === "EXPENSE" && amountNum > report.currentBalance) {
      Swal.fire({ icon: "warning", title: "موجودی تنخواه کافی نیست!", text: `موجودی فعلی شما ${formatMoney(report.currentBalance)} است.`, background: '#18181b', color: '#fff' })
      return
    }

    setLoading(true)
    try {
      const res = await window.api.pettyCashCreate({
        type: modalType,
        amount: amountNum,
        category: modalType === "EXPENSE" ? formData.category : null,
        description: formData.description,
        date: formData.date
      })

      if (!res?.ok) throw new Error(res?.error)

      setIsOpen(false)
      loadData()
      Swal.fire({ icon: "success", title: modalType === "CHARGE" ? "تنخواه شارژ شد" : "هزینه ثبت شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
    } catch (e) {
      Swal.fire({ icon: "error", title: e.message || "خطا در ثبت", background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget?.id) return
    setLoading(true)
    try {
      await window.api.pettyCashDelete(deleteTarget.id)
      setConfirmOpen(false)
      loadData()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto">
      {/* HEADER & FILTERS */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">تنخواه‌گردان</h1>
          <div className="text-sm text-zinc-400 mt-2">مدیریت موجودی درون‌صندوقی و هزینه‌های خرد</div>
        </div>

        <div className="flex flex-wrap items-center gap-3 bg-zinc-900/50 p-2 rounded-2xl border border-white/10">
          {FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setTimeFilter(f.value)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                timeFilter === f.value 
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20" 
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              {f.label}
            </button>
          ))}

          {timeFilter === "custom" && (
            <div className="flex items-center gap-2 px-2">
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="bg-black/50 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-white outline-none" />
              <span className="text-zinc-500">تا</span>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="bg-black/50 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-white outline-none" />
              <button onClick={loadData} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm">اعمال</button>
            </div>
          )}
        </div>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-6 flex flex-col justify-center relative overflow-hidden">
          <div className="text-sm font-medium text-emerald-200/70 mb-1 z-10">کل مبالغ شارژ شده (ورودی)</div>
          <div className="text-2xl font-bold text-emerald-400 font-mono z-10">{formatMoney(report.totalCharged)}</div>
          <IoAddCircleOutline className="absolute -left-4 -bottom-4 text-[100px] text-emerald-500/10 z-0" />
        </div>
        
        <div className="rounded-3xl border border-rose-500/20 bg-rose-500/5 p-6 flex flex-col justify-center relative overflow-hidden">
          <div className="text-sm font-medium text-rose-200/70 mb-1 z-10">کل هزینه‌های خرد (خروجی)</div>
          <div className="text-2xl font-bold text-rose-400 font-mono z-10">{formatMoney(report.totalSpent)}</div>
          <IoRemoveCircleOutline className="absolute -left-4 -bottom-4 text-[100px] text-rose-500/10 z-0" />
        </div>

        <div className={`rounded-3xl border p-6 flex flex-col justify-center shadow-2xl ${report.currentBalance > 0 ? 'border-blue-500/30 bg-blue-500/10' : 'border-red-500/30 bg-red-500/10'}`}>
          <div className="text-sm font-medium text-zinc-300 mb-1">موجودی فعلی صندوق تنخواه</div>
          <div className={`text-4xl font-black font-mono tracking-tight ${report.currentBalance > 0 ? 'text-blue-400' : 'text-red-400'}`}>
            {formatMoney(report.currentBalance)}
          </div>
        </div>
      </div>

      {/* ACTION BUTTONS */}
      <div className="flex gap-4 mb-6">
        <button onClick={() => openModal("CHARGE")} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-lg shadow-emerald-900/20 transition-all">
          <IoAddCircleOutline size={22} />
          شارژ کردن تنخواه
        </button>
        <button onClick={() => openModal("EXPENSE")} disabled={report.currentBalance <= 0} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-lg shadow-rose-900/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
          <IoRemoveCircleOutline size={22} />
          ثبت فاکتور هزینه
        </button>
      </div>

      {/* TABLE */}
      <div className="rounded-3xl border border-white/10 bg-zinc-900/50 overflow-hidden">
        <div className="px-6 py-5 border-b border-white/5 bg-white/[0.02] flex justify-between items-center">
          <div className="font-medium text-zinc-200">{loading ? "در حال دریافت..." : `تاریخچه تراکنش‌های تنخواه (${records.length} رکورد)`}</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-zinc-950/50 text-zinc-400">
              <tr>
                <th className="p-5">تاریخ تراکنش</th>
                <th className="p-5">نوع / دسته‌بندی</th>
                <th className="p-5">توضیحات</th>
                <th className="p-5">مبلغ (تومان)</th>
                <th className="p-5 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {records.map((rec) => (
                <tr key={rec.id} className="hover:bg-white/[0.02]">
                  <td className="p-5 text-zinc-300 font-mono text-xs">{formatDate(rec.date)}</td>
                  <td className="p-5">
                    {rec.type === "CHARGE" ? (
                      <span className="bg-emerald-500/10 text-emerald-400 px-2.5 py-1 rounded-lg border border-emerald-500/20 text-xs font-bold">شارژ نقدی</span>
                    ) : (
                      <span className="bg-white/5 px-2.5 py-1 rounded-lg border border-white/10 text-xs text-zinc-300">{rec.category}</span>
                    )}
                  </td>
                  <td className="p-5 text-zinc-400">{rec.description || "—"}</td>
                  <td className={`p-5 font-bold font-mono tracking-tight ${rec.type === "CHARGE" ? "text-emerald-400" : "text-rose-400"}`}>
                    {rec.type === "CHARGE" ? "+" : "-"}{formatMoney(rec.amount)}
                  </td>
                  <td className="p-5 text-center">
                    <button onClick={() => { setDeleteTarget(rec); setConfirmOpen(true) }} className="text-red-400 hover:bg-red-500/10 px-3 py-1.5 rounded-lg text-xs transition-colors">حذف رکورد</button>
                  </td>
                </tr>
              ))}
              {records.length === 0 && !loading && (
                <tr><td colSpan={5} className="p-16 text-center text-zinc-500">در این بازه زمانی هیچ تراکنشی ثبت نشده است.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD MODAL */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className={`w-full max-w-md rounded-[32px] border p-8 shadow-2xl ${modalType === "CHARGE" ? "border-emerald-500/30 bg-zinc-950" : "border-rose-500/30 bg-zinc-950"}`}>
            <h2 className="text-xl font-bold text-white mb-6">
              {modalType === "CHARGE" ? "شارژ کردن صندوق تنخواه" : "ثبت هزینه از تنخواه"}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-2">مبلغ (تومان) *</label>
                <input type="number" value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} className={`w-full bg-white/5 border rounded-2xl px-4 py-3 font-bold font-mono outline-none ${modalType === "CHARGE" ? "text-emerald-400 border-emerald-500/20 focus:border-emerald-500/50" : "text-rose-400 border-rose-500/20 focus:border-rose-500/50"}`} autoFocus />
              </div>
              
              {modalType === "EXPENSE" && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-2">دسته‌بندی هزینه *</label>
                  <select value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none cursor-pointer">
                    {CATEGORIES.map(c => <option key={c} value={c} className="bg-zinc-900">{c}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs text-zinc-400 mb-2">تاریخ</label>
                <input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none" />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-2">توضیحات</label>
                <textarea rows={2} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none" placeholder={modalType === "CHARGE" ? "مثلاً بابت شارژ هفتگی" : "شرح فاکتور خرید"} />
              </div>
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={() => setIsOpen(false)} className="flex-1 py-3 rounded-2xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={submitForm} disabled={loading} className={`flex-1 py-3 rounded-2xl font-bold text-white ${modalType === "CHARGE" ? "bg-emerald-600" : "bg-rose-600"}`}>
                تایید و ثبت
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-zinc-950 border border-white/10 p-6 rounded-[32px] w-full max-w-sm text-center">
            <h3 className="text-lg font-bold text-white mb-2">حذف رکورد</h3>
            <p className="text-sm text-zinc-400 mb-6">با حذف این تراکنش، موجودی تنخواه تغییر خواهد کرد. مطمئن هستید؟</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmOpen(false)} className="flex-1 py-3 rounded-2xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={confirmDelete} className="flex-1 py-3 rounded-2xl bg-red-600 text-white">حذف قطعی</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}