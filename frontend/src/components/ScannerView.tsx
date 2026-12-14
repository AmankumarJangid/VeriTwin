import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CameraView,
  useCameraPermissions,
  BarcodeScanningResult,
  scanFromURLAsync,
} from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Input } from './ui/Input';
import { useScanStore } from '@/store/scanStore';

export type ScannerMode = 'LOGO' | 'QR';

export interface ScannerViewProps {
  mode: ScannerMode;
  onModeChange: (mode: ScannerMode) => void;
  onLogoCaptured: (uri: string) => void;
  onQrScanned: (payload: string) => void;
  busy?: boolean;
  hint?: string;
  roleAccentColor?: string;
  onClose?: () => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GUIDE_SIZE = Math.min(Math.round(SCREEN_WIDTH * 0.72), 320);

export function ScannerView({
  mode,
  onModeChange,
  onLogoCaptured,
  onQrScanned,
  busy = false,
  hint,
  roleAccentColor = Colors.roles.MANUFACTURER.primary,
  onClose,
}: ScannerViewProps) {
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [torchActive, setTorchActive] = useState<boolean>(false);
  const [qrLocked, setQrLocked] = useState<boolean>(false);
  const [manualQrVisible, setManualQrVisible] = useState<boolean>(false);
  const [manualQrPayload, setManualQrPayload] = useState<string>('');
  const lastScannedTimeRef = useRef<number>(0);

  const {
    fallbackModalVisible,
    fallbackMessage,
    dismissFallbackModal,
  } = useScanStore();

  // Debounced QR Barcode Scanner callback
  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (mode !== 'QR' || busy || qrLocked) return;

    const now = Date.now();
    if (now - lastScannedTimeRef.current < 2000) {
      return;
    }

    lastScannedTimeRef.current = now;
    setQrLocked(true);

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Haptics fallback on web/unsupported
    }

    onQrScanned(result.data);

    // Unlock after 2.5 seconds if still on scanner
    setTimeout(() => {
      setQrLocked(false);
    }, 2500);
  };

  // Capture Shutter for Logo Watermark Mode
  const handleCaptureLogo = async () => {
    if (busy || !cameraRef.current) return;

    try {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      } catch {
        // Haptics fallback
      }

      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        skipProcessing: false,
      });

      if (!photo || !photo.uri) return;

      // Center square crop computation
      const photoWidth = photo.width;
      const photoHeight = photo.height;
      const minDim = Math.min(photoWidth, photoHeight);
      const cropSide = Math.round(minDim * 0.72);
      const originX = Math.round((photoWidth - cropSide) / 2);
      const originY = Math.round((photoHeight - cropSide) / 2);

      // Crop and resize to 1024px JPEG without overcompression (0.92)
      const manipulated = await ImageManipulator.manipulateAsync(
        photo.uri,
        [
          {
            crop: {
              originX,
              originY,
              width: cropSide,
              height: cropSide,
            },
          },
          {
            resize: { width: 1024 },
          },
        ],
        {
          compress: 0.92,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      onLogoCaptured(manipulated.uri);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to capture image. Please try again.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Capture Error', msg);
    }
  };

  // Gallery Picker (handles both Logo Watermark and Signed QR image decoding)
  const handlePickFromGallery = async () => {
    if (busy) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (result.canceled || !result.assets || !result.assets[0]) return;

      const asset = result.assets[0];

      if (mode === 'QR') {
        const scanned = await scanFromURLAsync(asset.uri, ['qr']);
        const firstQr = scanned.find((item) => Boolean(item.data));
        if (!firstQr?.data) {
          const msg =
            'No QR code detected in the selected image. Ensure the full QR code and white border are visible, or paste the VT1 payload directly.';
          if (Platform.OS === 'web') window.alert(msg);
          else Alert.alert('QR Not Found', msg);
          return;
        }

        try {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch {
          // Haptics fallback
        }
        onQrScanned(firstQr.data);
        return;
      }

      // LOGO mode: preserve original PNG/JPEG screenshots up to 2048px so watermark sync
      // and spatial tiling stay intact; only downscale oversized >2048px captures.
      const isPng =
        asset.mimeType === 'image/png' ||
        asset.uri.startsWith('data:image/png') ||
        /\.png(\?|$)/i.test(asset.uri);
      const isJpeg =
        asset.mimeType === 'image/jpeg' ||
        asset.uri.startsWith('data:image/jpeg') ||
        /\.jpe?g(\?|$)/i.test(asset.uri);
      const maxDim = Math.max(asset.width || 0, asset.height || 0);
      const withinMaxBounds = maxDim > 0 && maxDim <= 2048;

      if ((isPng || isJpeg) && withinMaxBounds) {
        onLogoCaptured(asset.uri);
        return;
      }

      const actions =
        maxDim > 2048
          ? [
              (asset.width || 0) >= (asset.height || 0)
                ? { resize: { width: 1600 } }
                : { resize: { height: 1600 } },
            ]
          : [];

      const manipulated = await ImageManipulator.manipulateAsync(
        asset.uri,
        actions,
        {
          compress: 1,
          format: ImageManipulator.SaveFormat.PNG,
        }
      );

      onLogoCaptured(manipulated.uri);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not process the selected image.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Gallery Error', msg);
    }
  };

  const handleSubmitManualQr = () => {
    const trimmed = manualQrPayload.trim();
    if (!trimmed) {
      const msg = 'Paste a valid VT1 signed QR payload.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('QR Required', msg);
      return;
    }
    setManualQrVisible(false);
    setManualQrPayload('');
    onQrScanned(trimmed);
  };

  // If camera permission not granted
  if (!permission) {
    return (
      <View style={styles.permissionContainer}>
        <ActivityIndicator size="large" color={roleAccentColor} />
        <Text style={[Typography.caption, styles.permissionText]}>
          Checking camera permissions...
        </Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Card style={styles.permissionCard} padding="lg">
          <View style={[styles.permissionIconCircle, { backgroundColor: Colors.surface2 }]}>
            <Ionicons name="camera-outline" size={36} color={roleAccentColor} />
          </View>
          <Text style={[Typography.cardTitle, styles.permissionTitle]}>Camera Access Needed</Text>
          <Text style={[Typography.caption, styles.permissionDescription]}>
            VeriTwin requires camera permissions to scan hidden cryptographic watermarks in brand
            logos and verify signed HMAC-SHA256 QR codes.
          </Text>

          <Button
            title={
              permission.canAskAgain || Platform.OS === 'web'
                ? 'Grant Camera Access'
                : 'Open App Settings'
            }
            variant="primary"
            size="md"
            onPress={() => {
              if (permission.canAskAgain || Platform.OS === 'web') {
                requestPermission();
              } else {
                Linking.openSettings().catch(() => {
                  Alert.alert('Settings Unavailable', 'Enable camera access from device settings.');
                });
              }
            }}
            icon={
              <Ionicons
                name={permission.canAskAgain || Platform.OS === 'web' ? 'camera' : 'settings-outline'}
                size={16}
                color="#ffffff"
              />
            }
            style={{ backgroundColor: roleAccentColor }}
          />

          <View style={styles.permissionDivider} />

          <Button
            title="Pick Photo from Gallery Instead"
            variant="secondary"
            size="md"
            onPress={handlePickFromGallery}
            icon={<Ionicons name="images-outline" size={16} color={Colors.ink} />}
          />
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Native Camera View */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torchActive}
        barcodeScannerSettings={
          mode === 'QR'
            ? {
                barcodeTypes: ['qr'],
              }
            : undefined
        }
        onBarcodeScanned={mode === 'QR' ? handleBarcodeScanned : undefined}
      />

      {/* Dimmed Surrounding Mask */}
      <View style={styles.maskContainer}>
        {/* Top Mask */}
        <View style={styles.maskTop}>
          {/* Header Controls */}
          <View style={styles.topControlBar}>
            {onClose ? (
              <TouchableOpacity onPress={onClose} style={styles.circleBtn}>
                <Ionicons name="close" size={22} color="#ffffff" />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 40 }} />
            )}

            {/* Mode Switcher Pill */}
            <View style={styles.modePillContainer}>
              <TouchableOpacity
                onPress={() => onModeChange('LOGO')}
                style={[styles.modePillBtn, mode === 'LOGO' && styles.modePillBtnActive]}
              >
                <Ionicons
                  name="shield-checkmark"
                  size={14}
                  color={mode === 'LOGO' ? Colors.ink : '#ffffff'}
                />
                <Text
                  style={[
                    styles.modePillText,
                    mode === 'LOGO' && styles.modePillTextActive,
                  ]}
                >
                  Logo Mark
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onModeChange('QR')}
                style={[styles.modePillBtn, mode === 'QR' && styles.modePillBtnActive]}
              >
                <Ionicons
                  name="qr-code"
                  size={14}
                  color={mode === 'QR' ? Colors.ink : '#ffffff'}
                />
                <Text
                  style={[
                    styles.modePillText,
                    mode === 'QR' && styles.modePillTextActive,
                  ]}
                >
                  Signed QR
                </Text>
              </TouchableOpacity>
            </View>

            {/* Torch Toggle Button */}
            <TouchableOpacity
              onPress={() => setTorchActive(!torchActive)}
              style={[styles.circleBtn, torchActive && styles.circleBtnActive]}
            >
              <Ionicons
                name={torchActive ? 'flash' : 'flash-outline'}
                size={20}
                color={torchActive ? Colors.finOrange : '#ffffff'}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Center Row containing Guide */}
        <View style={styles.maskCenterRow}>
          <View style={styles.maskSide} />

          {/* Square Viewfinder Box */}
          <View style={[styles.viewfinderSquare, { width: GUIDE_SIZE, height: GUIDE_SIZE }]}>
            {/* Corner Brackets */}
            <View style={[styles.bracket, styles.bracketTL, { borderColor: roleAccentColor }]} />
            <View style={[styles.bracket, styles.bracketTR, { borderColor: roleAccentColor }]} />
            <View style={[styles.bracket, styles.bracketBL, { borderColor: roleAccentColor }]} />
            <View style={[styles.bracket, styles.bracketBR, { borderColor: roleAccentColor }]} />

            {/* Mode Visual Indicator Icon */}
            <View style={styles.guideCenterTarget}>
              <Ionicons
                name={mode === 'LOGO' ? 'scan-outline' : 'qr-code-outline'}
                size={32}
                color="rgba(255,255,255,0.45)"
              />
            </View>
          </View>

          <View style={styles.maskSide} />
        </View>

        {/* Bottom Mask */}
        <View style={styles.maskBottom}>
          {/* Instruction Text */}
          <View style={styles.hintContainer}>
            <Text style={styles.guideText}>
              {hint ||
                (mode === 'LOGO'
                  ? 'Center the brand logo inside the square'
                  : 'Align the signed fallback QR code inside the frame')}
            </Text>
            {mode === 'LOGO' && (
              <Text style={styles.subGuideText}>
                Invisible 32-bit watermark will be extracted and verified
              </Text>
            )}
          </View>

          {/* Bottom Action Bar */}
          <View style={styles.bottomBar}>
            {/* Gallery Upload Button */}
            <TouchableOpacity
              onPress={handlePickFromGallery}
              style={styles.galleryBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="images-outline" size={22} color="#ffffff" />
              <Text style={styles.galleryBtnText}>Gallery</Text>
            </TouchableOpacity>

            {/* Center Shutter (LOGO) or Paste QR Trigger (QR) */}
            {mode === 'LOGO' ? (
              <TouchableOpacity
                onPress={handleCaptureLogo}
                disabled={busy}
                activeOpacity={0.7}
                style={[styles.shutterOuterRing, { borderColor: roleAccentColor }]}
              >
                <View style={[styles.shutterInner, { backgroundColor: roleAccentColor }]} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => setManualQrVisible(true)}
                disabled={busy}
                activeOpacity={0.8}
                style={styles.qrScanningNotice}
              >
                <Ionicons name="keypad-outline" size={18} color={Colors.finOrange} />
                <Text style={styles.qrNoticeText}>Scanning QR · Paste Payload</Text>
              </TouchableOpacity>
            )}

            {/* Mode Switch Quick Button */}
            <TouchableOpacity
              onPress={() => onModeChange(mode === 'LOGO' ? 'QR' : 'LOGO')}
              style={styles.switchModeActionBtn}
              activeOpacity={0.7}
            >
              <Ionicons
                name={mode === 'LOGO' ? 'qr-code-outline' : 'shield-outline'}
                size={22}
                color="#ffffff"
              />
              <Text style={styles.galleryBtnText}>
                {mode === 'LOGO' ? 'Use QR' : 'Use Logo'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Busy Analyzing Overlay */}
      {busy && (
        <View style={styles.busyOverlay}>
          <View style={styles.busyCard}>
            <ActivityIndicator size="large" color={roleAccentColor} />
            <Text style={[Typography.cardTitle, styles.busyTitle]}>
              {mode === 'LOGO' ? 'Decoding Watermark...' : 'Validating Signature...'}
            </Text>
            <Text style={[Typography.caption, styles.busySubtitle]}>
              Cross-verifying cryptographic hash chain with VeriTwin Node
            </Text>
          </View>
        </View>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 422 Low Confidence Fallback Bottom Sheet                     */}
      {/* ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={fallbackModalVisible}
        transparent
        animationType="slide"
        onRequestClose={dismissFallbackModal}
      >
        <View style={styles.fallbackModalOverlay}>
          <View style={styles.fallbackSheet}>
            <View style={styles.fallbackIconRow}>
              <View style={styles.fallbackIconCircle}>
                <Ionicons name="alert-circle" size={32} color={Colors.verdict.ALREADY_CLAIMED} />
              </View>
              <TouchableOpacity onPress={dismissFallbackModal} style={styles.sheetCloseBtn}>
                <Ionicons name="close" size={20} color={Colors.ink} />
              </TouchableOpacity>
            </View>

            <Text style={[Typography.headline, styles.fallbackTitle]}>
              {"Couldn't read the logo mark"}
            </Text>
            <Text style={[Typography.bodySm, styles.fallbackBody]}>
              {fallbackMessage ||
                "We couldn't read the hidden logo mark reliably. Try better lighting, steadying your hand, or scan the signed fallback QR code instead."}
            </Text>

            <View style={styles.fallbackActionsCol}>
              <Button
                title="Retry Logo Scan"
                variant="secondary"
                size="md"
                onPress={dismissFallbackModal}
                icon={<Ionicons name="refresh" size={16} color={Colors.ink} />}
              />
              <Button
                title="Switch to QR Scan"
                variant="primary"
                size="md"
                onPress={() => {
                  dismissFallbackModal();
                  onModeChange('QR');
                }}
                icon={<Ionicons name="qr-code" size={16} color="#ffffff" />}
                style={{ backgroundColor: Colors.finOrange }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Manual QR Payload Modal (Web / Desktop / Testing fallback) */}
      <Modal
        visible={manualQrVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setManualQrVisible(false)}
      >
        <View style={styles.fallbackModalOverlay}>
          <View style={styles.fallbackSheet}>
            <View style={styles.fallbackIconRow}>
              <Text style={[Typography.headline, styles.fallbackTitle]}>Enter Signed QR Payload</Text>
              <TouchableOpacity
                onPress={() => setManualQrVisible(false)}
                style={styles.sheetCloseBtn}
              >
                <Ionicons name="close" size={20} color={Colors.ink} />
              </TouchableOpacity>
            </View>
            <Text style={[Typography.bodySm, styles.fallbackBody]}>
              Paste the signed QR payload (starts with VT1.) from a Digital Twin asset card if camera scanning is unavailable.
            </Text>
            <Input
              label="SIGNED QR PAYLOAD"
              placeholder="VT1...."
              value={manualQrPayload}
              onChangeText={setManualQrPayload}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.fallbackActionsCol}>
              <Button
                title="Verify QR Payload"
                variant="primary"
                size="md"
                onPress={handleSubmitManualQr}
                icon={<Ionicons name="qr-code" size={16} color="#ffffff" />}
                style={{ backgroundColor: roleAccentColor }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: Colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  permissionText: {
    color: Colors.inkMuted,
    marginTop: Spacing.sm,
  },
  permissionCard: {
    maxWidth: 380,
    width: '100%',
    alignItems: 'center',
    gap: Spacing.md,
  },
  permissionIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    color: Colors.ink,
    textAlign: 'center',
  },
  permissionDescription: {
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  permissionDivider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    width: '100%',
  },
  // Mask Layer
  maskContainer: {
    ...StyleSheet.absoluteFill,
  },
  maskTop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-start',
    paddingTop: Platform.OS === 'web' ? Spacing.md : Spacing.xl + 10,
  },
  topControlBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  circleBtnActive: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderColor: Colors.finOrange,
  },
  modePillContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: Radii.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    gap: 3,
  },
  modePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    gap: 4,
  },
  modePillBtnActive: {
    backgroundColor: '#ffffff',
  },
  modePillText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  modePillTextActive: {
    color: Colors.ink,
  },
  maskCenterRow: {
    flexDirection: 'row',
  },
  maskSide: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  viewfinderSquare: {
    position: 'relative',
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  bracket: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderWidth: 3.5,
  },
  bracketTL: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 6,
  },
  bracketTR: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 6,
  },
  bracketBL: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 6,
  },
  bracketBR: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 6,
  },
  guideCenterTarget: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  maskBottom: {
    flex: 1.3,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.xl + 10,
    paddingTop: Spacing.md,
  },
  hintContainer: {
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    gap: 4,
  },
  guideText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  subGuideText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    textAlign: 'center',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    paddingHorizontal: Spacing.xl,
  },
  galleryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    width: 64,
  },
  galleryBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  shutterOuterRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  qrScanningNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  qrNoticeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  switchModeActionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    width: 64,
  },
  // Busy Overlay
  busyOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    zIndex: 99,
  },
  busyCard: {
    backgroundColor: Colors.surface,
    padding: Spacing.xl,
    borderRadius: Radii.xl,
    alignItems: 'center',
    gap: Spacing.sm,
    maxWidth: 320,
  },
  busyTitle: {
    color: Colors.ink,
    textAlign: 'center',
  },
  busySubtitle: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  // Fallback Bottom Sheet
  fallbackModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  fallbackSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  fallbackIconRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fallbackIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fffbeb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCloseBtn: {
    padding: 4,
  },
  fallbackTitle: {
    color: Colors.ink,
  },
  fallbackBody: {
    color: Colors.inkMuted,
    lineHeight: 19,
  },
  fallbackActionsCol: {
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
});
