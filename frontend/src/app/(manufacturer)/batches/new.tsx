import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { manufacturerApi } from '@/api/manufacturer';
import { Product, CreateBatchDto } from '@/types/api';
import { getApiErrorMessage } from '@/utils/errors';

export default function NewBatchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ product_id?: string }>();

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const [selectedProductId, setSelectedProductId] = useState<string>(params.product_id || '');

  // Form Fields
  const [batchNo, setBatchNo] = useState<string>('');
  const [plannedQty, setPlannedQty] = useState<string>('50');
  const [manufacturedOn, setManufacturedOn] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0]; // YYYY-MM-DD
  });
  const [factoryLocation, setFactoryLocation] = useState<string>('Jodhpur Facility, Unit 1');
  const [notes, setNotes] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    manufacturerApi
      .getProducts({ limit: 100 })
      .then((res) => {
        setProducts(res.products);
        if (!selectedProductId && res.products.length > 0) {
          setSelectedProductId(res.products[0].product_id);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingProducts(false));
  }, [selectedProductId]);

  const generateBatchNo = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    setBatchNo(`B-${year}-${month}-${rand}`);
  };

  const handleSubmit = async () => {
    setErrorMessage(null);

    if (!selectedProductId) {
      setErrorMessage('Please select a target product for this batch');
      return;
    }

    const trimmedBatchNo = batchNo.trim();
    if (!trimmedBatchNo) {
      setErrorMessage('Batch number is required (e.g. B-2026-11-A)');
      return;
    }

    const qty = parseInt(plannedQty.trim(), 10);
    if (isNaN(qty) || qty <= 0) {
      setErrorMessage('Planned quantity must be a positive number');
      return;
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(manufacturedOn.trim())) {
      setErrorMessage('Manufacture date must be formatted YYYY-MM-DD (e.g. 2026-11-22)');
      return;
    }

    const payload: CreateBatchDto = {
      product_id: selectedProductId,
      batch_no: trimmedBatchNo,
      planned_quantity: qty,
      manufactured_on: manufacturedOn.trim(),
      factory_location: factoryLocation.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    setSubmitting(true);
    try {
      await manufacturerApi.createBatch(payload);
      if (Platform.OS === 'web') {
        window.alert(`Batch "${trimmedBatchNo}" created successfully!`);
      } else {
        Alert.alert('Success', `Batch "${trimmedBatchNo}" created successfully!`);
      }
      router.back();
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.ink} />
          </Pressable>
          <View style={styles.headerTitleCol}>
            <Text style={[Typography.headline, styles.title]}>New Batch</Text>
            <Text style={[Typography.caption, styles.subtitle]}>
              Schedule a production manufacturing run
            </Text>
          </View>
        </View>

        {/* Inline Error Banner */}
        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={Colors.verdict.FAKE} />
            <Text style={[Typography.bodySm, styles.errorBannerText]}>
              {errorMessage}
            </Text>
          </View>
        ) : null}

        {/* Product Picker Card */}
        <Card style={styles.card} padding="lg">
          <Text style={[Typography.cardTitle, styles.sectionTitle]}>
            1. Select Master Product *
          </Text>

          {loadingProducts ? (
            <ActivityIndicator size="small" color={Colors.roles.MANUFACTURER.primary} />
          ) : products.length === 0 ? (
            <View style={styles.noProductsBox}>
              <Text style={[Typography.bodySm, styles.noProductsText]}>
                No products found. You must create a product before scheduling a batch.
              </Text>
              <Button
                title="+ Create Product"
                variant="secondary"
                size="sm"
                onPress={() => router.push('/(manufacturer)/products/new')}
                style={{ marginTop: Spacing.xs }}
              />
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.productPickerScroll}
            >
              {products.map((p) => {
                const isSelected = selectedProductId === p.product_id;
                return (
                  <Pressable
                    key={p.product_id}
                    onPress={() => setSelectedProductId(p.product_id)}
                    style={[
                      styles.productOptionCard,
                      isSelected && styles.productOptionCardSelected,
                    ]}
                  >
                    <View style={styles.productOptionHeader}>
                      <Badge label={p.category} variant="neutral" />
                      {isSelected && (
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color={Colors.roles.MANUFACTURER.primary}
                        />
                      )}
                    </View>
                    <Text style={[Typography.caption, styles.skuCode]}>{p.sku}</Text>
                    <Text style={[Typography.subhead, styles.optionProductName]} numberOfLines={2}>
                      {p.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </Card>

        {/* Batch Details Card */}
        <Card style={styles.card} padding="lg">
          <View style={styles.batchNoHeaderRow}>
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>
              2. Batch Specifications
            </Text>
            <Button
              title="Auto-Gen"
              variant="tertiary"
              size="sm"
              onPress={generateBatchNo}
              icon={<Ionicons name="sparkles-outline" size={14} color={Colors.finOrange} />}
            />
          </View>

          <Input
            label="BATCH NUMBER / CODE *"
            placeholder="e.g. B-2026-11-A"
            value={batchNo}
            onChangeText={setBatchNo}
            hint="Unique identifier for this factory lot"
          />

          <Input
            label="PLANNED QUANTITY (UNITS) *"
            placeholder="e.g. 50"
            value={plannedQty}
            onChangeText={setPlannedQty}
            keyboardType="number-pad"
            hint="Number of physical units to be manufactured"
          />

          <Input
            label="MANUFACTURE DATE (YYYY-MM-DD) *"
            placeholder="e.g. 2026-11-22"
            value={manufacturedOn}
            onChangeText={setManufacturedOn}
            hint="Date of assembly / quality inspection"
          />

          <Input
            label="FACTORY LOCATION"
            placeholder="e.g. Jodhpur Facility, Unit 1"
            value={factoryLocation}
            onChangeText={setFactoryLocation}
          />

          <Input
            label="PRODUCTION NOTES"
            placeholder="e.g. Special anniversary lot, sapphire glass batch #44"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={2}
          />
        </Card>

        {/* Submit Button */}
        <View style={styles.submitSection}>
          <Button
            title="Create Production Batch"
            variant="primary"
            size="lg"
            loading={submitting}
            onPress={handleSubmit}
            icon={<Ionicons name="checkmark-circle-outline" size={20} color="#ffffff" />}
          />
        </View>
      </ScrollView>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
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
    color: Colors.inkMuted,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorBg,
    borderColor: Colors.errorBorder,
    borderWidth: 1,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    gap: Spacing.xs,
  },
  errorBannerText: {
    color: Colors.errorText,
    flex: 1,
    fontWeight: '500',
  },
  card: {
    gap: Spacing.md,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  noProductsBox: {
    padding: Spacing.md,
    backgroundColor: Colors.surface2,
    borderRadius: Radii.md,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  noProductsText: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  productPickerScroll: {
    gap: Spacing.sm,
    paddingVertical: Spacing.xxs,
  },
  productOptionCard: {
    width: 170,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.hairline,
    gap: 4,
  },
  productOptionCardSelected: {
    borderColor: Colors.roles.MANUFACTURER.primary,
    backgroundColor: '#f5f3ff',
  },
  productOptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skuCode: {
    color: Colors.roles.MANUFACTURER.text,
    marginTop: 2,
  },
  optionProductName: {
    color: Colors.ink,
    fontSize: 14,
    lineHeight: 18,
  },
  batchNoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  submitSection: {
    marginTop: Spacing.xs,
  },
});
