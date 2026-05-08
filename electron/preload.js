const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  ping: () => "pong",

  dbInfo: () => ipcRenderer.invoke("db:info"),

  productsList: () => ipcRenderer.invoke("products:list"),
  productsCreate: (data) => ipcRenderer.invoke("products:create", data),
  productsDelete: (id) => ipcRenderer.invoke("products:delete", id),

  inventoryList: () => ipcRenderer.invoke("inventory:list"),
  inventoryCreate: (data) => ipcRenderer.invoke("inventory:create", data),
  inventoryDelete: (id) => ipcRenderer.invoke("inventory:delete", id),
  inventoryUpdate: (data) => ipcRenderer.invoke("inventory:update", data),

  settingsGet: () => ipcRenderer.invoke("settings:get"),
  settingsSetCafeName: (name) => ipcRenderer.invoke("settings:setCafeName", name),

  // اضافه کنید به contextBridge.exposeInMainWorld
  productsGetById: (id) => ipcRenderer.invoke("products:getById", id),
  productsUpdate: (id, data) => ipcRenderer.invoke("products:update", id, data),
  recipeGetByProduct: (productId) => ipcRenderer.invoke("recipe:getByProduct", productId),
  recipeCreate: (data) => ipcRenderer.invoke("recipe:create", data),
  recipeDelete: (id) => ipcRenderer.invoke("recipe:delete", id),

  debtsList: () => ipcRenderer.invoke("debts:list"),
  debtsGetById: (id) => ipcRenderer.invoke("debts:getById", id),
  debtsCreate: (data) => ipcRenderer.invoke("debts:create", data),
  debtsPartialPay: (id, amount, method) => ipcRenderer.invoke("debts:partialPay", id, amount, method),
  debtsDelete: (id) => ipcRenderer.invoke("debts:delete", id),

  // STAFF
  staffList: () => ipcRenderer.invoke("staff:list"),
  staffGetById: (id) => ipcRenderer.invoke("staff:getById", id),
  staffCreate: (data) => ipcRenderer.invoke("staff:create", data),
  staffUpdate: (id, data) => ipcRenderer.invoke("staff:update", id, data),
  staffDelete: (id) => ipcRenderer.invoke("staff:delete", id),

  // SHIFTS
  shiftsList: () => ipcRenderer.invoke("shifts:list"),
  shiftsCreate: (data) => ipcRenderer.invoke("shifts:create", data),
  shiftsUpdate: (id, data) => ipcRenderer.invoke("shifts:update", id, data),
  shiftsDelete: (id) => ipcRenderer.invoke("shifts:delete", id),

  // ATTENDANCE
  attendanceList: (filters) => ipcRenderer.invoke("attendance:list", filters),
  attendanceCheckIn: (data) => ipcRenderer.invoke("attendance:checkIn", data),
  attendanceCheckOut: (id) => ipcRenderer.invoke("attendance:checkOut", id),
  attendanceUpdate: (id, data) => ipcRenderer.invoke("attendance:update", id, data),
  attendanceDelete: (id) => ipcRenderer.invoke("attendance:delete", id),

  // SALARY
  salaryList: (filters) => ipcRenderer.invoke("salary:list", filters),
  salaryCalculate: (staffId, year, month) => ipcRenderer.invoke("salary:calculate", staffId, year, month),
  salarySave: (data) => ipcRenderer.invoke("salary:save", data),
  salaryPay: (id) => ipcRenderer.invoke("salary:pay", id),
  salaryDelete: (id) => ipcRenderer.invoke("salary:delete", id),

  // AUTH
  login: (username, password) => ipcRenderer.invoke("login", username, password),
  validateToken: (token) => ipcRenderer.invoke("validateToken", token),
  logout: (token) => ipcRenderer.invoke("logout", token),
  getOnlineStatus: (userId) => ipcRenderer.invoke("getOnlineStatus", userId),

  checkAdminExists: () => ipcRenderer.invoke("checkAdminExists"),
  createAdmin: (data) => ipcRenderer.invoke("createAdmin", data),

  // REPORTS
  getSalesReports: (filters) => ipcRenderer.invoke("getSalesReports", filters),
  createSale: (data) => ipcRenderer.invoke("createSale", data),

  // CUSTOMERS
  customersList: () => ipcRenderer.invoke("customers:list"),
  customersGetById: (id) => ipcRenderer.invoke("customers:getById", id),
  customersCreate: (data) => ipcRenderer.invoke("customers:create", data),
  customersUpdate: (id, data) => ipcRenderer.invoke("customers:update", id, data),
  customersDelete: (id) => ipcRenderer.invoke("customers:delete", id),

  closeApp: () => ipcRenderer.send("app:close"),
});

