import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardTypeOptions, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { LegalModal, LegalTab } from '@/components/shared/legal-modal';
import { Brand, BrandFonts } from '@/constants/brand';
import { CompanyBranding } from '@/services/api';
import { getBranding, removeBrandingLogo, updateBranding, uploadBrandingLogo } from '@/services/branding';
import { ensureMediaLibraryPermission } from '@/utils/media-permissions';

export default function AdminSettingsScreen() {
  const [branding, setBranding] = useState<CompanyBranding | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [tinNumber, setTinNumber] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  const applyBranding = (b: CompanyBranding) => {
    setBranding(b);
    setCompanyName(b.companyName);
    setBusinessAddress(b.businessAddress ?? '');
    setContactNumber(b.contactNumber ?? '');
    setEmail(b.email ?? '');
    setWebsite(b.website ?? '');
    setTinNumber(b.tinNumber ?? '');
    setRegistrationNumber(b.registrationNumber ?? '');
  };

  const load = useCallback(() => {
    getBranding()
      .then(applyBranding)
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const save = async () => {
    if (!companyName.trim()) {
      Alert.alert('Company name required', 'Please enter your company name.');
      return;
    }
    setSaving(true);
    try {
      const b = await updateBranding({
        companyName: companyName.trim(),
        businessAddress: businessAddress.trim(),
        contactNumber: contactNumber.trim(),
        email: email.trim(),
        website: website.trim(),
        tinNumber: tinNumber.trim(),
        registrationNumber: registrationNumber.trim(),
      });
      applyBranding(b);
      Alert.alert('Saved', 'Company settings have been updated.');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const pickLogo = async () => {
    if (uploadingLogo) return;
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to choose a logo.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (result.canceled || !result.assets[0]) return;

    setUploadingLogo(true);
    try {
      const b = await uploadBrandingLogo(result.assets[0].uri);
      applyBranding(b);
    } catch (e) {
      Alert.alert('Could not upload logo', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const removeLogo = () => {
    Alert.alert('Remove company logo?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            const b = await removeBrandingLogo();
            applyBranding(b);
          } catch (e) {
            Alert.alert('Could not remove logo', e instanceof Error ? e.message : 'Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <AdminShell
      activeNav="settings"
      title="Settings"
      subtitle="Manage your company branding and business details."
      variant="compact">
      {branding === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
      ) : (
        <>
          <Text style={styles.sectionTitle}>Company Logo</Text>
          <View style={styles.logoCard}>
            <Pressable style={styles.logoPreview} onPress={pickLogo} disabled={uploadingLogo}>
              {uploadingLogo ? (
                <ActivityIndicator color={Brand.teal} />
              ) : branding.logoUrl ? (
                <Image source={{ uri: branding.logoUrl }} style={styles.logoImage} contentFit="contain" />
              ) : (
                <>
                  <Ionicons name="image-outline" size={22} color={Brand.muted} />
                  <Text style={styles.logoPlaceholderText}>No logo</Text>
                </>
              )}
            </Pressable>
            <View style={styles.logoActions}>
              <Pressable style={styles.logoActionBtn} onPress={pickLogo} disabled={uploadingLogo}>
                <Ionicons name="cloud-upload-outline" size={14} color={Brand.teal2} />
                <Text style={styles.logoActionText}>{branding.logoUrl ? 'Replace' : 'Upload'}</Text>
              </Pressable>
              {!!branding.logoUrl && (
                <Pressable style={styles.logoActionBtn} onPress={removeLogo} disabled={uploadingLogo}>
                  <Ionicons name="trash-outline" size={14} color={Brand.coral2} />
                  <Text style={[styles.logoActionText, { color: Brand.coral2 }]}>Remove</Text>
                </Pressable>
              )}
            </View>
          </View>

          <Text style={styles.sectionTitle}>Company Details</Text>
          <View style={styles.card}>
            <Field label="Company Name" value={companyName} onChangeText={setCompanyName} placeholder="GoVenture Travel & Tours" />
            <Field
              label="Business Address"
              value={businessAddress}
              onChangeText={setBusinessAddress}
              placeholder="123 Rizal St, Manila"
            />
            <Field
              label="Contact Number"
              value={contactNumber}
              onChangeText={setContactNumber}
              placeholder="+63 917 000 0000"
              keyboardType="phone-pad"
            />
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="info@goventure.test"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field label="Website" value={website} onChangeText={setWebsite} placeholder="https://goventure.test" autoCapitalize="none" />
            <Field label="TIN Number" value={tinNumber} onChangeText={setTinNumber} placeholder="123-456-789" />
            <Field
              label="Registration Number"
              value={registrationNumber}
              onChangeText={setRegistrationNumber}
              placeholder="REG-2024-001"
              last
            />
          </View>

          <Pressable style={styles.saveButton} onPress={save} disabled={saving}>
            {saving ? (
              <ActivityIndicator color={Brand.white} size="small" />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={16} color={Brand.white} />
                <Text style={styles.saveButtonText}>Save Changes</Text>
              </>
            )}
          </Pressable>
        </>
      )}

      <Text style={styles.sectionTitle}>Account</Text>
      <View style={styles.card}>
        <LinkRow icon="lock-closed-outline" label="Change Password" onPress={() => router.push('/admin/profile' as never)} />
        <LinkRow icon="person-circle-outline" label="Edit Profile" onPress={() => router.push('/admin/profile' as never)} last />
      </View>

      <Text style={styles.sectionTitle}>About</Text>
      <View style={styles.card}>
        <InfoRow label="App Version" value="1.0.0" />
        <LinkRow icon="document-text-outline" label="Terms of Service" onPress={() => setLegalTab('terms')} />
        <LinkRow icon="shield-outline" label="Privacy Policy" onPress={() => setLegalTab('privacy')} last />
      </View>

      <LegalModal visible={legalTab !== null} initialTab={legalTab ?? 'terms'} onClose={() => setLegalTab(null)} />
    </AdminShell>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize,
  last,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  last?: boolean;
}) {
  return (
    <View style={[styles.fieldRow, last && styles.fieldRowLast]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.fieldInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Brand.muted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
      />
    </View>
  );
}

function LinkRow({
  icon,
  label,
  onPress,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable style={[styles.row, last && styles.rowLast]} onPress={onPress}>
      <View style={styles.rowIconWrap}>
        <Ionicons name={icon} size={16} color={Brand.navy} />
      </View>
      <Text style={[styles.rowLabel, { flex: 1 }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={Brand.muted} />
    </Pressable>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { flex: 1 }]}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
  },
  logoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 14,
  },
  logoPreview: {
    width: 72,
    height: 72,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fafbfc',
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
  logoPlaceholderText: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    marginTop: 3,
  },
  logoActions: {
    gap: 8,
  },
  logoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  logoActionText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.teal2,
  },
  card: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    paddingHorizontal: 14,
  },
  fieldRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  fieldRowLast: {
    borderBottomWidth: 0,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  fieldInput: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
    padding: 0,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingVertical: 13,
  },
  saveButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
  },
  rowValue: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.muted,
  },
});
