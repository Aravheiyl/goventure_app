import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/contexts/auth-context';

export const unstable_settings = {
  initialRouteName: 'home',
};

export default function ClientLayout() {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user || user.role !== 'client') return <Redirect href="/login" />;

  return <Stack initialRouteName="home" screenOptions={{ headerShown: false }} />;
}
