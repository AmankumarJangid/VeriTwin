import React from 'react';
import { StyleSheet, Text, View, ViewStyle, TextStyle } from 'react-native';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { UserRole } from '@/types/api';

interface BadgeProps {
  label: string;
  role?: UserRole;
  variant?: 'role' | 'neutral' | 'success' | 'warning' | 'error';
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  role,
  variant = 'neutral',
  style,
  textStyle,
}) => {
  let bg = Colors.surface2;
  let fg = Colors.ink;
  let border = Colors.hairline;

  if (role) {
    const roleConfig = Colors.roles[role];
    bg = roleConfig.soft;
    fg = roleConfig.text;
    border = roleConfig.soft;
  } else if (variant === 'success') {
    bg = Colors.successBg;
    fg = Colors.successText;
    border = Colors.successBorder;
  } else if (variant === 'warning') {
    bg = '#fffbeb';
    fg = '#b45309';
    border = '#fde68a';
  } else if (variant === 'error') {
    bg = Colors.errorBg;
    fg = Colors.errorText;
    border = Colors.errorBorder;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: border }, style]}>
      <Text style={[Typography.caption, styles.text, { color: fg }, textStyle]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    fontWeight: '600',
    fontSize: 11,
    letterSpacing: 0.2,
  },
});
