// src/pages/Staff.jsx

import { useEffect, useState, useMemo } from "react"
import Swal from "sweetalert2"
import { IoPeopleOutline, IoTimeOutline, IoListOutline, IoPlayOutline, IoStopOutline, IoTrashOutline, IoCardOutline } from "react-icons/io5"

const PERSIAN_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"
]

export default function Staff() {
  const [activeTab, setActiveTab] = useState("staff") 
  const [staffList, setStaffList] = useState([])
  const [sessions, setSessions] = useState([])
  const [logs, setLogs] = useState([])
  const [activeSession, setActiveSession] = useState(null)
  
  const [loading, setLoading] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(new Date().toLocaleDateString('fa-IR-u-nu-latn').split('/')[1] - 1) 

  // Add Staff Modal
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [formData, setFormData] = useState({ fullName: "", phone: "", nationalId: "", address: "" })

  // Start Shift Modal
  const [isStartOpen, setIsStartOpen] = useState(false)
  const [shiftData, setShiftData] = useState({ staffId: "" })

  useEffect(() => {
    loadData()
    window.addEventListener('logUpdate', loadData)
    return () => window.removeEventListener('logUpdate', loadData)
  }, [])

  async function loadData() {
    setLoading(true)
    try {
      const [staffRes, sessRes, actRes, logsRes] = await Promise.all([
        window.api.staffList(),
        window.api.sessionList(),
        window.api.sessionGetActive(),
        window.api.logsList()
      ])
      setStaffList(staffRes || [])
      setSessions(sessRes || [])
      setActiveSession(actRes || null)
      setLogs(logsRes || [])
    } finally {
      setLoading(false)
    }
  }

  async function handleAddStaff() {
    if (!formData.fullName) return Swal.fire({ icon: "error", title: "نام الزامی است", background: '#18181b', color: '#fff' })
    
    setLoading(true)
    try {
      await window.api.staffCreate(formData)
      setIsAddOpen(false)
      loadData()
      Swal.fire({ icon: "success", title: "پرسنل افزوده شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  // تابع شارژ کیف پول (ماهانه / دوره‌ای) توسط مدیریت
  async function handleChargeWallet(staff) {
    Swal.fire({
      title: `شارژ کیف پول ${staff.fullName}`,
      text: `موجودی فعلی: ${Number(staff.walletBalance).toLocaleString()} تومان`,
      input: "number",
      inputPlaceholder: "مبلغ شارژ به تومان را وارد کنید...",
      showCancelButton: true,
      confirmButtonText: "تایید و افزایش موجودی",
      cancelButtonText: "انصراف",
      confirmButtonColor: "#10b981",
      background: '#1a1a1a', color: '#fff',
      preConfirm: (value) => {
        const amt = Number(value)
        if (!amt || amt <= 0) {
          Swal.showValidationMessage("مبلغ وارد شده نامعتبر است")
          return false
        }
        return amt
      }
    }).then(async (result) => {
      if (result.isConfirmed && result.value) {
        setLoading(true)
        try {
          const res = await window.api.staffChargeWallet(staff.id, result.value)
          if (res.ok) {
            loadData()
            window.dispatchEvent(new Event('shiftUpdate'))
            Swal.fire({ icon: "success", title: "کیف پول شارژ شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
          }
        } finally {
          setLoading(false)
        }
      }
    })
  }

  async function handleStartShift() {
    if (!shiftData.staffId) return Swal.fire({ icon: "error", title: "انتخاب کارمند الزامی است", background: '#18181b', color: '#fff' })
    
    setLoading(true)
    try {
      const res = await window.api.sessionStart(shiftData.staffId)
      if (!res.ok) throw new Error(res.error)
      
      setIsStartOpen(false)
      loadData()
      window.dispatchEvent(new Event('shiftUpdate')) 
      Swal.fire({ icon: "success", title: "شیفت با موفقیت آغاز شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
    } catch (e) {
      Swal.fire({ icon: "error", title: e.message, background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  async function handleEndShift() {
    Swal.fire({
      title: "پایان شیفت و بستن صندوق",
      text: "آیا از پایان شیفت مطمئن هستید؟",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "بله، شیفت بسته شود",
      cancelButtonText: "انصراف",
      confirmButtonColor: "#ef4444",
      background: '#1a1a1a', color: '#fff'
    }).then(async (result) => {
      if (result.isConfirmed) {
        setLoading(true)
        try {
          await window.api.sessionEnd(activeSession.id)
          loadData()
          window.dispatchEvent(new Event('shiftUpdate'))
          Swal.fire({ icon: "success", title: "صندوق بسته شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
        } finally {
          setLoading(false)
        }
      }
    })
  }

  async function handleDeleteStaff(id) {
    if(confirm("آیا از حذف این پرسنل و تمامی لاگ‌های آن مطمئن هستید؟")) {
      await window.api.staffDelete(id)
      loadData()
    }
  }

  const filteredSessions = useMemo(() => {
    return sessions.filter(s => {
      const pMonth = new Date(s.startTime).toLocaleDateString('fa-IR-u-nu-latn').split('/')[1] - 1
      return pMonth === Number(selectedMonth)
    })
  }, [sessions, selectedMonth])

  const monthlyStats = useMemo(() => {
    const stats = {}
    filteredSessions.forEach(s => {
      if (!stats[s.staff.fullName]) stats[s.staff.fullName] = 0
      stats[s.staff.fullName] += (s.workHours || 0)
    })
    return stats
  }, [filteredSessions])

  // پیدا کردن موجودی کیف پول کارمند انتخاب شده برای پیش‌نمایش در مودال
  const selectedStaffWallet = useMemo(() => {
    if (!shiftData.staffId) return 0
    const found = staffList.find(s => s.id === Number(shiftData.staffId))
    return found ? found.walletBalance : 0
  }, [shiftData.staffId, staffList])

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">مدیریت پرسنل و شیفت‌ها</h1>
          <div className="text-sm text-zinc-400 mt-2">کنترل ورود و خروج، موجودی ثابت و لاگ زنده سیستم</div>
        </div>

        <div className="bg-zinc-900/80 border border-white/10 rounded-2xl p-2 flex items-center gap-4 shadow-xl">
          {activeSession ? (
            <>
              <div className="px-4">
                <div className="text-xs text-zinc-400">شیفت فعال:</div>
                <div className="text-sm font-bold text-emerald-400">{activeSession.staff.fullName}</div>
              </div>
              <button onClick={handleEndShift} className="flex items-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 px-4 py-2.5 rounded-xl text-sm font-bold transition-all border border-red-500/20">
                <IoStopOutline size={18} /> بستن شیفت
              </button>
            </>
          ) : (
            <button onClick={() => { setShiftData({ staffId: "" }); setIsStartOpen(true) }} className="flex items-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 px-6 py-2.5 rounded-xl text-sm font-bold transition-all border border-emerald-500/20 w-full sm:w-auto">
              <IoPlayOutline size={18} /> شروع کار (باز کردن صندوق)
            </button>
          )}
        </div>
      </div>

      {/* TABS */}
      <div className="flex gap-2 mb-6 border-b border-white/10 pb-4 overflow-x-auto">
        <button onClick={() => setActiveTab("staff")} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${activeTab === "staff" ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20" : "bg-white/5 text-zinc-400 hover:text-white"}`}>
          <IoPeopleOutline size={18} /> لیست کارکنان
        </button>
        <button onClick={() => setActiveTab("sessions")} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${activeTab === "sessions" ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20" : "bg-white/5 text-zinc-400 hover:text-white"}`}>
          <IoTimeOutline size={18} /> ورود و خروج / کارکرد
        </button>
        <button onClick={() => setActiveTab("logs")} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${activeTab === "logs" ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20" : "bg-white/5 text-zinc-400 hover:text-white"}`}>
          <IoListOutline size={18} /> لاگ فعالیت‌های سیستم
        </button>
      </div>

      {/* TAB CONTENT: STAFF */}
      {activeTab === "staff" && (
        <div className="space-y-6 animate-in fade-in">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-white">پرسنل مجموعه</h2>
            <button onClick={() => { setFormData({ fullName: "", phone: "", nationalId: "", address: "" }); setIsAddOpen(true) }} className="px-4 py-2 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-all text-sm">
              + افزودن کارمند
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {staffList.map(staff => (
              <div key={staff.id} className="bg-zinc-900/50 border border-white/5 rounded-3xl p-5 relative group flex flex-col justify-between min-h-[220px]">
                <div className="absolute top-4 right-4 bg-blue-500/10 text-blue-400 p-2 rounded-xl"><IoPeopleOutline size={20} /></div>
                <button onClick={() => handleDeleteStaff(staff.id)} className="absolute top-4 left-4 text-zinc-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 p-2">
                  <IoTrashOutline size={18} />
                </button>
                <div className="mt-8">
                  <h3 className="text-lg font-bold text-white">{staff.fullName}</h3>
                  <div className="text-xs text-zinc-400 mt-2 space-y-1">
                    <div>کد ملی: <span className="text-zinc-300 font-mono">{staff.nationalId || "ثبت نشده"}</span></div>
                    <div>تماس: <span className="text-zinc-300 font-mono">{staff.phone || "ثبت نشده"}</span></div>
                  </div>
                </div>

                {/* نمایش کیف پول و دکمه شارژ ماهانه */}
                <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
                  <div className="text-xs text-zinc-400">
                    اعتبار کیف پول: <span className="text-emerald-400 font-bold font-mono block text-sm mt-0.5">{Number(staff.walletBalance).toLocaleString("fa-IR")} تومان</span>
                  </div>
                  <button onClick={() => handleChargeWallet(staff)} className="px-3 py-1.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 text-xs font-bold rounded-xl transition-all flex items-center gap-1">
                    <IoCardOutline size={14} /> شارژ ماهانه
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT: SESSIONS & HOURS */}
      {activeTab === "sessions" && (
        <div className="space-y-6 animate-in fade-in">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-zinc-900/30 p-4 rounded-2xl border border-white/5">
            <h2 className="text-lg font-bold text-white">گزارش کارکرد ماهانه</h2>
            <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className="bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-white outline-none min-w-[200px]">
              {PERSIAN_MONTHS.map((m, i) => <option key={i} value={i} className="bg-zinc-900">{m}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-3xl border border-white/10 bg-zinc-900/50 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-zinc-950/50 text-zinc-400">
                    <tr>
                      <th className="p-4">پرسنل</th>
                      <th className="p-4 text-center">ورود</th>
                      <th className="p-4 text-center">خروج</th>
                      <th className="p-4 text-center">کارکرد شیفت</th>
                      <th className="p-4 text-center">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredSessions.map(sess => (
                      <tr key={sess.id} className="hover:bg-white/[0.02]">
                        <td className="p-4 font-bold text-white">{sess.staff.fullName}</td>
                        <td className="p-4 text-center text-zinc-300 font-mono text-xs" dir="ltr">{new Date(sess.startTime).toLocaleString('fa-IR')}</td>
                        <td className="p-4 text-center text-zinc-300 font-mono text-xs" dir="ltr">{sess.endTime ? new Date(sess.endTime).toLocaleString('fa-IR') : "—"}</td>
                        <td className="p-4 text-center font-bold text-blue-400">{sess.workHours ? `${sess.workHours} ساعت` : "—"}</td>
                        <td className="p-4 text-center">
                          {sess.status === "OPEN" ? <span className="bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded text-[10px]">در حال کار</span> : <span className="bg-zinc-800 text-zinc-400 px-2 py-1 rounded text-[10px]">پایان یافته</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-zinc-900/50 p-6 h-fit">
              <h3 className="text-sm font-bold text-zinc-300 mb-4 border-b border-white/5 pb-3">جمع ساعت کارکرد ({PERSIAN_MONTHS[selectedMonth]})</h3>
              <div className="space-y-3">
                {Object.entries(monthlyStats).map(([name, hours]) => (
                  <div key={name} className="flex justify-between items-center bg-black/30 p-3 rounded-xl border border-white/5">
                    <span className="text-white font-medium">{name}</span>
                    <span className="text-emerald-400 font-bold font-mono">{hours.toFixed(2)} ساعت</span>
                  </div>
                ))}
                {Object.keys(monthlyStats).length === 0 && <div className="text-center text-zinc-500 py-4 text-xs">در این ماه کارکردی ثبت نشده</div>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: LOGS */}
      {activeTab === "logs" && (
        <div className="rounded-3xl border border-white/10 bg-zinc-900/50 overflow-hidden animate-in fade-in">
          <div className="px-6 py-5 border-b border-white/5 bg-white/[0.02]">
            <h2 className="font-medium text-zinc-200">تاریخچه دقیق سیستم (Audit Log)</h2>
          </div>
          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-sm text-right">
              <thead className="bg-zinc-950/50 text-zinc-400 sticky top-0 backdrop-blur-md">
                <tr>
                  <th className="p-4 w-48">زمان</th>
                  <th className="p-4 w-40">کاربر / پرسنل</th>
                  <th className="p-4 w-32">بخش</th>
                  <th className="p-4">شرح فعالیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {logs.map(log => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="p-4 text-zinc-400 font-mono text-xs" dir="ltr">{new Date(log.createdAt).toLocaleString('fa-IR')}</td>
                    <td className="p-4 font-bold text-blue-300">{log.staff.fullName}</td>
                    <td className="p-4"><span className="bg-white/5 px-2 py-1 rounded border border-white/10 text-[10px] text-zinc-300">{log.actionType}</span></td>
                    <td className="p-4 text-zinc-300">{log.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD STAFF MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-[32px] bg-zinc-950 border border-white/10 p-8 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">افزودن کارمند جدید</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-2">نام و نام خانوادگی *</label>
                <input value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-blue-500/50" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-2">شماره تماس</label>
                  <input value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none font-mono text-left" dir="ltr" />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-2">کد ملی</label>
                  <input value={formData.nationalId} onChange={e => setFormData({...formData, nationalId: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none font-mono text-left" dir="ltr" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-2">آدرس</label>
                <textarea rows={2} value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none resize-none" />
              </div>
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={() => setIsAddOpen(false)} className="flex-1 py-3 rounded-2xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={handleAddStaff} disabled={loading} className="flex-1 py-3 rounded-2xl bg-blue-600 text-white font-bold">ذخیره کارمند</button>
            </div>
          </div>
        </div>
      )}

      {/* START SHIFT MODAL */}
      {isStartOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-[32px] bg-zinc-950 border border-emerald-500/20 p-8 shadow-2xl">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-500/20"><IoPlayOutline size={30} /></div>
              <h2 className="text-xl font-bold text-white">شروع کار (باز کردن صندوق)</h2>
              <p className="text-xs text-zinc-400 mt-2">با انتخاب پرسنل، موجودی کیف پول مصوب کارمند تخصیص می‌یابد.</p>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-2">انتخاب صندوقدار (پرسنل) *</label>
                <select value={shiftData.staffId} onChange={e => setShiftData({ staffId: e.target.value })} className="w-full bg-black/50 border border-white/10 rounded-2xl px-4 py-3.5 text-white outline-none cursor-pointer appearance-none">
                  <option value="" className="bg-zinc-900">انتخاب کنید...</option>
                  {staffList.map(s => <option key={s.id} value={s.id} className="bg-zinc-900">{s.fullName}</option>)}
                </select>
              </div>

              {/* نمایش هوشمند موجودی کیف پول مصوب برای کارمند انتخاب شده */}
              {shiftData.staffId && (
                <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 text-center">
                  <div className="text-xs text-zinc-400 mb-1">اعتبار زنده و قابل تخصیص کیف پول:</div>
                  <div className="text-2xl font-black text-emerald-400 font-mono">
                    {selectedStaffWallet.toLocaleString("fa-IR")} تومان
                  </div>
                </div>
              )}
            </div>
            
            <div className="flex gap-3 mt-8">
              <button onClick={() => setIsStartOpen(false)} className="flex-1 py-3.5 rounded-2xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={handleStartShift} disabled={loading || !shiftData.staffId} className="flex-1 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-lg shadow-emerald-900/50 transition-all">تایید و شروع شیفت</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}