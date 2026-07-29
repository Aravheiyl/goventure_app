import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingField, LuggageLockToggle } from '@/components/auth/floating-field';
import { CornerLeaf } from '@/components/onboarding/decor';
import { Brand, BrandFonts } from '@/constants/brand';
import { requestPasswordResetOtp, resetPasswordWithToken, verifyPasswordResetOtp } from '@/services/auth';

type Step = 'email' | 'otp' | 'password' | 'done';

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<Step>('email');
  const [loading, setLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const stepMeta: Record<Step, { title: string; subtitle: string }> = {
    email: { title: 'Forgot Password?', subtitle: "Enter your account email and we'll send you a 6-digit code." },
    otp: { title: 'Enter the Code', subtitle: `We sent a 6-digit code to ${email}. It expires in 3 minutes.` },
    password: { title: 'Set a New Password', subtitle: 'Choose a new password for your account.' },
    done: { title: 'All Set!', subtitle: 'Your password has been reset successfully.' },
  };

  const handleSendOtp = async () => {
    if (!email.trim()) {
      Alert.alert('Missing information', 'Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      await requestPasswordResetOtp(email.trim());
      setStep('otp');
    } catch (e) {
      Alert.alert('Could not send code', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.trim().length !== 6) {
      Alert.alert('Invalid code', 'Please enter the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    try {
      const token = await verifyPasswordResetOtp(email.trim(), otp.trim());
      setResetToken(token);
      setStep('password');
    } catch (e) {
      Alert.alert('Incorrect code', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      Alert.alert('Weak password', 'Password must be at least 8 characters with letters and numbers.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Please make sure both passwords are the same.');
      return;
    }
    setLoading(true);
    try {
      await resetPasswordWithToken(email.trim(), resetToken, newPassword);
      setStep('done');
    } catch (e) {
      Alert.alert('Could not reset password', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const meta = stepMeta[step];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Image
        source={require('@/assets/images/brand/hero-beach.jpg')}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        blurRadius={55}
      />
      <LinearGradient
        colors={['rgba(250,240,202,0.78)', 'rgba(250,240,202,0.94)', Brand.bg]}
        style={StyleSheet.absoluteFill}
      />

      <CornerLeaf style={styles.leafTopLeft} rotate="-14deg" size={110} opacity={0.14} />
      <CornerLeaf style={styles.leafTopRight} rotate="150deg" mirror size={110} opacity={0.14} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={20} color={Brand.navy} />
        </Pressable>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.headerTextBlock}>
              <Text style={styles.heading}>{meta.title}</Text>
              <Text style={styles.subtitle}>{meta.subtitle}</Text>
            </View>

            <View style={styles.glassCard}>
              {step === 'email' && (
                <>
                  <FloatingField
                    label="Email Address"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  <Pressable style={[styles.ctaButton, loading && styles.ctaButtonDisabled]} disabled={loading} onPress={handleSendOtp}>
                    {loading ? (
                      <ActivityIndicator color={Brand.white} />
                    ) : (
                      <>
                        <Text style={styles.ctaText}>Send Code</Text>
                        <Ionicons name="arrow-forward" size={18} color={Brand.white} />
                      </>
                    )}
                  </Pressable>
                </>
              )}

              {step === 'otp' && (
                <>
                  <FloatingField label="6-Digit Code" value={otp} onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" />
                  <Pressable style={[styles.ctaButton, loading && styles.ctaButtonDisabled]} disabled={loading} onPress={handleVerifyOtp}>
                    {loading ? (
                      <ActivityIndicator color={Brand.white} />
                    ) : (
                      <>
                        <Text style={styles.ctaText}>Verify Code</Text>
                        <Ionicons name="arrow-forward" size={18} color={Brand.white} />
                      </>
                    )}
                  </Pressable>
                  <Pressable style={styles.resendLink} onPress={handleSendOtp} disabled={loading}>
                    <Text style={styles.resendText}>Didn&apos;t get it? Resend code</Text>
                  </Pressable>
                </>
              )}

              {step === 'password' && (
                <>
                  <FloatingField
                    label="New Password"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showPassword}
                    rightAdornment={<LuggageLockToggle open={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
                  />
                  <FloatingField
                    label="Confirm New Password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showPassword}
                  />
                  <Text style={styles.hintText}>At least 8 characters, with letters and numbers.</Text>
                  <Pressable style={[styles.ctaButton, loading && styles.ctaButtonDisabled]} disabled={loading} onPress={handleResetPassword}>
                    {loading ? (
                      <ActivityIndicator color={Brand.white} />
                    ) : (
                      <>
                        <Text style={styles.ctaText}>Reset Password</Text>
                        <Ionicons name="checkmark" size={18} color={Brand.white} />
                      </>
                    )}
                  </Pressable>
                </>
              )}

              {step === 'done' && (
                <>
                  <View style={styles.doneIconWrap}>
                    <Ionicons name="checkmark-circle" size={48} color={Brand.teal} />
                  </View>
                  <Pressable style={styles.ctaButton} onPress={() => router.replace('/login' as never)}>
                    <Text style={styles.ctaText}>Back to Login</Text>
                    <Ionicons name="arrow-forward" size={18} color={Brand.white} />
                  </Pressable>
                </>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.bg,
  },
  leafTopLeft: {
    top: -16,
    left: -20,
  },
  leafTopRight: {
    top: -16,
    right: -20,
  },
  safeArea: {
    flex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 20,
    marginTop: 4,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
    gap: 20,
  },
  headerTextBlock: {
    alignItems: 'center',
    gap: 6,
  },
  heading: {
    fontFamily: BrandFonts.headingExtraBold,
    fontSize: 24,
    color: Brand.navy,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.muted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 300,
  },
  glassCard: {
    backgroundColor: 'rgba(255,255,255,0.62)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
    padding: 18,
    gap: 14,
    shadowColor: Brand.navy,
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Brand.coral,
    borderRadius: 24,
    paddingVertical: 16,
    minHeight: 54,
    shadowColor: Brand.coral,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  ctaButtonDisabled: {
    opacity: 0.7,
  },
  ctaText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 16,
    color: Brand.white,
  },
  resendLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  resendText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.teal2,
  },
  hintText: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: -4,
  },
  doneIconWrap: {
    alignItems: 'center',
    paddingVertical: 8,
  },
});
