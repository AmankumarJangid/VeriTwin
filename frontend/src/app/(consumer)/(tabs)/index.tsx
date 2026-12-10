import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { DevLogsModal } from '@/components/ui/DevLogsModal';
import { consumerApi, VaultItem } from '@/api/consumer';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';
import { loadCachedVault, saveCachedVault } from '@/utils/vaultCache';

export default function ConsumerVaultScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [items, setItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [offlineCachedAt, setOfflineCachedAt] = useState<string | null>(null);
  const [logsModalVisible, setLogsModalVisible] = useState<boolean>(false);

  const loadVault = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    setErrorMessage(null);
    const userId = user?.user_id;
    try {
      const data = await consumerApi.getVault();
      const freshItems = data.items || [];
      setItems(freshItems);
      setOfflineCachedAt(null);
      if (userId) {
        await saveCachedVault(userId, freshItems);
      }
    } catch (err) {
      if (userId) {
        const cached = await loadCachedVault(userId);
        if (cached) {
          setItems(cached.data);
          setOfflineCachedAt(cached.cachedAt);
          return;
        }
      }
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.user_id]);

  useFocusEffect(
    useCallback(() => {
      loadVault(false);
    }, [loadVault])
  );

  const roleTheme = Colors.roles.CONSUMER;

  const renderVaultItem = ({ item }: { item: VaultItem }) => {
    return (
      <Pressable
        onPress={() => router.push(`/(consumer)/vault/${item.twin_id}` as any)}
        style={({ pressed }) => [pressed && styles.cardPressed]}
      >
        <Card style={styles.vaultCard} padding="md">
          <View style={styles.cardHeaderRow}>
            <View style={styles.serialBadgeRow}>
              <Text style={[Typography.eyebrow, styles.serialCode]}>{item.serial_number}</Text>
              <Badge
                label={item.acquired_via === 'FIRST_SALE' ? 'Original Owner' : 'Verified P2P'}
                variant="neutral"
              />
            </View>
            <View style={styles.verifiedPill}>
              <Ionicons name="shield-checkmark" size={14} color={Colors.semanticSuccess} />
              <Text style={[Typography.caption, styles.verifiedText]}>Genuine</Text>
            </View>
          </View>

          <View style={styles.productDetailsCol}>
            <View style={styles.productTitleRow}>
              <Text style={[Typography.headline, styles.productName]} numberOfLines={1}>
                {item.product.name}
              </Text>
              {item.has_active_transfer && (
                <Badge label="Transfer Pending" variant="warning" />
              )}
            </View>
            <Text style={[Typography.caption, styles.brandName]}>{item.product.brand}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.footerRow}>
            <View style={styles.acquiredCol}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>ACQUIRED ON</Text>
              <Text style={[Typography.bodySm, styles.dateText]}>{formatDate(item.acquired_at)}</Text>
            </View>

            <View style={styles.priceCol}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>APPRAISED MRP</Text>
              <Text style={[Typography.cardTitle, styles.priceText]}>
                {formatCurrency(item.product.mrp)}
              </Text>
            </View>
          </View>

          <View style={styles.certificateLinkRow}>
            <Text style={[Typography.caption, styles.certificateLinkText]}>
              View Certificate &amp; Provenance
            </Text>
            <Ionicons name="chevron-forward" size={14} color={roleTheme.text} />
          </View>
        </Card>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Banner Header */}
      <View style={[styles.headerBanner, { borderLeftColor: roleTheme.primary }]}>
        <View style={styles.headerLeft}>
          <View style={styles.titleRow}>
            <Text style={[Typography.displayMd, styles.title]}>My Vault</Text>
            <Badge label="CONSUMER" role="CONSUMER" />
          </View>
          <Text style={[Typography.subhead, styles.subtitle]}>
            {user?.full_name || 'Verified Owner'}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Button
            title="Logs"
            variant="secondary"
            size="sm"
            onPress={() => setLogsModalVisible(true)}
            icon={<Ionicons name="terminal-outline" size={14} color={Colors.ink} />}
          />
        </View>
      </View>

      {/* Vault KPI Summary */}
      <Card style={styles.kpiCard} padding="md">
        <View style={styles.kpiRow}>
          <View style={styles.kpiIconCircle}>
            <Ionicons name="shield-checkmark" size={24} color={roleTheme.primary} />
          </View>
          <View style={styles.kpiContent}>
            <Text style={[Typography.cardTitle, styles.kpiTitle]}>
              {loading
                ? '…'
                : `${items.length} Registered Luxury ${items.length === 1 ? 'Item' : 'Items'}`}
            </Text>
            <Text style={[Typography.bodySm, styles.kpiSub]}>
              Tamper-evident ownership certificates anchored in SHA-256 hash chains.
            </Text>
          </View>
        </View>
      </Card>

      {/* Offline Snapshot Banner */}
      {offlineCachedAt && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline-outline" size={16} color="#92400e" />
          <Text style={[Typography.caption, styles.offlineText]}>
            Offline snapshot ({formatDate(offlineCachedAt)}). Pull down to refresh.
          </Text>
        </View>
      )}

      {/* Vault Items List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={roleTheme.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>Loading digital vault...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerContainer}>
          <Ionicons name="cloud-offline-outline" size={44} color={Colors.semanticError} />
          <Text style={[Typography.cardTitle, styles.errorTitle]}>Unable to Load Vault</Text>
          <Text style={[Typography.bodySm, styles.errorDescription]}>{errorMessage}</Text>
          <Button
            title="Retry"
            variant="primary"
            size="sm"
            onPress={() => {
              setLoading(true);
              loadVault(false);
            }}
            icon={<Ionicons name="refresh" size={16} color="#ffffff" />}
            style={{ marginTop: Spacing.sm, backgroundColor: roleTheme.primary }}
          />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.twin_id}
          renderItem={renderVaultItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadVault(true)} />}
          ListEmptyComponent={
            <EmptyState
              icon="shield-outline"
              title="Your Vault is Empty"
              description="Luxury items purchased from authorized retailers or claimed via P2P transfer will appear here."
              actionTitle="Verify & Claim Product"
              onAction={() => router.push('/(consumer)/(tabs)/scan' as any)}
            />
          }
        />
      )}

      {/* Dev Logs Modal */}
      <DevLogsModal
        visible={logsModalVisible}
        onClose={() => setLogsModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  headerBanner: {
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    marginHorizontal: Spacing.md,
    marginTop: Platform.OS === 'web' ? Spacing.lg : Spacing.xl + 10,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderLeftWidth: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.inkMuted,
  },
  headerRight: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  kpiCard: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    backgroundColor: Colors.surface,
  },
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  kpiIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.roles.CONSUMER.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiContent: {
    flex: 1,
    gap: 2,
  },
  kpiTitle: {
    color: Colors.ink,
  },
  kpiSub: {
    color: Colors.inkMuted,
    lineHeight: 18,
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.sm,
  },
  cardPressed: {
    opacity: 0.92,
  },
  vaultCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  serialBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexWrap: 'wrap',
    flex: 1,
  },
  serialCode: {
    color: Colors.roles.CONSUMER.text,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.successBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.successBorder,
  },
  verifiedText: {
    color: Colors.successText,
    fontWeight: '700',
    fontSize: 10.5,
  },
  productDetailsCol: {
    marginTop: 2,
    gap: 2,
  },
  productTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  productName: {
    color: Colors.ink,
    flex: 1,
  },
  brandName: {
    color: Colors.inkMuted,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  acquiredCol: {
    gap: 2,
  },
  priceCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  metaLabel: {
    color: Colors.inkSubtle,
    fontSize: 10.5,
  },
  dateText: {
    color: Colors.ink,
    fontWeight: '500',
  },
  priceText: {
    color: Colors.ink,
  },
  certificateLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingTop: Spacing.xxs,
  },
  certificateLinkText: {
    color: Colors.roles.CONSUMER.text,
    fontWeight: '600',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
  loadingText: {
    color: Colors.inkMuted,
  },
  errorTitle: {
    color: Colors.ink,
    marginTop: Spacing.xs,
  },
  errorDescription: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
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
