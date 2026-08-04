// src/pages/Expenses.jsx

import { useEffect, useState } from "react"
import Swal from "sweetalert2"

const CATEGORIES = [
  "اجاره ملک",
  "قبض برق",
  "قبض آب",
  "قبض گاز",
  "تلفن و اینترنت",
  "تعمیرات و نگهداری",
  "خرید تجهیزات مصرفی",
  "مالیات و عوارض",
  "حقوق و دستمزد",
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
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(dateString))
}

export default function Expenses() {
  const [expenses, setExpenses] = useState([])
  const [report, setReport] = useState({ totalOperational: 0, totalInventoryPurchases: 0, totalExpenses: 0 })
  const [loading, setLoading] = useState(false)
  
  // Filters
  const [timeFilter, setTimeFilter] = useState("this_month")
  const [customStart, setCustomStart] = useState("")
  const [customEnd, setCustomEnd] = useState("")

  // Modal
  const [isOpen, setIsOpen] = useState(false)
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
      const [listRes, reportRes] = await Promise.all([
        window.api.expensesList(dates),
        window.api.expensesGetReport(dates)
      ])

      if (listRes?.ok) setExpenses(listRes.data || [])
      if (reportRes?.ok) setReport(reportRes.data)
    } catch (e) {
      Swal.fire({ icon: "error", title: "خطای ارتباط با سرور", background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [timeFilter])

  function openAdd() {
    setFormData({ 
      amount: "", 
      category: "متفرقه", 
      description: "", 
      date: new Date().toISOString().split('T')[0] 
    })
    setIsOpen(true)
  }

  async function submitExpense() {
    const amountNum = Number(formData.amount)
    if (!amountNum || amountNum <= 0) {
      Swal.fire({ icon: "error", title: "مبلغ نامعتبر است", background: '#18181b', color: '#fff' })
      return
    }

    setLoading(true)
    try {
      const res = await window.api.expensesCreate({
        amount: amountNum,
        category: formData.category,
        description: formData.description,
        date: formData.date
      })

      if (!res?.ok) throw new Error(res?.error)

      setIsOpen(false)
      loadData()
      Swal.fire({ icon: "success", title: "هزینه ثبت شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
    } catch (e) {
      Swal.fire({ icon: "error", title: e.message || "خطا در ثبت", background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget?.realId) return
    setLoading(true)
    try {
      await window.api.expensesDelete(deleteTarget.realId)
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
          <h1 className="text-3xl font-extrabold text-white tracking-tight">دفتر کل هزینه‌ها</h1>
          <div className="text-sm text-zinc-400 mt-2">رهگیری یکپارچه خروجی‌های صندوق، تنخواه و انبار</div>
        </div>

        <div className="flex flex-wrap items-center gap-3 bg-zinc-900/50 p-2 rounded-2xl border border-white/10">
          {FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setTimeFilter(f.value)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                timeFilter === f.value 
                  ? "bg-rose-600 text-white shadow-lg shadow-rose-900/20" 
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              {f.label}
            </button>
          ))}

          {timeFilter === "custom" && (
            <div className="flex items-center gap-2 px-2">
              <input 
                type="date" 
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="bg-black/50 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-white outline-none"
              />
              <span className="text-zinc-500">تا</span>
              <input 
                type="date" 
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="bg-black/50 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-white outline-none"
              />
              <button onClick={loadData} className="bg-rose-600 text-white px-3 py-1.5 rounded-lg text-sm">اعمال</button>
            </div>
          )}
          
          <div className="w-px h-8 bg-white/10 mx-2 hidden sm:block"></div>
          
          <button onClick={openAdd} className="px-5 py-2 rounded-xl bg-white text-black font-bold hover:bg-zinc-200 transition-all shadow-lg">
            + ثبت هزینه جدید
          </button>
        </div>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="rounded-3xl border border-white/5 bg-zinc-900/50 p-6 flex flex-col justify-center">
          <div className="text-sm font-medium text-zinc-400 mb-1">خریدهای انبار (مواد اولیه)</div>
          <div className="text-2xl font-bold text-zinc-200 font-mono">{formatMoney(report.totalInventoryPurchases)}</div>
        </div>
        <div className="rounded-3xl border border-white/5 bg-zinc-900/50 p-6 flex flex-col justify-center">
          <div className="text-sm font-medium text-zinc-400 mb-1">هزینه‌های جاری (مستقیم + تنخواه)</div>
          <div className="text-2xl font-bold text-orange-400 font-mono">{formatMoney(report.totalOperational)}</div>
        </div>
        <div className="rounded-3xl border border-rose-500/20 bg-rose-500/5 p-6 flex flex-col justify-center shadow-[0_0_30px_rgba(225,29,72,0.05)]">
          <div className="text-sm font-medium text-rose-300 mb-1">کل سرمایه خارج شده</div>
          <div className="text-3xl font-black text-rose-500 font-mono tracking-tight">{formatMoney(report.totalExpenses)}</div>
        </div>
      </div>

      {/* TABLE */}
      <div className="rounded-3xl border border-white/10 bg-zinc-900/50 overflow-hidden shadow-2xl">
        <div className="px-6 py-5 border-b border-white/5 bg-white/[0.02] flex justify-between items-center">
          <div className="font-medium text-zinc-200">{loading ? "در حال دریافت..." : `لیست جامع هزینه‌ها (${expenses.length} رکورد)`}</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-zinc-950/50 text-zinc-400 font-medium">
              <tr>
                <th className="p-5 w-48">تاریخ تراکنش</th>
                <th className="p-5 w-56">دسته‌بندی و منبع</th>
                <th className="p-5">شرح فاکتور / توضیحات</th>
                <th className="p-5 w-48">مبلغ خروجی</th>
                <th className="p-5 w-32 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {expenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-white/[0.02] transition-colors group">
                  <td className="p-5 text-zinc-400 text-xs font-mono">{formatDate(exp.date)}</td>
                  
                  <td className="p-5">
                    <div className="flex flex-col items-start gap-1.5">
                      <span className="text-zinc-200 font-bold">{exp.category}</span>
                      
                      {/* بج‌های منبع هزینه */}
                      {exp.source === 'DIRECT' && <span className="bg-rose-500/10 text-rose-400 px-2 py-0.5 rounded text-[10px] border border-rose-500/20">ثبت مستقیم</span>}
                      {exp.source === 'PETTY_CASH' && <span className="bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded text-[10px] border border-blue-500/20">پرداخت از تنخواه</span>}
                      {exp.source === 'INVENTORY' && <span className="bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded text-[10px] border border-emerald-500/20">سند ورود به انبار</span>}
                    </div>
                  </td>

                  <td className="p-5 text-zinc-300">
                    <div className="max-w-md line-clamp-2">{exp.description || "—"}</div>
                  </td>
                  
                  <td className="p-5 font-bold text-rose-400 font-mono tracking-tight">
                    {formatMoney(exp.amount)}
                  </td>
                  
                  <td className="p-5 text-center">
                    {exp.source === 'DIRECT' ? (
                      <button onClick={() => { setDeleteTarget(exp); setConfirmOpen(true) }} className="text-red-400 hover:bg-red-500/20 bg-red-500/5 border border-transparent hover:border-red-500/20 px-3 py-1.5 rounded-xl text-xs font-medium transition-all opacity-50 group-hover:opacity-100">
                        حذف
                      </button>
                    ) : (
                      <span className="text-[10px] text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity">
                        ویرایش از طریق {exp.source === 'INVENTORY' ? 'انبار' : 'تنخواه'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {expenses.length === 0 && !loading && (
                <tr><td colSpan={5} className="p-16 text-center text-zinc-500">در این بازه زمانی هیچ هزینه‌ای ثبت نشده است.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD MODAL */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-[32px] border border-white/10 bg-zinc-950 p-8 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">ثبت هزینه مستقیم</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-2">مبلغ (تومان) *</label>
                <input type="number" value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-rose-400 font-bold font-mono outline-none focus:border-rose-500/50 transition-colors" autoFocus />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-2">دسته‌بندی *</label>
                  <select value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none cursor-pointer appearance-none">
                    {CATEGORIES.map(c => <option key={c} value={c} className="bg-zinc-900">{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-2">تاریخ هزینه</label>
                  <input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-2">بابت / توضیحات</label>
                <textarea rows={2} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none resize-none" placeholder="اختیاری..." />
              </div>
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={() => setIsOpen(false)} className="flex-1 py-3 rounded-2xl bg-white/5 text-zinc-300 hover:bg-white/10 transition-colors">انصراف</button>
              <button onClick={submitExpense} disabled={loading} className="flex-1 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors shadow-lg shadow-rose-900/50">ثبت در سیستم</button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in zoom-in-95 duration-200">
          <div className="bg-zinc-950 border border-white/10 p-6 rounded-[32px] w-full max-w-sm text-center shadow-2xl">
            <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-4 border border-red-500/20">🗑️</div>
            <h3 className="text-xl font-bold text-white mb-2">حذف هزینه</h3>
            <p className="text-sm text-zinc-400 mb-6">آیا از حذف این رکورد مالی مطمئن هستید؟</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmOpen(false)} className="flex-1 py-3 rounded-2xl bg-white/5 text-zinc-300 hover:bg-white/10 transition-colors">انصراف</button>
              <button onClick={confirmDelete} className="flex-1 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-bold shadow-lg shadow-red-900/50 transition-colors">بله، حذف کن</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}