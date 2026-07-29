import * as SecureStore from 'expo-secure-store';

import {
  apiFetchMe,
  apiForgotPasswordReset,
  apiForgotPasswordSendOtp,
  apiForgotPasswordVerifyOtp,
  apiLogin,
  apiRegister,
  apiUpdateProfile,
  apiUploadAvatar,
  AuthUser,
  ProfileUpdate,
} from '@/services/api';

const TOKEN_KEY = 'goventure_auth_token';

// Holds the token when "Remember Me" is off — kept only in memory for this
// app run, never written to SecureStore, so relaunching the app always
// requires a fresh login instead of silently restoring a 30-day-old session.
let sessionOnlyToken: string | null = null;

export async function signIn(email: string, password: string, rememberMe: boolean = true): Promise<AuthUser> {
  const { token, user } = await apiLogin(email, password);
  if (rememberMe) {
    sessionOnlyToken = null;
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } else {
    // Clear any previously-remembered session too, so switching to "don't
    // remember me" actually stops the old persisted token from restoring.
    sessionOnlyToken = token;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
  return user;
}

export async function signUp(name: string, email: string, password: string): Promise<AuthUser> {
  const { token, user } = await apiRegister(name, email, password);
  sessionOnlyToken = null;
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  return user;
}

export async function signOut(): Promise<void> {
  sessionOnlyToken = null;
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

/** Forgot-password step 1: request a 6-digit code by email. */
export async function requestPasswordResetOtp(email: string): Promise<void> {
  await apiForgotPasswordSendOtp(email);
}

/** Forgot-password step 2: verify the code, returns a token step 3 needs. */
export async function verifyPasswordResetOtp(email: string, otp: string): Promise<string> {
  const { resetToken } = await apiForgotPasswordVerifyOtp(email, otp);
  return resetToken;
}

/** Forgot-password step 3: set the new password. */
export async function resetPasswordWithToken(email: string, resetToken: string, newPassword: string): Promise<void> {
  await apiForgotPasswordReset(email, resetToken, newPassword);
}

async function getActiveToken(): Promise<string | null> {
  if (sessionOnlyToken) return sessionOnlyToken;
  return SecureStore.getItemAsync(TOKEN_KEY);
}

/** Restores the signed-in user from a previously stored token, if any and still valid. */
export async function restoreSession(): Promise<AuthUser | null> {
  const token = await getActiveToken();
  if (!token) return null;
  try {
    const { user } = await apiFetchMe(token);
    return user;
  } catch {
    sessionOnlyToken = null;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return null;
  }
}

export async function updateProfile(update: ProfileUpdate): Promise<AuthUser> {
  const token = await getActiveToken();
  if (!token) throw new Error('You have been signed out. Please log in again.');
  const { user } = await apiUpdateProfile(token, update);
  return user;
}

export async function uploadAvatar(fileUri: string): Promise<AuthUser> {
  const token = await getActiveToken();
  if (!token) throw new Error('You have been signed out. Please log in again.');
  const { user } = await apiUploadAvatar(token, fileUri);
  return user;
}

/** Used by other service modules (e.g. services/messages.ts) that need the raw token. */
export async function getStoredToken(): Promise<string> {
  const token = await getActiveToken();
  if (!token) throw new Error('You have been signed out. Please log in again.');
  return token;
}

// Tracks whether this device has already shown the given account its
// "Welcome" moment, so it only appears once per account (not every login).
// SecureStore keys may only contain letters, numbers, ".", "-", and "_" —
// an email's "@" would otherwise throw, so anything else is swapped for "_".
function welcomeSeenKey(email: string): string {
  const safeEmail = email.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
  return `goventure_welcome_seen_${safeEmail}`;
}

export async function hasSeenWelcome(email: string): Promise<boolean> {
  return (await SecureStore.getItemAsync(welcomeSeenKey(email))) === '1';
}

export async function markWelcomeSeen(email: string): Promise<void> {
  await SecureStore.setItemAsync(welcomeSeenKey(email), '1');
}
