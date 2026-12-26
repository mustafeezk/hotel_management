import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import type { ManagerProfile } from '../services/authApi';
import { AuthApiError, loginManager, verifyManagerSession } from '../services/authApi';
import { subscribeToAuthExpiry } from '../services/authEvents';
import { clearStoredAuthToken, getStoredAuthToken, storeAuthToken } from '../services/authStorage';

interface AuthContextValue {
  manager: ManagerProfile | null;
  isReady: boolean;
  signIn: (phoneNumber: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: React.PropsWithChildren) => {
  const [manager, setManager] = useState<ManagerProfile | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    const restoreSession = async () => {
      try {
        const token = await getStoredAuthToken();
        if (!token) return;
        const profile = await verifyManagerSession(token);
        if (isCurrent) setManager(profile);
      } catch (error) {
        if (error instanceof AuthApiError && error.status === 401) {
          await clearStoredAuthToken().catch(() => undefined);
        }
      } finally {
        if (isCurrent) setIsReady(true);
      }
    };
    void restoreSession();
    return () => { isCurrent = false; };
  }, []);

  const signIn = useCallback(async (phoneNumber: string, password: string) => {
    const result = await loginManager(phoneNumber, password);
    await storeAuthToken(result.token);
    setManager(result.manager);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await clearStoredAuthToken();
    } finally {
      setManager(null);
    }
  }, []);

  useEffect(() => subscribeToAuthExpiry(() => { void signOut(); }), [signOut]);

  const value = useMemo(() => ({ manager, isReady, signIn, signOut }), [manager, isReady, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
