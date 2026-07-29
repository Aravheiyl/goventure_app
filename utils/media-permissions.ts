import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { Alert, Platform } from 'react-native';

/**
 * requestMediaLibraryPermissionsAsync() "does nothing on web" per Expo's own
 * docs — it resolves ungranted with no browser prompt, so gating on it there
 * blocked every picker call before it could open. Browsers handle file
 * access via their own <input type="file"> dialog, no OS permission needed.
 *
 * On native, once a user taps "Don't allow" the OS won't prompt again —
 * canAskAgain flips to false and every future call silently resolves
 * ungranted with no dialog, which reads as "the button does nothing." That
 * case gets an alert pointing at Settings instead of a repeat of the same
 * request.
 */
export async function ensureMediaLibraryPermission(deniedMessage: string): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (permission.granted) return true;

  if (!permission.canAskAgain) {
    Alert.alert('Permission needed', `${deniedMessage} You'll need to enable photo access in Settings first.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open Settings', onPress: () => Linking.openSettings() },
    ]);
    return false;
  }

  Alert.alert('Permission needed', deniedMessage);
  return false;
}
