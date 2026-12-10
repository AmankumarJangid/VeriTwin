import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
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
import { ErrorState } from '@/components/ui/ErrorState';
import { DevLogsModal } from '@/components/ui/DevLogsModal';
import { retailerApi, RetailerTwinItem } from '@/api/retailer';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

type InventoryTab = 'IN_TRANSIT' | 'IN_RETAIL';
type InspectionCondition = 'OK' | 'DAMAGED' | 'SUSPICIOUS';

export default function RetailerInventoryScreen() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<InventoryTab>('IN_TRANSIT');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [twins, setTwins] = useState<RetailerTwinItem[]>([]);
  const [counts, setCounts] = useState<{ IN_TRANSIT: number; IN_RETAIL: number }>({
    IN_TRANSIT: 0,
    IN_RETAIL: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [logsModalVisible, setLogsModalVisible] = useState<boolean>(false);

  // Receive Modal State
  const [receiveModalVisible, setReceiveModalVisible] = useState<boolean>(false);
  const [selectedTwinForReceive, setSelectedTwinForReceive] = useState<RetailerTwinItem | null>(null);
  const [receiveNotes, setReceiveNotes] = useState<string>('Package intact and sealed');
  const [submittingReceive, setSubmittingReceive] = useState<boolean>(false);

  // Inspection Modal State
  const [inspectModalVisible, setInspectModalVisible] = useState<boolean>(false);
  const [selectedTwinForInspect, setSelectedTwinForInspect] = useState<RetailerTwinItem | null>(null);
  const [inspectionCondition, setInspectionCondition] = useState<InspectionCondition>('OK');
  const [inspectionNotes, setInspectionNotes] = useState<string>('Physical inspection passed. Outer serial and packaging intact.');
  const [submittingInspect, setSubmittingInspect] = useState<boolean>(false);

  const fetchInventory = useCallback(
    async (tab: InventoryTab, query: string = '') => {
      try {
        const data = await retailerApi.getInventory({
          status: tab,
          q: query.trim() || undefined,
        });
        setTwins(data.twins || []);
        if (data.counts) {
          setCounts(data.counts);
        }
        setErrorMessage(null);
      } catch (err) {
        setErrorMessage(getApiErrorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      fetchInventory(activeTab, searchQuery);
    }, [activeTab, searchQuery, fetchInventory])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchInventory(activeTab, searchQuery).finally(() => setRefreshing(false));
  };

  // Open Receive Modal
  const handleOpenReceiveModal = (twin: RetailerTwinItem) => {
    setSelectedTwinForReceive(twin);
    setReceiveNotes('Package received intact, tamper seal verified');
    setReceiveModalVisible(true);
  };

  // Submit Receive Event
  const handleConfirmReceive = async () => {
    if (!selectedTwinForReceive) return;
    setSubmittingReceive(true);
    try {
      await retailerApi.createEvent(
        selectedTwinForReceive.twin_id,
        'RECEIVED_AT_RETAIL',
        receiveNotes.trim() || undefined
      );

      setReceiveModalVisible(false);
      const msg = `Unit "${selectedTwinForReceive.serial_number}" marked as received in store inventory.`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Unit Received', msg);
      }

      // Refresh inventory and switch to in-retail tab so retailer sees their new unit
      fetchInventory(activeTab, searchQuery);
      setActiveTab('IN_RETAIL');
    } catch (err) {
      const errMsg = getApiErrorMessage(err);
      if (Platform.OS === 'web') {
        window.alert(errMsg);
      } else {
        Alert.alert('Action Failed', errMsg);
      }
    } finally {
      setSubmittingReceive(false);
    }
  };

  // Open Inspection Modal
  const handleOpenInspectModal = (twin: RetailerTwinItem) => {
    setSelectedTwinForInspect(twin);
    setInspectionCondition('OK');
    setInspectionNotes('Physical inspection passed. Serial engraving sharp, seal verified.');
    setInspectModalVisible(true);
  };

  // Submit Inspection Event
  const handleConfirmInspect = async () => {
    if (!selectedTwinForInspect) return;
    setSubmittingInspect(true);
    try {
      await retailerApi.createEvent(
        selectedTwinForInspect.twin_id,
        'INSPECTED',
        inspectionNotes.trim() || undefined,
        { condition: inspectionCondition }
      );

      setInspectModalVisible(false);
      const msg = `Inspection (${inspectionCondition}) logged for "${selectedTwinForInspect.serial_number}".`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Inspection Logged', msg);
      }

      fetchInventory(activeTab, searchQuery);
    } catch (err) {
      const errMsg = getApiErrorMessage(err);
      if (Platform.OS === 'web') {
        window.alert(errMsg);
      } else {
        Alert.alert('Inspection Failed', errMsg);
      }
    } finally {
      setSubmittingInspect(false);
    }
  };

  // Navigate to POS with preselected twin
  const handleNavigateToPos = (twin: RetailerTwinItem) => {
    router.push({
      pathname: '/(retailer)/(tabs)/pos' as any,
      params: {
        twinId: twin.twin_id,
        serial: twin.serial_number,
        mrp: twin.product.mrp.toString(),
        name: twin.product.name,
      },
    });
  };

  // Navigate to Retailer Twin Detail
  const handleNavigateToDetail = (twin: RetailerTwinItem) => {
    router.push(`/(retailer)/twins/${twin.twin_id}` as any);
  };

  const roleTheme = Colors.roles.RETAILER;

  const renderTwinItem = ({ item }: { item: RetailerTwinItem }) => {
    const isIncoming = item.status === 'IN_TRANSIT';

    return (
      <Pressable onPress={() => handleNavigateToDetail(item)}>
        <Card style={styles.twinCard} padding="md">
          <View style={styles.cardHeaderRow}>
            <View style={styles.serialBadgeRow}>
              <Text style={[Typography.eyebrow, styles.serialCode]}>{item.serial_number}</Text>
              <Badge
                label={isIncoming ? 'Incoming' : 'In Store'}
                variant={isIncoming ? 'warning' : 'success'}
              />
            </View>
            <Text style={[Typography.cardTitle, styles.priceText]}>
              {formatCurrency(item.product.mrp)}
            </Text>
          </View>

          <View style={styles.productDetailsCol}>
            <Text style={[Typography.subhead, styles.productName]}>{item.product.name}</Text>
            <Text style={[Typography.caption, styles.skuCode]}>SKU: {item.product.sku}</Text>
          </View>

          <View style={styles.dateRow}>
            <Ionicons name="time-outline" size={13} color={Colors.inkSubtle} />
            <Text style={[Typography.caption, styles.dateText]}>
              {isIncoming
                ? `Dispatched: ${formatDate(item.dispatched_at)}`
                : `Received: ${formatDate(item.received_at)}`}
            </Text>
          </View>

          <View style={styles.cardActionDivider} />

          {/* Action Buttons */}
          <View style={styles.cardActionsRow}>
            <Button
              title="View Ledger"
              variant="secondary"
              size="sm"
              onPress={() => handleNavigateToDetail(item)}
              icon={<Ionicons name="document-text-outline" size={14} color={Colors.ink} />}
              style={styles.detailBtn}
            />

            {isIncoming ? (
              <Button
                title="Mark Received"
                variant="primary"
                size="sm"
                onPress={() => handleOpenReceiveModal(item)}
                icon={<Ionicons name="checkmark-done" size={16} color="#ffffff" />}
                style={styles.receiveBtn}
              />
            ) : (
              <View style={styles.inStoreActionGroup}>
                <Button
                  title="Inspect"
                  variant="secondary"
                  size="sm"
                  onPress={() => handleOpenInspectModal(item)}
                  icon={<Ionicons name="search-outline" size={14} color={Colors.finOrange} />}
                  style={styles.inspectBtn}
                />
                <Button
                  title="Sell (POS)"
                  variant="primary"
                  size="sm"
                  onPress={() => handleNavigateToPos(item)}
                  icon={<Ionicons name="cart-outline" size={16} color="#ffffff" />}
                  style={styles.sellBtn}
                />
              </View>
            )}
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
            <Text style={[Typography.displayMd, styles.title]}>Store Inventory</Text>
            <Badge label="RETAILER" role="RETAILER" />
          </View>
          <Text style={[Typography.subhead, styles.subtitle]}>
            {user?.organization_name || 'TimeHouse Retail'}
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

      {/* Search Bar */}
      <View style={styles.searchBarContainer}>
        <View style={styles.searchInputWrapper}>
          <Ionicons name="search-outline" size={18} color={Colors.inkMuted} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by serial number or product..."
            placeholderTextColor={Colors.inkSubtle}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={16} color={Colors.inkMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Segmented Control Bar: Incoming vs In Store */}
      <View style={styles.segmentedContainer}>
        <Pressable
          onPress={() => setActiveTab('IN_TRANSIT')}
          style={[
            styles.segmentButton,
            activeTab === 'IN_TRANSIT' && styles.segmentButtonActive,
          ]}
        >
          <Ionicons
            name="cube-outline"
            size={16}
            color={activeTab === 'IN_TRANSIT' ? roleTheme.primary : Colors.inkMuted}
          />
          <Text
            style={[
              Typography.button,
              styles.segmentText,
              activeTab === 'IN_TRANSIT' && { color: roleTheme.primary },
            ]}
          >
            Incoming
          </Text>
          <View
            style={[
              styles.countPill,
              activeTab === 'IN_TRANSIT' && { backgroundColor: roleTheme.soft },
            ]}
          >
            <Text
              style={[
                Typography.caption,
                styles.countPillText,
                activeTab === 'IN_TRANSIT' && { color: roleTheme.text },
              ]}
            >
              {counts.IN_TRANSIT}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('IN_RETAIL')}
          style={[
            styles.segmentButton,
            activeTab === 'IN_RETAIL' && styles.segmentButtonActive,
          ]}
        >
          <Ionicons
            name="storefront-outline"
            size={16}
            color={activeTab === 'IN_RETAIL' ? roleTheme.primary : Colors.inkMuted}
          />
          <Text
            style={[
              Typography.button,
              styles.segmentText,
              activeTab === 'IN_RETAIL' && { color: roleTheme.primary },
            ]}
          >
            In Store
          </Text>
          <View
            style={[
              styles.countPill,
              activeTab === 'IN_RETAIL' && { backgroundColor: roleTheme.soft },
            ]}
          >
            <Text
              style={[
                Typography.caption,
                styles.countPillText,
                activeTab === 'IN_RETAIL' && { color: roleTheme.text },
              ]}
            >
              {counts.IN_RETAIL}
            </Text>
          </View>
        </Pressable>
      </View>

      {/* Inventory List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={roleTheme.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>Loading store inventory...</Text>
        </View>
      ) : errorMessage ? (
        <ErrorState
          title="Unable to Load Inventory"
          message={errorMessage}
          accentColor={roleTheme.primary}
          onRetry={() => {
            setLoading(true);
            fetchInventory(activeTab, searchQuery);
          }}
        />
      ) : (
        <FlatList
          data={twins}
          keyExtractor={(item) => item.twin_id}
          renderItem={renderTwinItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon={activeTab === 'IN_TRANSIT' ? 'cube-outline' : 'storefront-outline'}
              title={
                searchQuery
                  ? 'No Matches Found'
                  : activeTab === 'IN_TRANSIT'
                  ? 'No Incoming Dispatches'
                  : 'Store Inventory Empty'
              }
              description={
                searchQuery
                  ? `No digital twins found matching "${searchQuery}". Try a different serial code.`
                  : activeTab === 'IN_TRANSIT'
                  ? 'No batches are currently in transit from manufacturers.'
                  : 'Units marked as received will appear here and become eligible for Point of Sale.'
              }
            />
          }
        />
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Action Modal 1: Mark Received (RECEIVED_AT_RETAIL)           */}
      {/* ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={receiveModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReceiveModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheetContainer}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleCol}>
                <Text style={[Typography.headline, styles.sheetTitle]}>Confirm Unit Intake</Text>
                <Text style={[Typography.caption, styles.sheetSubtitle]}>
                  Verify shipment package and mark unit into store inventory
                </Text>
              </View>
              <TouchableOpacity onPress={() => setReceiveModalVisible(false)} style={styles.sheetCloseBtn}>
                <Ionicons name="close" size={20} color={Colors.ink} />
              </TouchableOpacity>
            </View>

            {selectedTwinForReceive && (
              <View style={styles.modalUnitCard}>
                <View style={styles.modalUnitRow}>
                  <Text style={[Typography.eyebrow, styles.modalUnitSerial]}>
                    {selectedTwinForReceive.serial_number}
                  </Text>
                  <Text style={[Typography.cardTitle, styles.modalUnitPrice]}>
                    {formatCurrency(selectedTwinForReceive.product.mrp)}
                  </Text>
                </View>
                <Text style={[Typography.subhead, styles.modalUnitName]}>
                  {selectedTwinForReceive.product.name}
                </Text>
                <Text style={[Typography.caption, styles.modalUnitSku]}>
                  SKU: {selectedTwinForReceive.product.sku}
                </Text>
              </View>
            )}

            <View style={styles.sheetFormGroup}>
              <Text style={[Typography.eyebrow, styles.sheetFormLabel]}>RECEIPT & PACKAGING NOTES</Text>
              <TextInput
                style={styles.sheetTextInput}
                placeholder="Notes on packaging condition, box integrity..."
                placeholderTextColor={Colors.inkSubtle}
                value={receiveNotes}
                onChangeText={setReceiveNotes}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.sheetActionsRow}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setReceiveModalVisible(false)}
                style={styles.sheetCancelBtn}
              />
              <Button
                title="Confirm Receipt"
                variant="primary"
                size="md"
                loading={submittingReceive}
                onPress={handleConfirmReceive}
                icon={<Ionicons name="checkmark-done" size={16} color="#ffffff" />}
                style={styles.sheetSubmitBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Action Modal 2: Log Inspection (INSPECTED)                   */}
      {/* ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={inspectModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInspectModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheetContainer}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleCol}>
                <Text style={[Typography.headline, styles.sheetTitle]}>Store Quality Inspection</Text>
                <Text style={[Typography.caption, styles.sheetSubtitle]}>
                  Record physical examination of unit before client handover
                </Text>
              </View>
              <TouchableOpacity onPress={() => setInspectModalVisible(false)} style={styles.sheetCloseBtn}>
                <Ionicons name="close" size={20} color={Colors.ink} />
              </TouchableOpacity>
            </View>

            {selectedTwinForInspect && (
              <View style={styles.modalUnitCard}>
                <View style={styles.modalUnitRow}>
                  <Text style={[Typography.eyebrow, styles.modalUnitSerial]}>
                    {selectedTwinForInspect.serial_number}
                  </Text>
                  <Badge label="IN STORE" variant="success" />
                </View>
                <Text style={[Typography.subhead, styles.modalUnitName]}>
                  {selectedTwinForInspect.product.name}
                </Text>
              </View>
            )}

            {/* Condition Selector */}
            <View style={styles.sheetFormGroup}>
              <Text style={[Typography.eyebrow, styles.sheetFormLabel]}>PHYSICAL CONDITION VERDICT</Text>
              <View style={styles.conditionPillsRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setInspectionCondition('OK')}
                  style={[
                    styles.conditionPill,
                    inspectionCondition === 'OK' && styles.conditionPillOkActive,
                  ]}
                >
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={inspectionCondition === 'OK' ? '#16a34a' : Colors.inkMuted}
                  />
                  <Text
                    style={[
                      styles.conditionPillText,
                      inspectionCondition === 'OK' && styles.conditionPillTextOkActive,
                    ]}
                  >
                    OK (Genuine)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setInspectionCondition('DAMAGED')}
                  style={[
                    styles.conditionPill,
                    inspectionCondition === 'DAMAGED' && styles.conditionPillDamagedActive,
                  ]}
                >
                  <Ionicons
                    name="alert-circle"
                    size={16}
                    color={inspectionCondition === 'DAMAGED' ? '#dc2626' : Colors.inkMuted}
                  />
                  <Text
                    style={[
                      styles.conditionPillText,
                      inspectionCondition === 'DAMAGED' && styles.conditionPillTextDamagedActive,
                    ]}
                  >
                    DAMAGED
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setInspectionCondition('SUSPICIOUS')}
                  style={[
                    styles.conditionPill,
                    inspectionCondition === 'SUSPICIOUS' && styles.conditionPillSuspiciousActive,
                  ]}
                >
                  <Ionicons
                    name="shield-outline"
                    size={16}
                    color={inspectionCondition === 'SUSPICIOUS' ? '#d97706' : Colors.inkMuted}
                  />
                  <Text
                    style={[
                      styles.conditionPillText,
                      inspectionCondition === 'SUSPICIOUS' && styles.conditionPillTextSuspiciousActive,
                    ]}
                  >
                    SUSPICIOUS
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.sheetFormGroup}>
              <Text style={[Typography.eyebrow, styles.sheetFormLabel]}>INSPECTION REPORT & OBSERVATIONS</Text>
              <TextInput
                style={styles.sheetTextInput}
                placeholder="Notes on laser serial marks, bezel, movement, crystal..."
                placeholderTextColor={Colors.inkSubtle}
                value={inspectionNotes}
                onChangeText={setInspectionNotes}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.sheetActionsRow}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setInspectModalVisible(false)}
                style={styles.sheetCancelBtn}
              />
              <Button
                title="Record Inspection"
                variant="primary"
                size="md"
                loading={submittingInspect}
                onPress={handleConfirmInspect}
                icon={<Ionicons name="shield-checkmark" size={16} color="#ffffff" />}
                style={styles.sheetSubmitBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* In-app Dev Logs Modal */}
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
  searchBarContainer: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.sm,
    height: 42,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.ink,
    paddingVertical: 6,
  },
  clearBtn: {
    padding: 4,
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.surface2,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
    padding: 4,
    borderRadius: Radii.md,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: Radii.sm,
    gap: 6,
  },
  segmentButtonActive: {
    backgroundColor: Colors.surface,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
      },
    }),
  },
  segmentText: {
    color: Colors.inkMuted,
    fontSize: 13,
  },
  countPill: {
    backgroundColor: Colors.surface,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: Radii.pill,
  },
  countPillText: {
    color: Colors.inkMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.sm,
  },
  twinCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serialBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  serialCode: {
    color: Colors.roles.RETAILER.primary,
  },
  priceText: {
    color: Colors.ink,
  },
  productDetailsCol: {
    marginTop: 2,
    gap: 1,
  },
  productName: {
    color: Colors.ink,
  },
  skuCode: {
    color: Colors.inkMuted,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dateText: {
    color: Colors.inkSubtle,
    fontSize: 11,
  },
  cardActionDivider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  cardActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailBtn: {
    borderColor: Colors.hairline,
  },
  inStoreActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  inspectBtn: {
    borderColor: Colors.hairline,
  },
  receiveBtn: {
    backgroundColor: Colors.roles.RETAILER.primary,
  },
  sellBtn: {
    backgroundColor: Colors.semanticSuccess,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  loadingText: {
    color: Colors.inkMuted,
  },
  // Modal Sheet Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  sheetHeaderTitleCol: {
    flex: 1,
    gap: 2,
  },
  sheetTitle: {
    color: Colors.ink,
  },
  sheetSubtitle: {
    color: Colors.inkMuted,
  },
  sheetCloseBtn: {
    padding: 4,
  },
  modalUnitCard: {
    backgroundColor: Colors.surface2,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    gap: 3,
  },
  modalUnitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalUnitSerial: {
    color: Colors.roles.RETAILER.primary,
  },
  modalUnitPrice: {
    color: Colors.ink,
  },
  modalUnitName: {
    color: Colors.ink,
  },
  modalUnitSku: {
    color: Colors.inkMuted,
  },
  sheetFormGroup: {
    gap: 6,
  },
  sheetFormLabel: {
    color: Colors.inkMuted,
    letterSpacing: 0.5,
  },
  sheetTextInput: {
    backgroundColor: Colors.canvas,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    fontSize: 14,
    color: Colors.ink,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  conditionPillsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  conditionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    backgroundColor: Colors.canvas,
  },
  conditionPillOkActive: {
    backgroundColor: '#f0fdf4',
    borderColor: '#86efac',
  },
  conditionPillDamagedActive: {
    backgroundColor: '#fef2f2',
    borderColor: '#fca5a5',
  },
  conditionPillSuspiciousActive: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  conditionPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  conditionPillTextOkActive: {
    color: '#16a34a',
  },
  conditionPillTextDamagedActive: {
    color: '#dc2626',
  },
  conditionPillTextSuspiciousActive: {
    color: '#d97706',
  },
  sheetActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  sheetCancelBtn: {
    flex: 1,
  },
  sheetSubmitBtn: {
    flex: 2,
    backgroundColor: Colors.roles.RETAILER.primary,
  },
});
