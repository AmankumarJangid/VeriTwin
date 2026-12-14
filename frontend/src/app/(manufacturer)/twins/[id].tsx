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
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SpecList } from '@/components/ui/SpecList';
import { Timeline } from '@/components/ui/Timeline';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { manufacturerApi } from '@/api/manufacturer';
import {
  IntegrityCheckResult,
  LifecycleEventType,
  RetailerListItem,
  TwinDetailData,
} from '@/types/api';
import { saveAssetToGallery, shareAsset } from '@/utils/assets';
import { formatCurrency, formatDate } from '@/utils/format';
import { runCascadeDeleteWithPrompt, showNotice } from '@/utils/confirm';

export default function ManufacturerTwinDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [data, setData] = useState<TwinDetailData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeAssetTab, setActiveAssetTab] = useState<'watermark' | 'qr'>('watermark');
  const [previewModalVisible, setPreviewModalVisible] = useState<boolean>(false);

  // Integrity Check State
  const [checkingIntegrity, setCheckingIntegrity] = useState<boolean>(false);
  const [integrityResult, setIntegrityResult] = useState<IntegrityCheckResult | null>(null);

  // Append Event Modal State
  const [eventModalVisible, setEventModalVisible] = useState<boolean>(false);
  const [selectedEventType, setSelectedEventType] = useState<LifecycleEventType>('QA_PASSED');
  const [eventNotes, setEventNotes] = useState<string>('');
  const [trackingNo, setTrackingNo] = useState<string>('');
  const [retailers, setRetailers] = useState<RetailerListItem[]>([]);
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>('');
  const [submittingEvent, setSubmittingEvent] = useState<boolean>(false);
  const [deletingTwin, setDeletingTwin] = useState<boolean>(false);

  const fetchTwinData = async () => {
    if (!id) return;
    try {
      const res = await manufacturerApi.getTwin(id);
      setData(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not fetch twin details';
      Alert.alert('Load Error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    if (id) {
      manufacturerApi
        .getTwin(id)
        .then((res) => {
          if (isMounted) {
            setData(res);
            setLoading(false);
          }
        })
        .catch((err: unknown) => {
          if (isMounted) {
            setLoading(false);
            const msg = err instanceof Error ? err.message : 'Could not fetch twin details';
            Alert.alert('Load Error', msg);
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

  // Run SHA-256 hash chain verification
  const handleVerifyIntegrity = async () => {
    if (!id) return;
    setCheckingIntegrity(true);
    try {
      const res = await manufacturerApi.checkTwinIntegrity(id);
      setIntegrityResult(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Integrity verification failed';
      Alert.alert('Integrity Error', msg);
    } finally {
      setCheckingIntegrity(false);
    }
  };

  // Open Append Event Modal & fetch retailers if needed
  const handleOpenEventModal = async () => {
    setEventModalVisible(true);
    try {
      const retList = await manufacturerApi.getRetailers();
      setRetailers(retList);
      if (retList.length > 0 && !selectedRetailerId) {
        setSelectedRetailerId(retList[0].user_id);
      }
    } catch {
      // Retailer list load handled silently
    }
  };

  // Submit new lifecycle event
  const handleSubmitEvent = async () => {
    if (!id) return;
    if (selectedEventType === 'DISPATCHED_TO_RETAIL' && !selectedRetailerId) {
      Alert.alert('Missing Retailer', 'Please select a recipient retailer for this shipment.');
      return;
    }

    setSubmittingEvent(true);
    try {
      await manufacturerApi.appendTwinEvent(id, {
        event_type: selectedEventType,
        notes: eventNotes.trim() || undefined,
        metadata:
          selectedEventType === 'DISPATCHED_TO_RETAIL'
            ? {
                retailer_id: selectedRetailerId,
                tracking_no: trackingNo.trim() || undefined,
              }
            : undefined,
      });

      setEventModalVisible(false);
      setEventNotes('');
      setTrackingNo('');
      Alert.alert('Event Logged', `Lifecycle event ${selectedEventType} successfully appended to hash chain.`);
      fetchTwinData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to append event.';
      Alert.alert('Transition Error', msg);
    } finally {
      setSubmittingEvent(false);
    }
  };

  if (loading || !data) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.roles.MANUFACTURER.primary} />
        <Text style={[Typography.caption, styles.loadingText]}>Loading digital twin ledger...</Text>
      </View>
    );
  }

  const { twin, assets } = data;

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.ink} />
        </TouchableOpacity>

        <View style={styles.headerTitleCol}>
          <Text style={[Typography.cardTitle, styles.headerTitle]}>Digital Twin</Text>
          <Text style={[Typography.caption, styles.headerSerial]}>{twin.serial_number}</Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onRefresh}
          style={styles.refreshBtn}
        >
          <Ionicons name="reload" size={18} color={Colors.slate} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Status & Identifiers Card */}
        <Card style={styles.identityCard} padding="md">
          <View style={styles.identityRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.serialBadgeRow}>
                <Ionicons name="finger-print" size={18} color={Colors.roles.MANUFACTURER.primary} />
                <Text style={[Typography.cardTitle, styles.serialText]}>{twin.serial_number}</Text>
              </View>
              {twin.twin_code && (
                <View style={styles.codeRow}>
                  <Text style={[Typography.eyebrow, styles.codeLabel]}>HEX CODE:</Text>
                  <Text style={[Typography.eyebrow, styles.codeVal]}>{twin.twin_code}</Text>
                </View>
              )}
            </View>
            <StatusBadge status={twin.status} />
          </View>

          <View style={styles.divider} />

          <View style={styles.idMetaRow}>
            <View style={styles.idMetaCol}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>MINT DATE</Text>
              <Text style={[Typography.bodySm, styles.metaVal]}>
                {formatDate(twin.timeline?.[0]?.created_at || new Date().toISOString())}
              </Text>
            </View>
            <View style={styles.idMetaCol}>
              <Text style={[Typography.eyebrow, styles.metaLabel]}>BATCH NO</Text>
              <Text style={[Typography.bodySm, styles.metaVal]}>{twin.batch?.batch_no || '—'}</Text>
            </View>
          </View>
        </Card>

        {/* Cryptographic Hash Chain Integrity Card */}
        <Card style={styles.integrityCard} padding="md">
          <View style={styles.integrityHeader}>
            <View style={styles.integrityTitleCol}>
              <View style={styles.lockRow}>
                <Ionicons name="shield-checkmark" size={18} color={Colors.roles.MANUFACTURER.primary} />
                <Text style={[Typography.cardTitle, styles.integrityTitle]}>Provenance Integrity</Text>
              </View>
              <Text style={[Typography.caption, styles.integritySubtitle]}>
                SHA-256 forward-linked cryptographic hash chain
              </Text>
            </View>

            <Button
              title={checkingIntegrity ? 'Verifying...' : 'Verify Chain'}
              variant="secondary"
              size="sm"
              loading={checkingIntegrity}
              disabled={checkingIntegrity}
              onPress={handleVerifyIntegrity}
              icon={<Ionicons name="refresh-outline" size={14} color={Colors.ink} />}
            />
          </View>

          {integrityResult && (
            <View
              style={[
                styles.integrityBanner,
                integrityResult.valid ? styles.integrityBannerValid : styles.integrityBannerBroken,
              ]}
            >
              <Ionicons
                name={integrityResult.valid ? 'checkmark-circle' : 'alert-circle'}
                size={20}
                color={integrityResult.valid ? Colors.successText : Colors.errorText}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    Typography.bodySm,
                    styles.integrityResultText,
                    { color: integrityResult.valid ? Colors.successText : Colors.errorText },
                  ]}
                >
                  {integrityResult.valid
                    ? `Chain Valid • All ${integrityResult.events_checked} events cryptographically intact.`
                    : `Chain Broken • Hash mismatch detected at event ${integrityResult.broken_at_event_id}!`}
                </Text>
              </View>
            </View>
          )}
        </Card>

        {/* Cryptographic Assets Card (Watermark & QR) */}
        <Card style={styles.assetsCard} padding="md">
          <View style={styles.assetsHeader}>
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>Cryptographic Assets</Text>
            {/* Segmented Switcher */}
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setActiveAssetTab('watermark')}
                style={[styles.segmentBtn, activeAssetTab === 'watermark' && styles.segmentBtnActive]}
              >
                <Text
                  style={[
                    Typography.caption,
                    styles.segmentText,
                    activeAssetTab === 'watermark' && styles.segmentTextActive,
                  ]}
                >
                  Watermark
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setActiveAssetTab('qr')}
                style={[styles.segmentBtn, activeAssetTab === 'qr' && styles.segmentBtnActive]}
              >
                <Text
                  style={[
                    Typography.caption,
                    styles.segmentText,
                    activeAssetTab === 'qr' && styles.segmentTextActive,
                  ]}
                >
                  Signed QR
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Active Asset Preview */}
          <View style={styles.assetDisplayWrapper}>
            {activeAssetTab === 'watermark' ? (
              <View style={styles.assetDisplayCol}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setPreviewModalVisible(true)}
                  style={styles.assetVisualBox}
                >
                  <AuthenticatedImage
                    url={assets.watermarked_logo_url}
                    style={styles.watermarkDisplayImage}
                    alt="Watermarked Brand Mark"
                  />
                </TouchableOpacity>
                <View style={styles.watermarkTagInline}>
                  <Ionicons name="lock-closed" size={11} color="#ffffff" />
                  <Text style={styles.watermarkTagText}>
                    Imperceptible Watermark Embedded · Tap to expand
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.assetVisualBox}>
                {assets.fallback_qr_payload ? (
                  <QRCode
                    value={assets.fallback_qr_payload}
                    size={160}
                    color="#111111"
                    backgroundColor="#ffffff"
                  />
                ) : (
                  <AuthenticatedImage
                    url={assets.fallback_qr_url}
                    style={styles.qrDisplayImage}
                    alt="Signed QR Code"
                  />
                )}
                <View style={[styles.watermarkTag, { backgroundColor: Colors.roles.MANUFACTURER.primary }]}>
                  <Ionicons name="key" size={11} color="#ffffff" />
                  <Text style={styles.watermarkTagText}>HMAC-SHA256 Signed Fallback</Text>
                </View>
              </View>
            )}
          </View>

          {/* Save & Share Action Buttons */}
          <View style={styles.assetButtonRow}>
            <Button
              title="Save to Gallery"
              variant="secondary"
              size="md"
              onPress={() => {
                const url =
                  activeAssetTab === 'watermark'
                    ? assets.watermarked_logo_url
                    : assets.fallback_qr_url;
                const filename = `${twin.serial_number}-${activeAssetTab}.png`;
                saveAssetToGallery(url, filename);
              }}
              icon={<Ionicons name="download-outline" size={16} color={Colors.ink} />}
              style={{ flex: 1 }}
            />
            <Button
              title="Share Asset"
              variant="secondary"
              size="md"
              onPress={() => {
                const url =
                  activeAssetTab === 'watermark'
                    ? assets.watermarked_logo_url
                    : assets.fallback_qr_url;
                const filename = `${twin.serial_number}-${activeAssetTab}.png`;
                shareAsset(url, filename, `${activeAssetTab.toUpperCase()} for ${twin.serial_number}`);
              }}
              icon={<Ionicons name="share-outline" size={16} color={Colors.ink} />}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {/* Master Product Info */}
        <Card style={styles.productCard} padding="md">
          <View style={styles.productHeader}>
            <View>
              <Text style={[Typography.eyebrow, styles.productSku]}>{twin.product.sku}</Text>
              <Text style={[Typography.cardTitle, styles.productName]}>{twin.product.name}</Text>
              <Text style={[Typography.caption, styles.productBrand]}>
                {twin.product.brand} • {formatCurrency(twin.product.mrp)}
              </Text>
            </View>
            <Badge label={twin.product.category} role="MANUFACTURER" />
          </View>

          {twin.product.specs && Object.keys(twin.product.specs).length > 0 && (
            <>
              <View style={styles.divider} />
              <Text style={[Typography.eyebrow, styles.specsTitle]}>TECHNICAL SPECIFICATIONS</Text>
              <SpecList specs={twin.product.specs} style={styles.specsList} />
            </>
          )}
        </Card>

        {/* Custody & Distribution Status */}
        <Card style={styles.custodyCard} padding="md">
          <Text style={[Typography.cardTitle, styles.sectionTitle]}>Distribution Custody</Text>
          <View style={styles.custodyRow}>
            <View style={styles.custodyItem}>
              <Text style={[Typography.eyebrow, styles.custodyLabel]}>CURRENT RETAILER</Text>
              <View style={styles.custodyValueRow}>
                <Ionicons
                  name="storefront-outline"
                  size={14}
                  color={twin.current_retailer ? Colors.roles.RETAILER.primary : Colors.slate}
                />
                <Text style={[Typography.bodySm, styles.custodyValue]}>
                  {twin.current_retailer?.organization_name || 'Not yet dispatched'}
                </Text>
              </View>
            </View>

            <View style={styles.custodyItem}>
              <Text style={[Typography.eyebrow, styles.custodyLabel]}>CONSUMER OWNER</Text>
              <View style={styles.custodyValueRow}>
                <Ionicons
                  name="person-outline"
                  size={14}
                  color={twin.owner ? Colors.roles.CONSUMER.primary : Colors.slate}
                />
                <Text style={[Typography.bodySm, styles.custodyValue]}>
                  {twin.owner?.full_name || 'Unsold / In Factory'}
                </Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Lifecycle Hash Chain Timeline */}
        <Card style={styles.timelineCard} padding="md">
          <View style={styles.timelineHeaderRow}>
            <View>
              <Text style={[Typography.cardTitle, styles.sectionTitle]}>Lifecycle Provenance</Text>
              <Text style={[Typography.caption, styles.timelineSubtitle]}>
                Genesis to latest state transition
              </Text>
            </View>
            <Button
              title="+ Append Event"
              variant="secondary"
              size="sm"
              onPress={handleOpenEventModal}
              icon={<Ionicons name="add-circle-outline" size={15} color={Colors.ink} />}
            />
          </View>

          <View style={styles.divider} />

          <Timeline events={twin.timeline || []} />
        </Card>

        {/* Danger Zone: Permanent Database Delete */}
        <Card style={styles.dangerCard} padding="md">
          <Text style={[Typography.cardTitle, styles.dangerTitle]}>Danger Zone</Text>
          <Text style={[Typography.caption, styles.dangerDesc]}>
            Permanently remove this digital twin, its lifecycle events, scan logs, and watermark/QR files from the database.
          </Text>
          <Button
            title="Delete Twin from Database"
            variant="danger"
            size="md"
            loading={deletingTwin}
            onPress={() => {
              runCascadeDeleteWithPrompt({
                title: 'Delete Digital Twin?',
                message: `Permanently remove ${twin.serial_number} (${twin.product.name}) from the database?`,
                confirmLabel: 'Delete Twin',
                onBusyChange: setDeletingTwin,
                performDelete: (force) => manufacturerApi.deleteTwin(twin.twin_id, { force }),
                onSuccess: () => {
                  showNotice('Twin Deleted', `Removed ${twin.serial_number} from database.`);
                  if (router.canGoBack()) {
                    router.back();
                  } else {
                    router.replace('/(manufacturer)/twins' as any);
                  }
                },
              });
            }}
            icon={<Ionicons name="trash-outline" size={18} color="#ffffff" />}
          />
        </Card>
      </ScrollView>

      {/* APPEND LIFECYCLE EVENT MODAL */}
      <Modal
        visible={eventModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEventModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={[Typography.cardTitle, styles.modalTitle]}>Append Lifecycle Event</Text>
              <TouchableOpacity onPress={() => setEventModalVisible(false)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color={Colors.slate} />
              </TouchableOpacity>
            </View>

            <Text style={[Typography.bodySm, styles.modalDesc]}>
              Record an immutable state transition for serial {twin.serial_number}.
            </Text>

            {/* Event Type Selector */}
            <Text style={[Typography.eyebrow, styles.inputLabel]}>STATE TRANSITION EVENT</Text>
            <View style={styles.eventTypeOptions}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setSelectedEventType('QA_PASSED')}
                style={[
                  styles.eventOptionBtn,
                  selectedEventType === 'QA_PASSED' && styles.eventOptionBtnActive,
                ]}
              >
                <Ionicons
                  name="shield-checkmark"
                  size={16}
                  color={selectedEventType === 'QA_PASSED' ? '#ffffff' : '#1d4ed8'}
                />
                <Text
                  style={[
                    styles.eventOptionText,
                    selectedEventType === 'QA_PASSED' && styles.eventOptionTextActive,
                  ]}
                >
                  QA Passed
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setSelectedEventType('DISPATCHED_TO_RETAIL')}
                style={[
                  styles.eventOptionBtn,
                  selectedEventType === 'DISPATCHED_TO_RETAIL' && styles.eventOptionBtnActive,
                ]}
              >
                <Ionicons
                  name="airplane"
                  size={16}
                  color={selectedEventType === 'DISPATCHED_TO_RETAIL' ? '#ffffff' : '#a21caf'}
                />
                <Text
                  style={[
                    styles.eventOptionText,
                    selectedEventType === 'DISPATCHED_TO_RETAIL' && styles.eventOptionTextActive,
                  ]}
                >
                  Dispatch to Retailer
                </Text>
              </TouchableOpacity>
            </View>

            {/* Retailer Selector & Tracking (if DISPATCHED_TO_RETAIL) */}
            {selectedEventType === 'DISPATCHED_TO_RETAIL' && (
              <View style={styles.retailerSection}>
                <Text style={[Typography.eyebrow, styles.inputLabel]}>DESTINATION RETAILER</Text>
                {retailers.length === 0 ? (
                  <Text style={[Typography.caption, { color: Colors.slate }]}>
                    No registered retailers found in database.
                  </Text>
                ) : (
                  <ScrollView style={styles.retailerList} nestedScrollEnabled>
                    {retailers.map((r) => {
                      const isSel = selectedRetailerId === r.user_id;
                      return (
                        <TouchableOpacity
                          key={r.user_id}
                          activeOpacity={0.7}
                          onPress={() => setSelectedRetailerId(r.user_id)}
                          style={[styles.retailerRow, isSel && styles.retailerRowSelected]}
                        >
                          <Ionicons
                            name="storefront"
                            size={16}
                            color={isSel ? Colors.roles.RETAILER.primary : Colors.slate}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={[Typography.bodySm, styles.retailerOrg]}>
                              {r.organization_name}
                            </Text>
                            <Text style={[Typography.caption, styles.retailerEmail]}>
                              {r.email}
                            </Text>
                          </View>
                          {isSel && (
                            <Ionicons
                              name="checkmark-circle"
                              size={18}
                              color={Colors.roles.RETAILER.primary}
                            />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}

                <Text style={[Typography.eyebrow, [styles.inputLabel, { marginTop: Spacing.sm }]]}>
                  TRACKING / AIRWAY BILL NUMBER
                </Text>
                <Input
                  value={trackingNo}
                  onChangeText={setTrackingNo}
                  placeholder="e.g. AWB-DHL-893140"
                />
              </View>
            )}

            {/* Notes Input */}
            <Text style={[Typography.eyebrow, styles.inputLabel]}>INSPECTION / SHIPMENT NOTES</Text>
            <Input
              value={eventNotes}
              onChangeText={setEventNotes}
              placeholder="e.g. Passed high-precision calibration and optics inspection"
              multiline
              numberOfLines={3}
              style={styles.notesInput}
            />

            {/* Modal Action Buttons */}
            <View style={styles.modalActionRow}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setEventModalVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                title={submittingEvent ? 'Signing...' : 'Commit Event'}
                variant="primary"
                size="md"
                loading={submittingEvent}
                disabled={submittingEvent}
                onPress={handleSubmitEvent}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* FULL-SIZE WATERMARKED LOGO PREVIEW MODAL */}
      <Modal
        visible={previewModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewModalVisible(false)}
      >
        <View style={styles.fullPreviewOverlay}>
          <TouchableOpacity
            onPress={() => setPreviewModalVisible(false)}
            style={styles.fullPreviewCloseBtn}
          >
            <Ionicons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.fullPreviewCard}>
            <AuthenticatedImage
              url={assets.watermarked_logo_url}
              style={styles.fullPreviewImage}
              containerStyle={styles.fullPreviewImageContainer}
              alt="Full Size Watermarked Brand Mark"
            />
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.lg : Spacing.xl + 10,
    paddingBottom: Spacing.sm,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
  },
  backBtn: {
    padding: 6,
  },
  refreshBtn: {
    padding: 6,
  },
  headerTitleCol: {
    alignItems: 'center',
  },
  headerTitle: {
    color: Colors.ink,
  },
  headerSerial: {
    color: Colors.slate,
    fontFamily: 'JetBrainsMono-Bold',
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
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
  },
  identityCard: {
    gap: Spacing.xs,
  },
  identityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  serialBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  serialText: {
    fontFamily: 'JetBrainsMono-Bold',
    fontWeight: '800',
    color: Colors.ink,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  codeLabel: {
    color: Colors.slate,
  },
  codeVal: {
    color: Colors.roles.MANUFACTURER.primary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairline,
    marginVertical: Spacing.xs,
  },
  idMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  idMetaCol: {
    gap: 2,
  },
  metaLabel: {
    color: Colors.slate,
  },
  metaVal: {
    color: Colors.ink,
    fontWeight: '500',
  },
  integrityCard: {
    gap: Spacing.sm,
  },
  integrityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  integrityTitleCol: {
    gap: 2,
  },
  lockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  integrityTitle: {
    color: Colors.ink,
  },
  integritySubtitle: {
    color: Colors.slate,
  },
  integrityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  integrityBannerValid: {
    backgroundColor: Colors.successBg,
    borderColor: Colors.successBorder,
  },
  integrityBannerBroken: {
    backgroundColor: Colors.errorBg,
    borderColor: Colors.errorBorder,
  },
  integrityResultText: {
    fontWeight: '600',
  },
  assetsCard: {
    gap: Spacing.sm,
  },
  assetsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: Colors.ink,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: Colors.surface2,
    borderRadius: Radii.full,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  segmentBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  segmentBtnActive: {
    backgroundColor: Colors.roles.MANUFACTURER.primary,
  },
  segmentText: {
    color: Colors.slate,
    fontSize: 11,
  },
  segmentTextActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
  assetDisplayWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
  },
  assetVisualBox: {
    width: '100%',
    height: 180,
    backgroundColor: '#ffffff',
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  watermarkDisplayImage: {
    width: '90%',
    height: '90%',
  },
  qrDisplayImage: {
    width: 150,
    height: 150,
  },
  watermarkTag: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: Colors.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  watermarkTagText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },
  assetButtonRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  productCard: {
    gap: Spacing.xs,
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  productSku: {
    color: Colors.slate,
  },
  productName: {
    color: Colors.ink,
    marginTop: 2,
  },
  productBrand: {
    color: Colors.slate,
    marginTop: 2,
  },
  specsTitle: {
    color: Colors.slate,
    marginBottom: 4,
  },
  specsList: {
    backgroundColor: '#ffffff',
  },
  custodyCard: {
    gap: Spacing.sm,
  },
  custodyRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  custodyItem: {
    flex: 1,
    gap: 4,
  },
  custodyLabel: {
    color: Colors.slate,
  },
  custodyValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  custodyValue: {
    color: Colors.ink,
    fontWeight: '500',
  },
  timelineCard: {
    gap: Spacing.xs,
  },
  timelineHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timelineSubtitle: {
    color: Colors.slate,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: Colors.ink,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalDesc: {
    color: Colors.slate,
  },
  inputLabel: {
    color: Colors.slate,
    marginTop: 6,
  },
  eventTypeOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  eventOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface2,
  },
  eventOptionBtnActive: {
    backgroundColor: Colors.roles.MANUFACTURER.primary,
    borderColor: Colors.roles.MANUFACTURER.primary,
  },
  eventOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.ink,
  },
  eventOptionTextActive: {
    color: '#ffffff',
  },
  retailerSection: {
    gap: 4,
  },
  retailerList: {
    maxHeight: 120,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.md,
  },
  retailerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
  },
  retailerRowSelected: {
    backgroundColor: Colors.roles.RETAILER.soft,
  },
  retailerOrg: {
    color: Colors.ink,
    fontWeight: '600',
  },
  retailerEmail: {
    color: Colors.slate,
  },
  notesInput: {
    minHeight: 70,
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  dangerCard: {
    marginTop: Spacing.sm,
    borderColor: Colors.errorBorder,
    backgroundColor: Colors.errorBg,
    gap: Spacing.xs,
  },
  dangerTitle: {
    color: Colors.errorText,
  },
  dangerDesc: {
    color: Colors.inkMuted,
    marginBottom: Spacing.xs,
  },
  assetDisplayCol: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  watermarkTagInline: {
    backgroundColor: Colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  fullPreviewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  fullPreviewCloseBtn: {
    position: 'absolute',
    top: Platform.OS === 'web' ? 24 : 52,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  fullPreviewCard: {
    width: '100%',
    maxWidth: 520,
    aspectRatio: 1,
    backgroundColor: '#ffffff',
    borderRadius: Radii.lg,
    overflow: 'hidden',
    padding: Spacing.sm,
  },
  fullPreviewImageContainer: {
    width: '100%',
    height: '100%',
    backgroundColor: '#ffffff',
  },
  fullPreviewImage: {
    width: '100%',
    height: '100%',
  },
});
