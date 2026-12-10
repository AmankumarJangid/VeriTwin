import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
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
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { manufacturerApi } from '@/api/manufacturer';
import {
  BatchWithCount,
  BulkEventResponseData,
  Product,
  RetailerListItem,
} from '@/types/api';
import { formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';
import { runCascadeDeleteWithPrompt } from '@/utils/confirm';

type BulkEventChoice = 'QA_PASSED' | 'DISPATCHED_TO_RETAIL';

export default function BatchesListScreen() {
  const router = useRouter();
  const roleTheme = Colors.roles.MANUFACTURER;

  const [batches, setBatches] = useState<BatchWithCount[]>([]);
  const [productsMap, setProductsMap] = useState<Record<string, Product>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Bulk Event Modal State
  const [bulkBatch, setBulkBatch] = useState<BatchWithCount | null>(null);
  const [bulkEventType, setBulkEventType] = useState<BulkEventChoice>('QA_PASSED');
  const [bulkNotes, setBulkNotes] = useState<string>('Batch QA verified and cleared');
  const [retailers, setRetailers] = useState<RetailerListItem[]>([]);
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>('');
  const [submittingBulk, setSubmittingBulk] = useState<boolean>(false);
  const [bulkResult, setBulkResult] = useState<BulkEventResponseData | null>(null);
  const [deletingBatchId, setDeletingBatchId] = useState<string | null>(null);

  const handleDeleteBatch = (batch: BatchWithCount) => {
    const twinsCount = batch.twins_count ?? 0;
    runCascadeDeleteWithPrompt({
      title: 'Delete Production Batch?',
      message: `Permanently remove batch ${batch.batch_no}${twinsCount > 0 ? ` and all ${twinsCount} minted digital twin(s)` : ''} from the database?`,
      confirmLabel: 'Delete Batch',
      onBusyChange: (busy) => setDeletingBatchId(busy ? batch.batch_id : null),
      performDelete: (force) => manufacturerApi.deleteBatch(batch.batch_id, { force }),
      onSuccess: () => {
        setBatches((prev) => prev.filter((b) => b.batch_id !== batch.batch_id));
      },
    });
  };

  const loadBatches = useCallback(async () => {
    try {
      const [batchesRes, productsRes] = await Promise.all([
        manufacturerApi.getBatches(),
        manufacturerApi.getProducts({ limit: 100 }),
      ]);
      setBatches(batchesRes.batches);
      const pMap: Record<string, Product> = {};
      for (const p of productsRes.products) {
        pMap[p.product_id] = p;
      }
      setProductsMap(pMap);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBatches();
    }, [loadBatches])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadBatches();
  };

  const handleOpenBulkModal = async (batch: BatchWithCount) => {
    setBulkBatch(batch);
    setBulkEventType('QA_PASSED');
    setBulkNotes('Batch QA verified and cleared');
    setBulkResult(null);

    if (retailers.length === 0) {
      try {
        const retList = await manufacturerApi.getRetailers();
        setRetailers(retList);
        if (retList.length > 0) {
          setSelectedRetailerId(retList[0].user_id);
        }
      } catch {
        // Handled when selecting DISPATCHED_TO_RETAIL
      }
    }
  };

  const handleSubmitBulkEvent = async () => {
    if (!bulkBatch) return;
    if (bulkEventType === 'DISPATCHED_TO_RETAIL' && !selectedRetailerId) {
      const msg = 'Select a destination retailer to dispatch this batch.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Retailer Required', msg);
      return;
    }

    setSubmittingBulk(true);
    try {
      const res = await manufacturerApi.bulkBatchEvents(bulkBatch.batch_id, {
        event_type: bulkEventType,
        notes: bulkNotes.trim() || undefined,
        retailer_id: bulkEventType === 'DISPATCHED_TO_RETAIL' ? selectedRetailerId : undefined,
      });
      setBulkResult(res);
      loadBatches();
    } catch (err) {
      const msg = getApiErrorMessage(err);
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Bulk Event Failed', msg);
    } finally {
      setSubmittingBulk(false);
    }
  };

  const renderBatchItem = ({ item }: { item: BatchWithCount }) => {
    const product = productsMap[item.product_id];

    return (
      <Card style={styles.batchCard} padding="md">
        <View style={styles.cardHeaderRow}>
          <View style={styles.batchTitleCol}>
            <View style={styles.batchNoRow}>
              <Ionicons name="layers" size={16} color={roleTheme.primary} />
              <Text style={[Typography.cardTitle, styles.batchNo]}>{item.batch_no}</Text>
            </View>
            <Text style={[Typography.subhead, styles.productName]}>
              {product ? product.name : `Product ID: ${item.product_id.substring(0, 8)}...`}
            </Text>
            {product?.sku && (
              <Text style={[Typography.eyebrow, styles.skuText]}>{product.sku}</Text>
            )}
          </View>

          <View style={styles.qtyBadgeCol}>
            <Badge label={`${item.planned_quantity} Planned`} variant="neutral" />
            {item.twins_count !== undefined && item.twins_count > 0 && (
              <Badge label={`${item.twins_count} Minted`} variant="success" />
            )}
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailsRow}>
          <View style={styles.detailCol}>
            <Text style={[Typography.eyebrow, styles.detailLabel]}>MFG DATE</Text>
            <Text style={[Typography.bodySm, styles.detailVal]}>
              {formatDate(item.manufactured_on)}
            </Text>
          </View>

          <View style={styles.detailCol}>
            <Text style={[Typography.eyebrow, styles.detailLabel]}>LOCATION</Text>
            <Text style={[Typography.bodySm, styles.detailVal]} numberOfLines={1}>
              {item.factory_location || '—'}
            </Text>
          </View>
        </View>

        {item.notes ? (
          <Text style={[Typography.caption, styles.notesText]}>
            Note: {item.notes}
          </Text>
        ) : null}

        <View style={styles.cardActionsRow}>
          <Button
            title="Mint Twins"
            variant="primary"
            size="sm"
            onPress={() =>
              router.push(
                `/(manufacturer)/twins/create?batch_id=${item.batch_id}&product_id=${item.product_id}` as any
              )
            }
            icon={<Ionicons name="sparkles" size={14} color="#ffffff" />}
            style={{ flex: 1 }}
          />
          <Button
            title="View Twins"
            variant="secondary"
            size="sm"
            onPress={() => router.push('/(manufacturer)/twins' as any)}
            icon={<Ionicons name="finger-print-outline" size={14} color={Colors.ink} />}
            style={{ flex: 1 }}
          />
        </View>

        <View style={styles.cardActionsRow}>
          {(item.twins_count ?? 0) > 0 && (
            <Button
              title="Bulk QA / Dispatch"
              variant="secondary"
              size="sm"
              onPress={() => handleOpenBulkModal(item)}
              icon={<Ionicons name="flash-outline" size={14} color={roleTheme.primary} />}
              style={{ flex: 2 }}
            />
          )}
          <Button
            title="Delete"
            variant="danger"
            size="sm"
            loading={deletingBatchId === item.batch_id}
            onPress={() => handleDeleteBatch(item)}
            icon={<Ionicons name="trash-outline" size={14} color="#ffffff" />}
            style={{ flex: 1 }}
          />
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleCol}>
          <Text style={[Typography.displayMd, styles.title]}>Batches</Text>
          <Text style={[Typography.caption, styles.subtitle]}>
            {batches.length} production {batches.length === 1 ? 'run' : 'runs'} registered
          </Text>
        </View>

        <Button
          title="New Batch"
          variant="primary"
          size="sm"
          onPress={() => router.push('/(manufacturer)/batches/new')}
          icon={<Ionicons name="add" size={18} color="#ffffff" />}
        />
      </View>

      {/* Batches List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={roleTheme.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>Loading batches...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerContainer}>
          <Ionicons name="cloud-offline-outline" size={44} color={Colors.semanticError} />
          <Text style={[Typography.cardTitle, styles.errorTitle]}>Unable to Load Batches</Text>
          <Text style={[Typography.bodySm, styles.errorText]}>{errorMessage}</Text>
          <Button
            title="Retry"
            variant="primary"
            size="sm"
            onPress={() => {
              setLoading(true);
              loadBatches();
            }}
            style={{ marginTop: Spacing.sm }}
          />
        </View>
      ) : (
        <FlatList
          data={batches}
          keyExtractor={(item) => item.batch_id}
          renderItem={renderBatchItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="layers-outline"
              title="No Batches Found"
              description="You haven't scheduled any production batches yet."
              actionTitle="+ New Batch"
              onAction={() => router.push('/(manufacturer)/batches/new')}
            />
          }
        />
      )}

      {/* Bulk Batch Event Modal */}
      <Modal
        visible={!!bulkBatch}
        transparent
        animationType="slide"
        onRequestClose={() => setBulkBatch(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[Typography.headline, styles.modalTitle]}>Bulk Batch Event</Text>
                <Text style={[Typography.caption, styles.modalSub]}>
                  {bulkBatch?.batch_no} · {bulkBatch?.twins_count ?? 0} minted units
                </Text>
              </View>
              <TouchableOpacity onPress={() => setBulkBatch(null)} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color={Colors.ink} />
              </TouchableOpacity>
            </View>

            {bulkResult ? (
              <View style={styles.resultBox}>
                <View style={styles.resultSummaryRow}>
                  <View style={[styles.resultPill, { backgroundColor: Colors.successBg }]}>
                    <Text style={[Typography.eyebrow, { color: Colors.successText }]}>UPDATED</Text>
                    <Text style={[Typography.displaySm, { color: Colors.successText }]}>
                      {bulkResult.updated}
                    </Text>
                  </View>
                  <View style={[styles.resultPill, { backgroundColor: '#fffbeb' }]}>
                    <Text style={[Typography.eyebrow, { color: '#b45309' }]}>SKIPPED</Text>
                    <Text style={[Typography.displaySm, { color: '#b45309' }]}>
                      {bulkResult.skipped.length}
                    </Text>
                  </View>
                </View>

                {bulkResult.skipped.length > 0 && (
                  <ScrollView style={styles.skippedList}>
                    {bulkResult.skipped.map((sk) => (
                      <Text key={sk.twin_id} style={[Typography.caption, styles.skippedRow]}>
                        • {sk.twin_id.slice(0, 8)}… — {sk.reason} (status: {sk.current_status})
                      </Text>
                    ))}
                  </ScrollView>
                )}

                <Button
                  title="Done"
                  variant="primary"
                  size="md"
                  onPress={() => setBulkBatch(null)}
                />
              </View>
            ) : (
              <ScrollView contentContainerStyle={styles.modalBody}>
                <Text style={[Typography.eyebrow, styles.fieldLabel]}>SELECT TRANSITION</Text>
                <View style={styles.choiceRow}>
                  <Pressable
                    onPress={() => {
                      setBulkEventType('QA_PASSED');
                      setBulkNotes('Batch QA verified and cleared');
                    }}
                    style={[
                      styles.choiceChip,
                      bulkEventType === 'QA_PASSED' && styles.choiceChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        bulkEventType === 'QA_PASSED' && styles.choiceTextActive,
                      ]}
                    >
                      Mark QA Passed
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setBulkEventType('DISPATCHED_TO_RETAIL');
                      setBulkNotes('Batch dispatched to authorized retailer');
                    }}
                    style={[
                      styles.choiceChip,
                      bulkEventType === 'DISPATCHED_TO_RETAIL' && styles.choiceChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        bulkEventType === 'DISPATCHED_TO_RETAIL' && styles.choiceTextActive,
                      ]}
                    >
                      Dispatch to Retailer
                    </Text>
                  </Pressable>
                </View>

                {bulkEventType === 'DISPATCHED_TO_RETAIL' && (
                  <View style={styles.retailerSection}>
                    <Text style={[Typography.eyebrow, styles.fieldLabel]}>
                      DESTINATION RETAILER
                    </Text>
                    {retailers.length === 0 ? (
                      <Text style={[Typography.caption, styles.noRetailersText]}>
                        No retailers found.
                      </Text>
                    ) : (
                      retailers.map((ret) => {
                        const selected = selectedRetailerId === ret.user_id;
                        return (
                          <Pressable
                            key={ret.user_id}
                            onPress={() => setSelectedRetailerId(ret.user_id)}
                            style={[
                              styles.retailerRow,
                              selected && styles.retailerRowSelected,
                            ]}
                          >
                            <Ionicons
                              name={selected ? 'radio-button-on' : 'radio-button-off'}
                              size={18}
                              color={selected ? roleTheme.primary : Colors.inkMuted}
                            />
                            <View style={styles.retailerInfo}>
                              <Text style={[Typography.subhead, styles.retailerName]}>
                                {ret.organization_name || ret.email}
                              </Text>
                              <Text style={[Typography.caption, styles.retailerEmail]}>
                                {ret.email}
                              </Text>
                            </View>
                          </Pressable>
                        );
                      })
                    )}
                  </View>
                )}

                <Input
                  label="EVENT NOTES"
                  value={bulkNotes}
                  onChangeText={setBulkNotes}
                  multiline
                  numberOfLines={2}
                />

                <Button
                  title={submittingBulk ? 'Applying...' : 'Apply to Eligible Twins'}
                  variant="primary"
                  size="md"
                  loading={submittingBulk}
                  onPress={handleSubmitBulkEvent}
                  icon={<Ionicons name="checkmark-done" size={18} color="#ffffff" />}
                />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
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
  },
  headerTitleCol: {
    gap: 2,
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
  batchCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  batchTitleCol: {
    flex: 1,
    gap: 2,
  },
  batchNoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  batchNo: {
    color: Colors.ink,
  },
  productName: {
    color: Colors.ink,
    marginTop: 2,
  },
  skuText: {
    color: Colors.roles.MANUFACTURER.text,
    fontSize: 11,
  },
  qtyBadgeCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailCol: {
    flex: 1,
    gap: 2,
  },
  detailLabel: {
    color: Colors.inkSubtle,
    fontSize: 10.5,
  },
  detailVal: {
    color: Colors.ink,
    fontWeight: '500',
  },
  notesText: {
    color: Colors.inkMuted,
    fontStyle: 'italic',
    marginTop: 2,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  bulkActionBtn: {
    marginTop: Spacing.xs,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.lg,
    maxHeight: '85%',
    gap: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  modalTitle: {
    color: Colors.ink,
  },
  modalSub: {
    color: Colors.inkMuted,
  },
  closeBtn: {
    padding: 4,
  },
  modalBody: {
    gap: Spacing.md,
    paddingBottom: Spacing.md,
  },
  fieldLabel: {
    color: Colors.inkSubtle,
    fontSize: 10.5,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  choiceChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    backgroundColor: Colors.canvas,
    alignItems: 'center',
  },
  choiceChipActive: {
    backgroundColor: Colors.roles.MANUFACTURER.primary,
    borderColor: Colors.roles.MANUFACTURER.primary,
  },
  choiceText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.ink,
  },
  choiceTextActive: {
    color: '#ffffff',
  },
  retailerSection: {
    gap: Spacing.xs,
  },
  noRetailersText: {
    color: Colors.inkMuted,
  },
  retailerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    backgroundColor: Colors.canvas,
  },
  retailerRowSelected: {
    borderColor: Colors.roles.MANUFACTURER.primary,
    backgroundColor: Colors.roles.MANUFACTURER.soft,
  },
  retailerInfo: {
    flex: 1,
  },
  retailerName: {
    color: Colors.ink,
  },
  retailerEmail: {
    color: Colors.inkMuted,
  },
  resultBox: {
    gap: Spacing.md,
  },
  resultSummaryRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  resultPill: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radii.md,
    alignItems: 'center',
    gap: 4,
  },
  skippedList: {
    maxHeight: 140,
    backgroundColor: Colors.surface2,
    borderRadius: Radii.md,
    padding: Spacing.sm,
  },
  skippedRow: {
    color: Colors.inkMuted,
    marginBottom: 4,
  },
});
