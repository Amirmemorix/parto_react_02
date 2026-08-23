// src/pages/Reports.jsx

import { useEffect, useState } from "react"
import moment from "moment-jalaali"
import { 
  IoCalendarOutline, 
  IoStatsChart, 
  IoTrendingUp, 
  IoCashOutline,
  IoPeopleOutline,
  IoTimeOutline,
  IoRestaurantOutline,
  IoPieChartOutline,
  IoDownloadOutline,
  IoRefreshOutline,
  IoReceiptOutline
} from "react-icons/io5"
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
} from 'chart.js'
import { Bar, Pie } from 'react-chartjs-2'

// تنظیم لوکال فارسی برای moment-jalaali
moment.loadPersian({ dialect: 'persian-modern', usePersianDigits: true })

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
)

export default function Reports() {
  const [loading, setLoading] = useState(true)
  const [dateRange, setDateRange] = useState(() => {
  const today = moment()
  const monthAgo = moment().subtract(30, 'days')
  return {
    start: monthAgo.format('jYYYY-jMM-jDD'),
    end: today.format('jYYYY-jMM-jDD')
  }
})
  const [stats, setStats] = useState({
    totalSales: 0,
    totalOrders: 0,
    averageOrderValue: 0,
    totalProfit: 0,
    totalCost: 0,
    mostSoldProduct: { name: "", quantity: 0 },
    bestShift: { name: "", amount: 0 },
    paymentBreakdown: { cash: 0, card: 0, cart: 0, debt: 0 }
  })
  const [dailySales, setDailySales] = useState([])
  const [topProducts, setTopProducts] = useState([])
  const [shiftSales, setShiftSales] = useState([])
  const [error, setError] = useState(null)

  // تبدیل تاریخ شمسی به میلادی برای ارسال به سرور
  // تبدیل تاریخ شمسی به میلادی برای ارسال به سرور
function convertJalaliToGregorian(jalaliDate) {
  try {
    // حذف اعداد فارسی و تبدیل به انگلیسی
    const persianNumbers = /[۰-۹]/g
    const englishNumbers = {
      '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
      '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9'
    }
    
    let cleanedDate = jalaliDate
    if (persianNumbers.test(cleanedDate)) {
      cleanedDate = cleanedDate.replace(persianNumbers, (char) => englishNumbers[char])
    }
    
    const [year, month, day] = cleanedDate.split('-')
    
    // ساخت تاریخ میلادی از تاریخ شمسی
    const gregorian = moment(`${year}/${month}/${day}`, 'jYYYY/jMM/jDD').toDate()
    
    // بررسی معتبر بودن تاریخ
    if (isNaN(gregorian.getTime())) {
      console.error('[Reports] تاریخ نامعتبر:', jalaliDate)
      return new Date()
    }
    
    return gregorian
  } catch (err) {
    console.error('[Reports] خطا در تبدیل تاریخ:', err)
    return new Date()
  }
}
  useEffect(() => {
    loadReports()
  }, [dateRange])

  async function loadReports() {
    setLoading(true)
    setError(null)
    
    try {
      const startGregorian = convertJalaliToGregorian(dateRange.start)
      const endGregorian = convertJalaliToGregorian(dateRange.end)
      
      const startDateStr = startGregorian.toISOString().split('T')[0]
      const endDateStr = endGregorian.toISOString().split('T')[0]
      
      console.log('[Reports] ====== شروع بارگذاری گزارشات ======')
      console.log('[Reports] تاریخ شمسی شروع:', dateRange.start)
      console.log('[Reports] تاریخ شمسی پایان:', dateRange.end)
      console.log('[Reports] تاریخ میلادی شروع:', startDateStr)
      console.log('[Reports] تاریخ میلادی پایان:', endDateStr)
      
      const res = await window.api.getSalesReports({
        startDate: startDateStr,
        endDate: endDateStr
      })
      
      console.log('[Reports] پاسخ دریافتی از سرور:', res)
      
      if (res && res.success) {
        console.log('[Reports] تعداد فروش‌ها:', res.stats?.totalOrders || 0)
        console.log('[Reports] مبلغ کل فروش:', res.stats?.totalSales || 0)
        console.log('[Reports] تعداد محصولات پر فروش:', res.topProducts?.length || 0)
        
        setStats(res.stats)
        
        // تبدیل تاریخ‌های میلادی به شمسی برای نمایش
        const jalaliDailySales = (res.dailySales || []).map(item => ({
          ...item,
          date: moment(item.date).format('jYYYY/jMM/jDD')
        }))
        setDailySales(jalaliDailySales)
        setTopProducts(res.topProducts || [])
        setShiftSales(res.shiftSales || [])
        
        console.log('[Reports] گزارشات با موفقیت بارگذاری شد')
      } else {
        console.error('[Reports] خطا در پاسخ سرور:', res?.error || 'نامشخص')
        setError(res?.error || 'خطا در دریافت گزارشات')
      }
    } catch (err) {
      console.error('[Reports] خطا:', err)
      setError(err.message || 'خطا در ارتباط با سرور')
    } finally {
      setLoading(false)
      console.log('[Reports] ====== پایان بارگذاری گزارشات ======')
    }
  }

  // نمودار فروش روزانه
  const dailyChartData = {
    labels: dailySales.map(d => d.date),
    datasets: [
      {
        label: 'فروش (تومان)',
        data: dailySales.map(d => d.amount),
        backgroundColor: 'rgba(16, 185, 129, 0.5)',
        borderColor: 'rgb(16, 185, 129)',
        borderWidth: 2,
        borderRadius: 8,
      }
    ]
  }

  // نمودار انواع پرداخت
  const paymentChartData = {
    labels: ['پول نقد', 'کارتخوان', 'کارت به کارت', 'نسیه'],
    datasets: [
      {
        data: [
          stats.paymentBreakdown?.cash || 0,
          stats.paymentBreakdown?.card || 0,
          stats.paymentBreakdown?.cart || 0,
          stats.paymentBreakdown?.debt || 0
        ],
        backgroundColor: [
          'rgba(16, 185, 129, 0.8)',
          'rgba(59, 130, 246, 0.8)',
          'rgba(139, 92, 246, 0.8)',
          'rgba(245, 158, 11, 0.8)'
        ],
        borderWidth: 0,
      }
    ]
  }

  // نمودار محصولات پر فروش
  const productsChartData = {
    labels: topProducts.map(p => p.name?.length > 15 ? p.name.slice(0, 15) + '...' : p.name || 'نامشخص'),
    datasets: [
      {
        label: 'تعداد فروش',
        data: topProducts.map(p => p.quantity || 0),
        backgroundColor: 'rgba(59, 130, 246, 0.5)',
        borderColor: 'rgb(59, 130, 246)',
        borderWidth: 2,
      }
    ]
  }

  // نمودار فروش شیفت‌ها
  const shiftChartData = {
    labels: shiftSales.map(s => s.name || 'نامشخص'),
    datasets: [
      {
        label: 'فروش (تومان)',
        data: shiftSales.map(s => s.amount || 0),
        backgroundColor: 'rgba(139, 92, 246, 0.5)',
        borderColor: 'rgb(139, 92, 246)',
        borderWidth: 2,
      }
    ]
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#fff', font: { size: 12 } }
      },
      tooltip: {
        backgroundColor: '#1a1a1a',
        titleColor: '#fff',
        bodyColor: '#ccc',
        borderColor: '#10b981',
        borderWidth: 1
      }
    },
    scales: {
      y: {
        ticks: { color: '#888' },
        grid: { color: '#2a2a2a' }
      },
      x: {
        ticks: { color: '#888', maxRotation: 45, minRotation: 45 },
        grid: { color: '#2a2a2a' }
      }
    }
  }

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#fff', font: { size: 12 } }
      },
      tooltip: {
        backgroundColor: '#1a1a1a',
        titleColor: '#fff',
        bodyColor: '#ccc',
        callbacks: {
          label: (context) => {
            const label = context.label || ''
            const value = context.raw || 0
            const total = context.dataset.data.reduce((a, b) => a + b, 0)
            const percent = total > 0 ? Math.round((value / total) * 100) : 0
            return `${label}: ${value.toLocaleString()} تومان (${percent}%)`
          }
        }
      }
    }
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-white">گزارشات</h1>
          <div className="text-sm text-zinc-400 mt-1">تحلیل کامل فروش و عملکرد</div>
        </div>

        <div className="flex items-center gap-3">
          {/* انتخاب بازه زمانی شمسی */}
          <div className="flex items-center gap-2 bg-white/5 rounded-xl px-4 py-2">
            <IoCalendarOutline className="text-zinc-400" />
            <input
              type="text"
              value={dateRange.start}
              onChange={(e) => setDateRange({...dateRange, start: e.target.value})}
              placeholder="1400-01-01"
              className="bg-transparent text-white text-sm focus:outline-none w-28 text-left"
              dir="ltr"
            />
            <span className="text-zinc-500">تا</span>
            <input
              type="text"
              value={dateRange.end}
              onChange={(e) => setDateRange({...dateRange, end: e.target.value})}
              placeholder="1400-12-29"
              className="bg-transparent text-white text-sm focus:outline-none w-28 text-left"
              dir="ltr"
            />
          </div>

          <button
            onClick={loadReports}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm transition-all duration-200"
          >
            <IoRefreshOutline className="inline ml-1" />
            بروزرسانی
          </button>

          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl border border-white/10 text-zinc-300 text-sm hover:bg-white/5 transition-all duration-200"
          >
            <IoDownloadOutline className="inline ml-1" />
            چاپ گزارش
          </button>
        </div>
      </div>

      {/* نمایش خطا */}
      {error && (
        <div className="mb-6 rounded-2xl border border-red-500/20 bg-red-500/10 p-4">
          <p className="text-red-400 text-sm">❌ خطا: {error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="w-12 h-12 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mx-auto mb-4" />
            <p className="text-zinc-400">در حال بارگذاری گزارشات...</p>
          </div>
        </div>
      ) : (
        <>
          {/* کارت‌های آمار */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/10 to-green-500/10 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-zinc-400">کل فروش</div>
                  <div className="text-2xl font-bold text-emerald-400 mt-1">
                    {stats.totalSales?.toLocaleString() || 0} تومان
                  </div>
                </div>
                <IoCashOutline className="text-emerald-400 text-3xl opacity-50" />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-zinc-400">تعداد سفارشات</div>
                  <div className="text-2xl font-bold text-blue-400 mt-1">
                    {stats.totalOrders?.toLocaleString() || 0}
                  </div>
                </div>
                <IoReceiptOutline className="text-blue-400 text-3xl opacity-50" />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-purple-500/10 to-pink-500/10 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-zinc-400">میانگین هر فاکتور</div>
                  <div className="text-2xl font-bold text-purple-400 mt-1">
                    {stats.averageOrderValue?.toLocaleString() || 0} تومان
                  </div>
                </div>
                <IoTrendingUp className="text-purple-400 text-3xl opacity-50" />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-orange-500/10 to-red-500/10 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-zinc-400">سود تخمینی</div>
                  <div className="text-2xl font-bold text-orange-400 mt-1">
                    {stats.totalProfit?.toLocaleString() || 0} تومان
                  </div>
                  <div className="text-xs text-zinc-500 mt-1">
                    هزینه: {stats.totalCost?.toLocaleString() || 0} تومان
                  </div>
                </div>
                <IoPieChartOutline className="text-orange-400 text-3xl opacity-50" />
              </div>
            </div>
          </div>

          {/* نمودار اصلی فروش روزانه */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 mb-4">
                <IoStatsChart className="text-emerald-400" />
                <h3 className="text-base font-bold text-white">روند فروش روزانه</h3>
                {dailySales.length === 0 && (
                  <div className="mr-auto text-xs text-zinc-500">هیچ داده‌ای موجود نیست</div>
                )}
              </div>
              {dailySales.length > 0 ? (
                <div className="h-80">
                  <Bar data={dailyChartData} options={chartOptions} />
                </div>
              ) : (
                <div className="h-80 flex items-center justify-center text-zinc-500">
                  داده‌ای برای نمایش وجود ندارد
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 mb-4">
                <IoPieChartOutline className="text-purple-400" />
                <h3 className="text-base font-bold text-white">روش‌های پرداخت</h3>
              </div>
              <div className="h-80">
                <Pie data={paymentChartData} options={pieOptions} />
              </div>
            </div>
          </div>

          {/* محصولات پر فروش و شیفت‌ها */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 mb-4">
                <IoRestaurantOutline className="text-blue-400" />
                <h3 className="text-base font-bold text-white">محصولات پر فروش</h3>
                {stats.mostSoldProduct?.name && (
                  <div className="mr-auto text-xs text-emerald-400">
                    رکورد: {stats.mostSoldProduct.name} ({stats.mostSoldProduct.quantity} عدد)
                  </div>
                )}
              </div>
              {topProducts.length > 0 ? (
                <div className="h-80">
                  <Bar data={productsChartData} options={chartOptions} />
                </div>
              ) : (
                <div className="h-80 flex items-center justify-center text-zinc-500">
                  داده‌ای برای نمایش وجود ندارد
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 mb-4">
                <IoTimeOutline className="text-orange-400" />
                <h3 className="text-base font-bold text-white">فروش بر اساس شیفت</h3>
                {stats.bestShift?.name && (
                  <div className="mr-auto text-xs text-emerald-400">
                    شیفت برتر: {stats.bestShift.name}
                  </div>
                )}
              </div>
              {shiftSales.length > 0 ? (
                <div className="h-80">
                  <Bar data={shiftChartData} options={chartOptions} />
                </div>
              ) : (
                <div className="h-80 flex items-center justify-center text-zinc-500">
                  داده‌ای برای نمایش وجود ندارد
                </div>
              )}
            </div>
          </div>

          {/* جدول محصولات پر فروش */}
          <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10">
              <h3 className="text-base font-bold text-white">جزئیات محصولات پر فروش</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-zinc-300">
                  <tr>
                    <th className="p-4 text-right font-semibold">نام محصول</th>
                    <th className="p-4 text-right font-semibold">تعداد فروش</th>
                    <th className="p-4 text-right font-semibold">مبلغ کل</th>
                    <th className="p-4 text-right font-semibold">میانگین قیمت</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((product, idx) => (
                    <tr key={idx} className="border-t border-white/10 hover:bg-white/[0.03]">
                      <td className="p-4 text-zinc-100 font-medium">{product.name}</td>
                      <td className="p-4 text-emerald-400">{product.quantity?.toLocaleString() || 0}</td>
                      <td className="p-4 text-white">{product.totalAmount?.toLocaleString() || 0} تومان</td>
                      <td className="p-4 text-zinc-400">{Math.round((product.totalAmount || 0) / (product.quantity || 1)).toLocaleString()} تومان</td>
                    </tr>
                  ))}
                  {topProducts.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-10 text-center text-zinc-400">
                        داده‌ای برای نمایش وجود ندارد
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}