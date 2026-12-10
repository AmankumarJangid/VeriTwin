import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'surface' | 'tinted' | 'dark';
  padding?: 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  children,
  style,
  variant = 'surface',
  padding = 'md',
}) => {
  return (
    <View
      style={[
        styles.base,
        styles[variant],
        styles[`pad_${padding}`],
        style,
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  surface: {
    backgroundColor: Colors.surface,
    borderColor: Colors.hairline,
  },
  tinted: {
    backgroundColor: Colors.surface2,
    borderColor: Colors.hairlineSoft,
  },
  dark: {
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  pad_sm: {
    padding: Spacing.sm,
  },
  pad_md: {
    padding: Spacing.md,
  },
  pad_lg: {
    padding: Spacing.lg,
  },
});
