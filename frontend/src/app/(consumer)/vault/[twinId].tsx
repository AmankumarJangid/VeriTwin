import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SpecList } from '@/components/ui/SpecList';
import { Timeline } from '@/components/ui/Timeline';
import { consumerApi } from '@/api/consumer';
import { useAuthStore } from '@/store/authStore';
import { TwinView } from '@/types/api';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';
import { loadCachedCertificate, saveCachedCertificate } from '@/utils/vaultCache';

export default function ConsumerVaultDetailScreen() {
  const router = useRouter();
  const { twinId } = useLocalSearchParams<{ twinId: string }>();
  const { user } = useAuthStore();

  const [twin, setTwin] = useState<TwinView | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [offlineCachedAt, setOfflineCachedAt] = useState<string | null>(null);

  const loadItem = useCallback(
    async (isRefresh = false) => {
      if (!twinId) return;
      if (isRefresh) setRefreshing(true);
      setErrorMessage(null);
      const userId = user?.user_id;
      try {
        const res = await consumerApi.getVaultItem(twinId);
        setTwin(res.twin);
        setOfflineCachedAt(null);
        if (userId) {
          await saveCachedCertificate(userId, res.twin);
        }
      } catch (err) {
        if (userId) {
          const cached = await loadCachedCertificate(userId, twinId);
          if (cached) {
            setTwin(cached.data);
            setOfflineCachedAt(cached.cachedAt);
            return;
          }
        }
        setErrorMessage(getApiErrorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [twinId, user?.user_id]
  );

  useEffect(() => {
    let isMounted = true;
    if (!twinId) return;
    const userId = user?.user_id;
    consumerApi
      .getVaultItem(twinId)
      .then(async (res) => {
        if (!isMounted) return;
        setTwin(res.twin);
        setOfflineCachedAt(null);
        setErrorMessage(null);
        if (userId) {
          await saveCachedCertificate(userId, res.twin);
        }
      })
      .catch(async (err) => {
        if (!isMounted) return;
        if (userId) {
          const cached = await loadCachedCertificate(userId, twinId);
          if (cached && isMounted) {
            setTwin(cached.data);
            setOfflineCachedAt(cached.cachedAt);
            setErrorMessage(null);
            return;
          }
        }
        setErrorMessage(getApiErrorMessage(err));
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [twinId, user?.user_id]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(consumer)/(tabs)' as any);
    }
  };

  const roleTheme = Colors.roles.CONSUMER;

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={roleTheme.primary} />
        <Text style={[Typography.caption, styles.loadingText]}>
          Verifying ownership certificate...
        </Text>
      </View>
    );
  }

  if (errorMessage || !twin) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="lock-closed-outline" size={48} color={Colors.semanticError} />
        <Text style={[Typography.headline, styles.errorTitle]}>Certificate Unavailable</Text>
        <Text style={[Typography.bodySm, styles.errorText]}>
          {errorMessage || 'Unable to load this digital twin from your vault.'}
        </Text>
        <View style={styles.errorActionsRow}>
          <Button
            title="Back to Vault"
            variant="secondary"
            size="sm"
            onPress={handleBack}
          />
          <Button
            title="Retry"
            variant="primary"
            size="sm"
            onPress={() => {
              setLoading(true);
              loadItem(false);
            }}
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
          <Text style={[Typography.eyebrow, styles.headerEyebrow]}>OWNERSHIP CERTIFICATE</Text>
          <Text style={[Typography.subhead, styles.headerSerial]} numberOfLines={1}>
            {twin.serial_number}
          </Text>
        </View>
        <StatusBadge status={twin.status} />
      </View>

      {offlineCachedAt && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline-outline" size={16} color="#92400e" />
          <Text style={[Typography.caption, styles.offlineText]}>
            Viewing offline cached certificate ({formatDate(offlineCachedAt)}). Pull down to refresh.
          </Text>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadItem(true)} />
        }
      >
        {/* Ownership Certificate Banner */}
        <Card style={styles.certificateCard} padding="lg">
          <View style={styles.certTopRow}>
            <View style={styles.certShieldRow}>
              <View style={[styles.certIconCircle, { backgroundColor: roleTheme.soft }]}>
                <Ionicons name="shield-checkmark" size={24} color={roleTheme.primary} />
              </View>
              <View>
                <Text style={[Typography.eyebrow, styles.certEyebrow]}>VERITWIN DIGITAL TWIN</Text>
                <Text style={[Typography.cardTitle, styles.certTitle]}>Verified Authentic Owner</Text>
              </View>
            </View>
            <Badge label="GENUINE" variant="success" />
          </View>

          <View style={styles.divider} />

          <View style={styles.productRow}>
            <View style={styles.productCol}>
              <Text style={[Typography.displaySm, styles.productName]}>{twin.product.name}</Text>
              <Text style={[Typography.caption, styles.productBrand]}>
                {twin.product.brand} • {twin.product.category}
              </Text>
            </View>
            <View style={styles.mrpCol}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>APPRAISED MRP</Text>
              <Text style={[Typography.headline, styles.mrpValue]}>
                {formatCurrency(twin.product.mrp, twin.product.currency)}
              </Text>
            </View>
          </View>

          <View style={styles.ownerMetaGrid}>
            <View style={styles.ownerMetaCell}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>CURRENT OWNER</Text>
              <Text style={[Typography.bodySm, styles.metaVal]}>
                {twin.owner?.full_name || 'You'}
              </Text>
            </View>
            <View style={styles.ownerMetaCell}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>CLAIMED ON</Text>
              <Text style={[Typography.bodySm, styles.metaVal]}>
                {formatDate(twin.claimed_at)}
              </Text>
            </View>
          </View>
        </Card>

        {/* P2P Transfer CTA Card */}
        <Card style={styles.transferCard} padding="md">
          <View style={styles.transferInfoRow}>
            <View style={styles.transferTextCol}>
              <Text style={[Typography.cardTitle, styles.transferTitle]}>Reselling this item?</Text>
              <Text style={[Typography.caption, styles.transferSubtitle]}>
                Start a timed 120-second P2P QR handshake to transfer verified ownership to the buyer.
              </Text>
            </View>
          </View>
          <Button
            title="Sell / Initiate Transfer"
            variant="primary"
            size="md"
            onPress={() => router.push(`/(consumer)/transfer/${twin.twin_id}` as any)}
            icon={<Ionicons name="swap-horizontal" size={18} color="#ffffff" />}
            style={{ backgroundColor: roleTheme.primary }}
          />
        </Card>

        {/* Product Specifications */}
        <Card style={styles.card} padding="lg">
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="watch-outline" size={18} color={Colors.ink} />
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>Product Specifications</Text>
          </View>
          <SpecList
            specs={{
              'SKU Code': twin.product.sku,
              Material: twin.product.material || 'Certified Luxury Materials',
              ...(twin.product.specs || {}),
            }}
          />
        </Card>

        {/* Manufacturing Batch Info */}
        {twin.batch && (
          <Card style={styles.card} padding="md">
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="layers-outline" size={18} color={Colors.ink} />
              <Text style={[Typography.cardTitle, styles.sectionTitle]}>Origin &amp; Batch</Text>
            </View>
            <SpecList
              specs={{
                'Batch No': twin.batch.batch_no,
                'Manufactured On': formatDate(twin.batch.manufactured_on),
                'Factory Location': twin.batch.factory_location || 'Verified Facility',
              }}
            />
          </Card>
        )}

        {/* Read-Only Masked Provenance Timeline */}
        <Card style={styles.card} padding="lg">
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="git-commit-outline" size={18} color={roleTheme.primary} />
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>
              Cryptographic Provenance ({twin.timeline.length})
            </Text>
          </View>
          <Text style={[Typography.caption, styles.timelineHint]}>
            Read-only SHA-256 forward-linked ledger. Personal owner identities are privacy-masked.
          </Text>
          <Timeline events={twin.timeline} />
        </Card>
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
  certificateCard: {
    backgroundColor: Colors.surface,
    borderTopWidth: 4,
    borderTopColor: Colors.roles.CONSUMER.primary,
    gap: Spacing.sm,
  },
  certTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  certShieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  certIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  certEyebrow: {
    color: Colors.roles.CONSUMER.text,
    fontSize: 10.5,
  },
  certTitle: {
    color: Colors.ink,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xxs,
  },
  productRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  productCol: {
    flex: 1,
    gap: 2,
  },
  productName: {
    color: Colors.ink,
  },
  productBrand: {
    color: Colors.inkMuted,
  },
  mrpCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  mrpValue: {
    color: Colors.ink,
  },
  ownerMetaGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
    backgroundColor: Colors.surface2,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    marginTop: Spacing.xxs,
  },
  ownerMetaCell: {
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
  transferCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.sm,
  },
  transferInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transferTextCol: {
    flex: 1,
    gap: 2,
  },
  transferTitle: {
    color: Colors.ink,
  },
  transferSubtitle: {
    color: Colors.inkMuted,
    lineHeight: 18,
  },
  card: {
    backgroundColor: Colors.surface,
    gap: Spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  timelineHint: {
    color: Colors.inkMuted,
    marginTop: -4,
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
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.md,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  offlineText: {
    color: '#92400e',
    flex: 1,
  },
});
