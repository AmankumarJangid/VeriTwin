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
import * as Clipboard from 'expo-clipboard';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { consumerApi } from '@/api/consumer';
import { LifecycleEventType, TimelineEvent } from '@/types/api';
import { formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

interface AggregatedActivityItem extends TimelineEvent {
  twin_id: string;
  serial_number: string;
  product_name: string;
}

const EVENT_LABELS: Record<LifecycleEventType, string> = {
  MANUFACTURED: 'Minted at Factory',
  QA_PASSED: 'Quality Assurance Passed',
  DISPATCHED_TO_RETAIL: 'Dispatched to Retailer',
  RECEIVED_AT_RETAIL: 'Received at Store',
  INSPECTED: 'Store Inspection Logged',
  FIRST_SALE: 'Acquired via First Retail Sale',
  RESOLD: 'Acquired via P2P Handshake',
};

export default function ConsumerActivityScreen() {
  const router = useRouter();
  const roleTheme = Colors.roles.CONSUMER;

  const [activities, setActivities] = useState<AggregatedActivityItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadActivities = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setErrorMessage(null);
    try {
      const vaultRes = await consumerApi.getVault({ limit: 50 });
      const vaultItems = vaultRes.items || [];

      if (vaultItems.length === 0) {
        setActivities([]);
        return;
      }

      const details = await Promise.all(
        vaultItems.map((item) => consumerApi.getVaultItem(item.twin_id))
      );

      const merged: AggregatedActivityItem[] = [];
      for (const detail of details) {
        const twin = detail.twin;
        for (const ev of twin.timeline || []) {
          merged.push({
            ...ev,
            twin_id: twin.twin_id,
            serial_number: twin.serial_number,
            product_name: twin.product.name,
          });
        }
      }

      merged.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      setActivities(merged);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadActivities(false);
    }, [loadActivities])
  );

  const handleCopyHash = async (eventKey: string, hash: string) => {
    try {
      await Clipboard.setStringAsync(hash);
      setCopiedId(eventKey);
      setTimeout(() => setCopiedId((prev) => (prev === eventKey ? null : prev)), 1500);
    } catch {
      // Clipboard fallback
    }
  };

  const renderActivity = ({ item }: { item: AggregatedActivityItem }) => {
    const key = `${item.twin_id}-${item.event_id}`;
    const isCopied = copiedId === key;
    const isOwnershipEvent = item.event_type === 'FIRST_SALE' || item.event_type === 'RESOLD';

    return (
      <Pressable
        onPress={() => router.push(`/(consumer)/vault/${item.twin_id}` as any)}
        style={({ pressed }) => [pressed && styles.cardPressed]}
      >
        <Card style={styles.activityCard} padding="md">
          <View style={styles.cardHeaderRow}>
            <View style={styles.eventTitleRow}>
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: isOwnershipEvent ? roleTheme.soft : Colors.surface2 },
                ]}
              >
                <Ionicons
                  name={isOwnershipEvent ? 'shield-checkmark-outline' : 'link-outline'}
                  size={15}
                  color={isOwnershipEvent ? roleTheme.primary : Colors.inkMuted}
                />
              </View>
              <View style={styles.eventTitleCol}>
                <Text style={[Typography.subhead, styles.eventLabel]}>
                  {EVENT_LABELS[item.event_type] || item.event_type}
                </Text>
                <Text style={[Typography.caption, styles.productLine]} numberOfLines={1}>
                  {item.product_name} · {item.serial_number}
                </Text>
              </View>
            </View>
            <Badge label={item.actor.role} variant="neutral" />
          </View>

          <View style={styles.metaRow}>
            <Text style={[Typography.caption, styles.actorText]}>
              By: {item.actor.display}
            </Text>
            <Text style={[Typography.caption, styles.dateText]}>
              {formatDate(item.created_at)}
            </Text>
          </View>

          {item.notes ? (
            <Text style={[Typography.bodySm, styles.notesText]} numberOfLines={2}>
              {item.notes}
            </Text>
          ) : null}

          <View style={styles.hashRow}>
            <Pressable
              onPress={() => handleCopyHash(key, item.event_hash)}
              style={styles.hashPill}
              hitSlop={6}
            >
              <Ionicons
                name={isCopied ? 'checkmark' : 'copy-outline'}
                size={12}
                color={roleTheme.text}
              />
              <Text style={[Typography.mono, styles.hashText]}>
                {isCopied ? 'Copied!' : `${item.event_hash.slice(0, 12)}…`}
              </Text>
            </Pressable>
            <Text style={[Typography.caption, styles.viewLink]}>Open Certificate →</Text>
          </View>
        </Card>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[Typography.displayMd, styles.title]}>Ownership Activity</Text>
          <Badge label="PROVENANCE" variant="neutral" />
        </View>
        <Text style={[Typography.subhead, styles.subtitle]}>
          Immutable SHA-256 hash chain events across your vault
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={roleTheme.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>
            Loading provenance events...
          </Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerContainer}>
          <Ionicons name="cloud-offline-outline" size={44} color={Colors.semanticError} />
          <Text style={[Typography.cardTitle, styles.errorTitle]}>Unable to Load Activity</Text>
          <Text style={[Typography.bodySm, styles.errorText]}>{errorMessage}</Text>
          <Button
            title="Retry"
            variant="primary"
            size="sm"
            onPress={() => {
              setLoading(true);
              loadActivities(false);
            }}
            icon={<Ionicons name="refresh" size={16} color="#ffffff" />}
            style={{ marginTop: Spacing.sm, backgroundColor: roleTheme.primary }}
          />
        </View>
      ) : (
        <FlatList
          data={activities}
          keyExtractor={(item) => `${item.twin_id}-${item.event_id}`}
          renderItem={renderActivity}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadActivities(true)} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="time-outline"
              title="No Provenance Activity Yet"
              description="Once you own a verified product or scan items in your vault, their tamper-evident lifecycle events will appear here."
              actionTitle="Scan Product"
              onAction={() => router.push('/(consumer)/(tabs)/scan' as any)}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  header: {
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.lg : Spacing.xl + 10,
    paddingBottom: Spacing.sm,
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
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.sm,
  },
  cardPressed: {
    opacity: 0.92,
  },
  activityCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  eventTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flex: 1,
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventTitleCol: {
    flex: 1,
    gap: 1,
  },
  eventLabel: {
    color: Colors.ink,
  },
  productLine: {
    color: Colors.inkMuted,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  actorText: {
    color: Colors.inkMuted,
  },
  dateText: {
    color: Colors.inkSubtle,
  },
  notesText: {
    color: Colors.ink,
    backgroundColor: Colors.surface2,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  hashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.hairlineSoft,
  },
  hashPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.roles.CONSUMER.soft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  hashText: {
    color: Colors.roles.CONSUMER.text,
    fontSize: 11,
  },
  viewLink: {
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
  errorText: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
});
