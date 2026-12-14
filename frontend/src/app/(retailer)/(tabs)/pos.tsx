import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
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
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import {
  retailerApi,
  ConsumerLookupResult,
  RetailerTwinItem,
} from '@/api/retailer';
import { formatCurrency } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

export default function RetailerPosScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    twinId?: string;
    serial?: string;
    mrp?: string;
    name?: string;
  }>();

  // Unit State (derived from route params unless user overrides or clears)
  const [manualTwin, setManualTwin] = useState<{
    twin_id: string;
    serial_number: string;
    mrp: number;
    name: string;
  } | null>(null);
  const [clearedParamTwinId, setClearedParamTwinId] = useState<string | null>(null);

  const paramTwin =
    params.twinId && params.serial && clearedParamTwinId !== params.twinId
      ? (() => {
          const mrpNum = params.mrp ? parseFloat(params.mrp) : 24999;
          let decodedName = 'Luxury Product';
          if (params.name) {
            try {
              decodedName = decodeURIComponent(params.name);
            } catch {
              decodedName = params.name;
            }
          }
          return {
            twin_id: params.twinId,
            serial_number: params.serial,
            mrp: Number.isFinite(mrpNum) ? mrpNum : 24999,
            name: decodedName,
          };
        })()
      : null;

  const selectedTwin = manualTwin ?? paramTwin;

  const [inStoreTwins, setInStoreTwins] = useState<RetailerTwinItem[]>([]);
  const [loadingInStore, setLoadingInStore] = useState<boolean>(!params.twinId);
  const [unitPickerVisible, setUnitPickerVisible] = useState<boolean>(false);

  // Consumer Lookup State
  const [consumerEmail, setConsumerEmail] = useState<string>('riya@veritwin.dev');
  const [lookedUpConsumer, setLookedUpConsumer] = useState<
    ConsumerLookupResult['consumer'] | null
  >(null);
  const [lookingUp, setLookingUp] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Sale Form State
  const [invoiceNo, setInvoiceNo] = useState<string>('');
  const [manualSalePrice, setManualSalePrice] = useState<string | null>(null);
  const salePrice = manualSalePrice ?? (selectedTwin ? selectedTwin.mrp.toString() : '24999');
  const [notes, setNotes] = useState<string>('In-store purchase with 2-year warranty card issued');
  const [submittingSale, setSubmittingSale] = useState<boolean>(false);

  // Generate dynamic invoice number on client mount to avoid SSR hydration mismatch
  useEffect(() => {
    const timer = setTimeout(() => {
      setInvoiceNo((prev) => prev || `INV-${Date.now().toString().slice(-6)}`);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Success Modal State
  const [saleSuccessData, setSaleSuccessData] = useState<{
    serial_number: string;
    product_name: string;
    buyer_name: string;
    invoice_no: string;
    sale_price: number;
  } | null>(null);

  // Load In-Store units if no twin passed in params
  const loadInStoreUnits = async () => {
    setLoadingInStore(true);
    try {
      const data = await retailerApi.getInventory({ status: 'IN_RETAIL' });
      setInStoreTwins(data.twins || []);
    } catch {
      // Ignored
    } finally {
      setLoadingInStore(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    if (!params.twinId) {
      retailerApi
        .getInventory({ status: 'IN_RETAIL' })
        .then((data) => {
          if (!isMounted) return;
          setInStoreTwins(data.twins || []);
        })
        .catch(() => {})
        .finally(() => {
          if (isMounted) setLoadingInStore(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [params.twinId]);

  const handleLookup = async (emailOverride?: string) => {
    const targetEmail = (emailOverride || consumerEmail).trim();
    setLookupError(null);
    if (!targetEmail) {
      setLookupError('Enter consumer email address');
      return;
    }

    setLookingUp(true);
    try {
      const data = await retailerApi.lookupConsumer(targetEmail);
      setLookedUpConsumer(data.consumer);
      setConsumerEmail(targetEmail);
    } catch (err) {
      setLookedUpConsumer(null);
      setLookupError(getApiErrorMessage(err));
    } finally {
      setLookingUp(false);
    }
  };

  const handleSelectUnit = (twin: RetailerTwinItem) => {
    setManualTwin({
      twin_id: twin.twin_id,
      serial_number: twin.serial_number,
      mrp: twin.product.mrp,
      name: twin.product.name,
    });
    setManualSalePrice(twin.product.mrp.toString());
    setUnitPickerVisible(false);
  };

  const handleExecuteSale = async () => {
    if (!selectedTwin) {
      const msg = 'Please select an in-store product unit to sell';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Missing Unit', msg);
      return;
    }

    if (!lookedUpConsumer) {
      const msg = 'Please look up and verify customer vault identity first';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Verification Required', msg);
      return;
    }

    const priceNum = parseFloat(salePrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      const msg = 'Please enter a valid sale price';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Validation Error', msg);
      return;
    }

    if (!invoiceNo.trim()) {
      const msg = 'Invoice number is required';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Validation Error', msg);
      return;
    }

    const executeSaleApi = async () => {
      setSubmittingSale(true);
      try {
        await retailerApi.sellTwin(selectedTwin.twin_id, {
          consumer_id: lookedUpConsumer.user_id,
          sale_price: priceNum,
          invoice_no: invoiceNo.trim(),
          notes: notes.trim() || undefined,
        });

        // Set success modal receipt
        setSaleSuccessData({
          serial_number: selectedTwin.serial_number,
          product_name: selectedTwin.name,
          buyer_name: lookedUpConsumer.full_name,
          invoice_no: invoiceNo.trim(),
          sale_price: priceNum,
        });
      } catch (err) {
        const errMsg = getApiErrorMessage(err);
        if (Platform.OS === 'web') window.alert(errMsg);
        else Alert.alert('Sale Handover Failed', errMsg);
      } finally {
        setSubmittingSale(false);
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm(
        `Confirm retail handover of "${selectedTwin.serial_number}" to ${lookedUpConsumer.full_name} for ${formatCurrency(priceNum)}?`
      );
      if (confirmed) {
        executeSaleApi();
      }
    } else {
      Alert.alert(
        'Confirm First Sale',
        `Transfer ownership of ${selectedTwin.name} (${selectedTwin.serial_number}) to ${lookedUpConsumer.full_name} for ${formatCurrency(priceNum)}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Authorize & Transfer', onPress: executeSaleApi },
        ]
      );
    }
  };

  const handleResetForNextSale = () => {
    setSaleSuccessData(null);
    setManualTwin(null);
    setClearedParamTwinId(params.twinId ?? null);
    setManualSalePrice(null);
    setLookedUpConsumer(null);
    setLookupError(null);
    setInvoiceNo(`INV-${Date.now().toString().slice(-6)}`);
    loadInStoreUnits();
  };

  const roleTheme = Colors.roles.RETAILER;

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={[Typography.displayMd, styles.title]}>Point of Sale</Text>
            <Badge label="FIRST SALE" variant="success" />
          </View>
          <Text style={[Typography.subhead, styles.subtitle]}>
            Verify customer identity & register luxury retail handover
          </Text>
        </View>

        {/* Step 1: Unit Selection */}
        <Card style={styles.card} padding="lg">
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="cube-outline" size={18} color={roleTheme.primary} />
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>
              1. Select In-Store Luxury Unit
            </Text>
          </View>

          {selectedTwin ? (
            <View style={styles.selectedUnitCard}>
              <View style={styles.selectedUnitHeader}>
                <View style={styles.serialRow}>
                  <Text style={[Typography.eyebrow, styles.unitSerialCode]}>
                    {selectedTwin.serial_number}
                  </Text>
                  <Badge label="IN STORE" variant="success" />
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setManualTwin(null);
                    setClearedParamTwinId(params.twinId ?? null);
                    setManualSalePrice(null);
                    loadInStoreUnits();
                  }}
                  style={styles.changeUnitBtn}
                >
                  <Text style={styles.changeUnitText}>Change</Text>
                </TouchableOpacity>
              </View>

              <Text style={[Typography.subhead, styles.unitName]}>{selectedTwin.name}</Text>
              <Text style={[Typography.caption, styles.unitMrp]}>
                Catalog MRP: {formatCurrency(selectedTwin.mrp)}
              </Text>
            </View>
          ) : (
            <View style={styles.noUnitCard}>
              <Text style={[Typography.caption, styles.noUnitText]}>
                No product unit pre-selected for checkout.
              </Text>
              <Button
                title={loadingInStore ? 'Loading units...' : 'Choose from In-Store Inventory'}
                variant="secondary"
                size="md"
                loading={loadingInStore}
                onPress={() => {
                  loadInStoreUnits();
                  setUnitPickerVisible(true);
                }}
                icon={<Ionicons name="file-tray-full-outline" size={16} color={Colors.ink} />}
                style={styles.pickUnitBtn}
              />
            </View>
          )}
        </Card>

        {/* Step 2: Consumer Lookup */}
        <Card style={styles.card} padding="lg">
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="person-circle-outline" size={20} color={Colors.roles.CONSUMER.primary} />
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>
              2. Verify Consumer Vault Identity
            </Text>
          </View>

          <View style={styles.lookupRow}>
            <View style={styles.inputCol}>
              <Input
                label="CONSUMER EMAIL"
                placeholder="e.g. riya@veritwin.dev"
                value={consumerEmail}
                onChangeText={setConsumerEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            <Button
              title="Lookup"
              variant="primary"
              size="md"
              loading={lookingUp}
              onPress={() => handleLookup()}
              icon={<Ionicons name="search" size={16} color="#ffffff" />}
              style={styles.lookupBtn}
            />
          </View>

          {/* Quick Demo Consumer Chips */}
          <View style={styles.quickChipsRow}>
            <Text style={[Typography.caption, styles.quickChipLabel]}>Demo Vaults:</Text>
            <TouchableOpacity
              onPress={() => handleLookup('riya@veritwin.dev')}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>Riya (Consumer)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleLookup('arjun@veritwin.dev')}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>Arjun (Consumer)</Text>
            </TouchableOpacity>
          </View>

          {lookupError ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={Colors.verdict.FAKE} />
              <Text style={[Typography.caption, styles.errorText]}>{lookupError}</Text>
            </View>
          ) : null}

          {lookedUpConsumer ? (
            <View style={styles.verifiedConsumerBox}>
              <View style={styles.verifiedIconCircle}>
                <Ionicons name="shield-checkmark" size={28} color={Colors.roles.CONSUMER.primary} />
              </View>
              <View style={styles.verifiedInfo}>
                <Text style={[Typography.subhead, styles.consumerName]}>
                  {lookedUpConsumer.full_name}
                </Text>
                <Text style={[Typography.caption, styles.consumerEmail]}>
                  {lookedUpConsumer.email_masked}
                </Text>
                <Text style={[Typography.caption, styles.consumerStatus]}>
                  ✓ Active VeriTwin Consumer Vault
                </Text>
              </View>
            </View>
          ) : null}
        </Card>

        {/* Step 3: Transaction Details Card */}
        <Card style={styles.card} padding="lg">
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="receipt-outline" size={18} color={Colors.ink} />
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>
              3. Sale & Invoice Information
            </Text>
          </View>

          <Input
            label="INVOICE NUMBER"
            value={invoiceNo}
            onChangeText={setInvoiceNo}
          />

          <Input
            label="SALE PRICE (INR)"
            value={salePrice}
            onChangeText={setManualSalePrice}
            keyboardType="numeric"
          />

          <Input
            label="TRANSACTION NOTES"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={2}
          />
        </Card>

        {/* Action Button */}
        <Button
          title={submittingSale ? 'Registering Sale...' : 'Complete First Sale Handover'}
          variant="primary"
          size="lg"
          loading={submittingSale}
          onPress={handleExecuteSale}
          icon={<Ionicons name="checkmark-done-circle" size={20} color="#ffffff" />}
          style={styles.submitBtn}
        />
      </ScrollView>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Unit Picker Modal                                             */}
      {/* ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={unitPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setUnitPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheetContainer}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={[Typography.headline, styles.sheetTitle]}>Pick Store Unit</Text>
                <Text style={[Typography.caption, styles.sheetSubtitle]}>
                  Select an eligible in-store unit ready for sale
                </Text>
              </View>
              <TouchableOpacity onPress={() => setUnitPickerVisible(false)} style={styles.sheetCloseBtn}>
                <Ionicons name="close" size={20} color={Colors.ink} />
              </TouchableOpacity>
            </View>

            {inStoreTwins.length === 0 ? (
              <View style={styles.emptyPickerBox}>
                <Ionicons name="storefront-outline" size={32} color={Colors.inkMuted} />
                <Text style={[Typography.caption, styles.emptyPickerText]}>
                  No units currently IN_RETAIL. Mark incoming shipments as received first.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.pickerList}>
                {inStoreTwins.map((item) => (
                  <TouchableOpacity
                    key={item.twin_id}
                    onPress={() => handleSelectUnit(item)}
                    style={styles.pickerItem}
                  >
                    <View style={styles.pickerItemLeft}>
                      <Text style={[Typography.eyebrow, styles.pickerSerial]}>
                        {item.serial_number}
                      </Text>
                      <Text style={[Typography.subhead, styles.pickerName]}>
                        {item.product.name}
                      </Text>
                    </View>
                    <Text style={[Typography.subhead, styles.pickerPrice]}>
                      {formatCurrency(item.product.mrp)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Sale Success Receipt Modal                                    */}
      {/* ───────────────────────────────────────────────────────────── */}
      <Modal
        visible={!!saleSuccessData}
        transparent
        animationType="fade"
        onRequestClose={handleResetForNextSale}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.receiptContainer}>
            <View style={styles.receiptIconCircle}>
              <Ionicons name="checkmark-done" size={36} color="#16a34a" />
            </View>

            <Text style={[Typography.displaySm, styles.receiptTitle]}>Sale Completed!</Text>
            <Text style={[Typography.caption, styles.receiptSubtitle]}>
              Digital twin ownership transferred securely to customer vault
            </Text>

            {saleSuccessData && (
              <View style={styles.receiptDetailsBox}>
                <View style={styles.receiptRow}>
                  <Text style={[Typography.eyebrow, styles.receiptLabel]}>PRODUCT</Text>
                  <Text style={[Typography.caption, styles.receiptValue]}>
                    {saleSuccessData.product_name}
                  </Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={[Typography.eyebrow, styles.receiptLabel]}>SERIAL NUMBER</Text>
                  <Text style={[Typography.caption, styles.receiptValueMono]}>
                    {saleSuccessData.serial_number}
                  </Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={[Typography.eyebrow, styles.receiptLabel]}>BUYER</Text>
                  <Text style={[Typography.caption, styles.receiptValue]}>
                    {saleSuccessData.buyer_name}
                  </Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={[Typography.eyebrow, styles.receiptLabel]}>INVOICE NO</Text>
                  <Text style={[Typography.caption, styles.receiptValue]}>
                    {saleSuccessData.invoice_no}
                  </Text>
                </View>
                <View style={[styles.receiptRow, styles.receiptTotalRow]}>
                  <Text style={[Typography.cardTitle, styles.receiptTotalLabel]}>TOTAL PAID</Text>
                  <Text style={[Typography.cardTitle, styles.receiptTotalValue]}>
                    {formatCurrency(saleSuccessData.sale_price)}
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.receiptActionsCol}>
              <Button
                title="Scan / Sell Next Unit"
                variant="primary"
                size="md"
                onPress={handleResetForNextSale}
                icon={<Ionicons name="add-circle-outline" size={18} color="#ffffff" />}
                style={styles.receiptActionBtn}
              />
              <Button
                title="Return to Inventory"
                variant="secondary"
                size="md"
                onPress={() => {
                  handleResetForNextSale();
                  router.replace('/(retailer)' as any);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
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
    marginBottom: Spacing.xs,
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
    marginTop: 2,
  },
  card: {
    gap: Spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  selectedUnitCard: {
    backgroundColor: Colors.surface2,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    gap: 2,
  },
  selectedUnitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unitSerialCode: {
    color: Colors.roles.RETAILER.primary,
    fontFamily: 'JetBrainsMono-Bold',
  },
  changeUnitBtn: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  changeUnitText: {
    color: Colors.roles.RETAILER.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  unitName: {
    color: Colors.ink,
    marginTop: 2,
  },
  unitMrp: {
    color: Colors.inkMuted,
  },
  noUnitCard: {
    backgroundColor: Colors.surface2,
    borderRadius: Radii.md,
    padding: Spacing.md,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  noUnitText: {
    color: Colors.inkMuted,
  },
  pickUnitBtn: {
    borderColor: Colors.hairline,
  },
  lookupRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  inputCol: {
    flex: 1,
  },
  lookupBtn: {
    backgroundColor: Colors.roles.RETAILER.primary,
  },
  quickChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  quickChipLabel: {
    color: Colors.inkSubtle,
    fontSize: 11,
  },
  quickChip: {
    backgroundColor: Colors.surface2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  quickChipText: {
    fontSize: 11,
    color: Colors.roles.CONSUMER.primary,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.errorBg,
    borderColor: Colors.errorBorder,
    borderWidth: 1,
    padding: Spacing.sm,
    borderRadius: Radii.md,
  },
  errorText: {
    color: Colors.errorText,
    flex: 1,
  },
  verifiedConsumerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#f0fdfa',
    borderColor: '#99f6e4',
    borderWidth: 1,
    padding: Spacing.sm,
    borderRadius: Radii.md,
  },
  verifiedIconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedInfo: {
    flex: 1,
    gap: 1,
  },
  consumerName: {
    color: Colors.ink,
  },
  consumerEmail: {
    color: Colors.inkMuted,
  },
  consumerStatus: {
    color: Colors.roles.CONSUMER.text,
    fontWeight: '600',
    fontSize: 11,
  },
  submitBtn: {
    backgroundColor: Colors.roles.RETAILER.primary,
    marginTop: Spacing.xs,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  sheetContainer: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    maxHeight: '80%',
    gap: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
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
  emptyPickerBox: {
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  emptyPickerText: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  pickerList: {
    maxHeight: 280,
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineSoft,
  },
  pickerItemLeft: {
    flex: 1,
    gap: 2,
  },
  pickerSerial: {
    color: Colors.roles.RETAILER.primary,
  },
  pickerName: {
    color: Colors.ink,
  },
  pickerPrice: {
    color: Colors.ink,
    fontWeight: '700',
  },
  // Receipt Modal Styles
  receiptContainer: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  receiptIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptTitle: {
    color: Colors.ink,
  },
  receiptSubtitle: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  receiptDetailsBox: {
    width: '100%',
    backgroundColor: Colors.surface2,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  receiptLabel: {
    color: Colors.inkMuted,
  },
  receiptValue: {
    color: Colors.ink,
    fontWeight: '600',
  },
  receiptValueMono: {
    color: Colors.roles.RETAILER.primary,
    fontFamily: 'JetBrainsMono-Bold',
  },
  receiptTotalRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
    paddingTop: Spacing.xs,
    marginTop: 4,
  },
  receiptTotalLabel: {
    color: Colors.ink,
  },
  receiptTotalValue: {
    color: Colors.semanticSuccess,
  },
  receiptActionsCol: {
    width: '100%',
    gap: Spacing.xs,
  },
  receiptActionBtn: {
    backgroundColor: Colors.roles.RETAILER.primary,
  },
});
