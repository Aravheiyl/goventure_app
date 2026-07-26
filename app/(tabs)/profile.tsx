import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardTypeOptions,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ClientShell } from '@/components/client/client-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { useAuth } from '@/contexts/auth-context';
import { initialsFor } from '@/utils/format';

function splitDob(dob: string | null): { mm: string; dd: string; yyyy: string } {
  if (!dob) return { mm: '', dd: '', yyyy: '' };
  const [y, m, d] = dob.split('-');
  return { mm: m ?? '', dd: d ?? '', yyyy: y ?? '' };
}

export default function ClientProfileScreen() {
  const { user, updateProfile, uploadAvatar } = useAuth();
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const dobParts = splitDob(user?.dateOfBirth ?? null);

  const [fname, setFname] = useState(user?.fname ?? '');
  const [mname, setMname] = useState(user?.mname ?? '');
  const [surname, setSurname] = useState(user?.surname ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [contactNumber, setContactNumber] = useState(user?.contactNumber ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [country, setCountry] = useState(user?.country ?? '');
  const [dobMonth, setDobMonth] = useState(dobParts.mm);
  const [dobDay, setDobDay] = useState(dobParts.dd);
  const [dobYear, setDobYear] = useState(dobParts.yyyy);
  const [emergencyName, setEmergencyName] = useState(user?.emergencyContactName ?? '');
  const [emergencyNumber, setEmergencyNumber] = useState(user?.emergencyContactNumber ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  if (!user) return null;

  // Live preview so the avatar card reflects edits immediately, not just after a save round-trip.
  const previewName = `${fname} ${surname}`.trim().replace(/\s+/g, ' ') || user.name;
  const previewEmail = email.trim() || user.email;

  const pickAvatar = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow photo library access to change your profile picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;

    setUploadingPhoto(true);
    try {
      await uploadAvatar(result.assets[0].uri);
    } catch (e) {
      Alert.alert('Could not upload photo', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const saveProfile = async () => {
    if (!fname.trim() || !surname.trim() || !email.trim()) {
      Alert.alert('Missing information', 'Please fill in your first name, last name, and email.');
      return;
    }

    let dateOfBirth: string | undefined;
    const hasAnyDobPart = dobMonth.trim() !== '' || dobDay.trim() !== '' || dobYear.trim() !== '';
    if (hasAnyDobPart) {
      const mm = dobMonth.trim().padStart(2, '0');
      const dd = dobDay.trim().padStart(2, '0');
      const yyyy = dobYear.trim();
      if (mm.length !== 2 || dd.length !== 2 || yyyy.length !== 4) {
        Alert.alert('Invalid date of birth', 'Please fill in month, day, and year completely.');
        return;
      }
      dateOfBirth = `${yyyy}-${mm}-${dd}`;
    }

    if ((currentPassword !== '' || newPassword !== '') && !(currentPassword !== '' && newPassword !== '')) {
      Alert.alert('Missing password', 'Please fill in both your current and new password to change it.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        fname: fname.trim(),
        mname: mname.trim() || undefined,
        surname: surname.trim(),
        email: email.trim(),
        contactNumber: contactNumber.trim() || undefined,
        address: address.trim() || undefined,
        emergencyContactName: emergencyName.trim() || undefined,
        emergencyContactNumber: emergencyNumber.trim() || undefined,
        dateOfBirth,
        country: country.trim() || undefined,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Saved', 'Your profile has been updated.');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ClientShell
      activeNav="profile"
      title="My Profile"
      subtitle="Manage your account and travel details."
      variant="compact">
      <View style={styles.avatarCard}>
        <Pressable onPress={pickAvatar} disabled={uploadingPhoto} style={styles.avatarWrap} hitSlop={4}>
          {user.profilePictureUrl ? (
            <Image source={{ uri: user.profilePictureUrl }} style={styles.avatarImage} contentFit="cover" />
          ) : (
            <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.avatarImage}>
              <Text style={styles.avatarInitials}>{initialsFor(previewName)}</Text>
            </LinearGradient>
          )}
          <View style={styles.avatarEditBadge}>
            {uploadingPhoto ? (
              <ActivityIndicator size="small" color={Brand.white} />
            ) : (
              <Ionicons name="camera" size={14} color={Brand.white} />
            )}
          </View>
        </Pressable>
        <Text style={styles.name}>{previewName}</Text>
        <Text style={styles.email}>{previewEmail}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>Traveler</Text>
        </View>
        <Pressable style={styles.uploadButton} onPress={pickAvatar} disabled={uploadingPhoto}>
          <Ionicons name="image-outline" size={14} color={Brand.teal2} />
          <Text style={styles.uploadButtonText}>{uploadingPhoto ? 'Uploading…' : 'Upload Image'}</Text>
        </Pressable>
      </View>

      <FormSection title="Basic Information">
        <Field label="First Name" value={fname} onChangeText={setFname} />
        <Field label="Middle Name" value={mname} onChangeText={setMname} />
        <Field label="Last Name" value={surname} onChangeText={setSurname} />
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <Field
          label="Contact Number"
          value={contactNumber}
          onChangeText={setContactNumber}
          keyboardType="phone-pad"
        />

        <Text style={styles.fieldLabel}>Date of Birth</Text>
        <View style={styles.dobRow}>
          <TextInput
            style={[styles.input, styles.dobInput]}
            placeholder="MM"
            placeholderTextColor={Brand.muted}
            keyboardType="number-pad"
            maxLength={2}
            value={dobMonth}
            onChangeText={setDobMonth}
          />
          <TextInput
            style={[styles.input, styles.dobInput]}
            placeholder="DD"
            placeholderTextColor={Brand.muted}
            keyboardType="number-pad"
            maxLength={2}
            value={dobDay}
            onChangeText={setDobDay}
          />
          <TextInput
            style={[styles.input, styles.dobInputYear]}
            placeholder="YYYY"
            placeholderTextColor={Brand.muted}
            keyboardType="number-pad"
            maxLength={4}
            value={dobYear}
            onChangeText={setDobYear}
          />
        </View>

        <Field label="Country" value={country} onChangeText={setCountry} />
        <Field label="Address" value={address} onChangeText={setAddress} last />
      </FormSection>

      <FormSection title="Emergency Contact">
        <Field label="Contact Person" value={emergencyName} onChangeText={setEmergencyName} />
        <Field
          label="Contact Number"
          value={emergencyNumber}
          onChangeText={setEmergencyNumber}
          keyboardType="phone-pad"
          last
        />
      </FormSection>

      <FormSection title="Change Password">
        <Field
          label="Current Password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
          autoCapitalize="none"
        />
        <Field
          label="New Password"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          autoCapitalize="none"
          last
        />
      </FormSection>

      <Pressable style={styles.saveButton} onPress={saveProfile} disabled={saving}>
        {saving ? (
          <ActivityIndicator color={Brand.white} size="small" />
        ) : (
          <>
            <Ionicons name="checkmark-circle-outline" size={16} color={Brand.white} />
            <Text style={styles.saveButtonText}>Save Changes</Text>
          </>
        )}
      </Pressable>
    </ClientShell>
  );
}

function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize,
  secureTextEntry,
  last,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  secureTextEntry?: boolean;
  last?: boolean;
}) {
  return (
    <View style={last ? undefined : styles.fieldSpacing}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        secureTextEntry={secureTextEntry}
        placeholderTextColor={Brand.muted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  avatarCard: {
    alignItems: 'center',
    backgroundColor: Brand.white,
    borderRadius: 16,
    padding: 22,
    gap: 6,
    borderWidth: 1,
    borderColor: Brand.border,
    shadowColor: Brand.teal,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
  },
  avatarWrap: {
    width: 76,
    height: 76,
    marginBottom: 4,
  },
  avatarImage: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: BrandFonts.heading,
    fontSize: 24,
    color: Brand.white,
  },
  avatarEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Brand.coral,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Brand.white,
  },
  name: {
    fontFamily: BrandFonts.heading,
    fontSize: 17,
    color: Brand.navy,
  },
  email: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.muted,
  },
  roleBadge: {
    marginTop: 4,
    backgroundColor: Brand.tealLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.teal2,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  uploadButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.teal2,
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
  },
  sectionCard: {
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 14,
  },
  fieldSpacing: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  dobRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  dobInput: {
    flex: 1,
    textAlign: 'center',
  },
  dobInputYear: {
    flex: 1.4,
    textAlign: 'center',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingVertical: 14,
  },
  saveButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
});
