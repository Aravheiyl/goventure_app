import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';
import { PASSWORD_RULES } from '@/utils/password';

/** Live checklist of the password policy, updating as the user types. */
export function PasswordChecklist({ password }: { password: string }) {
  return (
    <View style={styles.wrap}>
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <View key={rule.label} style={styles.row}>
            <Ionicons
              name={met ? 'checkmark-circle' : 'ellipse-outline'}
              size={13}
              color={met ? Brand.teal : Brand.muted}
            />
            <Text style={[styles.label, met && styles.labelMet]}>{rule.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: -6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  label: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
  },
  labelMet: {
    color: Brand.teal2,
    fontFamily: BrandFonts.bodyMedium,
  },
});
