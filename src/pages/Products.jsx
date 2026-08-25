// src/pages/Products.jsx

import { useEffect, useState, useMemo } from "react"
import { useOutletContext } from "react-router-dom"
import Swal from "sweetalert2"

// تبدیل قیمت به فرمت پولی با کاما
function formatMoney(amount) {
  return `${Number(amount || 0).toLocaleString("fa-IR")} تومان`
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => resolve(reader.result)
    reader.onerror = reject

    reader.readAsDataURL(file)
  })
}

export default function Products() {
  const { logAction } = useOutletContext() || {}

  const [products, setProducts] = useState([])
  const [inventory, setInventory] = useState([])
  const [loading, setLoading] = useState(false)

  // Modal states
  const [isOpen, setIsOpen] = useState(false)
  const [mode, setMode] = useState("add")
  const [editId, setEditId] = useState(null)

  // Form data
  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    price: "",
    categoryId: "",
    image: ""
  })

  const [categories, setCategories] = useState([])
  const [profitMargin, setProfitMargin] = useState("")

  // Recipe items (مواد اولیه)
  const [recipeItems, setRecipeItems] = useState([])

  // Delete confirm
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  // ================= FETCH DATA =================
  async function loadProducts() {
    setLoading(true)
    try {
      const res = await window.api.productsList()
      setProducts(res || [])
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا در دریافت محصولات", background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  async function loadCategories() {
    try {
      const res = await window.api.categoriesList()
      setCategories(res || [])
    } catch (err) {
      console.error("خطا در دریافت دسته‌بندی‌ها", err)
    }
  }

  async function loadInventory() {
    try {
      const res = await window.api.inventoryList()
      if (res?.ok) {
        setInventory(res.data || [])
      }
    } catch (err) {
      console.error("خطا در دریافت انبار", err)
    }
  }

  useEffect(() => {
    loadProducts()
    loadInventory()
    loadCategories()
  }, [])

  // ================= COST CALCULATION ENGINE =================
  const totalCost = useMemo(() => {
    return recipeItems.reduce((sum, item) => {
      const qty = Number(item.requiredAmount || 0)
      if (qty <= 0) return sum

      const invItem = inventory.find(i => i.id === Number(item.inventoryItemId))
      if (!invItem) return sum

      const unitCost = Number(invItem.sellingPrice || 0)
      const actualCost = invItem.unit === "KG" ? (qty / 1000) * unitCost : qty * unitCost

      return sum + actualCost
    }, 0)
  }, [recipeItems, inventory])

  function handlePriceChange(val) {
    const newPrice = val.replace(/\D/g, '')
    setFormData(p => ({ ...p, price: newPrice }))

    const priceNum = Number(newPrice)
    if (priceNum > 0 && totalCost > 0) {
      const margin = ((priceNum - totalCost) / totalCost) * 100
      setProfitMargin(Math.round(margin).toString())
    } else {
      setProfitMargin("")
    }
  }

  function handleMarginChange(val) {
    const newMargin = val.replace(/[^0-9.-]/g, '')
    setProfitMargin(newMargin)

    const marginNum = Number(newMargin)
    if (marginNum >= 0 && totalCost > 0) {
      const calculatedPrice = totalCost * (1 + (marginNum / 100))
      const roundedPrice = Math.round(calculatedPrice / 1000) * 1000
      setFormData(p => ({ ...p, price: roundedPrice.toString() }))
    }
  }

  // ================= MODAL HANDLERS =================
  function openAdd() {
    setMode("add")
    setFormData({ name: "", sku: "", price: "", categoryId: "", image: "" })
    setProfitMargin("")
    setRecipeItems([])
    setIsOpen(true)
  }

  async function openEdit(product) {
    setMode("edit")
    setEditId(product.id)
    setFormData({
      name: product.name,
      sku: product.sku || "",
      price: String(product.price),
      categoryId: product.categoryId
        ? String(product.categoryId)
        : "",
      image: product.image || ""
    })

    try {
      const recipes = await window.api.recipeGetByProduct(product.id)
      const mappedRecipes = recipes.map(recipe => ({
        inventoryItemId: recipe.inventoryItemId,
        requiredAmount: recipe.requiredAmount,
        unit: recipe.inventoryItem?.unit || "COUNT",
        isOptional: recipe.isOptional || false,
      }))
      setRecipeItems(mappedRecipes)

      setTimeout(() => {
        const currentPrice = Number(product.price)
        if (currentPrice > 0) {
          setFormData(p => ({ ...p, price: String(currentPrice) }))
        }
      }, 100)
    } catch (err) {
      setRecipeItems([])
    }
    setIsOpen(true)
  }

  // ================= RECIPE HANDLERS =================
  function addRecipeItem() {
    setRecipeItems([...recipeItems, { inventoryItemId: "", requiredAmount: "", unit: "COUNT", isOptional: false }])
  }

  function updateRecipeItem(index, field, value) {
    const updated = [...recipeItems]
    updated[index][field] = value

    if (field === "inventoryItemId") {
      const selected = inventory.find(i => i.id === Number(value))
      if (selected) {
        updated[index].unit = selected.unit
      }
    }
    setRecipeItems(updated)
  }

  function removeRecipeItem(index) {
    setRecipeItems(recipeItems.filter((_, i) => i !== index))
  }

  // ================= SUBMIT =================
  async function handleSubmit() {
    const name = formData.name.trim()
    const price = Number(formData.price)

    if (!name) {
      Swal.fire({ icon: "error", title: "نام محصول الزامی است", background: '#18181b', color: '#fff' })
      return
    }
    if (isNaN(price) || price < 0) {
      Swal.fire({ icon: "error", title: "قیمت باید عدد معتبر باشد", background: '#18181b', color: '#fff' })
      return
    }

    setLoading(true)
    try {
      let productId = editId

      if (mode === "add") {
        const newProduct = await window.api.productsCreate({
  name,
  sku: formData.sku.trim() || null,
  price,
  categoryId: formData.categoryId
    ? Number(formData.categoryId)
    : null,
  image: formData.image || null
})
        productId = newProduct.id

        if (logAction) {
          await logAction("محصول", `تعریف محصول جدید: «${name}» با قیمت فروش ${formatMoney(price)}`)
        }
      } else {
        await window.api.productsUpdate(editId, {
  name,
  sku: formData.sku.trim() || null,
  price,
  categoryId: formData.categoryId
    ? Number(formData.categoryId)
    : null,
  image: formData.image || null
})

        if (logAction) {
          await logAction("محصول", `ویرایش مشخصات یا قیمت محصول: «${name}» به قیمت جدید ${formatMoney(price)}`)
        }
      }

      // آپدیت رسپی‌ها
      const existingRecipes = await window.api.recipeGetByProduct(productId)
      for (const recipe of existingRecipes) {
        try { await window.api.recipeDelete(recipe.id) } catch (e) { }
      }

      const validRecipes = recipeItems.filter(item => item.inventoryItemId && Number(item.requiredAmount) > 0)
      for (const item of validRecipes) {
        await window.api.recipeCreate({
          productId: productId,
          inventoryItemId: Number(item.inventoryItemId),
          requiredAmount: Number(item.requiredAmount),
          isOptional: item.isOptional || false
        })
      }

      if (logAction && validRecipes.length > 0) {
        const recipeSummary = validRecipes.map(r => {
          const invName = inventory.find(i => i.id === r.inventoryItemId)?.name || "کالا"
          return `${invName} (${r.requiredAmount} ${r.isOptional ? 'اختیاری' : 'اجباری'})`
        }).join("، ")
        await logAction("محصول", `به‌روزرسانی فرمولاسیون محصول «${name}». مواد مصرفی: [${recipeSummary}]`)
      }

      Swal.fire({ icon: "success", title: "محصول با موفقیت ذخیره شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
      setIsOpen(false)
      await loadProducts()
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا در ذخیره سیستم", background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  async function deleteProduct() {
    setLoading(true)
    try {
      const pName = deleteTarget.name
      const recipes = await window.api.recipeGetByProduct(deleteTarget.id)
      for (const recipe of recipes) {
        try { await window.api.recipeDelete(recipe.id) } catch (e) { }
      }
      await window.api.productsDelete(deleteTarget.id)

      if (logAction) {
        await logAction("محصول", `حذف کامل محصول منو: «${pName}» به همراه فرمولاسیون رسپی مرتبط`)
      }

      setConfirmOpen(false)
      setDeleteTarget(null)
      await loadProducts()
      Swal.fire({ icon: "success", title: "محصول حذف شد", timer: 1500, showConfirmButton: false, background: '#18181b', color: '#fff' })
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا در حذف محصول", background: '#18181b', color: '#fff' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (totalCost > 0 && formData.price) {
      const margin = ((Number(formData.price) - totalCost) / totalCost) * 100
      setProfitMargin(Math.round(margin).toString())
    }
  }, [totalCost])

  return (
    <div className="p-6 md:p-10 max-w-[1600px] mx-auto">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            مدیریت محصولات و رسپی‌ها
          </h1>
          <div className="text-sm text-zinc-400 mt-2">
            قیمت‌گذاری هیبریدی و اتصال هوشمند محصولات به موجودی انبار
          </div>
        </div>

        <button
          onClick={openAdd}
          className="px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-600/20 transition-all active:scale-95"
        >
          + تعریف محصول جدید
        </button>
        <button
  onClick={async () => {
    const result = await Swal.fire({
      title: "دسته‌بندی جدید",
      input: "text",
      inputPlaceholder: "مثلاً قهوه",
      showCancelButton: true,
      confirmButtonText: "ایجاد",
      cancelButtonText: "انصراف",
      background: "#18181b",
      color: "#fff"
    })

    if (!result.isConfirmed) return

    const name = result.value?.trim()

    if (!name) return

    try {
      await window.api.categoriesCreate({
        name
      })

      await loadCategories()

      Swal.fire({
        icon: "success",
        title: "دسته‌بندی ایجاد شد",
        timer: 1200,
        showConfirmButton: false,
        background: "#18181b",
        color: "#fff"
      })
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "خطا",
        text: err.message,
        background: "#18181b",
        color: "#fff"
      })
    }
  }}
  className="px-5 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-bold transition-all"
>
  + دسته‌بندی
</button>
      </div>

      {/* PRODUCTS TABLE */}
      <div className="rounded-3xl border border-white/10 bg-zinc-900/50 backdrop-blur-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-white/5 bg-white/[0.02]">
          <div className="font-medium text-zinc-200">
            {loading ? "در حال همگام‌سازی..." : `لیست محصولات منو (${products.length} محصول)`}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-zinc-950/50 text-zinc-400 font-medium">
              <tr>
                <th className="p-5">نام محصول</th>
                <th className="p-5">کد شناسایی (SKU)</th>
                <th className="p-5">قیمت فروش (منو)</th>
                <th className="p-5 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {products.map((product) => (
                <tr key={product.id} className="transition-colors hover:bg-white/[0.02] group">
                  <td className="p-5 text-zinc-100 font-bold">{product.name}</td>
                  <td className="p-5 text-zinc-400 font-mono text-xs">{product.sku || "بدون کد"}</td>
                  <td className="p-5 text-emerald-400 font-bold tracking-tight">
                    {formatMoney(product.price)}
                  </td>
                  <td className="p-5">
                    <div className="flex items-center justify-center gap-2 opacity-70 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => openEdit(product)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-blue-300 text-xs font-medium transition-colors border border-transparent hover:border-blue-500/20"
                      >
                        ویرایش رسپی و قیمت
                      </button>
                      <button
                        onClick={() => { setDeleteTarget(product); setConfirmOpen(true); }}
                        className="px-3 py-1.5 rounded-xl bg-red-500/5 hover:bg-red-500/20 text-red-400 text-xs font-medium transition-colors border border-transparent hover:border-red-500/20"
                      >
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && !loading && (
                <tr>
                  <td colSpan={4} className="p-16 text-center text-zinc-500">
                    <div className="text-4xl mb-3">☕</div>
                    <div className="text-base font-medium text-zinc-300">منوی شما خالی است</div>
                    <div className="mt-1">برای شروع روی «تعریف محصول جدید» کلیک کنید.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD/EDIT MODAL */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200 ">
          <div className="w-full max-w-6xl overflow-hidden rounded-[32px] border border-white/10 bg-zinc-950 shadow-[0_0_100px_rgba(0,0,0,0.8)] my-8 ">
            <div className="flex items-center justify-between border-b border-white/10 px-8 py-6 bg-white/[0.02] ">
              <div>
                <div className="text-2xl font-extrabold text-white no-scrollbar">
                  {mode === "add" ? "ساخت محصول و فرمولاسیون" : "ویرایش محصول و قیمت‌گذاری"}
                </div>
                <div className="mt-1.5 text-sm text-zinc-400">
                  قیمت تمام‌شده به صورت زنده بر اساس آخرین میانگین خریدهای انبار محاسبه می‌شود.
                </div>
              </div>
              <button onClick={() => setIsOpen(false)} className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 transition-colors">✕</button>
            </div>

            <div className="p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 max-h-[70vh] overflow-y-auto no-scrollbar">

              {/* بخش سمت راست: فرمولاسیون */}
              <div className="lg:col-span-8 space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-2">نام محصول <span className="text-red-500">*</span></label>
                    <input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="مثلاً: لاته آرت"
                      className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-white outline-none focus:border-blue-500/50 focus:bg-white/10 transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-2">کد محصول (SKU) اختیاری</label>
                    <input
                      value={formData.sku}
                      onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                      placeholder="مثلاً: LAT-01"
                      className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-white outline-none focus:border-white/30 focus:bg-white/10 transition-all text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
  <label className="block text-xs font-medium text-zinc-400 mb-2">
    تصویر محصول
  </label>

  <div className="flex flex-col sm:flex-row gap-4 items-start">

    <div className="w-28 h-28 rounded-2xl overflow-hidden border border-white/10 bg-white/5 flex items-center justify-center">
      {formData.image ? (
        <img
          src={formData.image}
          alt={formData.name}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="text-3xl opacity-30">☕</span>
      )}
    </div>

    <div className="flex-1 space-y-2">

      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={async (e) => {
          const file = e.target.files?.[0]

          if (!file) return

          if (file.size > 2 * 1024 * 1024) {
            Swal.fire({
              icon: "warning",
              title: "حجم تصویر زیاد است",
              text: "حداکثر حجم تصویر 2MB است",
              background: "#18181b",
              color: "#fff"
            })

            e.target.value = ""
            return
          }

          try {
            const image = await fileToDataUrl(file)

            setFormData(prev => ({
              ...prev,
              image
            }))
          } catch (err) {
            console.error(err)
          }
        }}
        className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-white text-sm"
      />

      {formData.image && (
        <button
          type="button"
          onClick={() =>
            setFormData(prev => ({
              ...prev,
              image: ""
            }))
          }
          className="text-xs text-red-400 hover:text-red-300"
        >
          حذف تصویر
        </button>
      )}

    </div>
  </div>
</div>

<div>
  <label className="block text-xs font-medium text-zinc-400 mb-2">
    دسته‌بندی محصول
  </label>

  <select
    value={formData.categoryId}
    onChange={(e) =>
      setFormData(prev => ({
        ...prev,
        categoryId: e.target.value
      }))
    }
    className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-white outline-none focus:border-blue-500/50 text-sm"
  >
    <option value="" className="bg-zinc-900">
      بدون دسته‌بندی
    </option>

    {categories.map(category => (
      <option
        key={category.id}
        value={category.id}
        className="bg-zinc-900"
      >
        {category.name}
      </option>
    ))}
  </select>
</div>

                <div className="rounded-3xl border border-white/5 bg-white/[0.01] p-6 relative">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-base font-bold text-white">مواد اولیه (Recipe)</h3>
                      <p className="text-[11px] text-zinc-500 mt-1">مقدار مصرفی برای تولید <strong className="text-zinc-300">یک واحد</strong> از این محصول</p>
                    </div>
                    <button
                      type="button"
                      onClick={addRecipeItem}
                      className="rounded-xl bg-blue-500/10 px-4 py-2 text-xs font-bold text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all"
                    >
                      + افزودن ماده جدید
                    </button>
                  </div>

                  <div className="space-y-3">
                    {recipeItems.length === 0 && (
                      <div className="text-center py-8 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] text-zinc-500 text-sm">
                        هنوز هیچ ماده اولیه‌ای به فرمولاسیون اضافه نشده است.
                      </div>
                    )}

                    {recipeItems.map((item, index) => {
                      const isKg = item.unit === "KG"
                      return (
                        <div key={index} className="flex flex-col sm:flex-row gap-3 items-center bg-black/40 border border-white/5 rounded-2xl p-3 relative group transition-colors hover:bg-black/60">

                          {/* انتخاب کالا */}
                          <div className="w-full sm:flex-1 relative">
                            <select
                              value={item.inventoryItemId}
                              onChange={(e) => updateRecipeItem(index, "inventoryItemId", e.target.value)}
                              className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-3 text-white outline-none focus:border-blue-500/50 appearance-none text-sm cursor-pointer"
                            >
                              <option value="" className="bg-zinc-900">🔍 انتخاب از انبار...</option>
                              {inventory.map((inv) => (
                                <option key={inv.id} value={inv.id} className="bg-zinc-900">
                                  {inv.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* مقدار */}
                          <div className="w-full sm:w-32 relative">
                            <input
                              type="number"
                              value={item.requiredAmount}
                              onChange={(e) => updateRecipeItem(index, "requiredAmount", e.target.value)}
                              placeholder="مقدار"
                              className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-3 text-white outline-none focus:border-blue-500/50 text-sm font-mono text-left pl-10"
                            />
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-zinc-500 pointer-events-none">
                              {isKg ? "گرم" : "عدد"}
                            </span>
                          </div>

                          {/* 👈 مشکل تیک نخوردن اینجا با استفاده از تگ label یکپارچه حل شد */}
                          <label className={`w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl px-4 h-[46px] border transition-colors cursor-pointer select-none ${item.isOptional ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-white/5 border-white/5 text-zinc-400 hover:bg-white/10'}`}>
                            <input
                              type="checkbox"
                              checked={item.isOptional || false}
                              onChange={(e) => updateRecipeItem(index, "isOptional", e.target.checked)}
                              className="w-4 h-4 rounded border-white/20 bg-black/50 accent-blue-500 cursor-pointer"
                            />
                            <span className="text-[11px] font-medium">
                              آیتم اختیاری / بیرون‌بر
                            </span>
                          </label>

                          <button
                            type="button"
                            onClick={() => removeRecipeItem(index)}
                            className="w-full sm:w-12 h-[46px] rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center hover:bg-red-500/20 transition-colors border border-transparent hover:border-red-500/20 shrink-0"
                            title="حذف از رسپی"
                          >
                            ✕
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* بخش سمت چپ: موتور قیمت‌گذاری */}
              <div className="lg:col-span-4">
                <div className="sticky top-0 rounded-3xl border border-blue-500/20 bg-blue-500/5 p-6 shadow-[0_0_40px_rgba(59,130,246,0.05)]">
                  <h3 className="text-sm font-bold text-blue-300 mb-6 flex items-center gap-2">
                    📊 ماشین‌حساب سود و زیان (زنده)
                  </h3>

                  <div className="mb-6 pb-6 border-b border-white/10">
                    <div className="text-xs font-medium text-zinc-400 mb-2">بهای تمام‌شده مواد اولیه (رسپی)</div>
                    <div className="text-3xl font-black text-white font-mono tracking-tight">
                      {formatMoney(Math.round(totalCost))}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-2">
                      بر اساس میانگین متحرک آخرین خریدهای ثبت شده در انبار
                    </div>
                  </div>

                  <div className="space-y-5">
                    <div>
                      <label className="block text-xs font-medium text-blue-200 mb-2">درصد حاشیه سود دلخواه (%)</label>
                      <input
                        type="number"
                        value={profitMargin}
                        onChange={(e) => handleMarginChange(e.target.value)}
                        placeholder="مثلاً 150"
                        className="w-full rounded-2xl bg-black/40 border border-blue-500/30 px-4 py-3.5 text-emerald-400 font-bold outline-none focus:border-blue-500 transition-all text-lg font-mono text-center"
                      />
                    </div>

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="h-px w-full bg-white/10"></div>
                        <span className="bg-zinc-900 px-2 text-[10px] text-zinc-500 absolute">یا وارد کردن دستی قیمت</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-2">قیمت نهایی منو (تومان) <span className="text-red-500">*</span></label>
                      <input
                        type="text"
                        value={Number(formData.price || 0).toLocaleString("fa-IR")}
                        onChange={(e) => handlePriceChange(e.target.value)}
                        placeholder="مبلغ نهایی برای مشتری"
                        className="w-full rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-4 text-emerald-300 font-black outline-none focus:border-emerald-500 focus:bg-emerald-500/20 transition-all text-xl font-mono text-center shadow-inner"
                      />
                    </div>

                    {totalCost > 0 && Number(formData.price) > totalCost && (
                      <div className="mt-4 text-center p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
                        <span className="text-[11px] text-zinc-400">سود خالص هر سفارش: </span>
                        <strong className="text-sm text-emerald-400 font-mono">
                          {formatMoney(Math.round(Number(formData.price) - totalCost))}
                        </strong>
                      </div>
                    )}
                    {totalCost > 0 && Number(formData.price) <= totalCost && Number(formData.price) > 0 && (
                      <div className="mt-4 text-center p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                        <span className="text-[11px] text-red-400 font-bold">⚠️ هشدار: محصول با ضرر فروخته می‌شود!</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-8 py-5 border-t border-white/10 bg-zinc-900/80">
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-2xl px-6 py-3 text-sm font-medium text-zinc-300 hover:bg-white/5 transition-colors"
              >
                انصراف
              </button>
              <button
                disabled={loading || !formData.price || Number(formData.price) <= 0}
                onClick={handleSubmit}
                className="rounded-2xl px-8 py-3 text-sm font-bold text-black bg-white hover:bg-zinc-200 shadow-xl transition-all disabled:opacity-50"
              >
                {mode === "add" ? "ثبت نهایی محصول" : "ذخیره تغییرات"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {confirmOpen && deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in zoom-in-95 duration-200">
          <div className="w-full max-w-sm rounded-[32px] border border-white/10 bg-zinc-950 shadow-2xl p-6 text-center">
            <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-4 border border-red-500/20">🗑️</div>
            <h3 className="text-xl font-bold text-white mb-2">حذف محصول</h3>
            <p className="text-sm text-zinc-400 mb-6">
              آیا از حذف محصول «<strong className="text-white">{deleteTarget.name}</strong>» اطمینان دارید؟ تمام فرمولاسیون این محصول نیز پاک خواهد شد.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmOpen(false)} className="flex-1 rounded-2xl bg-white/5 py-3 text-sm font-medium text-zinc-300 hover:bg-white/10 transition-colors">
                انصراف
              </button>
              <button onClick={deleteProduct} disabled={loading} className="flex-1 rounded-2xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-500 transition-colors shadow-lg shadow-red-900/50">
                بله، حذف شود
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}