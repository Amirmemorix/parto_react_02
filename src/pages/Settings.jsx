// src/pages/Settings.jsx

import { useEffect, useState } from "react"
import Swal from "sweetalert2"
import { IoPersonAddOutline, IoCheckmarkCircleOutline, IoCloseOutline, IoEyeOutline, IoEyeOffOutline } from "react-icons/io5"

export default function Settings() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [checkingAdmin, setCheckingAdmin] = useState(true)
  
  // تنظیمات کافه
  const [cafeName, setCafeName] = useState("")
  const [licenseFile, setLicenseFile] = useState(null)
  const [msg, setMsg] = useState(null)
  
  // فرم ایجاد ادمین
  const [showAdminForm, setShowAdminForm] = useState(false)
  const [adminForm, setAdminForm] = useState({
    username: "",
    password: "",
    confirmPassword: "",
    fullName: ""
  })
  const [showPassword, setShowPassword] = useState(false)
  const [creatingAdmin, setCreatingAdmin] = useState(false)
  
  // وضعیت ادمین
  const [adminExists, setAdminExists] = useState(false)
  const [isOnline, setIsOnline] = useState(navigator.onLine)

  useEffect(() => {
    // بررسی وضعیت اینترنت
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    // بررسی وجود ادمین در دیتابیس
    checkAdminExists()
    
    // دریافت تنظیمات کافه
    loadSettings()
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  async function checkAdminExists() {
    setCheckingAdmin(true)
    try {
      const res = await window.api.checkAdminExists()
      setAdminExists(res.exists)
      if (!res.exists) {
        setShowAdminForm(true)
      }
    } catch (err) {
      console.error("خطا در بررسی ادمین:", err)
    } finally {
      setCheckingAdmin(false)
    }
  }

  async function loadSettings() {
    try {
      const res = await window.api.settingsGet()
      setCafeName(String(res?.cafeName ?? ""))
    } catch (e) {
      setMsg({ type: "error", text: "خطا در دریافت تنظیمات از دیتابیس" })
    } finally {
      setLoading(false)
    }
  }

  async function save() {
    const name = String(cafeName ?? "").trim()

    setSaving(true)
    setMsg(null)

    try {
      await window.api.settingsSetCafeName(name)
      setMsg({ type: "ok", text: "ذخیره شد ✅" })
      setTimeout(() => window.location.reload(), 300)
    } catch (e) {
      setMsg({
        type: "error",
        text: "ذخیره انجام نشد. اتصال دیتابیس/IPC را بررسی کنید.",
      })
    } finally {
      setSaving(false)
    }
  }

  async function createAdmin() {
    // اعتبارسنجی
    if (!adminForm.username.trim()) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "لطفاً نام کاربری را وارد کنید",
        background: "#1a1a1a",
        color: "#fff"
      })
      return
    }
    
    if (!adminForm.password) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "لطفاً رمز عبور را وارد کنید",
        background: "#1a1a1a",
        color: "#fff"
      })
      return
    }
    
    if (adminForm.password !== adminForm.confirmPassword) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "رمز عبور و تأیید آن مطابقت ندارند",
        background: "#1a1a1a",
        color: "#fff"
      })
      return
    }
    
    if (adminForm.password.length < 4) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "رمز عبور باید حداقل ۴ کاراکتر باشد",
        background: "#1a1a1a",
        color: "#fff"
      })
      return
    }
    
    if (!adminForm.fullName.trim()) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "لطفاً نام و نام خانوادگی را وارد کنید",
        background: "#1a1a1a",
        color: "#fff"
      })
      return
    }
    
    setCreatingAdmin(true)
    
    try {
      const result = await window.api.createAdmin({
        username: adminForm.username.trim(),
        password: adminForm.password,
        fullName: adminForm.fullName.trim()
      })
      
      if (result.success) {
        // ذخیره توکن و اطلاعات کاربر
        localStorage.setItem("authToken", result.token)
        localStorage.setItem("userRole", result.user.role)
        localStorage.setItem("userName", result.user.fullName)
        localStorage.setItem("userId", result.user.id)
        
        Swal.fire({
          icon: "success",
          title: "ادمین ایجاد شد ✅",
          text: "حالا می‌توانید وارد پنل مدیریت شوید",
          background: "#1a1a1a",
          color: "#fff",
          confirmButtonColor: "#10b981"
        })
        
        // پاک کردن فرم و مخفی کردن آن
        setAdminForm({
          username: "",
          password: "",
          confirmPassword: "",
          fullName: ""
        })
        setShowAdminForm(false)
        setAdminExists(true)
        
        // ریلود صفحه برای به‌روزرسانی وضعیت
        setTimeout(() => {
          window.location.reload()
        }, 1500)
      } else {
        Swal.fire({
          icon: "error",
          title: "خطا",
          text: result.error || "خطا در ایجاد ادمین",
          background: "#1a1a1a",
          color: "#fff"
        })
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "مشکلی در ارتباط با سرور پیش آمده است",
        background: "#1a1a1a",
        color: "#fff"
      })
    } finally {
      setCreatingAdmin(false)
    }
  }

  if (checkingAdmin) {
    return (
      <div className="w-full min-h-[calc(100vh-140px)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-zinc-400">در حال بررسی...</p>
        </div>
      </div>
    )
  }

  // فرم ایجاد ادمین (اگر ادمینی وجود نداشته باشد)
  if (showAdminForm && !adminExists) {
    return (
      <div className="w-full min-h-[calc(100vh-140px)]">
        <div className="mb-4">
          <div className="text-xl font-extrabold">تنظیمات اولیه</div>
          <div className="mt-1 text-sm text-zinc-400">لطفاً اطلاعات مدیر سیستم را وارد کنید</div>
        </div>

        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-blue-600 flex items-center justify-center">
              <IoPersonAddOutline className="text-white text-2xl" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">ایجاد مدیر سیستم</h2>
              <p className="text-xs text-zinc-400">اطلاعات مدیر را وارد کنید</p>
            </div>
          </div>

          <div className="space-y-4">
            {/* نام و نام خانوادگی */}
            <div>
              <label className="block text-sm text-zinc-400 mb-2">نام و نام خانوادگی</label>
              <input
                type="text"
                value={adminForm.fullName}
                onChange={(e) => setAdminForm({...adminForm, fullName: e.target.value})}
                placeholder="مثلاً: مدیر سیستم"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            {/* نام کاربری */}
            <div>
              <label className="block text-sm text-zinc-400 mb-2">نام کاربری</label>
              <input
                type="text"
                value={adminForm.username}
                onChange={(e) => setAdminForm({...adminForm, username: e.target.value})}
                placeholder="نام کاربری برای ورود"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            {/* رمز عبور */}
            <div>
              <label className="block text-sm text-zinc-400 mb-2">رمز عبور</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={adminForm.password}
                  onChange={(e) => setAdminForm({...adminForm, password: e.target.value})}
                  placeholder="حداقل ۴ کاراکتر"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                >
                  {showPassword ? <IoEyeOffOutline size={18} /> : <IoEyeOutline size={18} />}
                </button>
              </div>
            </div>

            {/* تکرار رمز عبور */}
            <div>
              <label className="block text-sm text-zinc-400 mb-2">تکرار رمز عبور</label>
              <input
                type={showPassword ? "text" : "password"}
                value={adminForm.confirmPassword}
                onChange={(e) => setAdminForm({...adminForm, confirmPassword: e.target.value})}
                placeholder="رمز عبور را دوباره وارد کنید"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            {/* دکمه ایجاد */}
            <button
              onClick={createAdmin}
              disabled={creatingAdmin}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 py-3 text-white font-bold hover:shadow-lg hover:shadow-emerald-500/25 transition-all duration-300 disabled:opacity-50 mt-4"
            >
              {creatingAdmin ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  در حال ایجاد...
                </div>
              ) : (
                "ایجاد مدیر سیستم"
              )}
            </button>
          </div>

          {/* وضعیت آنلاین/آفلاین */}
          <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
            <span className="text-xs text-zinc-500">وضعیت اتصال:</span>
            <div className="flex items-center gap-2">
              {isOnline ? (
                <>
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs text-emerald-400">آنلاین</span>
                </>
              ) : (
                <>
                  <div className="w-2 h-2 rounded-full bg-red-500" />
                  <span className="text-xs text-red-400">آفلاین</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // تنظیمات عادی (ادمین وجود دارد)
  return (
    <div className="w-full min-h-[calc(100vh-140px)]">
      <div className="mb-4">
        <div className="text-xl font-extrabold">تنظیمات</div>
        <div className="mt-1 text-sm text-zinc-400">پیکربندی اولیه مجموعه</div>
      </div>

      {/* وضعیت آنلاین/آفلاین */}
      <div className="mb-4 flex justify-end">
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full ${isOnline ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
          {isOnline ? (
            <>
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs text-emerald-400">آنلاین</span>
            </>
          ) : (
            <>
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <span className="text-xs text-red-400">آفلاین</span>
            </>
          )}
        </div>
      </div>

      <div className="w-full rounded-2xl border border-white/10 bg-white/5 p-6">
        {/* ردیف اول: نام مجموعه + آپلود لایسنس */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* نام مجموعه */}
          <div>
            <div className="text-sm font-semibold">نام مجموعه</div>
            <input
              value={cafeName}
              onChange={(e) => setCafeName(e.target.value)}
              placeholder="مثلاً: کافه اوگا"
              className="mt-3 w-full rounded-2xl border border-white/10 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 outline-none focus:border-emerald-400/60"
              disabled={loading || saving}
            />
          </div>

          {/* آپلود کد لایسنس */}
          <div>
            <div className="text-sm font-semibold">فایل کد لایسنس</div>

            <label className="mt-3 flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-white/20 bg-zinc-950 px-4 py-3 text-sm text-zinc-300 hover:border-emerald-400/50 hover:bg-white/5">
              <input
                type="file"
                className="hidden"
                onChange={(e) => setLicenseFile(e.target.files?.[0] ?? null)}
                disabled={loading || saving}
              />
              {licenseFile
                ? `فایل انتخاب شده: ${licenseFile.name}`
                : "برای آپلود فایل لایسنس کلیک کنید"}
            </label>
          </div>
        </div>

        {/* دکمه ذخیره */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={save}
            disabled={loading || saving}
            className="rounded-2xl border border-white/10 bg-white/10 px-6 py-2 text-sm text-zinc-100 hover:bg-white/15 disabled:opacity-60"
          >
            {saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}
          </button>

          {msg && (
            <div
              className={[
                "text-xs px-3 py-2 rounded-2xl border",
                msg.type === "ok"
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                  : "border-red-400/30 bg-red-500/10 text-red-200",
              ].join(" ")}
            >
              {msg.text}
            </div>
          )}
        </div>

        {!String(cafeName ?? "").trim() && (
          <div className="mt-6 rounded-2xl border border-yellow-400/40 bg-yellow-500/10 p-4 text-yellow-200">
            نام مجموعه تنظیم نشده است. لطفاً مقدار را ذخیره کنید.
          </div>
        )}
      </div>
    </div>
  )
}