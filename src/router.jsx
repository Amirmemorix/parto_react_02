import { createHashRouter } from "react-router-dom"
import Login from "./pages/Login"
import Dashboard from "./pages/Dashboard"
import Sales from "./pages/Sales"
import Inventory from "./pages/Inventory"
import Products from "./pages/Products"
import Staff from "./pages/Staff"

import Customers from "./pages/Customers"
import Settings from "./pages/Settings"
import Expenses from "./pages/Expenses" // 👈 کامپوننت هزینه‌ها اضافه شد
import AdminLayout from "./layouts/AdminLayout"
import Incomes from "./pages/Incomes"
import PettyCash from "./pages/PettyCash"

const router = createHashRouter([
  { path: "/login", element: <Login /> },
  {
    path: "/",
    element: <AdminLayout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: "inventory", element: <Inventory /> },
      { path: "sales", element: <Sales /> },
      { path: "products", element: <Products /> },
      { path: "staff", element: <Staff /> },
      
      { path: "customers", element: <Customers /> },
      { path: "expenses", element: <Expenses /> },
      { path: "incomes", element: <Incomes /> }, // 
      { path: "settings", element: <Settings /> },
      { path: "pettycash", element: <PettyCash /> },
    ],
  },
])

export default router