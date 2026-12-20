import { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { authApi } from '../services/api';
import { ADMIN_LOGIN_PATH, isAdminLoginPath } from '../utils/adminGate';
import { isAdminSessionExpired } from '../utils/sessionAge';
import {
  clearSession,
  getPortalFromPath,
  migrateLegacySession,
  readToken,
  readUser,
  tokenKey,
  userKey,
  writeSession,
} from '../utils/session';

const AuthContext = createContext(null);

async function hydratePortal(portal, setUser, setLoading) {
  const token = readToken(portal);
  if (!token) {
    setUser(null);
    setLoading(false);
    return;
  }

  try {
    const res = await authApi.me(portal);
    const next = res.data.user;
    const ok =
      portal === 'admin'
        ? next.role === 'admin' || next.role === 'staff'
        : next.role === 'customer';

    if (!ok || (portal === 'admin' && isAdminSessionExpired(next))) {
      clearSession(portal);
      setUser(null);
    } else {
      writeSession(portal, next, token);
      setUser(next);
    }
  } catch (err) {
    if (portal === 'customer' && err?.response?.data?.code === 'ACCOUNT_BANNED') {
      try {
        sessionStorage.setItem('ts_customer_banned', '1');
      } catch {
        /* ignore */
      }
    }
    clearSession(portal);
    setUser(null);
  } finally {
    setLoading(false);
  }
}

export function AuthProvider({ children }) {
  const [customerUser, setCustomerUser] = useState(() => {
    migrateLegacySession();
    return readUser('customer');
  });
  const [adminUser, setAdminUser] = useState(() => readUser('admin'));
  const [customerLoading, setCustomerLoading] = useState(true);
  const [adminLoading, setAdminLoading] = useState(true);

  useEffect(() => {
    migrateLegacySession();
    const portal = getPortalFromPath(window.location.pathname);
    // Only hydrate this tab's portal so admin + customer stay independent.
    if (portal === 'admin') {
      setCustomerLoading(false);
      hydratePortal('admin', setAdminUser, setAdminLoading);
    } else {
      setAdminLoading(false);
      hydratePortal('customer', setCustomerUser, setCustomerLoading);
    }
  }, []);

  useEffect(() => {
    function onStorage(e) {
      if (e.key === tokenKey('customer') || e.key === userKey('customer')) {
        setCustomerUser(readUser('customer'));
      }
      if (e.key === tokenKey('admin') || e.key === userKey('admin')) {
        setAdminUser(readUser('admin'));
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!adminUser) return undefined;
    function expireIfNeeded() {
      if (!isAdminSessionExpired(adminUser)) return;
      clearSession('admin');
      setAdminUser(null);
      const path = window.location.pathname;
      if (getPortalFromPath(path) === 'admin' && !isAdminLoginPath(path)) {
        window.location.href = ADMIN_LOGIN_PATH;
      }
    }
    expireIfNeeded();
    const id = window.setInterval(expireIfNeeded, 30000);
    return () => window.clearInterval(id);
  }, [adminUser]);

  async function login(portal, loginId, password) {
    const res = await authApi.login({ login: loginId, email: loginId, password });
    const next = res.data.user;
    const token = res.data.token;

    if (portal === 'admin') {
      if (next.role !== 'admin' && next.role !== 'staff') {
        const err = new Error('Admin / Staff only');
        err.code = 'WRONG_PORTAL';
        throw err;
      }
      writeSession('admin', next, token);
      setAdminUser(next);
    } else {
      if (next.role !== 'customer') {
        const err = new Error('Customer portal only');
        err.code = 'WRONG_PORTAL';
        throw err;
      }
      writeSession('customer', next, token);
      setCustomerUser(next);
    }
    return next;
  }

  async function loginGuest() {
    if (customerUser?.is_guest) return customerUser;
    const res = await authApi.guest();
    writeSession('customer', res.data.user, res.data.token);
    setCustomerUser(res.data.user);
    return res.data.user;
  }

  async function register(payload) {
    const res = await authApi.register(payload);
    writeSession('customer', res.data.user, res.data.token);
    setCustomerUser(res.data.user);
    return res.data.user;
  }

  function logout(portal) {
    clearSession(portal);
    if (portal === 'admin') setAdminUser(null);
    else setCustomerUser(null);
  }

  function setSession(portal, nextUser, token) {
    writeSession(portal, nextUser, token);
    if (portal === 'admin') setAdminUser(nextUser);
    else setCustomerUser(nextUser);
  }

  return (
    <AuthContext.Provider
      value={{
        customerUser,
        adminUser,
        customerLoading,
        adminLoading,
        login,
        loginGuest,
        register,
        logout,
        setSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Portal-aware auth: /admin* uses admin session, everything else uses customer */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');

  const location = useLocation();
  const portal = getPortalFromPath(location.pathname);
  const user = portal === 'admin' ? ctx.adminUser : ctx.customerUser;
  const loading = portal === 'admin' ? ctx.adminLoading : ctx.customerLoading;

  return {
    user,
    loading,
    portal,
    customerUser: ctx.customerUser,
    adminUser: ctx.adminUser,
    customerLoading: ctx.customerLoading,
    adminLoading: ctx.adminLoading,
    login: (email, password) => ctx.login(portal, email, password),
    loginPortal: ctx.login,
    loginGuest: ctx.loginGuest,
    register: ctx.register,
    logout: () => ctx.logout(portal),
    logoutPortal: ctx.logout,
    setSession: (nextUser, token) => ctx.setSession(portal, nextUser, token),
  };
}
