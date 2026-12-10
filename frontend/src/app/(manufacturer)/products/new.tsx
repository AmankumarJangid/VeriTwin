import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { manufacturerApi } from '@/api/manufacturer';
import { ProductCategory, CreateProductDto } from '@/types/api';
import { getApiErrorMessage } from '@/utils/errors';

const CATEGORIES: ProductCategory[] = ['WATCH', 'APPAREL', 'FOOTWEAR', 'ACCESSORY', 'OTHER'];

const CATEGORY_PRESETS: Record<ProductCategory, string[]> = {
  WATCH: ['case_mm', 'movement', 'water_resistance_m', 'dial_color', 'glass_type'],
  APPAREL: ['size', 'fit', 'weave', 'fabric_blend', 'care_instructions'],
  FOOTWEAR: ['upper_material', 'sole_material', 'closure', 'weight_g'],
  ACCESSORY: ['dimensions', 'finish', 'weight', 'hardware'],
  OTHER: ['model_year', 'origin_country', 'certification'],
};

interface SpecRow {
  id: string;
  key: string;
  value: string;
}

export default function NewProductScreen() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [sku, setSku] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [brand, setBrand] = useState<string>(user?.organization_name || 'Aurelia Watches');
  const [category, setCategory] = useState<ProductCategory>('WATCH');
  const [mrp, setMrp] = useState<string>('');
  const [material, setMaterial] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  // Dynamic specs rows
  const [specRows, setSpecRows] = useState<SpecRow[]>([
    { id: '1', key: 'case_mm', value: '42' },
    { id: '2', key: 'movement', value: 'Automatic' },
  ]);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const addPresetSpec = (presetKey: string) => {
    // Avoid duplicate keys
    if (specRows.some((r) => r.key === presetKey)) return;
    setSpecRows((prev) => [
      ...prev,
      { id: Date.now().toString() + Math.random().toString(), key: presetKey, value: '' },
    ]);
  };

  const addCustomSpec = () => {
    setSpecRows((prev) => [
      ...prev,
      { id: Date.now().toString(), key: '', value: '' },
    ]);
  };

  const updateSpecKey = (id: string, newKey: string) => {
    setSpecRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, key: newKey.trim() } : r))
    );
  };

  const updateSpecValue = (id: string, newVal: string) => {
    setSpecRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, value: newVal } : r))
    );
  };

  const removeSpec = (id: string) => {
    setSpecRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSubmit = async () => {
    setErrorMessage(null);

    // Validation
    const trimmedSku = sku.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedBrand = brand.trim();
    const parsedMrp = parseFloat(mrp.trim());

    if (!trimmedSku) {
      setErrorMessage('SKU code is required (e.g. WCH-CHR-002)');
      return;
    }
    if (!trimmedName) {
      setErrorMessage('Product name is required');
      return;
    }
    if (!trimmedBrand) {
      setErrorMessage('Brand name is required');
      return;
    }
    if (isNaN(parsedMrp) || parsedMrp < 0) {
      setErrorMessage('Please enter a valid non-negative MRP');
      return;
    }

    // Assemble specs dictionary
    const specsRecord: Record<string, unknown> = {};
    for (const r of specRows) {
      if (r.key.trim() && r.value.trim()) {
        const numVal = Number(r.value.trim());
        specsRecord[r.key.trim()] = isNaN(numVal) ? r.value.trim() : numVal;
      }
    }

    const payload: CreateProductDto = {
      sku: trimmedSku,
      name: trimmedName,
      brand: trimmedBrand,
      category,
      mrp: parsedMrp,
      currency: 'INR',
      material: material.trim() || undefined,
      description: description.trim() || undefined,
      specs: specsRecord,
    };

    setSubmitting(true);
    try {
      await manufacturerApi.createProduct(payload);
      if (Platform.OS === 'web') {
        window.alert(`Product "${trimmedName}" created successfully!`);
      } else {
        Alert.alert('Success', `Product "${trimmedName}" created successfully!`);
      }
      router.back();
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setErrorMessage(msg);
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
        {/* Top Header with Back Navigation */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.ink} />
          </Pressable>
          <View style={styles.headerTitleCol}>
            <Text style={[Typography.headline, styles.title]}>New Product</Text>
            <Text style={[Typography.caption, styles.subtitle]}>
              Create a master product specification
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

        {/* Basic Information Card */}
        <Card style={styles.card} padding="lg">
          <Text style={[Typography.cardTitle, styles.sectionHeader]}>
            General Information
          </Text>

          <Input
            label="SKU / MODEL CODE *"
            placeholder="e.g. WCH-CHR-002"
            value={sku}
            onChangeText={(val) => setSku(val.toUpperCase())}
            autoCapitalize="characters"
            hint="Unique stock-keeping unit identifier"
          />

          <Input
            label="PRODUCT NAME *"
            placeholder="e.g. Chrono Classic 42"
            value={name}
            onChangeText={setName}
          />

          <Input
            label="BRAND *"
            placeholder="e.g. Aurelia Watches"
            value={brand}
            onChangeText={setBrand}
          />

          {/* Category Picker */}
          <View style={styles.categoryContainer}>
            <Text style={[Typography.eyebrow, styles.categoryLabel]}>CATEGORY *</Text>
            <View style={styles.categoryChipsRow}>
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.categoryChip,
                      isSelected && styles.categoryChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        Typography.caption,
                        styles.categoryChipText,
                        isSelected && styles.categoryChipTextSelected,
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Input
            label="MRP (INR) *"
            placeholder="e.g. 24999.00"
            value={mrp}
            onChangeText={setMrp}
            keyboardType="numeric"
            hint="Maximum Retail Price in Indian Rupees"
          />

          <Input
            label="PRIMARY MATERIAL"
            placeholder="e.g. 316L Stainless Steel, Sapphire crystal"
            value={material}
            onChangeText={setMaterial}
          />

          <Input
            label="DESCRIPTION"
            placeholder="Detailed description of craftsmanship, heritage, and warranty..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />
        </Card>

        {/* Dynamic Key-Value Specs Card */}
        <Card style={styles.card} padding="lg">
          <View style={styles.specsHeaderRow}>
            <View>
              <Text style={[Typography.cardTitle, styles.sectionHeader]}>
                Technical Specifications
              </Text>
              <Text style={[Typography.caption, styles.specsSubtitle]}>
                Add dynamic specs embedded in each digital twin
              </Text>
            </View>
            <Button
              title="+ Add Spec"
              variant="secondary"
              size="sm"
              onPress={addCustomSpec}
            />
          </View>

          {/* Presets Chips for Chosen Category */}
          <View style={styles.presetsWrapper}>
            <Text style={[Typography.eyebrow, styles.presetsLabel]}>
              SUGGESTED FOR {category}:
            </Text>
            <View style={styles.presetsChipsRow}>
              {CATEGORY_PRESETS[category].map((preset) => {
                const isAdded = specRows.some((r) => r.key === preset);
                return (
                  <Pressable
                    key={preset}
                    onPress={() => addPresetSpec(preset)}
                    disabled={isAdded}
                    style={[styles.presetChip, isAdded && styles.presetChipDisabled]}
                  >
                    <Text
                      style={[
                        Typography.caption,
                        styles.presetChipText,
                        isAdded && styles.presetChipTextDisabled,
                      ]}
                    >
                      {isAdded ? `✓ ${preset}` : `+ ${preset}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Specs Rows Editor */}
          <View style={styles.specsRowsContainer}>
            {specRows.map((row) => (
              <View key={row.id} style={styles.specRow}>
                <View style={styles.specKeyCol}>
                  <Input
                    placeholder="Attribute (e.g. case_mm)"
                    value={row.key}
                    onChangeText={(val) => updateSpecKey(row.id, val)}
                  />
                </View>
                <View style={styles.specValCol}>
                  <Input
                    placeholder="Value (e.g. 42)"
                    value={row.value}
                    onChangeText={(val) => updateSpecValue(row.id, val)}
                  />
                </View>
                <Pressable
                  onPress={() => removeSpec(row.id)}
                  style={styles.deleteSpecBtn}
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={18} color={Colors.semanticError} />
                </Pressable>
              </View>
            ))}

            {specRows.length === 0 && (
              <Text style={[Typography.caption, styles.emptySpecsText]}>
                No specifications added. Tap suggestions above or &apos;+ Add Spec&apos;.
              </Text>
            )}
          </View>
        </Card>

        {/* Submit Action */}
        <View style={styles.submitSection}>
          <Button
            title="Create Product"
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
  sectionHeader: {
    color: Colors.ink,
  },
  categoryContainer: {
    gap: Spacing.xxs,
  },
  categoryLabel: {
    color: Colors.inkMuted,
    marginBottom: 2,
  },
  categoryChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  categoryChip: {
    paddingVertical: 7,
    paddingHorizontal: Spacing.sm + 2,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  categoryChipSelected: {
    backgroundColor: Colors.roles.MANUFACTURER.primary,
    borderColor: Colors.roles.MANUFACTURER.primary,
  },
  categoryChipText: {
    color: Colors.inkMuted,
    fontWeight: '500',
  },
  categoryChipTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  specsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  specsSubtitle: {
    color: Colors.inkMuted,
    marginTop: 2,
  },
  presetsWrapper: {
    gap: Spacing.xs,
    backgroundColor: Colors.surface2,
    padding: Spacing.sm,
    borderRadius: Radii.md,
  },
  presetsLabel: {
    color: Colors.inkSubtle,
    fontSize: 11,
  },
  presetsChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  presetChip: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.pill,
    paddingVertical: 4,
    paddingHorizontal: Spacing.sm,
  },
  presetChipDisabled: {
    opacity: 0.5,
  },
  presetChipText: {
    color: Colors.roles.MANUFACTURER.text,
    fontWeight: '600',
    fontSize: 11,
  },
  presetChipTextDisabled: {
    color: Colors.inkSubtle,
  },
  specsRowsContainer: {
    gap: Spacing.xs,
  },
  specRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  specKeyCol: {
    flex: 1,
  },
  specValCol: {
    flex: 1,
  },
  deleteSpecBtn: {
    padding: Spacing.xs,
  },
  emptySpecsText: {
    color: Colors.inkSubtle,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: Spacing.sm,
  },
  submitSection: {
    marginTop: Spacing.xs,
  },
});
