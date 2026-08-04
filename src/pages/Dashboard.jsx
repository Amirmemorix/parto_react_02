// src/pages/Dashboard.jsx

import { useEffect, useState } from "react"
import { useNavigate, useOutletContext } from "react-router-dom"
import {
  IoWalletOutline,
  IoTrendingUpOutline,
  IoTrendingDownOutline,
  IoWarningOutline,
  IoCafeOutline,
  IoCubeOutline,
  IoPeopleOutline,
  IoPlayOutline,
  IoCartOutline,
  IoCashOutline,
  IoReceiptOutline
} from "react-icons/io5"

function formatMoney(amount) {
  return `${Number(amount || 0).toLocaleString("fa-IR")} تومان`
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { activeShift } = useOutletContext() || {}

  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    todayIncome: 0,
    todayExpense: 0,
    totalDebts: 0,
    lowStockCount: 0
  })
  const [lowStockItems, setLowStockItems] = useState([])
  const [recentDebts, setRecentDebts] = useState([])

  useEffect(() => {
    loadDashboardData()
    // رفرش خودکار داشبورد هر 30 ثانیه برای زنده بودن دیتا
    const interval = setInterval(loadDashboardData, 30000)
    return () => clearInterval(interval)
  }, [])

  async function loadDashboardData() {
    try {
      // تنظیم تاریخ امروز برای فیلتر
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date()
      endOfDay.setHours(23, 59, 59, 999)
      const dateFilter = { startDate: startOfDay.toISOString(), endDate: endOfDay.toISOString() }

      // دریافت همزمان تمام دیتاها از توابعی که قبلا ساختیم
      const [incomeRes, expenseRes, inventoryRes, debtsRes] = await Promise.all([
        window.api.incomesGetReport(dateFilter).catch(() => ({ ok: true, data: { totalIncomes: 0 } })),
        window.api.expensesGetReport(dateFilter).catch(() => ({ ok: true, data: { totalExpenses: 0 } })),
        window.api.inventoryList().catch(() => ({ ok: true, data: [] })),
        window.api.debtsList().catch(() => ([]))
      ])

      // پردازش انبار (موجودی‌های رو به اتمام)
      const allInventory = inventoryRes?.ok ? inventoryRes.data : []
      const lowStock = allInventory.filter(item => {
        const qty = item.unit === "KG" ? Number(item.quantityGrams || 0) : Number(item.quantityCount || 0)
        // فرض می‌کنیم اگر زیر 500 گرم یا زیر 10 عدد بود، رو به اتمام است
        return (item.unit === "KG" && qty < 500) || (item.unit === "COUNT" && qty < 10)
      })

      // پردازش نسیه‌ها
      const activeDebts = (Array.isArray(debtsRes) ? debtsRes : []).filter(d => d.status !== "paid")
      const totalDebtsAmount = activeDebts.reduce((sum, d) => sum + (d.remainingAmount || 0), 0)

      setStats({
        todayIncome: incomeRes?.data?.totalIncomes || 0,
        todayExpense: expenseRes?.data?.totalExpenses || 0,
        totalDebts: totalDebtsAmount,
        lowStockCount: lowStock.length
      })

      setLowStockItems(lowStock.slice(0, 5)) // فقط 5 تای اول برای نمایش در داشبورد
      setRecentDebts(activeDebts.slice(0, 4))

    } catch (error) {
      console.error("خطا در بارگذاری داشبورد:", error)
    } finally {
      setLoading(false)
    }
  }

  const todayDateStr = new Intl.DateTimeFormat("fa-IR", { 
    weekday: "long", year: "numeric", month: "long", day: "numeric" 
  }).format(new Date())

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto space-y-8 animate-in fade-in duration-300">
      
      {/* ================= HEADER & GREETING ================= */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-r from-blue-900/20 to-purple-900/20 p-8 rounded-[32px] border border-white/5 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4 pointer-events-none"></div>
        
        <div className="relative z-10">
          <h1 className="text-3xl font-extrabold text-white mb-2">سلام، وقت بخیر! 👋</h1>
          <p className="text-zinc-400 font-medium">امروز {todayDateStr} است.</p>
        </div>

        <div className="relative z-10">
          {activeShift ? (
            <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 px-6 py-4 rounded-2xl">
              <div className="w-3 h-3 bg-emerald-400 rounded-full animate-pulse"></div>
              <div>
                <div className="text-xs text-emerald-400/80 mb-1">صندوقدار فعال در شیفت</div>
                <div className="font-bold text-emerald-400 text-lg">{activeShift.staff.fullName}</div>
              </div>
            </div>
          ) : (
            <button onClick={() => navigate("/staff")} className="flex items-center gap-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 px-6 py-4 rounded-2xl transition-colors group">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 flex items-center justify-center text-rose-400 group-hover:scale-110 transition-transform">
                <IoPlayOutline size={24} />
              </div>
              <div className="text-right">
                <div className="font-bold text-rose-400">هیچ شیفتی فعال نیست</div>
                <div className="text-xs text-rose-400/70">برای شروع فروش کلیک کنید</div>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* ================= 4 KEY METRICS (CARDS) ================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        
        {/* درآمد امروز */}
        <div className="bg-zinc-900/50 border border-white/5 rounded-[24px] p-6 hover:bg-zinc-900/80 transition-colors">
          <div className="flex justify-between items-start mb-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <IoTrendingUpOutline size={24} />
            </div>
            <span className="bg-white/5 px-3 py-1 rounded-full text-xs text-zinc-400">امروز</span>
          </div>
          <div className="text-zinc-400 text-sm font-medium mb-1">فروش و درآمد</div>
          <div className="text-2xl font-black text-white font-mono tracking-tight">
            {loading ? "..." : formatMoney(stats.todayIncome)}
          </div>
        </div>

        {/* هزینه امروز */}
        <div className="bg-zinc-900/50 border border-white/5 rounded-[24px] p-6 hover:bg-zinc-900/80 transition-colors">
          <div className="flex justify-between items-start mb-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-400">
              <IoTrendingDownOutline size={24} />
            </div>
            <span className="bg-white/5 px-3 py-1 rounded-full text-xs text-zinc-400">امروز</span>
          </div>
          <div className="text-zinc-400 text-sm font-medium mb-1">هزینه‌ها و خروجی</div>
          <div className="text-2xl font-black text-white font-mono tracking-tight">
            {loading ? "..." : formatMoney(stats.todayExpense)}
          </div>
        </div>

        {/* نسیه ها */}
        <div className="bg-zinc-900/50 border border-white/5 rounded-[24px] p-6 hover:bg-zinc-900/80 transition-colors cursor-pointer" onClick={() => navigate("/sales")}>
          <div className="flex justify-between items-start mb-4">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-400">
              <IoWalletOutline size={24} />
            </div>
            <span className="bg-orange-500/10 px-3 py-1 rounded-full text-xs text-orange-400 border border-orange-500/20">در انتظار تسویه</span>
          </div>
          <div className="text-zinc-400 text-sm font-medium mb-1">مطالبات (نسیه)</div>
          <div className="text-2xl font-black text-white font-mono tracking-tight">
            {loading ? "..." : formatMoney(stats.totalDebts)}
          </div>
        </div>

        {/* هشدار انبار */}
        <div className="bg-zinc-900/50 border border-white/5 rounded-[24px] p-6 hover:bg-zinc-900/80 transition-colors cursor-pointer" onClick={() => navigate("/inventory")}>
          <div className="flex justify-between items-start mb-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${stats.lowStockCount > 0 ? 'bg-red-500/10 text-red-400 animate-pulse' : 'bg-blue-500/10 text-blue-400'}`}>
              <IoWarningOutline size={24} />
            </div>
            <span className="bg-white/5 px-3 py-1 rounded-full text-xs text-zinc-400">کل انبار</span>
          </div>
          <div className="text-zinc-400 text-sm font-medium mb-1">کالای رو به اتمام</div>
          <div className="text-2xl font-black text-white font-mono tracking-tight flex items-end gap-2">
            {loading ? "..." : stats.lowStockCount} <span className="text-sm font-normal text-zinc-500 mb-1.5">مورد</span>
          </div>
        </div>

      </div>

      {/* ================= MIDDLE SECTION (QUICK ACTIONS & LOW STOCK) ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* دسترسی‌های سریع */}
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-lg font-bold text-white mb-4 px-2">عملیات سریع</h2>
          
          <button onClick={() => navigate("/sales")} className="w-full bg-zinc-900/50 hover:bg-blue-600/20 border border-white/5 hover:border-blue-500/30 p-5 rounded-[24px] flex items-center gap-4 transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:bg-blue-500/20">
              <IoCartOutline size={24} />
            </div>
            <div className="text-right">
              <div className="font-bold text-white">ثبت فاکتور جدید</div>
              <div className="text-xs text-zinc-400">ورود به سیستم فروش</div>
            </div>
          </button>

          <button onClick={() => navigate("/expenses")} className="w-full bg-zinc-900/50 hover:bg-rose-600/20 border border-white/5 hover:border-rose-500/30 p-5 rounded-[24px] flex items-center gap-4 transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-400 group-hover:bg-rose-500/20">
              <IoCashOutline size={24} />
            </div>
            <div className="text-right">
              <div className="font-bold text-white">ثبت هزینه / خرید</div>
              <div className="text-xs text-zinc-400">ثبت خروجی‌های مالی</div>
            </div>
          </button>

          <button onClick={() => navigate("/products")} className="w-full bg-zinc-900/50 hover:bg-emerald-600/20 border border-white/5 hover:border-emerald-500/30 p-5 rounded-[24px] flex items-center gap-4 transition-all group">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/20">
              <IoCafeOutline size={24} />
            </div>
            <div className="text-right">
              <div className="font-bold text-white">مدیریت منو و رسپی</div>
              <div className="text-xs text-zinc-400">تعریف محصول و فرمولاسیون</div>
            </div>
          </button>
        </div>

        {/* لیست رو به اتمام و نسیه‌های باز */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
          
          {/* رو به اتمام */}
          <div className="bg-zinc-900/50 border border-white/5 rounded-[32px] p-6">
            <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <IoCubeOutline className="text-red-400" size={20}/> رو به اتمام (نیاز به خرید)
              </h2>
            </div>
            <div className="space-y-3">
              {loading ? (
                <div className="text-center text-zinc-500 text-sm py-4">در حال بررسی انبار...</div>
              ) : lowStockItems.length === 0 ? (
                <div className="text-center py-8 text-emerald-400 bg-emerald-500/5 rounded-2xl border border-emerald-500/10">
                  <IoWarningOutline size={32} className="mx-auto mb-2 opacity-50" />
                  <div className="text-sm font-bold">موجودی انبار در وضعیت امن است</div>
                </div>
              ) : (
                lowStockItems.map(item => (
                  <div key={item.id} className="flex justify-between items-center p-3 rounded-xl bg-black/40 border border-red-500/10">
                    <div className="font-medium text-white text-sm">{item.name}</div>
                    <div className="text-red-400 font-bold font-mono text-sm">
                      {item.unit === "KG" ? `${item.quantityGrams} گرم` : `${item.quantityCount} عدد`}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* نسیه ها */}
          <div className="bg-zinc-900/50 border border-white/5 rounded-[32px] p-6">
            <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <IoPeopleOutline className="text-orange-400" size={20}/> آخرین نسیه‌های باز
              </h2>
            </div>
            <div className="space-y-3">
              {loading ? (
                <div className="text-center text-zinc-500 text-sm py-4">در حال دریافت...</div>
              ) : recentDebts.length === 0 ? (
                <div className="text-center py-8 text-zinc-500">
                  <IoReceiptOutline size={32} className="mx-auto mb-2 opacity-30" />
                  <div className="text-sm">نسیه فعالی وجود ندارد</div>
                </div>
              ) : (
                recentDebts.map(debt => (
                  <div key={debt.id} className="p-3 rounded-xl bg-black/40 border border-orange-500/10">
                    <div className="flex justify-between items-center mb-1">
                      <div className="font-bold text-white text-sm">{debt.customerName}</div>
                      <div className="text-xs text-zinc-500">{new Date(debt.createdAt).toLocaleDateString('fa-IR')}</div>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className="text-xs text-zinc-400">باقی‌مانده:</div>
                      <div className="text-orange-400 font-bold font-mono text-sm">{formatMoney(debt.remainingAmount)}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}