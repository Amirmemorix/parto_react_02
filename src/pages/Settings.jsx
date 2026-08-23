// src/pages/Settings.jsx

import React from "react";
import {
  IoSettingsOutline,
  IoInformationCircleOutline,
  IoStorefrontOutline,
  IoKeyOutline,
  IoPrintOutline,
  IoSaveOutline,
  IoColorPaletteOutline,
} from "react-icons/io5";

export default function Settings() {
  return (
    <div className="mx-auto max-w-5xl pb-10">
      {/* پیام هشدار استاتیک بودن صفحه */}
      <div className="mb-6 flex items-center gap-3 rounded-2xl border border-yellow-500/30 bg-yellow-500/10 p-4 text-yellow-400 shadow-sm">
        <IoInformationCircleOutline size={24} className="animate-pulse" />
        <div>
          <h3 className="font-bold">توجه: این صفحه فعلاً استاتیک است</h3>
          <p className="mt-0.5 text-sm opacity-80">
            تغییرات در این صفحه ذخیره نمی‌شوند و صرفاً جهت نمایش رابط کاربری (UI) طراحی شده است. اتصال به دیتابیس در آینده اضافه خواهد شد.
          </p>
        </div>
      </div>

      {/* هدر صفحه */}
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white">
            <IoSettingsOutline size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">تنظیمات سیستم</h1>
            <p className="mt-1 text-sm text-zinc-400">مدیریت اطلاعات کافه، لایسنس و چاپگرها</p>
          </div>
        </div>

        <button
          type="button"
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-600/20"
        >
          <IoSaveOutline size={18} />
          ذخیره تغییرات
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ستون راست (فرم‌های اصلی) - دو سوم عرض */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          
          {/* بخش اطلاعات مجموعه */}
          <div className="rounded-3xl border border-white/5 bg-zinc-900/50 p-6 shadow-xl backdrop-blur-sm">
            <div className="mb-5 flex items-center gap-2 border-b border-white/5 pb-4">
              <IoStorefrontOutline size={20} className="text-blue-400" />
              <h2 className="text-lg font-bold text-white">اطلاعات مجموعه</h2>
            </div>
            
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="col-span-2">
                <label className="mb-2 block text-sm font-medium text-zinc-400">نام کافه / رستوران</label>
                <input
                  type="text"
                  defaultValue="کافه اولگا"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-400">شماره تماس</label>
                <input
                  type="text"
                  defaultValue="021-12345678"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-400">کد پستی</label>
                <input
                  type="text"
                  defaultValue="1234567890"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="col-span-2">
                <label className="mb-2 block text-sm font-medium text-zinc-400">آدرس دقیق</label>
                <textarea
                  rows="3"
                  defaultValue="تهران، خیابان اصلی، کوچه فرعی، پلاک ۱"
                  className="w-full resize-none rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                ></textarea>
              </div>
            </div>
          </div>

          {/* بخش تنظیمات فاکتور و مالیات */}
          <div className="rounded-3xl border border-white/5 bg-zinc-900/50 p-6 shadow-xl backdrop-blur-sm">
            <div className="mb-5 flex items-center gap-2 border-b border-white/5 pb-4">
              <IoPrintOutline size={20} className="text-emerald-400" />
              <h2 className="text-lg font-bold text-white">تنظیمات فاکتور و مالیات</h2>
            </div>
            
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-400">درصد مالیات بر ارزش افزوده (%)</label>
                <input
                  type="number"
                  defaultValue="10"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-400">حق سرویس (%)</label>
                <input
                  type="number"
                  defaultValue="0"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="col-span-2">
                <label className="mb-2 block text-sm font-medium text-zinc-400">متن پایین فاکتور (فوتر)</label>
                <input
                  type="text"
                  defaultValue="از اینکه ما را انتخاب کردید سپاسگزاریم"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

        </div>

        {/* ستون چپ (تنظیمات فرعی) - یک سوم عرض */}
        <div className="flex flex-col gap-6">
          
          {/* بخش لایسنس */}
          <div className="rounded-3xl border border-white/5 bg-zinc-900/50 p-6 shadow-xl backdrop-blur-sm">
            <div className="mb-5 flex items-center gap-2 border-b border-white/5 pb-4">
              <IoKeyOutline size={20} className="text-yellow-400" />
              <h2 className="text-lg font-bold text-white">اعتبار و لایسنس</h2>
            </div>
            
            <div className="flex flex-col gap-4">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-center">
                <div className="text-xs font-medium text-emerald-400">وضعیت لایسنس</div>
                <div className="mt-1 font-bold text-emerald-300">فعال و معتبر</div>
              </div>
              
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-400">کد لایسنس نرم‌افزار</label>
                <input
                  type="text"
                  defaultValue="XXXX-YYYY-ZZZZ-1234"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-center font-mono tracking-widest text-white outline-none transition focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500"
                />
              </div>
              
              <button
                type="button"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/10"
              >
                بررسی مجدد لایسنس
              </button>
            </div>
          </div>

          {/* بخش ظاهر برنامه */}
          <div className="rounded-3xl border border-white/5 bg-zinc-900/50 p-6 shadow-xl backdrop-blur-sm">
            <div className="mb-5 flex items-center gap-2 border-b border-white/5 pb-4">
              <IoColorPaletteOutline size={20} className="text-purple-400" />
              <h2 className="text-lg font-bold text-white">ظاهر سیستم</h2>
            </div>
            
            <div className="flex flex-col gap-3">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-3 hover:border-zinc-700">
                <span className="text-sm font-medium text-zinc-300">حالت تاریک (Dark Mode)</span>
                <input type="checkbox" defaultChecked className="h-5 w-5 rounded border-gray-300 accent-purple-600" />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-3 hover:border-zinc-700">
                <span className="text-sm font-medium text-zinc-300">انیمیشن‌های رابط کاربری</span>
                <input type="checkbox" defaultChecked className="h-5 w-5 rounded border-gray-300 accent-purple-600" />
              </label>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}