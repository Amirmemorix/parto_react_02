// src/components/SplashScreen.jsx

import { useEffect, useState } from "react"

export default function SplashScreen({ onFinish }) {
  const [progress, setProgress] = useState(0)
  const [fadeOut, setFadeOut] = useState(false)

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval)
          setFadeOut(true)
          setTimeout(() => {
            onFinish()
          }, 500)
          return 100
        }
        return prev + 1
      })
    }, 50)

    return () => clearInterval(interval)
  }, [onFinish])

  return (
    <div className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-black transition-opacity duration-700 ${fadeOut ? "opacity-0" : "opacity-100"}`}>
      {/* لوگو با انیمیشن */}
      <div className="relative mb-8 group">
        {/* هاله متحرک دور لوگو */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-r from-emerald-500/20 to-blue-500/20 blur-2xl animate-ping" />
        <div className="absolute inset-0 rounded-full bg-gradient-to-r from-emerald-500/30 to-blue-500/30 blur-xl animate-pulse" />
        
        {/* لوگو با انیمیشن نرم */}
        <div className="relative w-36 h-36 flex items-center justify-center animate-float">
          <img 
            src="./icon.ico" 
            alt="Logo" 
            className="w-full h-full object-contain drop-shadow-2xl"
          />
        </div>
      </div>

      {/* نام برنامه */}
      <h1 className="text-3xl font-extrabold bg-gradient-to-r from-emerald-400 to-blue-400 bg-clip-text text-transparent mb-2 text-center px-4 animate-fadeIn">
        سیستم مدیریت کافه و رستوران پرتو
      </h1>
      <p className="text-zinc-500 text-sm mb-8 animate-fadeIn delay-100">سیستم سازی با یک کلیک</p>

      {/* نوار پیشرفت */}
      <div className="w-64 h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div 
          className="h-full bg-gradient-to-r from-emerald-500 to-blue-500 rounded-full transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* درصد */}
      <p className="text-xs text-zinc-500 mt-3">{progress}%</p>

      {/* نسخه */}
      <div className="absolute bottom-10 left-0 right-0 text-center">
        <p className="text-[10px] text-zinc-600">نسخه 0.15.27</p>
      </div>

      {/* دایره‌های تزئینی */}
      <div className="absolute top-20 left-10 w-32 h-32 rounded-full bg-emerald-500/5 blur-2xl animate-pulse" />
      <div className="absolute bottom-20 right-10 w-40 h-40 rounded-full bg-blue-500/5 blur-2xl animate-pulse delay-300" />
    </div>
  )
}