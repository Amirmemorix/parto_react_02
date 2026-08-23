// src/pages/Incomes.jsx

import { useEffect, useState } from "react"
import Swal from "sweetalert2"

const CATEGORIES = [
  "خدمات مشاوره",
  "ایونت و مراسم",
  "فروش متفرقه",
  "سود بانکی",
  "اجاره فضا",
  "سایر درآمدها"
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

export default function Incomes() {
  const [incomes, setIncomes] = useState([])
  const [report, setReport] = useState({ totalManual: 0, totalSales: 0, totalIncomes: 0 })
  const [loading, setLoading] = useState(false)
  
  const [timeFilter, setTimeFilter] = useState("this_month")
  const [customStart, setCustomStart] = useState("")
  const [customEnd, setCustomEnd] = useState("")

  const [isOpen, setIsOpen] = useState(false)
  const [formData, setFormData] = useState({ amount: "", category: "سایر درآمدها", description: "", date: "" })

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
        window.api.incomesList(dates),
        window.api.incomesGetReport(dates)
      ])

      if (listRes?.ok) setIncomes(listRes.data || [])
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
      category: "سایر درآمدها", 
      description: "", 
      date: new Date().toISOString().split('T')[0] 
    })
    setIsOpen(true)
  }

  async function submitIncome() {
    const amountNum = Number(formData.amount)
    if (!amountNum || amountNum <= 0) {
      Swal.fire({ icon: "error", title: "مبلغ نامعتبر است", background: '#18181b', color: '#fff' })
      return
    }

    setLoading(true)
    try {
      const res = await window.api.incomesCreate({
        amount: amountNum,
        category: formData.category,
        description: formData.description,
        date: formData.date
      })

      if (!res?.ok) throw new Error(res?.error)

      setIsOpen(false)
      loadData()
      Swal.fire({ icon: "success", title: "درآمد ثبت شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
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
      await window.api.incomesDelete(deleteTarget.id)
      setConfirmOpen(false)
      loadData()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">مدیریت درآمدها</h1>
          <div className="text-sm text-zinc-400 mt-2">ثبت درآمدهای جانبی و گزارش کل فروش سیستم</div>
        </div>

        <div className="flex flex-wrap items-center gap-3 bg-zinc-900/50 p-2 rounded-2xl border border-white/10">
          {FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setTimeFilter(f.value)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                timeFilter === f.value 
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/20" 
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
              <button onClick={loadData} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-sm">اعمال</button>
            </div>
          )}
          
          <div className="w-px h-8 bg-white/10 mx-2 hidden sm:block"></div>
          
          <button onClick={openAdd} className="px-5 py-2 rounded-xl bg-white text-black font-bold hover:bg-zinc-200 transition-all">
            + ثبت درآمد
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="rounded-3xl border border-white/5 bg-zinc-900/50 p-6">
          <div className="text-sm font-medium text-zinc-400 mb-1">فروش منو کافه (فاکتورها)</div>
          <div className="text-2xl font-bold text-zinc-200 font-mono">{formatMoney(report.totalSales)}</div>
        </div>
        <div className="rounded-3xl border border-white/5 bg-zinc-900/50 p-6">
          <div className="text-sm font-medium text-zinc-400 mb-1">درآمدهای جانبی ثبتی</div>
          <div className="text-2xl font-bold text-blue-400 font-mono">{formatMoney(report.totalManual)}</div>
        </div>
        <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-6 shadow-[0_0_30px_rgba(16,185,129,0.05)]">
          <div className="text-sm font-medium text-emerald-300 mb-1">کل سرمایه وارد شده</div>
          <div className="text-3xl font-black text-emerald-500 font-mono">{formatMoney(report.totalIncomes)}</div>
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-zinc-900/50 overflow-hidden">
        <div className="px-6 py-5 border-b border-white/5 bg-white/[0.02] flex justify-between items-center">
          <div className="font-medium text-zinc-200">{loading ? "در حال دریافت..." : `لیست درآمدهای جانبی (${incomes.length} رکورد)`}</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-zinc-950/50 text-zinc-400">
              <tr>
                <th className="p-5">تاریخ ثبت</th>
                <th className="p-5">دسته‌بندی</th>
                <th className="p-5">توضیحات</th>
                <th className="p-5">مبلغ درآمد</th>
                <th className="p-5 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {incomes.map((inc) => (
                <tr key={inc.id} className="hover:bg-white/[0.02]">
                  <td className="p-5 text-zinc-300">{formatDate(inc.date || inc.createdAt)}</td>
                  <td className="p-5"><span className="bg-white/5 px-2.5 py-1 rounded-lg border border-white/10 text-xs">{inc.category}</span></td>
                  <td className="p-5 text-zinc-400">{inc.description || "—"}</td>
                  <td className="p-5 font-bold text-emerald-400 font-mono">{formatMoney(inc.amount)}</td>
                  <td className="p-5 text-center">
                    <button onClick={() => { setDeleteTarget(inc); setConfirmOpen(true) }} className="text-red-400 hover:bg-red-500/10 px-3 py-1.5 rounded-lg text-xs transition-colors">حذف</button>
                  </td>
                </tr>
              ))}
              {incomes.length === 0 && !loading && (
                <tr><td colSpan={5} className="p-10 text-center text-zinc-500">در این بازه زمانی هیچ درآمد جانبی ثبت نشده است.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-[32px] border border-white/10 bg-zinc-950 p-8 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">ثبت درآمد جدید</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-2">مبلغ (تومان) *</label>
                <input type="number" value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-emerald-400 font-bold font-mono outline-none focus:border-emerald-500/50" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-2">دسته‌بندی *</label>
                  <select value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none cursor-pointer">
                    {CATEGORIES.map(c => <option key={c} value={c} className="bg-zinc-900">{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-2">تاریخ</label>
                  <input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-2">توضیحات</label>
                <textarea rows={2} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none" />
              </div>
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={() => setIsOpen(false)} className="flex-1 py-3 rounded-2xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={submitIncome} disabled={loading} className="flex-1 py-3 rounded-2xl bg-emerald-600 text-white font-bold">ثبت درآمد</button>
            </div>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-zinc-950 border border-white/10 p-6 rounded-[32px] w-full max-w-sm text-center">
            <h3 className="text-lg font-bold text-white mb-2">حذف درآمد</h3>
            <p className="text-sm text-zinc-400 mb-6">آیا از حذف این رکورد مطمئن هستید؟</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmOpen(false)} className="flex-1 py-3 rounded-2xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={confirmDelete} className="flex-1 py-3 rounded-2xl bg-red-600 text-white">حذف</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}