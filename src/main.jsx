// src/main.jsx

import React, { useState } from "react"
import ReactDOM from "react-dom/client"
import { RouterProvider } from "react-router-dom"
import router from "./router"
import { AuthProvider } from "./context/AuthContext"
import SplashScreen from "./components/SplashScreen"
import "./index.css"

function Root() {
  const [showSplash, setShowSplash] = useState(true)

  const handleSplashFinish = () => {
    setShowSplash(false)
  }

  if (showSplash) {
    return <SplashScreen onFinish={handleSplashFinish} />
  }

  return (
    <React.StrictMode>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </React.StrictMode>
  )
}

ReactDOM.createRoot(document.getElementById("root")).render(<Root />)