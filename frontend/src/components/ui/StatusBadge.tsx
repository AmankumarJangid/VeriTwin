import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { TwinStatus } from '@/types/api';
import { Colors } from '@/theme/colors';
import { Radii } from '@/theme/spacing';
import { Typography } from '@/theme/typography';

interface StatusBadgeProps {
  status: TwinStatus;
  style?: ViewStyle;
}

const STATUS_CONFIG: Record<
  TwinStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  MANUFACTURED: {
    label: 'MANUFACTURED',
    bg: '#f1f5f9',
    text: '#475569',
    border: '#cbd5e1',
  },
  QA_PASSED: {
    label: 'QA PASSED',
    bg: '#eff6ff',
    text: '#1d4ed8',
    border: '#bfdbfe',
  },
  IN_TRANSIT: {
    label: 'IN TRANSIT',
    bg: '#fdf4ff',
    text: '#a21caf',
    border: '#f5d0fe',
  },
  IN_RETAIL: {
    label: 'IN RETAIL',
    bg: '#fff7ed',
    text: '#c2410c',
    border: '#fed7aa',
  },
  SOLD: {
    label: 'SOLD',
    bg: Colors.successBg,
    text: Colors.successText,
    border: Colors.successBorder,
  },
};

export function StatusBadge({ status, style }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.MANUFACTURED;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: config.bg,
          borderColor: config.border,
        },
        style,
      ]}
    >
      <Text style={[Typography.caption, styles.label, { color: config.text }]}>
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});
