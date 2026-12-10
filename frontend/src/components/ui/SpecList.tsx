import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors } from '@/theme/colors';
import { Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { formatSpecKey } from '@/utils/format';

interface SpecListProps {
  specs?: Record<string, unknown> | null;
  style?: ViewStyle;
}

export const SpecList: React.FC<SpecListProps> = ({ specs, style }) => {
  if (!specs || Object.keys(specs).length === 0) {
    return (
      <View style={[styles.emptyContainer, style]}>
        <Text style={[Typography.caption, styles.emptyText]}>No technical specifications listed.</Text>
      </View>
    );
  }

  const entries = Object.entries(specs);

  return (
    <View style={[styles.container, style]}>
      {entries.map(([key, value], idx) => {
        const isLast = idx === entries.length - 1;
        const displayVal = typeof value === 'object' ? JSON.stringify(value) : String(value ?? '—');
        return (
          <View key={key} style={[styles.row, !isLast && styles.rowDivider]}>
            <Text style={[Typography.caption, styles.keyText]}>{formatSpecKey(key)}</Text>
            <Text style={[Typography.bodySm, styles.valText]} numberOfLines={2}>
              {displayVal}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
  },
  emptyContainer: {
    paddingVertical: Spacing.sm,
  },
  emptyText: {
    color: Colors.inkSubtle,
    fontStyle: 'italic',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs + 2,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairlineSoft,
  },
  keyText: {
    color: Colors.inkMuted,
    fontWeight: '500',
    flex: 1,
  },
  valText: {
    color: Colors.ink,
    fontWeight: '600',
    textAlign: 'right',
    flex: 1.2,
  },
});
