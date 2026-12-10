import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { consumerApi, VaultItem } from '@/api/consumer';
import { formatCurrency } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

export default function ConsumerTransferHubScreen() {
  const router = useRouter();
  const roleTheme = Colors.roles.CONSUMER;

  const [items, setItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadVault = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setErrorMessage(null);
    try {
      const res = await consumerApi.getVault({ limit: 50 });
      setItems(res.items || []);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadVault(false);
    }, [loadVault])
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => loadVault(true)} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[Typography.displayMd, styles.title]}>P2P Resale</Text>
          <Badge label="PEER-TO-PEER" variant="neutral" />
        </View>
        <Text style={[Typography.subhead, styles.subtitle]}>
          Atomic Digital Ownership Handshake
        </Text>
      </View>

      {/* Buyer Flow Card */}
      <Card style={styles.buyerCard} padding="lg">
        <View style={styles.buyerRow}>
          <View style={[styles.iconCircle, { backgroundColor: roleTheme.soft }]}>
            <Ionicons name="qr-code-outline" size={24} color={roleTheme.primary} />
          </View>
          <View style={styles.buyerTextCol}>
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>Buying Second-Hand?</Text>
            <Text style={[Typography.bodySm, styles.buyerDesc]}>
              Scan the seller&apos;s live VTX1 transfer QR code to claim verified ownership into your Vault.
            </Text>
          </View>
        </View>
        <Button
          title="Scan Transfer QR (Buyer)"
          variant="primary"
          size="md"
          onPress={() => router.push('/(consumer)/transfer/claim' as any)}
          icon={<Ionicons name="scan" size={18} color="#ffffff" />}
          style={{ backgroundColor: roleTheme.primary }}
        />
      </Card>

      {/* Seller Flow: Pick Owned Item */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[Typography.cardTitle, styles.sectionTitle]}>
          Transfer an Owned Item (Seller)
        </Text>
        <Text style={[Typography.caption, styles.countText]}>
          {loading ? '…' : `${items.length} eligible`}
        </Text>
      </View>

      {loading ? (
        <Card padding="lg" style={styles.centerCard}>
          <ActivityIndicator size="small" color={roleTheme.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>
            Loading your transferable items...
          </Text>
        </Card>
      ) : errorMessage ? (
        <Card padding="lg" style={styles.centerCard}>
          <Text style={[Typography.bodySm, styles.errorText]}>{errorMessage}</Text>
          <Button
            title="Retry"
            variant="secondary"
            size="sm"
            onPress={() => {
              setLoading(true);
              loadVault(false);
            }}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card padding="md">
          <EmptyState
            icon="shield-outline"
            title="No Items to Transfer"
            description="Only luxury items you currently own in your Vault can be transferred to another buyer."
            actionTitle="Claim an Item"
            onAction={() => router.push('/(consumer)/transfer/claim' as any)}
          />
        </Card>
      ) : (
        <View style={styles.itemsList}>
          {items.map((item) => (
            <Pressable
              key={item.twin_id}
              onPress={() => router.push(`/(consumer)/transfer/${item.twin_id}` as any)}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <Card style={styles.itemCard} padding="md">
                <View style={styles.itemTopRow}>
                  <Text style={[Typography.eyebrow, styles.serialCode]}>
                    {item.serial_number}
                  </Text>
                  {item.has_active_transfer ? (
                    <Badge label="Transfer Active" variant="warning" />
                  ) : (
                    <Badge label="Ready to Transfer" variant="success" />
                  )}
                </View>

                <View style={styles.itemBodyRow}>
                  <View style={styles.itemInfoCol}>
                    <Text style={[Typography.subhead, styles.itemName]} numberOfLines={1}>
                      {item.product.name}
                    </Text>
                    <Text style={[Typography.caption, styles.itemBrand]}>
                      {item.product.brand} · {formatCurrency(item.product.mrp)}
                    </Text>
                  </View>
                  <View style={styles.startBtnPill}>
                    <Text style={[Typography.caption, styles.startBtnText]}>Generate QR</Text>
                    <Ionicons name="chevron-forward" size={14} color="#ffffff" />
                  </View>
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      )}

      {/* How It Works Reference */}
      <Card style={styles.card} padding="lg">
        <Text style={[Typography.cardTitle, styles.sectionTitle]}>How P2P Handshake Works</Text>
        <View style={styles.stepItem}>
          <View style={[styles.stepNumberCircle, { backgroundColor: roleTheme.soft }]}>
            <Text style={[Typography.button, { color: roleTheme.text }]}>1</Text>
          </View>
          <View style={styles.stepTextContent}>
            <Text style={[Typography.subhead, styles.stepTitle]}>Single-Use 120s Token</Text>
            <Text style={[Typography.bodySm, styles.stepDesc]}>
              Seller generates a cryptographic VTX1 token that automatically expires in 120 seconds.
            </Text>
          </View>
        </View>
        <View style={styles.stepItem}>
          <View style={[styles.stepNumberCircle, { backgroundColor: Colors.successBg }]}>
            <Text style={[Typography.button, { color: Colors.successText }]}>2</Text>
          </View>
          <View style={styles.stepTextContent}>
            <Text style={[Typography.subhead, styles.stepTitle]}>Atomic Ownership Swap</Text>
            <Text style={[Typography.bodySm, styles.stepDesc]}>
              Buyer scans to claim; PostgreSQL swaps custody atomically and appends a RESOLD block.
            </Text>
          </View>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  content: {
    padding: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.lg : Spacing.xl + 10,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.md,
  },
  header: {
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
  buyerCard: {
    backgroundColor: Colors.surface,
    borderLeftWidth: 4,
    borderLeftColor: Colors.roles.CONSUMER.primary,
    gap: Spacing.md,
  },
  buyerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyerTextCol: {
    flex: 1,
    gap: 2,
  },
  buyerDesc: {
    color: Colors.inkMuted,
    lineHeight: 18,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.xxs,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  countText: {
    color: Colors.inkMuted,
  },
  centerCard: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  loadingText: {
    color: Colors.inkMuted,
  },
  errorText: {
    color: Colors.semanticError,
    textAlign: 'center',
  },
  itemsList: {
    gap: Spacing.sm,
  },
  pressed: {
    opacity: 0.92,
  },
  itemCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serialCode: {
    color: Colors.roles.CONSUMER.text,
  },
  itemBodyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  itemInfoCol: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    color: Colors.ink,
  },
  itemBrand: {
    color: Colors.inkMuted,
  },
  startBtnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.roles.CONSUMER.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  startBtnText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  card: {
    gap: Spacing.md,
  },
  stepItem: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  stepNumberCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTextContent: {
    flex: 1,
  },
  stepTitle: {
    color: Colors.ink,
    fontSize: 14,
  },
  stepDesc: {
    color: Colors.inkMuted,
    marginTop: 2,
    lineHeight: 18,
  },
});
