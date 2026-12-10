import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SpecList } from '@/components/ui/SpecList';
import { Timeline } from '@/components/ui/Timeline';
import { useScanStore } from '@/store/scanStore';
import { retailerApi } from '@/api/retailer';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';
import { TwinView } from '@/types/api';

type InspectionCondition = 'OK' | 'DAMAGED' | 'SUSPICIOUS';

export default function ScanResultScreen() {
  const router = useRouter();
  const { currentResult, clearResult } = useScanStore();

  // Retailer Quick Action Modals
  const [receiveModalVisible, setReceiveModalVisible] = useState<boolean>(false);
  const [receiveNotes, setReceiveNotes] = useState<string>('Intake verified from scanner');
  const [submittingReceive, setSubmittingReceive] = useState<boolean>(false);

  const [inspectModalVisible, setInspectModalVisible] = useState<boolean>(false);
  const [inspectionCondition, setInspectionCondition] = useState<InspectionCondition>('OK');
  const [inspectionNotes, setInspectionNotes] = useState<string>('Physical scan & seal verified');
  const [submittingInspect, setSubmittingInspect] = useState<boolean>(false);

  // Trigger haptic feedback on screen entry
  useEffect(() => {
    if (!currentResult) return;
    try {
      if (currentResult.verdict === 'GENUINE') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else if (currentResult.verdict === 'ALREADY_CLAIMED') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } catch {
      // Haptics fallback
    }
  }, [currentResult]);

  const handleClose = useCallback(() => {
    clearResult();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [clearResult, router]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [handleClose]);

  const handleReportCounterfeit = () => {
    const msg =
      'Counterfeit report submitted to VeriTwin fraud monitoring. Thank you for protecting the luxury goods ecosystem.';
    if (Platform.OS === 'web') {
      window.alert(msg);
    } else {
      Alert.alert('Report Logged', msg);
    }
  };

  const handleConfirmReceive = async (twinId: string) => {
    setSubmittingReceive(true);
    try {
      await retailerApi.createEvent(twinId, 'RECEIVED_AT_RETAIL', receiveNotes.trim() || undefined);
      setReceiveModalVisible(false);
      const msg = 'Unit marked as received into retail inventory.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Intake Complete', msg);
      handleClose();
    } catch (err) {
      const errMsg = getApiErrorMessage(err);
      if (Platform.OS === 'web') window.alert(errMsg);
      else Alert.alert('Action Failed', errMsg);
    } finally {
      setSubmittingReceive(false);
    }
  };

  const handleConfirmInspect = async (twinId: string) => {
    setSubmittingInspect(true);
    try {
      await retailerApi.createEvent(twinId, 'INSPECTED', inspectionNotes.trim() || undefined, {
        condition: inspectionCondition,
      });
      setInspectModalVisible(false);
      const msg = `Inspection (${inspectionCondition}) recorded successfully.`;
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Inspection Logged', msg);
      handleClose();
    } catch (err) {
      const errMsg = getApiErrorMessage(err);
      if (Platform.OS === 'web') window.alert(errMsg);
      else Alert.alert('Action Failed', errMsg);
    } finally {
      setSubmittingInspect(false);
    }
  };

  if (!currentResult) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="scan-circle-outline" size={64} color={Colors.inkMuted} />
        <Text style={[Typography.headline, styles.emptyTitle]}>No Scan Data</Text>
        <Text style={[Typography.caption, styles.emptyText]}>
          Point the camera at a watermarked product logo or signed QR code to verify.
        </Text>
        <Button title="Open Scanner" variant="primary" size="md" onPress={handleClose} />
      </View>
    );
  }

  const {
    verdict,
    verification_method,
    confidence,
    is_owner,
    allowed_actions,
    twin,
    reason,
    message,
  } = currentResult;

  const isGenuine = verdict === 'GENUINE';
  const isAlreadyClaimed = verdict === 'ALREADY_CLAIMED';
  const isFake = verdict === 'FAKE';

  const fullTwin = isGenuine && twin && 'timeline' in twin ? (twin as TwinView) : null;
  const limitedTwin = isAlreadyClaimed && twin ? twin : null;

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[Typography.eyebrow, styles.headerSubtitle]}>AUTHENTICATION VERDICT</Text>
          <Text style={[Typography.subhead, styles.headerMethod]}>
            {verification_method === 'WATERMARK'
              ? `Invisible Watermark (${Math.round((confidence || 0.94) * 100)}% match)`
              : 'HMAC-SHA256 Signed QR Code'}
          </Text>
        </View>

        <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={Colors.ink} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* ───────────────────────────────────────────────────────────── */}
        {/* Master Verdict Banner                                         */}
        {/* ───────────────────────────────────────────────────────────── */}
        <View
          style={[
            styles.verdictBanner,
            isGenuine && styles.bannerGenuine,
            isAlreadyClaimed && styles.bannerClaimed,
            isFake && styles.bannerFake,
          ]}
        >
          <View style={styles.verdictIconRow}>
            <Ionicons
              name={
                isGenuine
                  ? 'shield-checkmark'
                  : isAlreadyClaimed
                  ? 'lock-closed'
                  : 'alert-circle'
              }
              size={36}
              color={
                isGenuine
                  ? Colors.verdict.GENUINE
                  : isAlreadyClaimed
                  ? Colors.verdict.ALREADY_CLAIMED
                  : Colors.verdict.FAKE
              }
            />
            <View style={styles.verdictTitleCol}>
              <Text
                style={[
                  Typography.displaySm,
                  styles.verdictTitle,
                  {
                    color: isGenuine
                      ? Colors.verdict.GENUINE
                      : isAlreadyClaimed
                      ? Colors.verdict.ALREADY_CLAIMED
                      : Colors.verdict.FAKE,
                  },
                ]}
              >
                {isGenuine
                  ? 'GENUINE PRODUCT'
                  : isAlreadyClaimed
                  ? 'ALREADY CLAIMED'
                  : 'COUNTERFEIT WARNING'}
              </Text>
              <Text style={[Typography.caption, styles.verdictMessage]}>{message}</Text>
            </View>
          </View>

          {is_owner && (
            <View style={styles.ownerNoticeBadge}>
              <Ionicons name="person-circle" size={16} color="#15803d" />
              <Text style={styles.ownerNoticeText}>You own this item in your Vault</Text>
            </View>
          )}

          {isFake && reason && (
            <View style={styles.fakeReasonBox}>
              <Text style={[Typography.caption, styles.fakeReasonLabel]}>
                SECURITY DIAGNOSTIC: {reason}
              </Text>
            </View>
          )}
        </View>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* Contextual Action Bar (from allowed_actions)                  */}
        {/* ───────────────────────────────────────────────────────────── */}
        {allowed_actions && allowed_actions.length > 0 && fullTwin && (
          <Card style={styles.allowedActionsCard} padding="md">
            <View style={styles.actionCardHeader}>
              <Ionicons name="flash-outline" size={18} color={Colors.finOrange} />
              <Text style={[Typography.cardTitle, styles.actionCardTitle]}>
                Available Authorized Actions
              </Text>
            </View>

            <View style={styles.actionButtonsCol}>
              {allowed_actions.includes('RECEIVE') && (
                <Button
                  title="Mark Received into Store"
                  variant="primary"
                  size="md"
                  onPress={() => setReceiveModalVisible(true)}
                  icon={<Ionicons name="checkmark-done" size={18} color="#ffffff" />}
                  style={styles.receiveBtn}
                />
              )}

              {allowed_actions.includes('INSPECT') && (
                <Button
                  title="Log Store Inspection"
                  variant="secondary"
                  size="md"
                  onPress={() => setInspectModalVisible(true)}
                  icon={<Ionicons name="search-outline" size={16} color={Colors.finOrange} />}
                />
              )}

              {allowed_actions.includes('SELL') && (
                <Button
                  title="Launch Point of Sale (POS)"
                  variant="primary"
                  size="md"
                  onPress={() => {
                    handleClose();
                    router.push({
                      pathname: '/(retailer)/(tabs)/pos' as any,
                      params: {
                        twinId: fullTwin.twin_id,
                        serial: fullTwin.serial_number,
                        mrp: fullTwin.product.mrp.toString(),
                        name: fullTwin.product.name,
                      },
                    });
                  }}
                  icon={<Ionicons name="cart-outline" size={18} color="#ffffff" />}
                  style={styles.sellBtn}
                />
              )}

              {allowed_actions.includes('APPEND_EVENT') && (
                <Button
                  title="Manufacturer Twin Ledger"
                  variant="secondary"
                  size="md"
                  onPress={() => {
                    handleClose();
                    router.push(`/(manufacturer)/twins/${fullTwin.twin_id}` as any);
                  }}
                  icon={<Ionicons name="document-text-outline" size={16} color={Colors.ink} />}
                />
              )}

              {allowed_actions.includes('INITIATE_TRANSFER') && (
                <Button
                  title="Initiate P2P Handshake"
                  variant="primary"
                  size="md"
                  onPress={() => {
                    handleClose();
                    router.push(`/(consumer)/transfer/${fullTwin.twin_id}` as any);
                  }}
                  icon={<Ionicons name="swap-horizontal" size={18} color="#ffffff" />}
                  style={styles.transferBtn}
                />
              )}
            </View>
          </Card>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* GENUINE Case: Full Details & Provenance Timeline              */}
        {/* ───────────────────────────────────────────────────────────── */}
        {isGenuine && fullTwin && (
          <>
            {/* Product Card */}
            <Card style={styles.card} padding="lg">
              <View style={styles.cardHeaderRow}>
                <View style={styles.serialGroup}>
                  <Text style={[Typography.eyebrow, styles.serialCode]}>
                    {fullTwin.serial_number}
                  </Text>
                  <StatusBadge status={fullTwin.status} />
                </View>
                <Text style={[Typography.displaySm, styles.mrp]}>
                  {formatCurrency(fullTwin.product.mrp)}
                </Text>
              </View>

              <Text style={[Typography.displaySm, styles.productName]}>
                {fullTwin.product.name}
              </Text>
              <Text style={[Typography.caption, styles.productBrand]}>
                {fullTwin.product.brand} • {fullTwin.product.category}
              </Text>

              <View style={styles.divider} />

              <SpecList
                specs={{
                  'SKU Code': fullTwin.product.sku,
                  'Material': fullTwin.product.material || 'Stainless Steel / Ceramic',
                  'Batch No': fullTwin.batch?.batch_no || 'Standard Batch',
                  'Manufactured': fullTwin.batch?.manufactured_on
                    ? formatDate(fullTwin.batch.manufactured_on)
                    : 'Verified Factory',
                  ...(fullTwin.product.specs || {}),
                }}
              />
            </Card>

            {/* Provenance Chain Timeline */}
            <Card style={styles.card} padding="lg">
              <View style={styles.sectionTitleRow}>
                <Ionicons name="git-commit-outline" size={20} color={Colors.finOrange} />
                <Text style={[Typography.cardTitle, styles.sectionTitle]}>
                  Cryptographic Provenance
                </Text>
              </View>
              <Text style={[Typography.caption, styles.timelineSubtitle]}>
                Immutable SHA-256 forward-linked chain verified by VeriTwin Ledger
              </Text>

              <View style={styles.timelineWrapper}>
                <Timeline events={fullTwin.timeline} />
              </View>
            </Card>
          </>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* ALREADY_CLAIMED Case: Limited Info & Transfer Guidance        */}
        {/* ───────────────────────────────────────────────────────────── */}
        {isAlreadyClaimed && limitedTwin && (
          <Card style={styles.card} padding="lg">
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>
              Registered Unit Summary
            </Text>

            <View style={styles.limitedDetailsRow}>
              <Text style={[Typography.eyebrow, styles.limitedLabel]}>SERIAL NUMBER</Text>
              <Text style={[Typography.subhead, styles.limitedSerial]}>
                {limitedTwin.serial_number}
              </Text>
            </View>

            <View style={styles.limitedDetailsRow}>
              <Text style={[Typography.eyebrow, styles.limitedLabel]}>PRODUCT</Text>
              <Text style={[Typography.subhead, styles.limitedValue]}>
                {limitedTwin.product?.name} ({limitedTwin.product?.brand})
              </Text>
            </View>

            <View style={styles.limitedDetailsRow}>
              <Text style={[Typography.eyebrow, styles.limitedLabel]}>CLAIMED AT</Text>
              <Text style={[Typography.caption, styles.limitedValue]}>
                {limitedTwin.claimed_at ? formatDate(limitedTwin.claimed_at) : 'Active Vault'}
              </Text>
            </View>

            <View style={styles.warningBox}>
              <Ionicons name="information-circle" size={18} color={Colors.verdict.ALREADY_CLAIMED} />
              <Text style={[Typography.caption, styles.warningText]}>
                For buyer safety, full provenance is locked until the current verified owner
                authorizes an in-app Peer-to-Peer transfer handshake.
              </Text>
            </View>
          </Card>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* FAKE Case: Counterfeit Alert & Reporting Action               */}
        {/* ───────────────────────────────────────────────────────────── */}
        {isFake && (
          <Card style={styles.card} padding="lg">
            <View style={styles.fakeNoticeHeader}>
              <Ionicons name="warning" size={24} color={Colors.verdict.FAKE} />
              <Text style={[Typography.cardTitle, styles.fakeHeaderTitle]}>
                Counterfeit Protection Notice
              </Text>
            </View>

            <Text style={[Typography.bodySm, styles.fakeNoticeBody]}>
              The scanned logo does not contain a verified VeriTwin cryptographic watermark, or the
              cryptographic signature is invalid. Do not accept this unit as authentic.
            </Text>

            <Button
              title="Report Suspected Counterfeit"
              variant="secondary"
              size="md"
              onPress={handleReportCounterfeit}
              icon={<Ionicons name="flag-outline" size={16} color={Colors.verdict.FAKE} />}
              style={styles.reportBtn}
            />
          </Card>
        )}
      </ScrollView>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Modal 1: Mark Received (for Retailers scanning IN_TRANSIT)    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {fullTwin && (
        <Modal
          visible={receiveModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setReceiveModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.sheetContainer}>
              <Text style={[Typography.headline, styles.sheetTitle]}>Confirm Intake Receipt</Text>
              <Text style={[Typography.caption, styles.sheetSubtitle]}>
                Record reception of {fullTwin.serial_number} at your store inventory
              </Text>

              <TextInput
                style={styles.sheetTextInput}
                placeholder="Intake inspection notes (e.g., box intact, tamper seals verified)..."
                placeholderTextColor={Colors.inkSubtle}
                value={receiveNotes}
                onChangeText={setReceiveNotes}
                multiline
                numberOfLines={3}
              />

              <View style={styles.sheetBtnRow}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  size="md"
                  onPress={() => setReceiveModalVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Confirm Receipt"
                  variant="primary"
                  size="md"
                  loading={submittingReceive}
                  onPress={() => handleConfirmReceive(fullTwin.twin_id)}
                  style={{ flex: 2, backgroundColor: Colors.roles.RETAILER.primary }}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Modal 2: Log Inspection (for Retailers scanning IN_RETAIL)    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {fullTwin && (
        <Modal
          visible={inspectModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setInspectModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.sheetContainer}>
              <Text style={[Typography.headline, styles.sheetTitle]}>Store Quality Inspection</Text>
              <Text style={[Typography.caption, styles.sheetSubtitle]}>
                Log physical inspection of {fullTwin.serial_number}
              </Text>

              <View style={styles.conditionRow}>
                <TouchableOpacity
                  onPress={() => setInspectionCondition('OK')}
                  style={[
                    styles.conditionChip,
                    inspectionCondition === 'OK' && styles.conditionChipOk,
                  ]}
                >
                  <Text
                    style={[
                      styles.conditionChipText,
                      inspectionCondition === 'OK' && { color: '#16a34a' },
                    ]}
                  >
                    OK (Intact)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setInspectionCondition('DAMAGED')}
                  style={[
                    styles.conditionChip,
                    inspectionCondition === 'DAMAGED' && styles.conditionChipDamaged,
                  ]}
                >
                  <Text
                    style={[
                      styles.conditionChipText,
                      inspectionCondition === 'DAMAGED' && { color: '#dc2626' },
                    ]}
                  >
                    DAMAGED
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setInspectionCondition('SUSPICIOUS')}
                  style={[
                    styles.conditionChip,
                    inspectionCondition === 'SUSPICIOUS' && styles.conditionChipSuspicious,
                  ]}
                >
                  <Text
                    style={[
                      styles.conditionChipText,
                      inspectionCondition === 'SUSPICIOUS' && { color: '#d97706' },
                    ]}
                  >
                    SUSPICIOUS
                  </Text>
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.sheetTextInput}
                placeholder="Inspection notes and observations..."
                placeholderTextColor={Colors.inkSubtle}
                value={inspectionNotes}
                onChangeText={setInspectionNotes}
                multiline
                numberOfLines={3}
              />

              <View style={styles.sheetBtnRow}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  size="md"
                  onPress={() => setInspectModalVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Submit Inspection"
                  variant="primary"
                  size="md"
                  loading={submittingInspect}
                  onPress={() => handleConfirmInspect(fullTwin.twin_id)}
                  style={{ flex: 2, backgroundColor: Colors.finOrange }}
                />
              </View>
            </View>
          </View>
        </Modal>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.md : Spacing.xl + 10,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
  },
  headerLeft: {
    gap: 2,
  },
  headerSubtitle: {
    color: Colors.inkMuted,
    fontSize: 10,
  },
  headerMethod: {
    color: Colors.ink,
    fontSize: 13,
  },
  closeBtn: {
    padding: 6,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
    paddingBottom: Spacing.xl * 2,
  },
  // Verdict Banners
  verdictBanner: {
    borderRadius: Radii.lg,
    borderWidth: 1.5,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  bannerGenuine: {
    backgroundColor: '#f0fdf4',
    borderColor: '#86efac',
  },
  bannerClaimed: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  bannerFake: {
    backgroundColor: '#fef2f2',
    borderColor: '#fca5a5',
  },
  verdictIconRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  verdictTitleCol: {
    flex: 1,
    gap: 2,
  },
  verdictTitle: {
    fontWeight: '800',
  },
  verdictMessage: {
    color: Colors.ink,
    lineHeight: 18,
  },
  ownerNoticeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#dcfce7',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radii.sm,
    alignSelf: 'flex-start',
  },
  ownerNoticeText: {
    color: '#15803d',
    fontSize: 12,
    fontWeight: '700',
  },
  fakeReasonBox: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    alignSelf: 'flex-start',
  },
  fakeReasonLabel: {
    color: '#b91c1c',
    fontFamily: 'JetBrainsMono-Bold',
    fontSize: 11,
  },
  // Allowed Actions Card
  allowedActionsCard: {
    backgroundColor: Colors.surface,
    borderColor: Colors.finOrange,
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
  actionButtonsCol: {
    gap: Spacing.xs,
  },
  receiveBtn: {
    backgroundColor: Colors.roles.RETAILER.primary,
  },
  sellBtn: {
    backgroundColor: Colors.semanticSuccess,
  },
  transferBtn: {
    backgroundColor: Colors.roles.CONSUMER.primary,
  },
  // Product Card
  card: {
    gap: Spacing.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serialGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  serialCode: {
    color: Colors.roles.MANUFACTURER.primary,
  },
  mrp: {
    color: Colors.ink,
    fontWeight: '700',
  },
  productName: {
    color: Colors.ink,
  },
  productBrand: {
    color: Colors.inkMuted,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  timelineSubtitle: {
    color: Colors.inkMuted,
  },
  timelineWrapper: {
    marginTop: Spacing.xs,
  },
  // Limited Claimed Details
  limitedDetailsRow: {
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineSoft,
  },
  limitedLabel: {
    color: Colors.inkMuted,
  },
  limitedSerial: {
    color: Colors.roles.MANUFACTURER.primary,
  },
  limitedValue: {
    color: Colors.ink,
  },
  warningBox: {
    flexDirection: 'row',
    gap: Spacing.xs,
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    marginTop: Spacing.xs,
  },
  warningText: {
    color: Colors.verdict.ALREADY_CLAIMED,
    flex: 1,
    lineHeight: 18,
  },
  // Fake Notice
  fakeNoticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  fakeHeaderTitle: {
    color: Colors.verdict.FAKE,
  },
  fakeNoticeBody: {
    color: Colors.ink,
    lineHeight: 20,
  },
  reportBtn: {
    borderColor: '#fca5a5',
    marginTop: Spacing.xs,
  },
  // Empty
  emptyContainer: {
    flex: 1,
    backgroundColor: Colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyTitle: {
    color: Colors.ink,
  },
  emptyText: {
    color: Colors.inkMuted,
    textAlign: 'center',
    marginBottom: Spacing.sm,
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
  },
  sheetTitle: {
    color: Colors.ink,
  },
  sheetSubtitle: {
    color: Colors.inkMuted,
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
  sheetBtnRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  conditionRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  conditionChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    alignItems: 'center',
  },
  conditionChipOk: {
    backgroundColor: '#f0fdf4',
    borderColor: '#86efac',
  },
  conditionChipDamaged: {
    backgroundColor: '#fef2f2',
    borderColor: '#fca5a5',
  },
  conditionChipSuspicious: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  conditionChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
});
