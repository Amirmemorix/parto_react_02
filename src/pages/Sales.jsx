// src/pages/Sales.jsx

import { useEffect, useState } from "react"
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
  IoPersonOutline
} from "react-icons/io5"

export default function Sales() {
  const [products, setProducts] = useState([])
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
  }, [])

  async function loadProducts() {
    try {
      const res = await window.api.productsList()
      setProducts(res || [])
    } catch (err) {
      console.error(err)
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

  // محاسبه قیمت با تخفیف مشتری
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
        icon: "warning",
        title: "موجودی کافی نیست",
        text: `موجودی ${inventoryItem.name} به اتمام رسیده است`,
        background: "#1a1a1a",
        color: "#fff",
        confirmButtonColor: "#3b82f6"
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
        showCancelButton: true,
        confirmButtonText: "افزودن به سبد",
        cancelButtonText: "انصراف",
        confirmButtonColor: "#10b981",
        cancelButtonColor: "#6b7280",
        background: "#1a1a1a",
        color: "#fff",
        preConfirm: () => {
          const priceVal = Number(document.getElementById('priceInput').value)
          const qtyVal = Number(document.getElementById('quantityInput').value)
          if (!priceVal || priceVal <= 0) {
            Swal.showValidationMessage('قیمت معتبر وارد کنید')
            return false
          }
          if (!qtyVal || qtyVal <= 0) {
            Swal.showValidationMessage('مقدار معتبر وارد کنید')
            return false
          }
          if (qtyVal > currentStock) {
            Swal.showValidationMessage(`موجودی کافی نیست. حداکثر ${currentStock} ${isKg ? "گرم" : "عدد"} موجود است`)
            return false
          }
          return { price: priceVal, quantity: qtyVal }
        }
      }).then((result) => {
        if (result.isConfirmed && result.value) {
          let totalPrice
          if (isKg) {
            totalPrice = Math.round(result.value.quantity * result.value.price / 1000)
          } else {
            totalPrice = result.value.price * result.value.quantity
          }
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
      showCancelButton: true,
      confirmButtonText: "افزودن به سبد 🛒",
      cancelButtonText: "انصراف",
      confirmButtonColor: "#10b981",
      cancelButtonColor: "#6b7280",
      background: "#1a1a1a",
      color: "#fff",
      didOpen: () => {
        const slider = document.getElementById('quantitySlider')
        const input = document.getElementById('quantityInput')
        const totalPriceSpan = document.getElementById('totalPrice')

        const updateValue = (val) => {
          const value = Number(val)
          if (slider) slider.value = value
          if (input) input.value = value

          if (isKg) {
            const total = Math.round(value * price / 1000)
            if (totalPriceSpan) totalPriceSpan.innerHTML = `${total.toLocaleString()} تومان`
          } else {
            const total = value * price
            if (totalPriceSpan) totalPriceSpan.innerHTML = `${total.toLocaleString()} تومان`
          }
        }

        if (slider) {
          slider.addEventListener('input', (e) => updateValue(e.target.value))
        }
        if (input) {
          input.addEventListener('input', (e) => updateValue(e.target.value))
        }
      },
      preConfirm: () => {
        const quantity = Number(document.getElementById('quantityInput')?.value)
        if (!quantity || quantity <= 0) {
          Swal.showValidationMessage('مقدار معتبر وارد کنید')
          return false
        }
        if (quantity > currentStock) {
          Swal.showValidationMessage(`موجودی کافی نیست. حداکثر ${currentStock} ${isKg ? "گرم" : "عدد"} موجود است`)
          return false
        }
        return quantity
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        const quantity = result.value
        let totalPrice
        if (isKg) {
          totalPrice = Math.round(quantity * price / 1000)
        } else {
          totalPrice = quantity * price
        }
        addToCartWithQuantity(inventoryItem, quantity, totalPrice)
      }
    })
  }

  function addToCartWithQuantity(inventoryItem, quantity, price) {
    const unitPrice = inventoryItem.unit === "KG"
      ? (price / quantity) * 1000
      : price

    const cartItem = {
      id: `inv_${inventoryItem.id}`,
      name: inventoryItem.name,
      price: price,
      originalPrice: price,
      quantity: quantity,
      isInventoryItem: true,
      inventoryItemId: inventoryItem.id,
      unit: inventoryItem.unit,
      unitPrice: unitPrice
    }

    const existingIndex = cart.findIndex(item =>
      item.isInventoryItem && item.inventoryItemId === inventoryItem.id
    )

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
        const itemTotalPrice = requiredAmount * itemPrice
        finalPrice -= itemTotalPrice
        removedItems.push(recipe.inventoryItem?.name)
      }
    })

    finalPrice = Math.max(0, finalPrice)
    finalPrice = calculateDiscountedPrice(finalPrice)

    const cartItem = {
      id: selectedProduct.id,
      name: selectedProduct.name,
      price: finalPrice,
      originalPrice: selectedProduct.price,
      quantity: 1,
      recipes: selectedProduct.recipes,
      selectedOptions: { ...selectedOptions },
      removedItems: removedItems,
      isInventoryItem: false
    }

    const existingIndex = cart.findIndex(item =>
      !item.isInventoryItem && item.id === selectedProduct.id &&
      JSON.stringify(item.selectedOptions) === JSON.stringify(selectedOptions)
    )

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
      if (isInventoryItem) {
        return item.isInventoryItem && item.inventoryItemId === inventoryItemId
      } else {
        return !item.isInventoryItem && item.id === id &&
          JSON.stringify(item.selectedOptions) === JSON.stringify(options)
      }
    })

    if (itemIndex === -1) return

    const item = cart[itemIndex]

    if (item.isInventoryItem && item.unit === "KG") {
      const deltaGrams = delta * 100
      let newQuantity = item.quantity + deltaGrams

      if (newQuantity <= 0) {
        removeFromCart(id, options, isInventoryItem, inventoryItemId)
      } else {
        const newPrice = Math.round((newQuantity * item.unitPrice) / 1000)
        const newCart = [...cart]
        newCart[itemIndex] = { ...item, quantity: newQuantity, price: newPrice }
        setCart(newCart)
      }
    } else if (item.isInventoryItem && item.unit === "COUNT") {
      const newQuantity = item.quantity + delta
      if (newQuantity <= 0) {
        removeFromCart(id, options, isInventoryItem, inventoryItemId)
      } else {
        const newPrice = newQuantity * item.unitPrice
        const newCart = [...cart]
        newCart[itemIndex] = { ...item, quantity: newQuantity, price: newPrice }
        setCart(newCart)
      }
    } else {
      const newQuantity = item.quantity + delta
      if (newQuantity <= 0) {
        removeFromCart(id, options, isInventoryItem, inventoryItemId)
      } else {
        const newCart = [...cart]
        newCart[itemIndex] = { ...item, quantity: newQuantity }
        setCart(newCart)
      }
    }
  }

  function removeFromCart(id, options, isInventoryItem, inventoryItemId) {
    setCart(cart.filter(item => {
      if (isInventoryItem) {
        return !(item.isInventoryItem && item.inventoryItemId === inventoryItemId)
      } else {
        return !(!item.isInventoryItem && item.id === id &&
          JSON.stringify(item.selectedOptions) === JSON.stringify(options))
      }
    }))
  }

  function clearCart() {
    Swal.fire({
      title: "پاک کردن سبد خرید؟",
      text: "تمامی آیتم‌ها حذف خواهند شد",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "بله",
      cancelButtonText: "خیر",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#3b82f6",
      background: "#1a1a1a",
      color: "#fff"
    }).then((result) => {
      if (result.isConfirmed) {
        setCart([])
      }
    })
  }

  // ============== روش‌های پرداخت ==============

  function showPaymentModalFunc() {
    if (cart.length === 0) {
      Swal.fire({
        icon: "error",
        title: "سبد خرید خالی است",
        background: "#1a1a1a",
        color: "#fff",
        confirmButtonColor: "#3b82f6"
      })
      return
    }
    setShowPaymentModal(true)
  }

  // ============== انتخاب مشتری ==============

  function openCustomerSelectModal() {
    setCustomerSearchTerm("")
    setShowCustomerSelectModal(true)
  }

  const filteredCustomers = customers.filter(c =>
    c.fullName.includes(customerSearchTerm) ||
    c.phone.includes(customerSearchTerm)
  )

  // ============== نسیه (Debt) ==============

  async function loadDebtsList() {
    setDebtsLoading(true)
    try {
      const res = await window.api.debtsList()
      setDebtsList(res || [])
    } catch (err) {
      console.error(err)
    } finally {
      setDebtsLoading(false)
    }
  }

  function openDebtsListModal() {
    loadDebtsList()
    setShowDebtsListModal(true)
  }

  function getStatusBadge(status) {
    switch (status) {
      case "active":
        return <span className="px-2 py-1 rounded-full text-xs bg-red-500/20 text-red-400">پرداخت نشده</span>
      case "partially_paid":
        return <span className="px-2 py-1 rounded-full text-xs bg-orange-500/20 text-orange-400">تسویه جزئی</span>
      case "paid":
        return <span className="px-2 py-1 rounded-full text-xs bg-emerald-500/20 text-emerald-400">تسویه شده</span>
      default:
        return <span className="px-2 py-1 rounded-full text-xs bg-zinc-500/20 text-zinc-400">نامشخص</span>
    }
  }

  async function deleteDebt(debt) {
    const result = await Swal.fire({
      title: "حذف نسیه",
      text: `آیا از حذف نسیه ${debt.customerName} مطمئن هستید؟`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "بله، حذف کن",
      cancelButtonText: "انصراف",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      background: "#1a1a1a",
      color: "#fff"
    })

    if (result.isConfirmed) {
      await window.api.debtsDelete(debt.id)
      loadDebtsList()
      Swal.fire({
        icon: "success",
        title: "حذف شد",
        timer: 1500,
        background: "#1a1a1a",
        color: "#fff"
      })
    }
  }

  // ============== پردازش نهایی فروش ==============

  async function processSale(method, debtInfo = null) {
    setLoading(true)
    try {
      const freshInventory = await window.api.inventoryList()
      const currentInventory = freshInventory.ok ? freshInventory.data : []

      const requiredMaterials = {}

      for (const item of cart) {
        if (item.isInventoryItem) {
          const invId = item.inventoryItemId
          let requiredAmount = item.quantity

          const inventoryItem = currentInventory.find(i => i.id === invId)
          if (inventoryItem?.unit === "KG") {
            requiredAmount = item.quantity
          }

          if (!requiredMaterials[invId]) {
            requiredMaterials[invId] = 0
          }
          requiredMaterials[invId] += requiredAmount
        } else {
          for (const recipe of item.recipes) {
            if (recipe.isOptional && item.selectedOptions[recipe.inventoryItemId] === false) {
              continue
            }

            const requiredAmount = Number(recipe.requiredAmount) * item.quantity
            const invId = recipe.inventoryItemId

            if (!requiredMaterials[invId]) {
              requiredMaterials[invId] = 0
            }
            requiredMaterials[invId] += requiredAmount
          }
        }
      }

      for (const [invId, required] of Object.entries(requiredMaterials)) {
        const inventoryItem = currentInventory.find(i => i.id === Number(invId))

        if (!inventoryItem) {
          throw new Error(`ماده اولیه با شناسه ${invId} یافت نشد`)
        }

        let available = 0
        if (inventoryItem.unit === "COUNT") {
          available = Number(inventoryItem.quantityCount || 0)
        } else {
          available = Number(inventoryItem.quantityGrams || 0)
        }

        if (available < required) {
          const unitName = inventoryItem.unit === "COUNT" ? "عدد" : "گرم"
          throw new Error(`موجودی "${inventoryItem.name}" کافی نیست.\nموجودی: ${available} ${unitName}\nنیاز: ${required} ${unitName}`)
        }
      }

      for (const [invId, required] of Object.entries(requiredMaterials)) {
        const inventoryItem = currentInventory.find(i => i.id === Number(invId))

        if (inventoryItem.unit === "COUNT") {
          const current = Number(inventoryItem.quantityCount || 0)
          const newQuantity = current - required

          await window.api.inventoryUpdate({
            id: Number(invId),
            name: inventoryItem.name,
            unit: "COUNT",
            quantity: newQuantity
          })
        } else {
          const current = Number(inventoryItem.quantityGrams || 0)
          const newQuantity = current - required

          await window.api.inventoryUpdate({
            id: Number(invId),
            name: inventoryItem.name,
            unit: "KG",
            quantity: newQuantity / 1000
          })
        }
      }

      const totalAmount = subtotal

      // ثبت فاکتور در دیتابیس
      const saleData = {
        totalAmount: totalAmount,
        paymentMethod: method,
        customerId: selectedCustomer?.id || null,
        customerName: selectedCustomer?.fullName || null,
        items: cart.map(item => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          total: item.price * (item.unit === "KG" ? 1 : item.quantity),
          type: item.isInventoryItem ? "inventory" : "product",
          removedItems: item.removedItems || []
        }))
      }

      await window.api.createSale(saleData)

      // ثبت نسیه در دیتابیس
      if (method === "debt" && debtInfo) {
        await window.api.debtsCreate({
          customerName: debtInfo.customerName,
          phone: debtInfo.phone || null,
          amount: totalAmount,
          description: debtInfo.description || `خرید از منوی کافه - ${new Date().toLocaleString("fa-IR")}`,
          items: JSON.stringify(cart.map(item => ({
            name: item.name,
            quantity: item.quantity,
            price: item.price
          })))
        })
      }

      let methodText = ""
      let methodIcon = ""
      let extraInfo = ""

      switch (method) {
        case "cash":
          methodText = "نقدی"
          methodIcon = "💰"
          extraInfo = `<div class="text-xs text-emerald-400 mt-2">پرداخت نقدی انجام شد</div>`
          break
        case "cart":
          methodText = "کارت به کارت"
          methodIcon = "💳"
          extraInfo = `<div class="text-xs text-emerald-400 mt-2">پرداخت کارت به کارت انجام شد</div>`
          break
        case "card":
          methodText = "کارتخوان"
          methodIcon = "💳"
          extraInfo = `<div class="text-xs text-emerald-400 mt-2">پرداخت با کارتخوان انجام شد</div>`
          break
        case "debt":
          methodText = "نسیه"
          methodIcon = "📝"
          extraInfo = `<div class="text-xs text-orange-400 mt-2">نسیه برای ${debtInfo?.customerName} ثبت شد</div>`
          break
        default:
          methodText = "نامشخص"
          methodIcon = "❓"
      }

      Swal.fire({
        icon: "success",
        title: method === "debt" ? "نسیه با موفقیت ثبت شد! 📝" : "فروش با موفقیت ثبت شد! 🎉",
        html: `
        <div class="text-right" style="direction: rtl">
          <p><strong>مبلغ کل:</strong> ${totalAmount.toLocaleString()} تومان</p>
          <p><strong>روش پرداخت:</strong> ${methodIcon} ${methodText}</p>
          ${extraInfo}
          <p><strong>تعداد آیتم:</strong> ${cart.reduce((s, i) => s + i.quantity, 0)}</p>
        </div>
      `,
        background: "#1a1a1a",
        color: "#fff",
        confirmButtonText: "باشه",
        confirmButtonColor: "#10b981"
      })

      setCart([])
      setSelectedCustomer(null)
      await loadInventory()
      await loadProducts()
      await loadCustomers()

    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "خطا در ثبت فروش",
        text: err.message,
        background: "#1a1a1a",
        color: "#fff",
        confirmButtonColor: "#ef4444"
      })
    } finally {
      setLoading(false)
      setShowPaymentModal(false)
    }
  }

  const subtotal = cart.reduce((sum, item) => {
    if (item.isInventoryItem && item.unit === "KG") {
      return sum + item.price
    } else if (item.isInventoryItem && item.unit === "COUNT") {
      return sum + item.price
    } else {
      return sum + (item.price * item.quantity)
    }
  }, 0)

  const filteredProducts = products.filter(p => p.name.includes(searchTerm))
  const filteredInventory = inventory.filter(i => i.name.includes(searchTerm))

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
    <div className="h-full flex flex-col lg:flex-row gap-4 p-4">
      {/* LEFT PANEL */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="mb-4">
          <div className="relative">
            <IoSearchOutline className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 text-xl" />
            <input
              type="text"
              placeholder="جستجوی محصول یا مواد اولیه..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-12 py-3 text-white placeholder:text-zinc-400 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50"
            />
          </div>
        </div>

        <div className="flex gap-2 mb-4 border-b border-white/10 pb-2 overflow-auto no-scrollbar">
          <button
            onClick={() => setActiveTab("products")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${activeTab === "products"
                ? "bg-blue-600 text-white"
                : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
          >
            <IoCafeOutline size={18} />
            منوی کافه
            <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">
              {products.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("inventory")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200 ${activeTab === "inventory"
                ? "bg-emerald-600 text-white"
                : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
          >
            <IoCubeOutline size={18} />
            فروش از انبار
            <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">
              {inventory.length}
            </span>
          </button>
          <button
            onClick={openDebtsListModal}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600/20 text-orange-400 hover:bg-orange-600/30 transition-all duration-200"
          >
            <IoPeopleOutline size={18} />
            نسیه‌ها
            <span className="text-xs bg-orange-500/30 px-1.5 py-0.5 rounded-full">
              {debtsList.filter(d => d.status !== "paid").length}
            </span>
          </button>
        </div>

        <div className="flex-1 overflow-auto no-scrollbar">
          {activeTab === "products" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredProducts.map((product) => {
                const discountedPrice = calculateDiscountedPrice(product.price)
                return (
                  <button
                    key={product.id}
                    onClick={async () => {
                      const recipes = await getProductWithRecipes(product.id)
                      const productWithRecipes = { ...product, recipes }
                      openCustomizeModal(productWithRecipes)
                    }}
                    className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/5 to-transparent p-4 text-right hover:border-blue-500/50 hover:bg-white/10 transition-all duration-200"
                  >
                    <div className="mb-3">
                      <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500/30 to-purple-500/30 flex items-center justify-center">
                        <IoCafeOutline className="text-blue-400 text-xl" />
                      </div>
                    </div>
                    <div className="font-bold text-white text-sm mb-1 line-clamp-2">{product.name}</div>
                    <div className="text-lg font-bold bg-gradient-to-r from-emerald-400 to-green-400 bg-clip-text text-transparent">
                      {discountedPrice.toLocaleString()} تومان
                    </div>
                    {selectedCustomer && discountedPrice !== product.price && (
                      <div className="text-xs text-green-400 mt-1">با تخفیف {selectedCustomer.discount}%</div>
                    )}
                  </button>
                )
              })}
              {filteredProducts.length === 0 && (
                <div className="col-span-full text-center text-zinc-400 py-20">
                  <IoCafeOutline className="text-6xl mx-auto mb-4 opacity-30" />
                  <p>محصولی یافت نشد</p>
                </div>
              )}
            </div>
          )}

          {activeTab === "inventory" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredInventory.map((item) => {
                const currentStock = item.unit === "COUNT"
                  ? Number(item.quantityCount || 0)
                  : Number(item.quantityGrams || 0)
                const discountedPrice = calculateDiscountedPrice(item.sellingPrice || 0)

                return (
                  <button
                    key={item.id}
                    onClick={() => addInventoryToCart(item)}
                    disabled={currentStock <= 0}
                    className={`rounded-2xl border p-4 text-right transition-all duration-200 ${currentStock > 0
                        ? "border-white/10 bg-gradient-to-br from-white/5 to-transparent hover:border-emerald-500/50 hover:bg-white/10"
                        : "border-red-500/20 bg-red-500/5 opacity-50 cursor-not-allowed"
                      }`}
                  >
                    <div className="mb-3">
                      <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${currentStock > 0
                          ? "bg-gradient-to-br from-emerald-500/30 to-teal-500/30"
                          : "bg-red-500/20"
                        }`}>
                        <IoCubeOutline className={`text-xl ${currentStock > 0 ? "text-emerald-400" : "text-red-400"
                          }`} />
                      </div>
                    </div>
                    <div className="font-bold text-white text-sm mb-1 line-clamp-2">{item.name}</div>
                    <div className="text-xs text-zinc-400 mb-2">
                      {item.unit === "KG" ? "کیلوگرم" : "تعداد"}
                    </div>
                    <div className={`text-sm font-bold ${currentStock > 0 ? "text-emerald-400" : "text-red-400"
                      }`}>
                      موجودی: {currentStock.toLocaleString()} {item.unit === "KG" ? "گرم" : "عدد"}
                    </div>
                    <div className="text-xs text-emerald-400 mt-1">
                      {discountedPrice.toLocaleString()} تومان
                    </div>
                  </button>
                )
              })}
              {filteredInventory.length === 0 && (
                <div className="col-span-full text-center text-zinc-400 py-20">
                  <IoCubeOutline className="text-6xl mx-auto mb-4 opacity-30" />
                  <p>ماده اولیه‌ای یافت نشد</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANEL - Cart */}
      <div className="lg:w-[420px] w-full flex-shrink-0 rounded-2xl border border-white/10 bg-gradient-to-b from-zinc-900/80 to-zinc-950/80 backdrop-blur-sm flex flex-col h-[600px] lg:h-auto">
        <div className="border-b border-white/10 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xl font-bold bg-gradient-to-r from-white to-zinc-300 bg-clip-text text-transparent">سبد خرید</h2>
            <button
              onClick={clearCart}
              className="rounded-xl bg-red-500/10 px-3 py-1.5 text-red-400 text-sm hover:bg-red-500/20 transition-all duration-200"
            >
              پاک کردن
            </button>
          </div>
          <div className="text-sm text-zinc-400">
            {cart.length} آیتم
          </div>
        </div>

        {/* انتخاب مشتری */}
        <div className="px-4 pt-2">
          {selectedCustomer ? (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-xs text-zinc-400">مشتری:</div>
                  <div className="text-sm font-bold text-white">{selectedCustomer.fullName}</div>
                  <div className="text-xs text-emerald-400">تخفیف: {selectedCustomer.discount}%</div>
                </div>
                <button onClick={() => setSelectedCustomer(null)} className="text-red-400 text-xs px-2 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20">
                  حذف
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={openCustomerSelectModal}
              className="w-full p-3 rounded-xl bg-white/5 border border-dashed border-white/20 text-zinc-400 text-sm hover:bg-white/10 transition-all duration-200 flex items-center justify-center gap-2"
            >
              <IoPersonOutline />
              انتخاب مشتری (دریافت تخفیف)
            </button>
          )}
        </div>

        <div className="flex-1 overflow-auto no-scrollbar p-4 space-y-2">
          {cart.map((item, idx) => (
            <div key={idx} className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    {item.isInventoryItem ? (
                      <IoCubeOutline className="text-emerald-400 text-sm" />
                    ) : (
                      <IoCafeOutline className="text-blue-400 text-sm" />
                    )}
                    <h3 className="font-bold text-white text-sm">{item.name}</h3>
                  </div>
                  {item.removedItems?.length > 0 && (
                    <div className="text-xs text-red-400 mt-1 flex items-center gap-1">
                      <IoCloseOutline className="w-3 h-3" />
                      بدون {item.removedItems.join("، ")}
                    </div>
                  )}
                  <p className="text-sm font-bold text-emerald-400 mt-1">
                    {item.price.toLocaleString()} تومان
                  </p>
                  {item.isInventoryItem && (
                    <div className="text-xs text-zinc-500 mt-0.5">
                      {item.unit === "KG"
                        ? `${Math.round(item.unitPrice).toLocaleString()} تومان/کیلو`
                        : `${item.unitPrice.toLocaleString()} تومان/عدد`}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => removeFromCart(item.id, item.selectedOptions, item.isInventoryItem, item.inventoryItemId)}
                  className="text-red-400 hover:text-red-300 transition-colors p-1"
                >
                  <IoTrashOutline size={16} />
                </button>
              </div>

              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateQuantity(item.id, -1, item.selectedOptions, item.isInventoryItem, item.inventoryItemId)}
                    className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20 transition-all duration-200"
                  >
                    <IoRemoveOutline size={14} />
                  </button>
                  <span className="text-white font-bold min-w-[60px] text-center text-sm">
                    {item.unit === "KG" ? `${item.quantity.toLocaleString()} گرم` : item.quantity}
                  </span>
                  <button
                    onClick={() => updateQuantity(item.id, 1, item.selectedOptions, item.isInventoryItem, item.inventoryItemId)}
                    className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20 transition-all duration-200"
                  >
                    <IoAddOutline size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {cart.length === 0 && (
            <div className="text-center text-zinc-400 py-16">
              <IoReceiptOutline className="text-5xl mx-auto mb-3 opacity-30" />
              <p className="text-sm">سبد خرید خالی است</p>
              <p className="text-xs mt-1">محصول یا ماده اولیه را انتخاب کنید</p>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-zinc-400 text-sm">جمع کل:</span>
            <span className="font-bold text-white text-xl">
              {subtotal.toLocaleString()} تومان
            </span>
          </div>

          <button
            onClick={showPaymentModalFunc}
            disabled={loading || cart.length === 0}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 py-3 text-white font-bold hover:shadow-lg hover:shadow-emerald-500/25 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                در حال ثبت...
              </div>
            ) : (
              <>
                تایید و پرداخت
                <IoCheckmarkCircleOutline className="inline mr-2 text-lg" />
              </>
            )}
          </button>

          <button
            onClick={() => window.print()}
            className="w-full rounded-xl border border-white/10 py-2.5 text-zinc-300 text-sm hover:bg-white/5 transition-all duration-200"
          >
            <IoPrintOutline className="inline ml-2" />
            چاپ پیش‌فاکتور
          </button>
        </div>
      </div>

      {/* ============== مودال انتخاب مشتری ============== */}
      {showCustomerSelectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowCustomerSelectModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-white">انتخاب مشتری</h2>
              <button onClick={() => setShowCustomerSelectModal(false)} className="text-zinc-400 hover:text-white">
                <IoCloseOutline size={24} />
              </button>
            </div>
            <div className="p-4">
              <input
                type="text"
                placeholder="جستجوی مشتری (نام یا شماره تماس)..."
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white mb-3"
                value={customerSearchTerm}
                onChange={(e) => setCustomerSearchTerm(e.target.value)}
              />
              <div className="space-y-2 max-h-96 overflow-auto">
                {filteredCustomers.map(customer => (
                  <button
                    key={customer.id}
                    onClick={() => {
                      setSelectedCustomer(customer)
                      setShowCustomerSelectModal(false)
                    }}
                    className="w-full text-right p-3 rounded-xl bg-white/5 hover:bg-white/10 transition group"
                  >
                    <div className="font-bold text-white group-hover:text-emerald-400">{customer.fullName}</div>
                    <div className="text-xs text-zinc-400">{customer.phone}</div>
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-xs text-emerald-400">{customer.level || "برنز"}</span>
                      <span className="text-xs text-blue-400">تخفیف {customer.discount || 0}%</span>
                    </div>
                  </button>
                ))}
                {filteredCustomers.length === 0 && (
                  <div className="text-center text-zinc-400 py-8">
                    مشتری‌ای یافت نشد
                  </div>
                )}
              </div>
            </div>
            <div className="border-t border-white/10 px-5 py-4">
              <button className="w-full py-2 rounded-xl bg-emerald-600 text-white" onClick={() => setShowCustomerSelectModal(false)}>
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============== مودال انتخاب روش پرداخت ============== */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowPaymentModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4">
              <h2 className="text-lg font-extrabold text-white text-center">
                انتخاب روش پرداخت
              </h2>
              <p className="text-xs text-zinc-400 text-center mt-1">
                مبلغ قابل پرداخت: {subtotal.toLocaleString()} تومان
              </p>
            </div>

            <div className="p-5 space-y-3">
              <button
                onClick={() => {
                  setShowPaymentModal(false)
                  processSale("cash")
                }}
                className="w-full flex items-center gap-4 p-4 rounded-xl border border-white/10 bg-gradient-to-r from-emerald-500/10 to-green-500/10 hover:border-emerald-500/50 hover:bg-white/10 transition-all duration-200"
              >
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <IoCashOutline className="w-6 h-6 text-emerald-400" />
                </div>
                <div className="flex-1 text-right">
                  <div className="font-bold text-white text-lg">پول نقد</div>
                  <div className="text-xs text-zinc-400">پرداخت با پول نقد</div>
                </div>
                <div className="text-emerald-400 text-xl">›</div>
              </button>

              <button
                onClick={() => {
                  setShowPaymentModal(false)
                  Swal.fire({
                    title: "پرداخت کارت به کارت",
                    html: `
                      <div class="text-right" style="direction: rtl">
                        <div class="bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-xl p-4 mb-4 border border-blue-500/20">
                          <div class="text-xs text-zinc-400 mb-1">شماره کارت:</div>
                          <div class="text-xl font-bold text-blue-400 font-mono">6037-9975-1234-5678</div>
                        </div>
                        <div class="bg-black/30 rounded-xl p-4 mb-4">
                          <div class="flex justify-between mb-2">
                            <span class="text-xs text-zinc-400">به نام:</span>
                            <span class="text-sm text-white">کافه اولگا</span>
                          </div>
                          <div class="flex justify-between">
                            <span class="text-xs text-zinc-400">مبلغ:</span>
                            <span class="text-lg font-bold text-emerald-400">${subtotal.toLocaleString()} تومان</span>
                          </div>
                        </div>
                        <div class="text-xs text-zinc-500 text-center">
                          لطفا پس از واریز، دکمه "پرداخت انجام شد" را بزنید
                        </div>
                      </div>
                    `,
                    showCancelButton: true,
                    confirmButtonText: "پرداخت انجام شد ✅",
                    cancelButtonText: "انصراف",
                    confirmButtonColor: "#10b981",
                    cancelButtonColor: "#6b7280",
                    background: "#1a1a1a",
                    color: "#fff"
                  }).then((result) => {
                    if (result.isConfirmed) {
                      processSale("cart")
                    }
                  })
                }}
                className="w-full flex items-center gap-4 p-4 rounded-xl border border-white/10 bg-gradient-to-r from-blue-500/10 to-purple-500/10 hover:border-blue-500/50 hover:bg-white/10 transition-all duration-200"
              >
                <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center">
                  <IoCardOutline className="w-6 h-6 text-blue-400" />
                </div>
                <div className="flex-1 text-right">
                  <div className="font-bold text-white text-lg">کارت به کارت</div>
                  <div className="text-xs text-zinc-400">انتقال به شماره کارت</div>
                </div>
                <div className="text-blue-400 text-xl">›</div>
              </button>

              <button
                onClick={() => {
                  setShowPaymentModal(false)
                  let timeoutId
                  Swal.fire({
                    title: "اتصال به کارتخوان",
                    html: `
                      <div class="text-center" style="direction: rtl">
                        <div class="bg-gradient-to-r from-purple-500/10 to-pink-500/10 rounded-xl p-4 mb-4 border border-purple-500/20">
                          <div class="animate-pulse mb-2">
                            <svg class="w-12 h-12 mx-auto text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                          </div>
                          <div class="text-sm text-white">در حال اتصال به کارتخوان...</div>
                          <div class="text-xs text-zinc-400 mt-1">لطفا کارت خود را وارد کنید</div>
                        </div>
                        <div class="bg-black/30 rounded-xl p-4">
                          <div class="flex justify-between">
                            <span class="text-xs text-zinc-400">مبلغ:</span>
                            <span class="text-lg font-bold text-emerald-400">${subtotal.toLocaleString()} تومان</span>
                          </div>
                        </div>
                      </div>
                    `,
                    showCancelButton: true,
                    confirmButtonText: "پرداخت موفق ✅",
                    cancelButtonText: "پرداخت ناموفق ❌",
                    confirmButtonColor: "#10b981",
                    cancelButtonColor: "#ef4444",
                    background: "#1a1a1a",
                    color: "#fff",
                    didOpen: () => {
                      timeoutId = setTimeout(() => {
                        Swal.clickConfirm()
                      }, 3000)
                    },
                    willClose: () => {
                      if (timeoutId) clearTimeout(timeoutId)
                    }
                  }).then((result) => {
                    if (result.isConfirmed) {
                      processSale("card")
                    } else {
                      Swal.fire({
                        icon: "error",
                        title: "پرداخت ناموفق",
                        text: "لطفا مجددا تلاش کنید",
                        background: "#1a1a1a",
                        color: "#fff",
                        confirmButtonColor: "#3b82f6"
                      })
                    }
                  })
                }}
                className="w-full flex items-center gap-4 p-4 rounded-xl border border-white/10 bg-gradient-to-r from-purple-500/10 to-pink-500/10 hover:border-purple-500/50 hover:bg-white/10 transition-all duration-200"
              >
                <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center">
                  <svg className="w-6 h-6 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div className="flex-1 text-right">
                  <div className="font-bold text-white text-lg">کارتخوان</div>
                  <div className="text-xs text-zinc-400">پرداخت با دستگاه کارتخوان</div>
                </div>
                <div className="text-purple-400 text-xl">›</div>
              </button>

              <button
                onClick={() => {
                  setShowPaymentModal(false)
                  Swal.fire({
                    title: "ثبت نسیه",
                    html: `
                      <div class="text-right" style="direction: rtl">
                        <div class="bg-gradient-to-r from-orange-500/10 to-red-500/10 rounded-xl p-4 mb-4 border border-orange-500/20">
                          <div class="text-xs text-zinc-400 mb-1">مبلغ کل:</div>
                          <div class="text-2xl font-bold text-orange-400">${subtotal.toLocaleString()} تومان</div>
                        </div>
                        <div class="mb-4">
                          <label class="text-sm text-zinc-400">نام مشتری *</label>
                          <input type="text" id="customerName" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white text-center mt-2" placeholder="نام و نام خانوادگی">
                        </div>
                        <div class="mb-4">
                          <label class="text-sm text-zinc-400">شماره تماس (اختیاری)</label>
                          <input type="tel" id="phone" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white text-center mt-2" placeholder="مثلاً 0912xxx">
                        </div>
                        <div class="mb-4">
                          <label class="text-sm text-zinc-400">توضیحات (اختیاری)</label>
                          <textarea id="description" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white mt-2" rows="2" placeholder="توضیحات اضافی..."></textarea>
                        </div>
                      </div>
                    `,
                    showCancelButton: true,
                    confirmButtonText: "ثبت نسیه 📝",
                    cancelButtonText: "انصراف",
                    confirmButtonColor: "#f97316",
                    cancelButtonColor: "#6b7280",
                    background: "#1a1a1a",
                    color: "#fff",
                    preConfirm: () => {
                      const customerName = document.getElementById('customerName').value
                      if (!customerName || customerName.trim() === "") {
                        Swal.showValidationMessage('لطفاً نام مشتری را وارد کنید')
                        return false
                      }
                      return {
                        customerName: customerName.trim(),
                        phone: document.getElementById('phone').value,
                        description: document.getElementById('description').value
                      }
                    }
                  }).then(async (result) => {
                    if (result.isConfirmed) {
                      await processSale("debt", result.value)
                    }
                  })
                }}
                className="w-full flex items-center gap-4 p-4 rounded-xl border border-white/10 bg-gradient-to-r from-orange-500/10 to-red-500/10 hover:border-orange-500/50 hover:bg-white/10 transition-all duration-200"
              >
                <div className="w-12 h-12 rounded-full bg-orange-500/20 flex items-center justify-center">
                  <IoWalletOutline className="w-6 h-6 text-orange-400" />
                </div>
                <div className="flex-1 text-right">
                  <div className="font-bold text-white text-lg">نسیه (بدهی)</div>
                  <div className="text-xs text-zinc-400">ثبت به عنوان بدهی مشتری</div>
                </div>
                <div className="text-orange-400 text-xl">›</div>
              </button>
            </div>

            <div className="border-t border-white/10 px-5 py-4">
              <button
                onClick={() => setShowPaymentModal(false)}
                className="w-full rounded-xl py-2.5 text-zinc-300 text-sm hover:bg-white/5 transition-all duration-200"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============== مودال لیست نسیه‌ها ============== */}
      {showDebtsListModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowDebtsListModal(false)}>
          <div className="w-full max-w-4xl max-h-[80vh] overflow-auto rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-zinc-950 border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-extrabold text-white">مدیریت نسیه‌ها</h2>
                <p className="text-xs text-zinc-400 mt-0.5">مشاهده و تسویه حساب مشتریان</p>
              </div>
              <button
                onClick={() => setShowDebtsListModal(false)}
                className="text-zinc-400 hover:text-white transition-colors"
              >
                <IoCloseOutline size={24} />
              </button>
            </div>

            <div className="p-5">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="rounded-xl border border-white/10 bg-gradient-to-br from-orange-500/10 to-red-500/10 p-3">
                  <div className="text-xs text-zinc-400">کل بدهی‌ها</div>
                  <div className="text-xl font-bold text-orange-400">
                    {debtsList.reduce((sum, d) => sum + d.remainingAmount, 0).toLocaleString()} تومان
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-gradient-to-br from-blue-500/10 to-purple-500/10 p-3">
                  <div className="text-xs text-zinc-400">نسیه‌های فعال</div>
                  <div className="text-xl font-bold text-blue-400">
                    {debtsList.filter(d => d.status !== "paid").length} مورد
                  </div>
                </div>
              </div>

              {debtsLoading ? (
                <div className="text-center py-10 text-zinc-400">در حال بارگذاری...</div>
              ) : debtsList.length === 0 ? (
                <div className="text-center py-10 text-zinc-400">هیچ نسیه‌ای ثبت نشده</div>
              ) : (
                <div className="space-y-3">
                  {debtsList.map((debt) => (
                    <div key={debt.id} className="rounded-xl border border-white/10 bg-white/5 p-4">
                      <div className="flex flex-wrap justify-between items-start gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-white">{debt.customerName}</h3>
                            {debt.phone && (
                              <span className="text-xs text-zinc-400">{debt.phone}</span>
                            )}
                            {getStatusBadge(debt.status)}
                          </div>
                          {debt.description && (
                            <p className="text-xs text-zinc-500 mt-1">{debt.description}</p>
                          )}
                          <div className="flex gap-4 mt-2 text-sm flex-wrap">
                            <span className="text-zinc-400">کل: <span className="text-white">{debt.amount.toLocaleString()} تومان</span></span>
                            <span className="text-zinc-400">پرداخت: <span className="text-emerald-400">{debt.paidAmount.toLocaleString()} تومان</span></span>
                            <span className="text-zinc-400">باقی: <span className="text-orange-400 font-bold">{debt.remainingAmount.toLocaleString()} تومان</span></span>
                            <span className="text-zinc-400">تاریخ: <span className="text-white">{new Date(debt.createdAt).toLocaleDateString("fa-IR")}</span></span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {debt.status !== "paid" && (
                            <button
                              onClick={() => {
                                setShowDebtsListModal(false)
                                Swal.fire({
                                  title: `تسویه حساب - ${debt.customerName}`,
                                  html: `
                                    <div class="text-right" style="direction: rtl">
                                      <div class="bg-gradient-to-r from-emerald-500/10 to-blue-500/10 rounded-xl p-4 mb-4 border border-emerald-500/20">
                                        <div class="flex justify-between mb-2">
                                          <span class="text-xs text-zinc-400">مبلغ کل:</span>
                                          <span class="text-sm text-white">${debt.amount.toLocaleString()} تومان</span>
                                        </div>
                                        <div class="flex justify-between mb-2">
                                          <span class="text-xs text-zinc-400">پرداخت شده:</span>
                                          <span class="text-sm text-emerald-400">${debt.paidAmount.toLocaleString()} تومان</span>
                                        </div>
                                        <div class="flex justify-between">
                                          <span class="text-xs text-zinc-400">باقی‌مانده:</span>
                                          <span class="text-lg font-bold text-orange-400">${debt.remainingAmount.toLocaleString()} تومان</span>
                                        </div>
                                      </div>
                                      <div class="mb-4">
                                        <label class="text-sm text-zinc-400">مبلغ تسویه (تومان)</label>
                                        <input type="number" id="payAmount" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white text-center mt-2" placeholder="مبلغ" min="1" max="${debt.remainingAmount}" step="1000" value="${debt.remainingAmount}">
                                      </div>
                                      <div class="mb-4">
                                        <label class="text-sm text-zinc-400">روش پرداخت</label>
                                        <select id="payMethod" class="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-white text-center mt-2">
                                          <option value="cash">پول نقد</option>
                                          <option value="card">کارتخوان</option>
                                          <option value="cart">کارت به کارت</option>
                                        </select>
                                      </div>
                                    </div>
                                  `,
                                  showCancelButton: true,
                                  confirmButtonText: "تسویه ✅",
                                  cancelButtonText: "انصراف",
                                  confirmButtonColor: "#10b981",
                                  cancelButtonColor: "#6b7280",
                                  background: "#1a1a1a",
                                  color: "#fff",
                                  preConfirm: () => {
                                    const amount = Number(document.getElementById('payAmount').value)
                                    if (!amount || amount <= 0) {
                                      Swal.showValidationMessage('مبلغ معتبر وارد کنید')
                                      return false
                                    }
                                    if (amount > debt.remainingAmount) {
                                      Swal.showValidationMessage(`مبلغ تسویه نمی‌تواند بیشتر از ${debt.remainingAmount.toLocaleString()} تومان باشد`)
                                      return false
                                    }
                                    return {
                                      amount: amount,
                                      method: document.getElementById('payMethod').value
                                    }
                                  }
                                }).then(async (result) => {
                                  if (result.isConfirmed) {
                                    const updated = await window.api.debtsPartialPay(debt.id, result.value.amount, result.value.method)
                                    if (!updated.error) {
                                      Swal.fire({
                                        icon: "success",
                                        title: "تسویه انجام شد",
                                        text: `مبلغ ${result.value.amount.toLocaleString()} تومان تسویه شد`,
                                        background: "#1a1a1a",
                                        color: "#fff",
                                        timer: 1500
                                      })
                                      loadDebtsList()
                                      setShowDebtsListModal(true)
                                    }
                                  }
                                })
                              }}
                              className="px-3 py-2 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 text-sm"
                            >
                              <IoCashOutline className="inline ml-1" />
                              تسویه
                            </button>
                          )}
                          <button
                            onClick={() => deleteDebt(debt)}
                            className="px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm"
                          >
                            <IoTrashOutline className="inline ml-1" />
                            حذف
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============== مودال سفارشی‌سازی محصول ============== */}
      {customizeModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setCustomizeModal(false)}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-white/10 px-5 py-4 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  سفارشی‌سازی {selectedProduct.name}
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">مواد دلخواه را انتخاب کنید</p>
              </div>
              <button
                onClick={() => setCustomizeModal(false)}
                className="text-zinc-400 hover:text-white transition-colors"
              >
                <IoCloseOutline size={24} />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[60vh] overflow-auto">
              <div className="bg-gradient-to-r from-emerald-500/10 to-blue-500/10 rounded-xl p-3 border border-emerald-500/20">
                <div className="text-xs text-zinc-400 mb-1">قیمت پایه:</div>
                <div className="text-xl font-bold text-white">
                  {selectedProduct.price.toLocaleString()} تومان
                </div>
                {selectedCustomer && (
                  <div className="text-xs text-emerald-400 mt-1">
                    با تخفیف {selectedCustomer.discount}%: {calculateDiscountedPrice(selectedProduct.price).toLocaleString()} تومان
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-sm font-bold text-white">مواد اولیه:</div>
                {selectedProduct.recipes?.map((recipe, idx) => {
                  const isActive = selectedOptions[recipe.inventoryItemId] !== false
                  const itemPrice = recipe.inventoryItem?.sellingPrice || 0
                  const requiredAmount = Number(recipe.requiredAmount) || 0
                  const totalPrice = requiredAmount * itemPrice

                  return (
                    <div key={idx} className="flex items-center justify-between bg-black/30 rounded-xl p-3">
                      <div>
                        <div className="text-white text-sm">
                          {recipe.inventoryItem?.name}
                          {!recipe.isOptional && (
                            <span className="text-xs text-red-400 mr-2">(اجباری)</span>
                          )}
                          {recipe.isOptional && (
                            <span className="text-xs text-emerald-400 mr-2">(اختیاری)</span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400">
                          {requiredAmount} {recipe.inventoryItem?.unit === "KG" ? "گرم" : "عدد"}
                        </div>
                        {recipe.isOptional && totalPrice > 0 && !isActive && (
                          <div className="text-xs text-green-400 mt-1">
                            -{totalPrice.toLocaleString()} تومان
                          </div>
                        )}
                      </div>

                      {recipe.isOptional ? (
                        <button
                          type="button"
                          onClick={() => setSelectedOptions({
                            ...selectedOptions,
                            [recipe.inventoryItemId]: !isActive
                          })}
                          className={`
                            relative w-12 h-6 rounded-full transition-all duration-300
                            ${isActive ? "bg-emerald-500" : "bg-red-500/70"}
                          `}
                        >
                          <div className={`
                            absolute top-1 w-4 h-4 rounded-full bg-white shadow-md transform transition-all duration-300
                            ${isActive ? "left-7" : "left-1"}
                          `} />
                        </button>
                      ) : (
                        <div className="w-12 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
                          <svg className="w-3 h-3 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="bg-gradient-to-r from-emerald-500/10 to-blue-500/10 rounded-xl p-3 border border-emerald-500/20">
                <div className="flex justify-between items-center">
                  <span className="text-white">قیمت نهایی:</span>
                  <div className="text-right">
                    {getDiscountedPrice() < selectedProduct.price && (
                      <div className="text-xs text-zinc-400 line-through">
                        {selectedProduct.price.toLocaleString()} تومان
                      </div>
                    )}
                    <span className="text-xl font-bold text-emerald-400">
                      {calculateDiscountedPrice(getDiscountedPrice()).toLocaleString()} تومان
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 px-5 py-4 flex justify-end gap-2">
              <button
                onClick={() => setCustomizeModal(false)}
                className="px-4 py-2 rounded-xl bg-white/5 text-zinc-300 hover:bg-white/10 transition-all duration-200"
              >
                انصراف
              </button>
              <button
                onClick={addToCartWithOptions}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold hover:shadow-lg hover:shadow-blue-500/25 transition-all duration-200"
              >
                افزودن به سبد خرید
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}