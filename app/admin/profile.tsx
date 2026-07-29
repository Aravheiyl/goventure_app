import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { useAuth } from '@/contexts/auth-context';
import { formatDate, initialsFor } from '@/utils/format';
import { ensureMediaLibraryPermission } from '@/utils/media-permissions';

export default function AdminProfileScreen() {
  const { user, updateProfile, uploadAvatar } = useAuth();
  const [editVisible, setEditVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [contactNumber, setContactNumber] = useState(user?.contactNumber ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  if (!user) return null;

  const pickAvatar = async () => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to change your profile picture.');
    if (!granted) return;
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

  const openEditModal = () => {
    setName(user.name);
    setEmail(user.email);
    setContactNumber(user.contactNumber ?? '');
    setAddress(user.address ?? '');
    setCurrentPassword('');
    setNewPassword('');
    setEditVisible(true);
  };

  const saveProfile = async () => {
    if (!name.trim() || !email.trim()) {
      Alert.alert('Missing information', 'Please fill in your name and email.');
      return;
    }
    if ((currentPassword !== '' || newPassword !== '') && !(currentPassword !== '' && newPassword !== '')) {
      Alert.alert('Missing password', 'Please fill in both your current and new password to change it.');
      return;
    }
    setSaving(true);
    try {
      const [fname, ...rest] = name.trim().split(/\s+/);
      await updateProfile({
        fname,
        surname: rest.join(' '),
        email: email.trim(),
        contactNumber: contactNumber.trim(),
        address: address.trim(),
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      setEditVisible(false);
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      activeNav="profile"
      title="My Profile"
      subtitle="Manage your administrator account details."
      variant="compact">
      <View style={styles.profileCard}>
        <Pressable onPress={pickAvatar} disabled={uploadingPhoto} style={styles.avatarWrap} hitSlop={4}>
          {user.profilePictureUrl ? (
            <Image source={{ uri: user.profilePictureUrl }} style={styles.avatar} contentFit="cover" />
          ) : (
            <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.avatar}>
              <Text style={styles.avatarText}>{initialsFor(user.name)}</Text>
            </LinearGradient>
          )}
          <View style={styles.avatarEditBadge}>
            {uploadingPhoto ? (
              <ActivityIndicator size="small" color={Brand.white} />
            ) : (
              <Ionicons name="camera" size={13} color={Brand.white} />
            )}
          </View>
        </Pressable>
        <Text style={styles.name}>{user.name}</Text>
        <Text style={styles.email}>{user.email}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>Administrator</Text>
        </View>
        <Pressable style={styles.uploadButton} onPress={pickAvatar} disabled={uploadingPhoto}>
          <Ionicons name="image-outline" size={14} color={Brand.teal2} />
          <Text style={styles.uploadButtonText}>{uploadingPhoto ? 'Uploading…' : 'Upload Image'}</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Account Information</Text>
      <View style={styles.infoCard}>
        <InfoRow icon="location-outline" label="Address" value={user.address || '—'} />
        <InfoRow icon="call-outline" label="Cellphone Number" value={user.contactNumber || '—'} />
        <InfoRow icon="calendar-outline" label="Account Created" value={formatDate(user.createdAt)} />
        <InfoRow icon="lock-closed-outline" label="Password" value="••••••••••" last />
      </View>

      <Pressable style={styles.editButton} onPress={openEditModal}>
        <Ionicons name="create-outline" size={16} color={Brand.white} />
        <Text style={styles.editButtonText}>Edit Profile</Text>
      </Pressable>

      <Modal visible={editVisible} transparent animationType="fade" onRequestClose={() => setEditVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEditVisible(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Edit Profile</Text>
                <Pressable onPress={() => setEditVisible(false)} hitSlop={6}>
                  <Ionicons name="close" size={18} color={Brand.muted} />
                </Pressable>
              </View>

              <Text style={styles.fieldLabel}>Full Name</Text>
              <TextInput style={styles.modalInput} value={name} onChangeText={setName} />

              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                style={styles.modalInput}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />

              <Text style={styles.fieldLabel}>Cellphone Number</Text>
              <TextInput
                style={styles.modalInput}
                keyboardType="phone-pad"
                value={contactNumber}
                onChangeText={setContactNumber}
              />

              <Text style={styles.fieldLabel}>Address</Text>
              <TextInput style={styles.modalInput} value={address} onChangeText={setAddress} />

              <Text style={styles.fieldLabel}>Current Password</Text>
              <TextInput
                style={styles.modalInput}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                autoCapitalize="none"
              />

              <Text style={styles.fieldLabel}>New Password</Text>
              <TextInput
                style={styles.modalInput}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                autoCapitalize="none"
              />

              <View style={styles.modalFooter}>
                <Pressable style={styles.btnCancel} onPress={() => setEditVisible(false)} disabled={saving}>
                  <Text style={styles.btnCancelText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.btnSubmit} onPress={saveProfile} disabled={saving}>
                  {saving ? (
                    <ActivityIndicator color={Brand.white} size="small" />
                  ) : (
                    <Text style={styles.btnSubmitText}>Save Changes</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </AdminShell>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, last && styles.infoRowLast]}>
      <View style={styles.infoRowLeft}>
        <Ionicons name={icon} size={15} color={Brand.navy} />
        <Text style={styles.infoKey}>{label}</Text>
      </View>
      <Text style={styles.infoVal}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  profileCard: {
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
    width: 68,
    height: 68,
    marginBottom: 4,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: BrandFonts.heading,
    fontSize: 22,
    color: Brand.white,
  },
  avatarEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Brand.coral,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Brand.white,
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
    backgroundColor: '#d1e7dd',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: '#0a5c36',
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
  },
  infoCard: {
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    paddingHorizontal: 14,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoKey: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.muted,
  },
  infoVal: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
    textAlign: 'right',
    flexShrink: 1,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingVertical: 12,
  },
  editButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '86%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 10,
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  btnCancel: {
    flex: 1,
    backgroundColor: '#f4f6f8',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnCancelText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.muted,
  },
  btnSubmit: {
    flex: 2,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnSubmitText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
});
