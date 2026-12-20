import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BrandingProvider } from './context/BrandingContext';
import { I18nProvider } from './context/I18nContext';
import { AdminI18nProvider } from './context/AdminI18nContext';
import ProtectedRoute from './components/ProtectedRoute';
import CustomerLayout from './components/CustomerLayout';
import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import OrderDetails from './pages/OrderDetails';
import Tasks from './pages/Tasks';
import Users from './pages/Users';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import Notifications from './pages/Notifications';
import CustomerHome from './pages/customer/CustomerHome';
import OrderTask from './pages/customer/OrderTask';
import OrderDetail from './pages/customer/OrderDetail';
import WalletPage from './pages/customer/WalletPage';
import DepositPage from './pages/customer/DepositPage';
import WithdrawPage from './pages/customer/WithdrawPage';
import BanksPage from './pages/customer/BanksPage';
import LevelPage from './pages/customer/LevelPage';
import CommissionPage from './pages/customer/CommissionPage';
import TaskHistoryPage from './pages/customer/TaskHistoryPage';
import RulesPage from './pages/customer/RulesPage';
import SettingsPage from './pages/customer/SettingsPage';
import ServicesPage from './pages/customer/ServicesPage';
import LiveChatPage from './pages/customer/LiveChatPage';
import DownloadPage from './pages/customer/DownloadPage';
import AdminDeposits from './pages/admin/AdminDeposits';
import AdminWithdrawals from './pages/admin/AdminWithdrawals';
import AdminBanks from './pages/admin/AdminBanks';
import AdminBanners from './pages/admin/AdminBanners';
import AdminProducts from './pages/admin/AdminProducts';
import AdminLevels from './pages/admin/AdminLevels';
import AdminLiveChat from './pages/admin/AdminLiveChat';
import AdminSettings from './pages/admin/AdminSettings';
import AdminSubAdmins from './pages/admin/AdminSubAdmins';
import AdminTeamAnalytics from './pages/admin/AdminTeamAnalytics';
import AdminTeamMembers from './pages/admin/AdminTeamMembers';
import AdminNotifications from './pages/admin/AdminNotifications';
import AdminLogs from './pages/admin/AdminLogs';
import AdminAccess from './pages/admin/AdminAccess';
import PageLoader from './components/PageLoader';
import MaintenanceScreen from './components/MaintenanceScreen';
import { useBranding } from './context/BrandingContext';
import { ADMIN_LOGIN_PATH } from './utils/adminGate';
import useNativeBackButton from './hooks/useNativeBackButton';

function NativeBackButton() {
  useNativeBackButton();
  return null;
}

function UserMaintenanceGate() {
  const { pathname } = useLocation();
  const { maintenance } = useBranding();
  if (pathname.startsWith('/admin')) return null;
  if (!maintenance?.enabled) return null;
  return <MaintenanceScreen />;
}

function RoleHome() {
  const { customerUser, customerLoading } = useAuth();
  if (customerLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f6f8]">
        <PageLoader fill={false} />
      </div>
    );
  }
  if (customerUser) return <Navigate to="/app" replace />;
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <BrandingProvider>
      <I18nProvider>
      <AdminI18nProvider>
      <AuthProvider>
        <NativeBackButton />
        <UserMaintenanceGate />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path={ADMIN_LOGIN_PATH} element={<AdminLogin />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/download" element={<DownloadPage publicPage />} />
          <Route path="/" element={<RoleHome />} />

          <Route
            path="/app"
            element={
              <ProtectedRoute roles={['customer']} loginPath="/login">
                <CustomerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<CustomerHome />} />
            <Route path="tasks" element={<OrderTask />} />
            <Route path="tasks/:id" element={<OrderDetail />} />
            <Route path="history" element={<TaskHistoryPage />} />
            <Route path="commissions" element={<CommissionPage />} />
            <Route path="level" element={<LevelPage />} />
            <Route path="wallet" element={<WalletPage />} />
            <Route path="deposit" element={<DepositPage />} />
            <Route path="withdraw" element={<WithdrawPage />} />
            <Route path="banks" element={<BanksPage />} />
            <Route path="rules" element={<RulesPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="chat" element={<LiveChatPage />} />
            <Route path="download" element={<DownloadPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="profile" element={<Profile />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>

          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin', 'staff']} loginPath={ADMIN_LOGIN_PATH}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route
              path="analytics"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="analytics">
                  <AdminTeamAnalytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="chat"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="chat">
                  <AdminLiveChat />
                </ProtectedRoute>
              }
            />
            <Route
              path="notifications"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="notifications.send">
                  <AdminNotifications />
                </ProtectedRoute>
              }
            />
            <Route
              path="settings"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="settings">
                  <AdminSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="logs"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="logs">
                  <AdminLogs />
                </ProtectedRoute>
              }
            />
            <Route
              path="access"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} developerOnly>
                  <AdminAccess />
                </ProtectedRoute>
              }
            />
            <Route
              path="sub-admins"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="subAdmins">
                  <AdminSubAdmins />
                </ProtectedRoute>
              }
            />
            <Route
              path="sub-admins/:staffId/analytics"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="subAdmins">
                  <AdminTeamAnalytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="sub-admins/:parentId/members"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="subAdmins">
                  <AdminTeamMembers />
                </ProtectedRoute>
              }
            />
            <Route
              path="team-members"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} leadOnly>
                  <AdminTeamMembers />
                </ProtectedRoute>
              }
            />
            <Route
              path="team-members/:staffId/analytics"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} leadOnly perm="analytics">
                  <AdminTeamAnalytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="customers"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="users.view">
                  <Users />
                </ProtectedRoute>
              }
            />
            <Route
              path="deposits"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="deposits.view">
                  <AdminDeposits />
                </ProtectedRoute>
              }
            />
            <Route
              path="withdrawals"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="withdrawals.view">
                  <AdminWithdrawals />
                </ProtectedRoute>
              }
            />
            <Route
              path="banners"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="banners">
                  <AdminBanners />
                </ProtectedRoute>
              }
            />
            <Route
              path="products"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} developerOnly perm="products.manage">
                  <AdminProducts />
                </ProtectedRoute>
              }
            />
            <Route
              path="levels"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="levels">
                  <AdminLevels />
                </ProtectedRoute>
              }
            />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetails />} />
            <Route path="tasks" element={<Tasks />} />
            <Route
              path="banks"
              element={
                <ProtectedRoute loginPath={ADMIN_LOGIN_PATH} perm="withdrawals.view">
                  <AdminBanks />
                </ProtectedRoute>
              }
            />
            <Route path="reports" element={<Reports />} />
            <Route path="profile" element={<Profile />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
      </AdminI18nProvider>
      </I18nProvider>
      </BrandingProvider>
    </BrowserRouter>
  );
}
