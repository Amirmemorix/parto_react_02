// src/pages/Products.jsx

import { useEffect, useState } from "react"
import Swal from "sweetalert2"

export default function Products() {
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
  })

  // Recipe items (مواد اولیه)
  const [recipeItems, setRecipeItems] = useState([])

  // Delete confirm
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  async function loadProducts() {
    setLoading(true)
    try {
      const res = await window.api.productsList()
      setProducts(res || [])
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا در دریافت محصولات" })
    } finally {
      setLoading(false)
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

  async function loadProductRecipes(productId) {
    try {
      const recipes = await window.api.recipeGetByProduct(productId)
      const recipesWithDetails = recipes.map(recipe => ({
        inventoryItemId: recipe.inventoryItemId,
        requiredAmount: recipe.requiredAmount,
        unit: recipe.inventoryItem?.unit || "COUNT",
        isOptional: recipe.isOptional || false,
        sellingPrice: recipe.inventoryItem?.sellingPrice || 0
      }))
      return recipesWithDetails
    } catch (err) {
      return []
    }
  }

  useEffect(() => {
    loadProducts()
    loadInventory()
  }, [])

  function openAdd() {
    setMode("add")
    setFormData({ name: "", sku: "", price: "" })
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
    })

    const recipes = await loadProductRecipes(product.id)
    setRecipeItems(recipes)
    setIsOpen(true)
  }

  function addRecipeItem() {
    setRecipeItems([...recipeItems, { 
      inventoryItemId: "", 
      requiredAmount: "", 
      unit: "COUNT",
      isOptional: false
    }])
  }

  function updateRecipeItem(index, field, value) {
    const updated = [...recipeItems]
    updated[index][field] = value

    if (field === "inventoryItemId") {
      const selected = inventory.find(i => i.id === Number(value))
      if (selected) {
        updated[index].unit = selected.unit
        updated[index].sellingPrice = selected.sellingPrice || 0
      }
    }

    setRecipeItems(updated)
  }

  function removeRecipeItem(index) {
    setRecipeItems(recipeItems.filter((_, i) => i !== index))
  }

  async function saveRecipes(productId, recipes) {
    const existingRecipes = await window.api.recipeGetByProduct(productId)
    for (const recipe of existingRecipes) {
      try {
        await window.api.recipeDelete(recipe.id)
      } catch (e) { }
    }

    for (const item of recipes) {
      if (item.inventoryItemId && item.requiredAmount > 0) {
        await window.api.recipeCreate({
          productId: productId,
          inventoryItemId: Number(item.inventoryItemId),
          requiredAmount: Number(item.requiredAmount),
          isOptional: item.isOptional || false
        })
      }
    }
  }

  async function handleSubmit() {
    const name = formData.name.trim()
    const price = Number(formData.price)

    if (!name) {
      Swal.fire({ icon: "error", title: "نام محصول الزامی است" })
      return
    }
    if (isNaN(price) || price < 0) {
      Swal.fire({ icon: "error", title: "قیمت باید عدد معتبر باشد" })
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
        })
        productId = newProduct.id
      } else {
        await window.api.productsUpdate(editId, {
          name,
          sku: formData.sku.trim() || null,
          price,
        })
      }

      const validRecipes = recipeItems.filter(
        item => item.inventoryItemId && item.requiredAmount > 0
      )

      if (validRecipes.length > 0) {
        await saveRecipes(productId, validRecipes)
      }

      Swal.fire({
        icon: "success",
        title: mode === "add" ? "محصول اضافه شد" : "محصول ویرایش شد",
        timer: 1500,
        showConfirmButton: false
      })

      setIsOpen(false)
      await loadProducts()
    } catch (err) {
      console.error(err)
      Swal.fire({ icon: "error", title: "خطا در ذخیره محصول" })
    } finally {
      setLoading(false)
    }
  }

  async function deleteProduct() {
    setLoading(true)
    try {
      const recipes = await window.api.recipeGetByProduct(deleteTarget.id)
      for (const recipe of recipes) {
        try {
          await window.api.recipeDelete(recipe.id)
        } catch (e) { }
      }

      await window.api.productsDelete(deleteTarget.id)

      setConfirmOpen(false)
      setDeleteTarget(null)
      await loadProducts()

      Swal.fire({ icon: "success", title: "محصول حذف شد", timer: 1500, showConfirmButton: false })
    } catch (err) {
      Swal.fire({ icon: "error", title: "خطا در حذف محصول" })
    } finally {
      setLoading(false)
    }
  }

  function getUnitLabel(unit) {
    return unit === "KG" ? "گرم" : "عدد"
  }

  return (
    <div className="p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-white">مدیریت محصولات</h1>
          <div className="text-sm text-zinc-400 mt-1">
            محصولات کافه و مشخص کردن مواد اولیه هر محصول
          </div>
        </div>

        <button
          onClick={openAdd}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm shadow-lg shadow-blue-600/20"
        >
          + محصول جدید
        </button>
      </div>

      <div className="rounded-3xl border border-white/10 bg-zinc-950/60 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 text-sm text-zinc-300">
          {loading ? "در حال بارگذاری..." : `${products.length} محصول`}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/5 text-zinc-300">
              <tr>
                <th className="p-4 text-right font-semibold">نام محصول</th>
                <th className="p-4 text-right font-semibold">کد (SKU)</th>
                <th className="p-4 text-right font-semibold">قیمت (تومان)</th>
                <th className="p-4 text-center font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-t border-white/10 hover:bg-white/[0.03]">
                  <td className="p-4 text-zinc-100 font-medium">{product.name}</td>
                  <td className="p-4 text-zinc-400">{product.sku || "—"}</td>
                  <td className="p-4 text-zinc-200">{product.price.toLocaleString()}</td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => openEdit(product)}
                        className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-yellow-200 text-xs"
                      >
                        ویرایش
                      </button>
                      <button
                        onClick={() => {
                          setDeleteTarget(product)
                          setConfirmOpen(true)
                        }}
                        className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-red-200 text-xs"
                      >
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-10 text-center text-zinc-400">
                    محصولی ثبت نشده. از دکمه «محصول جدید» شروع کن 🙂
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-auto">
          <div className="w-full max-w-3xl my-8 rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl">
            <div className="border-b border-white/10 px-6 py-4">
              <h2 className="text-xl font-extrabold text-white">
                {mode === "add" ? "محصول جدید" : "ویرایش محصول"}
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                اطلاعات محصول و مواد اولیه مورد نیاز را وارد کنید
              </p>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-auto">
              <div className="space-y-4">
                <div>
                  <label className="text-sm text-zinc-400">نام محصول *</label>
                  <input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-white/20"
                    placeholder="مثلاً: قهوه لاته"
                  />
                </div>

                <div>
                  <label className="text-sm text-zinc-400">کد محصول (SKU)</label>
                  <input
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-white/20"
                    placeholder="اختیاری"
                  />
                </div>

                <div>
                  <label className="text-sm text-zinc-400">قیمت پایه (تومان) *</label>
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-white/20"
                    placeholder="0"
                  />
                  <p className="text-[10px] text-zinc-500 mt-1">
                    با حذف مواد اختیاری، قیمت فروش آن‌ها از کل کم می‌شود
                  </p>
                </div>
              </div>

              {/* مواد اولیه */}
              <div className="border-t border-white/10 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-bold text-white">مواد اولیه (رسپی)</label>
                  <button
                    type="button"
                    onClick={addRecipeItem}
                    className="text-xs text-blue-400 hover:text-blue-300"
                  >
                    + افزودن ماده اولیه
                  </button>
                </div>

                <div className="space-y-3">
                  {recipeItems.length === 0 && (
                    <div className="text-center text-zinc-500 text-sm py-4">
                      هنوز ماده اولیه‌ای اضافه نشده
                    </div>
                  )}

                  {recipeItems.map((item, index) => {
                    const selectedInv = inventory.find(i => i.id === Number(item.inventoryItemId))
                    const itemPrice = selectedInv?.sellingPrice || 0
                    const itemTotalPrice = (item.requiredAmount || 0) * itemPrice
                    
                    return (
                      <div key={index} className="flex gap-2 items-center bg-white/5 rounded-2xl p-3 flex-wrap">
                        <select
                          value={item.inventoryItemId}
                          onChange={(e) => updateRecipeItem(index, "inventoryItemId", e.target.value)}
                          className="flex-1 min-w-[150px] rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-white text-sm"
                        >
                          <option value="">انتخاب ماده اولیه</option>
                          {inventory.map((inv) => (
                            <option key={inv.id} value={inv.id}>
                              {inv.name} ({inv.unit === "KG" ? "کیلوگرم" : "تعداد"}) - {inv.sellingPrice?.toLocaleString()} تومان
                            </option>
                          ))}
                        </select>

                        <input
                          type="number"
                          step="1"
                          value={item.requiredAmount}
                          onChange={(e) => updateRecipeItem(index, "requiredAmount", e.target.value)}
                          placeholder={item.unit === "KG" ? "مقدار (گرم)" : "مقدار (عدد)"}
                          className="w-28 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-white text-sm"
                        />

                        <span className="text-xs text-zinc-400 w-12">
                          {getUnitLabel(item.unit)}
                        </span>

                        <label className="flex items-center gap-1 text-xs text-zinc-400">
                          <input
                            type="checkbox"
                            checked={item.isOptional || false}
                            onChange={(e) => updateRecipeItem(index, "isOptional", e.target.checked)}
                            className="w-4 h-4 rounded"
                          />
                          اختیاری
                        </label>

                        {item.isOptional}

                        <button
                          type="button"
                          onClick={() => removeRecipeItem(index)}
                          className="text-red-400 hover:text-red-300 text-lg px-2"
                        >
                          ✕
                        </button>
                      </div>
                    )
                  })}
                </div>

                <div className="mt-3 text-[11px] text-zinc-500 space-y-1">
                  <p>• مقدار مواد اولیه به ازای <strong>یک واحد</strong> از این محصول</p>
                  <p>• برای مواد از نوع کیلوگرم، مقدار را به <strong>گرم</strong> وارد کنید (مثال: 20 = 20 گرم)</p>
                  <p>• مواد اختیاری: قیمت آن‌ها از <strong>قیمت فروش انبار</strong> محاسبه می‌شود</p>
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 px-6 py-4 flex justify-end gap-2">
              <button
                onClick={() => setIsOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/5 text-zinc-300 hover:bg-white/10"
              >
                انصراف
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {mode === "add" ? "افزودن محصول" : "ذخیره تغییرات"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {confirmOpen && deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950">
            <div className="p-6">
              <h3 className="text-lg font-bold text-white">حذف محصول</h3>
              <p className="text-zinc-400 mt-2">
                آیا از حذف محصول "{deleteTarget.name}" مطمئن هستید؟
                <br />
                <span className="text-xs text-red-400">مواد اولیه مرتبط نیز حذف خواهند شد.</span>
              </p>
              <div className="flex justify-end gap-2 mt-6">
                <button
                  onClick={() => setConfirmOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-zinc-300"
                >
                  انصراف
                </button>
                <button
                  onClick={deleteProduct}
                  disabled={loading}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white"
                >
                  حذف
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}