import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image as RNImage,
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
import * as ImagePicker from 'expo-image-picker';
import QRCode from 'react-native-qrcode-svg';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { AuthenticatedImage } from '@/components/ui/AuthenticatedImage';
import { manufacturerApi } from '@/api/manufacturer';
import { BatchWithCount, CreatedTwin, Product } from '@/types/api';
import { saveAssetToGallery, shareAsset } from '@/utils/assets';
import { formatDate } from '@/utils/format';

type Step = 1 | 2 | 3 | 4 | 5;

interface PickedImage {
  uri: string;
  width: number;
  height: number;
  mimeType?: string;
  fileName?: string;
}

export default function CreateTwinsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ product_id?: string; batch_id?: string }>();

  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [products, setProducts] = useState<Product[]>([]);
  const [batches, setBatches] = useState<BatchWithCount[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);

  // Form selections
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<BatchWithCount | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [logoImage, setLogoImage] = useState<PickedImage | null>(null);

  // Search filters
  const [productSearch, setProductSearch] = useState<string>('');

  // Generation state
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [mintedTwins, setMintedTwins] = useState<CreatedTwin[] | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Load products and batches
  useEffect(() => {
    let isMounted = true;
    Promise.all([
      manufacturerApi.getProducts({ limit: 100 }),
      manufacturerApi.getBatches({ limit: 100 }),
    ])
      .then(([prodRes, batchRes]) => {
        if (!isMounted) return;
        setProducts(prodRes.products);
        setBatches(batchRes.batches);

        // Pre-select from route params if provided
        if (params.product_id) {
          const matchedProd = prodRes.products.find((p) => p.product_id === params.product_id);
          if (matchedProd) {
            setSelectedProduct(matchedProd);
            setCurrentStep(2);
          }
        }
        if (params.batch_id) {
          const matchedBatch = batchRes.batches.find((b) => b.batch_id === params.batch_id);
          if (matchedBatch) {
            setSelectedBatch(matchedBatch);
            setCurrentStep(3);
          }
        }

        setLoadingData(false);
      })
      .catch((err) => {
        if (isMounted) {
          setLoadingData(false);
          setSubmitError(err?.message || 'Failed to load initial catalog data');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [params.product_id, params.batch_id]);

  // Filtered products
  const filteredProducts = products.filter((p) => {
    if (!productSearch.trim()) return true;
    const term = productSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(term) ||
      p.sku.toLowerCase().includes(term) ||
      p.brand.toLowerCase().includes(term)
    );
  });

  // Filtered batches for the selected product
  const availableBatches = selectedProduct
    ? batches.filter((b) => b.product_id === selectedProduct.product_id)
    : [];

  // Pick Image Handler
  const handlePickLogo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setLogoImage({
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
          mimeType: asset.mimeType || 'image/png',
          fileName: asset.fileName || 'logo.png',
        });
      }
    } catch {
      Alert.alert('Image Picker Error', 'Could not open image library');
    }
  };

  // Submit Twin Creation (Milestone F3)
  const handleMintTwins = async () => {
    if (!selectedProduct || !selectedBatch || !logoImage) {
      Alert.alert('Incomplete Form', 'Please complete all steps before minting.');
      return;
    }

    if (logoImage.width < 512 || logoImage.height < 512) {
      Alert.alert(
        'Resolution Too Low',
        `The selected logo is ${logoImage.width}×${logoImage.height}px. The watermark engine requires at least 512×512px.`
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const formData = new FormData();
      formData.append('product_id', selectedProduct.product_id);
      formData.append('batch_id', selectedBatch.batch_id);
      formData.append('quantity', String(quantity));

      if (Platform.OS === 'web') {
        const response = await fetch(logoImage.uri);
        const blob = await response.blob();
        const file = new File([blob], logoImage.fileName || 'logo.png', {
          type: logoImage.mimeType || 'image/png',
        });
        formData.append('logo', file);
      } else {
        formData.append('logo', {
          uri: logoImage.uri,
          name: logoImage.fileName || 'logo.png',
          type: logoImage.mimeType || 'image/png',
        } as unknown as Blob);
      }

      const res = await manufacturerApi.createTwins(formData);
      setMintedTwins(res.twins);
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error ? err.message : 'Failed to mint digital twins. Please check network.';
      setSubmitError(errorMsg);
      Alert.alert('Minting Error', errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // RESULT VIEW: Successfully Minted Twins
  // ─────────────────────────────────────────────────────────────────────────────
  if (mintedTwins) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.resultScrollContent}>
        {/* Success Header Banner */}
        <View style={styles.successBanner}>
          <View style={styles.successIconCircle}>
            <Ionicons name="checkmark-circle" size={44} color={Colors.successText} />
          </View>
          <Text style={[Typography.displayMd, styles.successTitle]}>
            {mintedTwins.length} Digital {mintedTwins.length === 1 ? 'Twin' : 'Twins'} Minted!
          </Text>
          <Text style={[Typography.bodySm, styles.successSubtitle]}>
            Invisible watermarks embedded & SHA-256 genesis blocks anchored in the provenance ledger.
          </Text>
        </View>

        {/* Product & Batch Summary Card */}
        <Card style={styles.summaryCard} padding="md">
          <View style={styles.summaryRow}>
            <View style={{ flex: 1 }}>
              <Text style={[Typography.eyebrow, styles.summaryLabel]}>PRODUCT</Text>
              <Text style={[Typography.cardTitle, styles.summaryVal]}>{selectedProduct?.name}</Text>
              <Text style={[Typography.caption, styles.summarySub]}>SKU: {selectedProduct?.sku}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[Typography.eyebrow, styles.summaryLabel]}>BATCH</Text>
              <Text style={[Typography.cardTitle, styles.summaryVal]}>{selectedBatch?.batch_no}</Text>
              <Text style={[Typography.caption, styles.summarySub]}>
                Units Minted: {mintedTwins.length}
              </Text>
            </View>
          </View>
        </Card>

        {/* Minted Twins Asset Cards List */}
        <Text style={[Typography.cardTitle, styles.assetsSectionTitle]}>
          Generated Cryptographic Assets ({mintedTwins.length})
        </Text>

        {mintedTwins.map((twin, idx) => (
          <Card key={twin.twin_id} style={styles.twinAssetCard} padding="md">
            <View style={styles.twinCardHeader}>
              <View style={styles.twinSerialRow}>
                <Ionicons name="finger-print-outline" size={16} color={Colors.roles.MANUFACTURER.primary} />
                <Text style={[Typography.cardTitle, styles.serialText]}>{twin.serial_number}</Text>
              </View>
              <View style={styles.codeBadge}>
                <Text style={styles.codeText}>CODE: {twin.twin_code}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Asset Previews Row: Watermark Logo & Fallback QR */}
            <View style={styles.assetsGrid}>
              {/* Watermarked Logo Card */}
              <View style={styles.assetColumn}>
                <Text style={[Typography.eyebrow, styles.assetColumnTitle]}>
                  WATERMARKED BRAND MARK
                </Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setPreviewImageUrl(twin.watermarked_logo_url)}
                  style={styles.imagePreviewWrapper}
                >
                  <AuthenticatedImage
                    url={twin.watermarked_logo_url}
                    style={styles.assetImage}
                    alt="Watermarked Logo"
                  />
                </TouchableOpacity>
                <View style={styles.watermarkMetaRow}>
                  <View style={styles.watermarkTagInline}>
                    <Ionicons name="lock-closed" size={10} color="#ffffff" />
                    <Text style={styles.watermarkTagText}>Embedded · Tap image to expand</Text>
                  </View>
                </View>
                <View style={styles.assetActionRow}>
                  <Button
                    title="Save"
                    variant="secondary"
                    size="sm"
                    onPress={() =>
                      saveAssetToGallery(
                        twin.watermarked_logo_url,
                        `${twin.serial_number}-watermark.png`
                      )
                    }
                    icon={<Ionicons name="download-outline" size={14} color={Colors.ink} />}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="Share"
                    variant="secondary"
                    size="sm"
                    onPress={() =>
                      shareAsset(
                        twin.watermarked_logo_url,
                        `${twin.serial_number}-watermark.png`,
                        `Watermarked Logo for ${twin.serial_number}`
                      )
                    }
                    icon={<Ionicons name="share-outline" size={14} color={Colors.ink} />}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>

              {/* Fallback QR Card */}
              <View style={styles.assetColumn}>
                <Text style={[Typography.eyebrow, styles.assetColumnTitle]}>
                  SIGNED FALLBACK QR
                </Text>
                <View style={styles.imagePreviewWrapper}>
                  {twin.fallback_qr_payload ? (
                    <QRCode
                      value={twin.fallback_qr_payload}
                      size={100}
                      color="#111111"
                      backgroundColor="#ffffff"
                    />
                  ) : (
                    <AuthenticatedImage
                      url={twin.fallback_qr_url}
                      style={styles.assetImage}
                      alt="Fallback QR"
                    />
                  )}
                  <View style={[styles.watermarkTag, { backgroundColor: Colors.roles.MANUFACTURER.primary }]}>
                    <Ionicons name="key" size={10} color="#ffffff" />
                    <Text style={styles.watermarkTagText}>Signed</Text>
                  </View>
                </View>
                <View style={styles.assetActionRow}>
                  <Button
                    title="Save"
                    variant="secondary"
                    size="sm"
                    onPress={() =>
                      saveAssetToGallery(twin.fallback_qr_url, `${twin.serial_number}-qr.png`)
                    }
                    icon={<Ionicons name="download-outline" size={14} color={Colors.ink} />}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="Share"
                    variant="secondary"
                    size="sm"
                    onPress={() =>
                      shareAsset(
                        twin.fallback_qr_url,
                        `${twin.serial_number}-qr.png`,
                        `Signed QR for ${twin.serial_number}`
                      )
                    }
                    icon={<Ionicons name="share-outline" size={14} color={Colors.ink} />}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            {/* View Twin Detail Link */}
            <Button
              title="View Twin Ledger & Chain"
              variant="tertiary"
              size="sm"
              onPress={() => router.push(`/(manufacturer)/twins/${twin.twin_id}` as any)}
              icon={<Ionicons name="shield-checkmark-outline" size={15} color={Colors.ink} />}
            />
          </Card>
        ))}

        {/* Complete and Return Button */}
        <View style={styles.bottomBar}>
          <Button
            title="Done • Back to Twins Catalog"
            variant="primary"
            size="lg"
            onPress={() => router.replace('/(manufacturer)/twins' as any)}
          />
        </View>

        {/* Full-Size Watermarked Logo Modal (unobstructed for viewing / screenshots) */}
        <Modal
          visible={Boolean(previewImageUrl)}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewImageUrl(null)}
        >
          <View style={styles.fullPreviewOverlay}>
            <TouchableOpacity
              onPress={() => setPreviewImageUrl(null)}
              style={styles.fullPreviewCloseBtn}
            >
              <Ionicons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
            {previewImageUrl && (
              <View style={styles.fullPreviewCard}>
                <AuthenticatedImage
                  url={previewImageUrl}
                  style={styles.fullPreviewImage}
                  containerStyle={styles.fullPreviewImageContainer}
                  alt="Full Size Watermarked Logo"
                />
              </View>
            )}
          </View>
        </Modal>
      </ScrollView>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STEPPER FORM VIEW
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => {
            if (currentStep > 1) {
              setCurrentStep((s) => (s - 1) as Step);
            } else {
              router.back();
            }
          }}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.ink} />
        </TouchableOpacity>

        <View style={styles.headerTitleCol}>
          <Text style={[Typography.cardTitle, styles.headerTitle]}>Mint Digital Twins</Text>
          <Text style={[Typography.caption, styles.headerStep]}>Step {currentStep} of 5</Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={22} color={Colors.slate} />
        </TouchableOpacity>
      </View>

      {/* Progress Line */}
      <View style={styles.progressBarTrack}>
        <View style={[styles.progressBarFill, { width: `${(currentStep / 5) * 100}%` }]} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Loading Spinner for Catalog Data */}
        {loadingData ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={Colors.roles.MANUFACTURER.primary} />
            <Text style={[Typography.caption, styles.loadingText]}>
              Loading products & batches...
            </Text>
          </View>
        ) : null}

        {/* STEP 1: PICK PRODUCT */}
        {currentStep === 1 && !loadingData && (
          <View style={styles.stepContainer}>
            <View style={styles.stepIntro}>
              <Text style={[Typography.displayMd, styles.stepTitle]}>1. Select Product</Text>
              <Text style={[Typography.bodySm, styles.stepDesc]}>
                Choose the master catalog item for which you are issuing verifiable digital twins.
              </Text>
            </View>

            <Input
              value={productSearch}
              onChangeText={setProductSearch}
              placeholder="Search by name, SKU, or brand..."
              style={styles.searchInput}
            />

            {filteredProducts.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="cube-outline" size={32} color={Colors.slate} />
                <Text style={[Typography.subhead, styles.emptyText]}>No products found.</Text>
                <Button
                  title="+ Create New Product"
                  variant="primary"
                  size="sm"
                  onPress={() => router.push('/(manufacturer)/products/new')}
                  style={{ marginTop: Spacing.sm }}
                />
              </View>
            ) : (
              filteredProducts.map((p) => {
                const isSelected = selectedProduct?.product_id === p.product_id;
                return (
                  <Card
                    key={p.product_id}
                    style={[styles.selectableCard, isSelected && styles.selectedCard]}
                    padding="md"
                  >
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => setSelectedProduct(p)}
                      style={styles.selectionRow}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={styles.badgeRow}>
                          <Text style={[Typography.eyebrow, styles.skuText]}>{p.sku}</Text>
                          <Badge label={p.category} variant="neutral" />
                        </View>
                        <Text style={[Typography.cardTitle, styles.productName]}>{p.name}</Text>
                        <Text style={[Typography.caption, styles.brandText]}>
                          {p.brand} • ₹{Number(p.mrp).toLocaleString('en-IN')}
                        </Text>
                      </View>
                      <View style={styles.radioCircle}>
                        {isSelected && <View style={styles.radioInner} />}
                      </View>
                    </TouchableOpacity>
                  </Card>
                );
              })
            )}

            <Button
              title="Next: Select Batch"
              variant="primary"
              size="lg"
              disabled={!selectedProduct}
              onPress={() => setCurrentStep(2)}
              style={styles.stepNextBtn}
            />
          </View>
        )}

        {/* STEP 2: PICK BATCH */}
        {currentStep === 2 && !loadingData && (
          <View style={styles.stepContainer}>
            <View style={styles.stepIntro}>
              <Text style={[Typography.displayMd, styles.stepTitle]}>2. Select Production Batch</Text>
              <Text style={[Typography.bodySm, styles.stepDesc]}>
                Associate twins with a registered manufacturing run for {selectedProduct?.name}.
              </Text>
            </View>

            {availableBatches.length === 0 ? (
              <Card style={styles.emptyContainer} padding="lg">
                <Ionicons name="layers-outline" size={32} color={Colors.finOrange} />
                <Text style={[Typography.subhead, styles.emptyText]}>
                  No active batches for this product.
                </Text>
                <Text style={[Typography.caption, { color: Colors.slate, textAlign: 'center' }]}>
                  You need to schedule a batch before minting digital twins.
                </Text>
                <Button
                  title="+ New Batch"
                  variant="primary"
                  size="sm"
                  onPress={() => router.push('/(manufacturer)/batches/new')}
                  style={{ marginTop: Spacing.md }}
                />
              </Card>
            ) : (
              availableBatches.map((b) => {
                const isSelected = selectedBatch?.batch_id === b.batch_id;
                return (
                  <Card
                    key={b.batch_id}
                    style={[styles.selectableCard, isSelected && styles.selectedCard]}
                    padding="md"
                  >
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => setSelectedBatch(b)}
                      style={styles.selectionRow}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={styles.badgeRow}>
                          <Text style={[Typography.cardTitle, styles.productName]}>
                            {b.batch_no}
                          </Text>
                          <Badge label={`${b.planned_quantity} Planned`} variant="neutral" />
                        </View>
                        <Text style={[Typography.caption, styles.brandText]}>
                          Mfg: {formatDate(b.manufactured_on)} • {b.factory_location || 'Factory'}
                        </Text>
                      </View>
                      <View style={styles.radioCircle}>
                        {isSelected && <View style={styles.radioInner} />}
                      </View>
                    </TouchableOpacity>
                  </Card>
                );
              })
            )}

            <Button
              title="Next: Set Quantity"
              variant="primary"
              size="lg"
              disabled={!selectedBatch}
              onPress={() => setCurrentStep(3)}
              style={styles.stepNextBtn}
            />
          </View>
        )}

        {/* STEP 3: QUANTITY SELECTOR */}
        {currentStep === 3 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepIntro}>
              <Text style={[Typography.displayMd, styles.stepTitle]}>3. Quantity to Mint</Text>
              <Text style={[Typography.bodySm, styles.stepDesc]}>
                Specify how many individual physical units will receive watermarked marks (1 to 25).
              </Text>
            </View>

            <Card style={styles.quantityCard} padding="lg">
              <Text style={[Typography.eyebrow, styles.quantityCardLabel]}>TOTAL UNITS</Text>
              <View style={styles.stepperRow}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                  style={[styles.stepperBtn, quantity <= 1 && styles.stepperBtnDisabled]}
                  disabled={quantity <= 1}
                >
                  <Ionicons name="remove" size={24} color={quantity <= 1 ? Colors.slate : Colors.ink} />
                </TouchableOpacity>

                <View style={styles.quantityNumberBox}>
                  <Text style={[Typography.displayLg, styles.quantityNumber]}>{quantity}</Text>
                  <Text style={[Typography.caption, styles.quantityUnitLabel]}>
                    {quantity === 1 ? 'Digital Twin' : 'Digital Twins'}
                  </Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setQuantity((q) => Math.min(25, q + 1))}
                  style={[styles.stepperBtn, quantity >= 25 && styles.stepperBtnDisabled]}
                  disabled={quantity >= 25}
                >
                  <Ionicons name="add" size={24} color={quantity >= 25 ? Colors.slate : Colors.ink} />
                </TouchableOpacity>
              </View>

              {/* Quick Preset Pills */}
              <View style={styles.presetRow}>
                {[1, 5, 10, 25].map((preset) => (
                  <TouchableOpacity
                    key={preset}
                    activeOpacity={0.7}
                    onPress={() => setQuantity(preset)}
                    style={[styles.presetPill, quantity === preset && styles.presetPillActive]}
                  >
                    <Text
                      style={[
                        Typography.bodySm,
                        styles.presetText,
                        quantity === preset && styles.presetTextActive,
                      ]}
                    >
                      {preset} {preset === 1 ? 'unit' : 'units'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Card>

            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={18} color={Colors.roles.MANUFACTURER.primary} />
              <Text style={[Typography.caption, styles.infoBoxText]}>
                Each unit receives a unique 32-bit watermark payload, individual serial number, and cryptographic HMAC-signed QR code.
              </Text>
            </View>

            <Button
              title="Next: Pick Brand Logo"
              variant="primary"
              size="lg"
              onPress={() => setCurrentStep(4)}
              style={styles.stepNextBtn}
            />
          </View>
        )}

        {/* STEP 4: PICK BASE LOGO IMAGE */}
        {currentStep === 4 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepIntro}>
              <Text style={[Typography.displayMd, styles.stepTitle]}>4. Brand Logo Image</Text>
              <Text style={[Typography.bodySm, styles.stepDesc]}>
                Upload the high-res base logo (PNG or JPEG, ≥512×512px). The steganography engine will embed imperceptible watermark pixels into this image.
              </Text>
            </View>

            {logoImage ? (
              <Card style={styles.logoPreviewCard} padding="md">
                <View style={styles.previewContainer}>
                  <RNImage source={{ uri: logoImage.uri }} style={styles.previewImage} resizeMode="contain" />
                </View>

                <View style={styles.resolutionRow}>
                  <View style={styles.resolutionBadge}>
                    <Ionicons
                      name={
                        logoImage.width >= 512 && logoImage.height >= 512
                          ? 'checkmark-circle'
                          : 'alert-circle'
                      }
                      size={16}
                      color={
                        logoImage.width >= 512 && logoImage.height >= 512
                          ? Colors.successText
                          : Colors.errorText
                      }
                    />
                    <Text style={[Typography.caption, styles.resolutionText]}>
                      {logoImage.width} × {logoImage.height} px
                    </Text>
                  </View>
                  <Button
                    title="Change Logo"
                    variant="secondary"
                    size="sm"
                    onPress={handlePickLogo}
                    icon={<Ionicons name="image-outline" size={14} color={Colors.ink} />}
                  />
                </View>

                {logoImage.width < 512 || logoImage.height < 512 ? (
                  <Text style={[Typography.caption, styles.resWarningText]}>
                    ⚠️ Resolution must be at least 512×512px. Please select a larger image.
                  </Text>
                ) : null}
              </Card>
            ) : (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handlePickLogo}
                style={styles.uploadDottedBox}
              >
                <View style={styles.uploadIconCircle}>
                  <Ionicons name="cloud-upload-outline" size={32} color={Colors.roles.MANUFACTURER.primary} />
                </View>
                <Text style={[Typography.cardTitle, styles.uploadTitle]}>
                  Select Base Brand Logo
                </Text>
                <Text style={[Typography.caption, styles.uploadSubtitle]}>
                  Tap to browse photo library (PNG, JPG • Min 512×512px)
                </Text>
                <Button
                  title="Choose from Gallery"
                  variant="secondary"
                  size="sm"
                  onPress={handlePickLogo}
                  style={{ marginTop: Spacing.sm }}
                />
              </TouchableOpacity>
            )}

            <Button
              title="Next: Review & Mint"
              variant="primary"
              size="lg"
              disabled={!logoImage || logoImage.width < 512 || logoImage.height < 512}
              onPress={() => setCurrentStep(5)}
              style={styles.stepNextBtn}
            />
          </View>
        )}

        {/* STEP 5: REVIEW & MINT */}
        {currentStep === 5 && (
          <View style={styles.stepContainer}>
            <View style={styles.stepIntro}>
              <Text style={[Typography.displayMd, styles.stepTitle]}>5. Review & Mint</Text>
              <Text style={[Typography.bodySm, styles.stepDesc]}>
                Confirm your configuration before generating digital twin assets in the cryptographic ledger.
              </Text>
            </View>

            <Card style={styles.reviewCard} padding="md">
              <View style={styles.reviewItem}>
                <Text style={[Typography.eyebrow, styles.reviewLabel]}>PRODUCT</Text>
                <Text style={[Typography.cardTitle, styles.reviewValue]}>{selectedProduct?.name}</Text>
                <Text style={[Typography.caption, styles.reviewSub]}>
                  SKU: {selectedProduct?.sku} • {selectedProduct?.brand}
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.reviewItem}>
                <Text style={[Typography.eyebrow, styles.reviewLabel]}>PRODUCTION BATCH</Text>
                <Text style={[Typography.cardTitle, styles.reviewValue]}>{selectedBatch?.batch_no}</Text>
                <Text style={[Typography.caption, styles.reviewSub]}>
                  Mfg Date: {formatDate(selectedBatch?.manufactured_on || '')} • {selectedBatch?.factory_location}
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.reviewItem}>
                <Text style={[Typography.eyebrow, styles.reviewLabel]}>QUANTITY</Text>
                <Text style={[Typography.cardTitle, styles.reviewValue]}>
                  {quantity} {quantity === 1 ? 'Unit' : 'Units'}
                </Text>
                <Text style={[Typography.caption, styles.reviewSub]}>
                  Will generate {quantity} watermarked brand marks + signed QR codes
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.reviewItem}>
                <Text style={[Typography.eyebrow, styles.reviewLabel]}>BASE LOGO</Text>
                <View style={styles.reviewLogoRow}>
                  {logoImage && (
                    <RNImage source={{ uri: logoImage.uri }} style={styles.reviewThumbnail} resizeMode="cover" />
                  )}
                  <View>
                    <Text style={[Typography.bodySm, styles.reviewValue]}>
                      {logoImage?.fileName || 'logo.png'}
                    </Text>
                    <Text style={[Typography.caption, styles.reviewSub]}>
                      {logoImage?.width} × {logoImage?.height} px
                    </Text>
                  </View>
                </View>
              </View>
            </Card>

            {submitError && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={Colors.errorText} />
                <Text style={[Typography.caption, styles.errorText]}>{submitError}</Text>
              </View>
            )}

            <Button
              title={
                isSubmitting
                  ? 'Minting Twins & Encoding Watermarks...'
                  : `Mint ${quantity} Cryptographic Twins`
              }
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting}
              onPress={handleMintTwins}
              icon={
                !isSubmitting ? (
                  <Ionicons name="sparkles" size={18} color="#ffffff" />
                ) : undefined
              }
              style={styles.mintBtn}
            />
          </View>
        )}
      </ScrollView>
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
  closeBtn: {
    padding: 6,
  },
  headerTitleCol: {
    alignItems: 'center',
  },
  headerTitle: {
    color: Colors.ink,
  },
  headerStep: {
    color: Colors.slate,
    marginTop: 2,
  },
  progressBarTrack: {
    height: 3,
    backgroundColor: Colors.hairline,
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.roles.MANUFACTURER.primary,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl + 20,
  },
  resultScrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl + 30,
  },
  centerBox: {
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  loadingText: {
    color: Colors.slate,
  },
  stepContainer: {
    gap: Spacing.sm,
  },
  stepIntro: {
    marginBottom: Spacing.sm,
  },
  stepTitle: {
    color: Colors.ink,
  },
  stepDesc: {
    color: Colors.slate,
    marginTop: 4,
  },
  searchInput: {
    marginBottom: Spacing.sm,
  },
  selectableCard: {
    marginBottom: Spacing.sm,
    borderWidth: 1.5,
    borderColor: Colors.hairline,
  },
  selectedCard: {
    borderColor: Colors.roles.MANUFACTURER.primary,
    backgroundColor: '#ffffff',
  },
  selectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  skuText: {
    color: Colors.slate,
  },
  productName: {
    color: Colors.ink,
  },
  brandText: {
    color: Colors.slate,
    marginTop: 2,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.roles.MANUFACTURER.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: Spacing.sm,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.roles.MANUFACTURER.primary,
  },
  emptyContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  emptyText: {
    color: Colors.ink,
    marginTop: Spacing.xs,
  },
  stepNextBtn: {
    marginTop: Spacing.md,
  },
  quantityCard: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  quantityCardLabel: {
    color: Colors.slate,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    marginVertical: Spacing.md,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.hairline,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperBtnDisabled: {
    opacity: 0.4,
  },
  quantityNumberBox: {
    alignItems: 'center',
    minWidth: 120,
  },
  quantityNumber: {
    color: Colors.roles.MANUFACTURER.primary,
    fontWeight: '800',
  },
  quantityUnitLabel: {
    color: Colors.slate,
    marginTop: 2,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: Spacing.sm,
  },
  presetPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Colors.hairline,
    backgroundColor: Colors.surface2,
  },
  presetPillActive: {
    borderColor: Colors.roles.MANUFACTURER.primary,
    backgroundColor: Colors.roles.MANUFACTURER.soft,
  },
  presetText: {
    color: Colors.ink,
    fontSize: 12,
  },
  presetTextActive: {
    color: Colors.roles.MANUFACTURER.text,
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.roles.MANUFACTURER.soft,
    padding: Spacing.sm,
    borderRadius: Radii.md,
  },
  infoBoxText: {
    flex: 1,
    color: Colors.roles.MANUFACTURER.text,
  },
  uploadDottedBox: {
    borderWidth: 2,
    borderColor: Colors.hairline,
    borderStyle: 'dashed',
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  uploadIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.roles.MANUFACTURER.soft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  uploadTitle: {
    color: Colors.ink,
  },
  uploadSubtitle: {
    color: Colors.slate,
    textAlign: 'center',
    marginTop: 4,
  },
  logoPreviewCard: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  previewContainer: {
    width: '100%',
    height: 180,
    backgroundColor: '#ffffff',
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  previewImage: {
    width: '90%',
    height: '90%',
  },
  resolutionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  resolutionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  resolutionText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  resWarningText: {
    color: Colors.errorText,
    marginTop: 4,
  },
  reviewCard: {
    gap: Spacing.sm,
  },
  reviewItem: {
    gap: 2,
  },
  reviewLabel: {
    color: Colors.slate,
  },
  reviewValue: {
    color: Colors.ink,
  },
  reviewSub: {
    color: Colors.slate,
  },
  reviewLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 4,
  },
  reviewThumbnail: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairline,
    marginVertical: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.errorBg,
    borderColor: Colors.errorBorder,
    borderWidth: 1,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    marginTop: Spacing.sm,
  },
  errorText: {
    flex: 1,
    color: Colors.errorText,
  },
  mintBtn: {
    marginTop: Spacing.md,
  },
  // Result Styles
  successBanner: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    gap: 6,
  },
  successIconCircle: {
    marginBottom: 4,
  },
  successTitle: {
    color: Colors.ink,
    textAlign: 'center',
  },
  successSubtitle: {
    color: Colors.slate,
    textAlign: 'center',
    maxWidth: 320,
  },
  summaryCard: {
    marginBottom: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    color: Colors.slate,
  },
  summaryVal: {
    color: Colors.ink,
    marginTop: 2,
  },
  summarySub: {
    color: Colors.slate,
    marginTop: 2,
  },
  assetsSectionTitle: {
    color: Colors.ink,
    marginBottom: Spacing.sm,
  },
  twinAssetCard: {
    marginBottom: Spacing.md,
  },
  twinCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  twinSerialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  serialText: {
    fontFamily: 'JetBrainsMono-Bold',
    fontWeight: '700',
    color: Colors.ink,
  },
  codeBadge: {
    backgroundColor: Colors.surface2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  codeText: {
    fontSize: 11,
    fontFamily: 'JetBrainsMono-Bold',
    color: Colors.slate,
  },
  assetsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginVertical: Spacing.xs,
  },
  assetColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  assetColumnTitle: {
    color: Colors.slate,
    fontSize: 9,
    textAlign: 'center',
  },
  imagePreviewWrapper: {
    width: '100%',
    height: 120,
    backgroundColor: '#ffffff',
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.hairline,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  assetImage: {
    width: '90%',
    height: '90%',
  },
  watermarkTag: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: Colors.ink,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  watermarkTagText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '600',
  },
  watermarkMetaRow: {
    width: '100%',
    alignItems: 'center',
  },
  watermarkTagInline: {
    backgroundColor: Colors.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  assetActionRow: {
    flexDirection: 'row',
    gap: 6,
    width: '100%',
  },
  bottomBar: {
    marginTop: Spacing.lg,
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
