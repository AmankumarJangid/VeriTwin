import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ManufacturerTwinListItem } from '@/types/api';
import { Colors } from '@/theme/colors';
import { Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Card } from './Card';
import { StatusBadge } from './StatusBadge';
import { formatDate } from '@/utils/format';

interface TwinCardProps {
  twin: ManufacturerTwinListItem;
  onPress: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}

export function TwinCard({ twin, onPress, onDelete, deleting }: TwinCardProps) {
  return (
    <Card style={styles.card} padding="md">
      <TouchableOpacity activeOpacity={0.7} onPress={onPress}>
        {/* Header: Serial number & Status badge */}
        <View style={styles.headerRow}>
          <View style={styles.serialCol}>
            <View style={styles.serialBadge}>
              <Ionicons name="finger-print-outline" size={14} color={Colors.roles.MANUFACTURER.primary} />
              <Text style={[Typography.bodySm, styles.serialText]}>{twin.serial_number}</Text>
            </View>
            <Text style={[Typography.subhead, styles.productName]}>{twin.product.name}</Text>
            <Text style={[Typography.eyebrow, styles.skuText]}>{twin.product.sku}</Text>
          </View>
          <StatusBadge status={twin.status} />
        </View>

        <View style={styles.divider} />

        {/* Footer: Batch and Assignment Info */}
        <View style={styles.footerRow}>
          <View style={styles.batchInfo}>
            <Ionicons name="layers-outline" size={13} color={Colors.slate} />
            <Text style={[Typography.caption, styles.infoText]}>Batch {twin.batch_no}</Text>
          </View>

          {twin.current_retailer_name ? (
            <View style={styles.assignmentInfo}>
              <Ionicons name="storefront-outline" size={13} color={Colors.roles.RETAILER.primary} />
              <Text style={[Typography.caption, styles.retailerText]} numberOfLines={1}>
                {twin.current_retailer_name}
              </Text>
            </View>
          ) : twin.owner_name ? (
            <View style={styles.assignmentInfo}>
              <Ionicons name="person-outline" size={13} color={Colors.roles.CONSUMER.primary} />
              <Text style={[Typography.caption, styles.ownerText]} numberOfLines={1}>
                {twin.owner_name}
              </Text>
            </View>
          ) : (
            <Text style={[Typography.caption, styles.dateText]}>
              Created {formatDate(twin.created_at)}
            </Text>
          )}

          <View style={styles.footerRight}>
            {onDelete && (
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation?.();
                  onDelete();
                }}
                disabled={deleting}
                hitSlop={8}
                style={styles.deleteIconBtn}
              >
                <Ionicons name="trash-outline" size={16} color={Colors.semanticError} />
              </TouchableOpacity>
            )}
            <Ionicons name="chevron-forward" size={16} color={Colors.hairline} />
          </View>
        </View>
      </TouchableOpacity>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  serialCol: {
    flex: 1,
    marginRight: Spacing.sm,
    gap: 3,
  },
  serialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  serialText: {
    fontFamily: 'JetBrainsMono-Bold',
    fontWeight: '700',
    color: Colors.ink,
  },
  productName: {
    color: Colors.ink,
    marginTop: 2,
  },
  skuText: {
    color: Colors.slate,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.hairline,
    marginVertical: Spacing.sm,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  batchInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  assignmentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '45%',
  },
  infoText: {
    color: Colors.slate,
  },
  retailerText: {
    color: Colors.roles.RETAILER.primary,
    fontWeight: '500',
  },
  ownerText: {
    color: Colors.roles.CONSUMER.primary,
    fontWeight: '500',
  },
  dateText: {
    color: Colors.slate,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  deleteIconBtn: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: Colors.errorBg,
  },
});
