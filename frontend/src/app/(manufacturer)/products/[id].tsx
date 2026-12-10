import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { SpecList } from '@/components/ui/SpecList';
import { manufacturerApi } from '@/api/manufacturer';
import { Product, ProductStats, UpdateProductDto } from '@/types/api';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';
import { runCascadeDeleteWithPrompt, showNotice } from '@/utils/confirm';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [product, setProduct] = useState<Product | null>(null);
  const [stats, setStats] = useState<ProductStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Edit Modal State
  const [editModalVisible, setEditModalVisible] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>('');
  const [editMrp, setEditMrp] = useState<string>('');
  const [editMaterial, setEditMaterial] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [deletingProduct, setDeletingProduct] = useState<boolean>(false);

  useEffect(() => {
    if (!id) return;
    let isMounted = true;
    manufacturerApi
      .getProduct(id)
      .then((data) => {
        if (!isMounted) return;
        setProduct(data.product);
        setStats(data.stats);
        setEditName(data.product.name);
        setEditMrp(String(data.product.mrp));
        setEditMaterial(data.product.material || '');
        setEditDescription(data.product.description || '');
        setLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        setErrorMessage(getApiErrorMessage(err));
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleSaveEdit = async () => {
    if (!id || !product) return;
    const parsedMrp = parseFloat(editMrp.trim());
    if (isNaN(parsedMrp) || parsedMrp < 0) {
      if (Platform.OS === 'web') {
        window.alert('Please enter a valid MRP');
      } else {
        Alert.alert('Validation Error', 'Please enter a valid MRP');
      }
      return;
    }

    const payload: UpdateProductDto = {
      name: editName.trim() || undefined,
      mrp: parsedMrp,
      material: editMaterial.trim() || undefined,
      description: editDescription.trim() || undefined,
    };

    setSavingEdit(true);
    try {
      const updated = await manufacturerApi.updateProduct(id, payload);
      setProduct(updated);
      setEditModalVisible(false);
      if (Platform.OS === 'web') {
        window.alert('Product updated successfully!');
      } else {
        Alert.alert('Success', 'Product updated successfully!');
      }
    } catch (err) {
      const msg = getApiErrorMessage(err);
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Update Failed', msg);
      }
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.roles.MANUFACTURER.primary} />
        <Text style={[Typography.caption, styles.loadingText]}>Loading product details...</Text>
      </View>
    );
  }

  if (errorMessage || !product) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.semanticError} />
        <Text style={[Typography.headline, styles.errorTitle]}>Product Not Found</Text>
        <Text style={[Typography.bodySm, styles.errorText]}>{errorMessage || 'Unknown error'}</Text>
        <Button
          title="Back to Products"
          variant="secondary"
          onPress={() => router.back()}
          style={{ marginTop: Spacing.md }}
        />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Top Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={8}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.ink} />
        </Pressable>
        <View style={styles.headerTitleCol}>
          <Text style={[Typography.headline, styles.title]} numberOfLines={1}>
            {product.name}
          </Text>
          <Text style={[Typography.caption, styles.subtitle]}>{product.sku}</Text>
        </View>
        <Button
          title="Edit"
          variant="secondary"
          size="sm"
          onPress={() => setEditModalVisible(true)}
          icon={<Ionicons name="pencil-outline" size={14} color={Colors.ink} />}
        />
      </View>

      {/* Main Product Identity Card */}
      <Card style={styles.card} padding="lg">
        <View style={styles.badgeRow}>
          <Text style={[Typography.eyebrow, styles.skuTag]}>{product.sku}</Text>
          <Badge label={product.category} variant="neutral" />
        </View>

        <Text style={[Typography.displayMd, styles.productName]}>{product.name}</Text>
        <Text style={[Typography.subhead, styles.brandName]}>{product.brand}</Text>

        <View style={styles.divider} />

        <View style={styles.priceRow}>
          <View>
            <Text style={[Typography.eyebrow, styles.priceLabel]}>MAXIMUM RETAIL PRICE</Text>
            <Text style={[Typography.displayMd, styles.priceValue]}>
              {formatCurrency(product.mrp, product.currency)}
            </Text>
          </View>
          <Badge label={product.currency} variant="neutral" />
        </View>
      </Card>

      {/* Digital Twins Unit Stats Card */}
      <Card style={styles.card} padding="md">
        <Text style={[Typography.eyebrow, styles.statsSectionTitle]}>
          DIGITAL TWINS LIFECYCLE STATS
        </Text>
        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <Text style={[Typography.displayMd, styles.statNumber]}>
              {stats?.twins_total ?? 0}
            </Text>
            <Text style={[Typography.caption, styles.statLabel]}>Twins Created</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCol}>
            <Text style={[Typography.displayMd, { color: Colors.roles.RETAILER.primary }]}>
              {stats?.in_retail ?? 0}
            </Text>
            <Text style={[Typography.caption, styles.statLabel]}>In Retail</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCol}>
            <Text style={[Typography.displayMd, { color: Colors.semanticSuccess }]}>
              {stats?.sold ?? 0}
            </Text>
            <Text style={[Typography.caption, styles.statLabel]}>Sold to Users</Text>
          </View>
        </View>
      </Card>

      {/* Technical Specifications */}
      <Card style={styles.card} padding="md">
        <Text style={[Typography.cardTitle, styles.sectionTitle]}>
          Technical Specifications
        </Text>
        <SpecList specs={product.specs} />
      </Card>

      {/* Materials & Description */}
      <Card style={styles.card} padding="md">
        <Text style={[Typography.cardTitle, styles.sectionTitle]}>
          Materials & Description
        </Text>

        {product.material ? (
          <View style={styles.infoRow}>
            <Text style={[Typography.eyebrow, styles.infoLabel]}>MATERIAL</Text>
            <Text style={[Typography.body, styles.infoValue]}>{product.material}</Text>
          </View>
        ) : null}

        {product.description ? (
          <View style={styles.infoRow}>
            <Text style={[Typography.eyebrow, styles.infoLabel]}>DESCRIPTION</Text>
            <Text style={[Typography.body, styles.infoValue]}>{product.description}</Text>
          </View>
        ) : null}

        <View style={styles.infoRow}>
          <Text style={[Typography.eyebrow, styles.infoLabel]}>CREATED ON</Text>
          <Text style={[Typography.bodySm, styles.infoValue]}>
            {formatDate(product.created_at)}
          </Text>
        </View>
      </Card>

      {/* Quick Action: Create Batch & Delete Product */}
      <View style={styles.actionContainer}>
        <Button
          title="Create Batch for This Product"
          variant="primary"
          size="lg"
          onPress={() =>
            router.push({
              pathname: '/(manufacturer)/batches/new',
              params: { product_id: product.product_id },
            })
          }
          icon={<Ionicons name="layers-outline" size={20} color="#ffffff" />}
        />
        <Button
          title={`Delete Product (${stats?.twins_total ?? 0} Twins)`}
          variant="danger"
          size="md"
          loading={deletingProduct}
          onPress={() => {
            runCascadeDeleteWithPrompt({
              title: 'Delete Product from Database?',
              message: `Permanently remove "${product.name}" (${product.sku}), all its batches, ${stats?.twins_total ?? 0} minted digital twin(s), lifecycle events, scan logs, and watermark/QR files?`,
              confirmLabel: 'Delete Product',
              onBusyChange: setDeletingProduct,
              performDelete: (force) => manufacturerApi.deleteProduct(product.product_id, { force }),
              onSuccess: (res) => {
                showNotice(
                  'Product Deleted',
                  `Removed ${res.sku} (${res.deleted_batches} batches, ${res.deleted_twins} twins).`
                );
                router.replace('/(manufacturer)/(tabs)/products' as any);
              },
            });
          }}
          icon={<Ionicons name="trash-outline" size={18} color="#ffffff" />}
        />
      </View>

      {/* Edit Product Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Card style={styles.modalCard} padding="lg">
            <View style={styles.modalHeader}>
              <Text style={[Typography.headline, styles.modalTitle]}>Edit Product</Text>
              <Pressable onPress={() => setEditModalVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={24} color={Colors.ink} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalFormContent}>
              <Input
                label="PRODUCT NAME"
                value={editName}
                onChangeText={setEditName}
              />
              <Input
                label="MRP (INR)"
                value={editMrp}
                onChangeText={setEditMrp}
                keyboardType="numeric"
              />
              <Input
                label="PRIMARY MATERIAL"
                value={editMaterial}
                onChangeText={setEditMaterial}
              />
              <Input
                label="DESCRIPTION"
                value={editDescription}
                onChangeText={setEditDescription}
                multiline
                numberOfLines={3}
              />

              <View style={styles.modalActionsRow}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  size="md"
                  onPress={() => setEditModalVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Save Changes"
                  variant="primary"
                  size="md"
                  loading={savingEdit}
                  onPress={handleSaveEdit}
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
    flex: 1,
    gap: 2,
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.inkMuted,
  },
  card: {
    gap: Spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  skuTag: {
    color: Colors.roles.MANUFACTURER.text,
  },
  productName: {
    color: Colors.ink,
    marginTop: 2,
  },
  brandName: {
    color: Colors.inkMuted,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  priceLabel: {
    color: Colors.inkSubtle,
    marginBottom: 2,
  },
  priceValue: {
    color: Colors.ink,
  },
  statsSectionTitle: {
    color: Colors.inkSubtle,
    marginBottom: Spacing.xs,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statCol: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
  },
  statNumber: {
    color: Colors.ink,
  },
  statLabel: {
    color: Colors.inkMuted,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: Colors.hairlineSoft,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  infoRow: {
    gap: 3,
  },
  infoLabel: {
    color: Colors.inkSubtle,
  },
  infoValue: {
    color: Colors.ink,
  },
  actionContainer: {
    marginTop: Spacing.xs,
    gap: Spacing.sm,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.canvas,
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
    marginTop: Spacing.sm,
  },
  errorText: {
    color: Colors.inkMuted,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    color: Colors.ink,
  },
  modalFormContent: {
    gap: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
});
