import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { QRCodeCard } from '@/components/ui/QRCodeCard';
import { CountdownRing } from '@/components/ui/CountdownRing';
import { consumerApi, CreateTransferResponseData } from '@/api/consumer';
import { TransferStatus, TwinView } from '@/types/api';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

export default function SellerTransferScreen() {
  const router = useRouter();
  const { twinId } = useLocalSearchParams<{ twinId: string }>();
  const roleTheme = Colors.roles.CONSUMER;

  const [twin, setTwin] = useState<TwinView | null>(null);
  const [transfer, setTransfer] = useState<CreateTransferResponseData | null>(null);
  const [status, setStatus] = useState<TransferStatus>('PENDING');
  const [claimedAt, setClaimedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [regenerating, setRegenerating] = useState<boolean>(false);
  const [cancelling, setCancelling] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nonce, setNonce] = useState<number>(0);

  const activeTransferIdRef = useRef<string | null>(null);

  // Keep screen awake while seller displays the transfer QR
  useEffect(() => {
    const tag = 'veritwin-p2p-transfer';
    activateKeepAwakeAsync(tag).catch(() => {});
    return () => {
      deactivateKeepAwake(tag).catch(() => {});
    };
  }, []);

  // Load vault item summary + create transfer token
  useEffect(() => {
    let isMounted = true;
    if (!twinId) return;

    Promise.all([
      consumerApi.getVaultItem(twinId),
      consumerApi.createTransfer(twinId),
    ])
      .then(([vaultRes, transferRes]) => {
        if (!isMounted) return;
        setTwin(vaultRes.twin);
        setTransfer(transferRes);
        setStatus(transferRes.status);
        setClaimedAt(null);
        setErrorMessage(null);
        activeTransferIdRef.current = transferRes.transfer_id;
      })
      .catch((err) => {
        if (!isMounted) return;
        setErrorMessage(getApiErrorMessage(err));
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
          setRegenerating(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [twinId, nonce]);

  // Poll GET /consumer/transfers/:id every 2s while PENDING
  useEffect(() => {
    if (!transfer?.transfer_id || status !== 'PENDING') return;

    let isMounted = true;
    const pollId = setInterval(() => {
      consumerApi
        .getTransferStatus(transfer.transfer_id)
        .then((res) => {
          if (!isMounted) return;
          if (res.status !== 'PENDING') {
            setStatus(res.status);
            if (res.claimed_at) setClaimedAt(res.claimed_at);
            if (res.status === 'CLAIMED') {
              try {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch {
                // Haptics fallback
              }
            } else if (res.status === 'EXPIRED') {
              try {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              } catch {
                // Haptics fallback
              }
            }
          }
        })
        .catch(() => {
          // Transient poll failure ignored; next tick retries
        });
    }, 2000);

    return () => {
      isMounted = false;
      clearInterval(pollId);
    };
  }, [transfer?.transfer_id, status]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(consumer)/(tabs)' as any);
    }
  };

  const handleRegenerate = () => {
    setRegenerating(true);
    setErrorMessage(null);
    setNonce((n) => n + 1);
  };

  const handleCancel = async () => {
    if (!transfer?.transfer_id) {
      handleBack();
      return;
    }

    setCancelling(true);
    try {
      await consumerApi.cancelTransfer(transfer.transfer_id);
      setStatus('CANCELLED');
      handleBack();
    } catch (err) {
      const msg = getApiErrorMessage(err);
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Cancel Failed', msg);
    } finally {
      setCancelling(false);
    }
  };

  const handleLocalExpire = () => {
    setStatus((prev) => (prev === 'PENDING' ? 'EXPIRED' : prev));
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {
      // Haptics fallback
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={roleTheme.primary} />
        <Text style={[Typography.caption, styles.loadingText]}>
          Generating single-use transfer token...
        </Text>
      </View>
    );
  }

  if (errorMessage || !transfer) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.semanticError} />
        <Text style={[Typography.headline, styles.errorTitle]}>Transfer Unavailable</Text>
        <Text style={[Typography.bodySm, styles.errorText]}>
          {errorMessage || 'Could not initialize transfer session.'}
        </Text>
        <View style={styles.errorActionsRow}>
          <Button title="Back" variant="secondary" size="sm" onPress={handleBack} />
          <Button
            title="Retry"
            variant="primary"
            size="sm"
            onPress={handleRegenerate}
            style={{ backgroundColor: roleTheme.primary }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={Colors.ink} />
        </TouchableOpacity>
        <View style={styles.headerTitleCol}>
          <Text style={[Typography.eyebrow, styles.headerEyebrow]}>P2P OWNERSHIP HANDSHAKE</Text>
          <Text style={[Typography.subhead, styles.headerSerial]} numberOfLines={1}>
            {twin?.serial_number || transfer.twin_id}
          </Text>
        </View>
        <Badge
          label={status}
          variant={
            status === 'CLAIMED'
              ? 'success'
              : status === 'PENDING'
              ? 'neutral'
              : 'warning'
          }
        />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Item Summary Card */}
        {twin && (
          <Card style={styles.unitCard} padding="md">
            <View style={styles.unitRow}>
              <View style={styles.unitCol}>
                <Text style={[Typography.cardTitle, styles.unitName]}>{twin.product.name}</Text>
                <Text style={[Typography.caption, styles.unitBrand]}>
                  {twin.product.brand} · {twin.serial_number}
                </Text>
              </View>
              <Text style={[Typography.cardTitle, styles.unitMrp]}>
                {formatCurrency(twin.product.mrp, twin.product.currency)}
              </Text>
            </View>
          </Card>
        )}

        {/* State 1: CLAIMED Celebration */}
        {status === 'CLAIMED' ? (
          <Card style={styles.claimedCard} padding="lg">
            <View style={styles.claimedIconCircle}>
              <Ionicons name="checkmark-done" size={40} color={Colors.successText} />
            </View>
            <Text style={[Typography.displaySm, styles.claimedTitle]}>
              Ownership Transferred!
            </Text>
            <Text style={[Typography.bodySm, styles.claimedDesc]}>
              The buyer has claimed this Digital Twin and a permanent RESOLD block has been anchored to the SHA-256 chain.
            </Text>
            {claimedAt ? (
              <Text style={[Typography.caption, styles.claimedTime]}>
                Claimed on {formatDate(claimedAt)}
              </Text>
            ) : null}
            <Button
              title="Back to My Vault"
              variant="primary"
              size="lg"
              onPress={() => router.replace('/(consumer)/(tabs)' as any)}
              icon={<Ionicons name="shield-checkmark-outline" size={18} color="#ffffff" />}
              style={{ width: '100%', backgroundColor: roleTheme.primary }}
            />
          </Card>
        ) : status === 'EXPIRED' ? (
          /* State 2: EXPIRED */
          <Card style={styles.expiredCard} padding="lg">
            <View style={styles.expiredIconCircle}>
              <Ionicons name="time-outline" size={38} color={Colors.verdict.ALREADY_CLAIMED} />
            </View>
            <Text style={[Typography.headline, styles.expiredTitle]}>
              Transfer QR Expired
            </Text>
            <Text style={[Typography.bodySm, styles.expiredDesc]}>
              For security, single-use transfer tokens expire after {transfer.ttl_seconds} seconds. Generate a fresh code to continue.
            </Text>
            <View style={styles.expiredActions}>
              <Button
                title="Generate New QR"
                variant="primary"
                size="md"
                loading={regenerating}
                onPress={handleRegenerate}
                icon={<Ionicons name="refresh" size={18} color="#ffffff" />}
                style={{ backgroundColor: roleTheme.primary }}
              />
              <Button
                title="Return to Vault"
                variant="secondary"
                size="md"
                onPress={handleBack}
              />
            </View>
          </Card>
        ) : (
          /* State 3: PENDING Active QR + Countdown Ring */
          <Card style={styles.qrCard} padding="lg">
            <View style={styles.ringSection}>
              <CountdownRing
                expiresAt={transfer.expires_at}
                totalSeconds={transfer.ttl_seconds}
                accentColor={roleTheme.primary}
                onExpire={handleLocalExpire}
              />
              <View style={styles.pollingRow}>
                <View style={[styles.liveDot, { backgroundColor: roleTheme.primary }]} />
                <Text style={[Typography.caption, styles.pollingText]}>
                  Waiting for buyer to scan &amp; claim…
                </Text>
              </View>
            </View>

            <QRCodeCard
              value={transfer.qr_payload}
              size={260}
              title="Show QR Code to Buyer"
              subtitle="Ask the buyer to open P2P Resale → Scan Transfer QR on their phone."
              showCopyPayload
            />

            <View style={styles.actionsCol}>
              <Button
                title="Cancel Transfer"
                variant="danger"
                size="md"
                loading={cancelling}
                onPress={handleCancel}
                icon={<Ionicons name="close-circle-outline" size={18} color="#ffffff" />}
              />
            </View>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.lg : Spacing.xl + 10,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.canvas,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
    gap: 1,
  },
  headerEyebrow: {
    color: Colors.roles.CONSUMER.text,
    fontSize: 10.5,
  },
  headerSerial: {
    color: Colors.ink,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.md,
  },
  unitCard: {
    backgroundColor: Colors.surface,
  },
  unitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  unitCol: {
    flex: 1,
    gap: 2,
  },
  unitName: {
    color: Colors.ink,
  },
  unitBrand: {
    color: Colors.inkMuted,
  },
  unitMrp: {
    color: Colors.ink,
  },
  qrCard: {
    backgroundColor: Colors.surface,
    alignItems: 'center',
    gap: Spacing.lg,
  },
  ringSection: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  pollingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pollingText: {
    color: Colors.inkMuted,
    fontWeight: '500',
  },
  actionsCol: {
    width: '100%',
    gap: Spacing.xs,
  },
  claimedCard: {
    backgroundColor: Colors.surface,
    alignItems: 'center',
    gap: Spacing.md,
    borderTopWidth: 4,
    borderTopColor: Colors.verdict.GENUINE,
  },
  claimedIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimedTitle: {
    color: Colors.ink,
    textAlign: 'center',
  },
  claimedDesc: {
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  claimedTime: {
    color: Colors.inkSubtle,
  },
  expiredCard: {
    backgroundColor: Colors.surface,
    alignItems: 'center',
    gap: Spacing.md,
    borderTopWidth: 4,
    borderTopColor: Colors.verdict.ALREADY_CLAIMED,
  },
  expiredIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#fffbeb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiredTitle: {
    color: Colors.ink,
    textAlign: 'center',
  },
  expiredDesc: {
    color: Colors.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  expiredActions: {
    width: '100%',
    gap: Spacing.xs,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  loadingText: {
    color: Colors.inkMuted,
  },
  errorTitle: {
    color: Colors.ink,
    marginTop: Spacing.xs,
  },
  errorText: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  errorActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
});
