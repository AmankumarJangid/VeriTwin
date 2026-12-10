import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';
import { Button } from './Button';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  accentColor?: string;
  style?: ViewStyle;
}

export function ErrorState({
  title = 'Unable to Load Data',
  message,
  onRetry,
  retryLabel = 'Retry',
  accentColor,
  style,
}: ErrorStateProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconCircle}>
        <Ionicons name="cloud-offline-outline" size={32} color={Colors.semanticError} />
      </View>
      <Text style={[Typography.cardTitle, styles.title]}>{title}</Text>
      <Text style={[Typography.bodySm, styles.message]}>{message}</Text>
      {onRetry && (
        <Button
          title={retryLabel}
          variant="primary"
          size="sm"
          onPress={onRetry}
          icon={<Ionicons name="refresh" size={16} color="#ffffff" />}
          style={accentColor ? { ...styles.retryBtn, backgroundColor: accentColor } : styles.retryBtn}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: Radii.pill,
    backgroundColor: Colors.errorBg,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
  },
  message: {
    color: Colors.inkMuted,
    textAlign: 'center',
    maxWidth: 300,
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: Spacing.sm,
  },
});
