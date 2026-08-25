// src/pages/Sales.jsx

import { useEffect, useState } from "react"
import { useOutletContext } from "react-router-dom"
import Swal from "sweetalert2"
import {
  IoSearchOutline,
  IoTrashOutline,
  IoPrintOutline,
  IoCheckmarkCircleOutline,
  IoReceiptOutline,
  IoRemoveOutline,
  IoAddOutline,
  IoCloseOutline,
  IoCubeOutline,
  IoCafeOutline,
  IoCashOutline,
  IoCardOutline,
  IoWalletOutline,
  IoPeopleOutline,
  IoPersonOutline,
  IoArrowForwardOutline
} from "react-icons/io5"

export default function Sales() {
  const { logAction, activeShift } = useOutletContext() || {}

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [selectedCategory, setSelectedCategory] = useState(null)

  const [inventory, setInventory] = useState([])
  const [customers, setCustomers] = useState([])
  const [cart, setCart] = useState([])
  const [searchTerm, setSearchTerm] = useState("")
  const [loading, setLoading] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [customizeModal, setCustomizeModal] = useState(false)
  const [selectedOptions, setSelectedOptions] = useState({})
  const [activeTab, setActiveTab] = useState("products")
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showDebtsListModal, setShowDebtsListModal] = useState(false)
  const [showCustomerSelectModal, setShowCustomerSelectModal] = useState(false)
  const [debtsList, setDebtsList] = useState([])
  const [debtsLoading, setDebtsLoading] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [customerSearchTerm, setCustomerSearchTerm] = useState("")

  useEffect(() => {
    loadProducts()
    loadInventory()
    loadCustomers()
    loadDebtsList()
    loadCategories()
  }, [])

  async function loadProducts() {
    try {
      const res = await window.api.productsList()
      setProducts(res || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function loadCategories() {
    try {
      const res = await window.api.categoriesList()
      setCategories(res || [])
    } catch (err) {
      console.error("خطا در دریافت دسته‌بندی‌ها:", err)
    }
  }

  async function loadInventory() {
    try {
      const res = await window.api.inventoryList()
      if (res?.ok) {
        setInventory(res.data || [])
      }
    } catch (err) {
      console.error(err)
    }
  }

  async function loadCustomers() {
    try {
      const res = await window.api.customersList()
      setCustomers(res || [])
    } catch (err) {
      console.error(err)
    }
  }

  async function getProductWithRecipes(productId) {
    try {
      const recipes = await window.api.recipeGetByProduct(productId)
      return recipes
    } catch (err) {
      return []
    }
  }

  function openCustomizeModal(product) {
    setSelectedProduct(product)
    const defaultOptions = {}
    product.recipes?.forEach(recipe => {
      if (recipe.isOptional) {
        defaultOptions[recipe.inventoryItemId] = true
      }
    })
    setSelectedOptions(defaultOptions)
    setCustomizeModal(true)
  }

  function calculateDiscountedPrice(originalPrice) {
    if (!selectedCustomer) return originalPrice
    const discountPercent = selectedCustomer.discount || 0
    return Math.round(originalPrice * (100 - discountPercent) / 100)
  }

  // ============== فروش مستقیم از انبار ==============
  function addInventoryToCart(inventoryItem) {
    let currentStock = 0
    if (inventoryItem.unit === "COUNT") {
      currentStock = Number(inventoryItem.quantityCount || 0)
    } else {
      currentStock = Number(inventoryItem.quantityGrams || 0)
    }

    if (currentStock <= 0) {
      Swal.fire({
        icon: "warning", title: "موجودی کافی نیست", text: `موجودی ${inventoryItem.name} به اتمام رسیده است`,
        background: "#1a1a1a", color: "#fff", confirmButtonColor: "#3b82f6"
      })
      return
    }

    const price = Number(inventoryItem.sellingPrice || 0)
    const isKg = inventoryItem.unit === "KG"

    if (price === 0) {
      Swal.fire({
        title: `قیمت ${inventoryItem.name} مشخص نشده`,
        html: `
          <div class="text-right" style="direction: rtl">
            <div class="bg-gradient-to-r from-emerald-500/10 to-blue-500/10 rounded-xl p-4 mb-4 border border-emerald-500/20">
              <div class="text-xs text-zinc-400 mb-1">موجودی موجود:</div>
              <div class="text-xl font-bold text-emerald-400">${currentStock.toLocaleString()} ${isKg ? "گرم" : "عدد"}</div>
            </div>
            <div class="mb-4">
              <label class="text-sm text-zinc-400">${isKg ? "قیمت هر کیلوگرم (تومان)" : "قیمت هر عدد (تومان)"}</label>
              <input type="number" id="priceInput" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white text-center mt-2" placeholder="${isKg ? "مثلاً 200000" : "مثلاً 5000"}" min="0" step="${isKg ? "1000" : "100"}">
            </div>
            <div class="mb-4">
              <label class="text-sm text-zinc-400">${isKg ? "مقدار (گرم)" : "تعداد"}</label>
              <input type="number" id="quantityInput" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white text-center mt-2" placeholder="${isKg ? "مثلاً 250" : "مثلاً 1"}" min="1" max="${currentStock}" value="1">
            </div>
          </div>
        `,
        showCancelButton: true, confirmButtonText: "افزودن به سبد", cancelButtonText: "انصراف",
        confirmButtonColor: "#10b981", cancelButtonColor: "#6b7280", background: "#1a1a1a", color: "#fff",
        preConfirm: () => {
          const priceVal = Number(document.getElementById('priceInput').value)
          const qtyVal = Number(document.getElementById('quantityInput').value)
          if (!priceVal || priceVal <= 0) return Swal.showValidationMessage('قیمت معتبر وارد کنید')
          if (!qtyVal || qtyVal <= 0) return Swal.showValidationMessage('مقدار معتبر وارد کنید')
          if (qtyVal > currentStock) return Swal.showValidationMessage(`موجودی کافی نیست. حداکثر ${currentStock} ${isKg ? "گرم" : "عدد"} موجود است`)
          return { price: priceVal, quantity: qtyVal }
        }
      }).then((result) => {
        if (result.isConfirmed && result.value) {
          let totalPrice = isKg ? Math.round(result.value.quantity * result.value.price / 1000) : result.value.price * result.value.quantity
          addToCartWithQuantity(inventoryItem, result.value.quantity, totalPrice)
        }
      })
      return
    }

    const defaultQuantity = isKg ? 250 : 1
    const defaultTotal = isKg ? Math.round(defaultQuantity * price / 1000) : price

    Swal.fire({
      title: `انتخاب مقدار ${inventoryItem.name}`,
      html: `
        <div class="text-right" style="direction: rtl">
          <div class="bg-gradient-to-r from-emerald-500/10 to-blue-500/10 rounded-xl p-4 mb-4 border border-emerald-500/20">
            <div class="text-xs text-zinc-400 mb-1">موجودی موجود:</div>
            <div class="text-xl font-bold text-emerald-400">${currentStock.toLocaleString()} ${isKg ? "گرم" : "عدد"}</div>
          </div>
          <div class="mb-4">
            <label class="text-sm text-zinc-400">${isKg ? "مقدار (گرم)" : "تعداد"}</label>
            <input type="range" id="quantitySlider" class="w-full mt-2 accent-emerald-500" min="1" max="${currentStock}" step="${isKg ? "10" : "1"}" value="${defaultQuantity}">
            <input type="number" id="quantityInput" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white text-center mt-2" min="1" max="${currentStock}" step="${isKg ? "10" : "1"}" value="${defaultQuantity}">
          </div>
          <div class="bg-black/30 rounded-xl p-3 mb-4">
            <div class="flex justify-between items-center mb-2">
              <span class="text-xs text-zinc-400">${isKg ? "قیمت هر کیلوگرم:" : "قیمت هر عدد:"}</span>
              <span class="text-sm font-bold text-emerald-400">${price.toLocaleString()} تومان</span>
            </div>
            <div class="flex justify-between items-center pt-2 border-t border-white/10">
              <span class="text-sm text-white">قیمت نهایی:</span>
              <span class="text-xl font-bold bg-gradient-to-r from-emerald-400 to-green-400 bg-clip-text text-transparent" id="totalPrice">
                ${defaultTotal.toLocaleString()} تومان
              </span>
            </div>
          </div>
        </div>
      `,
      showCancelButton: true, confirmButtonText: "افزودن به سبد 🛒", cancelButtonText: "انصراف",
      confirmButtonColor: "#10b981", cancelButtonColor: "#6b7280", background: "#1a1a1a", color: "#fff",
      didOpen: () => {
        const slider = document.getElementById('quantitySlider')
        const input = document.getElementById('quantityInput')
        const totalPriceSpan = document.getElementById('totalPrice')
        const updateValue = (val) => {
          const value = Number(val)
          if (slider) slider.value = value
          if (input) input.value = value
          const total = isKg ? Math.round(value * price / 1000) : value * price
          if (totalPriceSpan) totalPriceSpan.innerHTML = `${total.toLocaleString()} تومان`
        }
        if (slider) slider.addEventListener('input', (e) => updateValue(e.target.value))
        if (input) input.addEventListener('input', (e) => updateValue(e.target.value))
      },
      preConfirm: () => {
        const quantity = Number(document.getElementById('quantityInput')?.value)
        if (!quantity || quantity <= 0) return Swal.showValidationMessage('مقدار معتبر وارد کنید')
        if (quantity > currentStock) return Swal.showValidationMessage(`موجودی کافی نیست. حداکثر ${currentStock} موجود است`)
        return quantity
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        const quantity = result.value
        let totalPrice = isKg ? Math.round(quantity * price / 1000) : quantity * price
        addToCartWithQuantity(inventoryItem, quantity, totalPrice)
      }
    })
  }

  function addToCartWithQuantity(inventoryItem, quantity, price) {
    const unitPrice = inventoryItem.unit === "KG" ? (price / quantity) * 1000 : price
    const cartItem = {
      id: `inv_${inventoryItem.id}`, name: inventoryItem.name, price: price, originalPrice: price,
      quantity: quantity, isInventoryItem: true, inventoryItemId: inventoryItem.id, unit: inventoryItem.unit, unitPrice: unitPrice
    }
    const existingIndex = cart.findIndex(item => item.isInventoryItem && item.inventoryItemId === inventoryItem.id)

    if (existingIndex !== -1) {
      const existing = cart[existingIndex]
      let newQuantity, newPrice
      if (inventoryItem.unit === "KG") {
        newQuantity = existing.quantity + quantity
        newPrice = Math.round((newQuantity * existing.unitPrice) / 1000)
      } else {
        newQuantity = existing.quantity + quantity
        newPrice = existing.price + price
      }
      const newCart = [...cart]
      newCart[existingIndex] = { ...existing, quantity: newQuantity, price: newPrice }
      setCart(newCart)
    } else {
      setCart([...cart, cartItem])
    }
  }

  function addToCartWithOptions() {
    if (!selectedProduct) return
    let finalPrice = selectedProduct.price
    const removedItems = []
    selectedProduct.recipes?.forEach(recipe => {
      if (recipe.isOptional && selectedOptions[recipe.inventoryItemId] === false) {
        const itemPrice = recipe.inventoryItem?.sellingPrice || 0
        const requiredAmount = Number(recipe.requiredAmount) || 0
        finalPrice -= (requiredAmount * itemPrice)
        removedItems.push(recipe.inventoryItem?.name)
      }
    })
    finalPrice = Math.max(0, finalPrice)
    finalPrice = calculateDiscountedPrice(finalPrice)

    const cartItem = {
      id: selectedProduct.id, name: selectedProduct.name, price: finalPrice, originalPrice: selectedProduct.price,
      quantity: 1, recipes: selectedProduct.recipes, selectedOptions: { ...selectedOptions }, removedItems: removedItems, isInventoryItem: false
    }
    const existingIndex = cart.findIndex(item => !item.isInventoryItem && item.id === selectedProduct.id && JSON.stringify(item.selectedOptions) === JSON.stringify(selectedOptions))

    if (existingIndex !== -1) {
      const newCart = [...cart]
      newCart[existingIndex] = { ...newCart[existingIndex], quantity: newCart[existingIndex].quantity + 1 }
      setCart(newCart)
    } else {
      setCart([...cart, cartItem])
    }
    setCustomizeModal(false)
    setSelectedProduct(null)
  }

  function updateQuantity(id, delta, options, isInventoryItem, inventoryItemId) {
    const itemIndex = cart.findIndex(item => {
      if (isInventoryItem) return item.isInventoryItem && item.inventoryItemId === inventoryItemId
      else return !item.isInventoryItem && item.id === id && JSON.stringify(item.selectedOptions) === JSON.stringify(options)
    })
    if (itemIndex === -1) return
    const item = cart[itemIndex]

    if (item.isInventoryItem && item.unit === "KG") {
      const deltaGrams = delta * 100
      let newQuantity = item.quantity + deltaGrams
      if (newQuantity <= 0) removeFromCart(id, options, isInventoryItem, inventoryItemId)
      else {
        const newCart = [...cart]
        newCart[itemIndex] = { ...item, quantity: newQuantity, price: Math.round((newQuantity * item.unitPrice) / 1000) }
        setCart(newCart)
      }
    } else if (item.isInventoryItem && item.unit === "COUNT") {
      const newQuantity = item.quantity + delta
      if (newQuantity <= 0) removeFromCart(id, options, isInventoryItem, inventoryItemId)
      else {
        const newCart = [...cart]
        newCart[itemIndex] = { ...item, quantity: newQuantity, price: newQuantity * item.unitPrice }
        setCart(newCart)
      }
    } else {
      const newQuantity = item.quantity + delta
      if (newQuantity <= 0) removeFromCart(id, options, isInventoryItem, inventoryItemId)
      else {
        const newCart = [...cart]
        newCart[itemIndex] = { ...item, quantity: newQuantity }
        setCart(newCart)
      }
    }
  }

  function removeFromCart(id, options, isInventoryItem, inventoryItemId) {
    setCart(cart.filter(item => {
      if (isInventoryItem) return !(item.isInventoryItem && item.inventoryItemId === inventoryItemId)
      else return !(!item.isInventoryItem && item.id === id && JSON.stringify(item.selectedOptions) === JSON.stringify(options))
    }))
  }

  function clearCart() {
    Swal.fire({
      title: "پاک کردن سبد خرید؟", text: "تمامی آیتم‌ها حذف خواهند شد", icon: "warning",
      showCancelButton: true, confirmButtonText: "بله", cancelButtonText: "خیر",
      confirmButtonColor: "#ef4444", cancelButtonColor: "#3b82f6", background: "#1a1a1a", color: "#fff"
    }).then(async (result) => {
      if (result.isConfirmed) {
        setCart([])
        if (logAction) await logAction("فروش", "پاک کردن کامل سبد خرید (لغو سفارش)")
      }
    })
  }

  function showPaymentModalFunc() {
    if (cart.length === 0) {
      Swal.fire({ icon: "error", title: "سبد خرید خالی است", background: "#1a1a1a", color: "#fff", confirmButtonColor: "#3b82f6" })
      return
    }
    setShowPaymentModal(true)
  }

  function openCustomerSelectModal() {
    setCustomerSearchTerm("")
    setShowCustomerSelectModal(true)
  }

  const filteredCustomers = customers.filter(c => c.fullName.includes(customerSearchTerm) || c.phone.includes(customerSearchTerm))

  async function loadDebtsList() {
    setDebtsLoading(true)
    try {
      const res = await window.api.debtsList()
      setDebtsList(res || [])
    } catch (err) { console.error(err) } finally { setDebtsLoading(false) }
  }

  function openDebtsListModal() {
    loadDebtsList()
    setShowDebtsListModal(true)
  }

  function getStatusBadge(status) {
    switch (status) {
      case "active": return <span className="px-2 py-1 rounded-full text-xs bg-red-500/20 text-red-400 border border-red-500/30">پرداخت نشده</span>
      case "partially_paid": return <span className="px-2 py-1 rounded-full text-xs bg-orange-500/20 text-orange-400 border border-orange-500/30">تسویه جزئی</span>
      case "paid": return <span className="px-2 py-1 rounded-full text-xs bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">تسویه شده</span>
      default: return <span className="px-2 py-1 rounded-full text-xs bg-zinc-500/20 text-zinc-400">نامشخص</span>
    }
  }

  async function deleteDebt(debt) {
    const result = await Swal.fire({
      title: "حذف نسیه", text: `آیا از حذف نسیه ${debt.customerName} مطمئن هستید؟`, icon: "warning",
      showCancelButton: true, confirmButtonText: "بله، حذف کن", cancelButtonText: "انصراف",
      confirmButtonColor: "#ef4444", cancelButtonColor: "#6b7280", background: "#1a1a1a", color: "#fff"
    })
    if (result.isConfirmed) {
      await window.api.debtsDelete(debt.id)
      if (logAction) await logAction("فروش", `حذف کامل رکورد نسیه برای مشتری: ${debt.customerName}`)
      loadDebtsList()
      Swal.fire({ icon: "success", title: "حذف شد", timer: 1500, background: "#1a1a1a", color: "#fff" })
    }
  }

  async function processSale(method, debtInfo = null) {
    setLoading(true)
    try {
      const totalAmount = subtotal
      if (method === "staff_wallet") {
        if (!activeShift) throw new Error("هیچ شیفتی فعال نیست")
        const walletRes = await window.api.staffUseWallet(activeShift.staffId, totalAmount)
        if (!walletRes.ok) throw new Error(walletRes.error || "خطا در کسر از کیف پول")
        window.dispatchEvent(new Event('shiftUpdate'))
      }

      const freshInventory = await window.api.inventoryList()
      const currentInventory = freshInventory.ok ? freshInventory.data : []
      const requiredMaterials = {}

      for (const item of cart) {
        if (item.isInventoryItem) {
          const invId = item.inventoryItemId
          if (!requiredMaterials[invId]) requiredMaterials[invId] = 0
          requiredMaterials[invId] += item.quantity
        } else {
          for (const recipe of item.recipes) {
            if (recipe.isOptional && item.selectedOptions[recipe.inventoryItemId] === false) continue
            const requiredAmount = Number(recipe.requiredAmount) * item.quantity
            const invId = recipe.inventoryItemId
            if (!requiredMaterials[invId]) requiredMaterials[invId] = 0
            requiredMaterials[invId] += requiredAmount
          }
        }
      }

      for (const [invId, required] of Object.entries(requiredMaterials)) {
        const inventoryItem = currentInventory.find(i => i.id === Number(invId))
        if (!inventoryItem) throw new Error(`ماده اولیه با شناسه ${invId} یافت نشد`)
        let available = inventoryItem.unit === "COUNT" ? Number(inventoryItem.quantityCount || 0) : Number(inventoryItem.quantityGrams || 0)
        if (available < required) {
          const unitName = inventoryItem.unit === "COUNT" ? "عدد" : "گرم"
          throw new Error(`موجودی "${inventoryItem.name}" کافی نیست.\nموجودی: ${available} ${unitName}\nنیاز: ${required} ${unitName}`)
        }
      }

      const saleData = {
        totalAmount: totalAmount,
        paymentMethod: method,
        customerId: selectedCustomer?.id || null,
        customerName: method === "staff_wallet" ? activeShift.staff.fullName : (selectedCustomer?.fullName || null),
        items: cart.map(item => ({
          id: item.id, name: item.name, quantity: item.quantity, price: item.price,
          total: item.price * (item.unit === "KG" ? 1 : item.quantity),
          type: item.isInventoryItem ? "inventory" : "product",
          removedItems: item.removedItems || []
        }))
      }

      const createdSaleRes = await window.api.createSale(saleData)
      if (!createdSaleRes?.success) throw new Error(createdSaleRes?.error || "خطا در ایجاد فاکتور فروش")

      const invoiceNum = createdSaleRes.sale?.invoiceNumber || "نامشخص"

      for (const [invId, required] of Object.entries(requiredMaterials)) {
        const inventoryItem = currentInventory.find(i => i.id === Number(invId))
        let deductionQty = inventoryItem.unit === "KG" ? required / 1000 : required
        await window.api.inventoryAddTransaction({
          inventoryItemId: Number(invId), type: "OUT", quantity: deductionQty, description: `مصرف فروش - فاکتور ${invoiceNum}`
        })
      }

      if (method === "debt" && debtInfo) {
        await window.api.debtsCreate({
          customerName: debtInfo.customerName, phone: debtInfo.phone || null, amount: totalAmount,
          description: debtInfo.description || `فاکتور ${invoiceNum} - ${new Date().toLocaleString("fa-IR")}`,
          items: JSON.stringify(cart.map(item => ({ name: item.name, quantity: item.quantity, price: item.price })))
        })
      }

      let methodText = "", methodIcon = ""
      switch (method) {
        case "cash": methodText = "نقدی"; methodIcon = "💰"; break;
        case "cart": methodText = "کارت به کارت"; methodIcon = "💳"; break;
        case "card": methodText = "کارتخوان"; methodIcon = "💳"; break;
        case "debt": methodText = "نسیه"; methodIcon = "📝"; break;
        case "staff_wallet": methodText = "کیف پول پرسنل"; methodIcon = "👤"; break;
        default: methodText = "نامشخص"; methodIcon = "❓";
      }

      if (logAction) {
        if (method === "staff_wallet") {
          await logAction("فروش", `ثبت فاکتور ${invoiceNum} (خرید شخصی پرسنل: ${activeShift.staff.fullName}) به مبلغ ${totalAmount.toLocaleString()} تومان کسر از کیف پول`)
        } else {
          await logAction("فروش", `ثبت فاکتور ${invoiceNum} به مبلغ ${totalAmount.toLocaleString()} تومان (${methodText})`)
        }
      }

      Swal.fire({
        icon: "success",
        title: method === "debt" ? "نسیه با موفقیت ثبت شد! 📝" : "فروش با موفقیت ثبت شد! 🎉",
        html: `
        <div class="text-right" style="direction: rtl">
          <p><strong>مبلغ کل:</strong> ${totalAmount.toLocaleString()} تومان</p>
          <p><strong>روش پرداخت:</strong> ${methodIcon} ${methodText}</p>
          <p><strong>شماره فاکتور:</strong> ${invoiceNum}</p>
          <p><strong>تعداد آیتم:</strong> ${cart.reduce((s, i) => s + (i.unit === "KG" ? 1 : i.quantity), 0)}</p>
        </div>
      `,
        background: "#1a1a1a", color: "#fff", confirmButtonText: "باشه", confirmButtonColor: "#10b981"
      })

      setCart([])
      setSelectedCustomer(null)
      await loadInventory()
      await loadProducts()
      await loadCustomers()

    } catch (err) {
      if (logAction) await logAction("سیستم", `خطا در ثبت فاکتور: ${err.message}`)
      Swal.fire({ icon: "error", title: "خطا در ثبت فروش", text: err.message, background: "#1a1a1a", color: "#fff", confirmButtonColor: "#ef4444" })
    } finally {
      setLoading(false)
      setShowPaymentModal(false)
    }
  }

  const subtotal = cart.reduce((sum, item) => {
    if (item.isInventoryItem && item.unit === "KG") return sum + item.price
    else if (item.isInventoryItem && item.unit === "COUNT") return sum + item.price
    else return sum + (item.price * item.quantity)
  }, 0)

  const filteredProducts = products.filter(p => p.name.includes(searchTerm))
  const filteredInventory = inventory.filter(i => i.name.includes(searchTerm))

  const visibleProducts = selectedCategory
    ? selectedCategory.id === null
      ? filteredProducts.filter(product => !product.categoryId)
      : filteredProducts.filter(product => Number(product.categoryId) === Number(selectedCategory.id))
    : filteredProducts

  const categoryProducts = categories.map(category => ({
    ...category,
    products: filteredProducts.filter(product => Number(product.categoryId) === Number(category.id))
  }))

  const getDiscountedPrice = () => {
    if (!selectedProduct) return 0
    let price = selectedProduct.price
    selectedProduct.recipes?.forEach(recipe => {
      if (recipe.isOptional && selectedOptions[recipe.inventoryItemId] === false) {
        const itemPrice = recipe.inventoryItem?.sellingPrice || 0
        const requiredAmount = Number(recipe.requiredAmount) || 0
        price -= requiredAmount * itemPrice
      }
    })
    return Math.max(0, price)
  }

  return (
    // 🔴 1. کانتینر بیرونی: کنترل ارتفاع و مخفی کردن اسکرول بیرونی
    <div className="h-full max-h-full overflow-hidden flex flex-col lg:flex-row gap-5 p-4">
      
      {/* 🔴 2. پنل چپ (محصولات): flex-1، محدودیت ارتفاع، و اسکرول فقط در بخش لیست */}
      <div className="flex-1 flex flex-col min-h-0 bg-white/[0.01] rounded-3xl border border-white/5 backdrop-blur-md shadow-2xl">
        
        {/* بخش جستجو ثابت */}
        <div className="shrink-0 p-4 lg:p-6 pb-2 space-y-4">
          <div className="relative group">
            <IoSearchOutline className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 text-xl group-focus-within:text-blue-400 transition-colors" />
            <input
              type="text"
              placeholder="جستجوی محصول یا مواد اولیه..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-12 py-3.5 text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500/50 focus:bg-white/10 transition-all shadow-inner"
            />
          </div>

          <div className="flex gap-2 pb-2 overflow-x-auto [&::-webkit-scrollbar]:hidden">
            <button
              onClick={() => { setActiveTab("products"); setSelectedCategory(null); }}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl transition-all duration-300 font-medium ${activeTab === "products" ? "bg-blue-600 shadow-lg shadow-blue-500/25 text-white" : "bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10"}`}
            >
              <IoCafeOutline size={18} />
              منوی کافه
              <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === "products" ? "bg-white/20" : "bg-white/10"}`}>{products.length}</span>
            </button>
            <button
              onClick={() => setActiveTab("inventory")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl transition-all duration-300 font-medium ${activeTab === "inventory" ? "bg-emerald-600 shadow-lg shadow-emerald-500/25 text-white" : "bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10"}`}
            >
              <IoCubeOutline size={18} />
              فروش از انبار
              <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === "inventory" ? "bg-white/20" : "bg-white/10"}`}>{inventory.length}</span>
            </button>
            <button
              onClick={openDebtsListModal}
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-orange-500/10 border border-orange-500/20 text-orange-400 hover:bg-orange-500/20 transition-all duration-300 font-medium ml-auto"
            >
              <IoPeopleOutline size={18} />
              نسیه‌ها
              <span className="text-xs bg-orange-500/20 px-2 py-0.5 rounded-full text-orange-300">{debtsList.filter(d => d.status !== "paid").length}</span>
            </button>
          </div>
        </div>

        {/* ناحیه اسکرول شونده محصولات (فقط این قسمت اسکرول می‌خورد) */}
        <div className="flex-1 overflow-y-auto min-h-0 px-4 lg:px-6 pb-6 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-white/10 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-white/20 transition-colors">
          
          {activeTab === "products" && (
            <div className="space-y-6 animate-in fade-in duration-500">
              
              {selectedCategory && (
                <div className="flex items-center justify-between bg-white/5 border border-white/10 p-3 lg:p-4 rounded-3xl backdrop-blur-sm sticky top-0 z-10">
                  <button
                    onClick={() => setSelectedCategory(null)}
                    className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/5 hover:bg-white/15 text-zinc-300 hover:text-white transition-all active:scale-95 text-sm font-bold"
                  >
                    <IoArrowForwardOutline className="text-lg" />
                    بازگشت به دسته‌ها
                  </button>
                  <div className="text-lg lg:text-xl font-black bg-gradient-to-l from-white to-zinc-400 bg-clip-text text-transparent px-2">
                    {selectedCategory.name}
                  </div>
                </div>
              )}

              {!selectedCategory && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                  {categoryProducts.map(category => {
                    const previewProducts = category.products.slice(0, 4);
                    return (
                      <button
                        key={category.id}
                        onClick={() => setSelectedCategory(category)}
                        className="relative text-right rounded-3xl p-4 flex flex-col border border-white/5 bg-gradient-to-br from-white/[0.03] to-white/[0.01] hover:bg-white/[0.06] hover:border-blue-500/40 hover:shadow-[0_8px_30px_rgb(59,130,246,0.1)] transition-all duration-500 group overflow-hidden"
                      >
                        <div className="flex items-start justify-between mb-4 w-full">
                          <div>
                            <div className="text-lg font-bold text-white group-hover:text-blue-100 transition-colors">
                              {category.name}
                            </div>
                            <div className="text-xs font-medium text-zinc-500 mt-1.5 flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500/50"></span>
                              {category.products.length} محصول
                            </div>
                          </div>
                          <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400 group-hover:bg-blue-500 group-hover:text-white transition-all duration-300 transform group-hover:-translate-x-1">
                            <IoArrowForwardOutline />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-auto">
                          {previewProducts.map(product => (
                            <div key={product.id} className="aspect-square rounded-2xl overflow-hidden bg-black/40 border border-white/5 relative">
                              {product.image ? (
                                <img src={product.image} alt={product.name} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-700 ease-out" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-zinc-700 bg-white/[0.02]">☕</div>
                              )}
                            </div>
                          ))}
                          {Array.from({ length: Math.max(0, 4 - previewProducts.length) }).map((_, index) => (
                            <div key={`empty-${index}`} className="aspect-square rounded-2xl bg-white/[0.01] border border-white/5 border-dashed" />
                          ))}
                        </div>
                      </button>
                    );
                  })}

                  {filteredProducts.some(product => !product.categoryId) && (
                    <button
                      onClick={() => setSelectedCategory({ id: null, name: "سایر محصولات (بدون دسته)" })}
                      className="relative text-right rounded-3xl p-6 flex flex-col justify-center items-center border border-dashed border-white/10 bg-white/[0.01] hover:bg-white/[0.03] hover:border-zinc-500/50 transition-all duration-300 group"
                    >
                      <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-4 text-zinc-500 group-hover:text-zinc-300 transition-colors text-xl">📦</div>
                      <div className="text-lg font-bold text-zinc-300 group-hover:text-white transition-colors mb-2">بدون دسته‌بندی</div>
                      <div className="text-xs font-medium text-zinc-500">{filteredProducts.filter(product => !product.categoryId).length} محصول پراکنده</div>
                    </button>
                  )}
                </div>
              )}

              {selectedCategory && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {visibleProducts.map(product => {
                    const discountedPrice = calculateDiscountedPrice(product.price);
                    const hasDiscount = selectedCustomer && discountedPrice !== product.price;

                    return (
                      <button
                        key={product.id}
                        onClick={async () => {
                          const recipes = await getProductWithRecipes(product.id);
                          openCustomizeModal({ ...product, recipes });
                        }}
                        className="group flex flex-col text-right rounded-3xl border border-white/5 bg-gradient-to-b from-white/[0.04] to-transparent overflow-hidden hover:bg-white/[0.06] hover:border-emerald-500/30 hover:shadow-[0_8px_30px_rgb(16,185,129,0.1)] transition-all duration-300 active:scale-95 h-full"
                      >
                        <div className="w-full aspect-square bg-black/50 overflow-hidden relative border-b border-white/5 shrink-0">
                          {product.image ? (
                            <img src={product.image} alt={product.name} className="w-full h-full object-cover opacity-90 group-hover:opacity-100 group-hover:scale-110 transition-transform duration-700 ease-out" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-4xl text-zinc-600 bg-white/[0.01]">☕</div>
                          )}
                          
                          {hasDiscount && (
                            <div className="absolute top-3 left-3 bg-rose-500/90 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-lg">
                              {selectedCustomer.discount}٪ تخفیف
                            </div>
                          )}
                        </div>

                        <div className="p-3 flex flex-col flex-1 justify-between gap-2">
                          <div className="font-bold text-zinc-200 text-sm leading-relaxed line-clamp-2 group-hover:text-emerald-400 transition-colors">
                            {product.name}
                          </div>
                          <div className="flex flex-col items-start gap-0.5 mt-auto">
                            {hasDiscount && (
                              <div className="text-[10px] text-zinc-500 line-through decoration-rose-500/50">{product.price.toLocaleString()}</div>
                            )}
                            <div className="text-sm font-black text-emerald-400 flex items-center gap-1">
                              {discountedPrice.toLocaleString()}
                              <span className="text-[10px] font-medium text-zinc-500 font-sans">تومان</span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {visibleProducts.length === 0 && (
                    <div className="col-span-full flex flex-col items-center justify-center py-20 px-4 text-center rounded-3xl border border-dashed border-white/10 bg-white/[0.01]">
                      <div className="text-5xl mb-4 opacity-30 text-white">🍃</div>
                      <div className="text-lg font-bold text-zinc-300 mb-2">محصولی یافت نشد!</div>
                      <div className="text-sm text-zinc-500">در حال حاضر هیچ محصولی در این دسته ثبت نشده است.</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "inventory" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-4 animate-in fade-in duration-500">
              {filteredInventory.map(item => (
                <button
                  key={item.id}
                  onClick={() => addInventoryToCart(item)}
                  className="group flex flex-col text-right rounded-3xl border border-white/5 bg-gradient-to-b from-white/[0.04] to-transparent overflow-hidden hover:bg-white/[0.06] hover:border-emerald-500/30 hover:shadow-[0_8px_30px_rgb(16,185,129,0.1)] transition-all duration-300 active:scale-95 h-full"
                >
                  <div className="w-full aspect-square bg-black/50 overflow-hidden relative border-b border-white/5 shrink-0 flex items-center justify-center text-4xl text-emerald-900/40 group-hover:text-emerald-500/40 transition-colors">
                    <IoCubeOutline />
                  </div>
                  <div className="p-3 flex flex-col flex-1 justify-between gap-2">
                    <div className="font-bold text-zinc-200 text-sm leading-relaxed line-clamp-2 group-hover:text-emerald-400 transition-colors">
                      {item.name}
                    </div>
                    <div className="text-xs text-zinc-500 mt-auto">
                      موجودی: <span className="text-white font-bold">{item.unit === "KG" ? (item.quantityGrams / 1000).toFixed(2) : item.quantityCount}</span> {item.unit === "KG" ? "کیلوگرم" : "عدد"}
                    </div>
                  </div>
                </button>
              ))}
              {filteredInventory.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center py-20 px-4 text-center rounded-3xl border border-dashed border-white/10 bg-white/[0.01]">
                  <IoCubeOutline className="text-5xl mb-4 opacity-30 text-white" />
                  <div className="text-lg font-bold text-zinc-300 mb-2">موردی در انبار یافت نشد!</div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* 🔴 3. پنل راست (سبد خرید): flex flex-col محدود شده و لیست آیتم‌ها اسکرول می‌خورد */}
      <div className="w-full lg:w-[400px] shrink-0 flex flex-col min-h-0 rounded-3xl border border-white/10 bg-zinc-900/90 backdrop-blur-xl overflow-hidden shadow-2xl relative z-10 lg:h-full h-[50vh]">
        
        <div className="border-b border-white/10 p-5 bg-white/[0.02] shrink-0">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-xl font-black bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent flex items-center gap-2">
              <IoReceiptOutline /> فاکتور فروش
            </h2>
            <button
              onClick={clearCart}
              className="rounded-xl bg-red-500/10 px-3 py-1.5 text-red-400 text-xs font-bold hover:bg-red-500/20 transition-all duration-200"
            >
              لغو فاکتور
            </button>
          </div>
          <div className="text-xs font-medium text-emerald-400/80">
            {cart.reduce((sum, item) => sum + (item.unit === "KG" ? 1 : item.quantity), 0)} قلم کالا
          </div>
        </div>

        <div className="px-5 pt-4 pb-2 shrink-0">
          {selectedCustomer ? (
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 shadow-inner">
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-[10px] text-zinc-400 mb-0.5">مشتری متصل شده:</div>
                  <div className="text-sm font-bold text-emerald-50">{selectedCustomer.fullName}</div>
                  <div className="text-[10px] font-bold text-emerald-400 mt-1 bg-emerald-400/10 inline-block px-2 py-0.5 rounded-md">تخفیف ویژه: {selectedCustomer.discount}%</div>
                </div>
                <button onClick={() => setSelectedCustomer(null)} className="text-red-400 p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 transition-colors">
                  <IoCloseOutline size={18} />
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={openCustomerSelectModal}
              className="w-full p-3.5 rounded-2xl bg-white/5 border border-dashed border-white/20 text-zinc-400 text-sm font-medium hover:bg-white/10 hover:border-white/30 hover:text-white transition-all duration-300 flex items-center justify-center gap-2"
            >
              <IoPersonOutline className="text-lg" />
              اتصال مشتری (تخفیف)
            </button>
          )}
        </div>

        {/* ناحیه اسکرول شونده سبد خرید (فقط این قسمت اسکرول می‌خورد) */}
        <div className="flex-1 overflow-y-auto min-h-0 px-5 py-2 space-y-3 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-white/10 [&::-webkit-scrollbar-thumb]:rounded-full">
          {cart.map((item, idx) => (
            <div key={idx} className="rounded-2xl border border-white/5 bg-black/20 p-3.5 hover:bg-black/30 transition-colors group">
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {item.isInventoryItem ? <IoCubeOutline className="text-emerald-400 text-sm" /> : <IoCafeOutline className="text-blue-400 text-sm" />}
                    <h3 className="font-bold text-zinc-100 text-sm leading-tight">{item.name}</h3>
                  </div>
                  {item.removedItems?.length > 0 && (
                    <div className="text-[10px] text-rose-400 mb-1 flex items-center gap-1 font-medium bg-rose-500/10 inline-flex px-1.5 py-0.5 rounded">
                      بدون: {item.removedItems.join("، ")}
                    </div>
                  )}
                  <p className="text-sm font-black text-emerald-400 mt-1">
                    {item.price.toLocaleString()} تومان
                  </p>
                  {item.isInventoryItem && (
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {item.unit === "KG" ? `${Math.round(item.unitPrice).toLocaleString()} تومان / کیلو` : `${item.unitPrice.toLocaleString()} تومان / عدد`}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => removeFromCart(item.id, item.selectedOptions, item.isInventoryItem, item.inventoryItemId)}
                  className="text-zinc-600 hover:text-rose-400 transition-colors p-1"
                >
                  <IoTrashOutline size={18} />
                </button>
              </div>

              <div className="flex justify-end">
                <div className="flex items-center bg-white/5 rounded-xl border border-white/5 overflow-hidden">
                  <button
                    onClick={() => updateQuantity(item.id, -1, item.selectedOptions, item.isInventoryItem, item.inventoryItemId)}
                    className="p-2 text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <IoRemoveOutline size={14} />
                  </button>
                  <span className="text-white font-bold min-w-[50px] text-center text-xs">
                    {item.unit === "KG" ? `${item.quantity.toLocaleString()}g` : item.quantity}
                  </span>
                  <button
                    onClick={() => updateQuantity(item.id, 1, item.selectedOptions, item.isInventoryItem, item.inventoryItemId)}
                    className="p-2 text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <IoAddOutline size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {cart.length === 0 && (
            <div className="text-center text-zinc-500 h-full flex flex-col items-center justify-center">
              <IoReceiptOutline className="text-6xl mb-4 opacity-20" />
              <p className="text-sm font-medium text-zinc-400">سبد خرید شما خالی است</p>
              <p className="text-xs mt-2 opacity-60">محصولات را از منوی سمت راست انتخاب کنید</p>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 p-5 bg-white/[0.02] shrink-0 backdrop-blur-xl">
          <div className="flex justify-between items-center mb-4 bg-black/30 p-3 rounded-2xl border border-white/5">
            <span className="text-zinc-400 text-sm font-medium">مبلغ قابل پرداخت</span>
            <span className="font-black text-emerald-400 text-2xl flex items-center gap-1">
              {subtotal.toLocaleString()} <span className="text-xs font-normal text-zinc-500">تومان</span>
            </span>
          </div>

          <button
            onClick={showPaymentModalFunc}
            disabled={loading || cart.length === 0}
            className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-500 py-3.5 text-white font-black text-lg hover:shadow-[0_8px_30px_rgb(16,185,129,0.3)] hover:scale-[1.02] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                در حال ثبت فاکتور...
              </>
            ) : (
              <>
                تایید و پرداخت فاکتور
                <IoCheckmarkCircleOutline className="text-2xl" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* مدال‌ها و بخش‌های پاپ‌آپ دقیقا مثل قبل... */}
      {showCustomerSelectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in" onClick={() => setShowCustomerSelectModal(false)}>
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4 flex justify-between items-center bg-white/[0.02]">
              <h2 className="text-lg font-black text-white">انتخاب مشتری</h2>
              <button onClick={() => setShowCustomerSelectModal(false)} className="text-zinc-400 hover:text-white bg-white/5 p-2 rounded-xl"><IoCloseOutline size={20} /></button>
            </div>
            <div className="p-5">
              <input type="text" placeholder="جستجوی نام یا موبایل..." className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-white mb-4 focus:border-blue-500/50 outline-none" value={customerSearchTerm} onChange={(e) => setCustomerSearchTerm(e.target.value)} />
              <div className="space-y-2 max-h-72 overflow-auto [&::-webkit-scrollbar]:hidden">
                {filteredCustomers.map(customer => (
                  <button key={customer.id} onClick={() => { setSelectedCustomer(customer); setShowCustomerSelectModal(false); }} className="w-full text-right p-4 rounded-2xl bg-white/5 border border-transparent hover:border-emerald-500/30 hover:bg-white/10 transition-all group">
                    <div className="font-bold text-white group-hover:text-emerald-400">{customer.fullName}</div>
                    <div className="text-xs text-zinc-400 mt-1">{customer.phone}</div>
                    <div className="flex justify-between items-center mt-2 border-t border-white/5 pt-2">
                      <span className="text-xs font-medium text-emerald-400/80 bg-emerald-400/10 px-2 py-0.5 rounded">{customer.level || "برنز"}</span>
                      <span className="text-xs font-bold text-blue-400 bg-blue-400/10 px-2 py-0.5 rounded">تخفیف {customer.discount || 0}%</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in zoom-in-95" onClick={() => setShowPaymentModal(false)}>
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-6 py-5 shrink-0 bg-white/[0.02]">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-black text-white">روش پرداخت</h2>
                  <p className="text-sm font-bold text-emerald-400 mt-1">مبلغ: {subtotal.toLocaleString()} تومان</p>
                </div>
                <button onClick={() => setShowPaymentModal(false)} className="text-zinc-400 hover:text-white bg-white/5 p-2 rounded-xl"><IoCloseOutline size={20} /></button>
              </div>
            </div>

            <div className="p-6 space-y-3 overflow-y-auto no-scrollbar">
              {activeShift && activeShift.staff && (
                <button onClick={async () => {
                    if (activeShift.staff.walletBalance < subtotal) {
                      Swal.fire({ icon: "error", title: "موجودی کافی نیست", text: `اعتبار: ${activeShift.staff.walletBalance.toLocaleString()} تومان`, background: "#1a1a1a", color: "#fff" })
                      return
                    }
                    const confirm = await Swal.fire({ title: "کسر از کیف پول", text: `مبلغ ${subtotal.toLocaleString()} تومان از اعتبار کسر شود؟`, icon: "question", showCancelButton: true, confirmButtonText: "بله", cancelButtonText: "خیر", background: "#1a1a1a", color: "#fff" })
                    if (confirm.isConfirmed) { setShowPaymentModal(false); processSale("staff_wallet"); }
                  }}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl border border-blue-500/30 bg-gradient-to-r from-blue-500/10 to-transparent hover:bg-blue-500/20 transition-all text-right group"
                >
                  <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400"><IoPersonOutline size={24} /></div>
                  <div className="flex-1"><div className="font-bold text-white text-lg">کیف پول پرسنل</div><div className="text-xs text-zinc-400 mt-1">{activeShift.staff.fullName}</div></div>
                  <div className="text-blue-400 text-sm font-mono bg-blue-500/10 px-2 py-1 rounded-lg">{activeShift.staff.walletBalance.toLocaleString()} ت</div>
                </button>
              )}
              <button onClick={() => { setShowPaymentModal(false); processSale("cash"); }} className="w-full flex items-center gap-4 p-4 rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/10 to-transparent hover:bg-emerald-500/20 transition-all text-right">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400"><IoCashOutline size={24} /></div>
                <div className="flex-1"><div className="font-bold text-white text-lg">پول نقد</div><div className="text-xs text-zinc-400 mt-1">پرداخت نقدی</div></div>
              </button>
              <button onClick={() => { setShowPaymentModal(false); processSale("card"); }} className="w-full flex items-center gap-4 p-4 rounded-2xl border border-purple-500/20 bg-gradient-to-r from-purple-500/10 to-transparent hover:bg-purple-500/20 transition-all text-right">
                <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400"><IoCardOutline size={24} /></div>
                <div className="flex-1"><div className="font-bold text-white text-lg">کارتخوان</div><div className="text-xs text-zinc-400 mt-1">ارسال به دستگاه</div></div>
              </button>
              <button onClick={() => {
                  setShowPaymentModal(false)
                  Swal.fire({
                    title: "ثبت نسیه",
                    html: `<div class="text-right" style="direction: rtl"><input type="text" id="customerName" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white text-center mt-4" placeholder="نام مشتری را وارد کنید"></div>`,
                    showCancelButton: true, confirmButtonText: "ثبت نسیه", confirmButtonColor: "#f97316", background: "#1a1a1a", color: "#fff",
                    preConfirm: () => { const val = document.getElementById('customerName').value; if(!val) return false; return {customerName: val} }
                  }).then(res => { if(res.isConfirmed) processSale("debt", res.value) })
                }}
                className="w-full flex items-center gap-4 p-4 rounded-2xl border border-orange-500/20 bg-gradient-to-r from-orange-500/10 to-transparent hover:bg-orange-500/20 transition-all text-right"
              >
                <div className="w-12 h-12 rounded-full bg-orange-500/20 flex items-center justify-center text-orange-400"><IoWalletOutline size={24} /></div>
                <div className="flex-1"><div className="font-bold text-white text-lg">نسیه (بدهی)</div><div className="text-xs text-zinc-400 mt-1">ثبت در دفتر حساب</div></div>
              </button>
            </div>
          </div>
        </div>
      )}

      {customizeModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in" onClick={() => setCustomizeModal(false)}>
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-6 py-5 bg-white/[0.02]">
              <h2 className="text-lg font-black text-white mb-1">شخصی‌سازی {selectedProduct.name}</h2>
              <p className="text-xs text-zinc-400">حذف موارد دلخواه (کسر از قیمت)</p>
            </div>

            <div className="p-6 space-y-4 max-h-[50vh] overflow-auto [&::-webkit-scrollbar]:hidden">
              {selectedProduct.recipes?.map((recipe, idx) => {
                const isActive = selectedOptions[recipe.inventoryItemId] !== false
                const itemPrice = recipe.inventoryItem?.sellingPrice || 0
                const requiredAmount = Number(recipe.requiredAmount) || 0
                const deductPrice = requiredAmount * itemPrice

                return (
                  <div key={idx} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                    <div>
                      <div className="text-white text-sm font-bold mb-1">
                        {recipe.inventoryItem?.name}
                        {recipe.isOptional ? <span className="text-[10px] text-emerald-400 mr-2 bg-emerald-400/10 px-1.5 py-0.5 rounded">اختیاری</span> : <span className="text-[10px] text-zinc-500 mr-2">پایه</span>}
                      </div>
                      <div className="text-xs text-zinc-500">{requiredAmount} {recipe.inventoryItem?.unit === "KG" ? "گرم" : "عدد"}</div>
                      {recipe.isOptional && deductPrice > 0 && !isActive && (
                        <div className="text-xs font-bold text-rose-400 mt-2 flex items-center gap-1"><IoRemoveOutline/> {deductPrice.toLocaleString()} تومان</div>
                      )}
                    </div>
                    {recipe.isOptional ? (
                      <button type="button" onClick={() => setSelectedOptions({...selectedOptions, [recipe.inventoryItemId]: !isActive})} className={`relative w-14 h-7 rounded-full transition-all duration-300 ${isActive ? "bg-emerald-500" : "bg-zinc-700"}`}>
                        <div className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-md transform transition-all duration-300 ${isActive ? "left-8" : "left-1"}`} />
                      </button>
                    ) : (
                      <div className="w-14 h-7 rounded-full bg-white/5 flex items-center justify-center"><IoCheckmarkCircleOutline className="text-zinc-500"/></div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="border-t border-white/10 p-6 bg-white/[0.02]">
              <div className="flex justify-between items-center mb-4">
                <span className="text-zinc-400 text-sm">قیمت نهایی:</span>
                <span className="text-2xl font-black text-emerald-400">{calculateDiscountedPrice(getDiscountedPrice()).toLocaleString()} تومان</span>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setCustomizeModal(false)} className="flex-1 py-3 rounded-2xl bg-white/5 text-zinc-300 font-bold hover:bg-white/10 transition-colors">انصراف</button>
                <button onClick={addToCartWithOptions} className="flex-[2] py-3 rounded-2xl bg-blue-600 text-white font-bold hover:bg-blue-500 hover:shadow-[0_8px_30px_rgb(59,130,246,0.3)] transition-all">افزودن به سبد</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}