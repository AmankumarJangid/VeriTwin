import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { manufacturerApi } from '@/api/manufacturer';
import { AuditEventItem, LifecycleEventType } from '@/types/api';
import { formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

const EVENT_FILTERS: { label: string; value?: LifecycleEventType }[] = [
  { label: 'All Events' },
  { label: 'Minted', value: 'MANUFACTURED' },
  { label: 'QA Passed', value: 'QA_PASSED' },
  { label: 'Dispatched', value: 'DISPATCHED_TO_RETAIL' },
  { label: 'Received', value: 'RECEIVED_AT_RETAIL' },
  { label: 'Inspected', value: 'INSPECTED' },
  { label: 'First Sale', value: 'FIRST_SALE' },
  { label: 'Resold', value: 'RESOLD' },
];

export default function ManufacturerAuditFeedScreen() {
  const router = useRouter();
  const roleTheme = Colors.roles.MANUFACTURER;

  const [selectedType, setSelectedType] = useState<LifecycleEventType | undefined>(undefined);
  const [events, setEvents] = useState<AuditEventItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    manufacturerApi
      .getAuditFeed({ page: 1, limit: 30, event_type: selectedType })
      .then((res) => {
        if (!isMounted) return;
        setEvents(res.events);
        setTotalCount(res.meta?.total ?? res.events.length);
        setTotalPages(res.meta?.total_pages ?? 1);
        setPage(1);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (!isMounted) return;
        setErrorMessage(getApiErrorMessage(err));
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedType]);

  const reloadFirstPage = useCallback(async () => {
    setErrorMessage(null);
    try {
      const res = await manufacturerApi.getAuditFeed({
        page: 1,
        limit: 30,
        event_type: selectedType,
      });
      setEvents(res.events);
      setTotalCount(res.meta?.total ?? res.events.length);
      setTotalPages(res.meta?.total_pages ?? 1);
      setPage(1);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedType]);

  const handleLoadMore = async () => {
    if (loadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await manufacturerApi.getAuditFeed({
        page: nextPage,
        limit: 30,
        event_type: selectedType,
      });
      setEvents((prev) => [...prev, ...res.events]);
      setPage(nextPage);
    } catch {
      // Ignored gracefully on pagination
    } finally {
      setLoadingMore(false);
    }
  };

  const handleCopyHash = async (eventId: string, hash: string) => {
    try {
      await Clipboard.setStringAsync(hash);
      setCopiedId(eventId);
      setTimeout(() => setCopiedId((prev) => (prev === eventId ? null : prev)), 1500);
    } catch {
      // Clipboard fallback
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(manufacturer)/(tabs)' as any);
    }
  };

  const renderEvent = ({ item }: { item: AuditEventItem }) => {
    const isCopied = copiedId === item.event_id;
    return (
      <Pressable
        onPress={() => router.push(`/(manufacturer)/twins/${item.twin_id}` as any)}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <Card style={styles.eventCard} padding="md">
          <View style={styles.eventHeaderRow}>
            <View style={styles.eventLeft}>
              <Text style={[Typography.eyebrow, styles.serialCode]}>{item.serial_number}</Text>
              <Text style={[Typography.subhead, styles.eventType]}>{item.event_type}</Text>
            </View>
            <Badge label={item.actor.role} variant="neutral" />
          </View>

          <View style={styles.metaRow}>
            <Text style={[Typography.caption, styles.actorText]}>
              Actor: {item.actor.display}
            </Text>
            <Text style={[Typography.caption, styles.dateText]}>
              {formatDate(item.created_at)}
            </Text>
          </View>

          {item.notes ? (
            <Text style={[Typography.bodySm, styles.notesBox]} numberOfLines={2}>
              {item.notes}
            </Text>
          ) : null}

          <View style={styles.footerRow}>
            <Pressable
              onPress={() => handleCopyHash(item.event_id, item.event_hash)}
              style={styles.hashPill}
              hitSlop={6}
            >
              <Ionicons
                name={isCopied ? 'checkmark' : 'copy-outline'}
                size={12}
                color={roleTheme.text}
              />
              <Text style={[Typography.mono, styles.hashText]}>
                {isCopied ? 'Copied!' : `${item.event_hash.slice(0, 14)}…`}
              </Text>
            </Pressable>
            <Text style={[Typography.caption, styles.viewTwinLink]}>View Twin →</Text>
          </View>
        </Card>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={Colors.ink} />
        </TouchableOpacity>
        <View style={styles.headerTitleCol}>
          <Text style={[Typography.headline, styles.title]}>Global Audit Feed</Text>
          <Text style={[Typography.caption, styles.subtitle]}>
            {loading ? 'Loading events...' : `${totalCount} immutable lifecycle events`}
          </Text>
        </View>
      </View>

      {/* Filter Chips */}
      <View style={styles.filtersWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {EVENT_FILTERS.map((f) => {
            const active = selectedType === f.value;
            return (
              <Pressable
                key={f.label}
                onPress={() => {
                  if (selectedType !== f.value) {
                    setLoading(true);
                    setSelectedType(f.value);
                  }
                }}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Events List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={roleTheme.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>Loading audit trail...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerContainer}>
          <Ionicons name="cloud-offline-outline" size={44} color={Colors.semanticError} />
          <Text style={[Typography.cardTitle, styles.errorTitle]}>Unable to Load Audit Feed</Text>
          <Text style={[Typography.bodySm, styles.errorText]}>{errorMessage}</Text>
          <Button
            title="Retry"
            variant="primary"
            size="sm"
            onPress={() => {
              setLoading(true);
              reloadFirstPage();
            }}
            style={{ marginTop: Spacing.sm }}
          />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => `${item.twin_id}-${item.event_id}`}
          renderItem={renderEvent}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                reloadFirstPage();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title="No Audit Events Found"
              description="No lifecycle events match the selected filter."
            />
          }
          ListFooterComponent={
            page < totalPages ? (
              <Button
                title={loadingMore ? 'Loading...' : 'Load More Events'}
                variant="secondary"
                size="sm"
                loading={loadingMore}
                onPress={handleLoadMore}
                style={{ marginTop: Spacing.xs }}
              />
            ) : undefined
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
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.inkMuted,
  },
  filtersWrapper: {
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineSoft,
  },
  filtersRow: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
  },
  filterChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.canvas,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  filterChipActive: {
    backgroundColor: Colors.roles.MANUFACTURER.primary,
    borderColor: Colors.roles.MANUFACTURER.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  filterTextActive: {
    color: '#ffffff',
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.sm,
  },
  pressed: {
    opacity: 0.92,
  },
  eventCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  eventHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  eventLeft: {
    flex: 1,
    gap: 2,
  },
  serialCode: {
    color: Colors.roles.MANUFACTURER.text,
  },
  eventType: {
    color: Colors.ink,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actorText: {
    color: Colors.inkMuted,
  },
  dateText: {
    color: Colors.inkSubtle,
  },
  notesBox: {
    color: Colors.ink,
    backgroundColor: Colors.surface2,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  footerRow: {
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
    backgroundColor: Colors.roles.MANUFACTURER.soft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  hashText: {
    color: Colors.roles.MANUFACTURER.text,
    fontSize: 11,
  },
  viewTwinLink: {
    color: Colors.roles.MANUFACTURER.text,
    fontWeight: '600',
  },
  centerContainer: {
    flex: 1,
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
});
