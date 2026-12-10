import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { TwinCard } from '@/components/ui/TwinCard';
import { manufacturerApi } from '@/api/manufacturer';
import { ManufacturerTwinListItem, TwinStatus } from '@/types/api';
import { getApiErrorMessage } from '@/utils/errors';
import { runCascadeDeleteWithPrompt } from '@/utils/confirm';

const STATUS_FILTERS: { label: string; value: TwinStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Manufactured', value: 'MANUFACTURED' },
  { label: 'QA Passed', value: 'QA_PASSED' },
  { label: 'In Transit', value: 'IN_TRANSIT' },
  { label: 'In Retail', value: 'IN_RETAIL' },
  { label: 'Sold', value: 'SOLD' },
];

export default function ManufacturerTwinsListScreen() {
  const router = useRouter();

  const [twins, setTwins] = useState<ManufacturerTwinListItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TwinStatus | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadTwins = useCallback(async () => {
    try {
      const res = await manufacturerApi.getTwins({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        q: searchQuery.trim() || undefined,
        limit: 50,
      });
      setTwins(res.twins);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, searchQuery]);

  useFocusEffect(
    useCallback(() => {
      loadTwins();
    }, [loadTwins])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadTwins();
  };

  const handleDeleteTwin = (twin: ManufacturerTwinListItem) => {
    runCascadeDeleteWithPrompt({
      title: 'Delete Digital Twin?',
      message: `Permanently remove ${twin.serial_number} (${twin.product.name}), its lifecycle events, scan logs, and watermark/QR assets from the database?`,
      confirmLabel: 'Delete Twin',
      onBusyChange: (busy) => setDeletingId(busy ? twin.twin_id : null),
      performDelete: (force) => manufacturerApi.deleteTwin(twin.twin_id, { force }),
      onSuccess: () => {
        setTwins((prev) => prev.filter((item) => item.twin_id !== twin.twin_id));
      },
    });
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeftCol}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(manufacturer)/(tabs)' as any);
              }
            }}
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={22} color={Colors.ink} />
          </TouchableOpacity>
          <View style={styles.headerTitleCol}>
            <Text style={[Typography.displayMd, styles.title]}>Digital Twins</Text>
            <Text style={[Typography.caption, styles.subtitle]}>
              {twins.length} {twins.length === 1 ? 'unit' : 'units'} in cryptographic ledger
            </Text>
          </View>
        </View>

        <Button
          title="Mint Twins"
          variant="primary"
          size="sm"
          onPress={() => router.push('/(manufacturer)/twins/create' as any)}
          icon={<Ionicons name="sparkles" size={16} color="#ffffff" />}
        />
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <Input
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by serial number (VT-...)"
          icon={<Ionicons name="search-outline" size={18} color={Colors.slate} />}
          style={styles.searchInput}
        />
      </View>

      {/* Horizontal Filter Chips */}
      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {STATUS_FILTERS.map((f) => {
            const isActive = statusFilter === f.value;
            return (
              <TouchableOpacity
                key={f.value}
                activeOpacity={0.7}
                onPress={() => setStatusFilter(f.value)}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
              >
                <Text
                  style={[
                    Typography.bodySm,
                    styles.filterChipText,
                    isActive && styles.filterChipTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Twins List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.roles.MANUFACTURER.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>Loading digital twins...</Text>
        </View>
      ) : errorMessage ? (
        <ErrorState
          title="Unable to Load Twins"
          message={errorMessage}
          accentColor={Colors.roles.MANUFACTURER.primary}
          onRetry={() => {
            setLoading(true);
            loadTwins();
          }}
        />
      ) : (
        <FlatList
          data={twins}
          keyExtractor={(item) => item.twin_id}
          renderItem={({ item }) => (
            <TwinCard
              twin={item}
              deleting={deletingId === item.twin_id}
              onDelete={() => handleDeleteTwin(item)}
              onPress={() => router.push(`/(manufacturer)/twins/${item.twin_id}` as any)}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="finger-print-outline"
              title="No Twins Found"
              description={
                searchQuery || statusFilter !== 'ALL'
                  ? 'No digital twins match your current filter criteria.'
                  : 'You have not minted any digital twins yet. Start by minting your first production unit.'
              }
              actionTitle="Mint Digital Twins"
              onAction={() => router.push('/(manufacturer)/twins/create' as any)}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
  },
  headerLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: Radii.full,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    gap: 2,
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.slate,
  },
  searchSection: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    backgroundColor: '#ffffff',
  },
  searchInput: {
    marginBottom: 0,
  },
  filterSection: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
    paddingVertical: Spacing.xs,
  },
  filterScroll: {
    paddingHorizontal: Spacing.md,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  filterChipActive: {
    backgroundColor: Colors.roles.MANUFACTURER.primary,
    borderColor: Colors.roles.MANUFACTURER.primary,
  },
  filterChipText: {
    fontSize: 12,
    color: Colors.ink,
  },
  filterChipTextActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl + 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  loadingText: {
    color: Colors.slate,
    marginTop: Spacing.xs,
  },
});
