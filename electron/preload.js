const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  ping: () => "pong",

  dbInfo: () => ipcRenderer.invoke("db:info"),
  exportDatabase: () => ipcRenderer.invoke('export-database'),
  importDatabase: () => ipcRenderer.invoke('import-database'),

  productsList: () => ipcRenderer.invoke("products:list"),
  productsCreate: (data) => ipcRenderer.invoke("products:create", data),
  productsDelete: (id) => ipcRenderer.invoke("products:delete", id),

  // PRODUCT CATEGORIES
  categoriesList: () =>ipcRenderer.invoke("categories:list"),
  categoriesCreate: (data) => ipcRenderer.invoke("categories:create", data),
  categoriesUpdate: (id, data) => ipcRenderer.invoke("categories:update", id, data),
  categoriesDelete: (id) => ipcRenderer.invoke("categories:delete", id),

  inventoryList: () => ipcRenderer.invoke("inventory:list"),
  inventoryCreate: (data) => ipcRenderer.invoke("inventory:create", data),
  inventoryDelete: (id) => ipcRenderer.invoke("inventory:delete", id),
  inventoryUpdate: (data) => ipcRenderer.invoke("inventory:update", data),

  // متدهای جدید دفتر کل انبار
  inventoryGetTransactions: (itemId) => ipcRenderer.invoke("inventory:getTransactions", itemId),
  inventoryAddTransaction: (data) => ipcRenderer.invoke("inventory:addTransaction", data),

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

  // STAFF & SESSIONS
  staffList: () => ipcRenderer.invoke("staff:list"),
  staffCreate: (data) => ipcRenderer.invoke("staff:create", data),
  staffDelete: (id) => ipcRenderer.invoke("staff:delete", id),
  staffChargeWallet: (staffId, amount) => ipcRenderer.invoke("staff:chargeWallet", { staffId, amount }),
  staffUseWallet: (staffId, amount) => ipcRenderer.invoke("staff:useWallet", { staffId, amount }),

  sessionStart: (staffId, startCash) => ipcRenderer.invoke("session:start", staffId, startCash),
  sessionEnd: (sessionId) => ipcRenderer.invoke("session:end", sessionId),
  sessionGetActive: () => ipcRenderer.invoke("session:getActive"),
  sessionList: () => ipcRenderer.invoke("session:list"),

  logsList: () => ipcRenderer.invoke("logs:list"),
  logsAdd: (staffId, actionType, desc) => ipcRenderer.invoke("logs:add", staffId, actionType, desc),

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

  // EXPENSES (هزینه‌ها)
  expensesList: (filters) => ipcRenderer.invoke("expenses:list", filters),
  expensesCreate: (data) => ipcRenderer.invoke("expenses:create", data),
  expensesDelete: (id) => ipcRenderer.invoke("expenses:delete", id),
  expensesGetReport: (filters) => ipcRenderer.invoke("expenses:getReport", filters),

  // INCOMES (درآمدها)
  incomesList: (filters) => ipcRenderer.invoke("incomes:list", filters),
  incomesCreate: (data) => ipcRenderer.invoke("incomes:create", data),
  incomesDelete: (id) => ipcRenderer.invoke("incomes:delete", id),
  incomesGetReport: (filters) => ipcRenderer.invoke("incomes:getReport", filters),


  // PETTY CASH (تنخواه)
  pettyCashList: (filters) => ipcRenderer.invoke("pettyCash:list", filters),
  pettyCashCreate: (data) => ipcRenderer.invoke("pettyCash:create", data),
  pettyCashDelete: (id) => ipcRenderer.invoke("pettyCash:delete", id),



  closeApp: () => ipcRenderer.send("app:close"),
});

