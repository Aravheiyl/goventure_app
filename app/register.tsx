import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { FloatingField, LuggageLockToggle } from '@/components/auth/floating-field';
import { JourneyLoading } from '@/components/auth/journey-loading';
import { OpeningFlight } from '@/components/auth/opening-flight';
import { PasswordChecklist } from '@/components/auth/password-checklist';
import { WelcomeModal } from '@/components/auth/welcome-modal';
import { CloudPuffs, CornerLeaf, WaveDivider } from '@/components/onboarding/decor';
import { Brand, BrandFonts } from '@/constants/brand';
import { useAuth } from '@/contexts/auth-context';
import { AuthUser } from '@/services/api';
import { markWelcomeSeen } from '@/services/auth';
import { isPasswordValid } from '@/utils/password';

export default function RegisterScreen() {
  const { width } = useWindowDimensions();
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);

  const waveSway = useSharedValue(0);
  const cloudDrift = useSharedValue(0);

  useEffect(() => {
    waveSway.value = withRepeat(withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin) }), -1, true);
    cloudDrift.value = withRepeat(withTiming(1, { duration: 7000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [cloudDrift, waveSway]);

  const handleSignUp = async () => {
    if (loading) return;
    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      Alert.alert('Missing information', 'Please fill in all fields.');
      return;
    }
    if (!isPasswordValid(password)) {
      Alert.alert('Password requirements not met', 'Please meet all password requirements below.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Please re-enter matching passwords.');
      return;
    }
    if (!agreedToTerms) {
      Alert.alert('Terms required', 'Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }
    setLoading(true);
    let user: AuthUser;
    try {
      user = await signUp(fullName.trim(), email.trim(), password);
    } catch (e) {
      setLoading(false);
      Alert.alert('Could not create account', e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      return;
    }
    setLoading(false);
    setAccountCreated(true);
    // They already got their "welcome" moment just now — skip a redundant one
    // on their first subsequent login. Account creation already succeeded
    // above, so a hiccup here shouldn't be reported as a failure.
    markWelcomeSeen(user.email).catch(() => {});
  };

  const waveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(waveSway.value, [0, 1], [-10, 10]) }],
  }));
  const cloud1Style = useAnimatedStyle(() => ({ transform: [{ translateX: cloudDrift.value * 16 }] }));
  const cloud2Style = useAnimatedStyle(() => ({ transform: [{ translateX: -cloudDrift.value * 12 }] }));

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

      <Animated.View style={[styles.cloud, styles.cloud1, cloud1Style]} pointerEvents="none">
        <CloudPuffs scale={0.8} />
      </Animated.View>
      <Animated.View style={[styles.cloud, styles.cloud2, cloud2Style]} pointerEvents="none">
        <CloudPuffs scale={0.6} />
      </Animated.View>

      <Animated.View style={[styles.waveWrap, waveStyle]} pointerEvents="none">
        <WaveDivider width={width + 20} height={100} />
      </Animated.View>

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.headerArea}>
          <OpeningFlight
            width={width - 48}
            logoSource={require('@/assets/images/brand/logo.png')}
            logoStyle={styles.logo}
          />
          <View style={styles.headerTextBlock}>
            <Text style={styles.heading}>Create Your Account</Text>
            <Text style={styles.subtitle}>Start your journey with GoVenture today!</Text>
          </View>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            <View style={styles.glassCard}>
              <FloatingField
                label="Full Name"
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />

              <FloatingField
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <FloatingField
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                rightAdornment={
                  <LuggageLockToggle open={showPassword} onToggle={() => setShowPassword((v) => !v)} />
                }
              />

              {!!password && <PasswordChecklist password={password} />}

              <FloatingField
                label="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                rightAdornment={
                  <LuggageLockToggle
                    open={showConfirmPassword}
                    onToggle={() => setShowConfirmPassword((v) => !v)}
                  />
                }
              />

              <Pressable style={styles.termsRow} onPress={() => setAgreedToTerms((v) => !v)}>
                <View style={[styles.checkbox, agreedToTerms && styles.checkboxChecked]}>
                  {agreedToTerms && <Ionicons name="checkmark" size={12} color={Brand.white} />}
                </View>
                <Text style={styles.termsText}>
                  I agree to the <Text style={styles.termsLink}>Terms & Conditions</Text> and{' '}
                  <Text style={styles.termsLink}>Privacy Policy</Text>
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.ctaButton,
                  pressed && !loading && styles.ctaButtonPressed,
                ]}
                disabled={loading}
                onPress={handleSignUp}>
                {loading ? (
                  <JourneyLoading label="Creating your account…" />
                ) : (
                  <>
                    <Text style={styles.ctaText}>Sign Up</Text>
                    <Ionicons name="arrow-forward" size={18} color={Brand.white} />
                  </>
                )}
              </Pressable>
            </View>

            <Pressable style={({ pressed }) => [styles.googleButton, pressed && styles.googleButtonPressed]}>
              <Ionicons name="logo-google" size={18} color={Brand.navy} />
              <Text style={styles.googleText}>Continue with Google</Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <Pressable
                style={({ pressed }) => [pressed && styles.footerLinkPressed]}
                onPress={() => router.replace('/login')}>
                <Text style={styles.footerLink}>Login</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <WelcomeModal
        visible={accountCreated}
        icon="checkmark-circle"
        title="Account Created!"
        message={`Welcome to GoVenture, ${fullName.trim().split(/\s+/)[0]}! Your account is ready to go.`}
        buttonLabel="Get Started"
        onContinue={() => router.replace('/(tabs)/home' as never)}
      />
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
  cloud: {
    position: 'absolute',
  },
  cloud1: {
    top: 130,
    left: '10%',
  },
  cloud2: {
    top: 170,
    right: '14%',
  },
  waveWrap: {
    position: 'absolute',
    left: -10,
    right: -10,
    bottom: 0,
  },
  safeArea: {
    flex: 1,
  },
  headerArea: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 2,
  },
  logo: {
    width: 110,
    height: 66,
  },
  headerTextBlock: {
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  heading: {
    fontFamily: BrandFonts.headingExtraBold,
    fontSize: 23,
    color: Brand.navy,
  },
  subtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.muted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 280,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 16,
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
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: Brand.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: Brand.teal,
    borderColor: Brand.teal,
  },
  termsText: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Brand.navy,
  },
  termsLink: {
    fontFamily: BrandFonts.bodySemiBold,
    color: Brand.coral,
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
  ctaButtonPressed: {
    backgroundColor: Brand.coral2,
  },
  ctaText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 16,
    color: Brand.white,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Brand.white,
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(13,59,102,0.12)',
  },
  googleButtonPressed: {
    backgroundColor: Brand.sand,
  },
  googleText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 13.5,
    color: Brand.navy,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(13,59,102,0.1)',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  footerText: {
    fontFamily: BrandFonts.body,
    fontSize: 13.5,
    color: Brand.muted,
  },
  footerLink: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.teal2,
  },
  footerLinkPressed: {
    opacity: 0.6,
  },
});
