// src/pages/Staff.jsx

import { useEffect, useState } from "react"
import Swal from "sweetalert2"
import { 
  IoPersonAddOutline, 
  IoTrashOutline, 
  IoCreateOutline,
  IoTimeOutline,
  IoCalendarOutline,
  IoCashOutline,
  IoCheckmarkCircleOutline,
  IoCloseOutline,
  IoRefreshOutline,
  IoAddOutline,
  IoGlobeOutline,
  IoCloudOfflineOutline
} from "react-icons/io5"
import { useAuth } from "../context/AuthContext"

export default function Staff() {
  const { user, isOnline: contextIsOnline } = useAuth()
  const [activeTab, setActiveTab] = useState("staff")
  const [loading, setLoading] = useState(false)
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  
  // ============== STAFF ==============
  const [staffList, setStaffList] = useState([])
  const [showStaffModal, setShowStaffModal] = useState(false)
  const [editingStaff, setEditingStaff] = useState(null)
  const [staffForm, setStaffForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    position: "",
    hourlyWage: "",
    monthlySalary: "",
    payType: "hourly",
    isActive: true
  })

  // ============== SHIFTS ==============
  const [shiftsList, setShiftsList] = useState([])
  const [showShiftModal, setShowShiftModal] = useState(false)
  const [editingShift, setEditingShift] = useState(null)
  const [shiftForm, setShiftForm] = useState({
    name: "",
    startTime: "09:00",
    endTime: "17:00",
    description: "",
    isActive: true
  })

  // ============== ATTENDANCE ==============
  const [attendanceList, setAttendanceList] = useState([])
  const [showAttendanceModal, setShowAttendanceModal] = useState(false)
  const [attendanceForm, setAttendanceForm] = useState({
    staffId: "",
    shiftId: "",
    status: "present",
    note: ""
  })

  // ============== SALARY ==============
  const [salaryList, setSalaryList] = useState([])
  const [showSalaryModal, setShowSalaryModal] = useState(false)
  const [selectedStaffForSalary, setSelectedStaffForSalary] = useState(null)
  const [salaryCalculation, setSalaryCalculation] = useState(null)
  const [salaryForm, setSalaryForm] = useState({
    bonus: 0,
    deduction: 0,
    description: ""
  })

  // فقط مدیر آنلاین می‌تواند حقوق ببیند
  const userRole = user?.role || ""
  const canViewSalary = (contextIsOnline || isOnline) && userRole === "admin"

  // دریافت نقش کاربر و وضعیت آنلاین
  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    loadStaff()
    loadShifts()
    loadAttendance()
    loadSalary()
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [canViewSalary])

  // ============== LOAD DATA ==============
  async function loadStaff() {
    setLoading(true)
    try {
      const res = await window.api.staffList()
      setStaffList(res || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function loadShifts() {
    try {
      const res = await window.api.shiftsList()
      setShiftsList(res || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function loadAttendance() {
    try {
      const res = await window.api.attendanceList({})
      setAttendanceList(res || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function loadSalary() {
    if (!canViewSalary) return
    try {
      const res = await window.api.salaryList({})
      setSalaryList(res || [])
    } catch (err) {
      console.error(err)
    }
  }

  // ============== STAFF CRUD ==============
  function openAddStaff() {
    setEditingStaff(null)
    setStaffForm({
      fullName: "",
      phone: "",
      email: "",
      position: "",
      hourlyWage: "",
      monthlySalary: "",
      payType: "hourly",
      isActive: true
    })
    setShowStaffModal(true)
  }

  function openEditStaff(staff) {
    setEditingStaff(staff)
    setStaffForm({
      fullName: staff.fullName,
      phone: staff.phone || "",
      email: staff.email || "",
      position: staff.position,
      hourlyWage: String(staff.hourlyWage),
      monthlySalary: String(staff.monthlySalary),
      payType: staff.payType,
      isActive: staff.isActive
    })
    setShowStaffModal(true)
  }

  async function saveStaff() {
    if (!staffForm.fullName.trim()) {
      Swal.fire({ icon: "error", title: "نام و نام خانوادگی الزامی است", background: "#1a1a1a", color: "#fff" })
      return
    }

    setLoading(true)
    try {
      const data = {
        fullName: staffForm.fullName.trim(),
        phone: staffForm.phone || null,
        email: staffForm.email || null,
        position: staffForm.position || "کارمند",
        hourlyWage: Number(staffForm.hourlyWage) || 0,
        monthlySalary: Number(staffForm.monthlySalary) || 0,
        payType: staffForm.payType,
        isActive: staffForm.isActive
      }

      if (editingStaff) {
        await window.api.staffUpdate(editingStaff.id, data)
        Swal.fire({ icon: "success", title: "ویرایش شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      } else {
        await window.api.staffCreate(data)
        Swal.fire({ icon: "success", title: "کارمند اضافه شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      }
      setShowStaffModal(false)
      await loadStaff()
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا", text: err.message, background: "#1a1a1a", color: "#fff" })
    } finally {
      setLoading(false)
    }
  }

async function deleteStaff(staff) {
  const result = await Swal.fire({
    title: "حذف کارمند",
    text: `آیا از حذف ${staff.fullName} مطمئن هستید؟`,
    html: `<p class="text-red-400 text-sm">تمام سوابق حضور و غیاب و حقوق این کارمند نیز حذف خواهد شد.</p>`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "بله، حذف کن",
    cancelButtonText: "انصراف",
    confirmButtonColor: "#ef4444",
    background: "#1a1a1a",
    color: "#fff"
  })
  
  if (result.isConfirmed) {
    setLoading(true)
    try {
      const res = await window.api.staffDelete(staff.id)
      if (res?.ok) {
        await loadStaff()
        Swal.fire({ icon: "success", title: "حذف شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      } else {
        Swal.fire({ icon: "error", title: "خطا", text: res?.error || "خطا در حذف", background: "#1a1a1a", color: "#fff" })
      }
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا", text: err.message, background: "#1a1a1a", color: "#fff" })
    } finally {
      setLoading(false)
    }
  }
}

  // ============== SHIFTS CRUD ==============
  function openAddShift() {
    setEditingShift(null)
    setShiftForm({ name: "", startTime: "09:00", endTime: "17:00", description: "", isActive: true })
    setShowShiftModal(true)
  }

  function openEditShift(shift) {
    setEditingShift(shift)
    setShiftForm({
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      description: shift.description || "",
      isActive: shift.isActive
    })
    setShowShiftModal(true)
  }

  async function saveShift() {
    if (!shiftForm.name.trim()) {
      Swal.fire({ icon: "error", title: "نام شیفت الزامی است", background: "#1a1a1a", color: "#fff" })
      return
    }

    setLoading(true)
    try {
      const data = {
        name: shiftForm.name.trim(),
        startTime: shiftForm.startTime,
        endTime: shiftForm.endTime,
        description: shiftForm.description || null,
        isActive: shiftForm.isActive
      }

      if (editingShift) {
        await window.api.shiftsUpdate(editingShift.id, data)
        Swal.fire({ icon: "success", title: "ویرایش شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      } else {
        await window.api.shiftsCreate(data)
        Swal.fire({ icon: "success", title: "شیفت اضافه شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      }
      setShowShiftModal(false)
      await loadShifts()
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا", text: err.message, background: "#1a1a1a", color: "#fff" })
    } finally {
      setLoading(false)
    }
  }

  async function deleteShift(shift) {
    const result = await Swal.fire({
      title: "حذف شیفت",
      text: `آیا از حذف شیفت ${shift.name} مطمئن هستید؟`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "بله",
      cancelButtonText: "خیر",
      confirmButtonColor: "#ef4444",
      background: "#1a1a1a",
      color: "#fff"
    })
    if (result.isConfirmed) {
      await window.api.shiftsDelete(shift.id)
      await loadShifts()
      Swal.fire({ icon: "success", title: "حذف شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
    }
  }

  // ============== ATTENDANCE ==============
  function openAttendanceModal() {
    setAttendanceForm({ staffId: "", shiftId: "", status: "present", note: "" })
    setShowAttendanceModal(true)
  }

  async function checkIn() {
    if (!attendanceForm.staffId || !attendanceForm.shiftId) {
      Swal.fire({ icon: "error", title: "لطفاً کارمند و شیفت را انتخاب کنید", background: "#1a1a1a", color: "#fff" })
      return
    }

    setLoading(true)
    try {
      await window.api.attendanceCheckIn({
        staffId: Number(attendanceForm.staffId),
        shiftId: Number(attendanceForm.shiftId),
        status: attendanceForm.status,
        note: attendanceForm.note || null
      })
      Swal.fire({ icon: "success", title: "ورود ثبت شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      setShowAttendanceModal(false)
      await loadAttendance()
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا", text: err.message, background: "#1a1a1a", color: "#fff" })
    } finally {
      setLoading(false)
    }
  }

  async function checkOut(attendanceId) {
    const result = await Swal.fire({
      title: "ثبت خروج",
      text: "آیا از ثبت خروج مطمئن هستید؟",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "بله",
      cancelButtonText: "خیر",
      background: "#1a1a1a",
      color: "#fff"
    })
    if (result.isConfirmed) {
      setLoading(true)
      try {
        await window.api.attendanceCheckOut(attendanceId)
        Swal.fire({ icon: "success", title: "خروج ثبت شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
        await loadAttendance()
      } catch (err) {
        Swal.fire({ icon: "error", title: "خطا", text: err.message, background: "#1a1a1a", color: "#fff" })
      } finally {
        setLoading(false)
      }
    }
  }

  // ============== SALARY ==============
  async function calculateSalary(staff) {
    if (!canViewSalary) {
      Swal.fire({ icon: "error", title: "دسترسی محدود", text: "شما مجوز مشاهده حقوق را ندارید", background: "#1a1a1a", color: "#fff" })
      return
    }
    
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1

    setLoading(true)
    try {
      const res = await window.api.salaryCalculate(staff.id, year, month)
      setSelectedStaffForSalary(staff)
      setSalaryCalculation(res)
      setSalaryForm({ bonus: 0, deduction: 0, description: "" })
      setShowSalaryModal(true)
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا", text: err.message, background: "#1a1a1a", color: "#fff" })
    } finally {
      setLoading(false)
    }
  }

  async function saveSalary() {
    if (!salaryCalculation) return

    setLoading(true)
    try {
      const netAmount = salaryCalculation.baseAmount + salaryForm.bonus - salaryForm.deduction
      await window.api.salarySave({
        staffId: selectedStaffForSalary.id,
        year: salaryCalculation.year,
        month: salaryCalculation.month,
        totalHours: salaryCalculation.totalHours,
        baseAmount: salaryCalculation.baseAmount,
        bonus: salaryForm.bonus,
        deduction: salaryForm.deduction,
        netAmount: netAmount,
        description: salaryForm.description || null,
        status: "pending"
      })
      Swal.fire({ icon: "success", title: "حقوق محاسبه شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
      setShowSalaryModal(false)
      await loadSalary()
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا", text: err.message, background: "#1a1a1a", color: "#fff" })
    } finally {
      setLoading(false)
    }
  }

  async function paySalary(salary) {
    if (!canViewSalary) return
    
    const result = await Swal.fire({
      title: "تسویه حقوق",
      text: `آیا از پرداخت حقوق ${salary.staff?.fullName} مطمئن هستید؟`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "بله، پرداخت شد",
      cancelButtonText: "خیر",
      background: "#1a1a1a",
      color: "#fff"
    })
    if (result.isConfirmed) {
      await window.api.salaryPay(salary.id)
      await loadSalary()
      Swal.fire({ icon: "success", title: "پرداخت ثبت شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
    }
  }

  function getStatusBadge(status) {
    switch (status) {
      case "present": return <span className="px-2 py-1 rounded-full text-xs bg-emerald-500/20 text-emerald-400">حاضر</span>
      case "absent": return <span className="px-2 py-1 rounded-full text-xs bg-red-500/20 text-red-400">غایب</span>
      case "late": return <span className="px-2 py-1 rounded-full text-xs bg-yellow-500/20 text-yellow-400">تأخیر</span>
      case "vacation": return <span className="px-2 py-1 rounded-full text-xs bg-blue-500/20 text-blue-400">مرخصی</span>
      case "sick": return <span className="px-2 py-1 rounded-full text-xs bg-purple-500/20 text-purple-400">بیماری</span>
      default: return <span className="px-2 py-1 rounded-full text-xs bg-zinc-500/20 text-zinc-400">نامشخص</span>
    }
  }

  function getPayTypeLabel(payType) {
    switch (payType) {
      case "hourly": return "ساعتی"
      case "monthly": return "ماهانه"
      case "contract": return "قراردادی"
      default: return payType
    }
  }

  const onlineStatus = contextIsOnline || isOnline

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-white">مدیریت کارکنان</h1>
          <div className="text-sm text-zinc-400 mt-1">مدیریت شیفت‌ها، حضور و غیاب و حقوق</div>
        </div>
        
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-white/10 pb-2 overflow-auto no-scrollbar">
        <button
          onClick={() => setActiveTab("staff")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
            activeTab === "staff" ? "bg-blue-600 text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
        >
          <IoPersonAddOutline size={18} />
          کارکنان
          <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">{staffList.length}</span>
        </button>
        <button
          onClick={() => setActiveTab("shifts")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
            activeTab === "shifts" ? "bg-emerald-600 text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
        >
          <IoTimeOutline size={18} />
          شیفت‌ها
          <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">{shiftsList.length}</span>
        </button>
        <button
          onClick={() => setActiveTab("attendance")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
            activeTab === "attendance" ? "bg-purple-600 text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"
          }`}
        >
          <IoCalendarOutline size={18} />
          حضور و غیاب
        </button>
        {canViewSalary && (
          <button
            onClick={() => setActiveTab("salary")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${
              activeTab === "salary" ? "bg-orange-600 text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <IoCashOutline size={18} />
            حقوق
          </button>
        )}
      </div>

      {/* ============== ادامه کد (همان کد قبلی از اینجا به بعد) ============== */}
      {/* STAFF TABLE */}
      {activeTab === "staff" && (
        <div>
          <div className="flex justify-end mb-4">
            <button onClick={openAddStaff} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm">
              <IoPersonAddOutline className="inline ml-1" />
              کارمند جدید
            </button>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-950/60 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-zinc-300">
                  <tr>
                    <th className="p-4 text-right font-semibold">نام</th>
                    <th className="p-4 text-right font-semibold">سمت</th>
                    <th className="p-4 text-right font-semibold">نوع حقوق</th>
                    <th className="p-4 text-right font-semibold">مبلغ</th>
                    <th className="p-4 text-right font-semibold">وضعیت</th>
                    <th className="p-4 text-center font-semibold">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {staffList.map((staff) => (
                    <tr key={staff.id} className="border-t border-white/10 hover:bg-white/[0.03]">
                      <td className="p-4 text-zinc-100 font-medium">{staff.fullName}</td>
                      <td className="p-4 text-zinc-400">{staff.position}</td>
                      <td className="p-4 text-zinc-400">{getPayTypeLabel(staff.payType)}</td>
                      <td className="p-4 text-emerald-400">
                        {staff.payType === "hourly" 
                          ? `${staff.hourlyWage.toLocaleString()} تومان/ساعت`
                          : `${staff.monthlySalary.toLocaleString()} تومان/ماه`}
                       </td>
                      <td className="p-4">
                        {staff.isActive 
                          ? <span className="px-2 py-1 rounded-full text-xs bg-emerald-500/20 text-emerald-400">فعال</span>
                          : <span className="px-2 py-1 rounded-full text-xs bg-red-500/20 text-red-400">غیرفعال</span>}
                       </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => openEditStaff(staff)} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-yellow-200 text-xs">
                            <IoCreateOutline className="inline ml-1" /> ویرایش
                          </button>
                          <button onClick={() => deleteStaff(staff)} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-red-200 text-xs">
                            <IoTrashOutline className="inline ml-1" /> حذف
                          </button>
                        </div>
                       </td>
                    </tr>
                  ))}
                  {staffList.length === 0 && (
                    <tr><td colSpan={6} className="p-10 text-center text-zinc-400">کارمندی ثبت نشده</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SHIFTS TABLE */}
      {activeTab === "shifts" && (
        <div>
          <div className="flex justify-end mb-4">
            <button onClick={openAddShift} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm">
              <IoAddOutline className="inline ml-1" />
              شیفت جدید
            </button>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-950/60 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-zinc-300">
                  <tr>
                    <th className="p-4 text-right font-semibold">نام شیفت</th>
                    <th className="p-4 text-right font-semibold">ساعت شروع</th>
                    <th className="p-4 text-right font-semibold">ساعت پایان</th>
                    <th className="p-4 text-right font-semibold">توضیحات</th>
                    <th className="p-4 text-right font-semibold">وضعیت</th>
                    <th className="p-4 text-center font-semibold">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {shiftsList.map((shift) => (
                    <tr key={shift.id} className="border-t border-white/10 hover:bg-white/[0.03]">
                      <td className="p-4 text-zinc-100 font-medium">{shift.name}</td>
                      <td className="p-4 text-zinc-400">{shift.startTime}</td>
                      <td className="p-4 text-zinc-400">{shift.endTime}</td>
                      <td className="p-4 text-zinc-400">{shift.description || "—"}</td>
                      <td className="p-4">
                        {shift.isActive 
                          ? <span className="px-2 py-1 rounded-full text-xs bg-emerald-500/20 text-emerald-400">فعال</span>
                          : <span className="px-2 py-1 rounded-full text-xs bg-red-500/20 text-red-400">غیرفعال</span>}
                       </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => openEditShift(shift)} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-yellow-200 text-xs">
                            <IoCreateOutline className="inline ml-1" /> ویرایش
                          </button>
                          <button onClick={() => deleteShift(shift)} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-red-200 text-xs">
                            <IoTrashOutline className="inline ml-1" /> حذف
                          </button>
                        </div>
                       </td>
                    </tr>
                  ))}
                  {shiftsList.length === 0 && (
                    <tr><td colSpan={6} className="p-10 text-center text-zinc-400">شیفتی ثبت نشده</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ATTENDANCE TABLE */}
      {activeTab === "attendance" && (
        <div>
          <div className="flex justify-end mb-4">
            <button onClick={openAttendanceModal} className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm">
              <IoCalendarOutline className="inline ml-1" />
              ثبت ورود
            </button>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-950/60 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-zinc-300">
                  <tr>
                    <th className="p-4 text-right font-semibold">کارمند</th>
                    <th className="p-4 text-right font-semibold">شیفت</th>
                    <th className="p-4 text-right font-semibold">تاریخ</th>
                    <th className="p-4 text-right font-semibold">ورود</th>
                    <th className="p-4 text-right font-semibold">خروج</th>
                    <th className="p-4 text-right font-semibold">ساعت کاری</th>
                    <th className="p-4 text-right font-semibold">وضعیت</th>
                    <th className="p-4 text-center font-semibold">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceList.map((att) => (
                    <tr key={att.id} className="border-t border-white/10 hover:bg-white/[0.03]">
                      <td className="p-4 text-zinc-100">{att.staff?.fullName}</td>
                      <td className="p-4 text-zinc-400">{att.shift?.name}</td>
                      <td className="p-4 text-zinc-400">{new Date(att.date).toLocaleDateString("fa-IR")}</td>
                      <td className="p-4 text-zinc-400">{new Date(att.checkIn).toLocaleTimeString("fa-IR")}</td>
                      <td className="p-4 text-zinc-400">{att.checkOut ? new Date(att.checkOut).toLocaleTimeString("fa-IR") : "—"}</td>
                      <td className="p-4 text-emerald-400">{att.workHours ? `${att.workHours} ساعت` : "—"}</td>
                      <td className="p-4">{getStatusBadge(att.status)}</td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          {!att.checkOut && (
                            <button onClick={() => checkOut(att.id)} className="px-3 py-2 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 text-xs">
                              <IoCheckmarkCircleOutline className="inline ml-1" /> خروج
                            </button>
                          )}
                        </div>
                       </td>
                     </tr>
                  ))}
                  {attendanceList.length === 0 && (
                    <tr><td colSpan={8} className="p-10 text-center text-zinc-400">ثبتی وجود ندارد</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SALARY TABLE - فقط برای مدیر آنلاین */}
      {canViewSalary && activeTab === "salary" && (
        <div>
          <div className="rounded-3xl border border-white/10 bg-zinc-950/60 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-zinc-300">
                  <tr>
                    <th className="p-4 text-right font-semibold">کارمند</th>
                    <th className="p-4 text-right font-semibold">ماه/سال</th>
                    <th className="p-4 text-right font-semibold">ساعت کاری</th>
                    <th className="p-4 text-right font-semibold">مبلغ پایه</th>
                    <th className="p-4 text-right font-semibold">پاداش</th>
                    <th className="p-4 text-right font-semibold">کسری</th>
                    <th className="p-4 text-right font-semibold">مبلغ نهایی</th>
                    <th className="p-4 text-right font-semibold">وضعیت</th>
                    <th className="p-4 text-center font-semibold">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {salaryList.map((salary) => (
                    <tr key={salary.id} className="border-t border-white/10 hover:bg-white/[0.03]">
                      <td className="p-4 text-zinc-100">{salary.staff?.fullName}</td>
                      <td className="p-4 text-zinc-400">{salary.year}/{salary.month}</td>
                      <td className="p-4 text-zinc-400">{salary.totalHours} ساعت</td>
                      <td className="p-4 text-emerald-400">{salary.baseAmount.toLocaleString()} تومان</td>
                      <td className="p-4 text-green-400">{salary.bonus.toLocaleString()} تومان</td>
                      <td className="p-4 text-red-400">{salary.deduction.toLocaleString()} تومان</td>
                      <td className="p-4 text-white font-bold">{salary.netAmount.toLocaleString()} تومان</td>
                      <td className="p-4">
                        {salary.status === "paid" 
                          ? <span className="px-2 py-1 rounded-full text-xs bg-emerald-500/20 text-emerald-400">پرداخت شده</span>
                          : <span className="px-2 py-1 rounded-full text-xs bg-yellow-500/20 text-yellow-400">در انتظار</span>}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => calculateSalary(salary.staff)} className="px-3 py-2 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 text-blue-200 text-xs">
                            <IoRefreshOutline className="inline ml-1" /> محاسبه
                          </button>
                          {salary.status !== "paid" && (
                            <button onClick={() => paySalary(salary)} className="px-3 py-2 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 text-xs">
                              <IoCashOutline className="inline ml-1" /> تسویه
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {salaryList.length === 0 && (
                    <tr><td colSpan={9} className="p-10 text-center text-zinc-400">هیچ حقوقی ثبت نشده</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============== MODALS (همان کد قبلی) ============== */}
      {/* STAFF MODAL */}
      {showStaffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowStaffModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-white">{editingStaff ? "ویرایش کارمند" : "کارمند جدید"}</h2>
              <button onClick={() => setShowStaffModal(false)} className="text-zinc-400 hover:text-white"><IoCloseOutline size={24} /></button>
            </div>
            <div className="p-5 space-y-4">
              <input type="text" placeholder="نام و نام خانوادگی *" value={staffForm.fullName} onChange={(e) => setStaffForm({...staffForm, fullName: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              <input type="tel" placeholder="شماره تماس" value={staffForm.phone} onChange={(e) => setStaffForm({...staffForm, phone: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              <input type="email" placeholder="ایمیل" value={staffForm.email} onChange={(e) => setStaffForm({...staffForm, email: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              <input type="text" placeholder="سمت" value={staffForm.position} onChange={(e) => setStaffForm({...staffForm, position: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              
              <select value={staffForm.payType} onChange={(e) => setStaffForm({...staffForm, payType: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white">
                <option value="hourly">ساعتی</option>
                <option value="monthly">ماهانه ثابت</option>
              </select>
              
              {staffForm.payType === "hourly" ? (
                <input type="number" placeholder="حقوق ساعتی (تومان)" value={staffForm.hourlyWage} onChange={(e) => setStaffForm({...staffForm, hourlyWage: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              ) : (
                <input type="number" placeholder="حقوق ماهانه (تومان)" value={staffForm.monthlySalary} onChange={(e) => setStaffForm({...staffForm, monthlySalary: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              )}
              
              <label className="flex items-center gap-2 text-zinc-300"><input type="checkbox" checked={staffForm.isActive} onChange={(e) => setStaffForm({...staffForm, isActive: e.target.checked})} className="rounded" /> فعال</label>
            </div>
            <div className="border-t border-white/10 px-5 py-4 flex justify-end gap-2">
              <button onClick={() => setShowStaffModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={saveStaff} disabled={loading} className="px-4 py-2 rounded-xl bg-blue-600 text-white">ذخیره</button>
            </div>
          </div>
        </div>
      )}

      {/* SHIFT MODAL */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowShiftModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-white">{editingShift ? "ویرایش شیفت" : "شیفت جدید"}</h2>
              <button onClick={() => setShowShiftModal(false)} className="text-zinc-400 hover:text-white"><IoCloseOutline size={24} /></button>
            </div>
            <div className="p-5 space-y-4">
              <input type="text" placeholder="نام شیفت *" value={shiftForm.name} onChange={(e) => setShiftForm({...shiftForm, name: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              <div className="flex gap-3"><input type="time" value={shiftForm.startTime} onChange={(e) => setShiftForm({...shiftForm, startTime: e.target.value})} className="flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" /><input type="time" value={shiftForm.endTime} onChange={(e) => setShiftForm({...shiftForm, endTime: e.target.value})} className="flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" /></div>
              <textarea placeholder="توضیحات" value={shiftForm.description} onChange={(e) => setShiftForm({...shiftForm, description: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" rows="2"></textarea>
              <label className="flex items-center gap-2 text-zinc-300"><input type="checkbox" checked={shiftForm.isActive} onChange={(e) => setShiftForm({...shiftForm, isActive: e.target.checked})} className="rounded" /> فعال</label>
            </div>
            <div className="border-t border-white/10 px-5 py-4 flex justify-end gap-2">
              <button onClick={() => setShowShiftModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={saveShift} disabled={loading} className="px-4 py-2 rounded-xl bg-emerald-600 text-white">ذخیره</button>
            </div>
          </div>
        </div>
      )}

      {/* ATTENDANCE MODAL */}
      {showAttendanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowAttendanceModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-white">ثبت ورود</h2>
              <button onClick={() => setShowAttendanceModal(false)} className="text-zinc-400 hover:text-white"><IoCloseOutline size={24} /></button>
            </div>
            <div className="p-5 space-y-4">
              <select value={attendanceForm.staffId} onChange={(e) => setAttendanceForm({...attendanceForm, staffId: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white">
                <option value="">انتخاب کارمند</option>
                {staffList.filter(s => s.isActive).map(s => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <select value={attendanceForm.shiftId} onChange={(e) => setAttendanceForm({...attendanceForm, shiftId: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white">
                <option value="">انتخاب شیفت</option>
                {shiftsList.filter(s => s.isActive).map(s => <option key={s.id} value={s.id}>{s.name} ({s.startTime} - {s.endTime})</option>)}
              </select>
              <select value={attendanceForm.status} onChange={(e) => setAttendanceForm({...attendanceForm, status: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white">
                <option value="present">حاضر</option>
                <option value="late">تأخیر</option>
                <option value="vacation">مرخصی</option>
                <option value="sick">بیماری</option>
              </select>
              <textarea placeholder="توضیحات" value={attendanceForm.note} onChange={(e) => setAttendanceForm({...attendanceForm, note: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" rows="2"></textarea>
            </div>
            <div className="border-t border-white/10 px-5 py-4 flex justify-end gap-2">
              <button onClick={() => setShowAttendanceModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={checkIn} disabled={loading} className="px-4 py-2 rounded-xl bg-purple-600 text-white">ثبت ورود</button>
            </div>
          </div>
        </div>
      )}

      {/* SALARY MODAL - فقط برای مدیر آنلاین */}
      {canViewSalary && showSalaryModal && salaryCalculation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowSalaryModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-white">محاسبه حقوق</h2>
              <button onClick={() => setShowSalaryModal(false)} className="text-zinc-400 hover:text-white"><IoCloseOutline size={24} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-white/5 rounded-xl p-3 space-y-2">
                <div className="flex justify-between"><span className="text-zinc-400">کارمند:</span><span className="text-white">{selectedStaffForSalary?.fullName}</span></div>
                <div className="flex justify-between"><span className="text-zinc-400">ماه/سال:</span><span className="text-white">{salaryCalculation.year}/{salaryCalculation.month}</span></div>
                <div className="flex justify-between"><span className="text-zinc-400">ساعت کاری:</span><span className="text-emerald-400">{salaryCalculation.totalHours} ساعت</span></div>
                <div className="flex justify-between"><span className="text-zinc-400">مبلغ پایه:</span><span className="text-emerald-400">{salaryCalculation.baseAmount.toLocaleString()} تومان</span></div>
              </div>
              <input type="number" placeholder="پاداش (تومان)" value={salaryForm.bonus} onChange={(e) => setSalaryForm({...salaryForm, bonus: Number(e.target.value)})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              <input type="number" placeholder="کسری (تومان)" value={salaryForm.deduction} onChange={(e) => setSalaryForm({...salaryForm, deduction: Number(e.target.value)})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" />
              <textarea placeholder="توضیحات" value={salaryForm.description} onChange={(e) => setSalaryForm({...salaryForm, description: e.target.value})} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white" rows="2"></textarea>
              <div className="bg-emerald-500/10 rounded-xl p-3"><div className="flex justify-between"><span className="text-white">مبلغ نهایی:</span><span className="text-xl font-bold text-emerald-400">{(salaryCalculation.baseAmount + salaryForm.bonus - salaryForm.deduction).toLocaleString()} تومان</span></div></div>
            </div>
            <div className="border-t border-white/10 px-5 py-4 flex justify-end gap-2">
              <button onClick={() => setShowSalaryModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-zinc-300">انصراف</button>
              <button onClick={saveSalary} disabled={loading} className="px-4 py-2 rounded-xl bg-orange-600 text-white">ذخیره حقوق</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}