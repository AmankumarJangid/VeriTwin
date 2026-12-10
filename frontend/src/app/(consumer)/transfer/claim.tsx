import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  BarcodeScanningResult,
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
} from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { consumerApi, ClaimTransferResponseData } from '@/api/consumer';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GUIDE_SIZE = Math.min(Math.round(SCREEN_WIDTH * 0.72), 300);

export default function BuyerClaimTransferScreen() {
  const router = useRouter();
  const roleTheme = Colors.roles.CONSUMER;
  const [permission, requestPermission] = useCameraPermissions();

  const [torchActive, setTorchActive] = useState<boolean>(false);
  const [qrLocked, setQrLocked] = useState<boolean>(false);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimedData, setClaimedData] = useState<ClaimTransferResponseData | null>(null);
  const [manualModalVisible, setManualModalVisible] = useState<boolean>(false);
  const [manualPayload, setManualPayload] = useState<string>('');

  const lastScannedRef = useRef<number>(0);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(consumer)/(tabs)' as any);
    }
  };

  const executeClaim = async (qrPayload: string) => {
    const trimmed = qrPayload.trim();
    if (!trimmed) return;

    setClaiming(true);
    setClaimError(null);
    try {
      const res = await consumerApi.claimTransfer(trimmed);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Haptics fallback
      }
      setClaimedData(res);
    } catch (err) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {
        // Haptics fallback
      }
      setClaimError(getApiErrorMessage(err));
    } finally {
      setClaiming(false);
    }
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (claiming || qrLocked || claimedData) return;

    const now = Date.now();
    if (now - lastScannedRef.current < 2000) return;

    lastScannedRef.current = now;
    setQrLocked(true);

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Haptics fallback
    }

    executeClaim(result.data).finally(() => {
      setTimeout(() => {
        setQrLocked(false);
      }, 2500);
    });
  };

  const handlePickQrImage = async () => {
    if (claiming) return;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (res.canceled || !res.assets?.[0]) return;

      const scanned = await scanFromURLAsync(res.assets[0].uri, ['qr']);
      const firstQr = scanned.find((item) => Boolean(item.data));
      if (!firstQr?.data) {
        const msg = 'No QR code detected in the selected image. Try another image or paste the VTX1 payload.';
        if (Platform.OS === 'web') window.alert(msg);
        else Alert.alert('QR Not Found', msg);
        return;
      }

      executeClaim(firstQr.data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to read QR image.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Image Error', msg);
    }
  };

  const handleSubmitManual = () => {
    const trimmed = manualPayload.trim();
    if (!trimmed) {
      const msg = 'Paste the seller transfer payload (starts with VTX1.).';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Payload Required', msg);
      return;
    }
    setManualModalVisible(false);
    setManualPayload('');
    executeClaim(trimmed);
  };

  // Success Screen after Atomic Claim
  if (claimedData) {
    const { twin, transferred_at, event } = claimedData;
    return (
      <ScrollView style={styles.successContainer} contentContainerStyle={styles.successContent}>
        <View style={styles.successBanner}>
          <View style={styles.successIconCircle}>
            <Ionicons name="shield-checkmark" size={44} color={Colors.successText} />
          </View>
          <Text style={[Typography.displayMd, styles.successTitle]}>Ownership Claimed!</Text>
          <Text style={[Typography.bodySm, styles.successSubtitle]}>
            Digital Twin custody has been atomically transferred to your VeriTwin Vault.
          </Text>
        </View>

        <Card style={styles.claimedCard} padding="lg">
          <View style={styles.claimedHeaderRow}>
            <Text style={[Typography.eyebrow, styles.serialCode]}>{twin.serial_number}</Text>
            <Badge label="RESOLD" variant="success" />
          </View>

          <Text style={[Typography.displaySm, styles.productName]}>{twin.product.name}</Text>
          <Text style={[Typography.caption, styles.productBrand]}>
            {twin.product.brand} · {twin.product.category}
          </Text>

          <View style={styles.divider} />

          <View style={styles.metaGrid}>
            <View style={styles.metaCell}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>APPRAISED MRP</Text>
              <Text style={[Typography.cardTitle, styles.metaVal]}>
                {formatCurrency(twin.product.mrp, twin.product.currency)}
              </Text>
            </View>
            <View style={styles.metaCell}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>TRANSFERRED ON</Text>
              <Text style={[Typography.bodySm, styles.metaVal]}>
                {formatDate(transferred_at)}
              </Text>
            </View>
          </View>

          <View style={styles.hashPill}>
            <Ionicons name="link-outline" size={14} color={roleTheme.text} />
            <Text style={[Typography.mono, styles.hashText]} numberOfLines={1}>
              RESOLD Hash: {event.event_hash.slice(0, 18)}…
            </Text>
          </View>
        </Card>

        <View style={styles.successActions}>
          <Button
            title="View Ownership Certificate"
            variant="primary"
            size="lg"
            onPress={() => router.replace(`/(consumer)/vault/${twin.twin_id}` as any)}
            icon={<Ionicons name="document-text-outline" size={18} color="#ffffff" />}
            style={{ backgroundColor: roleTheme.primary }}
          />
          <Button
            title="Go to My Vault"
            variant="secondary"
            size="md"
            onPress={() => router.replace('/(consumer)/(tabs)' as any)}
          />
        </View>
      </ScrollView>
    );
  }

  // Permission Loading
  if (!permission) {
    return (
      <View style={styles.permissionContainer}>
        <ActivityIndicator size="large" color={roleTheme.primary} />
        <Text style={[Typography.caption, styles.permissionText]}>
          Checking camera permissions...
        </Text>
      </View>
    );
  }

  // Permission Denied Fallback (with Gallery & Paste options)
  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Card style={styles.permissionCard} padding="lg">
          <View style={[styles.permissionIconCircle, { backgroundColor: roleTheme.soft }]}>
            <Ionicons name="qr-code-outline" size={34} color={roleTheme.primary} />
          </View>
          <Text style={[Typography.cardTitle, styles.permissionTitle]}>
            Claim Transfer QR
          </Text>
          <Text style={[Typography.caption, styles.permissionDesc]}>
            Grant camera access to scan the seller&apos;s VTX1 transfer QR, or pick/paste the code below.
          </Text>

          {claimError ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={Colors.verdict.FAKE} />
              <Text style={[Typography.caption, styles.errorText]}>{claimError}</Text>
            </View>
          ) : null}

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
            style={{ width: '100%', backgroundColor: roleTheme.primary }}
          />
          <Button
            title="Pick QR from Gallery"
            variant="secondary"
            size="md"
            onPress={handlePickQrImage}
            icon={<Ionicons name="images-outline" size={16} color={Colors.ink} />}
            style={{ width: '100%' }}
          />
          <Button
            title="Paste VTX1 Payload"
            variant="secondary"
            size="md"
            onPress={() => setManualModalVisible(true)}
            icon={<Ionicons name="keypad-outline" size={16} color={Colors.ink} />}
            style={{ width: '100%' }}
          />
          <Button title="Cancel" variant="tertiary" size="sm" onPress={handleBack} />
        </Card>

        {renderManualModal()}
      </View>
    );
  }

  function renderManualModal() {
    return (
      <Modal
        visible={manualModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setManualModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={[Typography.headline, styles.sheetTitle]}>
                Paste Transfer QR Payload
              </Text>
              <TouchableOpacity
                onPress={() => setManualModalVisible(false)}
                style={styles.sheetCloseBtn}
              >
                <Ionicons name="close" size={20} color={Colors.ink} />
              </TouchableOpacity>
            </View>
            <Text style={[Typography.bodySm, styles.sheetBody]}>
              Paste the seller&apos;s single-use VTX1 transfer payload to claim ownership atomically.
            </Text>
            <Input
              label="TRANSFER PAYLOAD"
              placeholder="VTX1...."
              value={manualPayload}
              onChangeText={setManualPayload}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Button
              title="Claim Ownership"
              variant="primary"
              size="md"
              onPress={handleSubmitManual}
              icon={<Ionicons name="swap-horizontal" size={18} color="#ffffff" />}
              style={{ backgroundColor: roleTheme.primary }}
            />
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <View style={styles.cameraContainer}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torchActive}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={handleBarcodeScanned}
      />

      <View style={styles.maskContainer}>
        {/* Top Controls */}
        <View style={styles.maskTop}>
          <View style={styles.topControlBar}>
            <TouchableOpacity onPress={handleBack} style={styles.circleBtn}>
              <Ionicons name="arrow-back" size={22} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.modeBadge}>
              <Ionicons name="swap-horizontal" size={14} color="#ffffff" />
              <Text style={styles.modeBadgeText}>CLAIM TRANSFER QR</Text>
            </View>

            <TouchableOpacity
              onPress={() => setTorchActive((t) => !t)}
              style={[styles.circleBtn, torchActive && styles.circleBtnActive]}
            >
              <Ionicons
                name={torchActive ? 'flash' : 'flash-outline'}
                size={20}
                color={torchActive ? Colors.finOrange : '#ffffff'}
              />
            </TouchableOpacity>
          </View>

          {claimError ? (
            <View style={styles.bannerError}>
              <Ionicons name="alert-circle" size={16} color="#ffffff" />
              <Text style={[Typography.caption, styles.bannerErrorText]}>{claimError}</Text>
              <TouchableOpacity onPress={() => setClaimError(null)}>
                <Ionicons name="close" size={16} color="#ffffff" />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* Center Square Guide */}
        <View style={styles.maskCenterRow}>
          <View style={styles.maskSide} />
          <View style={[styles.viewfinderSquare, { width: GUIDE_SIZE, height: GUIDE_SIZE }]}>
            <View style={[styles.bracket, styles.bracketTL, { borderColor: roleTheme.primary }]} />
            <View style={[styles.bracket, styles.bracketTR, { borderColor: roleTheme.primary }]} />
            <View style={[styles.bracket, styles.bracketBL, { borderColor: roleTheme.primary }]} />
            <View style={[styles.bracket, styles.bracketBR, { borderColor: roleTheme.primary }]} />
            <Ionicons name="qr-code-outline" size={34} color="rgba(255,255,255,0.45)" />
          </View>
          <View style={styles.maskSide} />
        </View>

        {/* Bottom Controls */}
        <View style={styles.maskBottom}>
          <Text style={styles.guideText}>
            Point camera at the seller&apos;s VTX1 transfer QR code
          </Text>

          <View style={styles.bottomActionsRow}>
            <TouchableOpacity onPress={handlePickQrImage} style={styles.bottomBtn}>
              <Ionicons name="images-outline" size={22} color="#ffffff" />
              <Text style={styles.bottomBtnText}>Gallery</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setManualModalVisible(true)}
              style={styles.pastePill}
            >
              <Ionicons name="keypad-outline" size={18} color={roleTheme.primary} />
              <Text style={styles.pastePillText}>Paste VTX1 Payload</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {claiming && (
        <View style={styles.busyOverlay}>
          <View style={styles.busyCard}>
            <ActivityIndicator size="large" color={roleTheme.primary} />
            <Text style={[Typography.cardTitle, styles.busyTitle]}>
              Executing Atomic Transfer…
            </Text>
            <Text style={[Typography.caption, styles.busySubtitle]}>
              Verifying single-use token &amp; recording RESOLD block
            </Text>
          </View>
        </View>
      )}

      {renderManualModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  maskContainer: {
    ...StyleSheet.absoluteFill,
  },
  maskTop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingTop: Platform.OS === 'web' ? Spacing.md : Spacing.xl + 10,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  topControlBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  circleBtnActive: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderColor: Colors.finOrange,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.roles.CONSUMER.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  modeBadgeText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  bannerError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(220, 38, 38, 0.92)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
    borderRadius: Radii.md,
  },
  bannerErrorText: {
    color: '#ffffff',
    flex: 1,
    fontWeight: '600',
  },
  maskCenterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  maskSide: {
    flex: 1,
    height: GUIDE_SIZE,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  viewfinderSquare: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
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
    borderTopLeftRadius: 10,
  },
  bracketTR: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 10,
  },
  bracketBL: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 10,
  },
  bracketBR: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 10,
  },
  maskBottom: {
    flex: 1.2,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Platform.OS === 'web' ? Spacing.lg : Spacing.xl + 16,
  },
  guideText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  bottomActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
  },
  bottomBtn: {
    alignItems: 'center',
    gap: 4,
  },
  bottomBtnText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '600',
  },
  pastePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Radii.pill,
  },
  pastePillText: {
    color: Colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  busyOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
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
    gap: Spacing.sm,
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
  permissionDesc: {
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.errorBg,
    borderColor: Colors.errorBorder,
    borderWidth: 1,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    width: '100%',
  },
  errorText: {
    color: Colors.errorText,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    color: Colors.ink,
  },
  sheetCloseBtn: {
    padding: 4,
  },
  sheetBody: {
    color: Colors.inkMuted,
    lineHeight: 18,
  },
  successContainer: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  successContent: {
    padding: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.xl : Spacing.xl * 2,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.md,
  },
  successBanner: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
  },
  successIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Colors.successBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  successTitle: {
    color: Colors.ink,
    textAlign: 'center',
  },
  successSubtitle: {
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  claimedCard: {
    backgroundColor: Colors.surface,
    borderTopWidth: 4,
    borderTopColor: Colors.roles.CONSUMER.primary,
    gap: Spacing.xs,
  },
  claimedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serialCode: {
    color: Colors.roles.CONSUMER.text,
  },
  productName: {
    color: Colors.ink,
    marginTop: 2,
  },
  productBrand: {
    color: Colors.inkMuted,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  metaCell: {
    flex: 1,
    gap: 2,
  },
  metaLabel: {
    color: Colors.inkSubtle,
    fontSize: 10,
  },
  metaVal: {
    color: Colors.ink,
    fontWeight: '600',
  },
  hashPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.roles.CONSUMER.soft,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    marginTop: Spacing.xs,
  },
  hashText: {
    color: Colors.roles.CONSUMER.text,
    fontSize: 11,
    flex: 1,
  },
  successActions: {
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
});
