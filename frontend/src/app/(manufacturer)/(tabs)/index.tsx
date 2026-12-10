import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DevLogsModal } from '@/components/ui/DevLogsModal';
import { manufacturerApi } from '@/api/manufacturer';
import { AnalyticsOverviewData, Product, TwinStatus } from '@/types/api';
import { formatCurrency, formatDate } from '@/utils/format';
import { getApiErrorMessage } from '@/utils/errors';

const DAY_RANGES: (7 | 30 | 90)[] = [7, 30, 90];

const STATUS_META: { key: TwinStatus; label: string; color: string }[] = [
  { key: 'MANUFACTURED', label: 'Minted', color: '#6b7280' },
  { key: 'QA_PASSED', label: 'QA Passed', color: '#2563eb' },
  { key: 'IN_TRANSIT', label: 'In Transit', color: '#9333ea' },
  { key: 'IN_RETAIL', label: 'In Retail', color: '#0d9488' },
  { key: 'SOLD', label: 'Sold', color: '#16a34a' },
];

export default function ManufacturerDashboard() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [analytics, setAnalytics] = useState<AnalyticsOverviewData | null>(null);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [logsModalVisible, setLogsModalVisible] = useState<boolean>(false);

  const loadDashboard = useCallback(async (selectedDays: 7 | 30 | 90) => {
    try {
      const [overviewRes, prodRes] = await Promise.all([
        manufacturerApi.getAnalyticsOverview(selectedDays),
        manufacturerApi.getProducts({ limit: 3 }),
      ]);
      setAnalytics(overviewRes);
      setRecentProducts(prodRes.products.slice(0, 3));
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
      loadDashboard(days);
    }, [loadDashboard, days])
  );

  const handleSelectDays = (nextDays: 7 | 30 | 90) => {
    if (nextDays === days) return;
    setDays(nextDays);
    setRefreshing(true);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard(days);
  };

  const roleTheme = Colors.roles.MANUFACTURER;
  const totals = analytics?.totals;
  const breakdown = analytics?.status_breakdown;
  const totalBreakdownUnits = breakdown
    ? Object.values(breakdown).reduce((sum, n) => sum + (n || 0), 0)
    : 0;

  const methods = analytics?.verification_methods;
  const totalMethodScans = (methods?.WATERMARK || 0) + (methods?.QR || 0);
  const watermarkPct =
    totalMethodScans > 0 ? Math.round(((methods?.WATERMARK || 0) / totalMethodScans) * 100) : 0;
  const qrPct = totalMethodScans > 0 ? 100 - watermarkPct : 0;
  const fallbackPct = Math.round((methods?.fallback_rate || 0) * 100);

  const verdicts = analytics?.verdicts;
  const scansSeries = (analytics?.scans_per_day || []).slice(-10);
  const maxDailyScan = scansSeries.reduce((max, d) => {
    const total = d.watermark + d.qr;
    return total > max ? total : max;
  }, 1);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Header Banner */}
      <View style={[styles.headerBanner, { borderLeftColor: roleTheme.primary }]}>
        <View style={styles.headerLeft}>
          <View style={styles.titleRow}>
            <Text style={[Typography.displayMd, styles.title]}>Manufacturer</Text>
            <Badge label="MANUFACTURER" role="MANUFACTURER" />
          </View>
          <Text style={[Typography.subhead, styles.subtitle]}>
            {user?.organization_name || 'Aurelia Watches'}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Button
            title="Logs"
            variant="secondary"
            size="sm"
            onPress={() => setLogsModalVisible(true)}
            icon={<Ionicons name="terminal-outline" size={14} color={Colors.ink} />}
          />
        </View>
      </View>

      {/* Time Window Selector */}
      <View style={styles.rangeBar}>
        <Text style={[Typography.eyebrow, styles.rangeLabel]}>ANALYTICS WINDOW</Text>
        <View style={styles.rangeChips}>
          {DAY_RANGES.map((d) => {
            const active = days === d;
            return (
              <Pressable
                key={d}
                onPress={() => handleSelectDays(d)}
                style={[styles.rangeChip, active && styles.rangeChipActive]}
              >
                <Text style={[styles.rangeChipText, active && styles.rangeChipTextActive]}>
                  {d}d
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {errorMessage ? (
        <Card style={styles.errorCard} padding="md">
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle-outline" size={18} color={Colors.semanticError} />
            <Text style={[Typography.bodySm, styles.errorText]}>{errorMessage}</Text>
            <Button
              title="Retry"
              variant="secondary"
              size="sm"
              onPress={() => {
                setLoading(true);
                loadDashboard(days);
              }}
            />
          </View>
        </Card>
      ) : null}

      {/* 2x2 KPI Overview Cards */}
      <View style={styles.kpiGrid}>
        <Card style={styles.kpiCard} padding="md">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push('/(manufacturer)/(tabs)/products' as any)}
          >
            <View style={styles.kpiIconRow}>
              <Ionicons name="cube-outline" size={18} color={roleTheme.primary} />
              <Text style={[Typography.caption, styles.kpiLabel]}>PRODUCTS</Text>
            </View>
            <Text style={[Typography.displayMd, styles.kpiValue]}>
              {loading ? '…' : totals?.products ?? 0}
            </Text>
            <Text style={[Typography.caption, styles.kpiSub]}>Master SKUs</Text>
          </TouchableOpacity>
        </Card>

        <Card style={styles.kpiCard} padding="md">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push('/(manufacturer)/(tabs)/batches' as any)}
          >
            <View style={styles.kpiIconRow}>
              <Ionicons name="layers-outline" size={18} color={Colors.finOrange} />
              <Text style={[Typography.caption, styles.kpiLabel]}>BATCHES</Text>
            </View>
            <Text style={[Typography.displayMd, styles.kpiValue]}>
              {loading ? '…' : totals?.batches ?? 0}
            </Text>
            <Text style={[Typography.caption, styles.kpiSub]}>Production runs</Text>
          </TouchableOpacity>
        </Card>

        <Card style={styles.kpiCard} padding="md">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push('/(manufacturer)/twins' as any)}
          >
            <View style={styles.kpiIconRow}>
              <Ionicons name="finger-print-outline" size={18} color="#059669" />
              <Text style={[Typography.caption, styles.kpiLabel]}>TWINS</Text>
            </View>
            <Text style={[Typography.displayMd, styles.kpiValue]}>
              {loading ? '…' : totals?.twins ?? 0}
            </Text>
            <Text style={[Typography.caption, styles.kpiSub]}>Minted units</Text>
          </TouchableOpacity>
        </Card>

        <Card style={styles.kpiCard} padding="md">
          <View style={styles.kpiIconRow}>
            <Ionicons name="scan-outline" size={18} color="#2563eb" />
            <Text style={[Typography.caption, styles.kpiLabel]}>SCANS ({days}D)</Text>
          </View>
          <Text style={[Typography.displayMd, styles.kpiValue]}>
            {loading ? '…' : totals?.scans ?? 0}
          </Text>
          <Text style={[Typography.caption, styles.kpiSub]}>Verifications</Text>
        </Card>
      </View>

      {/* Lifecycle Status Breakdown Stacked Bar */}
      <Card style={styles.analyticsCard} padding="md">
        <View style={styles.analyticsHeader}>
          <Text style={[Typography.cardTitle, styles.sectionTitle]}>Twin Lifecycle Breakdown</Text>
          <Text style={[Typography.caption, styles.totalUnitsTag]}>
            {totalBreakdownUnits} units
          </Text>
        </View>

        <View style={styles.stackedBar}>
          {totalBreakdownUnits > 0 ? (
            STATUS_META.map((item) => {
              const count = breakdown?.[item.key] || 0;
              if (count <= 0) return null;
              return (
                <View
                  key={item.key}
                  style={{
                    flex: count,
                    backgroundColor: item.color,
                    height: '100%',
                  }}
                />
              );
            })
          ) : (
            <View style={{ flex: 1, backgroundColor: Colors.surface2, height: '100%' }} />
          )}
        </View>

        <View style={styles.legendGrid}>
          {STATUS_META.map((item) => {
            const count = breakdown?.[item.key] || 0;
            return (
              <View key={item.key} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                <Text style={[Typography.caption, styles.legendText]}>
                  {item.label}: <Text style={styles.legendCount}>{count}</Text>
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      {/* Verification Split & Verdicts Card */}
      <Card style={styles.analyticsCard} padding="md">
        <View style={styles.analyticsHeader}>
          <Text style={[Typography.cardTitle, styles.sectionTitle]}>Verification &amp; Verdicts</Text>
          <Badge label={`QR Fallback ${fallbackPct}%`} variant="neutral" />
        </View>

        {/* Watermark vs QR Bar */}
        <View style={styles.methodSplitLabels}>
          <Text style={[Typography.caption, styles.methodLabel]}>
            Watermark: {methods?.WATERMARK ?? 0} ({watermarkPct}%)
          </Text>
          <Text style={[Typography.caption, styles.methodLabel]}>
            Signed QR: {methods?.QR ?? 0} ({qrPct}%)
          </Text>
        </View>
        <View style={styles.stackedBar}>
          {totalMethodScans > 0 ? (
            <>
              {(methods?.WATERMARK || 0) > 0 && (
                <View
                  style={{
                    flex: methods?.WATERMARK || 0,
                    backgroundColor: roleTheme.primary,
                    height: '100%',
                  }}
                />
              )}
              {(methods?.QR || 0) > 0 && (
                <View
                  style={{
                    flex: methods?.QR || 0,
                    backgroundColor: Colors.finOrange,
                    height: '100%',
                  }}
                />
              )}
            </>
          ) : (
            <View style={{ flex: 1, backgroundColor: Colors.surface2, height: '100%' }} />
          )}
        </View>

        {/* Verdict Pills */}
        <View style={styles.verdictRow}>
          <View style={[styles.verdictPill, { backgroundColor: Colors.successBg }]}>
            <Text style={[Typography.eyebrow, { color: Colors.successText }]}>GENUINE</Text>
            <Text style={[Typography.headline, { color: Colors.successText }]}>
              {verdicts?.GENUINE ?? 0}
            </Text>
          </View>
          <View style={[styles.verdictPill, { backgroundColor: '#fffbeb' }]}>
            <Text style={[Typography.eyebrow, { color: '#b45309' }]}>CLAIMED</Text>
            <Text style={[Typography.headline, { color: '#b45309' }]}>
              {verdicts?.ALREADY_CLAIMED ?? 0}
            </Text>
          </View>
          <View style={[styles.verdictPill, { backgroundColor: Colors.errorBg }]}>
            <Text style={[Typography.eyebrow, { color: Colors.errorText }]}>FAKE</Text>
            <Text style={[Typography.headline, { color: Colors.errorText }]}>
              {verdicts?.FAKE ?? 0}
            </Text>
          </View>
        </View>
      </Card>

      {/* Scans Per Day Chart */}
      <Card style={styles.analyticsCard} padding="md">
        <View style={styles.analyticsHeader}>
          <Text style={[Typography.cardTitle, styles.sectionTitle]}>Scans Per Day</Text>
          <Text style={[Typography.caption, styles.totalUnitsTag]}>
            Last {days} days
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator size="small" color={roleTheme.primary} />
        ) : scansSeries.length === 0 ? (
          <Text style={[Typography.caption, styles.emptyAnalyticsText]}>
            No scan activity recorded in the last {days} days.
          </Text>
        ) : (
          <View style={styles.chartContainer}>
            {scansSeries.map((day) => {
              const wmH = Math.round((day.watermark / maxDailyScan) * 84);
              const qrH = Math.round((day.qr / maxDailyScan) * 84);
              const shortDate = day.date.slice(5);
              return (
                <View key={day.date} style={styles.chartCol}>
                  <Text style={styles.chartCount}>{day.watermark + day.qr}</Text>
                  <View style={styles.chartBarTrack}>
                    {qrH > 0 && (
                      <View style={[styles.chartBarSeg, { height: qrH, backgroundColor: Colors.finOrange }]} />
                    )}
                    {wmH > 0 && (
                      <View
                        style={[
                          styles.chartBarSeg,
                          { height: wmH, backgroundColor: roleTheme.primary },
                        ]}
                      />
                    )}
                  </View>
                  <Text style={styles.chartDate}>{shortDate}</Text>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      {/* Clone Alerts Card */}
      <Card style={styles.analyticsCard} padding="md">
        <View style={styles.analyticsHeader}>
          <View style={styles.alertHeaderLeft}>
            <Ionicons
              name="warning-outline"
              size={18}
              color={
                (analytics?.clone_alerts.length || 0) > 0
                  ? Colors.semanticError
                  : Colors.successText
              }
            />
            <Text style={[Typography.cardTitle, styles.sectionTitle]}>Clone Alerts</Text>
          </View>
          <Badge
            label={`${analytics?.clone_alerts.length ?? 0} Flagged`}
            variant={(analytics?.clone_alerts.length || 0) > 0 ? 'error' : 'success'}
          />
        </View>

        {!analytics?.clone_alerts || analytics.clone_alerts.length === 0 ? (
          <Text style={[Typography.caption, styles.emptyAnalyticsText]}>
            No suspicious repeat ALREADY_CLAIMED scan spikes (&gt;= 3) in the last {days} days.
          </Text>
        ) : (
          <View style={styles.alertsList}>
            {analytics.clone_alerts.map((alert) => (
              <Pressable
                key={alert.twin_id}
                onPress={() => router.push(`/(manufacturer)/twins/${alert.twin_id}` as any)}
                style={styles.alertRow}
              >
                <View style={styles.alertRowLeft}>
                  <Text style={[Typography.eyebrow, styles.alertSerial]}>
                    {alert.serial_number}
                  </Text>
                  <Text style={[Typography.caption, styles.alertMeta]}>
                    {alert.already_claimed_scans} non-owner scans · Last seen{' '}
                    {formatDate(alert.last_seen)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={Colors.semanticError} />
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      {/* Quick Actions Card */}
      <Card style={styles.actionsCard} padding="md">
        <Text style={[Typography.cardTitle, styles.sectionTitle]}>Quick Actions</Text>
        <View style={styles.actionButtons}>
          <Button
            title="Mint Twins"
            variant="primary"
            size="md"
            onPress={() => router.push('/(manufacturer)/twins/create' as any)}
            icon={<Ionicons name="sparkles" size={18} color="#ffffff" />}
            style={{ flex: 1 }}
          />
          <Button
            title="Twins Catalog"
            variant="secondary"
            size="md"
            onPress={() => router.push('/(manufacturer)/twins' as any)}
            icon={<Ionicons name="finger-print-outline" size={18} color={Colors.ink} />}
            style={{ flex: 1 }}
          />
        </View>
        <View style={[styles.actionButtons, { marginTop: Spacing.sm }]}>
          <Button
            title="New Product"
            variant="secondary"
            size="sm"
            onPress={() => router.push('/(manufacturer)/products/new')}
            icon={<Ionicons name="add-circle-outline" size={15} color={Colors.ink} />}
            style={{ flex: 1 }}
          />
          <Button
            title="New Batch"
            variant="secondary"
            size="sm"
            onPress={() => router.push('/(manufacturer)/batches/new')}
            icon={<Ionicons name="layers-outline" size={15} color={Colors.ink} />}
            style={{ flex: 1 }}
          />
          <Button
            title="Audit Feed"
            variant="secondary"
            size="sm"
            onPress={() => router.push('/(manufacturer)/audit' as any)}
            icon={<Ionicons name="list-outline" size={15} color={roleTheme.primary} />}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      {/* Recent Products Preview */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[Typography.cardTitle, styles.sectionTitle]}>Recent Products</Text>
        <Button
          title="View All"
          variant="tertiary"
          size="sm"
          onPress={() => router.push('/(manufacturer)/(tabs)/products' as any)}
        />
      </View>

      {recentProducts.length > 0 ? (
        recentProducts.map((p) => (
          <Card key={p.product_id} style={styles.productRowCard} padding="md">
            <View style={styles.productRowContent}>
              <View style={styles.productInfoCol}>
                <View style={styles.productHeaderRow}>
                  <Text style={[Typography.eyebrow, styles.skuText]}>{p.sku}</Text>
                  <Badge label={p.category} variant="neutral" />
                </View>
                <Text style={[Typography.subhead, styles.productName]}>{p.name}</Text>
                <Text style={[Typography.caption, styles.productBrand]}>{p.brand}</Text>
              </View>
              <View style={styles.productPriceCol}>
                <Text style={[Typography.cardTitle, styles.priceText]}>
                  {formatCurrency(p.mrp, p.currency)}
                </Text>
                <Button
                  title="View"
                  variant="secondary"
                  size="sm"
                  onPress={() =>
                    router.push({
                      pathname: '/(manufacturer)/products/[id]',
                      params: { id: p.product_id },
                    })
                  }
                />
              </View>
            </View>
          </Card>
        ))
      ) : (
        <Card padding="md">
          <Text style={[Typography.bodySm, styles.emptyText]}>
            No products in catalog yet. Tap &apos;New Product&apos; to create one.
          </Text>
        </Card>
      )}

      {/* Dev Logs Modal */}
      <DevLogsModal
        visible={logsModalVisible}
        onClose={() => setLogsModalVisible(false)}
      />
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
  headerBanner: {
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.hairline,
    borderLeftWidth: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    gap: 2,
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
  },
  headerRight: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  rangeBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rangeLabel: {
    color: Colors.inkSubtle,
  },
  rangeChips: {
    flexDirection: 'row',
    gap: 6,
  },
  rangeChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.hairline,
  },
  rangeChipActive: {
    backgroundColor: Colors.roles.MANUFACTURER.primary,
    borderColor: Colors.roles.MANUFACTURER.primary,
  },
  rangeChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  rangeChipTextActive: {
    color: '#ffffff',
  },
  errorCard: {
    backgroundColor: Colors.errorBg,
    borderColor: Colors.errorBorder,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  errorText: {
    color: Colors.errorText,
    flex: 1,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    gap: 4,
  },
  kpiIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  kpiLabel: {
    color: Colors.inkSubtle,
    fontWeight: '600',
  },
  kpiValue: {
    color: Colors.ink,
  },
  kpiSub: {
    color: Colors.inkMuted,
  },
  analyticsCard: {
    gap: Spacing.sm,
  },
  analyticsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalUnitsTag: {
    color: Colors.inkMuted,
    fontWeight: '600',
  },
  stackedBar: {
    height: 12,
    borderRadius: Radii.pill,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: Colors.surface2,
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: Colors.inkMuted,
  },
  legendCount: {
    color: Colors.ink,
    fontWeight: '700',
  },
  methodSplitLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  methodLabel: {
    color: Colors.inkMuted,
    fontWeight: '500',
  },
  verdictRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: 4,
  },
  verdictPill: {
    flex: 1,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    alignItems: 'center',
    gap: 2,
  },
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: Spacing.xs,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  chartCount: {
    fontSize: 10,
    color: Colors.inkMuted,
    fontWeight: '600',
  },
  chartBarTrack: {
    width: '100%',
    maxWidth: 22,
    height: 88,
    backgroundColor: Colors.surface2,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  chartBarSeg: {
    width: '100%',
  },
  chartDate: {
    fontSize: 10,
    color: Colors.inkSubtle,
  },
  alertHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  alertsList: {
    gap: Spacing.xs,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.errorBg,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: Radii.md,
    padding: Spacing.sm,
  },
  alertRowLeft: {
    flex: 1,
    gap: 2,
  },
  alertSerial: {
    color: Colors.errorText,
  },
  alertMeta: {
    color: Colors.inkMuted,
  },
  emptyAnalyticsText: {
    color: Colors.inkMuted,
  },
  actionsCard: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  productRowCard: {
    backgroundColor: Colors.surface,
  },
  productRowContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  productInfoCol: {
    flex: 1,
    gap: 2,
  },
  productHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  skuText: {
    color: Colors.roles.MANUFACTURER.text,
  },
  productName: {
    color: Colors.ink,
    marginTop: 2,
  },
  productBrand: {
    color: Colors.inkMuted,
  },
  productPriceCol: {
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  priceText: {
    color: Colors.ink,
  },
  emptyText: {
    color: Colors.inkSubtle,
    textAlign: 'center',
  },
});
