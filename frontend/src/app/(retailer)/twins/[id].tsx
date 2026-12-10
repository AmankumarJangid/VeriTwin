import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SpecList } from '@/components/ui/SpecList';
import { Timeline } from '@/components/ui/Timeline';
import { retailerApi, RetailerTwinDetailResponse } from '@/api/retailer';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

type InspectionCondition = 'OK' | 'DAMAGED' | 'SUSPICIOUS';

export default function RetailerTwinDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [detail, setDetail] = useState<RetailerTwinDetailResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Receive Modal State
  const [receiveModalVisible, setReceiveModalVisible] = useState<boolean>(false);
  const [receiveNotes, setReceiveNotes] = useState<string>('Package received intact, tamper seal verified');
  const [submittingReceive, setSubmittingReceive] = useState<boolean>(false);

  // Inspect Modal State
  const [inspectModalVisible, setInspectModalVisible] = useState<boolean>(false);
  const [inspectionCondition, setInspectionCondition] = useState<InspectionCondition>('OK');
  const [inspectionNotes, setInspectionNotes] = useState<string>('Physical inspection passed. Serial engraving sharp, seal verified.');
  const [submittingInspect, setSubmittingInspect] = useState<boolean>(false);

  const fetchTwinData = async () => {
    if (!id) return;
    try {
      const res = await retailerApi.getTwin(id);
      setDetail(res);
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err);
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Load Error', msg);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    if (id) {
      retailerApi
        .getTwin(id)
        .then((res) => {
          if (isMounted) {
            setDetail(res);
            setLoading(false);
          }
        })
        .catch((err) => {
          if (isMounted) {
            setLoading(false);
            const msg = getApiErrorMessage(err);
            if (Platform.OS === 'web') {
              window.alert(msg);
            } else {
              Alert.alert('Load Error', msg);
            }
          }
        });
    }
    return () => {
      isMounted = false;
    };
  }, [id]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTwinData();
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(retailer)' as any);
    }
  };

  // Submit Receive
  const handleConfirmReceive = async () => {
    if (!id || !detail) return;
    setSubmittingReceive(true);
    try {
      await retailerApi.createEvent(id, 'RECEIVED_AT_RETAIL', receiveNotes.trim() || undefined);
      setReceiveModalVisible(false);
      const msg = `Unit "${detail.twin.serial_number}" marked as received in store inventory.`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Unit Received', msg);
      }
      fetchTwinData();
    } catch (err) {
      const errMsg = getApiErrorMessage(err);
      if (Platform.OS === 'web') {
        window.alert(errMsg);
      } else {
        Alert.alert('Receive Failed', errMsg);
      }
    } finally {
      setSubmittingReceive(false);
    }
  };

  // Submit Inspection
  const handleConfirmInspect = async () => {
    if (!id || !detail) return;
    setSubmittingInspect(true);
    try {
      await retailerApi.createEvent(id, 'INSPECTED', inspectionNotes.trim() || undefined, {
        condition: inspectionCondition,
      });
      setInspectModalVisible(false);
      const msg = `Inspection (${inspectionCondition}) recorded on "${detail.twin.serial_number}".`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Inspection Logged', msg);
      }
      fetchTwinData();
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

  // Navigate to POS
  const handleNavigateToPos = () => {
    if (!detail) return;
    router.push({
      pathname: '/(retailer)/(tabs)/pos' as any,
      params: {
        twinId: detail.twin.twin_id,
        serial: detail.twin.serial_number,
        mrp: detail.twin.product.mrp.toString(),
        name: detail.twin.product.name,
      },
    });
  };

  const roleTheme = Colors.roles.RETAILER;

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={roleTheme.primary} />
        <Text style={[Typography.caption, styles.loadingText]}>Loading digital twin ledger...</Text>
      </View>
    );
  }

  if (!detail || !detail.twin) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={40} color={Colors.inkMuted} />
        <Text style={[Typography.subhead, styles.errorTitle]}>Twin Not Found</Text>
        <Text style={[Typography.caption, styles.errorSubtitle]}>
          This digital twin does not exist or has not been assigned to your retail branch.
        </Text>
        <Button title="Back to Inventory" variant="secondary" size="md" onPress={handleBack} />
      </View>
    );
  }

  const { twin } = detail;
  const isIncoming = twin.status === 'IN_TRANSIT';
  const isInRetail = twin.status === 'IN_RETAIL';
  const isSold = twin.status === 'SOLD';

  return (
    <View style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={Colors.ink} />
        </TouchableOpacity>
        <View style={styles.headerTitleCol}>
          <Text style={[Typography.eyebrow, styles.headerEyebrow]}>RETAILER TWIN VIEW</Text>
          <Text style={[Typography.subhead, styles.headerSerial]}>{twin.serial_number}</Text>
        </View>
        <StatusBadge status={twin.status} />
      </View>

      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollInner}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Quick Action Bar */}
        <Card style={styles.actionCard} padding="md">
          <View style={styles.actionCardHeader}>
            <Ionicons name="flash-outline" size={18} color={roleTheme.primary} />
            <Text style={[Typography.cardTitle, styles.actionCardTitle]}>Available Store Actions</Text>
          </View>

          <View style={styles.actionButtonsRow}>
            {isIncoming && (
              <Button
                title="Mark Received into Store"
                variant="primary"
                size="md"
                onPress={() => setReceiveModalVisible(true)}
                icon={<Ionicons name="checkmark-done" size={16} color="#ffffff" />}
                style={styles.receiveActionBtn}
              />
            )}

            {isInRetail && (
              <View style={styles.retailActionGroup}>
                <Button
                  title="Log Inspection"
                  variant="secondary"
                  size="md"
                  onPress={() => setInspectModalVisible(true)}
                  icon={<Ionicons name="search-outline" size={16} color={Colors.finOrange} />}
                  style={styles.inspectActionBtn}
                />
                <Button
                  title="Sell Unit at POS"
                  variant="primary"
                  size="md"
                  onPress={handleNavigateToPos}
                  icon={<Ionicons name="cart-outline" size={16} color="#ffffff" />}
                  style={styles.sellActionBtn}
                />
              </View>
            )}

            {isSold && (
              <View style={styles.soldBanner}>
                <Ionicons name="lock-closed" size={16} color={Colors.successText} />
                <Text style={[Typography.caption, styles.soldBannerText]}>
                  Sold to Consumer • Transferred to Verified Vault
                </Text>
              </View>
            )}
          </View>
        </Card>

        {/* Master Product Details Card */}
        <Card style={styles.card} padding="lg">
          <View style={styles.productHeaderRow}>
            <View style={styles.productTitleCol}>
              <Text style={[Typography.displaySm, styles.productName]}>{twin.product.name}</Text>
              <Text style={[Typography.caption, styles.productBrand]}>
                {twin.product.brand} • {twin.product.category}
              </Text>
            </View>
            <Text style={[Typography.displaySm, styles.mrpText]}>
              {formatCurrency(twin.product.mrp)}
            </Text>
          </View>

          <View style={styles.divider} />

          {/* Key Specs */}
          <SpecList
            specs={{
              'SKU Code': twin.product.sku,
              'Retail Status': twin.status,
              'Current Retailer': twin.current_retailer?.organization_name || 'Assigned Branch',
              'Material': twin.product.material || 'Premium Stainless Steel / Ceramic',
              ...(twin.product.specs || {}),
            }}
          />
        </Card>

        {/* Production Batch Details Card */}
        {twin.batch && (
          <Card style={styles.card} padding="md">
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="layers-outline" size={18} color={Colors.ink} />
              <Text style={[Typography.cardTitle, styles.sectionTitle]}>Production Batch Ledger</Text>
            </View>

            <View style={styles.batchSpecsGrid}>
              <View style={styles.batchSpecItem}>
                <Text style={[Typography.eyebrow, styles.batchSpecLabel]}>BATCH NUMBER</Text>
                <Text style={[Typography.subhead, styles.batchSpecValue]}>{twin.batch.batch_no}</Text>
              </View>
              <View style={styles.batchSpecItem}>
                <Text style={[Typography.eyebrow, styles.batchSpecLabel]}>MANUFACTURED DATE</Text>
                <Text style={[Typography.subhead, styles.batchSpecValue]}>
                  {formatDate(twin.batch.manufactured_on)}
                </Text>
              </View>
              <View style={styles.batchSpecItem}>
                <Text style={[Typography.eyebrow, styles.batchSpecLabel]}>FACTORY LOCATION</Text>
                <Text style={[Typography.subhead, styles.batchSpecValue]}>
                  {twin.batch.factory_location || 'Main Assembly Facility'}
                </Text>
              </View>
            </View>
          </Card>
        )}

        {/* Provenance Lifecycle Timeline */}
        <Card style={styles.card} padding="lg">
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="git-commit-outline" size={20} color={roleTheme.primary} />
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>
              Cryptographic Provenance Chain
            </Text>
          </View>
          <Text style={[Typography.caption, styles.timelineSubtitle]}>
            SHA-256 forward-linked cryptographic audit ledger. Tap any hash pill to copy.
          </Text>

          <View style={styles.timelineWrapper}>
            <Timeline events={twin.timeline} />
          </View>
        </Card>
      </ScrollView>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Modal 1: Mark Received (RECEIVED_AT_RETAIL)                   */}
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

            <View style={styles.modalUnitCard}>
              <Text style={[Typography.eyebrow, styles.modalUnitSerial]}>
                {twin.serial_number}
              </Text>
              <Text style={[Typography.subhead, styles.modalUnitName]}>
                {twin.product.name}
              </Text>
            </View>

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
      {/* Modal 2: Log Inspection (INSPECTED)                           */}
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

            <View style={styles.modalUnitCard}>
              <Text style={[Typography.eyebrow, styles.modalUnitSerial]}>
                {twin.serial_number}
              </Text>
              <Text style={[Typography.subhead, styles.modalUnitName]}>
                {twin.product.name}
              </Text>
            </View>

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.md : Spacing.xl + 10,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
    gap: Spacing.sm,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
  },
  headerEyebrow: {
    color: Colors.inkMuted,
    fontSize: 10,
  },
  headerSerial: {
    color: Colors.ink,
    fontFamily: 'JetBrainsMono-Bold',
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: Spacing.md,
    gap: Spacing.md,
    paddingBottom: Spacing.xl * 2,
  },
  actionCard: {
    backgroundColor: Colors.surface,
    borderColor: Colors.roles.RETAILER.primary,
    borderWidth: 1.5,
    gap: Spacing.sm,
  },
  actionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionCardTitle: {
    color: Colors.ink,
  },
  actionButtonsRow: {
    gap: Spacing.xs,
  },
  receiveActionBtn: {
    backgroundColor: Colors.roles.RETAILER.primary,
  },
  retailActionGroup: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  inspectActionBtn: {
    flex: 1,
    borderColor: Colors.hairline,
  },
  sellActionBtn: {
    flex: 1,
    backgroundColor: Colors.semanticSuccess,
  },
  soldBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.successBg,
    borderColor: Colors.successBorder,
    borderWidth: 1,
    padding: Spacing.sm,
    borderRadius: Radii.md,
  },
  soldBannerText: {
    color: Colors.successText,
    fontWeight: '600',
  },
  card: {
    gap: Spacing.sm,
  },
  productHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  productTitleCol: {
    flex: 1,
    gap: 2,
  },
  productName: {
    color: Colors.ink,
  },
  productBrand: {
    color: Colors.inkMuted,
  },
  mrpText: {
    color: Colors.ink,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  batchSpecsGrid: {
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  batchSpecItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineSoft,
  },
  batchSpecLabel: {
    color: Colors.inkMuted,
  },
  batchSpecValue: {
    color: Colors.ink,
    fontSize: 13,
  },
  timelineSubtitle: {
    color: Colors.inkMuted,
    marginTop: 2,
  },
  timelineWrapper: {
    marginTop: Spacing.xs,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    padding: Spacing.lg,
    backgroundColor: Colors.canvas,
  },
  loadingText: {
    color: Colors.inkMuted,
  },
  errorTitle: {
    color: Colors.ink,
  },
  errorSubtitle: {
    color: Colors.inkMuted,
    textAlign: 'center',
    marginBottom: Spacing.md,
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
    gap: 2,
  },
  modalUnitSerial: {
    color: Colors.roles.RETAILER.primary,
  },
  modalUnitName: {
    color: Colors.ink,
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
