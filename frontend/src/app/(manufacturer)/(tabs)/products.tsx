import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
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
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { manufacturerApi } from '@/api/manufacturer';
import { Product, ProductCategory } from '@/types/api';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';
import { runCascadeDeleteWithPrompt, showNotice } from '@/utils/confirm';

const CATEGORIES: { label: string; value?: ProductCategory }[] = [
  { label: 'All' },
  { label: 'Watches', value: 'WATCH' },
  { label: 'Apparel', value: 'APPAREL' },
  { label: 'Footwear', value: 'FOOTWEAR' },
  { label: 'Accessory', value: 'ACCESSORY' },
  { label: 'Other', value: 'OTHER' },
];

export default function ProductsListScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | undefined>(undefined);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    try {
      const res = await manufacturerApi.getProducts({
        q: searchQuery.trim() || undefined,
        category: selectedCategory,
      });
      setProducts(res.products);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchQuery, selectedCategory]);

  useFocusEffect(
    useCallback(() => {
      loadProducts();
    }, [loadProducts])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadProducts();
  };

  const handleDeleteProduct = (product: Product) => {
    runCascadeDeleteWithPrompt({
      title: 'Delete Product Master?',
      message: `Permanently delete "${product.name}" (${product.sku}) along with ALL of its batches, minted digital twins, lifecycle events, scan logs, and watermark/QR files?`,
      confirmLabel: 'Delete Product',
      onBusyChange: (busy) => setDeletingId(busy ? product.product_id : null),
      performDelete: (force) => manufacturerApi.deleteProduct(product.product_id, { force }),
      onSuccess: (res) => {
        setProducts((prev) => prev.filter((p) => p.product_id !== product.product_id));
        showNotice(
          'Product Deleted',
          `Removed ${res.sku} (${res.deleted_batches} batches, ${res.deleted_twins} twins).`
        );
      },
    });
  };

  const renderProductItem = ({ item }: { item: Product }) => {
    const specsCount = item.specs ? Object.keys(item.specs).length : 0;

    return (
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/(manufacturer)/products/[id]',
            params: { id: item.product_id },
          })
        }
        style={({ pressed }) => [
          styles.itemWrapper,
          pressed && styles.itemWrapperPressed,
        ]}
      >
        <Card style={styles.productCard} padding="md">
          <View style={styles.cardHeaderRow}>
            <View style={styles.skuBadgeRow}>
              <Text style={[Typography.eyebrow, styles.skuText]}>{item.sku}</Text>
              <Badge label={item.category} variant="neutral" />
            </View>
            <Text style={[Typography.cardTitle, styles.priceText]}>
              {formatCurrency(item.mrp, item.currency)}
            </Text>
          </View>

          <View style={styles.productMainInfo}>
            <Text style={[Typography.subhead, styles.productName]}>{item.name}</Text>
            <Text style={[Typography.caption, styles.brandName]}>{item.brand}</Text>
          </View>

          {item.material ? (
            <Text style={[Typography.caption, styles.materialText]} numberOfLines={1}>
              Material: {item.material}
            </Text>
          ) : null}

          <View style={styles.cardFooterRow}>
            <View style={styles.metaBadge}>
              <Ionicons name="list-outline" size={13} color={Colors.inkMuted} />
              <Text style={[Typography.caption, styles.metaBadgeText]}>
                {specsCount} specs
              </Text>
            </View>
            <View style={styles.footerRightRow}>
              <Text style={[Typography.caption, styles.createdDate]}>
                Added {formatDate(item.created_at)}
              </Text>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation?.();
                  handleDeleteProduct(item);
                }}
                disabled={deletingId === item.product_id}
                hitSlop={8}
                style={styles.deleteProductBtn}
              >
                <Ionicons name="trash-outline" size={15} color={Colors.semanticError} />
              </Pressable>
            </View>
          </View>
        </Card>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleCol}>
          <Text style={[Typography.displayMd, styles.title]}>Products</Text>
          <Text style={[Typography.caption, styles.subtitle]}>
            {products.length} master {products.length === 1 ? 'item' : 'items'} in catalog
          </Text>
        </View>

        <Button
          title="New Product"
          variant="primary"
          size="sm"
          onPress={() => router.push('/(manufacturer)/products/new')}
          icon={<Ionicons name="add" size={18} color="#ffffff" />}
        />
      </View>

      {/* Search Input */}
      <View style={styles.searchWrapper}>
        <Ionicons name="search" size={18} color={Colors.inkMuted} style={styles.searchIcon} />
        <TextInput
          placeholder="Search by product name or SKU..."
          placeholderTextColor={Colors.inkTertiary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={[Typography.body, styles.searchInput]}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={Colors.inkMuted} />
          </Pressable>
        )}
      </View>

      {/* Category Filter Chips */}
      <View style={styles.categoryChipsContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={CATEGORIES}
          keyExtractor={(item) => item.label}
          contentContainerStyle={styles.chipsScrollContent}
          renderItem={({ item }) => {
            const isSelected = selectedCategory === item.value;
            return (
              <Pressable
                onPress={() => setSelectedCategory(item.value)}
                style={[
                  styles.chip,
                  isSelected && styles.chipSelected,
                ]}
              >
                <Text
                  style={[
                    Typography.caption,
                    styles.chipText,
                    isSelected && styles.chipTextSelected,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {/* Products List or Loading / Error / Empty State */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.roles.MANUFACTURER.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>Loading products catalog...</Text>
        </View>
      ) : errorMessage ? (
        <ErrorState
          title="Unable to Load Products"
          message={errorMessage}
          accentColor={Colors.roles.MANUFACTURER.primary}
          onRetry={() => {
            setLoading(true);
            loadProducts();
          }}
        />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.product_id}
          renderItem={renderProductItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="cube-outline"
              title="No Products Found"
              description={
                searchQuery
                  ? `No products matching "${searchQuery}". Try clearing search.`
                  : "You haven't registered any product masters yet."
              }
              actionTitle={searchQuery ? 'Clear Search' : '+ New Product'}
              onAction={() => {
                if (searchQuery) {
                  setSearchQuery('');
                } else {
                  router.push('/(manufacturer)/products/new');
                }
              }}
            />
          }
        />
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
    paddingHorizontal: Spacing.md,
    paddingTop: Platform.OS === 'web' ? Spacing.lg : Spacing.xl + 10,
    paddingBottom: Spacing.xs,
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
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderRadius: Radii.md,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    height: 44,
  },
  searchIcon: {
    marginRight: Spacing.xs,
  },
  searchInput: {
    flex: 1,
    color: Colors.ink,
    paddingVertical: 0,
  },
  categoryChipsContainer: {
    paddingVertical: Spacing.sm,
  },
  chipsScrollContent: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: Spacing.sm + 2,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  chipSelected: {
    backgroundColor: Colors.roles.MANUFACTURER.primary,
    borderColor: Colors.roles.MANUFACTURER.primary,
  },
  chipText: {
    color: Colors.inkMuted,
    fontWeight: '500',
  },
  chipTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.sm,
  },
  itemWrapper: {
    borderRadius: Radii.lg,
  },
  itemWrapperPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  productCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skuBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  skuText: {
    color: Colors.roles.MANUFACTURER.text,
  },
  priceText: {
    color: Colors.ink,
  },
  productMainInfo: {
    marginTop: 2,
  },
  productName: {
    color: Colors.ink,
  },
  brandName: {
    color: Colors.inkMuted,
    marginTop: 1,
  },
  materialText: {
    color: Colors.inkSubtle,
    marginTop: 2,
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.hairlineSoft,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaBadgeText: {
    color: Colors.inkMuted,
  },
  createdDate: {
    color: Colors.inkSubtle,
    fontSize: 11,
  },
  footerRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  deleteProductBtn: {
    padding: 5,
    borderRadius: 6,
    backgroundColor: Colors.errorBg,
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
});
