import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';

/**
 * Shared celebratory modal for two moments: "Account Created" (after signup)
 * and "Welcome" (a user's first successful login). Not dismissible by
 * tapping outside — the CTA is the only way out, since this should be a
 * deliberate acknowledgment, not something brushed past accidentally.
 */
export function WelcomeModal({
  visible,
  icon,
  title,
  message,
  buttonLabel = 'Get Started',
  onContinue,
}: {
  visible: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  buttonLabel?: string;
  onContinue: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <LinearGradient colors={['#0D3B66', '#175A8C', '#2EC4B6']} style={StyleSheet.absoluteFill} />
          <View style={styles.content}>
            <View style={styles.iconWrap}>
              <Ionicons name={icon} size={32} color={Brand.white} />
            </View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.message}>{message}</Text>
            <Pressable style={styles.button} onPress={onContinue}>
              <Text style={styles.buttonText}>{buttonLabel}</Text>
              <Ionicons name="arrow-forward" size={16} color={Brand.navy} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 26,
    overflow: 'hidden',
    shadowColor: Brand.navy,
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  content: {
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: BrandFonts.heading,
    fontSize: 20,
    color: Brand.white,
    textAlign: 'center',
  },
  message: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    lineHeight: 19,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Brand.white,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 22,
    marginTop: 8,
    alignSelf: 'stretch',
  },
  buttonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 14,
    color: Brand.navy,
  },
});
