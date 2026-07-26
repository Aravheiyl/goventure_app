import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Brand, BrandFonts } from '@/constants/brand';

/**
 * Glass-card text field with a floating label and a location-pin icon that
 * bounces once on focus; the border animates navy -> teal while active.
 */
export function FloatingField({
  label,
  value,
  onChangeText,
  secureTextEntry,
  rightAdornment,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  secureTextEntry?: boolean;
  rightAdornment?: React.ReactNode;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
}) {
  const [focused, setFocused] = useState(false);
  const focusAnim = useSharedValue(0);
  const pinBounce = useSharedValue(0);
  const isActive = focused || value.length > 0;

  useEffect(() => {
    focusAnim.value = withTiming(isActive ? 1 : 0, { duration: 200 });
  }, [isActive, focusAnim]);

  const handleFocus = () => {
    setFocused(true);
    pinBounce.value = withSequence(
      withTiming(1, { duration: 130, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) }),
    );
  };

  const borderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focusAnim.value, [0, 1], ['rgba(13,59,102,0.16)', Brand.teal]),
  }));

  const labelStyle = useAnimatedStyle(() => ({
    top: interpolate(focusAnim.value, [0, 1], [17, 4]),
    fontSize: interpolate(focusAnim.value, [0, 1], [14, 10.5]),
  }));

  const pinStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(pinBounce.value, [0, 1], [0, -5]) }],
  }));

  return (
    <Animated.View style={[styles.fieldBox, borderStyle]}>
      <Animated.View style={pinStyle}>
        <Ionicons name="location" size={17} color={isActive ? Brand.teal2 : Brand.muted} />
      </Animated.View>
      <View style={styles.fieldInputArea}>
        <Animated.Text
          style={[styles.fieldFloatLabel, labelStyle, { color: isActive ? Brand.navy : Brand.muted }]}>
          {label}
        </Animated.Text>
        <TextInput
          style={styles.fieldInput}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={() => setFocused(false)}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
        />
      </View>
      {rightAdornment}
    </Animated.View>
  );
}

/** Travel-padlock password-visibility toggle: closed = hidden, open = visible. */
export function LuggageLockToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const pop = useSharedValue(1);

  const handlePress = () => {
    pop.value = withSequence(
      withTiming(0.7, { duration: 100 }),
      withTiming(1, { duration: 200, easing: Easing.out(Easing.back(2)) }),
    );
    onToggle();
  };

  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <Pressable onPress={handlePress} hitSlop={8}>
      <Animated.View style={popStyle}>
        <Ionicons
          name={open ? 'lock-open-outline' : 'lock-closed-outline'}
          size={18}
          color={open ? Brand.teal2 : Brand.muted}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 56,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  fieldInputArea: {
    flex: 1,
    height: 56,
  },
  fieldFloatLabel: {
    position: 'absolute',
    left: 0,
    fontFamily: BrandFonts.bodyMedium,
  },
  fieldInput: {
    height: 56,
    paddingTop: 20,
    paddingBottom: 4,
    fontFamily: BrandFonts.body,
    fontSize: 14,
    color: Brand.navy,
  },
});
