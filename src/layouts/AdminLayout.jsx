// src/layouts/AdminLayout.jsx

import { Outlet, NavLink, useNavigate } from "react-router-dom"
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
  IoGlobeOutline,
  IoCloudOfflineOutline
} from "react-icons/io5"

const NAV = [
  { to: "/", label: "داشبورد", icon: IoGridOutline },
  { to: "/sales", label: "فروش", icon: IoCartOutline },
  { to: "/inventory", label: "انبار", icon: IoLibraryOutline },
  { to: "/products", label: "مدیریت محصول", icon: IoBagAddOutline },
  { to: "/staff", label: "کارکنان", icon: IoPeopleOutline },
  { to: "/reports", label: "گزارش", icon: IoPieChartOutline },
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
  const { user, isOnline, logout } = useAuth()
  const [q, setQ] = useState("")
  const [cafeName, setCafeName] = useState(null)
  const [forceUpdate, setForceUpdate] = useState(0)

  const isConfigured = Boolean(String(cafeName ?? "").trim())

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

  const nav = useMemo(() => {
    const s = q.trim()
    if (!s) return NAV
    return NAV.filter((x) => x.label.includes(s))
  }, [q])

  const brandTitle = isConfigured ? cafeName : "نام مجموعه تنظیم نشده"
  const badgeText = "v 0.15 "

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

  // خروج از حساب کاربری (فقط لاگین خارج شود - رفتن به صفحه لاگین)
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

  // خروج از برنامه (بستن کامل Electron)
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

  return (
    <div className="min-h-screen w-full bg-zinc-950 text-zinc-100">
      <div className="grid h-screen w-full grid-cols-[290px_1fr]">
        {/* Sidebar */}
        <aside className="h-screen border-l border-white/10 bg-zinc-950 p-4 flex flex-col">
          {/* Brand - کارت بالایی */}
          <div
            className={[
              "rounded-2xl border p-4",
              isConfigured
                ? "border-white/10 bg-white/5"
                : "border-yellow-400/40 bg-yellow-500/10",
            ].join(" ")}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => !isConfigured && navigate("/settings")}
                  className={[
                    "text-lg font-extrabold leading-6 text-right w-full truncate",
                    !isConfigured ? "text-yellow-200 hover:underline" : "",
                  ].join(" ")}
                  title={brandTitle}
                >
                  {brandTitle}
                </button>
                <div
                  className={[
                    "mt-1 text-xs",
                    isConfigured ? "text-zinc-400" : "text-yellow-200/90",
                  ].join(" ")}
                />
              </div>

              {/* وضعیت آنلاین/آفلاین */}
              
            </div>

            {/* بخش پایین کارت - اطلاعات کاربر و دکمه ورود/خروج */}
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-2xl bg-white/10 grid place-items-center">
                  <IoShieldCheckmarkOutline size={18} className="text-zinc-100" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    مدیر سیستم
                  </div>
                </div>
              </div>

              {/* دکمه خروج از حساب / ورود */}
              {user ? (
                <button
                  onClick={handleLogoutAccount}
                  className="rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-[10px] text-red-400 hover:bg-red-500/20 transition-all duration-200"
                >
                  خروج
                </button>
              ) : (
                <button
                  onClick={() => navigate("/login")}
                  className="rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-[10px] text-blue-400 hover:bg-blue-500/20 transition-all duration-200"
                >
                  ورود
                </button>
              )}
            </div>
          </div>

          {/* Nav */}
          <div className="mt-4 flex-1 overflow-auto no-scrollbar pr-1">
            <div className="mb-2 px-2 text-[11px] font-semibold text-zinc-500">منو</div>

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
                      <span className="flex-1">{item.label}</span>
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
                            isActive ? "bg-blue-600" : "bg-transparent group-hover:bg-white/10",
                          ].join(" ")}
                        />
                        <Icon size={18} className={isActive ? "text-blue-600" : "text-zinc-300"} />
                        <span className="flex-1">{item.label}</span>
                        <span className="text-xs text-zinc-500">›</span>
                      </>
                    )}
                  </NavLink>
                )
              })}
            </nav>

            {/* Shortcuts */}
            <div className="mt-4 border-t border-white/10 pt-4">
              <div className="mb-2 px-2 text-[11px] font-semibold text-zinc-500">میانبرها</div>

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
                  onClick={() => toast("info", "فعلاً UI — بعداً بکاپ واقعی می‌زنیم")}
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
          </div>
        </aside>

        {/* Main */}
        <div className="h-screen overflow-auto no-scrollbar">
          <header className="sticky top-0 z-10 border-b border-white/10 bg-zinc-950/80 p-4 backdrop-blur">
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
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}