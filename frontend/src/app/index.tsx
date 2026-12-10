import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { Colors } from '@/theme/colors';
import { Radii, Spacing } from '@/theme/spacing';
import { Typography } from '@/theme/typography';

export default function IndexScreen() {
  const { isAuthenticated, isInitialized, user } = useAuthStore();

  if (!isInitialized) {
    return (
      <View style={styles.splashContainer}>
        <View style={styles.iconBox}>
          <Ionicons name="shield-checkmark" size={36} color={Colors.onPrimary} />
        </View>
        <Text style={[Typography.displayMd, styles.title]}>VeriTwin</Text>
        <Text style={[Typography.caption, styles.subtitle]}>
          Checking database session...
        </Text>
        <ActivityIndicator size="small" color={Colors.ink} style={styles.spinner} />
      </View>
    );
  }

  if (!isAuthenticated || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'MANUFACTURER') {
    return <Redirect href={"/(manufacturer)" as any} />;
  }

  if (user.role === 'RETAILER') {
    return <Redirect href={"/(retailer)" as any} />;
  }

  return <Redirect href={"/(consumer)" as any} />;
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: Colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  iconBox: {
    width: 64,
    height: 64,
    borderRadius: Radii.lg,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.inkMuted,
  },
  spinner: {
    marginTop: Spacing.sm,
  },
});
