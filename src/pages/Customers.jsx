// src/pages/Customers.jsx

import { useEffect, useState } from "react"
import Swal from "sweetalert2"
import moment from "moment-jalaali"
import { 
  IoPersonAddOutline, 
  IoTrashOutline, 
  IoCreateOutline,
  IoSearchOutline,
  IoCloseOutline,
  IoRefreshOutline,
  IoCashOutline,
  IoWalletOutline,
  IoStatsChartOutline,
  IoCallOutline,
  IoMailOutline,
  IoLocationOutline,
  IoCalendarOutline,
  IoTimeOutline,
  IoPricetagOutline,
  IoGiftOutline
} from "react-icons/io5"

// تنظیم moment جلالی
moment.loadPersian({ dialect: 'persian-modern', usePersianDigits: true })

// سطوح مشتریان
const customerLevels = [
  { id: "bronze", name: "برنز", minSpend: 0, discount: 0, color: "from-amber-600 to-amber-700", bg: "bg-amber-500/10", text: "text-amber-400" },
  { id: "silver", name: "نقره", minSpend: 500000, discount: 5, color: "from-gray-400 to-gray-500", bg: "bg-gray-500/10", text: "text-gray-400" },
  { id: "gold", name: "طلا", minSpend: 2000000, discount: 10, color: "from-yellow-500 to-yellow-600", bg: "bg-yellow-500/10", text: "text-yellow-400" },
  { id: "diamond", name: "الماس", minSpend: 5000000, discount: 15, color: "from-blue-400 to-cyan-400", bg: "bg-blue-500/10", text: "text-blue-400" }
]

export default function Customers() {
  const [loading, setLoading] = useState(true)
  const [customers, setCustomers] = useState([])
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [showCustomerModal, setShowCustomerModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [customerForm, setCustomerForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    address: "",
    birthDate: "",
    note: ""
  })
  const [purchaseHistory, setPurchaseHistory] = useState([])
  const [customerDebts, setCustomerDebts] = useState([])

  // بارگذاری مشتریان
  async function loadCustomers() {
    setLoading(true)
    try {
      const res = await window.api.customersList()
      setCustomers(res || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // بارگذاری جزئیات مشتری
  async function loadCustomerDetails(customerId) {
    try {
      const res = await window.api.customersGetById(customerId)
      if (res) {
        setPurchaseHistory(res.purchases || [])
        setCustomerDebts(res.debts || [])
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [])

  // فیلتر مشتریان
  const filteredCustomers = customers.filter(c => 
    c.fullName.includes(searchTerm) || 
    c.phone.includes(searchTerm)
  )

  // دریافت سطح مشتری بر اساس کل خرید
  function getCustomerLevel(totalSpent) {
    if (totalSpent >= 5000000) return customerLevels[3]
    if (totalSpent >= 2000000) return customerLevels[2]
    if (totalSpent >= 500000) return customerLevels[1]
    return customerLevels[0]
  }

  // فرمت تاریخ شمسی
  function formatDate(date) {
    if (!date) return "—"
    return moment(date).format('jYYYY/jMM/jDD')
  }

  // فرمت تاریخ و زمان
  function formatDateTime(date) {
    if (!date) return "—"
    return moment(date).format('jYYYY/jMM/jDD - HH:mm')
  }

  // باز کردن مودال افزودن مشتری
  function openAddCustomer() {
    setEditingCustomer(null)
    setCustomerForm({
      fullName: "",
      phone: "",
      email: "",
      address: "",
      birthDate: "",
      note: ""
    })
    setShowCustomerModal(true)
  }

  // باز کردن مودال ویرایش مشتری
  function openEditCustomer(customer) {
    setEditingCustomer(customer)
    setCustomerForm({
      fullName: customer.fullName,
      phone: customer.phone,
      email: customer.email || "",
      address: customer.address || "",
      birthDate: customer.birthDate ? moment(customer.birthDate).format('YYYY-MM-DD') : "",
      note: customer.note || ""
    })
    setShowCustomerModal(true)
  }

  // نمایش جزئیات مشتری
  async function openCustomerDetails(customer) {
    setSelectedCustomer(customer)
    await loadCustomerDetails(customer.id)
    setShowDetailsModal(true)
  }

  // ذخیره مشتری
  async function saveCustomer() {
    if (!customerForm.fullName.trim()) {
      Swal.fire({ icon: "error", title: "نام و نام خانوادگی الزامی است", background: "#1a1a1a", color: "#fff" })
      return
    }
    if (!customerForm.phone.trim()) {
      Swal.fire({ icon: "error", title: "شماره تماس الزامی است", background: "#1a1a1a", color: "#fff" })
      return
    }

    setLoading(true)
    try {
      const data = {
        fullName: customerForm.fullName.trim(),
        phone: customerForm.phone.trim(),
        email: customerForm.email || null,
        address: customerForm.address || null,
        birthDate: customerForm.birthDate ? new Date(customerForm.birthDate) : null,
        note: customerForm.note || null
      }

      if (editingCustomer) {
        await window.api.customersUpdate(editingCustomer.id, data)
        Swal.fire({ icon: "success", title: "ویرایش شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      } else {
        await window.api.customersCreate(data)
        Swal.fire({ icon: "success", title: "مشتری اضافه شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      }
      setShowCustomerModal(false)
      await loadCustomers()
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا", text: err.message, background: "#1a1a1a", color: "#fff" })
    } finally {
      setLoading(false)
    }
  }

  // حذف مشتری
  async function deleteCustomer(customer) {
    const result = await Swal.fire({
      title: "حذف مشتری",
      text: `آیا از حذف ${customer.fullName} مطمئن هستید؟`,
      html: `<p class="text-red-400 text-sm">تمامی سوابق خرید و نسیه‌های این مشتری نیز حذف خواهد شد.</p>`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "بله، حذف کن",
      cancelButtonText: "انصراف",
      confirmButtonColor: "#ef4444",
      background: "#1a1a1a",
      color: "#fff"
    })
    if (result.isConfirmed) {
      await window.api.customersDelete(customer.id)
      await loadCustomers()
      Swal.fire({ icon: "success", title: "حذف شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
    }
  }

  // آمار کلی
  const totalCustomers = customers.length
  const totalDebt = customers.reduce((sum, c) => sum + (c.debts?.reduce((s, d) => s + d.remainingAmount, 0) || 0), 0)
  const totalSpent = customers.reduce((sum, c) => sum + (c.totalSpent || 0), 0)
  const levelCounts = {
    bronze: customers.filter(c => getCustomerLevel(c.totalSpent || 0).id === "bronze").length,
    silver: customers.filter(c => getCustomerLevel(c.totalSpent || 0).id === "silver").length,
    gold: customers.filter(c => getCustomerLevel(c.totalSpent || 0).id === "gold").length,
    diamond: customers.filter(c => getCustomerLevel(c.totalSpent || 0).id === "diamond").length
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-white">مدیریت مشتریان</h1>
          <div className="text-sm text-zinc-400 mt-1">باشگاه مشتریان، تاریخچه خرید، نسیه و تخفیف</div>
        </div>

        <button
          onClick={openAddCustomer}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm transition-all duration-200"
        >
          <IoPersonAddOutline className="inline ml-1" />
          مشتری جدید
        </button>
      </div>

      {/* کارت‌های آماری */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-400">تعداد مشتریان</div>
              <div className="text-2xl font-bold text-blue-400 mt-1">{totalCustomers}</div>
            </div>
            <IoPersonAddOutline className="text-blue-400 text-3xl opacity-50" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-orange-500/10 to-red-500/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-400">مجموع بدهی‌ها</div>
              <div className="text-2xl font-bold text-orange-400 mt-1">{totalDebt.toLocaleString()} تومان</div>
            </div>
            <IoWalletOutline className="text-orange-400 text-3xl opacity-50" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/10 to-green-500/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-400">کل فروش به مشتریان</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">{totalSpent.toLocaleString()} تومان</div>
            </div>
            <IoCashOutline className="text-emerald-400 text-3xl opacity-50" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-purple-500/10 to-pink-500/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-400">میانگین خرید</div>
              <div className="text-2xl font-bold text-purple-400 mt-1">
                {totalCustomers > 0 ? Math.round(totalSpent / totalCustomers).toLocaleString() : 0} تومان
              </div>
            </div>
            <IoStatsChartOutline className="text-purple-400 text-3xl opacity-50" />
          </div>
        </div>
      </div>

      {/* سطوح مشتریان */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {customerLevels.map(level => (
          <div key={level.id} className={`rounded-xl border border-white/10 ${level.bg} p-3 text-center`}>
            <div className={`text-sm font-bold ${level.text}`}>{level.name}</div>
            <div className="text-xs text-zinc-500">تخفیف {level.discount}%</div>
            <div className="text-xs text-zinc-500 mt-1">{levelCounts[level.id]} مشتری</div>
          </div>
        ))}
      </div>

      {/* جستجو */}
      <div className="mb-4">
        <div className="relative">
          <IoSearchOutline className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 text-xl" />
          <input
            type="text"
            placeholder="جستجوی مشتری بر اساس نام یا شماره تماس..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-12 py-3 text-white placeholder:text-zinc-400 focus:outline-none focus:border-blue-500/50"
          />
        </div>
      </div>

      {/* لیست مشتریان */}
      <div className="rounded-3xl border border-white/10 bg-zinc-950/60 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/5 text-zinc-300">
              <tr>
                <th className="p-4 text-right font-semibold">نام مشتری</th>
                <th className="p-4 text-right font-semibold">شماره تماس</th>
                <th className="p-4 text-right font-semibold">سطح</th>
                <th className="p-4 text-right font-semibold">کل خرید</th>
                <th className="p-4 text-right font-semibold">بدهی</th>
                <th className="p-4 text-right font-semibold">تاریخ آخرین خرید</th>
                <th className="p-4 text-center font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.map((customer) => {
                const level = getCustomerLevel(customer.totalSpent || 0)
                const totalDebtCustomer = customer.debts?.reduce((s, d) => s + d.remainingAmount, 0) || 0
                return (
                  <tr key={customer.id} className="border-t border-white/10 hover:bg-white/[0.03] cursor-pointer" onClick={() => openCustomerDetails(customer)}>
                    <td className="p-4 text-zinc-100 font-medium">{customer.fullName}</td>
                    <td className="p-4 text-zinc-400 dir-ltr">{customer.phone}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs ${level.bg} ${level.text}`}>
                        {level.name}
                      </span>
                    </td>
                    <td className="p-4 text-emerald-400">{customer.totalSpent?.toLocaleString() || 0} تومان</td>
                    <td className="p-4 text-orange-400">{totalDebtCustomer.toLocaleString()} تومان</td>
                    <td className="p-4 text-zinc-400">{formatDate(customer.lastPurchase)}</td>
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => openEditCustomer(customer)} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-yellow-200 text-xs">
                          <IoCreateOutline className="inline ml-1" /> ویرایش
                        </button>
                        <button onClick={() => deleteCustomer(customer)} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-red-200 text-xs">
                          <IoTrashOutline className="inline ml-1" /> حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-zinc-400">
                    مشتری‌ای یافت نشد
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* مودال افزودن/ویرایش مشتری */}
      {showCustomerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowCustomerModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-white">{editingCustomer ? "ویرایش مشتری" : "مشتری جدید"}</h2>
              <button onClick={() => setShowCustomerModal(false)} className="text-zinc-400 hover:text-white"><IoCloseOutline size={24} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="text-sm text-zinc-400">نام و نام خانوادگی *</label>
                <input type="text" value={customerForm.fullName} onChange={(e) => setCustomerForm({...customerForm, fullName: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white mt-1" />
              </div>
              <div>
                <label className="text-sm text-zinc-400">شماره تماس *</label>
                <input type="tel" value={customerForm.phone} onChange={(e) => setCustomerForm({...customerForm, phone: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white mt-1" dir="ltr" />
              </div>
              <div>
                <label className="text-sm text-zinc-400">ایمیل</label>
                <input type="email" value={customerForm.email} onChange={(e) => setCustomerForm({...customerForm, email: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white mt-1" />
              </div>
              <div>
                <label className="text-sm text-zinc-400">آدرس</label>
                <textarea value={customerForm.address} onChange={(e) => setCustomerForm({...customerForm, address: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white mt-1" rows="2"></textarea>
              </div>
              <div>
                <label className="text-sm text-zinc-400">تاریخ تولد</label>
                <input type="date" value={customerForm.birthDate} onChange={(e) => setCustomerForm({...customerForm, birthDate: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white mt-1" />
              </div>
              <div>
                <label className="text-sm text-zinc-400">یادداشت</label>
                <textarea value={customerForm.note} onChange={(e) => setCustomerForm({...customerForm, note: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white mt-1" rows="2"></textarea>
              </div>
            </div>
            <div className="border-t border-white/10 px-5 py-4 flex justify-end gap-2">
              <button onClick={() => setShowCustomerModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={saveCustomer} className="px-4 py-2 rounded-xl bg-blue-600 text-white">ذخیره</button>
            </div>
          </div>
        </div>
      )}

      {/* مودال جزئیات مشتری */}
      {showDetailsModal && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowDetailsModal(false)}>
          <div className="w-full max-w-3xl max-h-[85vh] overflow-auto rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-zinc-950 border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-extrabold text-white">جزئیات مشتری</h2>
                <p className="text-xs text-zinc-400 mt-0.5">اطلاعات کامل، تاریخچه خرید و نسیه</p>
              </div>
              <button onClick={() => setShowDetailsModal(false)} className="text-zinc-400 hover:text-white"><IoCloseOutline size={24} /></button>
            </div>

            <div className="p-5 space-y-5">
              {/* اطلاعات پایه */}
              <div className="bg-gradient-to-r from-white/5 to-transparent rounded-xl p-4 border border-white/10">
                <div className="flex items-start justify-between flex-wrap gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-white">{selectedCustomer.fullName}</h3>
                    <div className="flex flex-wrap gap-3 mt-2">
                      <span className="text-xs text-zinc-400 flex items-center gap-1"><IoCallOutline /> {selectedCustomer.phone}</span>
                      {selectedCustomer.email && <span className="text-xs text-zinc-400 flex items-center gap-1"><IoMailOutline /> {selectedCustomer.email}</span>}
                    </div>
                    {selectedCustomer.address && <p className="text-xs text-zinc-500 mt-2 flex items-center gap-1"><IoLocationOutline /> {selectedCustomer.address}</p>}
                    {selectedCustomer.birthDate && <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1"><IoCalendarOutline /> {formatDate(selectedCustomer.birthDate)}</p>}
                    {selectedCustomer.note && <p className="text-xs text-zinc-500 mt-2"><span className="text-zinc-400">یادداشت:</span> {selectedCustomer.note}</p>}
                  </div>
                  <div className={`px-4 py-2 rounded-xl ${getCustomerLevel(selectedCustomer.totalSpent || 0).bg}`}>
                    <div className={`text-sm font-bold ${getCustomerLevel(selectedCustomer.totalSpent || 0).text} flex items-center gap-1`}>
                      <IoGiftOutline /> {getCustomerLevel(selectedCustomer.totalSpent || 0).name}
                    </div>
                    <div className="text-xs text-zinc-500">تخفیف {getCustomerLevel(selectedCustomer.totalSpent || 0).discount}%</div>
                  </div>
                </div>
              </div>

              {/* آمار خرید */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-emerald-500/10 rounded-xl p-3 text-center border border-emerald-500/20">
                  <div className="text-xs text-zinc-400">کل خرید</div>
                  <div className="text-lg font-bold text-emerald-400">{selectedCustomer.totalSpent?.toLocaleString() || 0} تومان</div>
                </div>
                <div className="bg-blue-500/10 rounded-xl p-3 text-center border border-blue-500/20">
                  <div className="text-xs text-zinc-400">تعداد سفارشات</div>
                  <div className="text-lg font-bold text-blue-400">{selectedCustomer.totalOrders || 0}</div>
                </div>
                <div className="bg-purple-500/10 rounded-xl p-3 text-center border border-purple-500/20">
                  <div className="text-xs text-zinc-400">آخرین خرید</div>
                  <div className="text-sm font-bold text-purple-400">{formatDate(selectedCustomer.lastPurchase)}</div>
                </div>
                <div className="bg-orange-500/10 rounded-xl p-3 text-center border border-orange-500/20">
                  <div className="text-xs text-zinc-400">بدهی جاری</div>
                  <div className="text-lg font-bold text-orange-400">{customerDebts.reduce((s, d) => s + d.remainingAmount, 0).toLocaleString()} تومان</div>
                </div>
              </div>

              {/* نسیه‌ها */}
              {customerDebts.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><IoWalletOutline /> لیست نسیه‌ها</h4>
                  <div className="space-y-2">
                    {customerDebts.map(debt => (
                      <div key={debt.id} className="bg-white/5 rounded-xl p-3 flex justify-between items-center flex-wrap gap-2">
                        <div>
                          <div className="text-white">مبلغ کل: {debt.amount.toLocaleString()} تومان</div>
                          <div className="text-xs text-zinc-500">پرداخت شده: {debt.paidAmount.toLocaleString()} تومان</div>
                          <div className="text-xs text-orange-400">باقیمانده: {debt.remainingAmount.toLocaleString()} تومان</div>
                          <div className="text-xs text-zinc-500 mt-1">{formatDateTime(debt.createdAt)}</div>
                        </div>
                        <div>
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            debt.status === "paid" ? "bg-emerald-500/20 text-emerald-400" :
                            debt.status === "partially_paid" ? "bg-orange-500/20 text-orange-400" :
                            "bg-red-500/20 text-red-400"
                          }`}>
                            {debt.status === "paid" ? "تسویه شده" : debt.status === "partially_paid" ? "تسویه جزئی" : "پرداخت نشده"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* تاریخچه خرید */}
              <div>
                <h4 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><IoTimeOutline /> تاریخچه خرید</h4>
                {purchaseHistory.length > 0 ? (
                  <div className="space-y-2">
                    {purchaseHistory.map(purchase => (
                      <div key={purchase.id} className="bg-white/5 rounded-xl p-3 flex justify-between items-center flex-wrap gap-2">
                        <div>
                          <div className="text-white">مبلغ: {purchase.amount.toLocaleString()} تومان</div>
                          {purchase.discountUsed > 0 && (
                            <div className="text-xs text-green-400">تخفیف: {purchase.discountUsed.toLocaleString()} تومان</div>
                          )}
                        </div>
                        <div className="text-xs text-zinc-500">{formatDateTime(purchase.createdAt)}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-zinc-500 py-6 bg-white/5 rounded-xl">
                    هیچ خریدی ثبت نشده است
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}