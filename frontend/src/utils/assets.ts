import { Platform, Alert } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { storage } from '@/utils/storage';
import { API_BASE_URL } from '@/api/client';

const TOKEN_KEY = 'vt_access_token';

/**
 * Normalizes an asset URL to ensure proper host resolution (especially for Android emulators)
 */
export function normalizeAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    if (Platform.OS === 'android' && url.includes('localhost:4000')) {
      return url.replace('localhost:4000', '10.0.2.2:4000');
    }
    return url;
  }
  // If it's a relative path like /api/assets/...
  const base = API_BASE_URL.replace(/\/api\/?$/, '');
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${base}${cleanPath}`;
}

/**
 * Downloads an authenticated asset file to the local cache directory using Expo SDK 58 File API
 */
export async function downloadAssetToCache(url: string, filename: string): Promise<string> {
  const normalizedUrl = normalizeAssetUrl(url);
  const token = await storage.getItem(TOKEN_KEY);
  const destination = new File(Paths.cache, filename);

  await File.downloadFileAsync(normalizedUrl, destination, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    idempotent: true,
  });

  return destination.uri;
}

/**
 * Saves an authenticated asset to the device's photo gallery
 */
export async function saveAssetToGallery(url: string, filename: string): Promise<boolean> {
  try {
    const normalizedUrl = normalizeAssetUrl(url);
    const token = await storage.getItem(TOKEN_KEY);

    if (Platform.OS === 'web') {
      // Web fallback: fetch blob with auth header and trigger browser download
      const response = await fetch(normalizedUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) {
        throw new Error(`Failed to download asset: ${response.statusText}`);
      }
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      return true;
    }

    // Native: request permission then download & create asset in media library
    const { status } = await requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please grant photo library access to save generated twin assets.'
      );
      return false;
    }

    const localUri = await downloadAssetToCache(normalizedUrl, filename);
    await Asset.create(localUri);
    Alert.alert('Saved to Gallery', `Asset saved successfully as ${filename}`);
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    Alert.alert('Download Error', `Could not save asset: ${msg}`);
    return false;
  }
}

/**
 * Shares an authenticated asset using the native share dialog
 */
export async function shareAsset(url: string, filename: string, title?: string): Promise<boolean> {
  try {
    const normalizedUrl = normalizeAssetUrl(url);

    if (Platform.OS === 'web') {
      // On web, try Web Share API if supported
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: title || 'VeriTwin Asset',
          url: normalizedUrl,
        });
        return true;
      }
      // Otherwise fallback to downloading
      return await saveAssetToGallery(normalizedUrl, filename);
    }

    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      Alert.alert('Sharing Unavailable', 'Asset sharing is not supported on this device.');
      return false;
    }

    const localUri = await downloadAssetToCache(normalizedUrl, filename);
    await Sharing.shareAsync(localUri, {
      mimeType: 'image/png',
      dialogTitle: title || 'Share VeriTwin Asset',
      UTI: 'public.png',
    });
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    Alert.alert('Share Error', `Could not share asset: ${msg}`);
    return false;
  }
}
