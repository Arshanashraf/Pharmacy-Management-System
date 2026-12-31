import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({
    pharmacy_name: 'MediFlow Pharmacy',
    tagline: 'Smart Pharmacy Management',
    currency_symbol: '$',
    expiry_alert_days: 60,
  });

  const refreshSettings = useCallback(async () => {
    try {
      const res = await api.get('/settings');
      if (res?.data) setSettings(res.data);
    } catch {
      // keep defaults if unavailable
    }
  }, []);

  const fetchMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
      await refreshSettings();
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshSettings]);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('mediflow:unauthorized', onUnauthorized);
    return () => window.removeEventListener('mediflow:unauthorized', onUnauthorized);
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setStoredToken(res.data.token);
    setUser(res.data.user);
    await refreshSettings();
    return res.data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        isAdmin,
        login,
        logout,
        settings,
        setSettings,
        refreshSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
