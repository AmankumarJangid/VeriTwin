import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { retailerApi, RetailerSaleItem } from '@/api/retailer';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

export default function RetailerSalesScreen() {
  const [sales, setSales] = useState<RetailerSaleItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSales = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await retailerApi.getSales();
      setSales(res.sales);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSales(false);
    }, [loadSales])
  );

  const onRefresh = () => {
    loadSales(true);
  };

  const totalRevenue = sales.reduce((acc, curr) => acc + (Number(curr.sale_price) || 0), 0);

  const renderSaleItem = ({ item }: { item: RetailerSaleItem }) => {
    return (
      <Card style={styles.saleCard} padding="md">
        <View style={styles.cardHeaderRow}>
          <View style={styles.invoiceBadgeRow}>
            <Ionicons name="receipt-outline" size={15} color={Colors.roles.RETAILER.primary} />
            <Text style={[Typography.eyebrow, styles.invoiceNo]}>{item.invoice_no}</Text>
          </View>
          <Text style={[Typography.cardTitle, styles.priceText]}>
            {formatCurrency(item.sale_price)}
          </Text>
        </View>

        <View style={styles.productInfoCol}>
          <Text style={[Typography.subhead, styles.productName]}>{item.product_name}</Text>
          <Text style={[Typography.caption, styles.serialCode]}>Serial: {item.serial_number}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.buyerRow}>
          <View style={styles.buyerInfo}>
            <Text style={[Typography.eyebrow, styles.metaLabel]}>BUYER</Text>
            <Text style={[Typography.bodySm, styles.buyerName]}>{item.consumer_name}</Text>
          </View>

          <View style={styles.dateInfo}>
            <Text style={[Typography.eyebrow, styles.metaLabel]}>DATE SOLD</Text>
            <Text style={[Typography.bodySm, styles.dateVal]}>{formatDate(item.sold_at)}</Text>
          </View>
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleCol}>
          <Text style={[Typography.displayMd, styles.title]}>Sales Ledger</Text>
          <Text style={[Typography.caption, styles.subtitle]}>
            {sales.length} verified transactions recorded
          </Text>
        </View>
      </View>

      {/* Sales Summary Card */}
      <Card style={styles.summaryCard} padding="md">
        <View style={styles.summaryRow}>
          <View>
            <Text style={[Typography.eyebrow, styles.summaryLabel]}>TOTAL REVENUE</Text>
            <Text style={[Typography.displayMd, styles.summaryRevenue]}>
              {formatCurrency(totalRevenue)}
            </Text>
          </View>
          <Badge label={`${sales.length} Units Sold`} variant="success" />
        </View>
      </Card>

      {/* Sales History List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.roles.RETAILER.primary} />
          <Text style={[Typography.caption, styles.loadingText]}>Loading sales history...</Text>
        </View>
      ) : errorMessage ? (
        <ErrorState
          title="Unable to Load Sales"
          message={errorMessage}
          accentColor={Colors.roles.RETAILER.primary}
          onRetry={() => {
            setLoading(true);
            loadSales(false);
          }}
        />
      ) : (
        <FlatList
          data={sales}
          keyExtractor={(item, index) => `${item.twin_id}-${index}`}
          renderItem={renderSaleItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title="No Sales Yet"
              description="Completed Point of Sale transactions will appear in this ledger."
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
  summaryCard: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.surface,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: Colors.inkSubtle,
    marginBottom: 2,
  },
  summaryRevenue: {
    color: Colors.ink,
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.sm,
  },
  saleCard: {
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  invoiceNo: {
    color: Colors.roles.RETAILER.primary,
  },
  priceText: {
    color: Colors.semanticSuccess,
  },
  productInfoCol: {
    gap: 1,
    marginTop: 2,
  },
  productName: {
    color: Colors.ink,
  },
  serialCode: {
    color: Colors.inkMuted,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairlineSoft,
    marginVertical: Spacing.xs,
  },
  buyerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  buyerInfo: {
    gap: 2,
  },
  dateInfo: {
    alignItems: 'flex-end',
    gap: 2,
  },
  metaLabel: {
    color: Colors.inkSubtle,
    fontSize: 10.5,
  },
  buyerName: {
    color: Colors.ink,
    fontWeight: '500',
  },
  dateVal: {
    color: Colors.inkMuted,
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
