// src/layouts/AdminLayout.jsx

import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom"
import { useEffect, useMemo, useState } from "react"
import Swal from "sweetalert2"
import { useAuth } from "../context/AuthContext"
import {
  IoGridOutline,
  IoLibraryOutline,
  IoBagAddOutline,
  IoPeopleOutline,
  IoPieChartOutline,
  IoRadioOutline,
  IoShieldCheckmarkOutline,
  IoLinkOutline,
  IoKeyOutline,
  IoSettingsOutline,
  IoCloudDownloadOutline,
  IoRefreshOutline,
  IoHelpCircleOutline,
  IoCartOutline,
  IoConstructOutline,
  IoShareSocialOutline,
  IoLogOutOutline,
  IoWalletOutline,
  IoCashOutline,
  IoPersonOutline,
  IoCloseOutline,       // اضافه شد
  IoCloudUploadOutline  // اضافه شد
} from "react-icons/io5"

const NAV = [
  { to: "/", label: "داشبورد", icon: IoGridOutline },
  { to: "/inventory", label: "انبار", icon: IoLibraryOutline },
  { to: "/products", label: "مدیریت محصول", icon: IoBagAddOutline },
  { to: "/sales", label: "فروش", icon: IoCartOutline },
  { to: "/incomes", label: "درآمدها", icon: IoCashOutline },
  { to: "/expenses", label: "هزینه‌ها", icon: IoWalletOutline },
  { to: "/staff", label: "کارکنان", icon: IoPeopleOutline },
  { to: "/customers", label: "مشتریان", icon: IoRadioOutline },

  { to: "/menu-builder", label: "ساخت منو", icon: IoConstructOutline, disabled: true },
  { to: "/social", label: "مدیریت شبکه اجتماعی", icon: IoShareSocialOutline, disabled: true },
]

const toast = (icon, title) =>
  Swal.fire({
    toast: true,
    position: "top-end",
    icon,
    title,
    showConfirmButton: false,
    timer: 2200,
    timerProgressBar: true,
  })

export default function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isOnline, logout } = useAuth()
  const [q, setQ] = useState("")
  const [cafeName, setCafeName] = useState(null)
  const [forceUpdate, setForceUpdate] = useState(0)
  const [pettyCashBalance, setPettyCashBalance] = useState(0)
  const [activeShift, setActiveShift] = useState(null)
  
  // State مربوط به مودال بک‌آپ
  const [showBackupModal, setShowBackupModal] = useState(false)

  const isConfigured = Boolean(String(cafeName ?? "").trim())

  useEffect(() => {
    async function fetchShift() {
      try {
        const res = await window.api.sessionGetActive()
        setActiveShift(res || null)
      } catch (e) { }
    }
    fetchShift()

    // لیسنر برای زمانی که شیفت باز یا بسته میشه
    window.addEventListener('shiftUpdate', fetchShift)
    const interval = setInterval(fetchShift, 10000)
    return () => {
      clearInterval(interval)
      window.removeEventListener('shiftUpdate', fetchShift)
    }
  }, [])

  // بررسی تغییرات localStorage برای به‌روزرسانی وضعیت لاگین
  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem("authToken")
      if (token && !user) {
        window.location.reload()
      } else if (!token && user) {
        window.location.reload()
      }
    }

    const interval = setInterval(checkAuth, 1000)
    return () => clearInterval(interval)
  }, [user])

  useEffect(() => {
    let mounted = true
      ; (async () => {
        try {
          const res = await window.api.settingsGet()
          if (!mounted) return
          setCafeName(res?.cafeName ?? null)
        } catch {
          if (!mounted) return
          setCafeName(null)
        }
      })()
    return () => {
      mounted = false
    }
  }, [])

  // دریافت موجودی تنخواه برای هدر
  useEffect(() => {
    async function fetchPettyCash() {
      try {
        const res = await window.api.pettyCashList({})
        if (res?.ok) {
          setPettyCashBalance(res.data.currentBalance || 0)
        }
      } catch (error) {
        console.error("Error fetching petty cash balance", error)
      }
    }
    fetchPettyCash()
    const interval = setInterval(fetchPettyCash, 5000)
    return () => clearInterval(interval)
  }, [])

  // ==========================================
  // موتور ثبت لاگ فعالیت‌ها
  // ==========================================
  const logAction = async (actionType, description) => {
    if (activeShift?.staffId) {
      try {
        await window.api.logsAdd(activeShift.staffId, actionType, description)
        window.dispatchEvent(new Event('logUpdate'))
      } catch (e) { console.error("Log failed", e) }
    }
  }

  // ثبت لاگِ تغییر صفحه به صورت خودکار
  useEffect(() => {
    if (activeShift?.staffId) {
      const pageInfo = NAV.find(n => n.to === location.pathname)
      const pageName = pageInfo ? pageInfo.label : location.pathname
      logAction("بازدید صفحه", `ورود به بخش: ${pageName}`)
    }
  }, [location.pathname, activeShift?.staffId])

  const nav = useMemo(() => {
    const s = q.trim()
    if (!s) return NAV
    return NAV.filter((x) => x.label.includes(s))
  }, [q])

  const brandTitle = isConfigured ? cafeName : "نام مجموعه تنظیم نشده"
  const badgeText = "v 0.15.27 "

  async function handleDbConnect() {
    try {
      const res = await window.api.dbInfo()
      if (res?.ok) {
        toast("success", `دیتابیس متصل است`)
      } else {
        toast("error", "اتصال دیتابیس ناموفق بود")
      }
    } catch (e) {
      toast("error", "خطا در اتصال دیتابیس")
    }
  }

  async function handleLicenseConnect() {
    toast("warning", "لایسنس هنوز پیکربندی نشده — از تنظیمات انجام بده")
    navigate("/settings")
  }

  function handleLogoutAccount() {
    Swal.fire({
      title: "خروج از حساب کاربری",
      text: "آیا از خروج از حساب کاربری مطمئن هستید؟",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "بله، خروج",
      cancelButtonText: "انصراف",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      background: "#1a1a1a",
      color: "#fff"
    }).then(async (result) => {
      if (result.isConfirmed) {
        await logout()
        setForceUpdate(prev => prev + 1)
        navigate("/")
      }
    })
  }

  function handleExitApp() {
    Swal.fire({
      title: "خروج",
      text: "آیا از خروج از برنامه مطمئن هستید؟",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "بله، خروج",
      cancelButtonText: "انصراف",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      background: "#1a1a1a",
      color: "#fff"
    }).then(async (result) => {
      if (result.isConfirmed) {
        if (window.api && window.api.closeApp) {
          window.api.closeApp()
        } else {
          window.close()
        }
      }
    })
  }

  // ==========================================
  // توابع مدیریت بک‌آپ
  // ==========================================
  async function handleDownloadBackup() {
    try {
      // فراخوانی متد الکترون برای خروجی گرفتن
      const res = await window.api.exportDatabase()
      
      if (res?.success) {
        toast("success", "فایل بک‌آپ با موفقیت ذخیره شد")
        setShowBackupModal(false)
      } else if (res?.canceled) {
        // کاربر پنجره ذخیره را بسته است، کاری نمی‌کنیم
      } else {
        toast("error", res?.error || "خطا در ذخیره فایل")
      }
    } catch (error) {
      console.error(error)
      toast("error", "خطا در ارتباط با برنامه اصلی")
    }
  }

  async function handleUploadBackup() {
    // ۱. اول مودال بک‌آپ را می‌بندیم تا صفحه خلوت شود و تداخلی پیش نیاید
    setShowBackupModal(false);

    // ۲. نمایش پیغام اخطار
    Swal.fire({
      title: "بازیابی بک‌آپ",
      text: "آیا مطمئن هستید؟ با انتخاب فایل جدید، اطلاعات فعلی جایگزین شده و برنامه رفرش می‌شود.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "بله، انتخاب فایل",
      cancelButtonText: "انصراف",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      background: "#1a1a1a",
      color: "#fff"
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          // ۳. فراخوانی پنجره ویندوز برای انتخاب فایل
          const res = await window.api.importDatabase();
          
          if (res?.success) {
            toast("success", "دیتابیس با موفقیت جایگزین شد!");
            
            // ۴. به جای بسته شدن کل برنامه، فقط صفحه را رفرش می‌کنیم
            // کمی تاخیر می‌دهیم تا کاربر پیام موفقیت را ببیند
            setTimeout(() => {
              window.location.reload();
            }, 1500);
            
          } else if (res?.canceled) {
            // کاربر پنجره را بست، هیچ کاری نمی‌کنیم
          } else {
            toast("error", res?.error || "خطا در جایگزینی دیتابیس");
          }
        } catch (error) {
          console.error(error);
          toast("error", "خطا در ارتباط با برنامه اصلی");
        }
      }
    });
  }

  return (
    <div className="min-h-screen w-full bg-zinc-950 text-zinc-100">
      <div className="grid h-screen w-full grid-cols-[290px_1fr]">
        
        {/* Sidebar */}
        <aside className="h-screen border-l border-white/10 bg-zinc-950 p-4 flex flex-col">
          {/* منو */}
          <div className="flex-1 overflow-auto no-scrollbar pr-1">
            <div className="mb-2 px-2 text-[11px] font-semibold text-zinc-500">
              منو
            </div>

            <nav>
              {nav.map((item) => {
                const Icon = item.icon

                if (item.disabled) {
                  return (
                    <div
                      key={item.to}
                      className="group relative flex items-center gap-3 rounded-2xl px-3 py-2 text-sm border text-zinc-300 border-transparent cursor-default"
                    >
                      <span className="absolute right-1 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full bg-transparent" />
                      <Icon size={18} className="text-zinc-300" />
                      <span className="flex-1">
                        {item.label}
                      </span>
                      <span className="rounded-full border border-yellow-400/30 bg-yellow-500/10 px-2 py-1 text-[10px] text-yellow-200">
                        به‌زودی
                      </span>
                    </div>
                  )
                }

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    className={({ isActive }) =>
                      [
                        "group relative flex items-center gap-3 rounded-2xl px-3 py-2 text-sm transition",
                        "border",
                        isActive
                          ? "bg-white/10 text-white border-white/10"
                          : "text-zinc-300 border-transparent hover:border-white/10 hover:bg-white/5 hover:text-white",
                      ].join(" ")
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={[
                            "absolute right-1 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full transition",
                            isActive
                              ? "bg-blue-600"
                              : "bg-transparent group-hover:bg-white/10",
                          ].join(" ")}
                        />
                        <Icon
                          size={18}
                          className={
                            isActive
                              ? "text-blue-600"
                              : "text-zinc-300"
                          }
                        />
                        <span className="flex-1">
                          {item.label}
                        </span>
                        <span className="text-xs text-zinc-500">
                          ›
                        </span>
                      </>
                    )}
                  </NavLink>
                )
              })}
            </nav>
          </div>

          {/* خط بین منو و میانبرها */}
          <div className="my-4 border-t border-white/10" />

          {/* میانبرها */}
          <div>
            <div className="mb-2 px-2 text-[11px] font-semibold text-zinc-500">
              میانبرها
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 hover:bg-white/10"
                onClick={handleDbConnect}
              >
                <IoLinkOutline size={16} />
                اتصال دیتابیس
              </button>

              <button
                type="button"
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 hover:bg-white/10"
                onClick={handleLicenseConnect}
              >
                <IoKeyOutline size={16} />
                اتصال لایسنس
              </button>

              <button
                type="button"
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 hover:bg-white/10"
                onClick={() => navigate("/settings")}
              >
                <IoSettingsOutline size={16} />
                تنظیمات
              </button>

              <button
                type="button"
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 hover:bg-white/10"
                onClick={() => setShowBackupModal(true)}
              >
                <IoCloudDownloadOutline size={16} />
                بکاپ
              </button>

              <button
                type="button"
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 hover:bg-white/10"
                onClick={() => window.location.reload()}
              >
                <IoRefreshOutline size={16} />
                رفرش برنامه
              </button>

              <button
                type="button"
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-200 hover:bg-white/10"
                onClick={() => toast("question", "اتصال کاتخوان بعداً اضافه می‌شود")}
              >
                <IoHelpCircleOutline size={16} />
                اتصال کارتخوان
              </button>
            </div>
          </div>

          {/* باکس پایین */}
          <div className="mt-4 border-t border-white/10 pt-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
              <div className="text-lg font-extrabold text-white">
                کافه اولگا
              </div>
            </div>
          </div>
        </aside>

        {/* Main */}
        <div className="h-screen overflow-auto no-scrollbar">
          <header className="sticky top-0 z-50 border-b border-white/10 bg-zinc-950/80 p-4 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-zinc-300">پنل مدیریت</div>
                {user && (
                  <div className="text-xs text-zinc-500 mt-0.5">
                    خوش آمدید، {user.fullName}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3">
                {/* بج صندوقدار فعال */}
                {activeShift && (
                  <div className="flex items-center gap-2 px-4 py-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-400 text-sm font-bold">
                    <IoPersonOutline size={16} />
                    <span> {activeShift.staff.fullName}</span>
                    <span className="text-zinc-500">|</span>
                    <span>کیف پول:</span>
                    <span className="font-mono">{Number(activeShift.staff.walletBalance).toLocaleString("fa-IR")}</span>
                  </div>
                )}
                
                {/* بج تنخواه‌گردان */}
                <button
                  onClick={() => navigate("/pettycash")}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-xl border text-sm font-bold transition-all ${pettyCashBalance > 0
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                    : "bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20"
                    }`}
                >
                  <IoWalletOutline size={16} />
                  <span>موجودی تنخواه:</span>
                  <span className="font-mono">{Number(pettyCashBalance).toLocaleString("fa-IR")} تومان</span>
                </button>

                <button
                  type="button"
                  onClick={() => !isConfigured && navigate("/settings")}
                  className={[
                    "rounded-full border px-3 py-1 text-xs",
                    "border-yellow-400/40 bg-yellow-500/10 text-yellow-200",
                  ].join(" ")}
                >
                  {badgeText}
                </button>

                {/* دکمه خروج از برنامه */}
                <button
                  onClick={handleExitApp}
                  className="rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs text-red-400 hover:bg-red-500/20 transition-all duration-200 flex items-center gap-1"
                >
                  <IoLogOutOutline size={14} />
                  خروج از برنامه
                </button>
              </div>
            </div>
          </header>

          <main className="p-6">
            <Outlet context={{ activeShift, logAction }} />
          </main>
        </div>
      </div>

      {/* ===================================== */}
      {/* مودال بک‌آپ */}
      {/* ===================================== */}
      {showBackupModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-900 p-6 shadow-2xl">
            {/* هدر مودال */}
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">مدیریت بک‌آپ دیتابیس</h2>
              <button
                onClick={() => setShowBackupModal(false)}
                className="rounded-full bg-white/5 p-2 text-zinc-400 hover:bg-white/10 hover:text-white transition"
              >
                <IoCloseOutline size={20} />
              </button>
            </div>

            <div className="flex flex-col gap-5">
              {/* بخش دانلود بک‌آپ */}
              <div className="flex flex-col gap-3 rounded-2xl border border-white/5 bg-white/5 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-200">دریافت فایل پشتیبان</h3>
                  <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                    یک نسخه از اطلاعات فعلی (دیتابیس) را روی سیستم خود ذخیره کنید.
                  </p>
                </div>
                <button
                  onClick={handleDownloadBackup}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
                >
                  <IoCloudDownloadOutline size={18} />
                  دانلود بک‌آپ (Export)
                </button>
              </div>

              {/* بخش آپلود بک‌آپ */}
              <div className="flex flex-col gap-3 rounded-2xl border border-white/5 bg-white/5 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-200">بازیابی فایل پشتیبان</h3>
                  <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                    فایل دیتابیس (.sqlite) که قبلاً دانلود کرده‌اید را انتخاب کنید تا جایگزین اطلاعات فعلی شود.
                  </p>
                </div>
                
                <button
                  onClick={handleUploadBackup}
                  className="group flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-900/50 px-4 py-8 text-sm font-medium text-zinc-400 transition hover:border-blue-500 hover:bg-blue-500/5 hover:text-blue-400"
                >
                  <IoCloudUploadOutline size={28} className="text-zinc-500 group-hover:text-blue-400" />
                  <span>برای انتخاب فایل کلیک کنید</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
    </div>
  )
}