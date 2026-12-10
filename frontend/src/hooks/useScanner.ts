import { useState } from 'react';
import { Alert, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { scanApi } from '@/api/scan';
import { useScanStore } from '@/store/scanStore';
import { ScannerMode } from '@/components/ScannerView';
import { ApiError } from '@/types/api';
import { getApiErrorMessage } from '@/utils/errors';

export function useScanner(initialMode: ScannerMode = 'LOGO') {
  const router = useRouter();
  const [mode, setMode] = useState<ScannerMode>(initialMode);
  const [busy, setBusy] = useState<boolean>(false);

  const { setResult, recordLowConfidence, resetLowConfidenceStreak } = useScanStore();

  const handleLogoCaptured = async (uri: string, mockTwinCode?: string) => {
    setBusy(true);
    try {
      const data = await scanApi.scanLogo(uri, mockTwinCode);
      setResult(data);

      try {
        if (data.verdict === 'GENUINE') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else if (data.verdict === 'ALREADY_CLAIMED') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
      } catch {
        // Haptics fallback
      }

      router.push('/scan-result' as any);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'WATERMARK_LOW_CONFIDENCE') {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } catch {
          // Ignored
        }

        const nextStreak = useScanStore.getState().lowConfidenceStreak + 1;
        if (nextStreak >= 2 && mode === 'LOGO') {
          resetLowConfidenceStreak();
          setMode('QR');
          const switchMsg =
            'Switched to Signed QR mode after 2 low-confidence logo reads. Scan or pick the fallback QR code.';
          if (Platform.OS === 'web') {
            window.alert(switchMsg);
          } else {
            Alert.alert('Switched to QR Scan', switchMsg);
          }
        } else {
          recordLowConfidence(
            err.details as any,
            err.message || "We couldn't read the hidden logo mark reliably."
          );
        }
      } else if (err instanceof ApiError && err.code === 'IMAGE_SERVICE_UNAVAILABLE') {
        resetLowConfidenceStreak();
        setMode('QR');
        const msg = getApiErrorMessage(err);
        if (Platform.OS === 'web') {
          window.alert(msg);
        } else {
          Alert.alert('Switched to QR Mode', msg);
        }
      } else {
        const msg = getApiErrorMessage(err);
        if (Platform.OS === 'web') {
          window.alert(msg);
        } else {
          Alert.alert('Scan Analysis Failed', msg);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleQrScanned = async (qrPayload: string) => {
    setBusy(true);
    try {
      const data = await scanApi.scanQr(qrPayload);
      setResult(data);

      try {
        if (data.verdict === 'GENUINE') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else if (data.verdict === 'ALREADY_CLAIMED') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
      } catch {
        // Haptics fallback
      }

      router.push('/scan-result' as any);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'INVALID_QR_FORMAT') {
        const isTransfer = (err.details as any)?.hint === 'TRANSFER_QR';
        const msg = isTransfer
          ? 'This is a Peer-to-Peer transfer QR code. Please claim it via Consumer Transfer menu.'
          : err.message || 'Invalid VeriTwin QR code format.';

        if (Platform.OS === 'web') {
          window.alert(msg);
        } else {
          Alert.alert('Invalid QR Barcode', msg);
        }
      } else {
        const msg = getApiErrorMessage(err);
        if (Platform.OS === 'web') {
          window.alert(msg);
        } else {
          Alert.alert('Scan Analysis Failed', msg);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return {
    mode,
    setMode,
    busy,
    handleLogoCaptured,
    handleQrScanned,
  };
}
