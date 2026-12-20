import axios from 'axios';
import {
  clearSession,
  getPortalFromPath,
  readToken,
} from '../utils/session';
import { apiBase } from '../utils/assetUrl';
import { ADMIN_LOGIN_PATH, isAdminLoginPath } from '../utils/adminGate';

const api = axios.create({
  adapter: 'fetch',
  baseURL: apiBase() ? `${apiBase()}/api` : '/api',
  headers: { 'Content-Type': 'application/json' },
});

function inferPortal(config) {
  if (config.portal) return config.portal;
  const url = String(config.url || '');
  if (url.includes('/customer/')) return 'customer';
  if (
    url.includes('/admin/') ||
    url.startsWith('/dashboard') ||
    url.startsWith('/users') ||
    url.startsWith('/orders') ||
    url.startsWith('/tasks') ||
    url.startsWith('/notifications')
  ) {
    return getPortalFromPath();
  }
  return getPortalFromPath();
}

api.interceptors.request.use((config) => {
  const url = String(config.url || '');
  const skipAuth = /\/auth\/(login|register|guest)|\/catalog\/hot|\/platform\/info|\/health/.test(url);
  const portal = inferPortal(config);
  config.portal = portal;
  if (!skipAuth) {
    const token = readToken(portal);
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    const code = error.response?.data?.code;
    if (error.response?.status === 403 && code === 'ACCOUNT_BANNED') {
      const portal = error.config?.portal || getPortalFromPath();
      if (portal === 'customer') {
        try {
          sessionStorage.setItem('ts_customer_banned', '1');
        } catch {
          /* ignore */
        }
        clearSession('customer');
        const path = window.location.pathname;
        if (path !== '/login' && path !== '/forgot-password') {
          window.location.href = '/login?banned=1';
        }
      }
    }
    if (error.response?.status === 401) {
      const portal = error.config?.portal || getPortalFromPath();
      const url = String(error.config?.url || '');
      const isLoginCall = /\/auth\/(login|register|guest)/.test(url);
      if (!isLoginCall) clearSession(portal);

      const path = window.location.pathname;
      const onLogin =
        path === '/login' || isAdminLoginPath(path) || path === '/register';
      const currentPortal = getPortalFromPath(path);
      const isHydrate = url.includes('/auth/me');
      // Never kick this tab because the *other* portal's session expired
      if (!onLogin && !isHydrate && !isLoginCall && portal === currentPortal) {
        window.location.href = portal === 'admin' ? ADMIN_LOGIN_PATH : '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  guest: () => api.post('/auth/guest'),
  me: (portal) => api.get('/auth/me', { portal }),
  heartbeat: (portal) => api.post('/auth/heartbeat', {}, { portal }),
  updateProfile: (data) => api.put('/auth/profile', data),
};

export const customerApi = {
  dashboard: () => api.get('/customer/dashboard'),
  wallet: () => api.get('/customer/wallet'),
  transactions: () => api.get('/customer/transactions'),
  tasksToday: () => api.get('/customer/tasks/today'),
  startTask: () => api.post('/customer/tasks/start'),
  completeTask: (id, key) =>
    api.post(`/customer/tasks/${id}/complete`, { idempotency_key: key }, { headers: { 'Idempotency-Key': key } }),
  cancelTask: (id) => api.post(`/customer/tasks/${id}/cancel`),
  taskHistory: (params) => api.get('/customer/tasks/history', { params }),
  commissions: () => api.get('/customer/commissions'),
  banks: () => api.get('/customer/banks'),
  addBank: (data) => api.post('/customer/banks', data),
  deposits: () => api.get('/customer/deposits'),
  createDeposit: (data) => api.post('/customer/deposits', data),
  withdrawals: () => api.get('/customer/withdrawals'),
  createWithdrawal: (data) => api.post('/customer/withdrawals', data),
  levels: () => api.get('/customer/levels'),
  rules: () => api.get('/customer/rules'),
  banners: () => api.get('/customer/banners'),
  taskConfig: () => api.get('/customer/task-config'),
  chatMessages: () => api.get('/customer/chat'),
  chatSend: (data) => api.post('/customer/chat', data),
};

export const adminOpsApi = {
  commissionSettings: () => api.get('/admin/commission-settings'),
  saveCommission: (data) => api.post('/admin/commission-rules', data),
  rewardRules: () => api.get('/admin/reward-rules'),
  saveReward: (data) => api.post('/admin/reward-rules', data),
  updateReward: (id, data) => api.patch(`/admin/reward-rules/${id}`, data),
  commissionReports: () => api.get('/admin/commission-reports'),
  auditLogs: (params) => api.get('/admin/audit-logs', { params }),
  chatThreads: (params) => api.get('/admin/chat/threads', { params }),
  chatThread: (id) => api.get(`/admin/chat/threads/${id}`),
  chatReply: (id, data) => api.post(`/admin/chat/threads/${id}/reply`, data),
  chatDeleteMessage: (threadId, messageId) =>
    api.delete(`/admin/chat/threads/${threadId}/messages/${messageId}`),
  chatDeleteThread: (threadId) => api.delete(`/admin/chat/threads/${threadId}`),
};

export const adminFinanceApi = {
  deposits: (params) => api.get('/admin/finance/deposits', { params }),
  reviewDeposit: (id, data) => api.patch(`/admin/finance/deposits/${id}`, data),
  withdrawals: (params) => api.get('/admin/finance/withdrawals', { params }),
  reviewWithdrawal: (id, data) => api.patch(`/admin/finance/withdrawals/${id}`, data),
  banks: (params) => api.get('/admin/finance/banks', { params }),
  reviewBank: (id, data) => api.patch(`/admin/finance/banks/${id}`, data),
  banners: () => api.get('/admin/finance/banners'),
  createBanner: (data) => api.post('/admin/finance/banners', data),
  updateBanner: (id, data) => api.put(`/admin/finance/banners/${id}`, data),
  deleteBanner: (id) => api.delete(`/admin/finance/banners/${id}`),
  levels: () => api.get('/admin/finance/levels'),
  createLevel: (data) => api.post('/admin/finance/levels', data),
  updateLevel: (id, data) => api.patch(`/admin/finance/levels/${id}`, data),
};

export const adminSettingsApi = {
  get: () => api.get('/admin/settings'),
  saveAvatar: (data) => api.post('/admin/settings/avatar', data),
  saveCommissions: (data) => api.post('/admin/settings/commissions', data),
  saveTimer: (data) => api.post('/admin/settings/platform-timer', data),
  saveTaskLevels: (data) => api.post('/admin/settings/task-levels', data),
  saveDailyBonus: (data) => api.post('/admin/settings/daily-bonus', data),
  saveLuckyGift: (data) => api.post('/admin/settings/lucky-gift', data),
  saveBranding: (data) => api.post('/admin/settings/branding', data),
  savePolicies: (data) => api.post('/admin/settings/policies', data),
  saveMaintenance: (data) => api.post('/admin/settings/maintenance', data),
  listBackups: () => api.get('/admin/settings/backups'),
  createBackup: () => api.post('/admin/settings/backup', {}, { timeout: 180000 }),
  downloadBackup: (id) =>
    api.get(`/admin/settings/backups/${id}/download`, { responseType: 'blob' }),
};

export const platformApi = {
  info: () => api.get('/platform/info'),
  health: () => api.get('/health'),
};

export const catalogApi = {
  hot: () => api.get('/catalog/hot'),
  list: (params) => api.get('/catalog', { params, portal: 'admin' }),
  create: (data) => api.post('/catalog', data, { portal: 'admin' }),
  importLink: (url) => api.post('/catalog/import-link', { url }, { portal: 'admin' }),
  importShopify: (data) => api.post('/catalog/import-shopify', data, { portal: 'admin' }),
  importFakeApi: () => api.post('/catalog/import-fakeapi', {}, { portal: 'admin' }),
  importAmazon: (data) => api.post('/catalog/import-amazon', data, { portal: 'admin' }),
  update: (id, data) => api.put(`/catalog/${id}`, data, { portal: 'admin' }),
  remove: (id) => api.delete(`/catalog/${id}`, { portal: 'admin' }),
  bulkRemove: (ids) => api.post('/catalog/bulk-delete', { ids }, { portal: 'admin' }),
};

export const ordersApi = {
  list: (params) => api.get('/orders', { params }),
  get: (id) => api.get(`/orders/${id}`),
  create: (data) => api.post('/orders', data),
  update: (id, data) => api.put(`/orders/${id}`, data),
  updateStatus: (id, data) => api.patch(`/orders/${id}/status`, data),
  remove: (id) => api.delete(`/orders/${id}`),
  history: () => api.get('/orders/history/activity'),
};

export const tasksApi = {
  list: (params) => api.get('/tasks', { params }),
  get: (id) => api.get(`/tasks/${id}`),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  remove: (id) => api.delete(`/tasks/${id}`),
};

export const usersApi = {
  list: (params) => api.get('/users', { params }),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  remove: (id) => api.delete(`/users/${id}`),
  staffOptions: () => api.get('/users/staff-options'),
  catalogProducts: () => api.get('/users/catalog-products'),
  injections: (id) => api.get(`/users/${id}/injections`),
  injectGift: (id, data) => api.post(`/users/${id}/inject-gift`, data),
  updateGift: (id, injectId, data) => api.patch(`/users/${id}/inject-gift/${injectId}`, data),
  cancelGift: (id, injectId) =>
    api.delete(`/users/${id}/inject-gift`, { params: injectId ? { id: injectId } : {} }),
  getBank: (id) => api.get(`/users/${id}/bank`),
  updateBank: (id, data) => api.put(`/users/${id}/bank`, data),
  adjustBalance: (id, data) => api.post(`/users/${id}/adjust-balance`, data),
  resetLoginPassword: (id, data) => api.post(`/users/${id}/reset-login-password`, data),
  resetTxnPassword: (id, data) => api.post(`/users/${id}/reset-txn-password`, data),
  adjustTasks: (id, data) => api.post(`/users/${id}/adjust-tasks`, data),
  setLevel: (id, data) => api.post(`/users/${id}/set-level`, data),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats'),
  host: () => api.get('/dashboard/host'),
  teamAnalytics: (params) => api.get('/dashboard/team-analytics', { params }),
  reports: (params) => api.get('/dashboard/reports', { params }),
};

export const notificationsApi = {
  list: (portal) => api.get('/notifications', portal ? { portal } : {}),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  send: (data) => api.post('/notifications/send', data),
  sent: (params) => api.get('/notifications/sent', { params }),
};

export default api;
