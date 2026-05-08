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
  const [dateRange, setDateRange] = useState({
    start: moment().subtract(30, 'days').format('jYYYY-jMM-jDD'),
    end: moment().format('jYYYY-jMM-jDD')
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

  // تبدیل تاریخ شمسی به میلادی برای ارسال به سرور
  function convertJalaliToGregorian(jalaliDate) {
    const [year, month, day] = jalaliDate.split('-')
    const gregorian = moment(`${year}/${month}/${day}`, 'jYYYY/jMM/jDD').toDate()
    return gregorian
  }

  useEffect(() => {
    loadReports()
  }, [dateRange])

  async function loadReports() {
    setLoading(true)
    try {
      const startGregorian = convertJalaliToGregorian(dateRange.start)
      const endGregorian = convertJalaliToGregorian(dateRange.end)
      
      const res = await window.api.getSalesReports({
        startDate: startGregorian.toISOString().split('T')[0],
        endDate: endGregorian.toISOString().split('T')[0]
      })
      
      if (res.success) {
        setStats(res.stats)
        // تبدیل تاریخ‌های میلادی به شمسی برای نمایش
        const jalaliDailySales = res.dailySales.map(item => ({
          ...item,
          date: moment(item.date).format('jYYYY/jMM/jDD')
        }))
        setDailySales(jalaliDailySales)
        setTopProducts(res.topProducts)
        setShiftSales(res.shiftSales)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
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
          stats.paymentBreakdown.cash,
          stats.paymentBreakdown.card,
          stats.paymentBreakdown.cart,
          stats.paymentBreakdown.debt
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
    labels: topProducts.map(p => p.name.length > 15 ? p.name.slice(0, 15) + '...' : p.name),
    datasets: [
      {
        label: 'تعداد فروش',
        data: topProducts.map(p => p.quantity),
        backgroundColor: 'rgba(59, 130, 246, 0.5)',
        borderColor: 'rgb(59, 130, 246)',
        borderWidth: 2,
      }
    ]
  }

  // نمودار فروش شیفت‌ها
  const shiftChartData = {
    labels: shiftSales.map(s => s.name),
    datasets: [
      {
        label: 'فروش (تومان)',
        data: shiftSales.map(s => s.amount),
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
                    {stats.totalSales.toLocaleString()} تومان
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
                    {stats.totalOrders.toLocaleString()}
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
                    {stats.averageOrderValue.toLocaleString()} تومان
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
                    {stats.totalProfit.toLocaleString()} تومان
                  </div>
                  <div className="text-xs text-zinc-500 mt-1">
                    هزینه: {stats.totalCost.toLocaleString()} تومان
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
              </div>
              <div className="h-80">
                <Bar data={dailyChartData} options={chartOptions} />
              </div>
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
                {stats.mostSoldProduct.name && (
                  <div className="mr-auto text-xs text-emerald-400">
                    رکورد: {stats.mostSoldProduct.name} ({stats.mostSoldProduct.quantity} عدد)
                  </div>
                )}
              </div>
              <div className="h-80">
                <Bar data={productsChartData} options={chartOptions} />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 mb-4">
                <IoTimeOutline className="text-orange-400" />
                <h3 className="text-base font-bold text-white">فروش بر اساس شیفت</h3>
                {stats.bestShift.name && (
                  <div className="mr-auto text-xs text-emerald-400">
                    شیفت برتر: {stats.bestShift.name}
                  </div>
                )}
              </div>
              <div className="h-80">
                <Bar data={shiftChartData} options={chartOptions} />
              </div>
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
                      <td className="p-4 text-emerald-400">{product.quantity.toLocaleString()}</td>
                      <td className="p-4 text-white">{product.totalAmount.toLocaleString()} تومان</td>
                      <td className="p-4 text-zinc-400">{Math.round(product.totalAmount / product.quantity).toLocaleString()} تومان</td>
                    </tr>
                  ))}
                  {topProducts.length === 0 && (
                    <tr><td colSpan={4} className="p-10 text-center text-zinc-400">داده‌ای برای نمایش وجود ندارد</td></tr>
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