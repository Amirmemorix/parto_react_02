// src/pages/Login.jsx

import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import Swal from "sweetalert2"
import { IoCafeOutline, IoPersonOutline, IoLockClosedOutline, IoEyeOutline, IoEyeOffOutline, IoGlobeOutline, IoCloudOfflineOutline } from "react-icons/io5"

export default function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [cafeName, setCafeName] = useState("")
  const [isOnline, setIsOnline] = useState(navigator.onLine)

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    const token = localStorage.getItem("authToken")
    if (token) {
      window.api.validateToken(token).then(res => {
        if (res.valid) {
          navigate("/")
        }
      }).catch(() => {})
    }
    
    window.api.settingsGet().then(res => {
      if (res?.cafeName) {
        setCafeName(res.cafeName)
      }
    }).catch(() => {})
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [navigate])

  async function handleLogin(e) {
    e.preventDefault()
    
    if (!isOnline) {
      Swal.fire({
        icon: "error",
        title: "عدم اتصال به اینترنت",
        text: "لطفاً اتصال خود را بررسی کنید",
        background: "#1a1a1a",
        color: "#fff",
        confirmButtonColor: "#3b82f6"
      })
      return
    }
    
    if (!username.trim()) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "لطفاً نام کاربری را وارد کنید",
        background: "#1a1a1a",
        color: "#fff",
        confirmButtonColor: "#3b82f6"
      })
      return
    }
    
    if (!password.trim()) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "لطفاً رمز عبور را وارد کنید",
        background: "#1a1a1a",
        color: "#fff",
        confirmButtonColor: "#3b82f6"
      })
      return
    }
    
    setLoading(true)
    
    try {
      const result = await window.api.login(username, password)
      
      if (result.success) {
        localStorage.setItem("authToken", result.token)
        localStorage.setItem("userRole", result.user.role)
        localStorage.setItem("userName", result.user.fullName)
        localStorage.setItem("userId", result.user.id)
        
        Swal.fire({
          icon: "success",
          title: "ورود موفق ✅",
          text: `${result.user.fullName} عزیز، به پنل مدیریت خوش آمدید`,
          timer: 1500,
          showConfirmButton: false,
          background: "#1a1a1a",
          color: "#fff"
        })
        
        setTimeout(() => {
          window.location.href = "/"
        }, 1500)
      } else {
        Swal.fire({
          icon: "error",
          title: "خطا در ورود",
          text: result.error || "نام کاربری یا رمز عبور اشتباه است",
          background: "#1a1a1a",
          color: "#fff",
          confirmButtonColor: "#ef4444"
        })
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: "مشکلی در ارتباط با سرور پیش آمده است",
        background: "#1a1a1a",
        color: "#fff",
        confirmButtonColor: "#ef4444"
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-zinc-950 via-zinc-900 to-black flex items-center justify-center p-4">
      <div className="absolute top-20 left-10 w-64 h-64 rounded-full bg-emerald-500/5 blur-3xl" />
      <div className="absolute bottom-20 right-10 w-80 h-80 rounded-full bg-blue-500/5 blur-3xl" />
      
      <div className="absolute top-4 right-4 flex items-center gap-2">
        {isOnline ? (
          <>
            <IoGlobeOutline className="text-emerald-400" />
            <span className="text-xs text-emerald-400">آنلاین</span>
          </>
        ) : (
          <>
            <IoCloudOfflineOutline className="text-red-400" />
            <span className="text-xs text-red-400">آفلاین</span>
          </>
        )}
      </div>

      <div className="relative w-full max-w-md">
        <div className="rounded-3xl border border-white/10 bg-zinc-950/80 backdrop-blur-sm shadow-2xl p-8">
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500 to-blue-600 flex items-center justify-center shadow-lg animate-pulse">
              <IoCafeOutline className="text-white text-4xl" />
            </div>
          </div>
          
          <div className="text-center mb-8">
            <h1 className="text-2xl font-extrabold bg-gradient-to-r from-emerald-400 to-blue-400 bg-clip-text text-transparent">
              {cafeName || "کافه اولگا"}
            </h1>
            <p className="text-sm text-zinc-500 mt-1">ورود به پنل مدیریت</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm text-zinc-400 mb-2">نام کاربری</label>
              <div className="relative">
                <IoPersonOutline className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-lg" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="نام کاربری"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-10 py-3 text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50 transition-all duration-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-2">رمز عبور</label>
              <div className="relative">
                <IoLockClosedOutline className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-lg" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="رمز عبور"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-10 py-3 text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50 transition-all duration-200"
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

            <button
              type="submit"
              disabled={loading || !isOnline}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 py-3 text-white font-bold text-lg hover:shadow-lg hover:shadow-emerald-500/25 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed mt-6"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  در حال ورود...
                </div>
              ) : (
                "ورود به پنل مدیریت"
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-xs text-zinc-600">
              در صورت مشکل در ورود با مدیر سیستم تماس بگیرید
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}