import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuthStore } from '@/store/authStore';
import { UserRole } from '@/types/api';
import { Colors } from '@/theme/colors';

interface RoleGuardProps {
  allowedRole: UserRole;
  children: React.ReactNode;
}

const ROLE_HOME: Record<UserRole, string> = {
  MANUFACTURER: '/(manufacturer)',
  RETAILER: '/(retailer)',
  CONSUMER: '/(consumer)',
};

export function RoleGuard({ allowedRole, children }: RoleGuardProps) {
  const { isInitialized, isAuthenticated, user } = useAuthStore();

  if (!isInitialized) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.roles[allowedRole].primary} />
      </View>
    );
  }

  if (!isAuthenticated || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role !== allowedRole) {
    return <Redirect href={ROLE_HOME[user.role] as any} />;
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.canvas,
  },
});
