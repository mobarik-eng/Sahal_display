import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState({
    shop_name: 'SAHAN DISPLAY AND ALL ACCIESORS',
    currency: '$',
    default_min_stock: '5',
  });
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch {
      // ignore if logged out
    }
  }, []);

  const loadSession = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/auth/me');
      setUser(data.user);
      if (data.settings) setSettings(data.settings);
      await refreshNotifications();
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (!user) return;
    const timer = setInterval(refreshNotifications, 25000);
    return () => clearInterval(timer);
  }, [user, refreshNotifications]);

  const login = async (username, password) => {
    const data = await api.post('/auth/login', { username, password });
    setUser(data.user);
    if (data.settings) {
      setSettings(data.settings);
    } else {
      const me = await api.get('/auth/me');
      if (me.settings) setSettings(me.settings);
    }
    await refreshNotifications();
    return data.user;
  };

  const adminForgotLogin = async (phone) => {
    const data = await api.post('/auth/admin-forgot-login', { phone });
    setUser(data.user);
    if (data.settings) setSettings(data.settings);
    await refreshNotifications();
    if (data.message) showToast(data.message);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // ignore
    }
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
  };

  const markNotificationRead = async (id) => {
    await api.patch(`/notifications/${id}/read`, {});
    await refreshNotifications();
  };

  const markAllNotificationsRead = async () => {
    await api.post('/notifications/read-all', {});
    await refreshNotifications();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        setSettings,
        loading,
        login,
        adminForgotLogin,
        logout,
        notifications,
        unreadCount,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        toasts,
        showToast,
        removeToast: (id) => setToasts((prev) => prev.filter((t) => t.id !== id)),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
