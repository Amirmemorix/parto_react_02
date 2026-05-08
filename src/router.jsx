import { createHashRouter } from "react-router-dom"
import Login from "./pages/Login"
import Dashboard from "./pages/Dashboard"
import Sales from "./pages/Sales"
import Inventory from "./pages/Inventory"
import Products from "./pages/Products"
import Staff from "./pages/Staff"
import Reports from "./pages/Reports"
import Customers from "./pages/Customers"
import Settings from "./pages/Settings"
import AdminLayout from "./layouts/AdminLayout"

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
      { path: "reports", element: <Reports /> },
      { path: "customers", element: <Customers /> },
      { path: "settings", element: <Settings /> },
    ],
  },
])

export default router