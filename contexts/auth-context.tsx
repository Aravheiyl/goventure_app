import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { AuthUser, ProfileUpdate } from '@/services/api';
import {
  restoreSession,
  signIn as apiSignIn,
  signOut as apiSignOut,
  signUp as apiSignUp,
  updateProfile as apiUpdateProfile,
  uploadAvatar as apiUploadAvatar,
} from '@/services/auth';

type AuthContextValue = {
  user: AuthUser | null;
  /** True until the initial restoreSession() check on app launch resolves. */
  loading: boolean;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<AuthUser>;
  signUp: (name: string, email: string, password: string) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<AuthUser>;
  uploadAvatar: (fileUri: string) => Promise<AuthUser>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    restoreSession().then((restored) => {
      if (cancelled) return;
      setUser(restored);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      signIn: async (email, password, rememberMe = true) => {
        const restored = await apiSignIn(email, password, rememberMe);
        setUser(restored);
        return restored;
      },
      signUp: async (name, email, password) => {
        const created = await apiSignUp(name, email, password);
        setUser(created);
        return created;
      },
      signOut: async () => {
        await apiSignOut();
        setUser(null);
      },
      updateProfile: async (update) => {
        const updated = await apiUpdateProfile(update);
        setUser(updated);
        return updated;
      },
      uploadAvatar: async (fileUri) => {
        const updated = await apiUploadAvatar(fileUri);
        setUser(updated);
        return updated;
      },
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
