import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

const EXIT_PATHS = new Set(['/', '/login', '/app']);
const TAB_PATHS = new Set(['/app/history', '/app/tasks', '/app/services', '/app/settings']);
const TO_LOGIN = new Set(['/register', '/forgot-password', '/terms', '/privacy']);

export default function useNativeBackButton() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let handle;
    App.addListener('backButton', ({ canGoBack }) => {
      const path = window.location.pathname.replace(/\/$/, '') || '/';
      if (EXIT_PATHS.has(path)) {
        App.exitApp();
        return;
      }
      if (TAB_PATHS.has(path)) {
        navigate('/app', { replace: true });
        return;
      }
      if (TO_LOGIN.has(path)) {
        navigate('/login', { replace: true });
        return;
      }
      if (canGoBack || window.history.length > 1) {
        navigate(-1);
        return;
      }
      App.exitApp();
    }).then((h) => {
      handle = h;
    });
    return () => {
      handle?.remove();
    };
  }, [location.pathname, navigate]);
}
